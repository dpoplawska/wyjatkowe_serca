"""One-off: load the beneficiaries that used to be hardcoded on the website into Firestore.

    cd backend && ENV=prod pipenv run python -m scripts.seed_beneficiaries scripts/beneficiaries_seed.json [--dry-run]

The JSON comes from frontend/app/scripts/export-beneficiaries.ts. Each child
keeps its slug (so /zbiorka/<slug> links keep working), its WS number and its
transfer title exactly as historic donations store it (angels have none).
Images stay where they are in the bucket; only their paths are stored.

Safe to re-run: existing documents are left untouched and the WS counter only
ever moves forward.
"""
import json
import sys
from datetime import datetime, timezone

from app.beneficiaries import COLLECTION, COUNTER, BeneficiaryIn
from app.db import get_firestore_client


def build(rows: list[dict]) -> dict[str, dict]:
    docs, numbers = {}, set()
    now = datetime.now(timezone.utc)
    for b in rows:
        number = int(b["number"])
        title = b.get("transferTitle", "")
        if title and not title.startswith(f"WS{number} - "):
            raise ValueError(f"{b['id']}: transfer title {title!r} does not match WS{number}")
        if number in numbers or b["id"] in docs:
            raise ValueError(f"{b['id']}: duplicate id or WS{number}")
        numbers.add(number)
        clean = BeneficiaryIn(
            name=b["name"],
            disorder=b["disorder"],
            description=b["description"],
            images=b["images"],
            afterHeartTransplant=b.get("afterHeartTransplant", False),
            angel=b.get("angel", False),
            published=True,
        )
        docs[b["id"]] = clean.model_dump() | {
            "number": number,
            "transferTitle": title,
            "createdAt": now,
            "updatedAt": now,
            "createdBy": "migration",
        }
    return docs


def main(path: str, dry_run: bool = False) -> None:
    with open(path, encoding="utf-8") as f:
        docs = build(json.load(f))
    top = max(d["number"] for d in docs.values())
    if dry_run:
        for slug, d in docs.items():
            print(f"WS{d['number']:<3} {slug:<22} {d['transferTitle']!r} images={len(d['images'])}")
        print(f"{len(docs)} podopiecznych OK, następny numer: WS{top + 1} (nic nie zapisano)")
        return

    db = get_firestore_client()
    written = 0
    for slug, data in docs.items():
        ref = db.collection(COLLECTION).document(slug)
        if ref.get().exists:
            print(f"Pomijam {slug}: już istnieje")
            continue
        ref.set(data)
        written += 1
    counter = db.collection(COUNTER[0]).document(COUNTER[1])
    current = (counter.get().to_dict() or {}).get("next", 1)
    counter.set({"next": max(current, top + 1)})
    print(f"Zapisano {written} z {len(docs)} podopiecznych, następny numer: WS{max(current, top + 1)}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--dry-run"]
    main(args[0], dry_run="--dry-run" in sys.argv)
