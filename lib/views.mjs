import { esc, markdown, summary, resize } from "./util.mjs";
const date = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
const datetime = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

export function page({ site, title, desc, url, image, type = "website", body, admin }) {
  const full = title ? `${title} | ${site}` : site;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(site)}">
<meta property="og:title" content="${esc(title || site)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(image)}">
<link rel="stylesheet" href="/style.css"></head><body>
<header><a class="brand" href="/">${esc(site)}</a><nav><a href="/">Home</a><a href="/voice">Voice</a><a href="/about">About</a>${admin ? '<a href="/admin">Dashboard</a>' : ""}</nav></header>
<main>${body}</main></body></html>`;
}

export const list = (posts, empty) => posts.length ? posts.map((p) => `<a class="card" href="/p/${esc(p.slug)}">
${p.image ? `<img src="${esc(resize(p.image, "c_fill,w_800,h_420,f_auto,q_auto"))}" alt="">` : ""}
<small>${p.kind === "voice" ? "Voice note" : "Article"} · ${date(p.created)}</small>
<h2>${esc(p.title)}</h2><p>${esc(summary(p.body))}</p></a>`).join("") : `<p>${empty}</p>`;

export const article = (p) => {
  // If it looks like Quill HTML, strip tags for display so old posts don't show raw code.
  // New posts use normal markdown.
  let body = p.body;
  if (body.includes("ql-") || (body.trim().startsWith("<") && body.includes("</"))) {
    body = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  return `<article class="book">
<small>${date(p.created)}</small>
<h1>${esc(p.title)}</h1>
${p.image ? `<img src="${esc(resize(p.image, "c_limit,w_1400,f_auto,q_auto"))}" alt="">` : ""}
${p.audio ? `<audio controls preload="metadata" src="${esc(resize(p.audio, "f_mp3"))}"></audio>` : ""}
<div class="pages" id="pages">${markdown(body)}</div>
<div class="share">
  <button type="button" class="plain" onclick="navigator.clipboard.writeText(location.href); this.textContent='Copied!'">Copy link</button>
  <a class="plain" href="https://twitter.com/intent/tweet?url=${encodeURIComponent("")}" onclick="this.href='https://twitter.com/intent/tweet?url='+encodeURIComponent(location.href)+'&text='+encodeURIComponent(document.title)" target="_blank" rel="noopener">Share on X</a>
</div>
</article>
<div class="flip-nav">
  <button type="button" id="prev">← Prev</button>
  <span id="page-num"></span>
  <button type="button" id="next">Next →</button>
</div>
<a class="button" href="/">← Home</a>
<script src="/flip.js"></script>`;
};

export const login = (error) => `<h1>Sign in</h1>${error ? `<p class="error">${error}</p>` : ""}
<form method="post" action="/login"><input type="password" name="password" placeholder="Password" required><button>Enter</button></form>`;

export const dashboard = (posts, visits = [], unique = 0, returning = 0) => `<h1>Dashboard</h1>
<p><a class="button" href="/admin/new">New article</a> <a class="button" href="/admin/new?kind=voice">New voice note</a></p>
${posts.map((p) => `<div class="row">
  <a href="/p/${esc(p.slug)}">${esc(p.title)}</a>
  <span>${p.status}</span>
  <a href="/admin/edit/${p.id}">Edit</a>
  <form method="post" action="/admin/delete" style="margin:0" onsubmit="return confirm('Delete this for good?')">
    <input type="hidden" name="id" value="${p.id}">
    <button class="plain" style="color:#c0392b">Delete</button>
  </form>
</div>`).join("") || "<p>Nothing yet.</p>"}

<h2 style="margin-top:2em">Visitors</h2>
<p><strong>${unique}</strong> unique · <strong>${returning}</strong> came back</p>
${visits.length ? visits.map((v) => `<div class="row" style="font-size:0.9em">
  <span>${v.is_returning ? "Returning" : "New"}</span>
  <span>${esc(v.ip || "—")}</span>
  <span style="flex:1;overflow:hidden;text-overflow:ellipsis">${esc(v.path)}</span>
  <small>${datetime(v.created)}</small>
</div>`).join("") : "<p>No visits yet.</p>"}

<form method="post" action="/logout"><button class="plain">Sign out</button></form>`;

export const editor = (p) => `<h1>${p.id ? "Edit" : "New"} ${p.kind === "voice" ? "voice note" : "article"}</h1>
<form method="post" action="/admin/save" id="editor">
<input type="hidden" name="id" value="${p.id || ""}"><input type="hidden" name="kind" value="${p.kind}">
<input name="title" placeholder="Title" value="${esc(p.title)}" required maxlength="140">
<label>Cover image (shows when you share the link)<input type="file" id="imageFile" accept="image/*"></label>
<input name="image" id="image" placeholder="Image address fills in after upload" value="${esc(p.image)}" readonly>
<button type="button" class="plain" id="clearImage">Remove image</button>
${p.kind === "voice" ? `<div class="rec"><button type="button" id="record">● Record</button><audio id="preview" controls src="${esc(p.audio)}"></audio>
<button type="button" class="plain" id="transcribe">Turn into text</button></div><input type="hidden" name="audio" id="audio" value="${esc(p.audio)}">` : ""}
<textarea name="body" id="body" rows="18" placeholder="Write here. # Heading, **bold**, *italic*, - list, > quote">${esc(p.body)}</textarea>
<select name="status">${[["draft", "Draft (only you)"], ["link", "Link only"], ["public", "Public"]].map(([v, t]) => `<option value="${v}"${p.status === v ? " selected" : ""}>${t}</option>`).join("")}</select>
<p id="msg" role="status"></p><button id="save">Save</button></form>
${p.id ? `<form method="post" action="/admin/delete" onsubmit="return confirm('Delete this for good?')"><input type="hidden" name="id" value="${p.id}"><button class="plain">Delete</button></form>` : ""}
<script src="/editor.js"></script>`;
