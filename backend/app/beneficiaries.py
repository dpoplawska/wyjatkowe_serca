"""Beneficiaries (podopieczni) shown on wyjatkoweserca.pl.

Public read: GET /beneficiaries — published only, cached in-process for 60 s.
Editing: /admin/beneficiaries/*, protected by the same shared password
(`x-password`) as the payments table in the /admin panel.

Firestore layout:
  beneficiaries/{slug}            one child; slug is the /zbiorka/{slug} URL
  beneficiaries/{slug}/history    previous version of the document on every update
  counters/beneficiaries          {"next": n}, the next WS number

`number` and `transferTitle` ("WS13 - Julian Król") are assigned once on
create and never change: donations store the transfer title, so renaming a
child must not split its payments in the reports. For the same reason there
is no delete, only `published: false`.

Images are uploaded by the browser straight to the public media bucket with a
short-lived signed URL; saving a beneficiary checks the objects exist.
"""
import os
import re
import time
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

import nh3
from fastapi import APIRouter, Depends, HTTPException, Path, Request
from google.cloud import firestore as gcf
from pydantic import BaseModel, Field, field_validator

from app.db import get_firestore_client
from app.limiter import limiter
from app.routes import require_admin_password
from app.storage import get_bucket, signed_url

router = APIRouter()

COLLECTION = "beneficiaries"
COUNTER = ("counters", "beneficiaries")
# Same bucket as REACT_APP_FIREBASE_STORAGE_BUCKET on the website (public images).
MEDIA_BUCKET = os.getenv("PUBLIC_MEDIA_BUCKET", "wyjatkowe-serca.firebasestorage.app")
IMAGE_PREFIX = "beneficiaries/"
IMAGE_PATH = re.compile(r"^beneficiaries/[A-Za-z0-9._-]+(?:/[A-Za-z0-9._-]+)?$")
IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
UPLOAD_URL_TTL = timedelta(minutes=15)
SLUG = r"^[a-z0-9]+(?:_[a-z0-9]+)*$"
# /zbiorka/fundacja is the foundation's own fundraiser page.
RESERVED_SLUGS = {"fundacja"}
CACHE_TTL_S = 60
ALLOWED_TAGS = {"p", "br", "b", "strong", "i", "em", "u", "ul", "ol", "li", "a"}


# --- models ----------------------------------------------------------------


def sanitize_description(html: str) -> str:
    # Rendered with dangerouslySetInnerHTML next to the donation form: this is
    # the trust boundary, whoever knows the panel password.
    return nh3.clean(
        html,
        tags=ALLOWED_TAGS,
        attributes={"a": {"href"}},
        url_schemes={"https", "mailto"},
    )


class BeneficiaryIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    disorder: list[str] = Field(default_factory=list, max_length=10)
    description: str = Field(min_length=1, max_length=40_000)
    images: list[str] = Field(min_length=1, max_length=12)  # first one goes on the card
    afterHeartTransplant: bool = False
    angel: bool = False
    published: bool = False

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Imię jest za krótkie")
        return v

    @field_validator("disorder")
    @classmethod
    def _clean_disorders(cls, v: list[str]) -> list[str]:
        return [d.strip()[:200] for d in v if d.strip()]

    @field_validator("description")
    @classmethod
    def _sanitize(cls, v: str) -> str:
        clean = sanitize_description(v)
        if not re.sub(r"<[^>]*>|&nbsp;|\s", "", clean):
            raise ValueError("Opis nie może być pusty")
        return clean

    @field_validator("images")
    @classmethod
    def _paths(cls, v: list[str]) -> list[str]:
        for p in v:
            if not IMAGE_PATH.match(p) or ".." in p:
                raise ValueError(f"Nieprawidłowa ścieżka zdjęcia: {p}")
        if len(set(v)) != len(v):
            raise ValueError("To samo zdjęcie jest dodane dwa razy")
        return v


class BeneficiaryCreate(BeneficiaryIn):
    id: str = Field(pattern=SLUG, min_length=3, max_length=60)
    # WS number chosen in the form; None means the next one from the counter.
    number: int | None = Field(default=None, ge=1, le=9999)

    @field_validator("id")
    @classmethod
    def _not_reserved(cls, v: str) -> str:
        if v in RESERVED_SLUGS:
            raise ValueError("Ten adres jest zarezerwowany")
        return v


class ImageUploadRequest(BaseModel):
    contentType: str
    size: int = Field(gt=0, le=MAX_IMAGE_BYTES)


# --- serialization ---------------------------------------------------------


def media_url(path: str) -> str:
    return f"https://firebasestorage.googleapis.com/v0/b/{MEDIA_BUCKET}/o/{quote(path, safe='')}?alt=media"


def _to_public(doc_id: str, d: dict) -> dict:
    # Same shape as the website's Beneficiary type.
    return {
        "id": doc_id,
        "number": d["number"],
        "name": d["name"],
        "disorder": d.get("disorder", []),
        "sectionsImageUrl": [media_url(p) for p in d["images"]],
        "moreInfoLink": f"/zbiorka/{doc_id}",
        "transferTitle": d.get("transferTitle", ""),
        "description": d["description"],
        "afterHeartTransplant": d.get("afterHeartTransplant", False),
        "angel": d.get("angel", False),
    }


