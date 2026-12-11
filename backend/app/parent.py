"""Parent panel: a child's subaccount, read from the foundation's register.

The register is the Google Sheet "Fundacja – rejestr subkont", kept by the
foundation's Apps Script (MT940 import, "Odśwież"). This module mirrors what
the per-child parent sheet shows — balance card, summaries, operation history,
invoices — for a parent who signs in with Google.

Data minimisation: the register also holds donors (Kontrahent, Opis, Uwagi)
and parents' contact details. Only the columns listed in *_COLUMNS are ever
requested from the Sheets API; everything else never reaches this server.
The service account still has Viewer on the whole file, so this is enforced
by code, not by permissions.

Who sees what: the Google account's verified email must be one of
"E-mail 1" / "E-mail 2" on the child's row in Podopieczni. The foundation
types those in when the agreement is signed. The foundation's Workspace
accounts in ADMIN_EMAILS may open any subaccount or preview the panel as any
email.

Amounts: the commission ("Prowizja") and the net amount ("Na subkonto") are
taken as the script wrote them, not recomputed, so the page agrees with the
parent sheet to the grosz (5% only from 2026-09-01, none on "Saldo
początkowe" — both rules live in the script).
"""
import logging
import os
import re
import threading
import time as clock
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Header, HTTPException, Query, Request, Response

from app.limiter import limiter

router = APIRouter()

WARSAW = ZoneInfo("Europe/Warsaw")
REGISTER_ID = os.getenv("PARENT_REGISTER_SHEET_ID", "1DLsHULsng4HIu3jDkqZCTv9-C_-K6ZBM_mIU0RRcDM4")
# OAuth web client used by "Sign in with Google" on the website (the one
# Firebase created for the project; the mobile app uses it as webClientId).
GOOGLE_CLIENT_ID = os.getenv(
    "PARENT_GOOGLE_CLIENT_ID",
    "38835307240-5reop4t95r6ago759sidhk9o6r7jvsgj.apps.googleusercontent.com",
)
CACHE_SECONDS = 300

SHEET_REGISTER = "Rejestr"
SHEET_CHILDREN = "Podopieczni"
SHEET_INVOICES = "Faktury do rozliczenia"

ST_ASSIGNED = "Przypisane"
INV_APPROVED = "Zatwierdzone"

# key -> accepted header texts (compared normalised: lowercase, single spaces).
# Only these columns are fetched. Kontrahent / Opis / Uwagi are deliberately absent.
REGISTER_COLUMNS = {
    "date": ["data"],
    "amount": ["kwota"],
    "code": ["kod podopiecznego"],
    "type": ["typ"],
    "invoice": ["nr fv"],
    "fee": ["prowizja"],
    "net": ["na subkonto"],
    "status": ["status"],
}
CHILDREN_COLUMNS = {
    "code": ["kod"],
    "email1": ["e-mail 1"],
    "email2": ["e-mail 2"],
}
INVOICE_COLUMNS = {
    "code": ["kod podopiecznego"],
    "date": ["data wystawienia faktury", "data wystawienia"],
    "number": ["numer faktury/paragonu", "numer faktury", "nr faktury"],
    "category": ["kategoria"],
    "amount": ["kwota"],
    "currency": ["waluta"],
    "approved": ["kwota zatwierdzona (zł)", "kwota zatwierdzona"],
    "status": ["status"],
    "note": ["uwagi fundacji"],
}
REQUIRED = {
    SHEET_REGISTER: {"date", "amount", "code", "status"},
    SHEET_CHILDREN: {"code", "email1"},
    SHEET_INVOICES: {"code", "status"},
}


# ---------------------------------------------------------------------------
# Small parsers. Cells come as UNFORMATTED_VALUE with dates as serial numbers,
# but hand-typed cells may still be text ("1 234,56 zł", "05.10.2026").

def norm(text) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip().lower()


def norm_code(text) -> str:
    return re.sub(r"\s+", "", str(text or "")).upper()


def grosze(value) -> int | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return round(value * 100)
    text = re.sub(r"[\s ]|zł|pln", "", str(value), flags=re.I).replace(",", ".")
    if text in ("", "-", "–"):
        return None
    try:
        return round(float(text) * 100)
    except ValueError:
        return None


_SHEETS_EPOCH = date(1899, 12, 30)


