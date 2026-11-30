from unittest.mock import MagicMock, patch

import pytest

from app import beneficiaries as ben

ADMIN = {"x-password": "any"}


class FakeBucket:
    """Public media bucket: `existing` object paths, get_blob/blob like GCS."""

    def __init__(self, existing=()):
        self.existing = set(existing)

    def get_blob(self, path):
        return MagicMock(name=path) if path in self.existing else None

    def blob(self, path):
        return MagicMock(name=path)


@pytest.fixture
def bucket():
    return FakeBucket()


@pytest.fixture(autouse=True)
def setup(db, bucket):
    ben.invalidate_cache()
    with patch("app.beneficiaries.get_firestore_client", return_value=db), \
         patch("app.beneficiaries.get_bucket", return_value=bucket), \
         patch("app.beneficiaries.signed_url", return_value="https://signed.example/put") as signer:
        yield signer
    ben.invalidate_cache()


def body(**over):
    data = {
        "name": "Julian Król",
        "disorder": ["HLHS"],
        "description": "<p>Opis <b>pogrubiony</b></p>",
        "images": ["beneficiaries/julian_krol/a.jpg"],
        "afterHeartTransplant": False,
        "angel": False,
        "published": True,
    }
    return data | over


def seed(db, slug, number, **over):
    doc = body(**over)
    doc |= {"number": number, "transferTitle": f"WS{number} - {doc['name']}"}
    db.collection("beneficiaries").document(slug).set(doc)


def create(client, bucket, slug="julian_krol", **over):
    data = body(**over)
    bucket.existing.update(data["images"])
    return client.post("/admin/beneficiaries", json=data | {"id": slug}, headers=ADMIN)


def counter(db):
    return (db.store.get("counters/beneficiaries") or {}).get("next")


# --- access ----------------------------------------------------------------


ADMIN_CALLS = [
    ("get", "/admin/beneficiaries", None),
    ("get", "/admin/beneficiaries/next-number", None),
    ("post", "/admin/beneficiaries", body() | {"id": "julian_krol"}),
    ("put", "/admin/beneficiaries/julian_krol", body()),
    ("post", "/admin/beneficiaries/julian_krol/image-upload", {"contentType": "image/jpeg", "size": 1000}),
]


@pytest.mark.parametrize("method,url,payload", ADMIN_CALLS)
def test_admin_endpoints_require_password(client, monkeypatch, method, url, payload):
    monkeypatch.setenv("ENV", "prod")
    monkeypatch.setenv("ACCESS_PASSWORD", "sekret")
    kwargs = {"json": payload} if payload is not None else {}
    assert getattr(client, method)(url, **kwargs).status_code == 422
    assert getattr(client, method)(url, headers={"x-password": "zle"}, **kwargs).status_code == 401


def test_unset_access_password_rejects_empty_password(client, monkeypatch):
    monkeypatch.setenv("ENV", "prod")
    monkeypatch.delenv("ACCESS_PASSWORD", raising=False)
    assert client.get("/admin/beneficiaries", headers={"x-password": ""}).status_code == 401


def test_correct_password_accepted(client, db, monkeypatch):
    monkeypatch.setenv("ENV", "prod")
    monkeypatch.setenv("ACCESS_PASSWORD", "sekret")
    seed(db, "julian_krol", 13)
    res = client.get("/admin/beneficiaries", headers={"x-password": "sekret"})
    assert res.status_code == 200
    assert [b["id"] for b in res.json()] == ["julian_krol"]


def test_public_list_needs_no_password(client, db, monkeypatch):
    monkeypatch.setenv("ENV", "prod")
    monkeypatch.setenv("ACCESS_PASSWORD", "sekret")
    seed(db, "julian_krol", 13)
    assert client.get("/beneficiaries").status_code == 200


# --- create ----------------------------------------------------------------


def test_create_assigns_number_and_transfer_title(client, db, bucket):
    db.collection("counters").document("beneficiaries").set({"next": 14})
    res = create(client, bucket, slug="ola_nowak", name="Ola Nowak", images=["beneficiaries/ola_nowak/x.jpg"])
    assert res.status_code == 201
    assert res.json() == {"id": "ola_nowak", "number": 14, "transferTitle": "WS14 - Ola Nowak"}
    doc = db.store["beneficiaries/ola_nowak"]
    assert doc["number"] == 14
    assert doc["transferTitle"] == "WS14 - Ola Nowak"
    assert doc["createdAt"] and doc["updatedAt"]
    assert counter(db) == 15


def test_create_starts_at_one_without_counter(client, db, bucket):
    assert create(client, bucket).json()["number"] == 1
    assert counter(db) == 2


