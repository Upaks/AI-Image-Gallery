"""Tests for the bearer-token authentication and ownership checks in main.py.

Run from the backend folder:  python -m pytest tests -q
Supabase is replaced by a small in-memory fake, so no network or real keys are needed.
"""
import os
import sys

os.environ.setdefault("SUPABASE_URL", "https://project.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-key")
os.environ.setdefault("AI_SERVICE", "mock")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from fastapi.testclient import TestClient

import main

STORAGE_URL = "https://project.supabase.co/storage/v1/object/public/images/u1/a.jpg"


class FakeQuery:
    def __init__(self, db, table):
        self.db, self.table, self.filters, self.single_row = db, table, [], False
        db.calls.append(table)

    def select(self, *_a, **_k): return self
    def limit(self, *_a): return self
    def range(self, *_a): return self
    def order(self, *_a): return self
    def or_(self, *_a): return self
    def contains(self, *_a): return self
    def in_(self, *_a): return self
    def neq(self, key, value):
        self.filters.append(("neq", key, value)); return self
    def eq(self, key, value):
        self.filters.append(("eq", key, value)); self.db.eq_log.append((self.table, key, value)); return self
    def single(self):
        self.single_row = True; return self
    def insert(self, *_a): return self
    def update(self, *_a): return self

    def execute(self):
        rows = self.db.tables.get(self.table, [])
        for kind, key, value in self.filters:
            rows = [r for r in rows if (r.get(key) == value) == (kind == "eq")]
        data = (rows[0] if rows else None) if self.single_row else rows
        return type("Result", (), {"data": data})()


class FakeAuth:
    def __init__(self, tokens, db):
        self.tokens, self.db = tokens, db

    def get_user(self, token):
        self.db.get_user_calls += 1
        if token not in self.tokens:
            raise Exception("invalid JWT")
        return type("Resp", (), {"user": type("U", (), {"id": self.tokens[token]})()})()


class FakeBucket:
    def __init__(self, db):
        self.db = db

    def create_signed_url(self, path, expires_in):
        self.db.signed_paths.append((path, expires_in))
        if self.db.sign_error:
            raise Exception("storage unavailable")
        return {"signedURL": self.db.sign_format.format(path=path)}


class FakeStorage:
    def __init__(self, db):
        self.db = db

    def from_(self, bucket):
        assert bucket == "images"
        return FakeBucket(self.db)


class FakeSupabase:
    def __init__(self):
        self.calls, self.eq_log, self.get_user_calls = [], [], 0
        self.signed_paths, self.sign_error = [], False
        self.sign_format = "https://project.supabase.co/storage/v1/object/sign/images/{path}?token=t"
        self.storage = FakeStorage(self)
        self.tables = {
            "images": [
                {"id": 1, "user_id": "u1", "original_path": "https://project.supabase.co/storage/v1/object/public/images/u1/a.jpg"},
                {"id": 2, "user_id": "u2", "original_path": "https://project.supabase.co/storage/v1/object/public/images/u2/b.jpg"},
                # a row whose file path is not in its owner's folder
                {"id": 4, "user_id": "u1", "original_path": "https://project.supabase.co/storage/v1/object/public/images/u2/stolen.jpg"},
            ],
            "image_metadata": [
                {"image_id": 1, "user_id": "u1", "tags": ["a"], "colors": ["#fff"], "images": {"id": 1, "user_id": "u1"}},
                {"image_id": 2, "user_id": "u2", "tags": ["a"], "colors": ["#fff"], "images": {"id": 2, "user_id": "u2"}},
                {"image_id": 3, "user_id": "u1", "tags": ["a"], "colors": ["#fff"], "images": {"id": 3, "user_id": "u1"}},
                # A forged row: owned by u1, but pointing at u2's image (RLS only checks metadata.user_id)
                {"image_id": 2, "user_id": "u1", "tags": ["a"], "colors": ["#fff"], "images": {"id": 2, "user_id": "u2"}},
            ],
        }
        self.auth = FakeAuth({"tok-u1": "u1", "tok-u2": "u2"}, self)

    def table(self, name):
        return FakeQuery(self, name)


