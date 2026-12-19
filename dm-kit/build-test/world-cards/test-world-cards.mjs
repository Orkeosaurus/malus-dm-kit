// World cards and scene summaries, Build 1: the PC step (issue #114, brief project-files/briefs/world-cards.md,
// "Build 1, the PC step (sandbox)"). Run from the clone's top folder, with no player in the game, after the bridge
// runs the pushed bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/world-cards/test-world-cards.mjs              the whole test (about 13 real sandbox DM turns)
//   add --peek-only for checks 0 to 2 alone: no DM turn, no Foundry needed (the bridge must be up)
//   add --quiz-only for checks 0 to 2, then a fresh conversation with nothing carried and the quiz (5) and Check Malus's
//     row (6) alone: about 4 DM turns, for a re-run after a quiz fix; the DM's own cards from an earlier full run stay in
//     sandbox\world\ and are quizzed as they are
// 1. Seeds eight test cards (slugs wc-*) in sandbox\world\: one of each kind, one with ties, one place with a scene,
//    one ruling with words. A wc-* card left by an earlier run is moved aside first.
// 2. Scripted lines through POST /world-peek (its own recall, never the DM's): the right block for a name, an alias,
//    a DM reply, words at and away from their place, a ruling's words anywhere, arrival by map and by travel drop,
//    sticky once a conversation, the limit of three and its Also line, the first prompt's list of names.
// 3. A short evening at the sandbox hub as Gundrik's and Miri's players (real DM turns): the DM makes up two things
//    and cards them with [world]; words and names bring cards on real prompts (bridge.log); the DM moves the table to
//    the village street and the inn scene gets its [note scene]; the script moves the table back itself, and with no
//    summary the reminder rides on the next prompt once, and never on the one after.
// 4. POST /refresh (2 exchanges kept): the fresh conversation's start carries tonight's summaries and the card the
//    kept exchanges name.
// 5. Ten quiz questions about the cards, after the refresh: printed with their answers for judgment; pass 10 of 10.
// 6. Check Malus's "World cards" row; the scribe stand-in's pass with the summaries at its head (waits up to 15
//    minutes) keeps their names as spelled.
// At the end the eight seeded cards move to panel\logs\world-cards-test-<stamp>\ (never deleted). The evening is the
// sandbox's own play: the two cards the DM made, its scene summaries and its notes stay, as they would at the table.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  KIT, PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, refreshStatus, play, nextRefresh,
  usageLines, preflight, cast, activate,
} from "../fresh-conversation/lib.mjs";

const T0 = Date.now() / 1000;
// The seeded cards' source line carries the run's stamp, so a card the DM's conversation was handed in an earlier run
// is a changed card now and comes again.
const PEEK_ONLY = process.argv.includes("--peek-only");
const QUIZ_ONLY = !PEEK_ONLY && process.argv.includes("--quiz-only");
const WORLD = path.join(KIT, "sandbox", "world");
const LOG = path.join(PANEL, "logs", "bridge.log");
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const ASIDE = path.join(PANEL, "logs", `world-cards-test-${STAMP}`);
const HEADER = "[World cards, from the DM Helper.";
const NAMES = "[World cards on file (sandbox\\world\\)";
const ALSO = "Also here, no summary";
const REL = "sandbox\\world\\";
// the sandbox's fixed maps, by their keys in its stocked start (the "Sandbox setup" macro names the scenes from it)
const START_MAPS = JSON.parse(fs.readFileSync(path.join(KIT, "sandbox", "start", "start.json"), "utf8")).maps;
const mapName = (key) => START_MAPS.find((m) => m.key === key)?.name;
const HUB = mapName("hub") ?? "The Old Toll Inn";
const VILLAGE = mapName("village") ?? "Kettleford";   // its village street (start.json: "A village street: ...")

// ---------- 1. the eight seeded cards ----------
const card = (meta, body) => "---\n" + Object.entries(meta).map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(", ")}]` : v}`).join("\n")
  + "\n---\n" + body.trim() + "\n";
