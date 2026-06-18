"""RondaSegura backend API tests - full CRUD flow."""
import os
import uuid
from datetime import datetime, timezone

import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://factory-watch-log.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@ronda.pt"
ADMIN_PASSWORD = "Admin@2026"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(session):
    r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


# ===== Health =====
class TestHealth:
    def test_health(self, session):
        r = session.get(f"{API}/health")
        assert r.status_code == 200
        assert r.json() == {"status": "ok"}


# ===== Auth =====
class TestAuth:
    def test_login_success(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data and data["access_token"]
        assert data["email"] == ADMIN_EMAIL
        assert data.get("token_type") == "bearer"

    def test_login_invalid_password(self, session):
        r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_login_invalid_email(self, session):
        r = session.post(f"{API}/auth/login", json={"email": "nobody@ronda.pt", "password": "x"})
        assert r.status_code == 401

    def test_me_with_token(self, session, auth_headers):
        r = session.get(f"{API}/auth/me", headers=auth_headers)
        assert r.status_code == 200
        body = r.json()
        assert body["email"] == ADMIN_EMAIL
        assert body["role"] == "admin"

    def test_me_without_token(self, session):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code in (401, 403)

    def test_me_with_bad_token(self, session):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": "Bearer bad.token.here"})
        assert r.status_code == 401


# ===== Checkpoints =====
class TestCheckpoints:
    def test_list_public_seeded(self, session):
        r = session.get(f"{API}/checkpoints")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        codes = {c["code"] for c in data}
        for expected in ["RONDA-PT01", "RONDA-PT02", "RONDA-PT03", "RONDA-PT04"]:
            assert expected in codes, f"Missing seeded checkpoint {expected}"
        for cp in data:
            assert "_id" not in cp
            assert "id" in cp and "code" in cp and "name" in cp

    def test_create_requires_auth(self, session):
        r = requests.post(f"{API}/checkpoints", json={"code": "TEST-X", "name": "X"})
        assert r.status_code in (401, 403)

    def test_create_update_delete_cycle(self, session, auth_headers):
        code = f"TEST-CP-{uuid.uuid4().hex[:6].upper()}"
        # create
        r = session.post(f"{API}/checkpoints", headers=auth_headers,
                         json={"code": code, "name": "TEST Ponto", "description": "d", "client": "TEST Co"})
        assert r.status_code == 200, r.text
        cp = r.json()
        cp_id = cp["id"]
        assert cp["code"] == code
        assert "_id" not in cp

        # duplicate
        r2 = session.post(f"{API}/checkpoints", headers=auth_headers,
                          json={"code": code, "name": "dup"})
        assert r2.status_code == 400

        # update
        r3 = session.put(f"{API}/checkpoints/{cp_id}", headers=auth_headers,
                         json={"name": "TEST Ponto Edit"})
        assert r3.status_code == 200
        assert r3.json()["name"] == "TEST Ponto Edit"

        # verify via GET list
        rl = session.get(f"{API}/checkpoints")
        names = {c["id"]: c["name"] for c in rl.json()}
        assert names.get(cp_id) == "TEST Ponto Edit"

        # delete
        rd = session.delete(f"{API}/checkpoints/{cp_id}", headers=auth_headers)
        assert rd.status_code == 200
        assert rd.json().get("ok") is True

        # delete again -> 404
        rd2 = session.delete(f"{API}/checkpoints/{cp_id}", headers=auth_headers)
        assert rd2.status_code == 404


# ===== Rounds =====
class TestRounds:
    @pytest.fixture(scope="class")
    def created_round(self, session):
        now = datetime.now(timezone.utc).isoformat()
        payload = {
            "guard_first_name": "TESTJoao",
            "guard_last_name": "TESTSilva",
            "guard_employee_id": "TEST-EMP-001",
            "client_contact": "+351900000000",
            "client_name": "TEST Cliente",
            "started_at": now,
            "finished_at": now,
            "scans": [
                {
                    "qr_code": "RONDA-PT01",
                    "checkpoint_name": "Portão Principal",
                    "scanned_at": now,
                    "latitude": 38.7,
                    "longitude": -9.1,
                    "note": "tudo ok",
                    "photo_base64": "data:image/png;base64,iVBORw0KGgo="
                }
            ]
        }
        r = session.post(f"{API}/rounds", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "_id" not in data
        assert data["status"] == "completed"
        assert data["guard_first_name"] == "TESTJoao"
        assert len(data["scans"]) == 1
        return data

    def test_create_round_public(self, created_round):
        assert "id" in created_round

    def test_list_rounds_requires_auth(self, session):
        r = requests.get(f"{API}/rounds")
        assert r.status_code in (401, 403)

    def test_list_rounds_and_filter(self, session, auth_headers, created_round):
        r = session.get(f"{API}/rounds", headers=auth_headers)
        assert r.status_code == 200
        rounds = r.json()
        assert isinstance(rounds, list)
        assert any(x["id"] == created_round["id"] for x in rounds)
        for x in rounds:
            assert "_id" not in x

        # filter by guard
        r2 = session.get(f"{API}/rounds?guard=TESTJoao", headers=auth_headers)
        assert r2.status_code == 200
        assert any(x["id"] == created_round["id"] for x in r2.json())

        # filter no match
        r3 = session.get(f"{API}/rounds?guard=ZZZNONEXISTENTZZZ", headers=auth_headers)
        assert r3.status_code == 200
        assert all(x["id"] != created_round["id"] for x in r3.json())

    def test_get_round_detail(self, session, auth_headers, created_round):
        r = session.get(f"{API}/rounds/{created_round['id']}", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        assert d["id"] == created_round["id"]
        assert len(d["scans"]) == 1
        assert d["scans"][0]["qr_code"] == "RONDA-PT01"
        assert "_id" not in d

    def test_get_round_detail_requires_auth(self, session, created_round):
        r = requests.get(f"{API}/rounds/{created_round['id']}")
        assert r.status_code in (401, 403)

    def test_update_round_sets_edited(self, session, auth_headers, created_round):
        new_scans = [dict(s) for s in created_round["scans"]]
        new_scans[0]["note"] = "nota editada TEST"
        r = session.put(f"{API}/rounds/{created_round['id']}", headers=auth_headers,
                        json={"scans": new_scans})
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "edited"
        assert d["scans"][0]["note"] == "nota editada TEST"
        assert "_id" not in d

    def test_update_round_remove_scan(self, session, auth_headers, created_round):
        r = session.put(f"{API}/rounds/{created_round['id']}", headers=auth_headers,
                        json={"scans": []})
        assert r.status_code == 200
        assert r.json()["scans"] == []

    def test_delete_round(self, session, auth_headers, created_round):
        r = session.delete(f"{API}/rounds/{created_round['id']}", headers=auth_headers)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        # Verify gone
        r2 = session.get(f"{API}/rounds/{created_round['id']}", headers=auth_headers)
        assert r2.status_code == 404

    def test_delete_round_not_found(self, session, auth_headers):
        r = session.delete(f"{API}/rounds/nonexistent-id-xyz", headers=auth_headers)
        assert r.status_code == 404
