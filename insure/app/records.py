"""Insert records as drafts. Agents write here; only the tracker changes status."""
from app.db import TABLES

REQUIRED = {
    "regulations": ("title", "source_url", "retrieved_on", "confidence", "rule_status"),
    "products": ("insurer", "plan_name", "line", "source_url", "retrieved_on", "confidence"),
    "tools": ("line", "name"),
    "comparisons": ("title", "line", "inputs", "as_of", "source_urls"),
}


def add_draft(conn, table, data, actor):
    if table not in TABLES:
        raise ValueError(f"unknown table: {table}")
    missing = [k for k in REQUIRED[table] if not data.get(k)]
    if missing:
        raise ValueError(f"{table} missing required fields: {', '.join(missing)}")
    cols = [k for k in data if k not in ("id", "status")]
    sql = f"INSERT INTO {table} ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})"
    with conn:
        cur = conn.execute(sql, [data[c] for c in cols])
        conn.execute(
            "INSERT INTO change_log (entity, entity_id, from_status, to_status, actor, note) "
            "VALUES (?, ?, NULL, 'draft', ?, 'created')",
            (table, cur.lastrowid, actor),
        )
    return cur.lastrowid