def test_duplicate_slug_is_409_and_counter_unchanged(client, db, bucket):
    seed(db, "julian_krol", 13)
    db.collection("counters").document("beneficiaries").set({"next": 14})
    res = create(client, bucket, slug="julian_krol", name="Inny Julian")
    assert res.status_code == 409
    assert counter(db) == 14
    assert db.store["beneficiaries/julian_krol"]["transferTitle"] == "WS13 - Julian Król"


def test_client_cannot_set_transfer_title(client, db, bucket):
    res = create(client, bucket, transferTitle="WS99 - X")
    assert res.status_code == 201
    assert db.store["beneficiaries/julian_krol"]["transferTitle"] == "WS1 - Julian Król"


def test_next_number(client, db):
    assert client.get("/admin/beneficiaries/next-number", headers=ADMIN).json() == {"next": 1}
    db.collection("counters").document("beneficiaries").set({"next": 14})
    assert client.get("/admin/beneficiaries/next-number", headers=ADMIN).json() == {"next": 14}


def test_chosen_number_above_counter_moves_counter_past_it(client, db, bucket):
    db.collection("counters").document("beneficiaries").set({"next": 14})
    res = create(client, bucket, number=20)
    assert res.status_code == 201
    assert res.json()["transferTitle"] == "WS20 - Julian Król"
    assert db.store["beneficiaries/julian_krol"]["number"] == 20
    assert counter(db) == 21


def test_chosen_free_number_below_counter_keeps_counter(client, db, bucket):
    seed(db, "danuta_grzyb", 1)
    db.collection("counters").document("beneficiaries").set({"next": 14})
    res = create(client, bucket, number=5)
    assert res.status_code == 201
    assert db.store["beneficiaries/julian_krol"]["transferTitle"] == "WS5 - Julian Król"
    assert counter(db) == 14


def test_chosen_number_equal_to_counter_behaves_like_default(client, db, bucket):
    db.collection("counters").document("beneficiaries").set({"next": 14})
    assert create(client, bucket, number=14).json()["number"] == 14
    assert counter(db) == 15


def test_taken_number_is_409_and_nothing_written(client, db, bucket):
    seed(db, "danuta_grzyb", 1)
    db.collection("counters").document("beneficiaries").set({"next": 14})
    res = create(client, bucket, number=1)
    assert res.status_code == 409
    assert "WS1" in res.json()["detail"]
    assert "beneficiaries/julian_krol" not in db.store
    assert counter(db) == 14


def test_default_number_taken_is_409(client, db, bucket):
    # Someone already picked the counter's number by hand.
    seed(db, "danuta_grzyb", 14)
    db.collection("counters").document("beneficiaries").set({"next": 14})
    assert create(client, bucket).status_code == 409


@pytest.mark.parametrize("number", [0, -3, 10000, "abc"])
def test_bad_number_rejected(client, bucket, number):
    assert create(client, bucket, number=number).status_code == 422


def test_update_ignores_number(client, db, bucket):
    seed(db, "julian_krol", 13)
    bucket.existing.update(body()["images"])
    res = client.put("/admin/beneficiaries/julian_krol", json=body(number=99), headers=ADMIN)
    assert res.status_code == 200
    assert db.store["beneficiaries/julian_krol"]["number"] == 13


@pytest.mark.parametrize("slug", ["Julian", "julian-krol", "ab", "_x_", "fundacja", "julian__krol"])
def test_bad_slug_rejected(client, db, bucket, slug):
    assert create(client, bucket, slug=slug).status_code == 422
    assert counter(db) is None


def test_create_requires_uploaded_images(client, db):
    res = client.post("/admin/beneficiaries", json=body() | {"id": "julian_krol"}, headers=ADMIN)
    assert res.status_code == 400
    assert "beneficiaries/julian_krol/a.jpg" in res.json()["detail"]
    assert "beneficiaries/julian_krol" not in db.store


@pytest.mark.parametrize("path", [
    "images/a.jpg",
    "beneficiaries/../secrets.json",
    "beneficiaries/x/../../a.jpg",
    "beneficiaries/",
    "/beneficiaries/a.jpg",
    "beneficiaries/a/b/c.jpg",
    "beneficiaries/a b.jpg",
])
def test_bad_image_path_rejected(client, bucket, path):
    assert create(client, bucket, images=[path]).status_code == 422


def test_empty_images_rejected(client, bucket):
    assert create(client, bucket, images=[]).status_code == 422


def test_existing_root_level_image_paths_allowed(client, bucket):
    assert create(client, bucket, images=["beneficiaries/WS8-2-AgnieszkaPtaszek.JPG"]).status_code == 201


# --- sanitization ----------------------------------------------------------


