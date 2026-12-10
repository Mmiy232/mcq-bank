import { load, save, record, stats, merge, resetTopic } from "./progress.js";
import { esc, rich, ring, animateRings, bar, scoreChips, explain } from "./render.js";

const $app = document.getElementById("app");
const LAST = "mcqbank.last.v1";
let SUBJECTS = [];
let prog = load(localStorage);
let session = null; // { key, sid, tid, mode, ids, i, results: { id: bool } }
let pendingReset = null;

// ---------- data ----------
async function boot() {
  try {
    const idx = await (await fetch("data/index.json")).json();
    for (const s of idx) s.data = await (await fetch(s.file)).json();
    SUBJECTS = idx;
  } catch {
    $app.innerHTML = `<main class="page"><div class="empty"><h2>Questions didn't load</h2>
      <p>Connect to the internet once and reopen the app. After that it works offline.</p></div></main>`;
    return;
  }
  addEventListener("hashchange", route);
  route();
}

const subj = (id) => SUBJECTS.find((s) => s.id === id);
function findTopic(s, tid) {
  for (const b of s.data.branches) for (const t of b.topics) if (t.id === tid) return { b, t };
  return null;
}
const findBranch = (s, bid) => s.data.branches.find((b) => b.id === bid);
const tStats = (t) => stats(t.questions, prog);
const bStats = (b) => merge(b.topics.map(tStats));
const sStats = (s) => merge(s.data.branches.map(bStats));
const qCount = (n) => `${n} question${n === 1 ? "" : "s"}`;
const persist = () => save(localStorage, prog);
function lastSeen() { try { return JSON.parse(localStorage.getItem(LAST)); } catch { return null; } }
function setLast(v) { try { localStorage.setItem(LAST, JSON.stringify(v)); } catch {} }

// ---------- shell ----------
function mount(html, cls = "") {
  $app.innerHTML = html;
  const page = $app.firstElementChild;
  if (page) page.classList.add("enter", ...cls.split(" ").filter(Boolean));
  [...$app.querySelectorAll(".stagger > *")].forEach((el, i) => el.style.setProperty("--i", i));
  animateRings($app);
  window.scrollTo(0, 0);
}

const backIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const header = (title, back) => `<header class="top"><a class="back" href="${back}" aria-label="Back">${backIcon}</a><span class="top-t">${esc(title)}</span></header>`;

function route() {
  const [view, a, b, c] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  if (view !== "t") pendingReset = null;
  const s = a ? subj(a) : null;
  if (view === "s" && s) return viewSubject(s);
  if (view === "b" && s && findBranch(s, b)) return viewBranch(s, findBranch(s, b));
  if (view === "t" && s && findTopic(s, b)) return viewTopic(s, findTopic(s, b));
  if (view === "q" && s && findTopic(s, b)) return viewQuestion(s, findTopic(s, b), c || "all");
  viewHome();
}

// ---------- views ----------
function viewHome() {
  const last = lastSeen();
  const lastT = last && subj(last.sid) && findTopic(subj(last.sid), last.tid);
  const cards = SUBJECTS.map((s) => {
    const st = sStats(s);
    return `<a class="subject" href="#/s/${s.id}">
      ${ring(st.donePct, 76, 8, "done")}
      <div class="subject-txt"><h2>${esc(s.data.name)}</h2>
        <p>${qCount(st.total)} in ${s.data.branches.length} branches</p>
        <div class="chips">${scoreChips(st)}</div></div></a>`;
  }).join("");
  mount(`<main class="page home stagger">
    <div class="brand"><div class="logo" aria-hidden="true">MCQ</div><div><h1>MCQ Bank</h1><p>Past exam questions, topic by topic</p></div></div>
    ${lastT ? `<a class="resume" href="#/t/${last.sid}/${last.tid}"><span>Pick up where you left off</span><b>${esc(lastT.t.name)}</b></a>` : ""}
    ${cards}
    <p class="soon">More subjects will appear here as they are added.</p>
  </main>`);
}

function viewSubject(s) {
  const st = sStats(s);
  const rows = s.data.branches.map((b) => {
    const bs = bStats(b);
    return `<a class="branch" href="#/b/${s.id}/${b.id}">
      ${ring(bs.donePct, 58, 6)}
      <div class="branch-txt"><h3>${esc(b.name)}</h3><p>${qCount(bs.total)} in ${b.topics.length} topics</p>
      <div class="chips">${scoreChips(bs)}</div></div></a>`;
  }).join("");
  mount(`<main class="page">${header(s.data.name, "#/")}
    <section class="hero">
      ${ring(st.donePct, 168, 14, "done")}
      <div class="hero-stats">
        <div><b>${st.total}</b><span>Questions</span></div>
        <div><b>${st.answered}</b><span>Answered</span></div>
        <div class="ok"><b>${st.correctPct}%</b><span>Correct</span></div>
        <div class="bad"><b>${st.wrongPct}%</b><span>Wrong</span></div>
      </div>
    </section>
    <div class="list stagger">${rows}</div></main>`);
}

