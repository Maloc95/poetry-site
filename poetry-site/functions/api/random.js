let cachedMaxId = null;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

async function getMaxId(DB) {
  if (cachedMaxId) return cachedMaxId;
  const row = await DB.prepare("SELECT MAX(id) AS max_id FROM poetry").first();
  cachedMaxId = row?.max_id || 1;
  return cachedMaxId;
}

export async function onRequestGet(context) {
  const { DB } = context.env;
  if (!DB) {
    return json({ ok: false, error: "D1 binding 'DB' not found" }, 500);
  }

  try {
    const maxId = await getMaxId(DB);
    const rid = Math.floor(Math.random() * maxId) + 1;

    let row = await DB.prepare(
      "SELECT id,title,dynasty,author,content FROM poetry WHERE id >= ? ORDER BY id LIMIT 1"
    )
      .bind(rid)
      .first();

    if (!row) {
      row = await DB.prepare("SELECT id,title,dynasty,author,content FROM poetry ORDER BY id LIMIT 1").first();
    }

    return json({ ok: true, data: row || null });
  } catch (err) {
    return json({ ok: false, error: String(err?.message || err) }, 500);
  }
}
