import { test } from "node:test";
import assert from "node:assert/strict";
import { load, save, record, stats, merge, resetTopic, KEY } from "../js/progress.js";

const mem = (init = {}) => { const d = { ...init }; return { getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, d }; };
const qs = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

test("empty stats are all zero", () => {
  assert.deepEqual(stats(qs, {}), { total: 4, answered: 0, correct: 0, wrong: 0, donePct: 0, correctPct: 0, wrongPct: 0 });
  assert.deepEqual(stats([], {}).donePct, 0);
});
test("record then stats", () => {
  let p = record({}, "a", true); p = record(p, "b", false); p = record(p, "c", true);
  assert.deepEqual(stats(qs, p), { total: 4, answered: 3, correct: 2, wrong: 1, donePct: 75, correctPct: 67, wrongPct: 33 });
});
test("latest answer overrides", () => {
  let p = record({}, "a", false); p = record(p, "a", true);
  assert.equal(stats(qs, p).correct, 1); assert.equal(stats(qs, p).wrong, 0);
});
test("merge sums and recomputes percents", () => {
  const m = merge([{ total: 4, answered: 2, correct: 1, wrong: 1 }, { total: 6, answered: 2, correct: 2, wrong: 0 }]);
  assert.deepEqual(m, { total: 10, answered: 4, correct: 3, wrong: 1, donePct: 40, correctPct: 75, wrongPct: 25 });
});
test("bad or missing storage gives {}", () => {
  assert.deepEqual(load(mem({ [KEY]: "{not json" })), {});
  assert.deepEqual(load(mem()), {});
  assert.deepEqual(load({ getItem() { throw new Error("blocked"); } }), {});
});
test("save then load round-trips; save never throws", () => {
  const s = mem(); const p = record({}, "a", true); save(s, p);
  assert.equal(load(s).a.r, 1);
  save({ setItem() { throw new Error("quota"); } }, p);
});
test("reset removes only that topic's ids", () => {
  let p = record(record({}, "a", true), "z", false);
  p = resetTopic(p, [{ id: "a" }]);
  assert.deepEqual(Object.keys(p), ["z"]);
});