def parse_date(value) -> date | None:
    if value is None or value == "" or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return _SHEETS_EPOCH + timedelta(days=int(value))
    text = str(value).strip()
    for fmt in ("%d.%m.%Y", "%Y-%m-%d", "%d.%m.%Y %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d/%m/%Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def find_columns(headers: list, wanted: dict[str, list[str]]) -> dict[str, int]:
    """Map each wanted key to the 0-based index of its header (first match)."""
    normalised = [norm(h) for h in headers]
    found = {}
    for key, names in wanted.items():
        for name in names:
            if name in normalised:
                found[key] = normalised.index(name)
                break
    return found


def column_letter(index: int) -> str:
    letters, n = "", index + 1
    while n:
        n, r = divmod(n - 1, 26)
        letters = chr(65 + r) + letters
    return letters


# ---------------------------------------------------------------------------
# Sheets access

class RegisterUnavailable(Exception):
    pass


def _session():
    import google.auth
    from google.auth.transport.requests import AuthorizedSession
    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/spreadsheets.readonly"])
    return AuthorizedSession(creds)


def _batch_get(session, ranges: list[str], major: str = "ROWS") -> list[list]:
    res = session.get(
        f"https://sheets.googleapis.com/v4/spreadsheets/{REGISTER_ID}/values:batchGet",
        params={
            "ranges": ranges,
            "majorDimension": major,
            "valueRenderOption": "UNFORMATTED_VALUE",
            "dateTimeRenderOption": "SERIAL_NUMBER",
        },
        timeout=20,
    )
    if res.status_code != 200:
        # The body may name the file but holds no register data.
        logging.error("Sheets API %s: %s", res.status_code, res.text[:300])
        raise RegisterUnavailable()
    return [vr.get("values", []) for vr in res.json().get("valueRanges", [])]


def _quote(sheet: str) -> str:
    return "'" + sheet.replace("'", "''") + "'"


def fetch_register(session=None) -> dict[str, list[dict]]:
    """{sheet: [ {key: cell} per data row ]}, only the whitelisted columns."""
    session = session or _session()
    specs = [
        (SHEET_REGISTER, REGISTER_COLUMNS),
        (SHEET_CHILDREN, CHILDREN_COLUMNS),
        (SHEET_INVOICES, INVOICE_COLUMNS),
    ]
    header_rows = _batch_get(session, [f"{_quote(s)}!1:1" for s, _ in specs])
    plan = []  # (sheet, key, column index)
    for (sheet, wanted), header in zip(specs, header_rows):
        cols = find_columns(header[0] if header else [], wanted)
        missing = REQUIRED[sheet] - cols.keys()
        if missing:
            logging.error("Register sheet %s lacks columns %s", sheet, sorted(missing))
            if sheet != SHEET_INVOICES:
                raise RegisterUnavailable()
            cols = {}
        plan += [(sheet, key, idx) for key, idx in cols.items()]

    columns = _batch_get(
        session,
        [f"{_quote(s)}!{column_letter(i)}2:{column_letter(i)}" for s, _, i in plan],
        major="COLUMNS",
    )
    out: dict[str, list[dict]] = {s: [] for s, _ in specs}
    by_sheet: dict[str, dict[str, list]] = {}
    for (sheet, key, _), values in zip(plan, columns):
        by_sheet.setdefault(sheet, {})[key] = values[0] if values else []
    for sheet, cols in by_sheet.items():
        n = max((len(v) for v in cols.values()), default=0)
        out[sheet] = [
            {key: (vals[i] if i < len(vals) else "") for key, vals in cols.items()}
            for i in range(n)
        ]
    return out


_cache: dict = {"at": 0.0, "data": None}
_cache_lock = threading.Lock()


def register_snapshot() -> dict[str, list[dict]]:
    with _cache_lock:
        if _cache["data"] is None or clock.monotonic() - _cache["at"] > CACHE_SECONDS:
            _cache["data"] = fetch_register()
            _cache["at"] = clock.monotonic()
        return _cache["data"]


# ---------------------------------------------------------------------------
# Building the parent view

def codes_for_email(children: list[dict], email: str) -> list[str]:
    email = norm(email)
    codes = []
    for row in children:
        addresses = {norm(row.get("email1")), norm(row.get("email2"))} - {""}
        code = norm_code(row.get("code"))
        if code and email in addresses and code not in codes:
            codes.append(code)
    return codes


def _zl(g: int | None) -> float | None:
    return None if g is None else g / 100


@dataclass
class _Op:
    day: date
    kind: str
    invoice: str
    income: int | None
    fee: int | None
    expense: int | None
    net: int


def _operations(rows: list[dict], code: str) -> list[_Op]:
    ops = []
    for row in rows:
        if norm_code(row.get("code")) != code or str(row.get("status", "")).strip() != ST_ASSIGNED:
            continue
        day, amount = parse_date(row.get("date")), grosze(row.get("amount"))
        if day is None or amount is None:
            logging.warning("Register row for %s skipped: unreadable date or amount", code)
            continue
        fee = abs(grosze(row.get("fee")) or 0)
        net = grosze(row.get("net"))
        if net is None:
            net = amount - fee if amount > 0 else amount
        ops.append(_Op(
            day=day,
            kind=str(row.get("type") or "").strip() or ("Wpłata" if amount > 0 else "Wydatek"),
            invoice=str(row.get("invoice") or "").strip(),
            income=amount if amount > 0 else None,
            fee=fee or None,
            expense=-amount if amount < 0 else None,
            net=net,
        ))
    ops.sort(key=lambda o: o.day)  # stable: same-day rows keep register order
    return ops


def _invoices(rows: list[dict], code: str) -> tuple[list[dict], int]:
    out, to_pay = [], 0
    for row in rows:
        if norm_code(row.get("code")) != code:
            continue
        status = str(row.get("status") or "").strip()
        amount, approved = grosze(row.get("amount")), grosze(row.get("approved"))
        currency = str(row.get("currency") or "").strip() or "PLN"
        if status == INV_APPROVED:
            if approved is not None:
                to_pay += approved
            elif currency.upper() == "PLN" and amount is not None:
                to_pay += amount
        day = parse_date(row.get("date"))
        out.append({
            "date": day.isoformat() if day else None,
            "number": str(row.get("number") or "").strip(),
            "category": str(row.get("category") or "").strip(),
            "amount": _zl(amount),
            "currency": currency,
            "approved": _zl(approved),
            "status": status,
            "note": str(row.get("note") or "").strip(),
        })
    out.sort(key=lambda i: i["date"] or "", reverse=True)
    return out, to_pay


def build_subaccount(snapshot: dict[str, list[dict]], code: str, today: date) -> dict:
    ops = _operations(snapshot[SHEET_REGISTER], code)
    invoices, to_pay = _invoices(snapshot[SHEET_INVOICES], code)

    history, balance = [], 0
    years: dict[int, dict] = {}
    income_by_kind: dict[str, int] = {}
    cost_by_kind: dict[str, int] = {}
    opening = 0  # balance on 1 January of the current year
    for op in ops:
        if op.day.year < today.year:
            opening += op.net
        balance += op.net
        y = years.setdefault(op.day.year, {"income": 0, "fee": 0, "expense": 0, "balance": 0})
        y["income"] += op.income or 0
        y["fee"] += op.fee or 0
        y["expense"] += op.expense or 0
        y["balance"] = balance
        if op.income:
            income_by_kind[op.kind] = income_by_kind.get(op.kind, 0) + op.income
        if op.expense:
            cost_by_kind[op.kind] = cost_by_kind.get(op.kind, 0) + op.expense
        history.append({
            "date": op.day.isoformat(),
            "operation": op.kind,
            "invoice": op.invoice,
            "income": _zl(op.income),
            "fee": _zl(op.fee),
            "expense": _zl(op.expense),
            "balance": _zl(balance),
        })

    current = years.get(today.year, {"income": 0, "fee": 0, "expense": 0})

    def ranked(m: dict[str, int]) -> list[dict]:
        return [{"category": k, "amount": _zl(v)} for k, v in sorted(m.items(), key=lambda kv: -kv[1])]

    return {
        "code": code,
        "year": {
            "year": today.year,
            "opening": _zl(opening),
            "income": _zl(current["income"]),
            "fee": _zl(current["fee"]),
            "expense": _zl(current["expense"]),
            "balance": _zl(balance),
            "toPay": _zl(to_pay),
        },
        "incomeByCategory": ranked(income_by_kind),
        "costByCategory": ranked(cost_by_kind),
        "years": [
            {"year": y, **{k: _zl(v) for k, v in years[y].items()}} for y in sorted(years)
        ],
        "history": list(reversed(history)),  # newest first
        "invoices": invoices,
    }


def as_of(snapshot: dict[str, list[dict]]) -> str | None:
    """Date of the newest bank operation in the register: how fresh the data is."""
    days = [d for d in (parse_date(r.get("date")) for r in snapshot[SHEET_REGISTER]) if d]
    return max(days).isoformat() if days else None


# ---------------------------------------------------------------------------
# Auth: "Sign in with Google" ID token, verified locally. No accounts are stored.

# Foundation accounts that may open any subaccount and preview the panel as any
# parent (support, checking that an email in Podopieczni is typed right).
ADMIN_EMAILS = {
    norm(e)
    for e in os.getenv(
        "PARENT_ADMIN_EMAILS",
        "admin@wyjatkoweserca.pl,marta.zawadzka@wyjatkoweserca.pl,joanna.suchodolska@wyjatkoweserca.pl",
    ).split(",")
    if e.strip()
}
ADMIN_DOMAIN = "wyjatkoweserca.pl"


@dataclass
class Viewer:
    email: str
    is_admin: bool


def verify_parent(authorization: str) -> Viewer:
    """The Google account behind the bearer token: verified email, admin or not."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Zaloguj się przez Google.")
    token = authorization.removeprefix("Bearer ")
    if os.getenv("ENV") == "dev" and token.startswith("dev:"):
        email = norm(token.removeprefix("dev:"))
        return Viewer(email, email in ADMIN_EMAILS)
    try:
        from google.auth.transport.requests import Request as GoogleRequest
        from google.oauth2 import id_token
        claims = id_token.verify_oauth2_token(token, GoogleRequest(), GOOGLE_CLIENT_ID)
    except Exception:
        raise HTTPException(status_code=401, detail="Sesja wygasła. Zaloguj się ponownie.")
    if not claims.get("email") or not claims.get("email_verified"):
        raise HTTPException(status_code=403, detail="Konto Google nie ma potwierdzonego adresu e-mail.")
    email = norm(claims["email"])
    # `hd` is set only for Workspace accounts of that domain, so a consumer
    # Google account registered on the same address never counts as admin.
    return Viewer(email, email in ADMIN_EMAILS and claims.get("hd") == ADMIN_DOMAIN)


def all_codes(children: list[dict]) -> list[str]:
    codes = []
    for row in children:
        code = norm_code(row.get("code"))
        if code and code not in codes:
            codes.append(code)
    return sorted(codes, key=lambda c: (len(c), c))


@router.get("/parent/subaccounts")
@limiter.limit("20/minute")
def parent_subaccounts(
    request: Request,
    response: Response,
    authorization: str = Header(default=""),
    as_email: str | None = Query(default=None, alias="as", max_length=254),
    code: str | None = Query(default=None, max_length=20),
) -> dict:
    """The signed-in parent's subaccounts.

    Admin only: `as=<email>` shows exactly what that parent would see;
    `code=WS6` opens one subaccount; neither lists all codes to choose from.
    """
    viewer = verify_parent(authorization)
    if (as_email or code) and not viewer.is_admin:
        raise HTTPException(status_code=403, detail="Brak uprawnień.")
    response.headers["Cache-Control"] = "no-store"
    try:
        snapshot = register_snapshot()
    except RegisterUnavailable:
        raise HTTPException(status_code=503, detail="Dane subkont są chwilowo niedostępne. Spróbuj później.")
    children = snapshot[SHEET_CHILDREN]

    shown_as = viewer.email
    if as_email:
        shown_as = norm(as_email)
        codes = codes_for_email(children, shown_as)
    elif code:
        codes = [c for c in all_codes(children) if c == norm_code(code)]
        if not codes:
            raise HTTPException(status_code=404, detail="Nie ma takiego subkonta.")
    elif viewer.is_admin:
        codes = []
    else:
        codes = codes_for_email(children, viewer.email)

    # Logged without emails: only which subaccounts were shown, and to whom by role.
    logging.info("Parent panel%s: %s", " (admin)" if viewer.is_admin else "", ",".join(codes) or "none")
    today = datetime.now(WARSAW).date()
    body = {
        "email": shown_as,
        "asOf": as_of(snapshot),
        "subaccounts": [build_subaccount(snapshot, c, today) for c in codes],
    }
    if viewer.is_admin:
        body["admin"] = {"email": viewer.email, "codes": all_codes(children)}
    return body
