export const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const inline = (s) => esc(s)
  .replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1">')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener">$1</a>')
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

export function markdown(src = "") {
  return src.replace(/\r/g, "").split(/\n{2,}/).map((block) => {
    const b = block.trim();
    if (!b) return "";
    const h = b.match(/^(#{1,3}) (.+)$/);
    if (h) return `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
    const lines = b.split("\n");
    if (lines.every((l) => l.startsWith("- "))) return "<ul>" + lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("") + "</ul>";
    if (lines.every((l) => l.startsWith("> "))) return "<blockquote>" + lines.map((l) => inline(l.slice(2))).join("<br>") + "</blockquote>";
    return "<p>" + lines.map(inline).join("<br>") + "</p>";
  }).join("\n");
}

export const summary = (body = "", n = 155) => {
  const t = body.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[#*>]/g, "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
};
export const slugify = (t) => (t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "post");
export const resize = (url, t) => url.includes("res.cloudinary.com") ? url.replace("/upload/", `/upload/${t}/`) : url;
