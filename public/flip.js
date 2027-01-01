// Simple book-style page flip for the article
const pagesEl = document.getElementById("pages");
if (pagesEl) {
  const content = pagesEl.innerHTML;
  // Rough split into pages by paragraphs / length
  const parts = content.split(/<\/p>|<br\s*\/?>/i).filter(Boolean);
  const pageSize = 8; // roughly paragraphs per page
  const pages = [];
  for (let i = 0; i < parts.length; i += pageSize) {
    pages.push(parts.slice(i, i + pageSize).join("</p><p>") + (i + pageSize < parts.length ? "</p>" : ""));
  }
  if (!pages.length) pages.push(content);

  let current = 0;
  const render = () => {
    pagesEl.innerHTML = `<div class="page">${pages[current]}</div>`;
    document.getElementById("page-num").textContent = `${current + 1} / ${pages.length}`;
    document.getElementById("prev").disabled = current === 0;
    document.getElementById("next").disabled = current === pages.length - 1;
  };
  document.getElementById("prev").onclick = () => { if (current > 0) { current--; render(); } };
  document.getElementById("next").onclick = () => { if (current < pages.length - 1) { current++; render(); } };
  render();
}
