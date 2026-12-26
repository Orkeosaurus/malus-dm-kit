// When a stand-in goes on by itself (issue #138). windows.mjs gives a stand-in its next turn when its window shows
// something new. What a stand-in does with its hands (its token moved, a foe targeted, its sheet read) brings nothing
// new, so in the night of 2026-12-25 a fight stood two minutes on every move before its player struck. After such an
// act the same stand-in goes on at its own pace, as a person does who has just walked up to a foe.
const HANDS = new Set(["move", "target", "door", "look", "sheet", "open"]);
export const HANDS_IN_A_ROW = 3;        // then it waits for news: a stand-in that only looks about costs a turn each time

// action: what it just did; before: how many of these it did in a row before this one
export const goesOn = (action, before = 0) => before < HANDS_IN_A_ROW && Object.keys(action ?? {}).some((k) => HANDS.has(k));
