"""Excel export of donations for the /admin panel.

Protected by the same shared password as GET /payments/all. The date range is
inclusive on both ends and interpreted in Polish time. A donation's date is
`modifiedAt` — set by the Paynow notification — falling back to `createdAt`;
donations that never got a notification have neither and are left out.
"""
import logging
import re
from datetime import date, datetime, time, timedelta
from io import BytesIO
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter

from app.db import get_firestore_client
from app.limiter import limiter
from app.routes import check_admin_password

router = APIRouter()

WARSAW = ZoneInfo("Europe/Warsaw")
GENERAL = "Darowizna ogólna"
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
MAX_RANGE_DAYS = 3 * 366
_ISO_PREFIX = re.compile(r"^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2})(?:\.\d+)?(.*)$")


def require_admin_password(x_password: str = Header(...)) -> None:
    check_admin_password(x_password)


def _parse_time(raw) -> datetime:
    if isinstance(raw, datetime):
        dt = raw
    else:
        text = str(raw).strip().replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(text)
        except ValueError:
            # Python 3.10 accepts only 0, 3 or 6 fractional digits; drop them.
            m = _ISO_PREFIX.match(text)
            if not m:
                raise
            dt = datetime.fromisoformat(m.group(1) + m.group(2))
    # Paynow sends local time without an offset.
    return dt.astimezone(WARSAW) if dt.tzinfo else dt.replace(tzinfo=WARSAW)


def _date_range(date_from: date, date_to: date) -> tuple[datetime, datetime]:
    if date_to < date_from:
        raise HTTPException(status_code=400, detail="Data końcowa jest wcześniejsza niż początkowa")
    if (date_to - date_from).days > MAX_RANGE_DAYS:
        raise HTTPException(status_code=400, detail="Zakres dat może obejmować najwyżej 3 lata")
    return (
        datetime.combine(date_from, time.min, WARSAW),
        datetime.combine(date_to + timedelta(days=1), time.min, WARSAW),
    )


def _collect(start: datetime, end: datetime, only_confirmed: bool, beneficiary: str | None) -> tuple[list[dict], int]:
    """Matching donations sorted by date, and how many were skipped for an unreadable date."""
    rows, unreadable = [], 0
    for snap in get_firestore_client().collection("payments").stream():
        d = snap.to_dict() or {}
        raw = d.get("modifiedAt") or d.get("createdAt")
        if not raw:
            continue
        try:
            at = _parse_time(raw)
        except (ValueError, TypeError):
            logging.warning("Payment %s has an unreadable date %r", snap.id, raw)
            unreadable += 1
            continue
        ben = d.get("beneficiary") or GENERAL
        if not (start <= at < end):
            continue
        if only_confirmed and d.get("status") != "CONFIRMED":
            continue
        if beneficiary and ben != beneficiary:
            continue
        rows.append({
            "id": snap.id,
            "at": at,
            "beneficiary": ben,
            "email": d.get("email", ""),
            "amount": d.get("amount", 0),
            "status": d.get("status", ""),
        })
    rows.sort(key=lambda r: r["at"])
    return rows, unreadable


def _append(ws, values: list) -> None:
    ws.append(values)
    for cell in ws[ws.max_row]:
        if isinstance(cell.value, str):
            # The beneficiary comes from the donation form as free text;
            # "=…" must stay text, not become a formula in the admin's Excel.
            cell.data_type = "s"


def _header(ws, labels: list[str], widths: list[int]) -> None:
    _append(ws, labels)
    for cell in ws[1]:
        cell.font = Font(bold=True)
    ws.freeze_panes = "A2"
    for i, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = width


def build_workbook(rows: list[dict], unreadable: int) -> Workbook:
    wb = Workbook()
    ws = wb.worksheets[0]
    ws.title = "Wpłaty"
    _header(ws, ["Data", "Zbiórka", "E-mail", "Kwota (zł)", "Status", "ID płatności"], [18, 34, 32, 12, 12, 24])
    for r in rows:
        # Excel has no time zones: store Polish wall-clock time.
        _append(ws, [r["at"].replace(tzinfo=None), r["beneficiary"], r["email"], r["amount"], r["status"], r["id"]])
        ws.cell(ws.max_row, 1).number_format = "yyyy-mm-dd hh:mm"
        ws.cell(ws.max_row, 4).number_format = '#,##0.00 "zł"'
    ws.auto_filter.ref = ws.dimensions

    summary = wb.create_sheet("Podsumowanie")
    _header(summary, ["Zbiórka", "Liczba wpłat", "Suma (zł)"], [34, 14, 14])
    totals: dict[str, list[int]] = {}
    for r in rows:
        t = totals.setdefault(r["beneficiary"], [0, 0])
        t[0] += 1
        t[1] += r["amount"]
    for ben, (count, total) in sorted(totals.items()):
        _append(summary, [ben, count, total])
    _append(summary, ["Razem", len(rows), sum(r["amount"] for r in rows)])
    for cell in summary[summary.max_row]:
        cell.font = Font(bold=True)
    for row in summary.iter_rows(min_row=2, min_col=3, max_col=3):
        row[0].number_format = '#,##0.00 "zł"'
    if unreadable:
        _append(summary, [])
        _append(summary, [f"Pominięto wpłat z nieczytelną datą: {unreadable}. Sprawdź je w panelu Paynow."])
    return wb


@router.get("/payments/export")
@limiter.limit("20/hour")
def export_payments(
    request: Request,
    date_from: date = Query(alias="from"),
    date_to: date = Query(alias="to"),
    only_confirmed: bool = True,
    beneficiary: str | None = Query(default=None, max_length=200),
    _: None = Depends(require_admin_password),
) -> StreamingResponse:
    start, end = _date_range(date_from, date_to)
    rows, unreadable = _collect(start, end, only_confirmed, beneficiary)
    buf = BytesIO()
    build_workbook(rows, unreadable).save(buf)
    buf.seek(0)
    filename = f"wplaty_{date_from.isoformat()}_{date_to.isoformat()}.xlsx"
    return StreamingResponse(
        buf,
        media_type=XLSX,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