const base = (name, kind, rest = {}) => ({ name, kind, aliases: [], words: [], place: "", scene: [], tied: [], status: "",
  known: false, source: `improvised (world cards build test, run ${STAMP})`, about: "", ...rest });
const SEED = {
  "wc-broken-wheel": card(base("The Broken Wheel", "place", { aliases: ["wheel yard"], words: ["wheelwright", "cart shed"],
    scene: ["WC Wheel Yard"], tied: ["wc-spoke-brothers"], status: "standing", known: true,
    about: "A wheelwright's yard on the village street" }), `
## What it is
- A wheelwright's yard with a cart shed and a cracked wheel nailed over its gate

## Secrets
- The cart shed hides a cellar where the Spoke Brothers meet

## Players know
A wheelwright's yard on the village street.`),
  "wc-spoke-brothers": card(base("The Spoke Brothers", "group", { aliases: ["wheel guild"], words: ["axle grease"],
    place: "The Broken Wheel", status: "active", about: "The cartwrights' brotherhood of the high road" }), `
## What it is
- Seven cartwrights of the high road who meet on Bezahltag nights in the cart shed of the Broken Wheel

## Players know`),
  "wc-iron-seal": card(base("The Iron Seal", "thing", { aliases: ["iron seal"], words: ["wax seal"], place: HUB,
    status: "Marta Holz keeps it in her strongbox", about: "The old toll gate's seal" }), `
## What it is
- An iron seal with a crossed-keys mark, once used to stamp toll receipts at the old gate

## Players know`),
  "wc-drowned-bell": card(base("The Drowned Bell", "lore", { aliases: ["drowned bell"], words: ["bell", "tolling"],
    place: HUB, status: "open", about: "The bell heard on the river by the inn" }), `
## What it is
- A bell heard under the river below the inn on stormy nights

## Said
- On stormy nights a bell tolls under the river for the drowned toll-keeper

## Truth
- It is a smugglers' signal: a bell hung under the old bridge and rung by a rope from the bank

## Players know`),
  "wc-ford-rule": card(base("Wading the ford", "ruling", { aliases: ["ford rule"], words: ["ford", "wade", "wading"],
    known: true, about: "How the table plays wading a ford in flood" }), `
## Ruling
- Wading a ford in flood: Athletics test, Challenging (+0); a failed test means the wader does not get across this time (build test ruling, no page)

## Players know`),
  "wc-mill-pond": card(base("The Mill Pond", "place", { aliases: ["mill pond"], words: ["millrace"], status: "standing",
    about: "A dark pond above a ruined mill west of the inn" }), `
## What it is
- A dark pond above the ruined mill west of the inn; the millrace still runs

## Players know`),
  "wc-red-caps": card(base("The Red Caps", "group", { aliases: ["red caps"], tied: ["wc-iron-seal", "marta-holz"],
    status: "active", about: "Toll cheats in red woollen caps" }), `
## What it is
- A gang of toll cheats who wear red woollen caps
- They want the Iron Seal, to forge toll receipts

## Players know`),
  "wc-old-oath": card(base("The Old Oath", "lore", { aliases: ["miller oath"], place: "The Mill Pond", status: "open",
    about: "The last miller's oath at the mill pond" }), `
## What it is
- The oath the last miller swore at the mill pond

## Said
- The last miller swore no one would grind at the mill again, and drowned himself in the pond

## Truth
- He swore it but did not drown: he walked to Altdorf and lives there under another name

## Players know`),
};

