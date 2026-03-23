function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function toInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export async function onRequestGet(context) {
  const { DB } = context.env;
  if (!DB) {
    return json({ ok: false, error: "D1 binding 'DB' not found" }, 500);
  }

  const url = new URL(context.request.url);
  const keyword = (url.searchParams.get("keyword") || "").trim();
  const author = (url.searchParams.get("author") || "").trim();
  const dynasty = (url.searchParams.get("dynasty") || "").trim();
  const field = (
    url.searchParams.get("field") ||
    url.searchParams.get("search_field") ||
    ""
  )
    .trim()
    .toLowerCase();

  const page = Math.max(toInt(url.searchParams.get("page"), 1), 1);
  const pageSize = Math.min(Math.max(toInt(url.searchParams.get("pageSize"), 30), 1), 50);
  const offset = (page - 1) * pageSize;

  const where = ["1=1"];
  const binds = [];

  if (author) {
    where.push("author LIKE ?");
    binds.push(`%${author}%`);
  }

  if (dynasty) {
    where.push("dynasty LIKE ?");
    binds.push(`%${dynasty}%`);
  }

  if (keyword) {
    if (field === "title") {
      where.push("title LIKE ?");
      binds.push(`%${keyword}%`);
    } else if (field === "content") {
      where.push("content LIKE ?");
      binds.push(`%${keyword}%`);
    } else if (field === "author") {
      where.push("author LIKE ?");
      binds.push(`%${keyword}%`);
    } else if (field === "dynasty") {
      where.push("dynasty LIKE ?");
      binds.push(`%${keyword}%`);
    } else {
      where.push("(title LIKE ? OR content LIKE ?)");
      binds.push(`%${keyword}%`, `%${keyword}%`);
    }
  }

  const whereSql = where.join(" AND ");
  const listSql = `
    SELECT id,title,dynasty,author,content
    FROM poetry
    WHERE ${whereSql}
    ORDER BY id
    LIMIT ? OFFSET ?
  `;
  const countSql = `SELECT COUNT(*) AS total FROM poetry WHERE ${whereSql}`;

  try {
    const list = await DB.prepare(listSql)
      .bind(...binds, pageSize, offset)
      .all();
    const totalRow = await DB.prepare(countSql).bind(...binds).first();

    return json({
      ok: true,
      page,
      pageSize,
      total: Number(totalRow?.total || 0),
      data: list?.results || []
    });
  } catch (err) {
    return json({ ok: false, error: String(err?.message || err) }, 500);
  }
}
