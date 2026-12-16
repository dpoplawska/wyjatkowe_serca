from datetime import date
from unittest.mock import patch

import pytest

from app import parent
from app.parent import (
    SHEET_CHILDREN, SHEET_INVOICES, SHEET_REGISTER,
    build_subaccount, codes_for_email, column_letter, fetch_register, find_columns,
    grosze, parse_date,
)

TODAY = date(2026, 12, 11)


def reg(day, amount, typ, code="WS6", fee: object = "", net: object = "", status="Przypisane", fv=""):
    return {"date": day, "amount": amount, "code": code, "type": typ, "invoice": fv,
            "fee": fee, "net": net, "status": status}


def snapshot(register=(), children=(), invoices=()):
    return {SHEET_REGISTER: list(register), SHEET_CHILDREN: list(children), SHEET_INVOICES: list(invoices)}


@pytest.fixture
def register():
    holder = {}
    with patch("app.parent.register_snapshot", side_effect=lambda: holder["snap"]):
        yield lambda snap: holder.__setitem__("snap", snap)


def call(client, email="mama@wp.pl"):
    return client.get("/parent/subaccounts", headers={"Authorization": f"Bearer dev:{email}"})


# --- parsers ---------------------------------------------------------------

def test_grosze_accepts_numbers_and_polish_text():
    assert grosze(12.5) == 1250
    assert grosze(-0.1) == -10
    assert grosze("1 234,56 zł") == 123456
    assert grosze("") is None and grosze("–") is None and grosze("abc") is None


def test_parse_date_serial_and_text():
    assert parse_date(46296) == date(2026, 10, 1)
    assert parse_date("05.10.2026") == date(2026, 10, 5)
    assert parse_date("2026-10-05") == date(2026, 10, 5)
    assert parse_date("") is None and parse_date("jutro") is None


def test_column_letters():
    assert [column_letter(i) for i in (0, 11, 25, 26, 27)] == ["A", "L", "Z", "AA", "AB"]


def test_find_columns_is_case_and_space_insensitive():
    headers = ["Data", "Kwota", "Kod  podopiecznego", "Kontrahent", "Opis", "TYP"]
    assert find_columns(headers, parent.REGISTER_COLUMNS) == {"date": 0, "amount": 1, "code": 2, "type": 5}


# --- matching ----------------------------------------------------------------

def test_codes_for_email_matches_either_parent_ignoring_case():
    children = [
        {"code": "WS6", "email1": "Mama@WP.pl", "email2": "tata@gmail.com"},
        {"code": "ws 7", "email1": "inna@wp.pl", "email2": "mama@wp.pl"},
        {"code": "WS8", "email1": "obca@wp.pl", "email2": ""},
        {"code": "", "email1": "mama@wp.pl"},
    ]
    assert codes_for_email(children, "mama@wp.pl") == ["WS6", "WS7"]
    assert codes_for_email(children, "tata@gmail.com") == ["WS6"]
    assert codes_for_email(children, "nikt@wp.pl") == []


# --- balance -----------------------------------------------------------------

def test_balance_card_years_and_history():
    snap = snapshot(register=[
        reg(46023, 16084.51, "Saldo początkowe", net=16084.51),            # 2026-01-01
        reg("10.09.2026", 200, "Darowizna", fee=10, net=190),
        reg("15.09.2025", 100, "Darowizna", net=100),                     # previous year, no fee
        reg("01.10.2026", -50, "Leki", net=-50, fv="FV:abc"),
        reg("02.10.2026", 999, "Darowizna", code="WS7", fee=49.95, net=949.05),  # other child
        reg("03.10.2026", 500, "Darowizna", status="Do sprawdzenia"),      # not assigned yet
        reg("04.10.2026", -300, "Wypłata zwrotu", status="Wypłata zwrotu"),
    ])
    s = build_subaccount(snap, "WS6", TODAY)
    assert s["year"] == {"year": 2026, "opening": 100.0, "income": 16284.51, "fee": 10.0,
                         "expense": 50.0, "balance": 16324.51, "toPay": 0.0}
    assert s["years"] == [
        {"year": 2025, "income": 100.0, "fee": 0.0, "expense": 0.0, "balance": 100.0},
        {"year": 2026, "income": 16284.51, "fee": 10.0, "expense": 50.0, "balance": 16324.51},
    ]
    assert s["incomeByCategory"] == [{"category": "Saldo początkowe", "amount": 16084.51},
                                     {"category": "Darowizna", "amount": 300.0}]
    assert s["costByCategory"] == [{"category": "Leki", "amount": 50.0}]
    assert [h["date"] for h in s["history"]] == ["2026-10-01", "2026-09-10", "2026-01-01", "2025-09-15"]
    assert s["history"][0] == {"date": "2026-10-01", "operation": "Leki", "invoice": "FV:abc",
                               "income": None, "fee": None, "expense": 50.0, "balance": 16324.51}
    assert s["history"][1]["fee"] == 10.0 and s["history"][1]["balance"] == 16374.51


