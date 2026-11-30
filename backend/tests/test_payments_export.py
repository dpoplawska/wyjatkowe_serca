from datetime import datetime, timezone
from io import BytesIO
from unittest.mock import patch

import pytest
from openpyxl import load_workbook


@pytest.fixture
def payments(db):
    def add(doc_id: str, **data):
        db.collection("payments").document(doc_id).set(data)
    with patch("app.payments_admin.get_firestore_client", return_value=db):
        yield add


def export(client, **params):
    params = {"from": "2026-11-01", "to": "2026-11-30", **params}
    return client.get("/payments/export", params=params, headers={"x-password": "any"})


def sheets(res):
    wb = load_workbook(BytesIO(res.content))
    return wb["Wpłaty"], wb["Podsumowanie"]


def data_rows(ws):
    return [row for row in ws.iter_rows(min_row=2, values_only=True)]


def test_returns_xlsx_with_filename(client, payments):
    res = export(client)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("application/vnd.openxmlformats")
    assert 'filename="wplaty_2026-11-01_2026-11-30.xlsx"' in res.headers["content-disposition"]


def test_rows_columns_and_order(client, payments):
    payments("p2", amount=100, email="b@x.pl", status="CONFIRMED", modifiedAt="2026-11-20T10:00:00", beneficiary="WS13 - Julian Król")
    payments("p1", amount=50, email="a@x.pl", status="CONFIRMED", modifiedAt="2026-11-05T09:30:00")
    ws, _ = sheets(export(client))
    assert [c.value for c in ws[1]] == ["Data", "Zbiórka", "E-mail", "Kwota (zł)", "Status", "ID płatności"]
    assert data_rows(ws) == [
        (datetime(2026, 11, 5, 9, 30), "Darowizna ogólna", "a@x.pl", 50, "CONFIRMED", "p1"),
        (datetime(2026, 11, 20, 10, 0), "WS13 - Julian Król", "b@x.pl", 100, "CONFIRMED", "p2"),
    ]


def test_range_is_inclusive_in_polish_time(client, payments):
    payments("last-evening", amount=1, email="e", status="CONFIRMED", modifiedAt="2026-11-30T23:30:00")
    payments("next-day", amount=1, email="e", status="CONFIRMED", modifiedAt="2026-12-01T00:10:00")
    payments("before", amount=1, email="e", status="CONFIRMED", modifiedAt="2026-10-31T23:59:00")
    # 23:30 UTC on 31 Oct is already 1 Nov 00:30 in Warsaw (CET, UTC+1).
    payments("utc", amount=1, email="e", status="CONFIRMED", modifiedAt="2026-10-31T23:30:00Z")
    ws, _ = sheets(export(client))
    assert [r[5] for r in data_rows(ws)] == ["utc", "last-evening"]


def test_only_confirmed_by_default(client, payments):
    payments("ok", amount=10, email="e", status="CONFIRMED", modifiedAt="2026-11-10T12:00:00")
    payments("rej", amount=10, email="e", status="REJECTED", modifiedAt="2026-11-10T12:00:00")
    ws, _ = sheets(export(client))
    assert [r[5] for r in data_rows(ws)] == ["ok"]
    ws, _ = sheets(export(client, only_confirmed="false"))
    assert sorted(r[5] for r in data_rows(ws)) == ["ok", "rej"]


def test_beneficiary_filter(client, payments):
    payments("a", amount=10, email="e", status="CONFIRMED", modifiedAt="2026-11-10T12:00:00", beneficiary="WS1 - Danuta Grzyb")
    payments("b", amount=10, email="e", status="CONFIRMED", modifiedAt="2026-11-10T12:00:00")
    ws, _ = sheets(export(client, beneficiary="WS1 - Danuta Grzyb"))
    assert [r[5] for r in data_rows(ws)] == ["a"]
    ws, _ = sheets(export(client, beneficiary="Darowizna ogólna"))
    assert [r[5] for r in data_rows(ws)] == ["b"]


def test_payment_without_date_is_skipped(client, payments):
    payments("abandoned", amount=10, email="e", status="NEW")
    ws, _ = sheets(export(client, only_confirmed="false"))
    assert data_rows(ws) == []


def test_created_at_used_when_no_notification(client, payments):
    payments("new", amount=10, email="e", status="NEW", createdAt=datetime(2026, 11, 3, 8, 0, tzinfo=timezone.utc))
    ws, _ = sheets(export(client, only_confirmed="false"))
    assert data_rows(ws)[0][0] == datetime(2026, 11, 3, 9, 0)  # Warsaw time


def test_fractional_seconds_parsed(client, payments):
    payments("frac", amount=10, email="e", status="CONFIRMED", modifiedAt="2026-11-10T12:00:00.12345")
    ws, _ = sheets(export(client))
    assert [r[5] for r in data_rows(ws)] == ["frac"]


def test_unreadable_date_reported_in_summary(client, payments):
    payments("bad", amount=10, email="e", status="CONFIRMED", modifiedAt="wczoraj")
    _, summary = sheets(export(client))
    assert any("nieczytelną datą: 1" in str(r[0]) for r in summary.iter_rows(values_only=True))


def test_summary_totals(client, payments):
    payments("a", amount=100, email="e", status="CONFIRMED", modifiedAt="2026-11-10T12:00:00", beneficiary="WS2 - Franciszek Grzyb")
    payments("b", amount=50, email="e", status="CONFIRMED", modifiedAt="2026-11-11T12:00:00", beneficiary="WS2 - Franciszek Grzyb")
    payments("c", amount=20, email="e", status="CONFIRMED", modifiedAt="2026-11-12T12:00:00")
    _, summary = sheets(export(client))
    assert data_rows(summary) == [
        ("Darowizna ogólna", 1, 20),
        ("WS2 - Franciszek Grzyb", 2, 150),
        ("Razem", 3, 170),
    ]


def test_formula_like_text_stays_text(client, payments):
    payments("x", amount=10, email="e", status="CONFIRMED", modifiedAt="2026-11-10T12:00:00", beneficiary='=HYPERLINK("http://evil","klik")')
    ws, summary = sheets(export(client))
    assert ws["B2"].data_type == "s"
    assert ws["B2"].value == '=HYPERLINK("http://evil","klik")'
    assert summary["A2"].data_type == "s"


def test_end_before_start_rejected(client, payments):
    assert export(client, **{"from": "2026-11-30", "to": "2026-11-01"}).status_code == 400


def test_range_too_long_rejected(client, payments):
    assert export(client, **{"from": "2020-01-01", "to": "2026-11-01"}).status_code == 400


def test_wrong_password_rejected(client, payments, monkeypatch):
    monkeypatch.setenv("ENV", "prod")
    monkeypatch.setenv("ACCESS_PASSWORD", "sekret")
    res = client.get("/payments/export", params={"from": "2026-11-01", "to": "2026-11-30"}, headers={"x-password": "zle"})
    assert res.status_code == 401
    res = client.get("/payments/export", params={"from": "2026-11-01", "to": "2026-11-30"}, headers={"x-password": "sekret"})
    assert res.status_code == 200


def test_missing_password_rejected(client, payments):
    res = client.get("/payments/export", params={"from": "2026-11-01", "to": "2026-11-30"})
    assert res.status_code == 422
