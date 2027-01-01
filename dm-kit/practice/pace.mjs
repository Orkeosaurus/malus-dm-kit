// When a stand-in goes on by itself (issue #138). windows.mjs gives a stand-in its next turn when its window shows
// something new. What a stand-in does with its hands (its token moved, a foe targeted, its sheet read) brings nothing
// new, so in the night of 2026-12-25 a fight stood two minutes on every move before its player struck. After such an
// act the same stand-in goes on at its own pace, as a person does who has just walked up to a foe.
const HANDS = new Set(["move", "target", "door", "look", "sheet", "open"]);
export const HANDS_IN_A_ROW = 3;        // then it waits for news: a stand-in that only looks about costs a turn each time

// action: what it just did; before: how many of these it did in a row before this one
export const goesOn = (action, before = 0) => before < HANDS_IN_A_ROW && Object.keys(action ?? {}).some((k) => HANDS.has(k));

// A hit (or its own misfire, or a bomb that scatters) is about to land on this stand-in's character: 15 seconds, or 30, in which
// Fortune can still turn it. A person sees the note and acts; at a stand-in's own pace of up to 40 seconds the point came too late
// twice in the night of 2026-12-30 (#204). news: what its window just showed; buttons: those it shows now; before: those it had.
export const hurried = (news = [], buttons = [], before = []) => (news ?? []).some((l) => /\blands? in \d+ seconds\b/i.test(l))
  || (buttons ?? []).some((b) => /take it now$/i.test(b) && !(before ?? []).includes(b));

// How many it has done in a row now. A refused one is no act: four refused steps used up the three, and every step after them
// waited two minutes for news (night 2026-12-29_2257, a fight that stood seven minutes on one turn).
export const handsNow = (action, before = 0, refused = false) => (refused ? before : goesOn(action) ? before + 1 : 0);