def test_description_is_sanitized(client, db, bucket):
    dirty = (
        '<p onclick="x()">Tekst <b>ważny</b> <strong>s</strong> <i>i</i> <em>e</em> <u>u</u></p>'
        "<script>alert(1)</script>"
        '<img src=x onerror="alert(1)">'
        '<a href="javascript:alert(1)">zły</a> <a href="https://wyjatkoweserca.pl" target="_blank">dobry</a>'
        '<a href="mailto:a@b.pl">mail</a>'
        "<ul><li>jeden</li></ul><ol><li>dwa</li></ol><br>"
        '<h1>nagłówek</h1><div style="color:red">div</div><iframe src="https://x"></iframe>'
    )
    assert create(client, bucket, description=dirty).status_code == 201
    html = db.store["beneficiaries/julian_krol"]["description"]
    for bad in ("<script", "alert", "onerror", "onclick", "javascript:", "<img", "<h1", "<div", "style=", "<iframe", "target="):
        assert bad not in html
    for good in ("<p>", "<b>ważny</b>", "<strong>s</strong>", "<i>i</i>", "<em>e</em>", "<u>u</u>",
                 "<ul><li>jeden</li></ul>", "<ol><li>dwa</li></ol>", "<br>",
                 'href="https://wyjatkoweserca.pl"', 'href="mailto:a@b.pl"', "nagłówek", "div"):
        assert good in html


def test_description_sanitized_on_update(client, db, bucket):
    seed(db, "julian_krol", 13)
    bucket.existing.add("beneficiaries/julian_krol/a.jpg")
    res = client.put("/admin/beneficiaries/julian_krol", json=body(description="<p>ok<script>x</script></p>"), headers=ADMIN)
    assert res.status_code == 200
    assert db.store["beneficiaries/julian_krol"]["description"] == "<p>ok</p>"


@pytest.mark.parametrize("description", ["", "<p></p>", "<script>alert(1)</script>", "<p> &nbsp; </p>"])
def test_empty_description_rejected(client, bucket, description):
    assert create(client, bucket, description=description).status_code == 422


# --- update ----------------------------------------------------------------


def test_update_keeps_number_and_transfer_title_and_writes_history(client, db, bucket):
    seed(db, "julian_krol", 13, description="<p>stary opis</p>")
    bucket.existing.update(["beneficiaries/julian_krol/a.jpg", "beneficiaries/julian_krol/b.jpg"])
    res = client.put(
        "/admin/beneficiaries/julian_krol",
        json=body(name="Julian Król-Nowak", description="<p>nowy</p>",
                  images=["beneficiaries/julian_krol/b.jpg", "beneficiaries/julian_krol/a.jpg"],
                  number=1, transferTitle="WS1 - hack"),
        headers=ADMIN,
    )
    assert res.status_code == 200
    doc = db.store["beneficiaries/julian_krol"]
    assert doc["name"] == "Julian Król-Nowak"
    assert doc["number"] == 13
    assert doc["transferTitle"] == "WS13 - Julian Król"
    assert doc["images"] == ["beneficiaries/julian_krol/b.jpg", "beneficiaries/julian_krol/a.jpg"]
    history = [v for k, v in db.store.items() if k.startswith("beneficiaries/julian_krol/history/")]
    assert len(history) == 1
    assert history[0]["name"] == "Julian Król"
    assert history[0]["description"] == "<p>stary opis</p>"
    assert history[0]["replacedAt"]


def test_every_update_adds_history(client, db, bucket):
    seed(db, "julian_krol", 13)
    bucket.existing.add("beneficiaries/julian_krol/a.jpg")
    for name in ("A Be", "Ce De"):
        assert client.put("/admin/beneficiaries/julian_krol", json=body(name=name), headers=ADMIN).status_code == 200
    history = [k for k in db.store if k.startswith("beneficiaries/julian_krol/history/")]
    assert len(history) == 2


def test_update_unknown_is_404(client, bucket):
    bucket.existing.add("beneficiaries/julian_krol/a.jpg")
    assert client.put("/admin/beneficiaries/nikt_taki", json=body(), headers=ADMIN).status_code == 404


def test_update_missing_image_is_400_and_nothing_changes(client, db):
    seed(db, "julian_krol", 13)
    res = client.put("/admin/beneficiaries/julian_krol", json=body(name="Zmienione Imie"), headers=ADMIN)
    assert res.status_code == 400
    assert db.store["beneficiaries/julian_krol"]["name"] == "Julian Król"
    assert not [k for k in db.store if "/history/" in k]


def test_update_bad_image_path_is_422(client, db):
    seed(db, "julian_krol", 13)
    res = client.put("/admin/beneficiaries/julian_krol", json=body(images=["beneficiaries/../x.jpg"]), headers=ADMIN)
    assert res.status_code == 422


# --- public list -----------------------------------------------------------


