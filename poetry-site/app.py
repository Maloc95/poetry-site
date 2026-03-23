import random
import sqlite3
from flask import Flask, jsonify, request, send_file

app = Flask(__name__)

DB_PATH = r".\poetry.db"


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def get_max_id():
    with get_conn() as conn:
        row = conn.execute("SELECT MAX(id) AS max_id FROM poetry").fetchone()
        return row["max_id"] or 1


MAX_ID = get_max_id()


@app.get("/")
def home():
    return send_file("index.html")


@app.get("/api/random")
def random_poem():
    rid = random.randint(1, MAX_ID)
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id,title,dynasty,author,content FROM poetry WHERE id >= ? ORDER BY id LIMIT 1",
            (rid,)
        ).fetchone()
        if row is None:
            row = conn.execute(
                "SELECT id,title,dynasty,author,content FROM poetry ORDER BY id LIMIT 1"
            ).fetchone()
    return jsonify({"ok": True, "data": dict(row)})


@app.get("/api/search")
def search_poem():
    keyword = (request.args.get("keyword") or "").strip()
    author = (request.args.get("author") or "").strip()
    dynasty = (request.args.get("dynasty") or "").strip()

    field = (
        request.args.get("field")
        or request.args.get("search_field")
        or ""
    ).strip().lower()

    try:
        page = max(int(request.args.get("page", "1")), 1)
    except ValueError:
        page = 1

    try:
        page_size = int(request.args.get("pageSize", "30"))
    except ValueError:
        page_size = 30
    page_size = min(max(page_size, 1), 50)
    offset = (page - 1) * page_size

    where = ["1=1"]
    binds = []

    if author:
        where.append("author LIKE ?")
        binds.append(f"%{author}%")

    if dynasty:
        where.append("dynasty LIKE ?")
        binds.append(f"%{dynasty}%")

    if keyword:
        if field == "title":
            where.append("title LIKE ?")
            binds.append(f"%{keyword}%")
        elif field == "content":
            where.append("content LIKE ?")
            binds.append(f"%{keyword}%")
        elif field == "author":
            where.append("author LIKE ?")
            binds.append(f"%{keyword}%")
        elif field == "dynasty":
            where.append("dynasty LIKE ?")
            binds.append(f"%{keyword}%")
        else:
            where.append("(title LIKE ? OR content LIKE ?)")
            binds.extend([f"%{keyword}%", f"%{keyword}%"])

    sql = f"""
        SELECT id, title, dynasty, author, content
        FROM poetry
        WHERE {' AND '.join(where)}
        ORDER BY id
        LIMIT ? OFFSET ?
    """

    count_sql = f"SELECT COUNT(*) AS total FROM poetry WHERE {' AND '.join(where)}"

    with get_conn() as conn:
        rows = conn.execute(sql, (*binds, page_size, offset)).fetchall()
        total = conn.execute(count_sql, binds).fetchone()["total"]

    return jsonify(
        {
            "ok": True,
            "page": page,
            "pageSize": page_size,
            "total": total,
            "data": [dict(row) for row in rows],
        }
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
