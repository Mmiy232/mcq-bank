// Progress on this device: { questionId: { r: 1 | 0, t: timestamp } }. The latest answer counts.
export const KEY = "mcqbank.progress.v1";

export function load(storage) {
  try {
    const raw = storage.getItem(KEY);
    const p = raw ? JSON.parse(raw) : {};
    return p && typeof p === "object" && !Array.isArray(p) ? p : {};
  } catch { return {}; }
}

export function save(storage, prog) {
  try { storage.setItem(KEY, JSON.stringify(prog)); } catch { /* private mode / full: keep working in memory */ }
}

export function record(prog, qid, correct) {
  return { ...prog, [qid]: { r: correct ? 1 : 0, t: Date.now() } };
}

const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

function finish({ total, answered, correct, wrong }) {
  return { total, answered, correct, wrong,
    donePct: pct(answered, total), correctPct: pct(correct, answered), wrongPct: answered ? 100 - pct(correct, answered) : 0 };
}

export function stats(questions, prog) {
  let answered = 0, correct = 0;
  for (const q of questions) {
    const e = prog[q.id];
    if (e) { answered++; if (e.r === 1) correct++; }
  }
  return finish({ total: questions.length, answered, correct, wrong: answered - correct });
}

export function merge(list) {
  const s = { total: 0, answered: 0, correct: 0, wrong: 0 };
  for (const x of list) for (const k in s) s[k] += x[k];
  return finish(s);
}

export function resetTopic(prog, questions) {
  const out = { ...prog };
  for (const q of questions) delete out[q.id];
  return out;
}