function viewBranch(s, b) {
  const bs = bStats(b);
  const rows = b.topics.map((t) => {
    const ts = tStats(t);
    return `<a class="topic" href="#/t/${s.id}/${t.id}">
      <div class="topic-head"><h3>${esc(t.name)}</h3><span class="count">${t.questions.length}</span></div>
      <p class="hint">${esc(t.hint)}</p>
      ${bar(ts.donePct)}
      <div class="topic-foot"><span class="done">${ts.donePct}% done</span>${ts.answered ? `<span class="ok">✔ ${ts.correctPct}%</span><span class="bad">✘ ${ts.wrongPct}%</span>` : ""}</div>
    </a>`;
  }).join("");
  mount(`<main class="page">${header(s.data.name, `#/s/${s.id}`)}
    <section class="bhead">${ring(bs.donePct, 84, 9, "done")}
      <div><h1>${esc(b.name)}</h1><p>${qCount(bs.total)} in ${b.topics.length} topics</p><div class="chips">${scoreChips(bs)}</div></div></section>
    <div class="list stagger">${rows}</div></main>`);
}

function viewTopic(s, { b, t }) {
  setLast({ sid: s.id, tid: t.id });
  const ts = tStats(t);
  const wrong = t.questions.filter((q) => prog[q.id] && prog[q.id].r === 0).length;
  const starred = t.questions.filter((q) => q.star).length;
  const minis = t.questions.filter((q) => q.min).length;
  const left = ts.total - ts.answered;
  const main = !ts.answered ? "Start" : left ? `Continue (${left} left)` : "Start again";
  const base = `#/q/${s.id}/${t.id}`;
  const confirming = pendingReset === t.id;
  mount(`<main class="page">${header(b.name, `#/b/${s.id}/${b.id}`)}
    <section class="thead"><h1>${esc(t.name)}</h1><p>${esc(t.hint)}</p></section>
    <section class="tstats">${ring(ts.donePct, 112, 11, "done")}
      <div class="grid4">
        <div><b>${ts.total}</b><span>Questions</span></div>
        <div><b>${ts.answered}</b><span>Answered</span></div>
        <div class="ok"><b>${ts.correct}</b><span>Correct ${ts.answered ? `(${ts.correctPct}%)` : ""}</span></div>
        <div class="bad"><b>${ts.wrong}</b><span>Wrong ${ts.answered ? `(${ts.wrongPct}%)` : ""}</span></div>
      </div></section>
    <div class="actions stagger">
      <a class="btn primary" href="${base}/all">${main}</a>
      <a class="btn ${wrong ? "" : "off"}" ${wrong ? `href="${base}/mistakes"` : 'aria-disabled="true"'}>Review mistakes <em>${wrong}</em></a>
      <a class="btn ${starred ? "" : "off"}" ${starred ? `href="${base}/star"` : 'aria-disabled="true"'}>Repeated in exams ★ <em>${starred}</em></a>
      ${minis ? `<a class="btn minbtn" href="${base}/min">Ministerial questions <em>${minis}</em></a>` : ""}
      <button class="btn ghost ${confirming ? "danger" : ""}" data-act="reset" data-tid="${esc(t.id)}" ${ts.answered ? "" : "disabled"}>
        ${confirming ? "Tap again to reset this topic" : "Reset progress"}</button>
    </div></main>`);
}

function buildSession(s, t, mode) {
  let qs = t.questions;
  if (mode === "mistakes") qs = qs.filter((q) => prog[q.id] && prog[q.id].r === 0);
  if (mode === "star") qs = qs.filter((q) => q.star);
  if (mode === "min") qs = qs.filter((q) => q.min);
  let i = 0;
  if (mode === "all") { i = qs.findIndex((q) => !prog[q.id]); if (i < 0) i = 0; }
  return { key: `${s.id}/${t.id}/${mode}`, sid: s.id, tid: t.id, mode, ids: qs.map((q) => q.id), i, results: {} };
}

function viewQuestion(s, { t }, mode) {
  const key = `${s.id}/${t.id}/${mode}`;
  if (!session || session.key !== key) session = buildSession(s, t, mode);
  setLast({ sid: s.id, tid: t.id });
  const back = `#/t/${s.id}/${t.id}`;
  if (!session.ids.length) { location.hash = back; return; }
  if (session.i >= session.ids.length) return viewSummary(s, t, back);
  const q = t.questions.find((x) => x.id === session.ids[session.i]);
  const n = session.i + 1, total = session.ids.length;
  mount(`<main class="page qpage">
    <header class="qtop"><a class="back" href="${back}" aria-label="Close">${backIcon}</a>
      <div class="qbar"><i data-w="${Math.round((100 * (n - 1)) / total)}"></i></div><span class="qn">${n}/${total}</span></header>
    <article class="q" data-qid="${q.id}">
      <div class="qmeta"><span class="src">${esc(q.src)}</span>${q.star ? `<span class="star">★ Repeated</span>` : ""}${q.min ? `<span class="min">Ministerial ${esc(q.min.join(", "))}</span>` : ""}</div>
      <h2 class="stem">${rich(q.stem)}</h2>
      ${body(q)}
      <section class="fb" hidden></section>
    </article>
    <footer class="qfoot"><button class="btn primary next" data-act="next" hidden>${n === total ? "Finish" : "Next"}</button></footer>
  </main>`, "q-in");
}

const L = (i) => String.fromCharCode(65 + i);
const l = (i) => String.fromCharCode(97 + i);

function body(q) {
  if (q.kind === "mcq") return `<div class="opts">${q.options.map((o, i) =>
    `<button class="opt" data-act="pick" data-i="${i}"><span class="L">${L(i)}</span><span class="o">${rich(o)}</span></button>`).join("")}</div>`;
  if (q.kind === "tf") return `<div class="tfs">${q.statements.map((st, i) =>
    `<div class="tf" data-i="${i}"><p>${rich(st.text)}</p>${st.ans === null ? `<span class="nokey">No key</span>` :
      `<div class="tfb"><button data-act="tf" data-v="T">T</button><button data-act="tf" data-v="F">F</button></div>`}<p class="tfn" hidden></p></div>`).join("")}</div>
    <button class="btn primary check" data-act="check" disabled>Check answers</button>`;
  if (q.kind === "match") return `<ol class="plain mchoices">${q.choices.map((c, i) => `<li><span class="L">${l(i)}</span>${rich(c)}</li>`).join("")}</ol>
    <div class="tfs">${q.items.map((it, i) => `<div class="tf mi" data-i="${i}"><p>${rich(it.text)}</p>
      <select class="msel" data-act="match" aria-label="Answer for item ${i + 1}"><option value="">Choose a letter</option>${q.choices.map((c, j) =>
        `<option value="${j}">${l(j)} · ${esc(c)}</option>`).join("")}</select><p class="tfn" hidden></p></div>`).join("")}</div>
    <button class="btn primary check" data-act="mcheck" disabled>Check answers</button>`;
  const opts = q.options ? `<ol class="plain">${q.options.map((o, i) => `<li><span class="L">${L(i)}</span>${rich(o)}</li>`).join("")}</ol>` : "";
  return `${opts}<button class="btn primary reveal" data-act="reveal">Show answer</button>`;
}

function viewSummary(s, t, back) {
  const vals = Object.values(session.results);
  const right = vals.filter(Boolean).length, pct = vals.length ? Math.round((100 * right) / vals.length) : 0;
  const wrongNow = t.questions.filter((q) => prog[q.id] && prog[q.id].r === 0).length;
  mount(`<main class="page">${header(t.name, back)}
    <section class="summary">${ring(pct, 168, 14, "this round")}
      <h1>${right} of ${vals.length} right</h1>
      <p>${pct >= 80 ? "Strong round. Keep it up." : pct >= 50 ? "Good progress. Go over the ones you missed." : "Worth another pass. Review your mistakes next."}</p></section>
    <div class="actions stagger">
      ${wrongNow ? `<a class="btn primary" href="#/q/${s.id}/${t.id}/mistakes" data-act="newsession">Review mistakes <em>${wrongNow}</em></a>` : ""}
      <a class="btn ${wrongNow ? "" : "primary"}" href="${back}">Back to topic</a>
    </div></main>`);
  session = null;
}

// ---------- answering ----------
function finishQuestion(article, correct, q, headHtml) {
  prog = record(prog, q.id, correct); persist();
  session.results[q.id] = correct;
  const fb = article.querySelector(".fb");
  fb.innerHTML = `<div class="fb-head ${correct ? "ok" : "bad"}">${headHtml}</div>${explain(q.explain || [])}`;
  fb.hidden = false;
  requestAnimationFrame(() => fb.classList.add("show"));
  const next = $app.querySelector(".next"); next.hidden = false;
  requestAnimationFrame(() => next.classList.add("show"));
  $app.querySelector(".qbar > i").style.width = Math.round((100 * (session.i + 1)) / session.ids.length) + "%";
}

function currentQ() {
  const s = subj(session.sid), { t } = findTopic(s, session.tid);
  return t.questions.find((x) => x.id === session.ids[session.i]);
}

$app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act, article = $app.querySelector(".q");
  if (act === "reset") {
    const tid = el.dataset.tid;
    if (pendingReset !== tid) { pendingReset = tid; route(); return; }
    const s = subj(location.hash.split("/")[2]); const ft = s && findTopic(s, tid);
    if (ft) { prog = resetTopic(prog, ft.t.questions); persist(); }
    pendingReset = null; session = null; route(); return;
  }
  if (act === "newsession") {
    session = null;
    if (location.hash === el.getAttribute("href")) { e.preventDefault(); route(); } // same hash fires no hashchange
    return;
  }
  if (act === "next") {
    session.i++;
    article.classList.add("q-out");
    setTimeout(route, 180);
    return;
  }
  if (!article || article.dataset.done) return;
  const q = currentQ();
  if (act === "pick") {
    article.dataset.done = "1";
    const pick = +el.dataset.i, ok = pick === q.answer;
    article.querySelectorAll(".opt").forEach((b, i) => {
      b.disabled = true;
      if (i === q.answer) b.classList.add("right");
      else if (i === pick) b.classList.add("wrong");
      else b.classList.add("dim");
    });
    if (!ok) article.querySelector(".opts").classList.add("shake");
    finishQuestion(article, ok, q, ok ? "Correct" : `Wrong. The answer is ${L(q.answer)}`);
  } else if (act === "tf") {
    const row = el.closest(".tf");
    row.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === el));
    row.dataset.v = el.dataset.v;
    const need = q.statements.filter((s) => s.ans !== null).length;
    article.querySelector(".check").disabled = article.querySelectorAll(".tf[data-v]").length < need;
  } else if (act === "check") {
    article.dataset.done = "1";
    let good = 0, need = 0;
    article.querySelectorAll(".tf").forEach((row) => {
      const st = q.statements[+row.dataset.i];
      const note = row.querySelector(".tfn");
      if (st.note) { note.innerHTML = rich(st.note); note.hidden = false; }
      if (st.ans === null) return;
      need++;
      const ok = (row.dataset.v === "T") === st.ans; if (ok) good++;
      row.classList.add(ok ? "right" : "wrong");
      row.querySelectorAll("button").forEach((b) => { b.disabled = true; if (b.dataset.v === (st.ans ? "T" : "F")) b.classList.add("key"); });
    });
    el.hidden = true;
    const all = good === need;
    if (!all) article.querySelector(".tfs").classList.add("shake");
    finishQuestion(article, all, q, all ? "All correct" : `${good} of ${need} correct`);
  } else if (act === "mcheck") {
    article.dataset.done = "1";
    let good = 0;
    article.querySelectorAll(".mi").forEach((row) => {
      const it = q.items[+row.dataset.i], sel = row.querySelector("select");
      const ok = +sel.value === it.ans; if (ok) good++;
      sel.disabled = true;
      row.classList.add(ok ? "right" : "wrong");
      if (!ok) { const n = row.querySelector(".tfn"); n.innerHTML = `Answer: <b>${l(it.ans)}</b> · ${rich(q.choices[it.ans])}`; n.hidden = false; }
    });
    el.hidden = true;
    const all = good === q.items.length;
    if (!all) article.querySelector(".tfs").classList.add("shake");
    finishQuestion(article, all, q, all ? "All correct" : `${good} of ${q.items.length} correct`);
  } else if (act === "reveal") {
    el.remove();
    const fb = article.querySelector(".fb");
    fb.insertAdjacentHTML("afterend", `<div class="self"><span>Did you get it?</span><button class="btn ok-btn" data-act="self" data-v="1">Got it</button><button class="btn bad-btn" data-act="self" data-v="0">Missed</button></div>`);
    fb.innerHTML = explain(q.explain || []); fb.hidden = false;
    requestAnimationFrame(() => fb.classList.add("show"));
  } else if (act === "self") {
    article.dataset.done = "1";
    const ok = el.dataset.v === "1";
    article.querySelector(".self").remove();
    prog = record(prog, q.id, ok); persist(); session.results[q.id] = ok;
    const fb = article.querySelector(".fb");
    fb.insertAdjacentHTML("afterbegin", `<div class="fb-head ${ok ? "ok" : "bad"}">${ok ? "Marked as right" : "Marked as wrong"}</div>`);
    const next = $app.querySelector(".next"); next.hidden = false;
    requestAnimationFrame(() => next.classList.add("show"));
    $app.querySelector(".qbar > i").style.width = Math.round((100 * (session.i + 1)) / session.ids.length) + "%";
  }
});

$app.addEventListener("change", (e) => {
  const sel = e.target.closest("select.msel");
  if (!sel) return;
  const article = sel.closest(".q");
  const sels = [...article.querySelectorAll("select.msel")];
  article.querySelector(".check").disabled = sels.some((x) => x.value === "");
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
boot();
