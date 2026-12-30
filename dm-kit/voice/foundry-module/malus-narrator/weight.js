// Malus Narrator: a trapping made with no Encumbrance gets the book's number (2026-12-27).
//
// WFRP4e 10.1.2 has no default for an item's Encumbrance, and one item without it makes the whole sheet's total NaN: the
// load is not counted at all. Its character creation makes such items for every starting trapping that is no compendium
// entry ("Sling Bag containing 2 Candles", "1d10 Matches", "Opinions"), and so does a blank item added by hand.
// Here the window that makes one fills the number in: a new item before it is made, a new character's right after. A
// number that is there is never changed. Sheets from before were mended by world-changes/2026-12-27-encumbrance-nan.json.
//
// The numbers (Core): only a container's own Encumbrance counts, not what is in it (p. 301: Backpack 2, Sling Bag 1), and
// both count as worn when carried, which is one less (p. 293). A book is 1 (p. 304). The other starting trappings are 0 in
// the tables (candles, matches, hood or mask, a day's rations, spirits), and what the book gives no number (Opinions,
// goods worth so much) is counted as 0: the sheet can say otherwise.
// Loaded by narrator.js for every login. Tests: tools/test/weight.test.mjs; on the PC dm-kit/build-test/weight/test-weight.mjs.

export const BUILD = "weights by the book 2026-12-27";

const NUMBERS = [[/^backpack containing\b/i, 1], [/^sling bag containing\b/i, 0], [/^book\b/i, 1]];
export const bookWeight = (name) => NUMBERS.find(([re]) => re.test(String(name ?? "").trim()))?.[1] ?? 0;

// an item with a place for the number and no number in it
export function noWeight(item) {
  const enc = item?.system?.encumbrance;
  return !!enc && typeof enc === "object" && !Number.isFinite(enc.value);
}

export function initWeight() {
  globalThis.MalusWeight = { build: BUILD };   // read by the PC step
  Hooks.on("preCreateItem", (item) => {
    try { if (noWeight(item)) item.updateSource({ "system.encumbrance.value": bookWeight(item.name) }); }
    catch (e) { console.warn("Malus DM | an item's Encumbrance", e); }
  });
  // items that come with a new character are made with it, without a preCreateItem of their own
  Hooks.on("createActor", async (actor, options, userId) => {
    try {
      if (userId !== game.user.id || actor.type !== "character") return;
      const ups = [...actor.items].filter(noWeight).map((i) => ({ _id: i.id, "system.encumbrance.value": bookWeight(i.name) }));
      if (ups.length) await actor.updateEmbeddedDocuments("Item", ups);
    } catch (e) { console.warn("Malus DM | a new character's Encumbrance", e); }
  });
}
