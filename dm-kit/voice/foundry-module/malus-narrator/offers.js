// Malus Narrator: who a test the DM offers belongs to (thread "Add ready checks and emotes, fix roll claiming",
// 2026-11-20; brief project-files/briefs/ready-check-bubbles-rolls.md, part C).
// The DM calls a test with "> Test: ..." or "> Test for <PC>: ..." and the panel turns it into a gold Roll button.
// Before this file an unnamed line gave the button to every player, and any PC's roll of that test took it away
// from the PC who was asked. Now:
//   - "> Test for Miri: ..." is Miri's; "for Miri and Lambert" (or "Miri, Lambert") is each of theirs; "for
//     everyone" (all, each, the party, ...) is every PC's, each rolling their own.
//   - An unnamed line is read from the paragraph it ends: exactly one PC's first name there, and no word for the
//     whole group, gives it to that PC. Otherwise it stays open to every PC.
//   - A roll clears only the roller's own share of an offer.
// Pure functions, no Foundry globals: the panel (panel.js) passes in the names. Test: tools/test/offers.test.mjs.

export const norm = (s) => String(s ?? "").toLowerCase().replace(/[−–]/g, "-").replace(/\s+test$/, "").trim();
const lc = (s) => String(s ?? "").trim().toLowerCase();
// "Miri Starling" -> "miri", "Miri (Tutorial)" -> "miri"
export const firstName = (s) => lc(s).split(/[\s(]+/)[0] ?? "";

const EVERYONE = /^(?:every(?:one|body)|all|all of you|each|each of you|you all|the party|the group|the table|both|both of you|all \w+ of you|the \w+ of you|party|group)$/i;
const GROUP_WORDS = /\b(?:every(?:one|body)|all of you|each of you|you all|you both|both of you|the party|the group|all (?:two|three|four|five|six) of you|the (?:two|three|four|five|six) of you|each of them|all of them)\b/i;

// What the "for ..." part of a "> Test for ...:" line names: { everyone, names: [first names] }.
export function namesIn(who) {
  const s = String(who ?? "").replace(/\*+/g, "").trim();
  if (!s) return { everyone: false, names: [] };
  const parts = s.split(/\s*(?:,|&|\/|\band\b|\bor\b|\+)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.some((p) => EVERYONE.test(p))) return { everyone: true, names: [] };
  return { everyone: false, names: [...new Set(parts.map(firstName).filter(Boolean))] };
}

const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The PC an unnamed test is for, read from its paragraph: the one PC first name in `para`, if exactly one is
// there and no word for the whole group. Returns that first name, or "" (open to every PC).
export function guessWho(para, pcNames) {
  const text = String(para ?? "").replace(/[*_]/g, "");
  if (GROUP_WORDS.test(text)) return "";
  const names = [...new Set((pcNames ?? []).map(firstName).filter((n) => n.length > 1))];
  const found = names.filter((n) => new RegExp(`(^|[^\\p{L}])${escRe(n)}(?![\\p{L}])`, "iu").test(text));
  return found.length === 1 ? found[0] : "";
}

// The prose a "> Test" line on line `i` of `lines` belongs to: the paragraph it ends (its lines above, up to a
// blank line, without other "> " lines); when it stands alone, the paragraph before it.
export function paragraphOf(lines, i) {
  const prose = (from) => {
    const out = [];
    let j = from;
    while (j >= 0 && lines[j].trim() !== "") { if (!lines[j].trim().startsWith(">")) out.unshift(lines[j]); j--; }
    return { text: out.join("\n"), stop: j };
  };
  let p = prose(i - 1);
  if (!p.text.trim()) {
    let j = p.stop;
    while (j >= 0 && lines[j].trim() === "") j--;
    if (j >= 0) p = prose(j);
  }
  return p.text;
}

// The DM's words with each player's name read as their character's ("Ansel, roll it": Lambert's, #231: with no character
// named the button stood in every player's window). players: {player's first name: their PC's first name}. Only a name
// written with its capital; a player who is called as one of the characters is left alone.
export function asPCs(text, players, pcNames = []) {
  const pcs = new Set(pcNames.map(firstName));
  let out = String(text ?? "");
  for (const [player, pc] of Object.entries(players ?? {})) {
    if (player.length < 2 || !pc || pcs.has(firstName(player))) continue;
    out = out.replace(new RegExp(`(^|[^\\p{L}])${escRe(player)}(?![\\p{L}])`, "gu"), (_, before) => before + pc);
  }
  return out;
}

// Fill in who an offer is for. t.who is what the line said after "for" ("" when nothing); `para` is its prose; `players`
// who plays whom (asPCs). Sets t.everyone, t.names and t.done (the first names that have rolled it).
export function claim(t, para, pcNames, players = null) {
  const n = namesIn(asPCs(t.who, players, pcNames));
  if (!n.everyone && !n.names.length) {
    const g = guessWho(asPCs(para, players, pcNames), pcNames);
    if (g) { n.names = [g]; t.guessed = true; }
  }
  t.everyone = n.everyone || !n.names.length;   // no name anywhere: open to every PC, each their own
  t.names = n.names;
  t.done = t.done ?? [];
  return t;
}

// Whether an actor's name is one of an offer's PCs (a sandbox copy "Miri (Tutorial)" is Miri).
export function nameMatches(who, actorName) {
  const w = lc(who), a = lc(actorName);
  if (!w || !a) return false;
  return a === w || a.startsWith(w + " ") || a.startsWith(w + "(") || firstName(a) === firstName(w);
}

// Whether the offer is still open for the PC called `actorName`.
export function offerFor(t, actorName) {
  if (!actorName) return false;
  if (!t.names && !t.everyone) claim(t, "", []);   // an offer made before claim(): read its "for" part
  const me = firstName(actorName);
  if ((t.done ?? []).includes(me)) return false;
  return !!t.everyone || (t.names ?? []).some((n) => nameMatches(n, actorName));
}

// A roll entry the panel shows: "<First> rolled <test>: ..." (panel.js describe(), rollWorld()). Returns
// { who: first name, what } or null.
export function rollOf(text) {
  const m = String(text ?? "").match(/^(\S+) rolled (.+?):/);
  return m ? { who: firstName(m[1]), what: m[2] } : null;
}

// Mark the offers a roll entry answers: only the roller's share of each offer of that test.
export function markRolled(offers, text) {
  const r = rollOf(text);
  if (!r) return offers;
  for (const t of offers) {
    if (!norm(r.what).includes(norm(t.name))) continue;
    if (!offerFor(t, r.who)) continue;
    t.done = [...(t.done ?? []), r.who];
  }
  return stillOpen(offers);
}
// the offers that somebody has yet to roll
const stillOpen = (offers) => offers.filter((t) => t.everyone || (t.names ?? []).some((n) => !(t.done ?? []).includes(firstName(n))));

// ---------- a test that waits already (#231, fifth practice night 2027-01-02) ----------
// A Critical Wound's own test, and any test a rule forces, waits for its player in a window or on the owed list. The DM's
// words about it ("the Endurance Test is yours to roll, Difficult") made a second button: a loose roll, and what hangs on
// the real one never landed. waiting: [{test: the Skill's or Characteristic's name, difficulty?, ...}]: the one this offer
// is about, or null. An offer read from the words (t.read) is about a waiting test of that name; a "> Test:" line only
// when it says the same difficulty and nothing of its own.
const sameTest = (a, b) => norm(a) === norm(b) || norm(b).startsWith(norm(a) + " (");
export function waitsFor(t, waiting) {
  if (!t || t.on || t.against || t.extended || t.heal) return null;
  return (waiting ?? []).find((w) => sameTest(t.name, w.test)
    && (t.read || (!t.modifier && (!w.difficulty || w.difficulty === t.difficulty)))) ?? null;
}
// The same words told a moment after that test was rolled. rolls: the tests by a rule rolled lately (ruleRoll keeps them,
// by their "Endurance Test - Clean Break"), [{who, what, at}].
export const RULE_ROLL_MS = 20000;
export function ruleRoll(rolls, text, at) {
  const r = rollOf(text), rule = r?.what.match(/^(.+?)\s+-\s+\S/);
  return rule ? [...(rolls ?? []), { who: r.who, what: rule[1], at }].slice(-12) : rolls ?? [];
}
// A test a rule gave is rolled (the owed list's, a round end's): an offer that only spoke of it goes with it, and the roll is kept as
// ruleRoll keeps one -> {offers, rolls}. rolled: {test, difficulty}
export function ruleRolled(offers, rolls, { who, rolled, at }) {
  const me = firstName(who);
  for (const t of offers) if (offerFor(t, who) && waitsFor(t, [rolled])) t.done = [...(t.done ?? []), me];
  return { offers: stillOpen(offers), rolls: [...(rolls ?? []), { who: me, what: rolled.test, at }].slice(-12) };
}
export const rolledAlready = (t, rolls, actorName) => !!t?.read && Number.isFinite(t.seen)
  && (rolls ?? []).some((r) => r.who === firstName(actorName) && sameTest(t.name, r.what) && t.seen >= r.at && t.seen - r.at <= RULE_ROLL_MS);

// ---------- a called test stays open (#116, brief project-files/briefs/practice-slips-dec18.md, A) ----------
// The tests open in one PC's window after a DM reply. `old` is what was open, `fresh` the reply's own tests; each
// offer's `seen` is when its reply came (ms). A reply that calls no test for `me` leaves my open tests standing: the
// DM may answer another player before I roll (2026-12-18: that reply took Lambert's Haggle button away, and his roll
// then met no line). A reply that calls one for me replaces mine. Never carried: a test I rolled, an attack (it
// belongs to its turn), one older than KEEP_MS. Other PCs' tests: the newest reply's only (a window matches its own
// PC's rolls). A carried offer keeps its `at`, so an Opposed Test keeps its key (tests.js keyOf). follows: a later part
// of the same reply, which adds its tests to the reply's own; one that calls a test for me ends my carried one.
export const KEEP_MS = 30 * 60000;
export function keepOpen(old, fresh, { me, now = Date.now(), keepMs = KEEP_MS, follows = false } = {}) {
  const list = fresh ?? [];
  if (follows) return [...(me && list.some((t) => offerFor(t, me)) ? (old ?? []).filter((t) => !t.carried) : old ?? []), ...list];
  if (!me || list.some((t) => offerFor(t, me))) return list;
  const mine = (old ?? []).filter((t) => !t.on && offerFor(t, me) && Number.isFinite(t.seen) && now - t.seen <= keepMs);
  for (const t of mine) t.carried = true;
  return [...mine, ...list];
}

// The dice the DM hands a player ("> Roll for <PC>: 1d3, who it hits"), the same way: mine stands until it is rolled, a reply
// gives me another, or KEEP_MS is over. One was gone a second after it came, with the DM's next lines (#235).
export function keepRolls(old, fresh, { me, now = Date.now(), keepMs = KEEP_MS, follows = false } = {}) {
  const list = fresh ?? [], mine = (w) => !!me && nameMatches(w.who, me);
  if (follows) return [...(old ?? []), ...list];
  return list.some(mine) ? list : [...(old ?? []).filter((w) => mine(w) && now - w.seen <= keepMs), ...list];
}

// The open tests less the carried ones whose reply is more than keepMs old at `now`: a carried test ends after 30
// minutes even when no new reply comes to end it (panel.js checks at each poll).
export function dropStale(list, now = Date.now(), keepMs = KEEP_MS) {
  return (list ?? []).filter((t) => !(t.carried && Number.isFinite(t.seen) && now - t.seen > keepMs));
}

// ---------- the roll desk's fields (issue #54, brief project-files/briefs/haiku-rolls-nudges-alerts.md, Build 1) ----------
// A roll goes to the bridge with what the dice gave as fields, so code (never a model) picks the DM's lines for it.

// The offer a roll answers, read before markRolled clears it: the roller's own open share of an offer of that test.
export function offerOf(offers, text) {
  const r = rollOf(text);
  if (!r) return null;
  return (offers ?? []).find((t) => !t.on && norm(r.what).includes(norm(t.name)) && offerFor(t, r.who)) ?? null;
}

// The PCs (first names) a named offer still waits for besides the roller; an offer for everyone names none (the
// bridge knows who is logged in).
export function leftOf(offer, actorName) {
  if (!offer || offer.everyone) return [];
  const me = firstName(actorName);
  return (offer.names ?? []).map(firstName).filter((n) => n && n !== me && !(offer.done ?? []).includes(n));
}

const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// A double on a test that is not an attack: Core p. 152, the optional rule "Criticals & Fumbles" on every Test, ON at
// this table (Dustin, 2026-11-28; world setting wfrp4e.criticalsFumblesOnAllTests). The system marks such a double only
// in its description (Astounding Success / Astounding Failure), never as result.critical or result.fumble, so it is read
// from the dice the way the system's isCriticalFumble reads them. An attack (a result with a hit location) keeps the
// system's own flags. Returns "critical", "fumble" or "".
export function doubleOf(result) {
  const r = result ?? {};
  if (r.hitloc) return "";
  const n = Number(r.roll), t = Number(r.target);
  if (!Number.isFinite(n) || !Number.isFinite(t) || (r.roll ?? "") === "" || (r.target ?? "") === "") return "";
  if ((n > t && n % 11 === 0) || n === 100 || n === 99) return "fumble";
  if (n <= t && n % 11 === 0) return "critical";
  return "";
}

// Does this sentence ask the players for the test it names, for a button read from the DM's words (no "> Test:" line)? A rule told
// about others does not ("the wolves flee on a failed Challenging Willpower test", "the troll must pass a Hard Cool test": in a
// rehearsal the first had every player roll). It does when it tells them to roll, speaks to them, or names one of their
// characters; a sentence with nobody in it ("a Hard Climb test") counts too.
const CALLS = /(?:^|[,:;.]\s*|\b(?:please|then|and|now)\s+)(?:roll|click|make|give me)\b/i;
const RESULT = /\b(?:on|after|with|from|by|if|once|when)\s+(?:an?|the|any|each|its|his|her|their)\s+(?:failed|passed|successful|missed|won|lost)\b/i;
const OWES = /\b(?:must|needs?|has to|have to)\b/i;
const THIRD = /\b(?:must|has to|have to|needs? to|rolls|makes|pass|passes|passed|fail|fails|failed|succeeds?|succeeded)\b/i;
const ANYONE = /\b(?:you|your|whoever|anyone|anybody|someone|somebody)\b/i;
export function asksTest(sentence, pcNames) {
  const s = String(sentence ?? "").replace(/[*_]/g, "").trim();
  if (CALLS.test(s)) return true;
  const theirs = ANYONE.test(s) || GROUP_WORDS.test(s) || (pcNames ?? []).some((n) => !!guessWho(s, [n]));
  if (RESULT.test(s)) return theirs && OWES.test(s);
  return theirs || !THIRD.test(s);
}

// The DM's reading of a roll it did not call, or that came set at another difficulty (dm-kit/CLAUDE.md, "A roll you did
// not call", 2026-12-02): "> Read at Average (+20): 47 against 62, +2 SL, Success." on a line of its own. A reply with
// one asks for no new roll, so panel.js guessTests makes no button from the skill and difficulty it names nearby.
export const READ_AT = /^[ \t]*>[ \t]*\**[ \t]*Read[ \t]+at\b/im;

// The fields of one rolled test: {src: "test", actor, skill, sl, success, critical, fumble, reroll, roll, target,
// offer: {asked, line?, names?, everyone?, left?}}. result is the system's test.result; skill the skill or characteristic
// rolled; allTests: the world counts doubles on every test (doubleOf).
export function rollFields({ actor, skill, result, reroll, offer, allTests = false }) {
  const r = result ?? {};
  const outcome = String(r.outcome ?? "").toLowerCase();
  const d = allTests ? doubleOf(r) : "";
  return {
    src: "test", actor: String(actor ?? ""), skill: String(skill ?? ""),
    sl: num(String(r.SL ?? "").replace(/^\+/, "")),
    success: outcome === "success" ? true : outcome === "failure" ? false : null,
    critical: !!r.critical || d === "critical", fumble: !!r.fumble || d === "fumble", reroll: !!reroll, roll: num(r.roll), target: num(r.target),
    offer: offer ? { asked: true, line: String(offer.line ?? ""), names: [...(offer.names ?? [])], everyone: !!offer.everyone,
      left: leftOf(offer, actor) } : { asked: false },
  };
}
