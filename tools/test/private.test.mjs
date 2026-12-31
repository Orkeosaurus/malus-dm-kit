// Tests for malus-narrator/private.js (thread "Keep private messages to the DM private", 2026-11-20): a player's
// private message to the DM shows in its sender's panel only; GM logins see it folded away; every other login gets
// an empty placeholder in its place, so the panel's indexes stay the same. The bridge side: dm-kit/panel/test_private.py.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { forViewer, stateForViewer, isSecret, hideDesk, keptLine } = await import(
  pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/private.js")).href);

const SABLE = { id: "uSable", isGM: false }, RIKI = { id: "uRiki", isGM: false }, GM = { id: "uGM", isGM: true };
const HISTORY = [
  { role: "player", text: "We go in.", t: 1 },
  { role: "dm", text: "The door creaks. What do you do?", t: 2, beats: [] },
  { role: "player", text: "Is the innkeeper lying?", private: true, by: "uSable", who: "Sable (Miri)", t: 3 },
  { role: "note", text: "The DM sent Miri a private note.", secret: true, t: 4 },
  { role: "player", text: "an old one, before the fix", private: true, t: 5 },          // no sender recorded
  { role: "note", text: "The DM sent Gundrik a private note.", t: 6 },                  // an old note, no flag
  { role: "error", text: "The DM couldn't answer: timeout", t: 7 },
  { role: "player", text: "Gundrik's own whisper", private: true, by: "uGM", who: "Gamemaster (Gundrik)", t: 8 },
];
const SECRETS = ["Is the innkeeper lying?", "an old one, before the fix", "The DM sent Miri", "The DM sent Gundrik", "Gundrik's own whisper"];

test("another player sees none of it, and the indexes stay put", () => {
  const out = forViewer(HISTORY, RIKI);
  assert.equal(out.length, HISTORY.length);
  const blob = JSON.stringify(out);
  for (const s of SECRETS) assert.ok(!blob.includes(s), s);
  assert.deepEqual(out.map((e) => e.role), ["player", "dm", "hidden", "hidden", "hidden", "hidden", "error", "hidden"]);
  assert.deepEqual(out[2], { role: "hidden", text: "", t: 3 });
  assert.equal(out[1], HISTORY[1]);                                   // everything public passes untouched
});

test("the sender sees their own message, and nothing else secret", () => {
  const out = forViewer(HISTORY, SABLE);
  assert.equal(out[2], HISTORY[2]);
  assert.equal(out[2].folded, undefined);
  for (const i of [3, 4, 5, 7]) assert.equal(out[i].role, "hidden", String(i));
});

test("a GM login sees the others folded, its own open, and the private-note lines", () => {
  const out = forViewer(HISTORY, GM);
  assert.equal(out[2].folded, true);
  assert.equal(out[2].text, "Is the innkeeper lying?");              // "Show" opens it on the GM screen
  assert.equal(out[4].folded, true);
  assert.equal(out[7], HISTORY[7]);                                   // played from the GM window: its own
  assert.equal(out[3], HISTORY[3]);
  assert.equal(out[5], HISTORY[5]);
  assert.equal(HISTORY[2].folded, undefined);                         // the input is never changed
});

test("no viewer, or a user with no id, sees nothing secret", () => {
  for (const v of [undefined, null, {}, { isGM: false }]) {
    const blob = JSON.stringify(forViewer(HISTORY, v));
    for (const s of SECRETS) assert.ok(!blob.includes(s), `${JSON.stringify(v)}: ${s}`);
  }
});

test("filtering twice changes nothing (a player's panel filters what the GM already filtered)", () => {
  for (const v of [SABLE, RIKI, GM]) {
    const once = forViewer(HISTORY, v);
    assert.deepEqual(forViewer(once, v), once);
  }
});

test("a /state answer keeps its other fields", () => {
  const st = { busy: false, count: HISTORY.length, history: HISTORY, alerts_on: true };
  const out = stateForViewer(st, RIKI);
  assert.equal(out.count, HISTORY.length);
  assert.equal(out.alerts_on, true);
  assert.equal(out.history[2].role, "hidden");
  assert.equal(stateForViewer(null, RIKI), null);
  assert.deepEqual(stateForViewer({ ok: true }, RIKI), { ok: true });
  assert.deepEqual(forViewer(undefined, RIKI), []);
});