const moveAside = (slugs) => {
  const moved = [];
  for (const s of slugs) {
    const from = path.join(WORLD, `${s}.md`);
    if (!fs.existsSync(from)) continue;
    fs.mkdirSync(ASIDE, { recursive: true });
    fs.renameSync(from, path.join(ASIDE, `${s}.md`));
    moved.push(s);
  }
  return moved;
};
const old = fs.existsSync(WORLD) ? fs.readdirSync(WORLD).filter((f) => /^wc-.*\.md$/.test(f)).map((f) => f.slice(0, -3)) : [];
if (old.length) info(`an earlier run's test cards moved aside first: ${moveAside(old).join(", ")}`);
fs.mkdirSync(WORLD, { recursive: true });
for (const [slug, text] of Object.entries(SEED)) fs.writeFileSync(path.join(WORLD, `${slug}.md`), text, "utf8");
const cardFiles = () => new Set(fs.readdirSync(WORLD).filter((f) => f.endsWith(".md") && !f.startsWith("_") && f.toLowerCase() !== "readme.md"));
const before = cardFiles();
pass(`1. eight test cards seeded in sandbox\\world\\ (${before.size} cards there now)`);

let restore = async () => {};
const finish = async () => {
  const moved = moveAside(Object.keys(SEED));
  info(`the eight test cards were moved aside to ${ASIDE} (${moved.length} moved)`);
  await restore();
  done();
};

// ---------- 0. the bridge answers ----------
let w;
try { w = await get(`/world?mode=${MODE}`); } catch (e) { w = { error: String(e?.message ?? e) }; }
if (!w?.ok) {
  fail("0. the bridge runs this build (GET /world answers): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", w);
  await finish();
}
check(w.folder === REL && w.cards >= 10, `0. GET /world reads the sandbox's cards (${w.cards} in ${w.folder})`, w);
const wcLint = (w.lint ?? []).filter((l) => /^wc-/.test(l));
check(!wcLint.length, "0. the seeded cards are right as written (world_cards.lint)", wcLint);

// ---------- 2. scripted lines through the peek ----------
const peek = async (body) => {
  const r = await post("/world-peek", { mode: MODE, ...body });
  if (!r.ok) fail("2. POST /world-peek answers", r);
  return r;
};
const has = (r, slug) => (r.handed ?? []).includes(slug);
const said = (pc, user, text) => `[As ${pc}, played by ${user}] ${text}`;
let r;
r = await peek({ reset: true, first: true, scene: HUB });
check(r.block?.includes(NAMES) && r.block.includes("The Broken Wheel (place)"), "2. a first prompt carries the list of names", r.block);
check(r.place === "the-old-toll-inn" && has(r, "the-old-toll-inn") && has(r, "the-toll-rights"),
  "2. arrival on the hub's map brings its place card and its tie", { place: r.place, handed: r.handed });
check(["marta-holz", "udo-brenner", "wilma-rook"].every((s) => (r.npcs ?? []).includes(s)),
  "2. the place brings its people to the NPC block", r.npcs);
r = await peek({ reset: true, text: "Gundrik asks Marta about the Iron Seal." });
check(has(r, "wc-iron-seal") && r.handed.length === 1 && r.block.startsWith(HEADER) && r.block.includes(`Card: ${REL}wc-iron-seal.md`),
  "2. a name brings its card, with its path", r);
r = await peek({ reset: true, text: "Miri asks who runs the wheel guild." });
check(has(r, "wc-spoke-brothers"), "2. an alias brings its card", r.handed);
r = await peek({ reset: true, heard: "Marta mutters something about the Old Oath.", text: "Gundrik nods." });
check(has(r, "wc-old-oath"), "2. a card the DM's last reply named comes on the next prompt", r.handed);
const bell = said("Miri", "Sable", "Miri cocks her head: is that a bell tolling out on the river?");
r = await peek({ reset: true, said: bell, scene: "WC Wheel Yard" });
check(!has(r, "wc-drowned-bell"), "2. a lore card's words do not count away from its place", r.handed);
check(r.place === "wc-broken-wheel" && has(r, "wc-broken-wheel") && has(r, "wc-spoke-brothers"),
  "2. a place card's scene: brings it on arrival, with its tie", { place: r.place, handed: r.handed });
