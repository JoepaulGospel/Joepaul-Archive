// Minimal Turso client over its HTTP API, so there are no packages to install.
const enc = (v) => v === null || v === undefined ? { type: "null" }
  : Number.isInteger(v) ? { type: "integer", value: String(v) }
  : { type: "text", value: String(v) };
const dec = (c) => c.type === "null" ? null : c.type === "integer" ? Number(c.value) : c.value;

export async function query(env, sql, args = []) {
  const base = env.TURSO_DATABASE_URL.replace(/^libsql:/, "https:");
  const res = await fetch(base + "/v2/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.TURSO_AUTH_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [{ type: "execute", stmt: { sql, args: args.map(enc) } }, { type: "close" }] }),
  });
  if (!res.ok) throw new Error("Database request failed: " + res.status);
  const first = (await res.json()).results[0];
  if (first.type !== "ok") throw new Error(first.error.message);
  const { cols, rows } = first.response.result;
  return rows.map((r) => Object.fromEntries(cols.map((c, i) => [c.name, dec(r[i])])));
}

let ready;
export function init(env) {
  ready ??= (async () => {
    await query(env, `CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '', audio TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL)`);
    await query(env, `CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY,
      visitor_id TEXT NOT NULL,
      ip TEXT,
      user_agent TEXT,
      path TEXT NOT NULL,
      is_returning INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL
    )`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