def test_net_falls_back_to_amount_minus_fee():
    snap = snapshot(register=[reg("10.09.2026", 100, "Darowizna", fee=-5), reg("11.09.2026", -20, "Leki")])
    assert build_subaccount(snap, "WS6", TODAY)["year"]["balance"] == 75.0


def test_invoices_and_amount_to_pay():
    snap = snapshot(invoices=[
        {"code": "WS6", "date": "01.11.2026", "number": "1/11", "category": "Leki", "amount": 120,
         "currency": "PLN", "approved": "", "status": "Zatwierdzone", "note": ""},
        {"code": "WS6", "date": "02.11.2026", "number": "2/11", "category": "Leki", "amount": 50,
         "currency": "EUR", "approved": 210.4, "status": "Zatwierdzone", "note": ""},
        {"code": "WS6", "date": "03.11.2026", "number": "3/11", "category": "Inne koszty", "amount": 80,
         "currency": "PLN", "approved": "", "status": "Odrzucone", "note": "Brak pliku"},
        {"code": "WS6", "date": "04.10.2026", "number": "9/10", "category": "Leki", "amount": 30,
         "currency": "", "approved": "", "status": "Wypłacone", "note": ""},
        {"code": "WS7", "date": "01.11.2026", "number": "x", "amount": 1000, "status": "Zatwierdzone"},
    ])
    s = build_subaccount(snap, "WS6", TODAY)
    assert s["year"]["toPay"] == 330.4
    assert [i["number"] for i in s["invoices"]] == ["3/11", "2/11", "1/11", "9/10"]
    assert s["invoices"][0]["note"] == "Brak pliku"


# --- endpoint ----------------------------------------------------------------

def test_requires_google_token(client, register):
    assert client.get("/parent/subaccounts").status_code == 401
    assert client.get("/parent/subaccounts", headers={"Authorization": "Bearer nonsense"}).status_code == 401


def test_parent_sees_only_own_children_and_no_donors(client, register):
    register(snapshot(
        register=[{**reg("10.09.2026", 200, "Darowizna", fee=10, net=190), "kontrahent": "Jan Darczyńca"}],
        children=[{"code": "WS6", "email1": "mama@wp.pl"}, {"code": "WS7", "email1": "inna@wp.pl"}],
    ))
    res = call(client)
    assert res.status_code == 200
    assert res.headers["cache-control"] == "no-store"
    body = res.json()
    assert [s["code"] for s in body["subaccounts"]] == ["WS6"]
    assert body["asOf"] == "2026-09-10"
    assert "Darczyńca" not in res.text


def test_unknown_email_gets_empty_list(client, register):
    register(snapshot(children=[{"code": "WS6", "email1": "mama@wp.pl"}]))
    assert call(client, "obcy@gmail.com").json()["subaccounts"] == []


def test_register_unavailable_is_503(client):
    with patch("app.parent.register_snapshot", side_effect=parent.RegisterUnavailable()):
        assert call(client).status_code == 503


# --- what is requested from the Sheets API -------------------------------------

class FakeSession:
    def __init__(self, headers):
        self.headers = headers
        self.ranges = []

    def get(self, url, params, timeout):
        self.ranges.append(params["ranges"])

        class Res:
            status_code = 200

        res = Res()
        if params["majorDimension"] == "ROWS":
            res.json = lambda: {"valueRanges": [{"values": [self.headers[r.split("!")[0].strip("'")]]}
                                                for r in params["ranges"]]}
        else:
            res.json = lambda: {"valueRanges": [{"values": [["x"]]} for _ in params["ranges"]]}
        return res