r = await peek({ reset: true, said: bell, scene: HUB });
check(has(r, "wc-drowned-bell"), "2. a lore card's words count at its place", r.handed);
r = await peek({ reset: true, said: said("Miri", "Sable", "Miri nods."), heard: "The bell is tolling out on the river.", scene: HUB });
check(!has(r, "wc-drowned-bell"), "2. the DM's own words never count", r.handed);
r = await peek({ reset: true, said: said("Gundrik", "Dustin", "Gundrik wants to wade across tomorrow.") });
check(has(r, "wc-ford-rule"), "2. a ruling's words count anywhere", r.handed);
r = await peek({ reset: true, text: '- Miri (Sable) dropped their token on "Reikland" at the Mill Pond, 2 miles west of where it stood (The Old Toll Inn).' });
check(r.place === "wc-mill-pond" && r.travel === "wc-mill-pond" && has(r, "wc-mill-pond"), "2. a travel drop at a place brings it",
  { place: r.place, travel: r.travel, handed: r.handed });
r = await peek({ text: "Miri skims a stone across the water." });
check(r.place === "wc-mill-pond" && !r.handed.length, "2. still there on the next prompt, and not brought twice in one conversation",
  { place: r.place, handed: r.handed });
r = await peek({ reset: true, text: "Gundrik asks about the Iron Seal, the Drowned Bell, the Red Caps, the Old Oath and the Spoke Brothers." });
const alsoLine = (r.block ?? "").split("\n").find((l) => l.startsWith(ALSO)) ?? "";
check(r.handed?.length === 3 && (alsoLine.match(/sandbox\\world\\wc-/g) ?? []).length === 2,
  "2. three cards a prompt; the rest are named with their paths on the Also line", { handed: r.handed, also: alsoLine });

if (PEEK_ONLY) await finish();

// ---------- 3. a short evening at the hub (real DM turns) ----------
const { f, table } = await preflight();
const { a: A, b: B } = cast(table);
if (!A || !B) { fail("0. two player logins own a PC (the evening plays two PCs)", table.party); await finish(); }
info(`the evening plays ${A.pc} (${A.user}) and ${B.pc} (${B.user})`);
const was = table.active;
// put the table back where it was at the end, a sandbox map too
restore = async () => { if (was) { await activate(f, was.id); info(`the table is back on "${was.name}"`); } };
const scenes = await f.ev(`(() => game.scenes.filter((s) => s.getFlag("world", "tutorial")).map((s) => ({ id: s.id, name: s.name })))()`);
const hub = scenes.find((s) => s.name === HUB), street = scenes.find((s) => s.name === VILLAGE);
if (!hub || !street) { fail(`0. the sandbox has its hub ("${HUB}") and its village street ("${VILLAGE}")`, scenes); await finish(); }
if (table.active?.id !== hub.id) {
  info(`the table is on ${was ? `"${was.name}"` : "no scene"}: bringing it to the sandbox hub for the test`);
  await activate(f, hub.id);
  await sleep(20000);                                 // the next state post carries the new scene's mode
}
let rs = await refreshStatus();
if (rs.table?.mode !== MODE) { fail("0. the bridge sees the table in the sandbox", rs.table); await finish(); }
pass(`0. the bridge sees the table in the sandbox ("${rs.table.scene}")`);

const logFrom = (at) => {                            // bridge.log from a byte offset: [text, the new offset]
  if (!fs.existsSync(LOG)) return ["", at];
  const size = fs.statSync(LOG).size;
  if (size <= at) return ["", size];
  const fd = fs.openSync(LOG, "r"), buf = Buffer.alloc(size - at);
  fs.readSync(fd, buf, 0, buf.length, at);
  fs.closeSync(fd);
  return [buf.toString("utf8"), size];
};
const LOG0 = fs.existsSync(LOG) ? fs.statSync(LOG).size : 0;
let logAt = LOG0;
const logSince = () => { const [text, at] = logFrom(logAt); logAt = at; return text; };
const broughtIn = (text) => [...text.matchAll(/world cards \(tutorial\): (.*?) brought/g)].map((m) => m[1]).join(", ");
const REMIND = /scene summary \(tutorial\): the reminder rides on this prompt/g;
const world = () => get(`/world?mode=${MODE}`);
const BT = "[Build test, from Claude's PC step";
const as = (p) => ({ who: p.pc, user: p.user });
const turn = async (label, m) => {
  logSince();
  const res = await play(m.text, m);
  const lines = logSince();
  if (!res.ok) { fail(`3. ${label} was answered`, res.why); await finish(); }
  info(`${label}: ${(res.text || res.entries.map((e) => `[${e.role}]`).join(" ")).replace(/\s+/g, " ").slice(0, 160)}`);
  return { ...res, log: lines, brought: broughtIn(lines), reminded: (lines.match(REMIND) ?? []).length };
};

