"""Every status change goes through here and is logged to change_log."""
from app.db import TABLES

# Allowed transitions: draft -> checked -> published; returned sends back to draft.
ALLOWED = {
    ("draft", "checked"),
    ("draft", "returned"),
    ("checked", "published"),
    ("checked", "returned"),
    ("returned", "draft"),
    ("published", "draft"),  # re-open for correction, must pass check again
}


class TransitionError(ValueError):
    pass


def set_status(conn, entity, entity_id, to_status, actor, note=""):
    if entity not in TABLES:
        raise TransitionError(f"unknown entity: {entity}")
    row = conn.execute(f"SELECT status FROM {entity} WHERE id = ?", (entity_id,)).fetchone()
    if row is None:
        raise TransitionError(f"{entity} {entity_id} not found")
    current = row["status"]
    if (current, to_status) not in ALLOWED:
        raise TransitionError(f"illegal transition {current} -> {to_status}")
    if to_status == "published" and actor != "owner":
        # Only the human owner publishes; agents cannot publish their own output.
        raise TransitionError("only owner can publish")
    if to_status == "checked" and actor == "custodian":
        # Custodian drafts; compliance checks. Same agent cannot check its own record.
        raise TransitionError("custodian cannot check its own record")
    with conn:
        conn.execute(f"UPDATE {entity} SET status = ? WHERE id = ?", (to_status, entity_id))
        conn.execute(
            "INSERT INTO change_log (entity, entity_id, from_status, to_status, actor, note) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (entity, entity_id, current, to_status, actor, note),
        )
    return current