def test_fetch_requests_only_whitelisted_columns():
    session = FakeSession({
        "Rejestr": ["Data", "Kwota", "Kod podopiecznego", "Kontrahent", "Opis", "Typ", "Nr FV", "Uwagi",
                    "Prowizja", "Na subkonto", "Status", "ID operacji"],
        "Podopieczni": ["Kod", "Imię i nazwisko", "ID arkusza rodzica", "Data urodzenia", "Rodzic 1",
                        "Telefon 1", "E-mail 1", "Rodzic 2", "Telefon 2", "E-mail 2", "Adres"],
        "Faktury do rozliczenia": ["Kod podopiecznego", "Data wystawienia faktury", "NIP wystawcy", "Status"],
    })
    data = fetch_register(session)
    columns = session.ranges[1]
    assert "'Rejestr'!D2:D" not in columns and "'Rejestr'!E2:E" not in columns and "'Rejestr'!H2:H" not in columns
    assert sorted(c for c in columns if c.startswith("'Podopieczni'")) == \
        ["'Podopieczni'!A2:A", "'Podopieczni'!G2:G", "'Podopieczni'!J2:J"]
    assert "'Faktury do rozliczenia'!C2:C" not in columns
    assert set(data[SHEET_REGISTER][0]) == {"date", "amount", "code", "type", "invoice", "fee", "net", "status"}


def test_fetch_fails_when_register_columns_missing():
    session = FakeSession({"Rejestr": ["Data"], "Podopieczni": ["Kod", "E-mail 1"],
                           "Faktury do rozliczenia": ["Kod podopiecznego", "Status"]})
    with pytest.raises(parent.RegisterUnavailable):
        fetch_register(session)


# --- admin preview -------------------------------------------------------------

CHILDREN = [{"code": "WS6", "email1": "mama@wp.pl"}, {"code": "WS12", "email1": "inna@wp.pl"},
            {"code": "WS7", "email1": "tata@wp.pl"}]


def test_admin_gets_all_codes_and_no_subaccount_by_default(client, register):
    register(snapshot(children=CHILDREN))
    body = call(client, "admin@wyjatkoweserca.pl").json()
    assert body["admin"] == {"email": "admin@wyjatkoweserca.pl", "codes": ["WS6", "WS7", "WS12"]}
    assert body["subaccounts"] == []


def test_admin_opens_any_code(client, register):
    register(snapshot(children=CHILDREN))
    res = client.get("/parent/subaccounts", params={"code": "ws 12"},
                     headers={"Authorization": "Bearer dev:admin@wyjatkoweserca.pl"})
    assert [s["code"] for s in res.json()["subaccounts"]] == ["WS12"]
    res = client.get("/parent/subaccounts", params={"code": "WS99"},
                     headers={"Authorization": "Bearer dev:admin@wyjatkoweserca.pl"})
    assert res.status_code == 404


def test_admin_preview_as_parent_matches_parent_view(client, register):
    register(snapshot(register=[reg("10.09.2026", 200, "Darowizna", fee=10, net=190)], children=CHILDREN))
    as_parent = call(client, "mama@wp.pl").json()
    preview = client.get("/parent/subaccounts", params={"as": "Mama@WP.pl"},
                         headers={"Authorization": "Bearer dev:admin@wyjatkoweserca.pl"}).json()
    assert preview["email"] == "mama@wp.pl"
    assert preview["subaccounts"] == as_parent["subaccounts"]
    assert "admin" not in as_parent


def test_non_admin_cannot_preview_or_pick_code(client, register):
    register(snapshot(children=CHILDREN))
    for params in ({"as": "inna@wp.pl"}, {"code": "WS12"}):
        res = client.get("/parent/subaccounts", params=params, headers={"Authorization": "Bearer dev:mama@wp.pl"})
        assert res.status_code == 403


def test_admin_requires_workspace_account(client, register):
    register(snapshot(children=CHILDREN))
    claims = {"email": "admin@wyjatkoweserca.pl", "email_verified": True}
    with patch("google.oauth2.id_token.verify_oauth2_token", return_value=claims):
        res = client.get("/parent/subaccounts", params={"code": "WS6"}, headers={"Authorization": "Bearer real"})
        assert res.status_code == 403
    with patch("google.oauth2.id_token.verify_oauth2_token", return_value={**claims, "hd": "wyjatkoweserca.pl"}):
        res = client.get("/parent/subaccounts", params={"code": "WS6"}, headers={"Authorization": "Bearer real"})
        assert res.status_code == 200


def test_staff_accounts_are_admins(client, register):
    register(snapshot(children=CHILDREN))
    for email in ("marta.zawadzka@wyjatkoweserca.pl", "joanna.suchodolska@wyjatkoweserca.pl"):
        assert "admin" in call(client, email).json()
    assert "admin" not in call(client, "ktos@wyjatkoweserca.pl").json()