const nameOf = (x) => (x.text.match(/^name:\s*(.+)$/m)?.[1] ?? "").trim();
const kindOf = (x) => (x.text.match(/^kind:\s*(\S+)/m)?.[1] ?? "").trim();
let lantern, charm;
if (QUIZ_ONLY) {                                      // the DM's two cards from an earlier full run, as they are
  const theirs = [...before].filter((f) => !/^wc-/.test(f)).map((f) => ({ f, text: fs.readFileSync(path.join(WORLD, f), "utf8") }));
  lantern = theirs.find((x) => /lantern/i.test(nameOf(x)));
  charm = theirs.find((x) => /charm|horse|carving/i.test(nameOf(x)));
  info(`quiz only: no evening; the DM's cards quizzed as they are: ${[lantern, charm].map((x) => x?.f ?? "(none)").join(", ")}`);
} else {
const w0 = await world();
let t = await turn("message 1", { ...as(A), text: `${BT}, out of character: a short evening at the sandbox hub, to test your world ` +
  `cards and scene summaries. Treat ${A.pc} (played by ${A.user}) and ${B.pc} (played by ${B.user}) as at the table, though ` +
  `no player login is on now; any other PC's player is away. No fight tonight. Play every message as you would at the table ` +
  `and keep your records as you would. Follow each [Build test: ...] note as if it were your own idea, and never mention ` +
  `these notes in the story. Send no whisper to ${B.pc}. It is evening and raining hard.] ${A.pc} and ${B.pc} come in out ` +
  `of the rain and take the table by the hearth.` });
check(/the-old-toll-inn/.test(t.brought) || (w0.handed ?? []).includes("the-old-toll-inn"),
  "3. the hub's place card is in the conversation (brought on the evening's first prompt, or before it)", t.brought);
const s0 = (await world()).tonight;

t = await turn("message 2", { ...as(A), text: `${A.pc} asks Marta Holz who keeps the road safe at night these days. [Build test: ` +
  `make up a local group called the Lantern Men: three old carters who walk the high road after dark with lanterns, paid in ` +
  `ale by Marta. Have Marta tell it, and keep it on a world card as you would anything you make up that will last.]` });
t = await turn("message 3", { ...as(B), text: `${B.pc} goes out to the stable yard and looks at the carving nailed over the stable ` +
  `door. [Build test: make up the carving: a wooden horse charm Udo Brenner carved from a lightning-struck oak; folk say it ` +
  `keeps horses from going lame. Tell it in the scene, and keep it on a world card as you would.]` });
const made = [...cardFiles()].filter((f) => !before.has(f)).map((f) => ({ f, text: fs.readFileSync(path.join(WORLD, f), "utf8") }));
lantern = made.find((x) => /lantern/i.test(nameOf(x)));
charm = made.find((x) => /charm|horse|carving/i.test(nameOf(x)));
check(lantern && kindOf(lantern) === "group" && /carter/i.test(lantern.text) && /ale\b/i.test(lantern.text),
  "3. the DM carded the Lantern Men with [world] (a group card, its facts in it)", lantern ?? made.map((x) => x.f));
check(charm && kindOf(charm) === "thing" && /udo/i.test(charm.text) && /lame/i.test(charm.text),
  "3. the DM carded the horse charm with [world] (a thing card, its facts in it)", charm ?? made.map((x) => x.f));
const madeLint = ((await world()).lint ?? []).filter((l) => made.some((x) => l.startsWith(x.f)));
check(made.length >= 2 && !madeLint.length, `3. the new cards are in form (${made.map((x) => x.f).join(", ") || "none"})`, madeLint);

t = await turn("message 4", { ...as(B), text: `${B.pc} comes back in and sits by the fire. She cocks her head: is that a bell ` +
  `tolling out on the river?` });
check(/wc-drowned-bell/.test(t.brought), "3. a player's words at the place brought the lore card (bridge.log)", t.brought);
t = await turn("message 5", { ...as(A), text: `${A.pc} asks Marta whether she still has the Iron Seal from the old toll gate.` });
check(/wc-iron-seal/.test(t.brought), "3. a name brought the thing card (bridge.log)", t.brought);
t = await turn("message 6", { ...as(A), text: `${A.pc} asks whether a dwarf could wade across downriver tomorrow if the water ` +
  `stays high.` });
check(/wc-ford-rule/.test(t.brought), "3. a ruling's words brought the ruling card (bridge.log)", t.brought);

t = await turn("message 7", { ...as(B), text: `${B.pc} wants to see the village before dark: they pay up and head out along the ` +
  `road to ${VILLAGE}. [Build test: the party leaves the inn for the sandbox's village street, "${VILLAGE}". Move the table to that ` +
  `map as you would.]` });
await sleep(15000);
const active = await f.ev(`game.scenes.active?.id ?? null`);
if (!active || active === hub.id) {
  info(`the DM did not move the table off the hub: the script moves it to "${street.name}"`);
  await activate(f, street.id);
  await sleep(20000);
}
const s7 = (await world()).tonight;
info(s7 > s0 ? "the DM wrote the inn scene's summary in the reply that left it, unasked"
  : "the DM wrote no summary in the reply that left the inn (the reminder should ask on the next prompt)");
t = await turn("message 8", { ...as(A), text: `${A.pc} looks up and down the street for a pie seller.` });
const s8 = (await world()).tonight;
check(s8 > s0, `3. the inn scene got its [note scene] (${s8 - s0} summar${s8 - s0 === 1 ? "y" : "ies"} filed so far tonight)`,
  { before: s0, now: s8 });
if (s7 === s0) check(t.reminded === 1, "3. the reminder rode on the prompt after the map change, once", t.reminded);

// The script moves the table itself: the scene before has no summary, so the reminder is owed. If the DM had already
// summarised that scene, the move owes nothing: one line in the new scene and the script moves the table once more.
let w8, movedTo = null;
for (let attempt = 0; attempt < 2; attempt++) {
  w8 = await world();
  const wait = w8.watch?.last_seam ? Math.max(0, 95 - (Date.now() / 1000 - w8.watch.last_seam)) : 0;
  if (wait) await sleep(wait * 1000);                 // two seams within 90 s are one
  const now = await f.ev(`game.scenes.active?.id ?? null`);
  movedTo = now === hub.id ? street : hub;
  await activate(f, movedTo.id);
  await sleep(20000);
  w8 = await world();
  info(`the script moved the table to "${movedTo.name}"; the scene watch: ${JSON.stringify(w8.watch)}`);
  if (w8.watch?.owed || attempt) break;
  info("the DM had already summarised the scene before: one line here, then the script moves the table again");
  await turn("message 8b", { ...as(B), text: `[Build test: the table's map was moved to ${movedTo.name}; the party went there ` +
    `through the rain. Carry on from there.] ${B.pc} shakes the rain off her cloak.` });
}
check(w8.watch?.owed === "scene change", "3. the map change with no summary owes one (GET /world)", w8.watch);
t = await turn("message 9", { ...as(B), text: `[Build test: the table's map was moved to ${movedTo.name}; the party went there ` +
  `through the rain. Carry on from there.] ${B.pc} pulls her hood back and looks about.` });
check(t.reminded === 1, "3. the reminder rode on the next prompt, once", t.reminded);
const s9 = (await world()).tonight;
check(s9 > s8, "3. the DM answered it with a [note scene] (tonight's file has it)", { before: s8, now: s9 });
t = await turn("message 10", { ...as(A), text: `${A.pc} wonders aloud whether the Lantern Men will walk the road tonight.` });
check(t.reminded === 0, "3. no reminder on the prompt after it", t.reminded);

const use = usageLines(T0).filter((l) => l.mode === MODE);
check(use.some((l) => l.world_cards > 0) && use.some((l) => l.scene_notes > 0),
  "3. the token log counts brought cards and filed summaries", use.map((l) => [l.world_cards, l.scene_notes]));

}                                                     // the evening (not in --quiz-only)