test("which entries are secret", () => {
  assert.ok(isSecret(HISTORY[2]) && isSecret(HISTORY[3]) && isSecret(HISTORY[5]));
  assert.ok(!isSecret(HISTORY[0]) && !isSecret(HISTORY[1]) && !isSecret(HISTORY[6]));
  assert.ok(!isSecret({ role: "note", text: "The DM sent Miri a private note. And more." }));
  assert.ok(!isSecret(null));
});

test("a fights-by-code line is for GM logins only; any other roll line is for everyone", () => {
  const fight = { role: "roll", text: "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Bandit 2 Wounds 12 -> 4.", t: 9 };
  const off = { role: "roll", text: "[Fight, from the DM Helper.] \"> Attack: Bandit 2 on Gundrik\" did nothing", t: 10 };
  const roll = { role: "roll", text: "[Roll made in Foundry] Gundrik rolled Dodge: 23 against 45, +2 SL, Success.", t: 11 };
  const h = [fight, off, roll];
  assert.ok(isSecret(fight) && isSecret(off) && !isSecret(roll));
  assert.deepEqual(forViewer(h, RIKI).map((e) => e.role), ["hidden", "hidden", "roll"], "a player: placeholders, indexes kept");
  assert.deepEqual(forViewer(h, GM), h, "a GM login sees them as they are");
});

test("the fight desk's lines are never shown, whoever looks (issue #33)", () => {
  const e = { role: "dm", t: 9, text: "Steel rasps.\n\n[fight brief]\nWhere and why: the yard.\n[/fight brief]\n\n> Combat: start Thug",
    beats: [{ text: "Steel rasps.", say: "Steel rasps." }, { text: "[fight brief]\nWhere and why: the yard.", say: "" },
      { text: "[/fight brief]", say: "" }, { text: "", say: "", rules: "Combat: start Thug" }] };
  const back = { role: "dm", t: 10, text: "> Fight: to the DM they yield", beats: [{ text: "", say: "", rules: "Fight: to the DM they yield" }] };
  for (const viewer of [SABLE, GM, null]) {
    const [a, b] = forViewer([e, back], viewer);
    assert.equal(a.text, "Steel rasps.\n\n> Combat: start Thug");
    assert.deepEqual(a.beats.map((x) => x.text || x.rules), ["Steel rasps.", "Combat: start Thug"]);
    assert.equal(b.text, "");
    assert.deepEqual(b.beats, []);
  }
  assert.equal(hideDesk("A.\n[fight brief]\nnever closed"), "A.");
  assert.equal(hideDesk(">  **Fight:** to the DM parley\nThe thug drops his club."), "The thug drops his club.");
  const plain = { role: "dm", text: "The fight goes on.", beats: [] };
  assert.equal(forViewer([plain], SABLE)[0], plain);            // anything else is left as it is
});


test("the roll desk's brief and hand-back are never shown either (issue #54)", () => {
  const e = { role: "dm", t: 11, text: "The door.\n\n> Test for Miri: Pick Lock\n\n[roll brief]\nPass: it opens\nFail: it holds\n[/roll brief]",
    beats: [{ text: "The door.", say: "The door." }, { text: "", say: "", rules: "Test for Miri: Pick Lock" },
      { text: "[roll brief]\nPass: it opens\nFail: it holds", say: "" }, { text: "[/roll brief]", say: "" }] };
  const back = { role: "dm", t: 12, text: "> Desk: to the DM a question", beats: [{ text: "", say: "", rules: "Desk: to the DM a question" }] };
  for (const viewer of [SABLE, GM, null]) {
    const [a, b] = forViewer([e, back], viewer);
    assert.equal(a.text, "The door.\n\n> Test for Miri: Pick Lock");
    assert.deepEqual(a.beats.map((x) => x.text || x.rules), ["The door.", "Test for Miri: Pick Lock"]);
    assert.equal(b.text, "");
  }
  assert.equal(hideDesk("A.\n[roll brief]\nPass: never closed"), "A.");
  assert.equal(hideDesk("A.\n[roll brief]\nPass: x\n[/fight brief]\nB."), "A.", "a brief closes only on its own tag");
});

