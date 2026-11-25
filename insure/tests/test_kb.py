import sqlite3

import pytest

from app.db import connect
from app.main import create_app
from app.records import add_draft
from app.tracker import TransitionError, set_status

REG = {
    "title": "Test circular", "source_url": "https://irdai.gov.in/x",
    "retrieved_on": "2026-11-24", "confidence": "verified", "rule_status": "in_force",
}
TOOL = {"line": "term", "name": "HLV calculator"}


@pytest.fixture
def conn(tmp_path):
    c = connect(tmp_path / "kb.db")
    yield c
    c.close()


def test_add_draft_logs_creation(conn):
    rid = add_draft(conn, "regulations", REG, actor="custodian")
    row = conn.execute("SELECT status FROM regulations WHERE id=?", (rid,)).fetchone()
    assert row["status"] == "draft"
    log = conn.execute("SELECT to_status, actor FROM change_log").fetchall()
    assert [tuple(r) for r in log] == [("draft", "custodian")]


def test_add_draft_rejects_missing_source(conn):
    bad = dict(REG, source_url="")
    with pytest.raises(ValueError, match="source_url"):
        add_draft(conn, "regulations", bad, actor="custodian")


def test_full_happy_path(conn):
    rid = add_draft(conn, "regulations", REG, actor="custodian")
    set_status(conn, "regulations", rid, "checked", actor="compliance")
    set_status(conn, "regulations", rid, "published", actor="owner")
    status = conn.execute("SELECT status FROM regulations WHERE id=?", (rid,)).fetchone()[0]
    assert status == "published"


def test_custodian_cannot_check_own_record(conn):
    rid = add_draft(conn, "tools", TOOL, actor="custodian")
    with pytest.raises(TransitionError, match="cannot check"):
        set_status(conn, "tools", rid, "checked", actor="custodian")


def test_agent_cannot_publish(conn):
    rid = add_draft(conn, "tools", TOOL, actor="custodian")
    set_status(conn, "tools", rid, "checked", actor="compliance")
    with pytest.raises(TransitionError, match="only owner"):
        set_status(conn, "tools", rid, "published", actor="compliance")


def test_cannot_skip_check(conn):
    rid = add_draft(conn, "tools", TOOL, actor="custodian")
    with pytest.raises(TransitionError, match="illegal"):
        set_status(conn, "tools", rid, "published", actor="owner")


def test_unknown_table_rejected(conn):
    with pytest.raises(TransitionError):
        set_status(conn, "users", 1, "checked", actor="compliance")


def test_check_constraint_blocks_bad_confidence(conn):
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO regulations (title, source_url, retrieved_on, confidence, rule_status) "
            "VALUES ('t','u','d','guess','in_force')"
        )


@pytest.fixture
def app(tmp_path):
    db = tmp_path / "kb.db"
    c = connect(db)
    rid = add_draft(c, "regulations", REG, actor="custodian")
    set_status(c, "regulations", rid, "checked", actor="compliance")
    c.close()
    return create_app(db_path=db, admin_token="s3cret")


def test_public_hides_drafts(app, tmp_path):
    client = app.test_client()
    assert client.get("/regulations").status_code == 200
    assert b"Test circular" not in client.get("/regulations").data


def test_public_shows_published(tmp_path):
    db = tmp_path / "kb.db"
    c = connect(db)
    rid = add_draft(c, "regulations", REG, actor="custodian")
    set_status(c, "regulations", rid, "checked", actor="compliance")
    set_status(c, "regulations", rid, "published", actor="owner")
    c.close()
    client = create_app(db_path=db, admin_token="x").test_client()
    assert b"Test circular" in client.get("/regulations").data


def test_line_page_rejects_unknown_line(app):
    assert app.test_client().get("/line/bogus").status_code == 404


def test_admin_requires_token(app):
    client = app.test_client()
    assert client.get("/admin").status_code == 403
    assert client.get("/admin?token=wrong").status_code == 403


def test_admin_disabled_without_env_token(tmp_path):
    client = create_app(db_path=tmp_path / "k.db", admin_token="").test_client()
    assert client.get("/admin?token=").status_code == 503


def test_admin_publish_via_tracker(tmp_path):
    db = tmp_path / "kb.db"
    c = connect(db)
    rid = add_draft(c, "regulations", REG, actor="custodian")
    set_status(c, "regulations", rid, "checked", actor="compliance")
    c.close()
    client = create_app(db_path=db, admin_token="s3cret").test_client()
    r = client.post("/admin", data={"token": "s3cret", "table": "regulations",
                                    "id": rid, "to_status": "published"})
    assert r.status_code == 200
    c = connect(db)
    assert c.execute("SELECT status FROM regulations WHERE id=?", (rid,)).fetchone()[0] == "published"
    last = c.execute("SELECT actor FROM change_log ORDER BY id DESC LIMIT 1").fetchone()[0]
    assert last == "owner"
