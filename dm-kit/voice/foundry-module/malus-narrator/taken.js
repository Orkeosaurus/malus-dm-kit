// Malus Narrator: the test windows our code has taken in this window (2026-11-26, issue #75 Build 1). fight.js rolls an
// NPC's Critical Wound test as its window stands (putCrit) and round-end.js answers or closes round-end test windows;
// both watch the same windows open, so one shared mark keeps them from both submitting the same one.
// No timers, no Foundry: tested with round-end.js in tools/test/round-end.test.mjs.
const marks = new WeakSet();

// true the first time a window is taken, false after (someone else's code has it)
export function take(app) {
  if (!app || (typeof app !== "object" && typeof app !== "function")) return false;
  if (marks.has(app)) return false;
  marks.add(app);
  return true;
}
export const taken = (app) => !!app && marks.has(app);
