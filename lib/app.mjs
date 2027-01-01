import { query, init } from "./db.mjs";
import { slugify, summary, resize } from "./util.mjs";
import * as auth from "./auth.mjs";
import * as view from "./views.mjs";

const html = (s, status = 200, headers = {}) => new Response(s, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers } });
const go = (to, headers = {}) => new Response(null, { status: 303, headers: { Location: to, ...headers } });
const json = (d, status = 200) => Response.json(d, { status, headers: { "Cache-Control": "no-store" } });
const ours = (env, u) => u === "" || u.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/`);

function getVisitor(req) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(/(?:^|; )vid=([a-z0-9-]+)/);
  return m ? m[1] : null;
}
function newVisitorCookie() {
  const id = crypto.randomUUID();
  return { id, cookie: `vid=${id}; Path=/; Max-Age=31536000; Secure; SameSite=Lax` };
}

async function trackVisit(env, req, path) {
  if (path.startsWith("/admin") || path.startsWith("/api") || path === "/login") return null;
  let vid = getVisitor(req);
  let setCookie = null;
  let isReturning = 0;
  if (!vid) {
    const n = newVisitorCookie();
    vid = n.id;
    setCookie = n.cookie;
  } else {
    const prev = await query(env, "SELECT 1 FROM visits WHERE visitor_id=? LIMIT 1", [vid]);
    isReturning = prev.length ? 1 : 0;
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "";
  const ua = (req.headers.get("user-agent") || "").slice(0, 200);
  await query(env, "INSERT INTO visits (visitor_id, ip, user_agent, path, is_returning, created) VALUES (?,?,?,?,?,?)",
    [vid, ip, ua, path, isReturning, new Date().toISOString()]);
  return setCookie;
}

export async function handle(req, env) {
  const url = new URL(req.url), path = url.pathname.replace(/\/$/, "") || "/";
  const site = env.SITE_NAME || "Joepaul Archive";
  const admin = auth.isAdmin(env, req);
  const render = (o, status, extraHeaders = {}) => html(view.page({ site, admin, url: url.origin + path, image: url.origin + "/share.png", desc: "My process and thoughts, written and spoken.", ...o }), status, extraHeaders);
  const missing = () => render({ title: "Not found", body: '<h1>Not found</h1><a class="button" href="/">Home</a>' }, 404);

  try {
    if (req.method === "POST" && req.headers.get("origin") !== url.origin) return new Response("Forbidden", { status: 403 });
    await init(env);

    const visitCookie = await trackVisit(env, req, path);
    const cookieHeader = visitCookie ? { "Set-Cookie": visitCookie } : {};

    if (path === "/login") {
      if (req.method !== "POST") return render({ title: "Sign in", body: view.login() });
      const f = await req.formData();
      if (auth.checkPassword(env, String(f.get("password")))) return go("/admin", { "Set-Cookie": auth.sessionCookie(env) });
      await new Promise((r) => setTimeout(r, 1500));
      return render({ title: "Sign in", body: view.login("Wrong password.") }, 401);
    }

    if (path === "/logout" && req.method === "POST") {
      return go("/login", { "Set-Cookie": "s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax" });
    }

    if (path === "/" || path === "/voice") {
      const voice = path === "/voice";
      const posts = await query(env, `SELECT * FROM posts WHERE status='public' ${voice ? "AND kind='voice'" : ""} ORDER BY created DESC`);
      return render({ title: voice ? "Voice" : "", body: (voice ? `<h1>Voice notes</h1>` : "") + view.list(posts, "Nothing published yet.") }, 200, cookieHeader);
    }
    if (path === "/about") return render({ title: "About", body: "<h1>About</h1><p>This is where I document my process and thoughts.</p>" }, 200, cookieHeader);

    if (path.startsWith("/p/")) {
      const [p] = await query(env, "SELECT * FROM posts WHERE slug=?", [path.slice(3)]);
      if (!p || (p.status === "draft" && !admin)) return missing();
      return render({
        title: p.title, type: "article", desc: summary(p.body) || "Listen to this voice note.",
        image: p.image ? resize(p.image, "c_fill,w_1200,h_630,f_jpg,q_auto") : url.origin + "/share.png",
        body: view.article(p),
      }, 200, cookieHeader);
    }

    if (!path.startsWith("/admin") && !path.startsWith("/api")) return missing();
    if (!admin) return path.startsWith("/api") ? json({ error: "Sign in again" }, 401) : go("/login");

    if (path === "/admin") {
      const posts = await query(env, "SELECT * FROM posts ORDER BY created DESC");
      const visits = await query(env, "SELECT * FROM visits ORDER BY created DESC LIMIT 100");
      const unique = await query(env, "SELECT COUNT(DISTINCT visitor_id) as c FROM visits");
      const returning = await query(env, "SELECT COUNT(DISTINCT visitor_id) as c FROM visits WHERE is_returning=1");
      return render({ title: "Dashboard", body: view.dashboard(posts, visits, unique[0]?.c || 0, returning[0]?.c || 0) });
    }
    if (path === "/admin/new") {
      const kind = url.searchParams.get("kind") === "voice" ? "voice" : "article";
      return render({ title: "New", body: view.editor({ kind, status: "draft", title: "", body: "", image: "", audio: "" }) });
    }
    if (path.startsWith("/admin/edit/")) {
      const [p] = await query(env, "SELECT * FROM posts WHERE id=?", [Number(path.split("/")[3]) || 0]);
      return p ? render({ title: "Edit", body: view.editor(p) }) : missing();
    }

    if (req.method !== "POST") return missing();

    if (path === "/api/sign") return json(auth.uploadSignature(env));
    if (path === "/api/transcribe") {
      const { audio } = await req.json();
      if (!audio || !ours(env, audio)) return json({ error: "Record first" }, 400);
      const form = new FormData();
      form.set("model", "whisper-large-v3-turbo");
      form.set("url", resize(audio, "f_mp3"));
      const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + env.GROQ_API_KEY }, body: form });
      return r.ok ? json({ text: (await r.json()).text }) : json({ error: "Transcription failed (" + r.status + ")" }, 502);
    }

    const f = await req.formData();
    const get = (k) => String(f.get(k) ?? "").trim();
    const id = Number(get("id")) || 0;
    if (path === "/admin/delete") { await query(env, "DELETE FROM posts WHERE id=?", [id]); return go("/admin"); }
    if (path === "/admin/save") {
      const title = get("title"), body = get("body"), image = get("image"), audio = get("audio");
      const status = ["draft", "link", "public"].includes(get("status")) ? get("status") : "draft";
      const kind = get("kind") === "voice" ? "voice" : "article";
      if (!title || !ours(env, image) || !ours(env, audio)) return new Response("Invalid post", { status: 400 });
      const now = new Date().toISOString();
      if (id) {
        await query(env, "UPDATE posts SET title=?, body=?, image=?, audio=?, status=?, updated=? WHERE id=?", [title, body, image, audio, status, now, id]);
      } else {
        const slug = slugify(title) + "-" + crypto.randomUUID().slice(0, 8);
        await query(env, "INSERT INTO posts (slug,kind,title,body,image,audio,status,created,updated) VALUES (?,?,?,?,?,?,?,?,?)", [slug, kind, title, body, image, audio, status, now, now]);
      }
      return go("/admin");
    }
    return missing();
  } catch (e) {
    console.error(e);
    return html("<p>Something went wrong. Check the Vercel function log.</p>", 500);
  }
}
