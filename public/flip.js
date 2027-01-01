// Page flip only on larger screens. On mobile we just scroll.
const pagesEl = document.getElementById("pages");
if (pagesEl && window.innerWidth > 640) {
  const content = pagesEl.innerHTML;
  const parts = content.split(/<\/p>|<br\s*\/?>/i).filter(Boolean);
  const pageSize = 8;
  const pages = [];
  for (let i = 0; i < parts.length; i += pageSize) {
    pages.push(parts.slice(i, i + pageSize).join("</p><p>") + (i + pageSize < parts.length ? "</p>" : ""));
  }
  if (!pages.length) pages.push(content);

  let current = 0;
  const render = () => {
    pagesEl.innerHTML = `<div class="page">${pages[current]}</div>`;
    const num = document.getElementById("page-num");
    const prev = document.getElementById("prev");
    const next = document.getElementById("next");
    if (num) num.textContent = `${current + 1} / ${pages.length}`;
    if (prev) prev.disabled = current === 0;
    if (next) next.disabled = current === pages.length - 1;
  };
  const prevBtn = document.getElementById("prev");
  const nextBtn = document.getElementById("next");
  if (prevBtn) prevBtn.onclick = () => { if (current > 0) { current--; render(); } };
  if (nextBtn) nextBtn.onclick = () => { if (current < pages.length - 1) { current++; render(); } };
  render();
}