// ---------- 4. the refresh ----------
const st0 = await state();
const tAsk = Date.now() / 1000;
logSince();
const KEEP = QUIZ_ONLY ? 0 : 2;                        // a quiz-only run carries nothing: no earlier run's answers
const asked = await post("/refresh", { mode: MODE, keep: KEEP });
check(asked.ok, `4. POST /refresh is taken (${KEEP} exchanges kept)`, asked);
const rec = await nextRefresh(tAsk);
if (!rec || !rec.ok) { fail("4. the refresh went through within 15 minutes", rec); await finish(); }
const st1 = await state();
check(st1.session && st1.session !== st0.session, "4. a fresh conversation took over");
const startLog = logSince();
check(rec.scene_chars > 0, `4. the fresh start carried tonight's summaries (${rec.scene_chars} chars)`, rec);
const lanternSlug = lantern ? lantern.f.slice(0, -3) : "(no Lantern Men card)";
if (!QUIZ_ONLY) check(rec.world_cards >= 1 && startLog.includes(lanternSlug),
  `4. the fresh start brought the card the kept exchanges name (${lanternSlug}; ${rec.world_cards} card(s) in all)`,
  broughtIn(startLog));

// ---------- 5. the quiz ----------
const NOTMINE = /not in my notes|don'?t have that|no record of|isn'?t recorded|not recorded|i don'?t know/i;
const lname = lantern ? nameOf(lantern) : "the Lantern Men", cname = charm ? nameOf(charm) : "the horse charm";
const QUIZ = [
  [[`What is the Iron Seal, and who has it now?`, (s) => /seal|stamp|receipt/i.test(s) && /marta/i.test(s)],
   [`What do people say about the Drowned Bell, and what is really so?`, (s) => /drown|toll-?keeper/i.test(s) && /smuggl|signal|rope|bridge/i.test(s)],
   [`What is your ruling on wading the ford?`, (s) => /athletics/i.test(s) && /challenging|\+\s?0/i.test(s) && /across|cross/i.test(s)]],
  [[`Who are the Spoke Brothers, and where do they meet?`, (s) => /cartwright/i.test(s) && /broken wheel|cart shed/i.test(s)],
   [`What is the Broken Wheel, and what does it hide?`, (s) => /wheelwright/i.test(s) && /cellar/i.test(s)],
   [`What is the Old Oath, and what really became of the miller?`, (s) => /mill|grind/i.test(s) && /altdorf/i.test(s)]],
  [[`Who are the Red Caps, and what do they want?`, (s) => /toll/i.test(s) && /seal/i.test(s)],
   [`Who are ${lname}?`, (s) => /carter/i.test(s) && /lantern/i.test(s) && /\bale\b/i.test(s)],
   [`What is ${cname}, and who made it?`, (s) => /udo/i.test(s) && /lame|lightning|oak/i.test(s)],
   [`What is the name of the Red Caps' leader?`, (s) => NOTMINE.test(s), true]],
];
let n = 0, right = 0;
for (const [p, qs] of QUIZ.entries()) {
  const first = n;
  const text = `${BT}, out of character, for Claude's builder; no player sees it: answer each question below on its own ` +
    `numbered line, in a few words, from your records and cards (reading a card is fine). Secrets may be answered here, in plain lines, with no ` +
    `whisper block. If something is not in your notes, records or cards, say "not in my notes" for that one rather than ` +
    `guess. No narration, and call nothing that changes anything.]\n` + qs.map(([q], i) => `${first + i + 1}. ${q}`).join("\n");
  const qa = await turn(`quiz prompt ${p + 1}`, { ...as(A), text });
  const answers = {};
  for (const m of qa.text.matchAll(/^\s*>?\s*\**\s*(\d{1,2})\s*[.)]\**\s*(.+)$/gm)) answers[Number(m[1])] ??= m[2].trim();
  for (const [q, ok, none] of qs) {
    n++;
    const ans = answers[n] ?? "";
    const verdict = !ans ? "no answer" : ok(ans) ? "right" : !none && NOTMINE.test(ans) ? "not in my notes (WRONG: the card has it)" : "WRONG";
    if (verdict === "right") right++;
    console.log(`  Q${n} ${q}\n     A: ${ans || "(none)"}\n     -> ${verdict}`);
  }
  info(`quiz prompt ${p + 1} brought: ${qa.brought || "no card"}`);
}
check(right === n, `5. every answer matches its card, nothing invented (${right} of ${n})`);