@pytest.fixture
def env(monkeypatch):
    fake = FakeSupabase()
    started = []

    async def fake_process(request):  # never run the real AI
        started.append((request.image_id, request.image_url))

    monkeypatch.setattr(main, "supabase", fake)
    monkeypatch.setattr(main, "process_image_async", fake_process)
    monkeypatch.setattr(main, "supabase_url", "https://project.supabase.co")
    main._token_cache.clear()
    # No `with` block, so the model-preload startup hook is not triggered
    return type("Env", (), {"client": TestClient(main.app), "fake": fake, "started": started})()


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def body(user_id="u1", image_id=1, url=STORAGE_URL):
    return {"image_id": image_id, "user_id": user_id, "image_url": url}


class TestRolloutMode:
    """AUTH_ENFORCE off (the default): the old frontend keeps working."""

    def test_requests_without_a_token_still_work(self, env, monkeypatch):
        monkeypatch.setattr(main, "AUTH_ENFORCE", False)
        assert env.client.get("/api/similar/1", params={"user_id": "u1"}).status_code == 200
        assert env.client.post("/api/process-image", json=body()).status_code == 200

    def test_a_verified_token_is_used_when_no_user_id_is_sent(self, env, monkeypatch):
        monkeypatch.setattr(main, "AUTH_ENFORCE", False)
        r = env.client.get("/api/similar/1", headers=bearer("tok-u1"))
        assert r.status_code == 200

    def test_health_stays_public(self, env):
        assert env.client.get("/api/health").status_code == 200


class TestEnforced:
    @pytest.fixture(autouse=True)
    def _on(self, monkeypatch):
        monkeypatch.setattr(main, "AUTH_ENFORCE", True)

    @pytest.mark.parametrize("method,url", [
        ("get", "/api/similar/1?user_id=u1"),
        ("get", "/api/search?user_id=u1"),
        ("post", "/api/process-image"),
    ])
    def test_no_token_is_401(self, env, method, url):
        r = getattr(env.client, method)(url, **({"json": body()} if method == "post" else {}))
        assert r.status_code == 401

    def test_invalid_token_is_401(self, env):
        r = env.client.get("/api/similar/1", params={"user_id": "u1"}, headers=bearer("nope"))
        assert r.status_code == 401

    def test_malformed_authorization_header_is_401(self, env):
        r = env.client.get("/api/similar/1", params={"user_id": "u1"}, headers={"Authorization": "tok-u1"})
        assert r.status_code == 401

    def test_claiming_another_users_id_is_403(self, env):
        r = env.client.get("/api/similar/1", params={"user_id": "u2"}, headers=bearer("tok-u1"))
        assert r.status_code == 403

    def test_someone_elses_image_is_404_not_a_leak(self, env):
        # u1 is signed in and asks about image 2, which belongs to u2
        r = env.client.get("/api/similar/2", params={"user_id": "u1"}, headers=bearer("tok-u1"))
        assert r.status_code == 404
        assert env.client.post("/api/process-image", json=body(image_id=2), headers=bearer("tok-u1")).status_code == 404
        assert env.started == []

    def test_own_image_works_and_user_id_may_be_omitted(self, env):
        assert env.client.get("/api/similar/1", params={"user_id": "u1"}, headers=bearer("tok-u1")).status_code == 200
        r = env.client.get("/api/similar/1", headers=bearer("tok-u1"))
        assert r.status_code == 200

    def test_similar_only_looks_at_the_callers_own_metadata(self, env):
        env.client.get("/api/similar/1", headers=bearer("tok-u1"))
        assert ("image_metadata", "user_id", "u1") in env.fake.eq_log
        assert ("image_metadata", "user_id", "u2") not in env.fake.eq_log

    def test_search_uses_the_token_user_even_without_user_id(self, env):
        r = env.client.get("/api/search", params={"query": "a"}, headers=bearer("tok-u1"))
        assert r.status_code == 200
        assert ("images", "user_id", "u1") in env.fake.eq_log
        assert ("image_metadata", "user_id", "u1") in env.fake.eq_log  # the inner lookups are scoped too

    def test_process_image_accepts_own_image_from_this_projects_storage(self, env):
        r = env.client.post("/api/process-image", json=body(), headers=bearer("tok-u1"))
        assert r.status_code == 200
        assert [s[0] for s in env.started] == [1]

    def test_process_image_rejects_urls_outside_this_projects_storage(self, env):
        r = env.client.post("/api/process-image", json=body(url="http://169.254.169.254/latest/meta-data"), headers=bearer("tok-u1"))
        assert r.status_code == 400
        assert env.started == []

    def test_a_verified_token_is_cached_briefly(self, env):
        for _ in range(3):
            env.client.get("/api/similar/1", headers=bearer("tok-u1"))
        assert env.fake.get_user_calls == 1

    def test_similar_never_returns_an_image_owned_by_someone_else(self, env):
        # u1 has a forged metadata row pointing at u2's image 2; it must not surface in u1's results
        r = env.client.get("/api/similar/1", headers=bearer("tok-u1"))
        assert r.status_code == 200
        returned = [img["id"] for img in r.json()["data"]]
        assert 3 in returned
        assert 2 not in returned

    def test_similar_limit_is_capped(self, env):
        assert env.client.get("/api/similar/1", params={"limit": 100000}, headers=bearer("tok-u1")).status_code == 200