def _to_admin(doc_id: str, d: dict) -> dict:
    return _to_public(doc_id, d) | {"images": d["images"], "published": d.get("published", False)}


def _now() -> datetime:
    return datetime.now(timezone.utc)


# --- public read -----------------------------------------------------------

_cache: dict = {"at": 0.0, "data": None}


def invalidate_cache() -> None:
    # Clears only this Cloud Run instance; others refresh after CACHE_TTL_S.
    _cache["data"] = None


@router.get("/beneficiaries")
@limiter.limit("60/minute")
def list_beneficiaries(request: Request) -> list[dict]:
    if _cache["data"] is None or time.monotonic() - _cache["at"] > CACHE_TTL_S:
        snaps = get_firestore_client().collection(COLLECTION).where("published", "==", True).stream()
        data = sorted((_to_public(s.id, s.to_dict()) for s in snaps), key=lambda b: b["number"])
        _cache.update(at=time.monotonic(), data=data)
    return _cache["data"]


# --- admin panel -----------------------------------------------------------


def _check_images_exist(paths: list[str]) -> None:
    bucket = get_bucket(MEDIA_BUCKET)
    missing = [p for p in paths if bucket.get_blob(p) is None]
    if missing:
        raise HTTPException(400, "Nie znaleziono wgranych zdjęć: " + ", ".join(missing))


@router.get("/admin/beneficiaries")
def admin_list(_: None = Depends(require_admin_password)) -> list[dict]:
    snaps = get_firestore_client().collection(COLLECTION).stream()
    return sorted((_to_admin(s.id, s.to_dict()) for s in snaps), key=lambda b: b["number"])


def _next_number(db, tx=None) -> int:
    counter = db.collection(COUNTER[0]).document(COUNTER[1])
    return (counter.get(transaction=tx).to_dict() or {}).get("next", 1)


@router.get("/admin/beneficiaries/next-number")
def admin_next_number(_: None = Depends(require_admin_password)) -> dict:
    return {"next": _next_number(get_firestore_client())}


@gcf.transactional
def _create_tx(tx, db, slug: str, data: dict, requested: int | None) -> int:
    ref = db.collection(COLLECTION).document(slug)
    counter = db.collection(COUNTER[0]).document(COUNTER[1])
    # In a Firestore transaction every read must come before any write.
    if ref.get(transaction=tx).exists:
        raise HTTPException(409, "Podopieczny z takim adresem już istnieje")
    next_number = _next_number(db, tx)
    number = requested or next_number
    taken = db.collection(COLLECTION).where("number", "==", number).get(transaction=tx)
    if taken:
        raise HTTPException(409, f"Numer WS{number} ma już inny podopieczny")
    # A number above the counter moves it past; a free lower one (a gap) leaves it.
    tx.set(counter, {"next": max(next_number, number + 1)})
    tx.set(ref, data | {"number": number, "transferTitle": f"WS{number} - {data['name']}"})
    return number


@router.post("/admin/beneficiaries", status_code=201)
@limiter.limit("30/hour")
def admin_create(request: Request, body: BeneficiaryCreate, _: None = Depends(require_admin_password)) -> dict:
    _check_images_exist(body.images)
    db = get_firestore_client()
    now = _now()
    data = body.model_dump(exclude={"id", "number"}) | {"createdAt": now, "updatedAt": now}
    number = _create_tx(db.transaction(), db, body.id, data, body.number)
    invalidate_cache()
    return {"id": body.id, "number": number, "transferTitle": f"WS{number} - {body.name}"}


@router.put("/admin/beneficiaries/{slug}")
@limiter.limit("120/hour")
def admin_update(
    request: Request,
    body: BeneficiaryIn,
    slug: str = Path(pattern=SLUG),
    _: None = Depends(require_admin_password),
) -> dict:
    ref = get_firestore_client().collection(COLLECTION).document(slug)
    snap = ref.get()
    if not snap.exists:
        raise HTTPException(404, "Nie ma takiego podopiecznego")
    _check_images_exist(body.images)
    ref.collection("history").add(snap.to_dict() | {"replacedAt": _now()})
    ref.update(body.model_dump() | {"updatedAt": _now()})  # number and transferTitle stay
    invalidate_cache()
    return {"id": slug}


@router.post("/admin/beneficiaries/{slug}/image-upload")
@limiter.limit("60/hour")
def admin_image_upload(
    request: Request,
    body: ImageUploadRequest,
    slug: str = Path(pattern=SLUG),
    _: None = Depends(require_admin_password),
) -> dict:
    ext = IMAGE_TYPES.get(body.contentType)
    if not ext:
        raise HTTPException(400, "Dozwolone formaty zdjęć: JPG, PNG, WEBP")
    path = f"{IMAGE_PREFIX}{slug}/{uuid.uuid4().hex}.{ext}"
    # Signed into the URL, so Storage itself rejects another type or a bigger file.
    headers = {"Content-Type": body.contentType, "x-goog-content-length-range": f"0,{MAX_IMAGE_BYTES}"}
    url = signed_url(get_bucket(MEDIA_BUCKET).blob(path), "PUT", UPLOAD_URL_TTL, headers=headers)
    return {"uploadUrl": url, "path": path, "headers": headers, "previewUrl": media_url(path)}
