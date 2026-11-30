import json
from pathlib import Path
from unittest.mock import patch

from scripts import seed_beneficiaries as seed

SEED = Path(__file__).resolve().parent.parent / "scripts" / "beneficiaries_seed.json"


def test_seed_file_is_valid():
    rows = json.loads(SEED.read_text(encoding="utf-8"))
    docs = seed.build(rows)
    assert len(docs) == 13
    assert sorted(d["number"] for d in docs.values()) == list(range(1, 14))
    assert all(p.startswith("beneficiaries/") for d in docs.values() for p in d["images"])
    assert docs["julian_krol"]["transferTitle"] == "WS13 - Julian Król"
    assert {s for s, d in docs.items() if d["angel"]} == {"basia_mroz", "kamil_dudek"}
    assert all(d["published"] for d in docs.values())


def test_seed_writes_docs_and_counter_and_is_rerunnable(db, capsys):
    with patch("scripts.seed_beneficiaries.get_firestore_client", return_value=db):
        seed.main(str(SEED))
        assert db.store["counters/beneficiaries"] == {"next": 14}
        assert db.store["beneficiaries/danuta_grzyb"]["transferTitle"] == "WS1 - Danuta Grzyb"
        db.store["beneficiaries/danuta_grzyb"]["name"] = "Edited in panel"
        db.store["counters/beneficiaries"] = {"next": 20}
        seed.main(str(SEED))
    assert db.store["beneficiaries/danuta_grzyb"]["name"] == "Edited in panel"
    assert db.store["counters/beneficiaries"] == {"next": 20}
    assert "Zapisano 0 z 13" in capsys.readouterr().out


def test_seed_public_list_matches(client, db):
    from app import beneficiaries as ben
    ben.invalidate_cache()
    with patch("scripts.seed_beneficiaries.get_firestore_client", return_value=db), \
         patch("app.beneficiaries.get_firestore_client", return_value=db):
        seed.main(str(SEED))
        data = client.get("/beneficiaries").json()
    ben.invalidate_cache()
    assert [b["number"] for b in data] == list(range(1, 14))
    assert data[7]["sectionsImageUrl"][0].endswith("/o/beneficiaries%2FWS8-2-AgnieszkaPtaszek.JPG?alt=media")
