// Small HTML helpers. Everything from the data goes through esc() first.
const MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => MAP[c]);
export const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

let ringN = 0;
// Progress ring: gradient arc showing pct (0–100). The arc fills when animateRings() runs after mount.
export function ring(pct, size = 64, stroke = 7, label = "") {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, id = `rg${++ringN}`;
  const off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return `<div class="ring" style="--size:${size}px" role="img" aria-label="${pct}% done">
  <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--sky)"/><stop offset="1" stop-color="var(--violet)"/></linearGradient></defs>
    <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"/>
    <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" stroke="url(#${id})"
      stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${off}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
  </svg>
  <div class="ring-txt"><b>${pct}%</b>${label ? `<span>${esc(label)}</span>` : ""}</div>
</div>`;
}

export function animateRings(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll(".ring-fg").forEach((el) => { el.style.strokeDashoffset = el.dataset.off; });
    root.querySelectorAll(".bar > i[data-w]").forEach((el) => { el.style.width = el.dataset.w + "%"; });
  }));
}

export const bar = (pct) => `<div class="bar"><i data-w="${pct}"></i></div>`;

export function scoreChips(s) {
  if (!s.answered) return `<span class="chip muted">Not started</span>`;
  return `<span class="chip ok">✔ ${s.correctPct}%</span><span class="chip bad">✘ ${s.wrongPct}%</span>`;
}

export function explain(items) {
  let html = "", list = [];
  const flush = () => { if (list.length) { html += `<ul class="ex-list">${list.join("")}</ul>`; list = []; } };
  for (const it of items) {
    if (it.t === "B") { list.push(`<li>${rich(it.text)}</li>`); continue; }
    flush();
    if (it.t === "N") html += `<p class="ex-n"><span aria-hidden="true">⚠</span>${rich(it.text)}</p>`;
    else if (it.t === "K") html += `<p class="ex-k"><span aria-hidden="true">◆</span>${rich(it.text)}</p>`;
    else html += `<p class="ex-a">${rich(it.text)}</p>`;
  }
  flush();
  return html;
}
