"""Flask app: public pages show published rows only; /admin is owner-only."""
import hmac
import os
from pathlib import Path

from flask import Flask, abort, render_template, request, redirect, url_for

from app.db import connect
from app.tracker import TransitionError, set_status

BASE = Path(__file__).resolve().parent.parent
DEFAULT_DB = BASE / "data" / "insure.db"
LINES = ("term", "health", "motor", "pa", "ci", "other")


def create_app(db_path=None, admin_token=None):
    app = Flask(__name__)
    app.config["DB_PATH"] = str(db_path or os.environ.get("INSURE_DB", DEFAULT_DB))
    app.config["ADMIN_TOKEN"] = admin_token if admin_token is not None else os.environ.get("ADMIN_TOKEN", "")

    def db():
        return connect(app.config["DB_PATH"])

    def published(table, **filters):
        conn = db()
        where = "status = 'published'" + "".join(f" AND {k} = ?" for k in filters)
        rows = conn.execute(f"SELECT * FROM {table} WHERE {where} ORDER BY id", list(filters.values())).fetchall()
        conn.close()
        return rows

    @app.route("/")
    def index():
        return render_template("index.html", lines=LINES)

    @app.route("/line/<line>")
    def line_page(line):
        if line not in LINES:
            abort(404)
        return render_template(
            "line.html",
            line=line,
            tools=published("tools", line=line),
            products=published("products", line=line),
            comparisons=published("comparisons", line=line),
        )

    @app.route("/regulations")
    def regulations():
        return render_template("regulations.html", rows=published("regulations"))

    @app.route("/admin", methods=["GET", "POST"])
    def admin():
        token = app.config["ADMIN_TOKEN"]
        if not token:
            abort(503, "ADMIN_TOKEN not set; admin disabled")
        supplied = request.values.get("token", "")
        if not hmac.compare_digest(supplied, token):
            abort(403)
        conn = db()
        error = None
        if request.method == "POST":
            table = request.form.get("table", "")
            try:
                set_status(
                    conn,
                    table,
                    int(request.form["id"]),
                    request.form["to_status"],
                    actor="owner",
                    note=request.form.get("note", ""),
                )
            except (TransitionError, KeyError, ValueError) as exc:
                error = str(exc)
        queue = {}
        for table in ("regulations", "products", "tools", "comparisons"):
            queue[table] = conn.execute(
                f"SELECT * FROM {table} WHERE status IN ('draft','checked') ORDER BY id"
            ).fetchall()
        log = conn.execute("SELECT * FROM change_log ORDER BY id DESC LIMIT 50").fetchall()
        conn.close()
        return render_template("admin.html", queue=queue, log=log, error=error, token=supplied)

    return app


app = create_app()