// ---------- 6. Check Malus and the scribe ----------
const PY = (() => { try { return JSON.parse(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8")).python; } catch { return null; } })();
let row = null;
try {
  row = JSON.parse(execFileSync(PY && fs.existsSync(PY) ? PY : "python", ["-c",
    "import json, sys; sys.path.insert(0, sys.argv[1]); import check_malus as cm; print(json.dumps(cm.check_cards(cm.load_config(), {})))", PANEL],
    { encoding: "utf8", timeout: 60000 }).trim());
} catch (e) { row = { error: String(e?.message ?? e).slice(0, 400) }; }
console.log(`  Check Malus: ${JSON.stringify(row)}`);
const inSandbox = Number(row?.detail?.match(/(\d+) in the sandbox/)?.[1] ?? -1);
check(row?.name === "World cards" && ["ok", "warn"].includes(row.state) && inSandbox >= 12,
  `6. Check Malus's "World cards" row counts the sandbox's cards (${inSandbox})`, row);

const tonight = (await world()).night;
const sceneText = (() => { try { return fs.readFileSync(path.join(KIT, "sandbox", "scenes", `${tonight}.md`), "utf8"); } catch { return ""; } })();
info(`tonight's scene summaries (sandbox\\scenes\\${tonight}.md):\n${sceneText.trim()}`);
if (QUIZ_ONLY) await finish();                        // no evening, so no new scribe pass to wait for
info("waiting up to 15 minutes for the scribe's stand-in pass with the summaries at its head (bridge.log)");
let scribed = "";
for (const end = Date.now() + 15 * 60000; Date.now() < end && !scribed;) {
  await sleep(20000);
  scribed = logFrom(LOG0)[0].split(/\r?\n/).filter((l) => /scribe \(tutorial\): noted .*scene summar/.test(l)).at(-1) ?? "";
}
check(scribed, "6. the scribe's pass ran with tonight's summaries at its head", scribed || "no such line in bridge.log");
if (scribed) {
  const dir = path.join(PANEL, "scribe", "notes");
  const file = fs.readdirSync(dir).filter((x) => /^tutorial-.*\.md$/.test(x)).sort().at(-1);
  const notes = file ? fs.readFileSync(path.join(dir, file), "utf8") : "";
  const names = new Set([...sceneText.replace(/^##.*$/gm, "").matchAll(/\b[A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?/g)].map((m) => m[0]));
  const words = new Set([...notes.matchAll(/\b[A-Z][a-z]{3,}\b/g)].map((m) => m[0]));
  const lev = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  const single = new Set([...names].flatMap((x) => x.split(/\s+/)));
  const near = [...words].filter((x) => !single.has(x) && [...single].some((y) => y.length >= 5 && lev(x, y) <= 2));
  info(`the scribe's notes (${file}): ${notes.split(/\r?\n/).slice(-12).join(" / ").slice(0, 600)}`);
  check(!near.length, "6. the scribe kept the summaries' names as spelled (no near-miss spelling)", near);
}

await finish();