test("the turn sheets on a fight's start note are never shown, whoever looks (issue #24)", () => {
  const text = "[Roll made in Foundry] Combat started, round 1. Initiative order: Bandit 2 (14), Miri (9). It is Bandit 2's turn."
    + "\n[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]\nBandit 2: Wounds 9/12. Plan: goes for the smallest.";
  const h = [{ role: "roll", text, t: 1 }];
  for (const viewer of [SABLE, GM, null]) {
    const got = forViewer(h, viewer)[0];
    assert.equal(got.role, "roll");
    assert.equal(got.text, "[Roll made in Foundry] Combat started, round 1. Initiative order: Bandit 2 (14), Miri (9). It is Bandit 2's turn.");
    assert.doesNotMatch(JSON.stringify(got), /Plan|Turn sheets/);
  }
  assert.equal(forViewer([{ role: "roll", text: "Miri rolled 34.", t: 2 }], SABLE)[0].text, "Miri rolled 34.");
});

test("an Opposed Test's hidden other side is never shown, whoever looks (#90 Build 2)", () => {
  const mine = "Miri rolled Stealth: 22 against 45, +2 SL, Success.";
  const hidden = `${mine}\n[Opposed Test, Core p. 153: code rolled the watchman's Perception 38: rolled 51, -1 SL, Failure (hidden: the Claude login's alone; never read its numbers out). Miri wins by 3 SL. Tell the outcome; nobody rolls this again. Nobody typed this.]`;
  for (const viewer of [SABLE, GM, null]) {
    const got = forViewer([{ role: "roll", text: hidden, t: 1 }], viewer)[0];
    assert.equal(got.text, mine);
  }
  const open = `${mine}\n[Opposed Test, Core p. 153: code rolled Orc Boss's Cool 41: rolled 27, +1 SL, Success (in the open). Miri wins by 1 SL.]`;
  assert.equal(forViewer([{ role: "roll", text: open, t: 2 }], SABLE)[0].text, open, "rolled in the open: everyone may read it");
});

// ---------------------------------------------------------------- the owner's seat (#168): how the machine does, never the story
test("the owner's seat reads the machine's own lines, a story line only as a count, and nobody's private words at all", () => {
  const OWNER = { id: "uOwner", isGM: false };
  const h = [
    { role: "note", text: "Fresh conversation at 21:04, 150K down to 30K", secret: true, health: true, t: 1 },
    { role: "note", text: "The fight desk told this fight; it is back with the DM (handed back: the ogre begs).", secret: true, health: "The fight desk told this fight; it is back with the DM.", t: 2 },
    { role: "note", text: "A line failed twice: sheet Old Hob, wounds 0", secret: true, health: false, t: 3 },
    { role: "note", text: "A line from before this build, unsorted", secret: true, t: 4 },
    { role: "note", text: "The DM sent Anna a private note.", secret: true, health: false, t: 5 },
    { role: "player", text: "I steal it", private: true, by: "uOther", who: "Robin (Anna)", t: 6 },
    { role: "roll", text: "[Fight, from the DM Helper. Goblin 4 Wounds left.]", t: 7 },
    { role: "dm", text: "The door creaks.", t: 8 },
  ];
  const seat = forViewer(h, OWNER, { seat: true });
  assert.deepEqual(seat.map((e) => e.role), ["note", "note", "kept", "kept", "hidden", "hidden", "hidden", "dm"]);
  assert.equal(seat[0].text, h[0].text);
  assert.equal(seat[1].text, "The fight desk told this fight; it is back with the DM.", "without the desk's own words");
  assert.ok(!/ogre|Hob|unsorted|Anna|steal|Goblin/.test(JSON.stringify(seat)), JSON.stringify(seat));
  assert.deepEqual(forViewer(h, OWNER).map((e) => e.role), ["hidden", "hidden", "hidden", "hidden", "hidden", "hidden", "hidden", "dm"], "with a Gamemaster window in, it is a player's view");
  assert.equal(forViewer(h, GM)[1].text, h[1].text, "a Gamemaster login reads it whole");
  assert.deepEqual(forViewer(seat, OWNER, { seat: true }).map((e) => e.role), seat.map((e) => e.role), "filtered twice (the relay, then the panel): the same");
  assert.deepEqual(stateForViewer({ count: 8, history: h }, OWNER, { seat: true }).history, seat);
});

test("the count in words", () => {
  assert.equal(keptLine(1), "1 note for the Gamemaster, kept from you because it may spoil.");
  assert.equal(keptLine(3), "3 notes for the Gamemaster, kept from you because they may spoil.");
});