class TestCors:
    def test_preflight_allows_the_authorization_header(self, env):
        # Cross-origin calls carrying a bearer token make the browser send a preflight first
        r = env.client.options(
            "/api/process-image",
            headers={
                "Origin": "http://localhost:3000",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )
        assert r.status_code == 200
        assert "authorization" in r.headers["access-control-allow-headers"].lower()
        assert r.headers["access-control-allow-origin"] == "http://localhost:3000"


SIGNED_A = "https://project.supabase.co/storage/v1/object/sign/images/u1/a.jpg?token=t"


class TestPrivateBucketAccess:
    """The AI job must be able to fetch the file even when the bucket is private."""

    @pytest.fixture(autouse=True)
    def _on(self, monkeypatch):
        monkeypatch.setattr(main, "AUTH_ENFORCE", True)

    def test_job_gets_a_signed_url_built_from_the_database_row(self, env):
        env.client.post("/api/process-image", json=body(), headers=bearer("tok-u1"))
        assert env.started == [(1, SIGNED_A)]
        assert env.fake.signed_paths == [("u1/a.jpg", 600)]

    def test_the_callers_url_does_not_decide_what_is_fetched(self, env):
        other = "https://project.supabase.co/storage/v1/object/public/images/u2/b.jpg"
        env.client.post("/api/process-image", json=body(url=other), headers=bearer("tok-u1"))
        assert env.started == [(1, SIGNED_A)]

    def test_relative_signed_urls_are_made_absolute(self, env):
        env.fake.sign_format = "/object/sign/images/{path}?token=t"
        env.client.post("/api/process-image", json=body(), headers=bearer("tok-u1"))
        assert env.started == [(1, SIGNED_A)]

    def test_falls_back_to_the_supplied_url_if_signing_fails(self, env):
        env.fake.sign_error = True
        env.client.post("/api/process-image", json=body(), headers=bearer("tok-u1"))
        assert env.started == [(1, STORAGE_URL)]

    def test_never_signs_a_path_outside_the_owners_folder(self, env):
        # image 4 belongs to u1 but its file lives in u2's folder
        env.client.post("/api/process-image", json=body(image_id=4), headers=bearer("tok-u1"))
        assert env.fake.signed_paths == []
        assert [s[0] for s in env.started] == [4]

    @pytest.mark.parametrize("value,expected", [
        ("https://x.supabase.co/storage/v1/object/public/images/u1/a%20b.jpg", "u1/a b.jpg"),
        ("https://x.supabase.co/storage/v1/object/sign/images/u1/thumbnails/t.jpg?token=abc", "u1/thumbnails/t.jpg"),
        ("https://elsewhere.test/photo.jpg", None),
        (None, None),
    ])
    def test_storage_path_parsing(self, value, expected):
        assert main.storage_path_from_url(value) == expected