def test_public_list_published_only_sorted_and_public_fields(client, db):
    seed(db, "b_second", 2, name="Bea Second")
    seed(db, "a_first", 1, name="Ala First", images=["beneficiaries/WS1-AlaFirst.JPG", "beneficiaries/a_first/2.jpg"])
    seed(db, "hidden", 3, published=False)
    seed(db, "angel_child", 4, angel=True, transferTitle="")
    res = client.get("/beneficiaries")
    assert res.status_code == 200
    data = res.json()
    assert [b["id"] for b in data] == ["a_first", "b_second", "angel_child"]
    first = data[0]
    assert set(first) == {"id", "number", "name", "disorder", "sectionsImageUrl", "moreInfoLink",
                          "transferTitle", "description", "afterHeartTransplant", "angel"}
    assert first["moreInfoLink"] == "/zbiorka/a_first"
    assert first["transferTitle"] == "WS1 - Ala First"
    assert first["sectionsImageUrl"] == [
        f"https://firebasestorage.googleapis.com/v0/b/{ben.MEDIA_BUCKET}/o/beneficiaries%2FWS1-AlaFirst.JPG?alt=media",
        f"https://firebasestorage.googleapis.com/v0/b/{ben.MEDIA_BUCKET}/o/beneficiaries%2Fa_first%2F2.jpg?alt=media",
    ]
    assert data[2]["angel"] is True


def test_admin_list_includes_hidden_with_images_and_published(client, db):
    seed(db, "b", 2, published=False)
    seed(db, "a", 1)
    data = client.get("/admin/beneficiaries", headers=ADMIN).json()
    assert [(b["id"], b["published"]) for b in data] == [("a", True), ("b", False)]
    assert data[0]["images"] == ["beneficiaries/julian_krol/a.jpg"]


def test_public_list_is_cached(client, db):
    seed(db, "a", 1)
    assert len(client.get("/beneficiaries").json()) == 1
    seed(db, "b", 2)  # written behind the API's back
    assert len(client.get("/beneficiaries").json()) == 1


def test_cache_expires(client, db, monkeypatch):
    seed(db, "a", 1)
    assert len(client.get("/beneficiaries").json()) == 1
    seed(db, "b", 2)
    now = ben.time.monotonic()
    monkeypatch.setattr(ben.time, "monotonic", lambda: now + ben.CACHE_TTL_S + 1)
    assert len(client.get("/beneficiaries").json()) == 2


def test_create_and_update_invalidate_cache(client, db, bucket):
    assert client.get("/beneficiaries").json() == []
    assert create(client, bucket).status_code == 201
    assert [b["name"] for b in client.get("/beneficiaries").json()] == ["Julian Król"]
    res = client.put("/admin/beneficiaries/julian_krol", json=body(published=False), headers=ADMIN)
    assert res.status_code == 200
    assert client.get("/beneficiaries").json() == []


# --- image upload ----------------------------------------------------------


def test_image_upload_returns_signed_url_under_child_folder(client, setup):
    res = client.post("/admin/beneficiaries/julian_krol/image-upload",
                      json={"contentType": "image/jpeg", "size": 123_000}, headers=ADMIN)
    assert res.status_code == 200
    data = res.json()
    assert data["uploadUrl"] == "https://signed.example/put"
    assert data["path"].startswith("beneficiaries/julian_krol/") and data["path"].endswith(".jpg")
    assert ben.IMAGE_PATH.match(data["path"])
    assert data["headers"] == {"Content-Type": "image/jpeg",
                               "x-goog-content-length-range": f"0,{ben.MAX_IMAGE_BYTES}"}
    assert data["previewUrl"].endswith("?alt=media")
    args, kwargs = setup.call_args
    assert args[1] == "PUT"
    assert kwargs["headers"] == data["headers"]


def test_image_upload_paths_are_unique(client):
    paths = {
        client.post("/admin/beneficiaries/a_b/image-upload",
                    json={"contentType": "image/png", "size": 1}, headers=ADMIN).json()["path"]
        for _ in range(3)
    }
    assert len(paths) == 3


@pytest.mark.parametrize("payload", [
    {"contentType": "image/gif", "size": 100},
    {"contentType": "text/html", "size": 100},
])
def test_image_upload_rejects_type(client, payload):
    assert client.post("/admin/beneficiaries/a_b/image-upload", json=payload, headers=ADMIN).status_code == 400


@pytest.mark.parametrize("size", [0, ben.MAX_IMAGE_BYTES + 1])
def test_image_upload_rejects_size(client, size):
    res = client.post("/admin/beneficiaries/a_b/image-upload",
                      json={"contentType": "image/jpeg", "size": size}, headers=ADMIN)
    assert res.status_code == 422


def test_image_upload_rejects_bad_slug(client):
    res = client.post("/admin/beneficiaries/..%2Fx/image-upload",
                      json={"contentType": "image/jpeg", "size": 1}, headers=ADMIN)
    assert res.status_code in (404, 422)
