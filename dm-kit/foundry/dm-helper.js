// DM Helper (2026-11-17). Rules-and-dice chores for the AI DM, so it doesn't spend thinking on them.
//
// CAMPAIGN-NEUTRAL (Dustin's rule): this file knows only the rules and tables of the books
// (WFRP4e Core, Up in Arms). Nothing about any one campaign belongs in here. What differs per
// campaign (regions, how hunted the party is, who is for hire where) is stored in Foundry by
// the "config" action and can be wiped with one call when a new campaign starts.
//
// Run through foundry-mcp:  execute-macro {macroId: "DM Helper", args: {action: ..., ...}}
// Every action also takes space: "sandbox" | "campaign" (default: the active scene's). The test sandbox
// (2026-11-19) keeps everything on its own "DM Helper (Sandbox)" journal and "... (Sandbox)" player journals.
// The "DM Helper" macro is only a loader: it runs the copy of this file at
//   Data/worlds/<world>/dm-helper/dm-helper.js
// Edit THIS file (Malus DM\foundry\dm-helper.js, the repo's dm-kit/foundry/dm-helper.js), then run
// tools\deploy.ps1 in the repo clone to load it there. Never edit the copy. No Foundry reload needed.
//
// actions
//   place   {name, size, extra?, more?, reroll?, kind?}   who is for hire there (rolled once, then remembered)
//   hire    {place, who}                                  build that hireling's actor (Actors > Hirelings)
//   places  {}                                            everything rolled so far
//   forget  {name} | {all: true}                          drop a place (or all) from memory; actors stay
//   travel  {region?, days?, hours?, pressure?}           Core travel check per day (p.262-263)
//   travel  {stages, days?, mounted?, slow?, to?}         Enemy in Shadows Travel: the journey plan (2026-11-18)
//   travel  {pace: walk|trot|canter, hours, rests?}       Enemy in Shadows riding pace: each animal's limit and pushed hours (mounts #111)
//   travel  {stages | stage | pace | run: miles, by: "<vehicle>" | "coach", road?: "bad", difficulty?, aboard?: "all" | names,
//            driver?: name}                              by cart, wagon or coach: its pace, its driver's Tests (#131)
//   travel  {stages | stage | miles, by: "<river boat>" | "barge", river?: "down" | "up", hours?, driver?, way?: "oars" | "sail"}
//           | {hazard: "rocks" | ..., by}                 by river: the wind, the Boat Handling Test, the miles, a hazard (#131 Build 3)
//           | {by: "<skycraft>", miles | stages | stage, hours, power: "fins" | "steam", feet, takeoff, land, gale, night, coal,
//              spill, hold, deck, repairs}                by air: the wind, coal, height, a gale (#148; malus-narrator air.js)
//           {stage, of, roll?, shift?}                    a Stage: Weather with its rule, each PC's Endeavour targets
//           {stage, encounter: positive|coincidental|harmful, roll?}   one Encounter draw
//   downtime {op: event, roll?} | {op: income, pc}        Core Between Adventures: Events table, Income Endeavour
//   spark   {kind: tavern | job | npc | contract}         an idea from the books' own GM tables
//   config  {} | {set: {...}} | {reset: true}             per-campaign settings
//   status  {scene?}                                      the whole table in ~20 lines (eyes, 2026-11-17)
//   watch   {op: add | list | remove | clear, ...}        the DM's own tripwires (see "watch" below)
//   name-door {door: <wall id or label>, name, scene?}   give a door a label for digests, status and watches
//   pass    {days?, hours?, minutes?}                     move game time; answers with clock steps, wages due and the
//                                                         carried lights that went low or out (lights that burn down, 2026-11-23)
//   mail {op: send | answer | late | lost | opened | list | clear, ...}
//                                                         letters that take days (slow mail, #183): the DM says what befalls
//                                                         one, code works out the days and delivers by pass; never shown
//   market  {op: mark | list | clear | over | town, kind?, place?, what?, by?, why?, days?, name?, size?, wealth?, makes?}
//                                                         what makes things dear in a place (#215): a failed harvest, foul
//                                                         weather, a fair, a shortage the DM calls; the shop asks it by itself.
//                                                         town: a town's money card, for the DM alone (towns.json), or a
//                                                         town no book lists, made up once and kept
//   offstage {op: add | list | advance | setback | pause | resume | found | edit | remove | clear, ...}
//                                                         hidden clocks for factions and NPCs acting offstage
//                                                         (add with fallen: "<name>": a fallen PC's own clock, three to
//                                                         five steps with traces, its last step held until the old
//                                                         player has a new character: lastWaitsFor; #82 Build 2)
//   adventure {op: list | start | part | scene | finish, slug?, n?, id?}
//                                                         loaded adventures (issue #55): which pack is waiting, started or finished,
//                                                         its part and visited scenes; start adds its clocks hidden, finish stops them
//   wages   {op: employ | list | request | paid | danger | late | raise | dismiss | left | clear, ...}
//                                                         the hireling wage ledger (Core p.309, Up in Arms p.111)
//   tick    {}                                            the day engine alone (upkeep.js calls it after a hand move)
//   world   {op: news | sheet | heard | history | about | today | test | gone | avert | delay | weaken | restore | changed | who | newparty | reset, ...}
//                                                         the world timeline (#30, and #45's ripples): what has happened in the world, by the
//                                                         one data file; malus-narrator's world.js answers it (MalusWorld.act)
//   accounts {op: add | list | due | close | reopen | edit | give | remove | clear, ...}
//                                                         open accounts: promises, debts, rewards, carried things, stashes,
//                                                         banked results, held scenes, reminders (2026-11-18); feeds the
//                                                         player-visible "Party ledger" journal
//   people  {op: list | forget | clear, name?}            named people who left a map (NPC movement Build 2, #24): where they
//                                                         went and what they were doing; status lists them under "Away"
//   who-has {skill | skills, tutorial?, actors?}          which PCs can roll it, at what, and who is here
//   roll    {who, test | target, difficulty?, mod?, why?, hidden?}   an NPC's roll that is not an attack, by Foundry's dice (the
//                                                         test engine, issue #90): in the open, or hidden to the Claude login alone
//   magi    {kind: death | ruling | plot, question, options: [2 or 3], pick, why, facts?, rule?, pages?, secret?, again?}
//                                                         the MAGI vote on a big call (issue #113): two more minds weigh it with
//                                                         you, 15 s at most, and two of three bind you; the answer is yours alone
//   notice  {who, test, cost: false, why?, difficulty?, mod?}   the unseen roll (#90 Build 2): a PC's Perception, Intuition or a
//                                                         listed talent's test, real numbers, to the hidden Claude login alone;
//                                                         who: a PC, several, or "everyone"; the list is dm-helper/unseen-rolls.json
//   shop    {op: find | stock | offer | bill | buyer | sale | haggle, ...}   buying and selling on the system's own market
//                                                         (issue #95): malus-narrator's shop.js answers it (MalusShop.act); coin
//                                                         leaves a PC's sheet only by its player's own Pay or Sell
//   healer  {kind: doktor | barber | apprentice | apothecary | hedge | temple | printed, patient, for?, name?, fee?,
//            donation?, payer?, free?}                    a healer for hire (issue #94 Build 2): the book's fee on a pay card to
//                                                         the patient's player; paid, code rolls the healer's Heal and applies it
//   due     {tutorial?, actors?}                          what is pending on each PC and hireling
//   sheet-check {tutorial?, actors?}                      Wounds/size/Move/encumbrance/XP/Fortune sanity check, reports only
//   ambitions {tutorial?, actors?}                        each PC's Ambitions, a Dwarf's open Grudges, XP total/spent, who
//                                                         is here: read-only, for the night's XP proposal (issue #97)
//   pages   {op: setup | write, ...}                      player notes journals and pages the DM writes for players
//   geo     {op: add | list | remove | clear, ...}        the player-visible "Places you know" page
//   nemesis {op: make | list | get | asset | brutal | known | luck | card | end | forget | clear, ...}
//                                                         nemesis traits for a named Orc or Goblin leader (Tribes and Tribulations, issue
//                                                         #98): rolled hidden, kept on the journal; his Ambition is an offstage clock
//                                                         (offstage add with nemesis: "<name>"), each step a level of Luck
//   loot    {from, owner?, god?, carried?, damage?, tainted?, coin?, asis?, pile?, check?}   searching a fallen foe (issue
//                                                         #102): each weapon and armour piece's condition rolled once on its owner's
//                                                         row (book Flaws only), the purse by Status, the body an Item Piles pile;
//                                                         malus-narrator's loot.js answers it (MalusLoot.action)
//   table   {name, roll?, mod?, from?, all?} | {find}     draws any roll table by name and changes nothing (GM guide reread,
//                                                         #87): dm-kit/digests/tables-index.md says when to roll which
//   soundscape {op?: status | play | resume | stop | set | keep | clear | moods | mood, ...}
//                                                         scene ambience from YouTube on Foundry Tube layer 2 (2026-11-18):
//                                                         run by soundscape.js on the table GM's client, see below
// Watches live on the "DM Helper" journal (flag world.dmHelperWatches) and are evaluated by
// watch.js in the malus-narrator module on the table GM's client; the bridge turns a trip into
// an alert turn for the DM. Players never see anything of them.
// Offstage clocks (flag world.dmHelperClocks), the wage ledger (world.dmHelperLedger) and the last
// game day processed (world.dmHelperTime) live on the same journal. One day engine moves both: pass
// runs it before moving the clock; upkeep.js in malus-narrator runs tick when time moved some other
// way and puts the lines in the DM's digest. Pay requests use the WFRP4e system's own pay card,
// which the player clicks: nothing here ever takes coin off a PC's sheet.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "").toLowerCase();
if (!game.user.isGM) return "GM only";
// The test sandbox (2026-11-19, brief project-files/briefs/test-sandbox.md): every call works in ONE space,
// the campaign's or the sandbox's, with its own journal, player journals and PCs (the "(Tutorial)" copies).
// space = args.space ("sandbox" | "campaign"), else the ACTIVE scene's (flags.world.tutorial = a sandbox scene).
// A call in one space refuses the other space's scenes, and moves game time only while the world clock is
// its own (space.js in malus-narrator parks the campaign's date while a sandbox scene is active).
const SPACE = ["sandbox", "campaign"].includes(String(a.space ?? "").toLowerCase()) ? String(a.space).toLowerCase()
  : (game.scenes.active?.getFlag?.("world", "tutorial") ? "sandbox" : "campaign");
const SANDBOX = SPACE === "sandbox";
const inSpace = scene => !!scene && !!scene.getFlag?.("world", "tutorial") === SANDBOX;
const sbName = n => (SANDBOX ? `${n} (Sandbox)` : n);
const clockIsMine = () => inSpace(game.scenes.active) || (!SANDBOX && !game.scenes.active);
const otherClock = () => `Refused: the world clock is the ${SANDBOX ? "campaign" : "sandbox"}'s right now (the active scene is ` +
  `"${game.scenes.active?.name ?? "none"}"). Activate a ${SANDBOX ? "sandbox" : "campaign"} scene first; time in the ${SPACE} moves only on its own clock.`;
// upkeep.js (malus-narrator) is loaded by narrator.js at startup; until the GM window reloads
// after an update, load it from here so hand moves of the calendar still reach the digest.
if (!globalThis.DMHelperUpkeep) { try { (await import("/modules/malus-narrator/upkeep.js")).initUpkeep(); } catch (e) { /* module not installed */ } }
// carried lights that burn down (2026-11-23, brief briefs/lights-burn.md): malus-narrator's lights.js, the same way
if (!globalThis.MalusLights) { try { (await import("/modules/malus-narrator/lights.js")).initLights(); } catch (e) { /* module not installed */ } }
// food and water (issue #80, brief briefs/food-and-water.md): malus-narrator's food.js, the same way
if (!globalThis.MalusFood) { try { (await import("/modules/malus-narrator/food.js")).initFood(); } catch (e) { /* module not installed */ } }
// a rolled character for recurring NPCs (issue #96, brief briefs/npc-quirks.md): malus-narrator's quirks.js, the same way
if (!globalThis.MalusQuirks) { try { (await import("/modules/malus-narrator/quirks.js")).initQuirks(); } catch (e) { /* module not installed */ } }
// nemesis traits for Orc and Goblin leaders (issue #98, brief briefs/nemesis-traits.md): malus-narrator's nemesis.js, the same way
if (!globalThis.MalusNemesis) { try { (await import("/modules/malus-narrator/nemesis.js")).initNemesis(); } catch (e) { /* module not installed */ } }
// a PC falling to Chaos (issue #82, brief briefs/fallen-to-chaos.md): malus-narrator's fallen.js, the same way
if (!globalThis.MalusFallen) { try { (await import("/modules/malus-narrator/fallen.js")).initFallen(); } catch (e) { /* module not installed */ } }
// the world timeline (world timeline Build 1, #30, brief briefs/world-timeline.md): malus-narrator's world.js, the same way
if (!globalThis.MalusTests) { try { (await import("/modules/malus-narrator/tests.js")).initTests(); } catch (e) { /* module not installed */ } }
// disease, injuries and healing (issue #94, brief briefs/disease-and-healing.md): malus-narrator's sick.js, after the test engine
if (!globalThis.MalusSick) { try { (await import("/modules/malus-narrator/sick.js")).initSick(); } catch (e) { /* module not installed */ } }
// being drunk (issue #182, brief briefs/drunk-mode.md): malus-narrator's drunk.js, after the test engine
if (!globalThis.MalusDrunk) { try { (await import("/modules/malus-narrator/drunk.js")).initDrunk(); } catch (e) { /* module not installed */ } }
// letters that take days (issue #183, brief briefs/slow-mail.md): malus-narrator's mail.js, the same way
if (!globalThis.MalusMail) { try { (await import("/modules/malus-narrator/mail.js")).initMail(); } catch (e) { /* module not installed */ } }
if (!globalThis.MalusWorld) { try { (await import("/modules/malus-narrator/world.js")).initWorld(); } catch (e) { /* module not installed */ } }
// shopping and coin (issue #95, brief briefs/shopping.md): malus-narrator's shop.js, the same way
if (!globalThis.MalusShop) { try { (await import("/modules/malus-narrator/shop.js")).initShop(); } catch (e) { /* module not installed */ } }
// prices that move (issue #215, brief briefs/moving-prices.md): malus-narrator's market.js, the same way
if (!globalThis.MalusMarket) { try { (await import("/modules/malus-narrator/market.js")).initMarket(); } catch (e) { /* module not installed */ } }
// small boats at sea (issue #132, brief briefs/sailing.md): malus-narrator's sail.js, the same way
if (!globalThis.MalusSail) { try { (await import("/modules/malus-narrator/sail.js")).initSail(); } catch (e) { /* module not installed */ } }
// the condition of looted gear and a foe's purse (issue #102, brief briefs/loot-condition.md): malus-narrator's loot.js, the same way
if (!globalThis.MalusLoot) { try { (await import("/modules/malus-narrator/loot.js")).initLoot(); } catch (e) { /* module not installed */ } }

const rnd = n => Math.floor(Math.random() * n) + 1;          // 1..n
const pick = list => {                                        // weighted [[item, weight], ...]
  const total = list.reduce((s, [, w]) => s + Number(w), 0);
  let r = Math.random() * total;
  for (const [item, w] of list) { if ((r -= Number(w)) < 0) return item; }
  return list.at(-1)[0];
};
const strip = s => String(s ?? "")
  .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/@\w+\[([^\]]*)\]/g, "$1")
  .replace(/<\/?(b|i|strong|em)>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// ---------- book tables, straight from the compendia ----------
const TABLE_CACHE = {};
async function bookTable(packId, name) {
  const k = `${packId}|${name}`;
  if (TABLE_CACHE[k]) return TABLE_CACHE[k];
  const world = game.tables.getName(name);                    // a world copy wins, so Dustin can house-rule a table
  if (world) return (TABLE_CACHE[k] = world);
  const pack = game.packs.get(packId);
  if (!pack) return null;
  const entry = (await pack.getIndex()).find(e => e.name === name);
  return (TABLE_CACHE[k] = entry ? await pack.getDocument(entry._id) : null);
}
async function draw(packId, name) {
  const t = await bookTable(packId, name);
  if (!t) return { text: `(table "${name}" not found)`, id: null, roll: null };
  const d = await t.roll();
  const r = d.results[0];
  return { text: strip(r?.description || r?.text || r?.name), id: r?.id ?? r?._id, roll: d.roll?.total };
}
const CORE = "wfrp4e-core.tables", UIA = "wfrp4e-up-in-arms.tables";

// ---------- memory: one GM-only journal; its flag holds the campaign settings, its pages the places ----------
const JOURNAL = SANDBOX ? "DM Helper (Sandbox)" : "DM Helper";   // GM only; the sandbox's twin never mixes with the campaign's
async function journal() {
  return game.journal.getName(JOURNAL)
    ?? await JournalEntry.create({ name: JOURNAL, ownership: { default: 0 }, flags: { world: { dmHelperConfig: {}, ...(SANDBOX ? { sandbox: true } : {}) } } });
}
const pageFor = (j, name) => j.pages.find(p => p.name.toLowerCase() === String(name).toLowerCase());
const cfgOf = j => j?.getFlag("world", "dmHelperConfig") ?? {};

// ---------- loaded adventures (adventure loader Build 1's table half, issue #55; brief briefs/adventure-loader.md, section 4) ----------
// The packs are files in the DM kit (adventures/<slug>/), served read-only by the bridge at GET /adventures (machine data
// only: parts, scene ids and places, clocks). Which adventure is waiting, started or finished lives on this journal (flag
// world.dmHelperAdventures); after each change a copy goes to the bridge (POST /adventures), which hands the DM a map's
// scene notes and lists the started adventures on a new conversation's first prompt. Nothing of it is ever shown to a player.
const BRIDGE = "http://127.0.0.1:30777";
async function bridgeJSON(path, body, seconds = 5) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), seconds * 1000);
  try {
    const r = await fetch(BRIDGE + path, body === undefined ? { signal: ctl.signal }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
    if (!r.ok) return { error: `the bridge answered ${r.status}` };
    return await r.json();
  } catch (e) { return { error: `the bridge did not answer (${e?.name === "AbortError" ? `no answer in ${seconds} s` : e?.message ?? e})` }; }
  finally { clearTimeout(t); }
}
const advOf = j => foundry.utils.deepClone(j?.getFlag("world", "dmHelperAdventures") ?? {});
// the bridge's copy: {slug: {state, part, visited, startedOn}} for this space; "" or why it did not take it
async function tellBridge(state) {
  const copy = Object.fromEntries(Object.entries(state).map(([k, v]) => [k, { state: v.state, part: v.part, visited: v.visited ?? [], startedOn: v.startedOn ?? "" }]));
  const r = await bridgeJSON("/adventures", { mode: SANDBOX ? "tutorial" : "campaign", state: copy });
  return r?.ok ? "" : `\nThe bridge did not take the change (${r?.error ?? r?.why ?? "no answer"}), so scene notes may not reach you: call adventure {op: "list"} again once it is up.`;
}
const loadedTo = p => Math.max(0, ...p.parts.filter(x => x.loaded).map(x => x.n));
// status: one line per started adventure. Its parts, how far they are loaded and its scenes are read from the pack
// (a part loaded between game nights shows at once); the journal's copy when the bridge does not answer.
async function adventureLines(j) {
  const now = today();
  const started = Object.entries(advOf(j)).filter(([, v]) => v.state === "started");
  if (!started.length) return [];
  const got = await bridgeJSON(`/adventures?mode=${SANDBOX ? "tutorial" : "campaign"}`);
  const packs = Array.isArray(got?.packs) ? got.packs : [];
  return started.map(([slug, v]) => {
    const p = packs.find(x => x.slug === slug);
    const parts = p ? p.parts.length : v.parts, loaded = p ? loadedTo(p) : v.loaded, scenes = p ? p.scenes.length : v.scenes;
    const last = p && v.part >= loaded && p.parts.some(x => x.n > loaded && !x.loaded) ? " (the last part loaded)" : "";
    return `Adventure "${v.title ?? slug}" (${slug}): part ${v.part} of ${parts ?? "?"}${loaded && parts && loaded < parts ? `, loaded to part ${loaded}${last}` : ""}, ` +
      `day ${Number.isFinite(v.startedDay) ? now - v.startedDay + 1 : "?"} (started ${v.startedOn ?? "?"}); ${(v.visited ?? []).length} of ${scenes ?? "?"} scenes visited.`;
  });
}

// ---------- Up in Arms hirelings ----------
// Profiles = the Up in Arms "Hireling Profiles" actors (book p.113). Their Status is their pay grade.
const PROFILE_PACK = "wfrp4e-up-in-arms.actors";
const PROFILES = {
  "Porter": "Silver 1", "Local Scout": "Silver 1", "Scribe": "Silver 2",
  "Seasoned Mercenary": "Silver 3", "Lawyer": "Silver 3", "Doktor": "Silver 5",
};
// Hireling Templates result -> template trait to add (same map as the Up in Arms "Hireling" item).
const TEMPLATE_ITEMS = {
  "iuMp3KLaMT2WCmie": "4s01nHFKVKTEZd3B", "RBuYcT5tppwcmnC5": "h3yuJDWnixliXeBG",
  "vcGpNwNbhvfzVveQ": "7QrsbofccMOE1YsF", "jmhKZy0w9TzkEK9c": "scVTPVyDDbli4WZL",
  "9Byj6k7SmdTYis2V": "4Cd7Dknee2WjReOo", "laJwc2l9tzJPgaaJ": "2hJ2a5YjbwZWWYrd",
};
// How many are for hire, by size of place (table rule, Dustin 2026-11-17; not from a book).
const SIZES = {
  farm:    () => (rnd(4) === 4 ? 1 : 0),   // lonely farm, camp, waystation: usually nobody
  hamlet:  () => rnd(2) - 1,               // hamlet, roadside inn: 0-1
  village: () => rnd(3),                   // 1-3
  town:    () => 2 + rnd(3),               // market town: 3-5
  city:    () => 3 + rnd(3),               // city: 4-6 to start; {more: true} when they ask around
};
const SIZE_ALIAS = { camp: "farm", waystation: "farm", inn: "hamlet", "roadside inn": "hamlet", "market town": "town" };
// Who turns up, by size: no lawyers in a hamlet.
const WEIGHTS = {
  farm:    [["Porter", 3], ["Local Scout", 3], ["Seasoned Mercenary", 1]],
  hamlet:  [["Porter", 3], ["Local Scout", 3], ["Seasoned Mercenary", 2]],
  village: [["Porter", 4], ["Local Scout", 3], ["Seasoned Mercenary", 2], ["Scribe", 1]],
  town:    [["Porter", 3], ["Local Scout", 2], ["Seasoned Mercenary", 3], ["Scribe", 2], ["Lawyer", 1], ["Doktor", 1]],
  city:    [["Porter", 3], ["Local Scout", 1], ["Seasoned Mercenary", 3], ["Scribe", 2], ["Lawyer", 2], ["Doktor", 2]],
};
// ---------- money: kept in brass pennies (1 GC = 20 SS = 240 BP), printed as GC / SS / BP ----------
const GC = 240, SSH = 12;
function coin(bp) {
  let v = Math.round(Number(bp) || 0);
  if (!v) return "0 BP";
  const sign = v < 0 ? "-" : "";
  v = Math.abs(v);
  const g = Math.floor(v / GC), s = Math.floor((v % GC) / SSH), p = v % SSH;
  return sign + [g && `${g} GC`, s && `${s} SS`, p && `${p} BP`].filter(Boolean).join(" ");
}
const payString = bp => { const v = Math.max(0, Math.round(bp)); return `${Math.floor(v / GC)}gc${Math.floor((v % GC) / SSH)}ss${v % SSH}bp`; };
// "3 GC 12 SS", "3gc12ss", "9 SS", "15d", "15 BP" -> brass pennies; null when there are no coin units
function parseCoin(v) {
  if (v === undefined || v === null || v === "") return null;
  const s = String(v).toLowerCase().replace(/shillings?|silver/g, "ss").replace(/crowns?|gold/g, "gc").replace(/pennies|penny|pence|brass/g, "bp");
  let total = 0, any = false;
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*(gc|ss|bp|g|s|d|p)/g)) {
    any = true;
    const n = Number(m[1]);
    total += m[2].startsWith("g") ? n * GC : m[2].startsWith("s") ? n * SSH : n;
  }
  return any ? Math.round(total) : null;
}

// ---------- hireling pay (Core p.309) and the pay hooks in their quirks (Up in Arms p.116) ----------
// Core p.309 "Sample Hirelings": quick job / day / week, as printed (a week is 8 days; the
// Doktor's week is printed as 5 GC, not 8 day rates).
const BOOK_RATES = {
  "Local Scout": [5, 15, 120], "Seasoned Mercenary": [36, 108, 864], "Lawyer": [36, 108, 864],
  "Porter": [12, 36, 288], "Scribe": [24, 72, 576], "Doktor": [60, 180, 1200],
};
const BOOK_NOTES = { "Seasoned Mercenary": "demands a share of loot in lieu of danger pay", "Local Scout": "works independently without Leadership Tests" };
// Anyone else: "an amount of coin equal to their Social Status for a quick job, or paid triple for a full day's work"
function statusCoin(status) {
  const [tier, lvl] = String(status ?? "").trim().split(/\s+/);
  const n = Number(lvl) || 1;
  return /gold/i.test(tier) ? n * GC : /silver/i.test(tier) ? n * SSH : /brass/i.test(tier) ? n : null;
}
function hooksOf(h) {
  const inR = (r, lo, hi) => Number.isFinite(Number(r)) && r !== null && Number(r) >= lo && Number(r) <= hi;
  const wT = String(h?.work ?? ""), pT = String(h?.personality ?? ""), tT = String(h?.template ?? "");
  return {
    doubleDays: inR(h?.workRoll, 41, 55) || /double pay/i.test(wT),          // Work Ethic 41-55
    conArtist: inR(h?.workRoll, 56, 60) || /con artist/i.test(wT),           // Work Ethic 56-60
    plus10: inR(h?.workRoll, 61, 72) || /10% more/i.test(wT),                // Work Ethic 61-72
    pettyTheft: inR(h?.personalityRoll, 20, 25) || /petty theft/i.test(pT),  // Personality 20-25
    miserly: inR(h?.personalityRoll, 56, 60) || /^\s*miserly/i.test(pT),     // Personality 56-60
    rogue: inR(h?.templateRoll, 70, 85) || /reformed rogue|criminal past/i.test(tT),   // Template 70-85
  };
}
function asking(h) {
  const book = BOOK_RATES[h?.profile];
  const sc = book ? null : statusCoin(h?.status);
  if (!book && sc === null) return null;
  const base = book ?? [sc, 3 * sc, 24 * sc];
  const plus = hooksOf(h).plus10;
  const [quick, day, week] = base.map(v => (plus ? Math.round(v * 1.1) : v));
  const src = book ? "Core p. 309" : "Core p. 309: Status coin a quick job, triple a day, 8 days a week";
  return { quick, day, week, text: `asks ${coin(day)} a day or ${coin(week)} a week (${src}${plus ? "; +10% for their work ethic, Up in Arms p. 116" : ""})` };
}
const askText = h => asking(h)?.text ?? "asking wage unknown";
// a big ship's crew (sailing #132): what all her hands ask together, from the profiles that signed on (ship-table.js kinds)
function crewAsking(ship) {
  const kinds = (ship?.flags?.world?.malusShip?.kinds ?? []).filter(k => k.n > 0), each = kinds.map(k => asking({ profile: k.name, status: k.status }));
  if (!kinds.length || each.some(x => !x)) return null;
  const sum = key => each.reduce((n, x, i) => n + x[key] * kinds[i].n, 0), day = sum("day"), week = sum("week");
  return { quick: sum("quick"), day, week, text: `ask ${coin(day)} a day or ${coin(week)} a week for all of them (Core p. 309, each kind of hand at its own rate)` };
}

// ---------- game days: clocks and wages count whole days; one day engine moves both ----------
// Days are counted from the active calendar (Calendaria); without one, worldTime / 86400 and "day N".
// Journal flag world.dmHelperTime = {lastDay, S, off}: the last day processed, so each day is
// processed once, whoever moved the clock (pass here, or upkeep.js calling tick after a hand move).
const CAL = globalThis.CALENDARIA?.api ?? null;
const DAYS = (() => {
  const cal = (() => { try { return CAL?.getActiveCalendar?.() ?? null; } catch (e) { return null; } })();
  const d = cal?.days ?? game.time.calendar?.days ?? {};
  const spm = Number(d.secondsPerMinute) || 60, sph = (Number(d.minutesPerHour) || 60) * spm, S = (Number(d.hoursPerDay) || 24) * sph;
  let off = 0;
  if (CAL?.timestampToDate && CAL?.dateToTimestamp) {
    try {
      const n = CAL.timestampToDate(game.time.worldTime);
      const mid = CAL.dateToTimestamp({ year: n.year, month: n.month, day: n.day, hour: 0, minute: 0 });
      off = ((mid % S) + S) % S;
    } catch (e) { off = 0; }
  }
  return { cal, S, sph, spm, off };
})();
const dayOf = ts => Math.floor((Number(ts) - DAYS.off) / DAYS.S);
const today = () => dayOf(game.time.worldTime);
const noonOf = n => n * DAYS.S + DAYS.off + Math.floor(DAYS.S / 2);
const loc = s => { try { return game.i18n.localize(String(s ?? "")); } catch (e) { return String(s ?? ""); } };
const DAY_CACHE = new Map();
function dayInfo(n) {
  if (DAY_CACHE.has(n)) return DAY_CACHE.get(n);
  let info = { text: `day ${n}`, weekday: null };
  if (CAL?.timestampToDate) {
    try {
      const d = CAL.timestampToDate(noonOf(n));
      const wd = d.intercalary ? null : DAYS.cal?.getWeekdayForDate?.(noonOf(n));   // festival days are no weekday
      const name = wd?.name ? loc(wd.name) : null;
      info = { text: `${name ? `${name} ` : ""}${CAL.formatDate(d)} IC`, weekday: name };
    } catch (e) { /* keep "day N" */ }
  }
  DAY_CACHE.set(n, info);
  return info;
}
const dateText = n => dayInfo(n).text;
function weekdayNames() {
  const vals = DAYS.cal?.weekdaysArray ?? Object.values(DAYS.cal?.days?.values ?? {});
  return (vals ?? []).map(v => lc(loc(v?.name)));
}
const weekLength = () => weekdayNames().length || 8;
function nowText() {
  const ts = game.time.worldTime;
  let hh, mm;
  try { const d = CAL.timestampToDate(ts); hh = d.hour; mm = d.minute; }
  catch (e) { const s = ((ts - DAYS.off) % DAYS.S + DAYS.S) % DAYS.S; hh = Math.floor(s / DAYS.sph); mm = Math.floor((s % DAYS.sph) / DAYS.spm); }
  return `${dateText(today())}, ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
function span(secs) {
  const sign = secs < 0 ? "back " : "on ";
  let s = Math.abs(secs);
  const d = Math.floor(s / DAYS.S); s -= d * DAYS.S;
  const h = Math.floor(s / DAYS.sph); s -= h * DAYS.sph;
  const m = Math.round(s / DAYS.spm);
  return sign + ([d && `${d} day${d === 1 ? "" : "s"}`, h && `${h} hour${h === 1 ? "" : "s"}`, m && `${m} minute${m === 1 ? "" : "s"}`].filter(Boolean).join(" ") || "0 minutes");
}
// "17 Brauzeit 2512", "Bezahltag 17 Brauzeit 2512 IC" or {year, month, day} -> day number, or null
function parseDate(v) {
  if (!CAL?.dateToTimestamp) return null;
  try {
    if (v && typeof v === "object") return dayOf(CAL.dateToTimestamp({ year: Number(v.year), month: Number(v.month), day: Number(v.day), hour: 12, minute: 0 }));
    const m = String(v ?? "").match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([^\s\d,]+)\s*,?\s*(\d{3,4})/i);
    if (!m) return null;
    const months = DAYS.cal?.monthsArray ?? [];
    let idx = months.findIndex(mo => lc(loc(mo.name)) === lc(m[2]));
    if (idx < 0) idx = months.findIndex(mo => lc(loc(mo.name)).startsWith(lc(m[2])) || lc(loc(mo.abbreviation)) === lc(m[2]));
    if (idx < 0) return null;
    const n = dayOf(CAL.dateToTimestamp({ year: Number(m[3]), month: idx + 1, day: Number(m[1]), hour: 12, minute: 0 }));
    const back = CAL.timestampToDate(noonOf(n));
    return back.day === Number(m[1]) && back.month === idx + 1 ? n : null;
  } catch (e) { return null; }
}
const TIME_FLAG = "dmHelperTime";
const timeOf = j => j?.getFlag("world", TIME_FLAG) ?? null;
async function setTime(j, lastDay) {
  await j.update({ [`flags.world.${TIME_FLAG}`]: { lastDay, S: DAYS.S, off: DAYS.off, at: Date.now() } });
}
async function ensureTime(j) { if (!Number.isFinite(timeOf(j)?.lastDay)) await setTime(j, today()); }

// ---------- offstage clocks (flag world.dmHelperClocks): a faction or NPC, a goal, ordered steps ----------
const SPEED = { slow: 10, steady: 8, fast: 6 };   // dice pace: a step on these faces of the day's d10 (table rule)
const clockTotal = c => c.steps?.length || Number(c.size) || 0;
// ---------- nemesis traits (issue #98): the records live on this space's journal (flag world.dmHelperNemeses) ----------
const nemsOf = j => foundry.utils.deepClone(j?.getFlag?.("world", "dmHelperNemeses") ?? []);
const felBonusOf = name => { const b = findActor(name)?.system?.characteristics?.fel?.bonus; return Number.isFinite(Number(b)) && b !== null && b !== undefined ? Number(b) : null; };
const worldTablesForNemesis = () => (game.tables?.contents ?? []).map(t => ({ id: t.id, name: t.name, key: t.flags?.wfrp4e?.key ?? "", column: t.flags?.wfrp4e?.column ?? "",
  results: (t.results?.contents ?? t.results ?? []).map(r => ({ id: r.id ?? r._id, lo: r.range?.[0], hi: r.range?.[1], html: r.description || r.text || r.name || "" })) }));
function nemesisCtx(j) {
  return { sandbox: SANDBOX, bridgeJSON, day: today(), dateText, week: weekLength(), tables: worldTablesForNemesis,
    load: () => nemsOf(j), save: list => j.update({ "flags.world.dmHelperNemeses": [...list] }),
    die: async () => (await new Roll("1d10").evaluate()).total,          // Foundry's dice, shown nowhere
    clocks: () => foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []), saveClocks: l => j.update({ "flags.world.dmHelperClocks": l }),
    actorName: name => findActor(name)?.name ?? null, felBonus: felBonusOf,
    traitText: (tid, rid) => { const r = (game.tables?.get?.(tid)?.results?.contents ?? []).find(x => (x.id ?? x._id) === rid); return r ? strip(r.description || r.text || r.name) : ""; } };
}
// after a change to the records made outside the nemesis action (a clock's step, a week's end): save, and the bridge's copy
async function nemesisSave(j, nems) {
  await j.update({ "flags.world.dmHelperNemeses": [...nems] });
  try { await globalThis.MalusNemesis?.tell(nemesisCtx(j), nems); } catch (e) { /* the bridge is told again at the next nemesis list */ }
}
// nems: the space's nemesis records (a copy the caller saves when nems.changed): a step of a leader's Ambition gives Luck
function reach(c, d, nems) {
  c.done = (c.done ?? 0) + 1;
  c.lastStepDay = d;
  const n = clockTotal(c);
  let line;
  if (c.steps?.length) {
    const s = c.steps[c.done - 1];
    s.reached = d;
    line = `Offstage "${c.name}" (${c.id}): step ${c.done} of ${n} on ${dateText(d)}: ${s.text}${s.trace ? `${/[.!?]$/.test(s.text) ? "" : "."} Trace: ${s.trace}` : ""}`;
  } else line = `Offstage "${c.name}" (${c.id}): segment ${c.done} of ${n} on ${dateText(d)}.`;
  if (c.nemesis && nems && globalThis.MalusNemesis) {
    const luck = globalThis.MalusNemesis.reached(nems, c, d, felBonusOf);
    if (luck) { line += `${/[.!?]$/.test(line) ? "" : "."}${luck}`; nems.changed = true; }
  }
  if (c.done >= n) { c.finished = true; c.finishedOn = d; line += `${/[.!?]$/.test(line) ? "" : "."} This was its last step: the clock is finished.`; }
  return line;
}
// A fallen PC's clock (#82 Build 2): its LAST step, the meeting, waits until the old character's player owns a new PC.
// Without the module's fallen.js nobody can say they do: held.
const lastHeld = c => !!c.lastWaitsFor && !c.finished && (c.done ?? 0) >= clockTotal(c) - 1 && !(globalThis.MalusFallen?.hasPC?.(c.lastWaitsFor, SPACE) ?? false);
function clockDay(c, d, die, nems) {
  if (c.paused || c.finished || d <= c.start || clockTotal(c) === 0 || lastHeld(c)) return [];
  if (c.hold != null && d < c.hold) return [];
  const out = [];
  const pace = c.pace ?? "dice";
  if (pace === "dates") {
    while (!c.finished && !lastHeld(c) && c.steps?.[c.done ?? 0]?.day != null && d >= c.steps[c.done ?? 0].day) out.push(reach(c, d, nems));
  } else if (pace === "every") {
    if (d >= (c.nextAt ?? c.start + Number(c.every || 1))) { out.push(reach(c, d, nems)); c.nextAt = d + Number(c.every || 1); }
  } else if (pace === "dice") {
    if (c.lastStepDay !== d && die() >= (SPEED[c.speed] ?? 8)) out.push(reach(c, d, nems));   // at most one step a day
  }
  return out;
}
function parseSteps(list, startDay) {
  const arr = Array.isArray(list) ? list : list ? [list] : [];
  const steps = [];
  for (const s of arr) {
    if (typeof s === "string") {
      const [text, trace] = s.split(/\s*\|\s*|\s+Trace:\s*/i);
      steps.push({ text: String(text ?? "").trim(), trace: String(trace ?? "").trim() });
      continue;
    }
    const st = { text: String(s?.text ?? s?.step ?? "").trim(), trace: String(s?.trace ?? "").trim() };
    if (s?.on !== undefined && s?.on !== null && s?.on !== "") {
      const d = parseDate(s.on);
      if (d === null) return { error: `can't read the date "${typeof s.on === "object" ? JSON.stringify(s.on) : s.on}" (write it like "17 Brauzeit 2512")` };
      st.day = d; st.on = typeof s.on === "object" ? dateText(d) : String(s.on);
    } else if (s?.inDays !== undefined && Number.isFinite(Number(s.inDays))) st.day = startDay + Number(s.inDays);
    if (!st.text) return { error: "every step needs text (what they do) and a trace (what the party could find afterwards)" };
    steps.push(st);
  }
  return { steps };
}
// One offstage clock from {name, goal, source, steps | size, pace?, speed?, every?}, not yet in `list` (whose ids it
// counts on from): {clock} or {error}. offstage add makes one; adventure start makes one per clock its pack gives.
function newClock(list, a, start = today()) {
  if (!a.name || !a.goal) return { error: "offstage add needs name (the faction or NPC), goal, source and steps (or size for a bare countdown)" };
  if (!a.source) return { error: 'offstage add needs source: the owned book and page, "campaign plan" or "made up" (a thread you started in play).' };
  const parsed = parseSteps(a.steps, start);
  if (parsed.error) return { error: parsed.error };
  const size = Number(a.size ?? 0);
  if (!parsed.steps.length && !(size > 0)) return { error: "give steps [{text, trace, on? | inDays?}, ...] or size: N for a bare countdown" };
  const dated = parsed.steps.length && parsed.steps.every(s => s.day != null);
  const pace = ["dice", "dates", "every", "manual"].includes(lc(a.pace)) ? lc(a.pace) : dated ? "dates" : "dice";
  if (pace === "dates" && !parsed.steps.some(s => s.day != null)) return { error: 'pace "dates" needs steps with on: "<date>" or inDays: N' };
  if (pace === "every" && !(Number(a.every) > 0)) return { error: 'pace "every" needs every: <days>' };
  const speed = SPEED[lc(a.speed)] ? lc(a.speed) : "steady";
  const n = Math.max(0, ...list.map(c => Number(String(c.id).replace(/^c/, "")) || 0)) + 1;
  return { clock: { id: `c${n}`, name: String(a.name), goal: String(a.goal), source: String(a.source), pace, speed,
    every: pace === "every" ? Number(a.every) : null, steps: parsed.steps, size: parsed.steps.length ? null : size,
    done: 0, start, paused: false, finished: false, hold: null, created: Date.now() } };
}
function clockText(c) {
  const n = clockTotal(c), done = c.done ?? 0;
  const pace = c.pace === "dice" || !c.pace ? `dice, ${c.speed ?? "steady"}` : c.pace === "every" ? `a step every ${c.every} day(s)` : c.pace;
  const state = c.finished ? "FINISHED" : c.paused ? "PAUSED" : lastHeld(c) ? `waiting for ${c.lastWaitsFor}'s new character` : c.hold != null && c.hold > today() ? `held until ${dateText(c.hold)}` : "running";
  const lines = [`${c.id} "${c.name}" [${state}], ${done} of ${n} done. Goal: ${c.goal}. Source: ${c.source}. Pace: ${pace}.`];
  if (c.fallen) lines.push(`  The fallen ${c.fallen}'s clock${c.lastWaitsFor ? `: its last step, the meeting, waits until ${c.lastWaitsFor} has a new character` : ""}.`);
  if (c.steps?.length) {
    const reached = c.steps.slice(0, done).map((s, i) => `${i + 1} on ${dateText(s.reached)}${s.found ? " (trace found)" : ""}`);
    if (reached.length) lines.push(`  Done: ${reached.join("; ")}.`);
    const next = c.steps[done];
    if (next && !c.finished) lines.push(`  Next: step ${done + 1}: ${next.text}${next.day != null ? ` (dated ${dateText(next.day)})` : ""}`);
    const unfound = c.steps.slice(0, done).map((s, i) => ({ s, i })).filter(x => !x.s.found && x.s.trace);
    if (unfound.length) lines.push(`  Traces not yet found: ${unfound.map(x => `step ${x.i + 1}: ${x.s.trace}`).join("; ")}`);
  }
  return lines.join("\n");
}
// The offstage list (record-keeping gaps, issue #76 "finished clocks never clear", 2026-11-27): a finished clock is
// no longer printed in full. One whose traces were all found, or that left none, is settled: a count at the end. One
// with traces the party never found is still live material: one short line with those traces. all: true prints every
// clock in full, as before.
const unfoundOf = c => (c.steps ?? []).slice(0, c.done ?? 0).map((s, i) => ({ s, i })).filter(x => !x.s.found && x.s.trace);
const finishedDay = c => c.finishedOn ?? c.steps?.[(c.done ?? 0) - 1]?.reached ?? c.lastStepDay ?? null;
function clockList(list, all = false) {
  if (!list.length) return "no offstage clocks";
  if (all) return list.map(clockText).join("\n");
  const live = list.filter(c => !c.finished), done = list.filter(c => c.finished);
  const loose = done.filter(c => unfoundOf(c).length), settled = done.filter(c => !unfoundOf(c).length);
  const out = live.map(clockText);
  for (const c of loose) {
    const d = finishedDay(c);
    out.push(`${c.id} "${c.name}" [FINISHED${d != null ? ` ${dateText(d)}` : ""}]. Traces not yet found: ${unfoundOf(c).map(x => `step ${x.i + 1}: ${x.s.trace}`).join("; ")}`);
  }
  if (settled.length) out.push(`Finished and settled (every trace found, or none left): ${settled.length} (${settled.slice(-6).map(c => `${c.id} "${c.name}"`).join(", ")}${settled.length > 6 ? ", ..." : ""}); {op: "list", all: true} prints them in full.`);
  return out.join("\n") || "no offstage clocks";
}

// ---------- wage ledger (flag world.dmHelperLedger): who is employed by whom, paid up to when ----------
const PAYDAY = "Bezahltag";                        // the Imperial payday; config {set: {payday: "..."}} changes it
const DOUBLE_DAYS = ["marktag", "festag"];         // Up in Arms p.116, Work Ethic 41-55
const LADDER = ["Average (+20)", "Challenging (+0)", "Difficult (-10)", "Hard (-20)", "Very Hard (-30)"];
function isPayday(h, d, cfg) {
  const name = lc(cfg?.payday ?? PAYDAY);
  if (CAL && weekdayNames().includes(name)) return lc(dayInfo(d).weekday) === name;
  return d >= h.start && (d - h.start + 1) % weekLength() === 0;   // no such weekday: every week-length of days worked
}
const rateOn = (h, d) => { let r = 0; for (const x of h.rates ?? []) if (x.from <= d) r = x.bp; return r; };
const isDouble = (h, d) => (h.danger ?? []).includes(d) || (!!h.doubleDays && DOUBLE_DAYS.includes(lc(dayInfo(d).weekday)));
function dayPay(h, d) {
  if (d < h.start || (h.end != null && d > h.end)) return 0;
  return rateOn(h, d) * (isDouble(h, d) ? 2 : 1);
}
function earned(h, upTo) { let s = 0; for (let d = h.start; d <= upTo; d++) s += dayPay(h, d); return s; }
const paidSum = h => (h.payments ?? []).reduce((s, p) => s + Number(p.bp || 0), 0);
const owedOn = (h, d) => earned(h, d) - paidSum(h);
function paidUpTo(h) {                             // the last day the payments cover in full
  const paid = paidSum(h) + 0.5, stop = h.end ?? h.start + 3000;
  let s = 0, d = h.start - 1;
  while (d < stop) { const nx = s + dayPay(h, d + 1); if (nx > paid) break; s = nx; d++; }
  return d;
}
const who = h => `${h.name} (${h.id}${h.employer ? `, employer ${h.employer}` : ""})`;
function lateDifficulty(h, left) {
  const halfPaid = (h.dueBP ?? 0) > 0 && (h.dueBP - left) >= h.dueBP / 2;
  const easier = halfPaid || !!h.hooks?.miserly;
  const why = halfPaid ? "; one step easier: at least half of it has been paid" : h.hooks?.miserly ? "; one step easier: they are Miserly (Up in Arms p. 116)" : "";
  return { diff: LADDER[Math.max(0, Math.min(4, (h.missed ?? 1) - (easier ? 1 : 0)))], why };
}
const thieving = h => !!(h.hooks?.pettyTheft || h.hooks?.rogue || h.hooks?.conArtist);
function wageDay(h, d, cfg) {
  if (h.status !== "employed" || d < h.start) return [];
  const out = [];
  if (h.dueDay != null && d > h.dueDay) {          // a payday has ended
    const left = owedOn(h, h.dueDay);
    if (left > 0.5) {
      h.missed = (h.missed ?? 0) + 1;
      const { diff, why } = lateDifficulty(h, left);
      h.lateDiff = diff;
      out.push(`Wages: ${who(h)} was not paid on ${dateText(h.dueDay)}: ${coin(left)} still owed, missed payday ${h.missed}. ` +
        `Dustin's table rule, not a book rule: ask ${h.employer}'s player for a Leadership Test, ${diff}${why}, then record it with wages {op: "late", id: "${h.id}", sl: <their SL>}.`);
    } else h.missed = 0;
    h.dueDay = null;
  }
  if (isPayday(h, d + 1, cfg)) {
    const o = owedOn(h, d + 1);
    if (o > 0.5) out.push(`Wages: payday tomorrow. ${who(h)} will be owed ${coin(o)}.`);
  }
  if (isPayday(h, d, cfg)) {
    const o = owedOn(h, d);
    if (o > 0.5) {
      const from = paidUpTo(h) + 1, n = d - from + 1;
      let dbl = 0;
      for (let x = from; x <= d; x++) if (dayPay(h, x) > 0 && isDouble(h, x)) dbl++;
      h.dueDay = d; h.dueBP = o;
      out.push(`Wages: ${h.name} (${h.id}) is owed ${coin(o)} today, ${dateText(d)} (${n} day${n === 1 ? "" : "s"} at ${coin(rateOn(h, d))}` +
        `${dbl ? `, ${dbl} of them at double pay` : ""}).`);
    }
  }
  return out;
}
function wagesText(h) {
  const now = today();
  if (h.status !== "employed") {
    const fin = owedOn(h, h.end ?? now);
    return `${h.id} ${h.name}${h.profile ? `, ${h.profile}` : ""}: ${h.status} on ${dateText(h.end ?? now)}${h.note ? ` (${h.note})` : ""}; ` +
      `${fin > 0.5 ? `final pay still owed: ${coin(fin)}` : "paid in full"}.`;
  }
  let next = null;
  for (let k = 0; k <= 2 * weekLength(); k++) if (isPayday(h, now + k, cfgOf(game.journal.getName(JOURNAL)))) { next = now + k; break; }
  const hk = h.hooks ?? {};
  const hooks = [h.doubleDays && "double pay on Marktag and Festag", hk.conArtist && "con artist (money up front)",
    hk.miserly && "Miserly", (hk.pettyTheft || hk.rogue) && "thieving streak"].filter(Boolean);
  const o = owedOn(h, now);
  return `${h.id} ${h.name}${h.profile ? `, ${h.profile}` : ""}, employer ${h.employer}${h.job ? `: ${h.job}` : ""}; ${h.agreed} (${coin(rateOn(h, now))} a day worked).\n` +
    `  Paid up to ${dateText(paidUpTo(h))}; ${o > 0.5 ? `owed ${coin(o)} now` : o < -0.5 ? `in credit ${coin(-o)}` : "nothing owed now"}; ` +
    `next payday ${next != null ? dateText(next) : "?"}; missed paydays ${h.missed ?? 0}.${hooks.length ? ` Quirks with a pay hook: ${hooks.join(", ")}.` : ""}`;
}
async function findRolled(j, who, place) {
  for (const p of j.pages) {
    const r = p.getFlag("world", "dmHelper");
    if (!r?.hirelings || (place && lc(p.name) !== lc(place))) continue;
    const i = r.hirelings.findIndex((x, k) => (place && String(k + 1) === String(who)) || lc(x.name) === lc(who));
    const k = i >= 0 ? i : r.hirelings.findIndex(x => lc(x.name).includes(lc(who)));
    if (k >= 0) return { rec: r.hirelings[k], place: p.name };
  }
  return null;
}
function findCharacter(name) {
  const n = lc(name);
  const cs = game.actors.filter(x => x.type === "character" && !x.getFlag?.("world", "fallen"));   // a fallen PC's kept sheet is nobody's (#82)
  return cs.find(x => lc(x.name) === n) ?? cs.find(x => lc(x.name).startsWith(n)) ?? cs.find(x => lc(x.name).split(/\s+/)[0] === n.split(/\s+/)[0]) ?? null;
}
// tagged: [{d, line}] (the day each line fell on), so pass can put the carried lights' lines among them in date order.
// The world timeline's lines (MalusWorld.days, world.js) come last, on the stretch's last day: the engine keeps them in
// the order the news reached the party. world: false leaves the world alone (tick's test run with forced dice).
async function worldDays(from, to) {
  try { return globalThis.MalusWorld?.days ? await globalThis.MalusWorld.days(SPACE, from, to) : []; }
  catch (e) { return [`World timeline: not run for these days (${e.message}).`]; }
}
async function runDays(j, from, to, rolls, tagged = false, world = true) {
  const clocks = foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []);
  const ledger = foundry.utils.deepClone(j.getFlag("world", "dmHelperLedger") ?? []);
  const accounts = foundry.utils.deepClone(accOf(j));
  const dated = accounts.list.some(e => isOpen(e) && Number.isFinite(e.due));
  const wl = world ? await worldDays(from, to) : [];
  const nems = globalThis.MalusNemesis ? nemsOf(j) : [];             // nemesis traits (#98): Luck from a step, a calm week's end
  if (!clocks.length && !ledger.length && !dated && !nems.length) return tagged ? wl.map(line => ({ d: to, line })) : wl;
  const cfg = cfgOf(j);
  const forced = Array.isArray(rolls) ? rolls.map(Number) : null;
  const die = () => (forced?.length ? forced.shift() : rnd(10));    // the rolls are made here and shown nowhere
  const out = [], days = [];
  for (let d = from + 1; d <= to; d++) {
    const n = out.length;
    for (const c of clocks) out.push(...clockDay(c, d, die, nems));
    if (nems.length) for (const x of globalThis.MalusNemesis.engine.calmEnds(nems, d - 1, d, dateText)) { out.push(x.line); nems.changed = true; }
    for (const h of ledger) out.push(...wageDay(h, d, cfg));
    for (const e of accounts.list) out.push(...accountDay(e, d));
    for (let i = n; i < out.length; i++) days.push(d);
  }
  await j.update({ "flags.world.dmHelperClocks": clocks, "flags.world.dmHelperLedger": ledger });
  if (nems.changed) await nemesisSave(j, nems);
  if (dated) await accSave(j, accounts);
  for (const line of wl) { out.push(line); days.push(to); }
  return tagged ? out.map((line, i) => ({ d: days[i], line })) : out;
}
function dangerText(h) {
  const loot = BOOK_NOTES[h.profile] && h.profile === "Seasoned Mercenary" ? ` Core p. 309 table: a Seasoned Mercenary ${BOOK_NOTES[h.profile]}.` : "";
  return `${h.name} (${h.id}). Core p. 309, a book rule: if the job is unexpectedly dangerous, hirelings expect double the normal pay unless a Leadership Test is passed. ` +
    `Ask ${h.employer}'s player for a Leadership Test (you set the difficulty; opposed by ${h.name}'s Cool if there is no natural hierarchy or the order is particularly challenging, Core p. 126). ` +
    `If it fails: wages {op: "danger", id: "${h.id}", passed: false, days: <dangerous days>} doubles those days' pay.${loot}`;
}
function npcName(gender) {
  try { return String(game.wfrp4e.names.generateName({ species: "human", gender })).trim() || null; } catch (e) { return null; }
}
async function rollHireling(kind) {
  const profile = PROFILES[kind] ? kind : "Porter";
  const gender = rnd(2) === 1 ? "male" : "female";
  const tpl = await draw(UIA, "Hireling Templates");
  const phys = await draw(UIA, "Physical Quirks"), work = await draw(UIA, "Work Ethic"), pers = await draw(UIA, "Personality Quirks");
  const h = {
    name: npcName(gender) || `${profile} #${rnd(99)}`, gender, profile,
    status: PROFILES[profile],
    template: tpl.text, templateId: tpl.id, templateRoll: tpl.roll ?? null,
    physical: phys.text,
    work: work.text, workRoll: work.roll ?? null,
    personality: pers.text, personalityRoll: pers.roll ?? null,
    actorId: null,
  };
  h.wage = askText(h);       // the asking wage, Core p.309 (kept as text; the ledger works it out again)
  return h;
}
// ---------- eyes on the table: places, doors, the players' scene (shared with watch.js when it's loaded) ----------
// yards a pixel by the scene's own scale on a map in yards (square grid build 2026-11-30: ready maps run 50 to 256 px a
// square); 2 yd per 100 px otherwise, as before (a travel map's scale is in miles)
const YD = scene => { const d = Number(scene?.grid?.distance), z = Number(scene?.grid?.size); return d > 0 && z > 0 && /^(yd|yds|yard|yards)$/i.test(String(scene?.grid?.units ?? "").trim()) ? d / z : 2 / 100; };
const lc = s => String(s ?? "").trim().toLowerCase();
const yds = (px, scene) => Math.round(px * YD(scene) * 10) / 10;
const EYES = globalThis.DMHelperWatch;
const centreOf = td => { const g = td.parent?.grid?.size ?? 100, s = td._source ?? td; return { x: s.x + (td.width ?? 1) * g / 2, y: s.y + (td.height ?? 1) * g / 2 }; };
const whereIs = td => EYES?.where ? EYES.where(td) : `at (${yds(centreOf(td).x, td.parent)}, ${yds(centreOf(td).y, td.parent)}) yd`;
const doorName = w => EYES?.doorLabel ? EYES.doorLabel(w)
  : (w.getFlag("world", "dmHelperName") || `door at (${yds((w.c[0] + w.c[2]) / 2, w.parent)}, ${yds((w.c[1] + w.c[3]) / 2, w.parent)})`);
const isPC = actor => actor?.type === "character" && !actor.getFlag?.("world", "fallen") && game.users.some(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
function playersScene() {
  const n = {};
  for (const u of game.users) if (u.active && !u.isGM && u.viewedScene && inSpace(game.scenes.get(u.viewedScene))) n[u.viewedScene] = (n[u.viewedScene] ?? 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  return [game.scenes.get(best), game.scenes.active, canvas?.scene].find(inSpace) ?? null;
}
// a scene of this space only: a name or id of the other space's scene is not found (the answer says so)
function findScene(s) {
  if (!s) return playersScene();
  const pool = game.scenes.filter(inSpace);
  return pool.find(x => x.id === s) ?? pool.find(x => lc(x.name) === lc(s)) ?? pool.find(x => lc(x.name).includes(lc(s))) ?? null;
}
const notHere = s => {
  const other = game.scenes.get(s) ?? game.scenes.find(x => lc(x.name) === lc(s));
  return other ? ` ("${other.name}" is a ${SANDBOX ? "campaign" : "sandbox"} scene; this call is in the ${SPACE})` : "";
};
function findDoor(scene, d) {
  const doors = scene.walls.filter(w => w.door);
  return doors.find(w => w.id === d) ?? doors.find(w => lc(w.getFlag("world", "dmHelperName")) === lc(d))
    ?? doors.find(w => lc(doorName(w)) === lc(d)) ?? null;
}
const doorList = scene => scene.walls.filter(w => w.door).slice(0, 15).map(w => `${w.id} "${doorName(w)}"`).join("; ") || "none";
const WATCH_KINDS = ["area", "door", "near", "vital", "condition", "item"];
const VITAL_FIELDS = ["wounds", "fortune", "fate", "resolve", "resilience", "corruption"];
// an NPC's state as status gives it (npc.js, issue #24): " Doing: ... Next: ... (watched)." or "". Build 2: the routine it
// walks (a hireling's following of its employer too), a fight's stop and a hireling's "waits here"
function stateWords(st, t = null) {
  const NPC = globalThis.MalusNPC;
  let rt = st?.routine ?? null;
  try { if (t && typeof NPC?.routineOf === "function") rt = NPC.routineOf(t); } catch (e) { /* the module's routine as stored */ }
  const rw = rt ? (NPC?.rules?.routineWords?.(rt) || rt.kind) : "";
  if (!st && !rw) return "";
  return `${st?.doing ? ` Doing: ${st.doing}.` : ""}${st?.next ? ` Next: ${st.next}${st.when ? `, when ${st.when}` : ""}${st.watch ? ` (${st.watch})` : ""}.` : ""}` +
    `${rw ? ` Routine: ${rw}.` : ""}${st?.stopped ? ` Routine stopped by the fight (was: ${st.stopped}).` : ""}` +
    `${st?.stay ? ` Waits here (a hireling: "follows <employer>" to follow again).` : ""}`;
}
// named people who left a map (NPC movement Build 2, #24; npc.js rememberLeaving): their last known line
const PEOPLE = "dmHelperPeople";
function personText(p) {
  try { const f = globalThis.MalusNPC?.personLine; if (typeof f === "function") return f(p); } catch (e) { /* below */ }
  return `${p.name}: left "${p.scene}"${p.way ? ` by ${p.way}` : ""}${p.doing ? `; doing ${p.doing}` : ""}${p.next ? `; next ${p.next}` : ""}`;
}
function watchText(w) {
  const sc = w.sceneName ? ` on "${w.sceneName}"` : "";
  const what = {
    area: () => `a token enters region "${w.regionName}"${sc}`,
    door: () => `door "${w.doorLabel}" ${w.on === "any" ? "changes" : "opens"}${sc}`,
    near: () => `within ${w.within} yd of ${w.token}${w.los ? " with line of sight" : ""}${sc}`,
    vital: () => `${w.actor}'s ${w.field} ${w.atOrBelow !== undefined ? `at or below ${w.atOrBelow}` : `at or above ${w.atOrAbove}`}`,
    condition: () => `${w.actor} gains ${w.match}`,
    item: () => `${w.actor} ${w.lost ? "loses" : "gains"} ${w.match}`,
  }[w.kind]?.() ?? w.kind;
  const state = w.once !== false ? (w.spent ? `spent ${new Date(w.spentAt ?? 0).toLocaleTimeString()}` : "armed, once")
    : `armed, repeats (cooldown ${w.cooldown ?? 5} min${w.fired ? `, fired ${w.fired}x` : ""})`;
  const who = ["area", "near"].includes(w.kind) ? `, who: ${w.who ?? "pcs"}` : "";
  return `${w.id} "${w.label}" [${state}]: ${what}${who}${w.mine ? ", yours to tell (mine)" : ""}. Note: ${w.note || "(none)"}`;
}

const brief = (h, i) => `${i + 1}. ${h.name} (${h.gender === "male" ? "m" : "f"}), ${h.profile}, ${askText(h)}` +
  `${h.actorId ? " [actor built]" : ""}\n   Template: ${h.template}\n   Looks: ${h.physical}\n   Work ethic: ${h.work}\n   Manner: ${h.personality}`;
const pageHtml = rec => `<p><em>${rec.size}</em>. Rolled by DM Helper with the Up in Arms hireling tables. GM only.</p>` +
  (rec.hirelings.map((h, i) => `<h3>${i + 1}. ${h.name}, ${h.profile}</h3><p>${askText(h).replace(/^asks/, "Asks")}; Status ${h.status}.</p>` +
    `<ul><li>Template: ${h.template}</li><li>Physical quirk: ${h.physical}</li><li>Work ethic: ${h.work}</li><li>Personality: ${h.personality}</li></ul>`).join("")
    || "<p>Nobody for hire.</p>");

// ---------- scene soundscapes (soundscape.js in malus-narrator does the playing) ----------
async function soundscape(args, timeout) {
  let mod;
  try { mod = await import("/modules/malus-narrator/soundscape.js"); } catch (e) { return null; }
  return mod.request(args, timeout);
}

// ---------- records (2026-11-18, the video series findings): open accounts, who has a skill, what is due ----------
// Open accounts live on the "DM Helper" journal (flag world.dmHelperAccounts = {seq, list}). Each entry's
// text is written as the party knows it; its note is for the DM alone and is never shown anywhere.
// The player-visible "Party ledger" journal is rebuilt from the open entries that are not hidden.
const ACC_FLAG = "dmHelperAccounts";
const ACC_KINDS = ["promise", "debt", "reward", "carried", "stash", "banked", "held", "reminder"];
const ACC_TITLE = {
  promise: "Promises and deals", debt: "Debts", reward: "Rewards offered", carried: "Who carries what",
  stash: "Left somewhere safe", banked: "Still to land", held: "Held for a player who is away", reminder: "Reminders (DM only)",
};
const LEDGER = sbName("Party ledger");
const OBS = 2, OWN = 3;                                    // CONST.DOCUMENT_OWNERSHIP_LEVELS OBSERVER / OWNER
const accOf = j => { const s = j?.getFlag("world", ACC_FLAG); return s && Array.isArray(s.list) ? s : { seq: 0, list: [] }; };
const isOpen = e => e.state !== "closed";
// The party, read from Foundry through malus-narrator's party.js when it is there (who plays whom is never in code).
let PARTY = null;
try { PARTY = await import("/modules/malus-narrator/party.js"); } catch (e) { PARTY = null; }
const isTut = x => !!x?.getFlag?.("world", "tutorialCopy") || / \(tutorial\)$/i.test(x?.name ?? "");
const pcTest = x => (PARTY?.isPC ? PARTY.isPC(x) : isPC(x));
// the PCs to report on: this space's PCs (the campaign's, or in the sandbox the "(Tutorial)" copies; tutorial: true
// or false still picks one side), or the actors named
function partyActors(opts = {}) {
  const names = [].concat(opts.actors ?? opts.actor ?? []).filter(Boolean);
  if (names.length) return names.map(n => findActor(n)).filter(Boolean);
  const tut = opts.tutorial === undefined || opts.tutorial === null ? SANDBOX : !!opts.tutorial;
  if (tut && PARTY?.tutorialRunning?.()) return PARTY.claimedCopies();   // the guided tutorial: the characters claimed (#101)
  return game.actors.filter(x => x.type === "character" && pcTest(x) && isTut(x) === tut);
}
function findActor(name) {
  const n = lc(name);
  if (!n) return null;
  const all = game.actors.contents ?? [...game.actors];
  return game.actors.get?.(name) ?? all.find(x => lc(x.name) === n) ?? all.find(x => lc(x.name).startsWith(n) && !/^['\u2019]s /.test(lc(x.name).slice(n.length)))   // (Mina's Pegasus is not Mina)
    ?? all.find(x => lc(x.name).split(/\s+/)[0] === n.split(/\s+/)[0]) ?? null;
}
const firstName = s => String(s ?? "").split(/\s+/)[0];
function isHere(actor) {
  const claim = PARTY?.claimUserOf?.(actor);              // the guided tutorial (#101): who claimed it, the GM window too
  if (claim) return !!claim.active;
  const ps = game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
  if (ps.some(u => u.active)) return true;
  const gmp = PARTY?.gmPC?.();
  const base = isTut(actor) ? game.actors.get(actor.getFlag?.("world", "tutorialOf")) ?? actor : actor;   // a sandbox copy: its PC's player
  return !!gmp && gmp.id === base.id && game.users.some(u => u.isGM && u.active && u.name !== "Claude");
}
const itemsOf = (actor, type) => (actor?.itemTypes?.[type] ?? (actor?.items?.filter?.(i => i.type === type) ?? []));
const dueWord = (d, now) => d === now ? "due today" : d > now ? `due in ${d - now} day${d - now === 1 ? "" : "s"} (${dateText(d)})` : `OVERDUE ${now - d} day${now - d === 1 ? "" : "s"} (was ${dateText(d)})`;

function accWho(e) {
  const pc = e.pc ? firstName(e.pc) : null;
  if (e.kind === "promise") return e.who ? (e.dir === "npc" ? `${e.who} promised` : `promised to ${e.who}${pc ? ` by ${pc}` : ""}`) : "";
  if (e.kind === "debt") return e.dir === "owed-to-party" ? `${e.who ?? "someone"} owes ${pc ?? "the party"}` : `${pc ?? "the party"} owes ${e.who ?? "someone"}`;
  if (e.kind === "reward") return e.who ? `offered by ${e.who}` : "";
  if (e.kind === "carried") return e.pc ? `carried by ${e.pc}` : e.who ? `handed to ${e.who}` : "with nobody";
  if (e.kind === "stash") return [e.where && `at ${e.where}`, pc && `${pc}'s`].filter(Boolean).join(", ");
  if (e.kind === "banked") return e.lands ? `lands: ${e.lands}` : "";
  if (e.kind === "held") return pc ? `for ${pc}` : "";
  if (e.kind === "reminder") return pc ? `for ${pc}` : "";
  return "";
}
function accLine(e, now, { dm = true } = {}) {
  const bits = [e.text];
  const w = accWho(e); if (w) bits.push(w);
  if (e.kind === "carried" && e.item && lc(e.item) !== lc(e.text)) bits.push(`item "${e.item}"`);
  if (e.amount) bits.push(coin(e.amount));
  if (e.result) bits.push(`result: ${e.result}`);
  if (Number.isFinite(e.due)) bits.push(dm ? dueWord(e.due, now) : `by ${dateText(e.due)}`);
  if (dm && e.taint) bits.push("TAINTED: Corruption exposure, Core pp. 182-183");
  if (dm && e.hidden && !["held", "reminder"].includes(e.kind)) bits.push("hidden from players");
  if (dm && e.note) bits.push(`DM note: ${e.note}`);
  if (!isOpen(e)) bits.push(`closed ${dateText(e.closed ?? now)}: ${e.outcome ?? "settled"}`);
  return `${dm ? `${e.id} ` : ""}${bits.join("; ")}`;
}
// Where is a carried thing really? Report only; nothing is ever moved by this.
function holderCheck(e) {
  if (e.kind !== "carried" || !isOpen(e) || !e.item) return "";
  const has = x => (x?.items ?? []).find(i => lc(i.name) === lc(e.item) || lc(i.name).startsWith(lc(e.item)));
  const holder = e.pc ? findActor(e.pc) : null;
  if (holder && has(holder)) return "";
  const hired = game.actors.filter(x => lc(x.folder?.name) === "hirelings");
  const tut = holder ? isTut(holder) : false;                // a tutorial copy's things are looked for on the other copies
  const elsewhere = [...game.actors.filter(x => x.type === "character" && !x.getFlag?.("world", "fallen") && isTut(x) === tut), ...hired].find(x => x.id !== holder?.id && has(x));
  if (elsewhere) return `now on ${elsewhere.name}'s sheet: run accounts {op: "give", id: "${e.id}", to: "${elsewhere.name}"}`;
  return holder ? `NOT on ${holder.name}'s sheet or anyone else's` : "on no sheet";
}
// The day engine's part: the day before, on the day, and once the day after a due date.
function accountDay(e, d) {
  if (!isOpen(e) || !Number.isFinite(e.due)) return [];
  const label = `${e.kind}, ${e.text}${accWho(e) ? ` (${accWho(e)})` : ""} [${e.id}]`;
  if (d === e.due - 1) return [`Tomorrow (${dateText(e.due)}): ${label}.`];
  if (d === e.due) return [`Due today (${dateText(d)}): ${label}.`];
  if (d === e.due + 1) {
    if (e.kind === "reminder") { e.state = "closed"; e.outcome = "lapsed"; e.closed = d; return [`Lapsed: ${label}.`]; }
    if (e.overdueSaid) return [];
    e.overdueSaid = true;
    return [`Now overdue (since ${dateText(e.due)}): ${label}. Decide what ${e.who ?? "the other side"} does about it.`];
  }
  return [];
}
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function playerJournal(name, ownership, folder) {
  if (SANDBOX && !folder) folder = await notesFolder();      // every sandbox player journal goes in the "Sandbox" folder
  let j = game.journal.getName(name);
  // a sandbox page carries the sandbox flag: a sandbox rebuild deletes only flagged documents
  if (!j) j = await JournalEntry.create({ name, ownership, ...(folder ? { folder: folder.id } : {}), ...(SANDBOX ? { flags: { world: { sandbox: true } } } : {}) });
  else if (ownership && JSON.stringify(j.ownership) !== JSON.stringify({ ...j.ownership, ...ownership })) await j.update({ ownership: { ...j.ownership, ...ownership } });
  return j;
}
async function setPageHtml(j, title, html) {
  const p = j.pages?.find?.(x => x.name === title);
  if (p) await p.update({ "text.content": html });
  else await j.createEmbeddedDocuments("JournalEntryPage", [{ name: title, type: "text", text: { content: html, format: 1 } }]);
}
async function ledgerPage(store) {
  const now = today();
  const shown = store.list.filter(e => !e.hidden && !["held", "reminder"].includes(e.kind));
  const groups = [["Promises and deals", ["promise"]], ["Debts and rewards", ["debt", "reward"]], ["Who carries what", ["carried"]],
    ["Left somewhere safe", ["stash"]], ["Still to land", ["banked"]]];
  let html = `<p><em>Kept by the DM. What the party has promised, owes, is owed, carries and has left somewhere.</em></p>`;
  for (const [title, kinds] of groups) {
    const rows = shown.filter(e => isOpen(e) && kinds.includes(e.kind));
    html += `<h3>${title}</h3>` + (rows.length ? `<ul>${rows.map(e => `<li>${esc(accLine(e, now, { dm: false }))}</li>`).join("")}</ul>` : "<p>Nothing.</p>");
  }
  const closed = shown.filter(e => !isOpen(e)).sort((x, y) => (y.closedAt ?? 0) - (x.closedAt ?? 0)).slice(0, 5);
  if (closed.length) html += `<h3>Recently settled</h3><ul>${closed.map(e => `<li>${esc(accLine(e, now, { dm: false }))}</li>`).join("")}</ul>`;
  const j = await playerJournal(LEDGER, { default: OBS });
  await setPageHtml(j, "Ledger", html);
}
async function accSave(j, store) {
  await j.update({ [`flags.world.${ACC_FLAG}`]: store });
  try { await ledgerPage(store); } catch (e) { /* the ledger page is a convenience; the record is the flag */ }
}
function dueDay(a, now) {
  if (a.inDays !== undefined && a.inDays !== null && a.inDays !== "") { const n = Number(a.inDays); return Number.isFinite(n) ? now + Math.round(n) : NaN; }
  if (a.by) { const d = parseDate(a.by); return d === null ? NaN : d; }
  return undefined;
}
function accountsDueWithin(j, from, to) {
  return accOf(j).list.filter(e => isOpen(e) && Number.isFinite(e.due) && e.due > from && e.due <= to)
    .sort((x, y) => x.due - y.due).map(e => `${dateText(e.due)}: ${e.kind}, ${e.text}${accWho(e) ? ` (${accWho(e)})` : ""} [${e.id}]`);
}
function accountsStatus(j, now) {
  const open = accOf(j).list.filter(isOpen);
  if (!open.length) return ["Open accounts: none."];
  const n = {}; for (const e of open) n[e.kind] = (n[e.kind] ?? 0) + 1;
  const out = [`Open accounts: ${ACC_KINDS.filter(k => n[k]).map(k => `${n[k]} ${k}`).join(", ")} (accounts {op: "list"}).`];
  const soon = open.filter(e => Number.isFinite(e.due) && e.due <= now + 3).sort((x, y) => x.due - y.due);
  for (const e of soon.slice(0, 3)) out.push(`- ${e.id} ${e.kind}: ${e.text}, ${dueWord(e.due, now)}.`);
  const car = open.filter(e => e.kind === "carried");
  if (car.length) out.push("- Carried: " + car.slice(0, 4).map(e => { const h = holderCheck(e); return `${e.item ?? e.text} (${e.pc ? firstName(e.pc) : e.who ?? "nobody"}${e.taint ? ", tainted" : ""}${h ? `; ${h}` : ""})`; }).join("; ") + ".");
  return out.slice(0, 5);
}

// ---------- what is due (conditions, wounds, injuries, timed effects, Corruption, reminders) ----------
function effectDuration(e) {
  const d = e.duration;
  if (!d || d.type === "none") return "";
  if (d.label && !/^none$/i.test(d.label)) return String(d.label);
  if (Number.isFinite(d.remaining) && d.remaining > 0) return d.type === "turns" ? `${d.remaining} rounds left` : `${Math.round(d.remaining / (DAYS.sph || 3600))} h left`;
  return "";
}
function dueParts(actor, j, { basic = true } = {}) {
  const out = [];
  if (basic) {
    for (const e of actor.effects ?? []) {
      if (e.disabled) continue;
      const cond = (e.statuses?.size ?? 0) > 0 || e.isCondition;
      const v = Number(e.conditionValue ?? e.system?.condition?.value ?? 0);
      const dur = effectDuration(e);
      if (cond) out.push(`${e.name}${v > 1 ? ` ${v}` : ""}${dur ? ` (${dur})` : ""}`);
    }
    const w = actor.system?.status?.wounds;
    if (w && Number(w.value) < Number(w.max)) out.push(`Wounds ${w.value}/${w.max}`);
  }
  for (const e of actor.effects ?? []) {                     // blessings, spells, potions: anything timed that isn't a condition
    if (e.disabled || (e.statuses?.size ?? 0) > 0 || e.isCondition) continue;
    const dur = effectDuration(e);
    if (dur) out.push(`${e.name} (${dur})`);
  }
  for (const t of ["critical", "injury", "disease"]) {
    for (const i of itemsOf(actor, t)) {
      const s = i.system ?? {};
      const unit = s.duration?.unit || (t === "injury" ? "days" : "");   // injury items have no unit field: days
      const dur = s.duration?.value ? `${s.duration.value}${unit ? ` ${unit}` : ""}${s.duration.active === false ? ", not started" : ""}` : "";
      const inc = t === "disease" && s.incubation?.value ? `incubation ${s.incubation.value}${s.incubation.unit ? ` ${s.incubation.unit}` : ""}` : "";
      const where = s.location?.value ? ` (${s.location.value})` : "";
      out.push(`${t === "critical" ? "Critical Wound" : t === "injury" ? "Injury" : "Disease"}: ${i.name}${where}${[dur, inc].filter(Boolean).length ? `, ${[dur, inc].filter(Boolean).join(", ")}` : ""}`);
    }
  }
  const st = actor.system?.status ?? {}, ch = actor.system?.characteristics ?? {};
  const cor = Number(st.corruption?.value ?? 0);
  if (cor > 0) {
    const th = Number(ch.wp?.bonus ?? 0) + Number(ch.t?.bonus ?? 0);
    out.push(`Corruption ${cor} of ${th}${cor > th ? " (OVER: Challenging Endurance test or mutate, Core p. 183)" : ""}`);
  }
  try { const fd = globalThis.MalusFood?.dueText?.(actor); if (fd) out.push(fd); } catch (e) { /* food and water not loaded */ }
  // Wounds the book holds back, a rest roll offered, a day's care given (#94; sick.js)
  try { const sk = globalThis.MalusSick?.dueText?.(actor); if (sk) out.push(sk); } catch (e) { /* sick.js not loaded */ }
  // failed drinking Tests, Stinking Drunk, when it wears off, a hangover (#182; drunk.js)
  try { const dr = globalThis.MalusDrunk?.dueText?.(actor); if (dr) out.push(dr); } catch (e) { /* drunk.js not loaded */ }
  // mutations against the two limits, and a PC whose player took the one that breaks a limit (#82; fallen.js)
  try { const mt = globalThis.MalusFallen?.dueText?.(actor); if (mt) out.push(mt); } catch (e) { /* fallen.js not loaded */ }
  const now = today();
  for (const e of accOf(j).list.filter(x => isOpen(x) && x.pc && findActor(x.pc)?.id === actor.id)) {
    if (e.kind === "reminder") out.push(`Reminder: ${e.text}${Number.isFinite(e.due) ? `, ${dueWord(e.due, now)}` : ""} [${e.id}]`);
    if (e.kind === "carried" && e.taint) out.push(`Carrying ${e.item ?? e.text}: Corruption exposure applies, Core pp. 182-183 [${e.id}]`);
  }
  return out;
}
function hirelingActors(j) {
  return (j?.getFlag("world", "dmHelperLedger") ?? []).filter(h => h.status === "employed")
    .map(h => (h.actorId && game.actors.get(h.actorId)) || findActor(h.name)).filter(Boolean);
}
// slow mail (issue #183): the letters on the way live on this space's journal (flag world.dmHelperMail); mail.js moves them.
// handed: has the party that paper in hand already (its journal, which a paper still to come has not got; handouts.js)
function mailCtx(j, now = game.time.worldTime) {
  const handed = paper => { const f = game.journal.find(x => x.getFlag("world", "handout")?.id === `${SANDBOX ? "sandbox-" : ""}${paper}`)?.getFlag("world", "handout"); return !!f && !f.gone; };
  return { sandbox: SANDBOX, bridgeJSON, now, hour: DAYS.sph, dayOf, dateText, travel: globalThis.MalusTravel, handed,
    load: () => foundry.utils.deepClone(j?.getFlag?.("world", "dmHelperMail") ?? null), save: box => j.update({ "flags.world.dmHelperMail": box }) };
}
// shopping (#95) and prices that move (#215): the day, the map's place with its record (place {name, size}), a PC's Status, the
// PCs, and whether food is being counted (they are where none is sold)
function townCtx(j, place = null, now = game.time.worldTime) {
  const placeName = String(place ?? playersScene()?.name ?? "").trim() || null, rec = placeName ? pageFor(j, placeName)?.getFlag("world", "dmHelper") : null;
  return { today: dayOf(now), dateText: dateText(dayOf(now)), dayText: dateText, placeName, placeKnown: !!rec, placeSize: rec?.size ?? null, statusOf,
    pcs: partyActors({}), wild: !!j?.getFlag?.("world", "dmHelperFood")?.on };
}
// food and water (issue #80): who food.js counts in this space, and the calendar's day
function foodCtx(j) {
  const ledger = (j?.getFlag("world", "dmHelperLedger") ?? []).filter(h => h.status === "employed");
  const hirelings = ledger.map(h => ({ actor: (h.actorId && game.actors.get(h.actorId)) || findActor(h.name), employer: h.employer ? findCharacter(h.employer) : null }))
    .filter(x => x.actor).map(x => ({ actor: x.actor, employer: x.employer ?? x.actor }));
  return { pcs: partyActors({}), here: isHere, hirelings, S: DAYS.S, off: DAYS.off, sph: DAYS.sph, spm: DAYS.spm, now: game.time.worldTime, dateOf: t => dateText(dayOf(t)) };
}
function dueLines(j, opts = {}) {
  const out = [];
  for (const x of [...partyActors(opts), ...(opts.actors ? [] : hirelingActors(j))]) {
    const p = dueParts(x, j, opts);
    if (p.length) out.push(`- ${x.name}: ${p.join("; ")}.`);
  }
  return out;
}

// ---------- who has a skill ----------
const CHAR_NAME = { ws: "WS", bs: "BS", s: "S", t: "T", i: "I", ag: "Ag", dex: "Dex", int: "Int", wp: "WP", fel: "Fel" };
function skillReport(actor, want) {
  const skills = itemsOf(actor, "skill");
  const w = lc(want), base = w.replace(/\s*\(.*$/, "");
  const grouped = !w.includes("(");
  let hits = skills.filter(s => lc(s.name) === w);
  if (!hits.length && grouped) hits = skills.filter(s => lc(s.name).startsWith(`${base} (`));
  const target = s => {
    const t = Number(s.system?.total?.value);
    if (Number.isFinite(t) && t > 0) return t;
    const c = actor.system?.characteristics?.[s.system?.characteristic?.value]?.value ?? 0;
    return Number(c) + Number(s.system?.advances?.value ?? 0);
  };
  const parts = hits.map(s => {
    const adv = Number(s.system?.advances?.value ?? 0);
    const advanced = s.system?.advanced?.value === "adv";
    if (!adv && advanced) return `${s.name}: cannot roll (Advanced, no advances)`;
    return `${s.name} ${target(s)}${adv ? ` (${adv} advances)` : " (untrained)"}`;
  });
  if (!hits.length) {
    const sib = skills.find(s => lc(s.name).startsWith(`${base} (`) || lc(s.name) === base);
    const ck = sib?.system?.characteristic?.value;
    if (sib && sib.system?.advanced?.value !== "adv" && ck) parts.push(`${want}: untrained, tests on ${CHAR_NAME[ck] ?? ck} ${actor.system?.characteristics?.[ck]?.value ?? "?"}`);
    else parts.push(`${want}: cannot roll (not on the sheet; an Advanced skill can't be tested untrained)`);
  }
  const tal = itemsOf(actor, "talent").filter(t => lc(t.system?.tests?.value ?? "").includes(base))
    .map(t => `${t.name}${Number(t.system?.advances?.value ?? 1) > 1 ? ` x${t.system.advances.value}` : ""}`);
  if (tal.length) parts.push(`talents: ${tal.join(", ")}`);
  const trained = hits.some(s => Number(s.system?.advances?.value ?? 0) > 0);
  return { text: parts.join("; "), trained };
}

// ---------- sheet check (reports only) ----------
const SIZE_MULT = { tny: 0, ltl: 0, sml: 1, avg: 1, lrg: 2, enor: 4, mnst: 8 };
const SIZE_NAME = { tny: "Tiny", ltl: "Little", sml: "Small", avg: "Average", lrg: "Large", enor: "Enormous", mnst: "Monstrous" };
function woundsByBook(actor) {
  const ch = actor.system?.characteristics ?? {};
  const SB = Number(ch.s?.bonus ?? 0), TB = Number(ch.t?.bonus ?? 0), WPB = Number(ch.wp?.bonus ?? 0);
  const size = actor.system?.details?.size?.value ?? "avg";
  let w;
  if (size === "tny") w = 1;
  else if (size === "ltl") w = TB;
  else if (size === "sml") w = 2 * TB + WPB;
  else w = (SB + 2 * TB + WPB) * (SIZE_MULT[size] ?? 1);
  const hardy = itemsOf(actor, "talent").filter(t => lc(t.name) === "hardy").reduce((s, t) => s + Number(t.system?.advances?.value ?? 1), 0);
  return { w: w + hardy * TB, size, hardy };
}
function autoWounds(actor) {
  const v = actor.system?.autoCalc?.wounds ?? actor.flags?.autoCalcWounds ?? actor.getFlag?.("wfrp4e", "autoCalcWounds");
  return v === undefined ? null : !!v;
}
function sheetCheck(actor) {
  const issues = [], st = actor.system?.status ?? {}, det = actor.system?.details ?? {};
  const { w, size, hardy } = woundsByBook(actor);
  const max = Number(st.wounds?.max);
  const auto = autoWounds(actor);
  if (Number.isFinite(max) && max !== w) issues.push(`Wounds max ${max}, the Core formula gives ${w} (${SIZE_NAME[size] ?? size}${hardy ? `, Hardy x${hardy}` : ""})${auto === false ? "; automatic Wounds is OFF on this sheet" : ""}`);
  if (size !== "avg" && actor.system?.details?.species?.value && !/halfling|gnome|ogre/i.test(actor.system.details.species.value)) issues.push(`size is ${SIZE_NAME[size] ?? size}: check it is meant`);
  const mv = det.move ?? {};
  const m = Number(mv.value);
  if (Number.isFinite(m) && mv.walk !== undefined && (Number(mv.walk) !== 2 * m || Number(mv.run) !== 4 * m)) issues.push(`Move ${m} but Walk ${mv.walk} / Run ${mv.run} (should be ${2 * m} / ${4 * m})`);
  const enc = st.encumbrance ?? {};
  if (Number(enc.current) > Number(enc.max)) issues.push(`encumbrance ${enc.current} of ${enc.max}: over the limit (Core p. 293)`);
  if (!Number.isFinite(Number(enc.current))) {
    const blank = (actor.items ?? []).filter(i => i.system?.encumbrance !== undefined && !Number.isFinite(Number(i.system.encumbrance?.value ?? i.system.encumbrance)))
      .map(i => i.name);
    issues.push(`encumbrance can't be counted (${enc.current})${blank.length ? `: no weight set on ${blank.join(", ")}` : ""}`);
  }
  const xp = det.experience ?? {};
  if (xp.total !== undefined && Number(xp.total) - Number(xp.spent ?? 0) !== Number(xp.current ?? Number(xp.total) - Number(xp.spent ?? 0))) issues.push(`XP total ${xp.total} - spent ${xp.spent} is not current ${xp.current}`);
  if (Number(xp.total ?? 0) - Number(xp.spent ?? 0) < 0) issues.push(`more XP spent (${xp.spent}) than earned (${xp.total})`);
  if (Number(st.fortune?.value) > Number(st.fate?.value)) issues.push(`Fortune ${st.fortune.value} is above Fate ${st.fate.value}`);
  if (Number(st.resolve?.value) > Number(st.resilience?.value)) issues.push(`Resolve ${st.resolve.value} is above Resilience ${st.resilience.value}`);
  return `- ${actor.name}: ${issues.length ? issues.join("; ") : "ok"} (Wounds ${st.wounds?.value ?? "?"}/${st.wounds?.max ?? "?"}, Move ${m || "?"}, enc ${enc.current ?? "?"}/${enc.max ?? "?"}, XP ${xp.current ?? "?"} unspent).`;
}

// ---------- player pages: notes journals, written pages, places you know ----------
const NOTES_FOLDER = SANDBOX ? "Sandbox" : "Player notes";
async function notesFolder() {
  return game.folders?.find?.(f => f.type === "JournalEntry" && f.name === NOTES_FOLDER)
    ?? await Folder.create({ name: NOTES_FOLDER, type: "JournalEntry" });
}
const GEO_FLAG = "dmHelperGeo";
async function geoPage(geo) {
  const names = Object.keys(geo.places).sort((x, y) => x.localeCompare(y));
  const html = `<p><em>Places the party knows of, and days of travel between them. Kept by the DM.</em></p>` + (names.length ? `<ul>${names.map(n => {
    const p = geo.places[n];
    const links = Object.entries(p.links ?? {}).map(([to, l]) => `${esc(to)}: ${l.days} day${Number(l.days) === 1 ? "" : "s"}${l.by ? ` by ${esc(l.by)}` : ""}`);
    return `<li><strong>${esc(n)}</strong>${p.note ? `: ${esc(p.note)}` : ""}${links.length ? `<br>${links.join("; ")}` : ""}</li>`;
  }).join("")}</ul>` : "<p>None yet.</p>");
  const j = await playerJournal(sbName("Places you know"), { default: OBS }, await notesFolder());
  await setPageHtml(j, "Places", html);
}

// ---------- travel stages and downtime (2026-11-18): the Enemy in Shadows Travel rules, Core Between Adventures ----------
// Tables are found by their WFRP4e key first (the system's own table lookup, world copies first), then by name.
async function tableBy(key, names = []) {
  try {
    const t = await game.wfrp4e?.tables?.findTable?.(key);
    if (t) return t;
  } catch (e) { /* fall through */ }
  const isKey = x => x?.getFlag?.("wfrp4e", "key") === key || x?.flags?.wfrp4e?.key === key;
  const w = game.tables.find?.(isKey) ?? names.map(n => game.tables.getName(n)).find(Boolean);
  if (w) return w;
  for (const pack of game.packs.filter?.(p => p.documentName === "RollTable") ?? []) {
    const idx = await pack.getIndex({ fields: ["flags.wfrp4e.key"] });
    const e = idx.find(x => x.flags?.wfrp4e?.key === key) ?? idx.find(x => names.some(n => lc(n) === lc(x.name)));
    if (e) return await pack.getDocument(e._id);
  }
  return null;
}
// Roll a table, or read it at a given result (a player's die). Returns {total, text} or null.
// a result's words. A link with no label reads as what it links to: the linked document's name, else the result's own
// name (the Enemy in Shadows Companion's Riding Mishaps results are links; mounts #111, PC run 1), never a bare uuid
function resultWords(r) {
  const named = s => String(s ?? "").replace(/@UUID\[([^\]]*)\](?!\{)/g, (m, u) => {
    try { const d = globalThis.fromUuidSync?.(u); if (d?.name) return d.name; } catch (e) { /* not loaded */ }
    return String(r.name ?? "").trim() || u;
  });
  return strip(named(r.description || r.text || r.name));
}
async function rollOn(t, forced) {
  if (!t || !Array.isArray(t.results?.contents ?? t.results)) return null;
  if (Number.isFinite(Number(forced)) && forced !== null && forced !== "") {
    const n = Number(forced);
    const res = t.getResultsForRoll ? t.getResultsForRoll(n) : t.results.filter(r => n >= r.range[0] && n <= r.range[1]);
    return { total: n, text: res.map(resultWords).join("; ") || "(no result for that number)" };
  }
  const d = await t.roll();
  return { total: d.roll?.total, text: d.results.map(resultWords).join("; ") };
}
// ---------- any roll table by name (GM guide reread, issue #87; brief briefs/gm-guide-reread.md, section 4) ----------
// table {name, roll?, mod?, from?, all?} | {find}. Looks up world tables by name (case, dashes and apostrophes ignored),
// then by wfrp4e key, then the RollTable compendium packs, so a module bought later needs no new code. It reads the
// result off the table and changes nothing: no chat card, no result marked drawn, no document made. The DM tells it.
const tnorm = s => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[‐-―−]/g, "-")
  .replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"').replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
function folderPath(t) {
  const out = [];
  for (let f = t.folder, i = 0; f && i < 8; f = f.folder, i++) out.unshift(f.name);
  return out;
}
function worldEntry(t) {
  const fp = folderPath(t), scopes = Object.keys(t.flags ?? {}).filter(s => s !== "core" && s !== "wfrp4e");
  const st = t._stats ?? {};
  return { name: t.name, key: t.flags?.wfrp4e?.key ?? null, where: "world", src: fp[0] ?? scopes[0] ?? "world",
    hay: tnorm([...fp, ...scopes, st.compendiumSource ?? "", st.exportSource?.worldId ?? ""].join(" ")), formula: t.formula, get: async () => t };
}
async function tableCatalog() {
  const world = (game.tables?.contents ?? []).map(worldEntry), packs = [];
  for (const pack of game.packs?.filter?.(p => p.documentName === "RollTable") ?? []) {
    let idx = [];
    try { idx = await pack.getIndex({ fields: ["flags.wfrp4e.key", "formula"] }); } catch (e) { continue; }
    const label = pack.metadata?.label ?? pack.collection;
    for (const e of idx) packs.push({ name: e.name, key: e.flags?.wfrp4e?.key ?? null, where: "pack", src: `${label} (pack ${pack.collection})`,
      hay: tnorm(`${pack.collection} ${label}`), formula: e.formula, get: () => pack.getDocument(e._id) });
  }
  return { world, packs };
}
// world by name, world by key, packs by name, packs by key: the first tier that has any answers
function tableTiers(cat, name, from) {
  const n = tnorm(name), f = from ? tnorm(from) : null;
  const keep = list => (f ? list.filter(e => e.hay.includes(f) || tnorm(e.src).includes(f)) : list);
  for (const [list, by] of [[cat.world, "name"], [cat.world, "key"], [cat.packs, "name"], [cat.packs, "key"]]) {
    const hit = keep(list.filter(e => (by === "name" ? tnorm(e.name) === n : e.key && tnorm(e.key) === n)));
    if (hit.length) return hit;
  }
  return [];
}
const dieOf = e => e.formula || "?";
const tableLine = e => `"${e.name}" (${dieOf(e)}; ${e.src})`;
function resultText(r) {
  const name = String(r.name ?? "").trim(), desc = strip(r.description || r.text || "");
  let s = !desc ? name : !name || tnorm(desc).startsWith(tnorm(name)) ? desc : `${name}: ${desc}`;
  const u = String(r.documentUuid ?? "");
  if (u && !/RollTable/.test(u)) {
    const parts = u.split("."), kind = parts.at(-2) ?? "document";
    const where = parts[0] === "Compendium" ? `pack ${parts[1]}.${parts[2]}` : "the world";
    s += ` [${/^[aeiou]/i.test(kind) ? "an" : "a"} ${kind} in ${where}]`;
  }
  return s || "(the result has no text)";
}
// a result that is another table: a document result pointing at a RollTable, or a result whose whole text is one table link
async function linkedTable(r, cat) {
  const u = String(r.documentUuid ?? "");
  if (/RollTable/.test(u)) { try { return await fromUuid(u); } catch (e) { return null; } }
  const m = /^\s*(?:<p>)?\s*@(?:Table\[([^\]]+)\]|UUID\[([^\]]*RollTable[^\]]*)\])(?:\{[^}]*\})?\s*(?:<\/p>)?\s*$/.exec(String(r.description ?? ""));
  if (!m) return null;
  if (m[2]) { try { return await fromUuid(m[2]); } catch (e) { return null; } }
  try { const t = await game.wfrp4e?.tables?.findTable?.(m[1]); if (t) return t; } catch (e) { /* fall through */ }
  const hit = tableTiers(cat, m[1]);
  return hit.length ? await hit[0].get() : null;
}
async function drawTableLines(t, a, cat, depth = 0) {
  const results = t?.results?.contents ?? t?.results ?? [];
  if (!results.length) return [`"${t?.name}": the table has no results.`];
  const lo = Math.min(...results.map(r => r.range[0])), hi = Math.max(...results.map(r => r.range[1]));
  const formula = String(t.formula || `1d${hi}`);
  const fed = depth === 0 && a.roll !== undefined && a.roll !== null && a.roll !== "";
  if (fed && !Number.isFinite(Number(a.roll))) return [`roll: must be a number (got "${a.roll}").`];
  if (!fed && /@/.test(formula)) return [`"${t.name}" rolls ${formula}, which needs a number from a sheet: roll it by the book and give roll: N.`];
  const die = fed ? Number(a.roll) : (await new Roll(formula).evaluate()).total;
  const mod = depth === 0 ? Number(a.mod ?? 0) || 0 : 0;
  const total = die + mod, at = Math.min(hi, Math.max(lo, total));
  const res = results.filter(r => at >= r.range[0] && at <= r.range[1]);
  const how = `${fed ? "the player's roll" : "rolled"} ${die}${mod ? ` ${mod > 0 ? "+" : "-"} ${Math.abs(mod)} = ${total}` : ""}` +
    (at !== total ? `, past the ${total > hi ? "top" : "bottom"}: read at ${at}` : "");
  const lines = [`${"  ".repeat(depth)}${t.name} (${formula}, ${how}): ${res.map(resultText).join("; ") || "(no result at that number)"}`];
  for (const r of res) {
    const next = await linkedTable(r, cat);
    if (!next) continue;
    if (depth >= 2) { lines.push(`${"  ".repeat(depth + 1)}It points at "${next.name}": three deep already, draw it with its own call if needed.`); continue; }
    lines.push(...await drawTableLines(next, a, cat, depth + 1));
  }
  return lines;
}
async function tableAction(a) {
  const cat = await tableCatalog();
  const all = [...cat.world, ...cat.packs];
  if (a.find !== undefined && a.name === undefined) {
    const words = tnorm(a.find).split(" ").filter(w => w && w !== "-");
    if (!words.length) return "table {find: \"<words>\"}: give some words of the name";
    const seen = new Set(), hits = [];
    for (const e of all) {
      if (!words.every(w => tnorm(e.name).includes(w) || (e.key && tnorm(e.key).includes(w)))) continue;
      const k = `${tnorm(e.name)}|${e.where}|${e.src}`;
      if (!seen.has(k)) { seen.add(k); hits.push(e); }
    }
    if (!hits.length) return `No roll table has "${a.find}" in its name (${cat.world.length} in the world, ${cat.packs.length} in packs). Try fewer words.`;
    const shown = hits.slice(0, 40);
    return `Tables with "${a.find}" (${hits.length}; nothing drawn):\n` + shown.map(e => `- ${tableLine(e)}${e.where === "pack" ? " [pack only]" : ""}`).join("\n") +
      (hits.length > shown.length ? `\n... and ${hits.length - shown.length} more: add words.` : "");
  }
  if (!a.name) return 'table {name: "<table name>", roll?, mod?, from?, all?} draws one result and changes nothing; {find: "<words>"} lists tables.';
  const hits = tableTiers(cat, a.name, a.from);
  if (hits.length > 1) {
    return `"${a.name}" is ${hits.length} tables; nothing drawn. Pick one with from: "<a word of its source>":\n` +
      hits.map(e => `- ${tableLine(e)}`).join("\n");
  }
  if (hits.length === 1) {
    const t = await hits[0].get();
    if (!t) return `"${a.name}" is listed in ${hits[0].src} but could not be read.`;
    let calm = "";                                   // a leader's week free of Animosity (nemesis traits, #98)
    try {
      const N = globalThis.MalusNemesis;
      if (N?.engine.isAnimosityTable({ key: t.flags?.wfrp4e?.key, name: t.name })) {
        const lines = N.engine.animosityLines(nemsOf(game.journal.getName(JOURNAL)), today(), dateText);
        if (lines.length) calm = lines.join("\n") + "\n";
      }
    } catch (e) { /* nemesis traits not loaded */ }
    return calm + (await drawTableLines(t, a, cat)).join("\n") + `\nSource: ${hits[0].src}. Nothing was changed: tell it in your own words, or keep it if it is the GM's secret.`;
  }
  // a set: tables whose names start with it
  const n = tnorm(a.name), f = a.from ? tnorm(a.from) : null;
  const starts = list => list.filter(e => tnorm(e.name).startsWith(n) && (!f || e.hay.includes(f) || tnorm(e.src).includes(f)));
  const set = starts(cat.world).length ? starts(cat.world) : starts(cat.packs);
  if (!set.length) {
    const words = n.split(" ").filter(w => w.length > 2 && w !== "table");
    const near = all.filter(e => words.some(w => tnorm(e.name).includes(w))).slice(0, 8);
    return `No roll table named "${a.name}"${a.from ? ` from "${a.from}"` : ""}.` + (near.length ? ` Near it: ${near.map(tableLine).join("; ")}.` : "") +
      " table {find: \"<words>\"} lists by words.";
  }
  if (!a.all) return `"${a.name}" is the start of ${set.length} tables; nothing drawn. Name one, or all: true draws one from each:\n` + set.map(e => `- ${tableLine(e)}`).join("\n");
  const out = [];
  for (const e of set) {
    const t = await e.get();
    out.push(...(t ? await drawTableLines(t, { ...a, roll: undefined }, cat) : [`"${e.name}" could not be read.`]));
  }
  return out.join("\n") + (a.roll !== undefined ? "\n(roll: is for one table; each of these was rolled.)" : "") +
    "\nNothing was changed: tell it in your own words, or keep it if it is the GM's secret.";
}
const moveOf = x => Number(x.system?.details?.move?.value ?? 4);
const ENDEAVOUR_SKILLS = ["Outdoor Survival", "Perception", "Gossip", "Heal", "Navigation"];
function statusOf(actor) {
  const s = actor.system?.details?.status ?? {};
  const tier = { b: "Brass", s: "Silver", g: "Gold" }[s.tier] ?? (/(brass|silver|gold)/i.exec(String(s.value ?? ""))?.[1] ?? null);
  const standing = Number(s.standing ?? /(\d+)/.exec(String(s.value ?? ""))?.[1] ?? 0);
  return tier ? { tier: tier[0].toUpperCase() + tier.slice(1).toLowerCase(), standing } : null;
}
function earningSkill(actor) {
  const car = itemsOf(actor, "career").find(c => c.system?.current?.value) ?? itemsOf(actor, "career").at(-1);
  if (!car) return null;
  const sk = car.system?.skills ?? [], inc = car.system?.incomeSkill ?? [];
  return (Array.isArray(inc) && inc.length ? inc.map(i => sk[i]).filter(Boolean) : []).join(" or ") || null;
}
// The Enemy in Shadows Weather results, each with its rule in one line (journal "Travel", Weather).
const WEATHER = [
  ["Blizzard", "visibility near zero, no faster than Walking, ranged weapons useless; each traveller a Challenging (+0) Endurance Test or Fatigued", "hard"],
  ["Downpour", "visibility near zero, -10 to all physical Tests, -20 ranged, exposed gunpowder ruined, the road a bog", "hard"],
  ["Snow", "visibility 150 ft, no faster than Walking; each traveller an Average (+20) Endurance Test or Fatigued", "soft"],
  ["Rain", "visibility 75 ft or less, -10 to ranged weapons", "soft"],
  ["Dry", "dust; Forage Endeavours at -10", null],
  ["Fair", "no weather hazards", null],
];
function weatherOf(text) {
  for (const w of WEATHER) if (new RegExp(`\\b${w[0]}\\b`, "i").test(text)) return w;
  return null;
}
const ENC_KEYS = { positive: ["positiveenc", "Positive Encounters"], coincidental: ["coincidentalenc", "Coincidental Encounters"], harmful: ["harmfulenc", "Harmful Encounters"] };
const ENDEAVOUR_LINE = "Travel Endeavours, one each (a failed test gives Fatigued): Forage (Outdoor Survival); Woodcraft (Challenging Outdoor Survival, " +
  "-10 per step the weather is from Fair; success spares everyone the Exposure test); Make Camp (Challenging Outdoor Survival or Heal, each SL removes a " +
  "Fatigued or heals); Keep Watch (Challenging Perception, the party is not Surprised this Stage); Gather Information (Challenging Gossip, one question per SL, " +
  "if the road has traffic); Map the Route (Extended Trade (Cartography) or Art (Drawing), SL needed 2 x Stages); Practice a Skill (Challenging test, " +
  "success reverses one later test with it); Recuperate (no test; counts as taking it easy for healing; not if Fatigued this Stage).";
function travellers(a) {
  const all = partyActors({ tutorial: a.tutorial, actors: a.actors });
  const here = a.actors ? all : all.filter(isHere);
  return { list: here.length ? here : all, note: here.length || !all.length ? "" : " (no player is logged in; listing every PC)" };
}
function paydaysWithin(j, from, to) {
  const cfg = cfgOf(j);
  const out = [];
  for (const h of (j?.getFlag("world", "dmHelperLedger") ?? []).filter(h => h.status === "employed"))
    for (let d = from + 1; d <= to; d++) if (isPayday(h, d, cfg)) out.push(`payday for ${h.name}, ${dateText(d)}`);
  return out;
}
// travel {pace: walk | trot | canter, hours, rests?}: each animal's limit by its TB and each hour pushed past it, by the
// Enemy in Shadows riding rules (mounts #111): Fatigued, its Endurance test in the open, a Riding Mishap on a failure.
// The narrator module's MalusMount does it; the Riding Mishap table is found here like any other.
async function travelPace(a) {
  const M = globalThis.MalusMount;
  if (!M?.pace) return "travel pace: the mounts code (malus-narrator) is not loaded in this window: press F5, or run it by the book (Enemy in Shadows, Driving and Riding).";
  const pace = String(a.pace ?? "walk").toLowerCase();
  if (!["walk", "trot", "canter"].includes(pace)) return 'travel pace: pace is "walk", "trot" or "canter"; hours: how long they ride at it (rests: hour-long pauses after a 12-hour walk).';
  const hours = Math.max(0, Number(a.hours) || 0);
  if (!hours) return "travel pace: give hours (how long they ride at that pace).";
  const { list: pcs, note } = travellers(a);
  if (a.by && !roadOf()) return NO_ROAD;
  if (onAir(a) || onRiver(a)) return (await roadOf(a).pace(a.by, byWhom(a, pcs))).join("\n");
  const drawMishap = ridingMishap(a);
  if (a.by) return [`${a.by} at a ${pace} for ${hours} h (Enemy in Shadows, Travel Speed: per point of Move 1 mph walking, 1.5 trotting, 2 cantering):`,
    ...await roadOf().pace(a.by, { ...byWhom(a, pcs), pace, hours, rests: Number(a.rests) || 0, drawMishap }), "Animals' tests are rolled in the open; a driver's is owed in their player's window."].join("\n");
  const lines = await M.pace({ pcs, pace, hours, rests: Number(a.rests) || 0, drawMishap, mode: SPACE === "sandbox" ? "tutorial" : "campaign" });
  if (!lines.length) return `travel pace: nobody rides or leads an animal${note}; the walkers go at their own Move (Core p. 262).`;
  return [`Riding at a ${pace} for ${hours} h (Enemy in Shadows, Driving and Riding: per point of Move 1 mph walking, 1.5 trotting, 2 cantering)${note}:`, ...lines,
    "Animals' tests are rolled in the open; a rider's Ride test is owed in their player's window. Lame and Broken Leg are on the animal's sheet."].join("\n");
}
// by: a cart, wagon or coach the party has, or "coach" for a public one (driven vehicles #131). The narrator module's
// MalusVehicle.road does it: who sets the pace, who drives, and the driver's Tests, a PC's owed in their player's window.
// by: a river boat of theirs, or "barge" for a hired one (#131 Build 3): the same questions, to MalusBoat.river.
const onRiver = a => { try { return a.by && globalThis.MalusBoat?.river?.takes(a.by, SPACE) ? globalThis.MalusBoat.river : null; } catch (e) { return null; } };
// by: a skycraft (airship journeys #148): the same questions, to MalusSky.journey, which flies the hours watch by watch.
// (a river boat that answers to the same words keeps them, unless they are a skycraft's very name)
const onAir = a => { try { const J = globalThis.MalusSky?.journey; return a.by && J?.takes(a.by, SPACE) && (J.takes(a.by, SPACE, true) || !onRiver(a)) ? J : null; } catch (e) { return null; } };
const AIR_KEYS = ["hours", "miles", "power", "feet", "takeoff", "land", "gale", "minutes", "night", "coal", "spill", "hold", "deck", "repairs", "fire", "crit", "rounds"];
const roadOf = a => (a ? onAir(a) ?? onRiver(a) : null) ?? globalThis.MalusVehicle?.road ?? null;
const NO_ROAD = "travel by: the vehicles code (malus-narrator) is not loaded in this window: press F5, or run it by the book (Core p. 122 and 262; Enemy in Shadows, Vehicle Speeds).";
const byWhom = (a, pcs) => ({ pcs, space: SPACE, aboard: a.aboard ?? null, driver: a.driver ?? null,
  ...(onAir(a) ? { off: DAYS.off, ...Object.fromEntries(AIR_KEYS.filter(k => a[k] !== undefined).map(k => [k, a[k]])) } :
    onRiver(a) ? { river: a.river ?? null, hours: Number(a.hours) || 0, miles: Number(a.miles) || 0, way: a.way ?? null } : {}) });
// travel {hazard: "rocks", by}: what a failed Stage's Test, or the DM's river, has for a boat
async function travelHazard(a) {
  if (!onRiver(a)) return a.by ? `travel hazard: there is no river boat "${a.by}" here.` : 'travel hazard: give by, the boat: travel {hazard: "rocks", by: "<boat>"}.';
  return (await onRiver(a).hazard(a.by, { ...byWhom(a, travellers(a).list), hazard: a.hazard })).join("\n");
}
// travel {run: miles, by}: the driver's Test each mile at a Run, to the first failure
async function travelRun(a) {
  if (!a.by) return "travel run: give by, the vehicle (a rider's canter is travel {pace: \"canter\", hours}).";
  if (!roadOf()) return NO_ROAD;
  return (await roadOf(a).run(a.by, { ...byWhom(a, travellers(a).list), miles: a.run })).join("\n");
}
// by: a flying mount of a PC's (#214): only miles, in a straight line, and only for those who ride one (actors: who flies ahead)
const onWings = a => { try { return !!a.by && !onAir(a) && !onRiver(a) && !!globalThis.MalusMount?.flies?.(a.by, SPACE); } catch (e) { return false; } };
const ridingMishap = a => async () => { const t = await tableBy("ridingmishap", ["Riding Mishaps", "Riding Mishap", "Riding Mishap Table"]); const r = t ? await rollOn(t, a.mishap_roll) : null; return r ? `${r.text} (${r.total})` : ""; };
// travel {miles, by: "<river boat>" | "barge", river}: her miles an hour and the hours under way
async function travelMiles(a) {
  if (onWings(a)) return (await globalThis.MalusMount.flight({ pcs: travellers(a).list, by: a.by, miles: Number(a.miles) || 0, hours: a.hours === undefined ? null : Number(a.hours) || 0,
    drawMishap: ridingMishap(a), mode: SPACE === "sandbox" ? "tutorial" : "campaign" })).join("\n");
  if (!onAir(a) && !onRiver(a)) return 'travel miles: for a river boat of theirs ("barge" for a hired one), a skycraft or a PC\'s flying mount; a road journey is travel {stages, by}.';
  const w = await roadOf(a).plan(a.by, byWhom(a, travellers(a).list));
  return w.error ? `travel by: ${w.error}` : w.line;
}
async function travelStages(a) {
  const j = game.journal.getName(JOURNAL);
  const { list: pcs, note } = travellers(a);
  // 1. the journey plan
  if (a.stages !== undefined && a.stage === undefined) {
    const base = Math.max(1, Math.round(Number(a.stages) || 1));
    let n = base;
    const why = [`${base} by the book's guidance (neighbouring settlements 1, important cities 2 to 4)`];
    // who rides is read from the sheets (mounts #111: each PC's mount, ridden or led; MalusMount in the narrator module)
    const way = a.by ? (roadOf() ? await roadOf(a).plan(a.by, byWhom(a, pcs)) : { error: NO_ROAD }) : null;
    if (way?.error) return `travel by: ${way.error}`;
    const rid = way ? null : (() => { try { return globalThis.MalusMount?.ridersOf?.(pcs) ?? null; } catch (e) { return null; } })();
    if (way?.water) why.push("by river, so nobody's own Move counts");
    else if (way?.air) why.push("by air, so nobody's own Move counts: the miles and the hours decide the days");
    else if (way) {
      if (way.halve) { n = Math.max(1, Math.ceil(n / 2)); why.push(`halved for everyone riding at Move 6 or more (rounded up), now ${n}`); }
      else if (way.move <= 3) { const add = Number(a.slow ?? 1) >= 2 ? 2 : 1; n += add; why.push(`+${add} for the slowest Move ${way.move} (${way.who}; the book says +1 to 2), now ${n}`); }
      else why.push(`slowest Move ${way.move} (${way.who}), no change`);
    } else if (a.mounted || rid?.halve) { n = Math.max(1, Math.ceil(n / 2)); why.push(`halved for everyone riding at Move 6 or more (rounded up), now ${n}${rid?.halve ? ` (${rid.line})` : ""}`); }
    else if (pcs.length) {
      const mv = x => (rid ? (globalThis.MalusMount.mountFor(x) ? moveOf(globalThis.MalusMount.mountFor(x)) : moveOf(x)) : moveOf(x));
      const slow = Math.min(...pcs.map(mv));
      const who = pcs.filter(x => mv(x) === slow).map(x => firstName(x.name)).join(", ");
      if (slow <= 3) { const add = Number(a.slow ?? 1) >= 2 ? 2 : 1; n += add; why.push(`+${add} for the slowest Move ${slow} (${who}; the book says +1 to 2), now ${n}`); }
      else why.push(`slowest Move ${slow} (${who}), no change${rid?.riders?.length ? ` (${rid.line})` : ""}`);
    }
    const days = Number(a.days) > 0 ? Math.round(Number(a.days)) : null;
    const out = [`Journey${a.to ? ` to ${a.to}` : ""}: ${n} Stage${n === 1 ? "" : "s"}. ${why.join("; ")}.`];
    if (way) out.push(way.line);
    const cut = pcs.map(x => { const r = skillReport(x, "Navigation"), l = skillReport(x, "Lore"); return `${firstName(x.name)}: ${r.text}; ${l.text}`; });
    out.push(`One Challenging (+0) Navigation or Lore (the region) Test may cut one Stage, minimum 1 (Average (+20) with a proper map of the route). ` +
      `Who could try${note}:\n  ${cut.join("\n  ") || "(no PCs found)"}`);
    if (days) {
      const per = Array.from({ length: n }, (_, i) => Math.floor(days / n) + (i < days % n ? 1 : 0)).filter(x => x > 0);
      out.push(`${days} day${days === 1 ? "" : "s"} on the road: Stages of ${per.join(", ")} day${days === 1 ? "" : "s"}; \`pass\` each Stage's days when it ends.`);
      const due = [...(j ? accountsDueWithin(j, today(), today() + days) : []), ...(j ? paydaysWithin(j, today(), today() + days) : [])];
      out.push(due.length ? `Falls due during the trip: ${due.join("; ")}. Let the world remind them before they set out.` : "Nothing in the open accounts or the wage ledger falls due on the way.");
    } else out.push("Give days: D to see what falls due on the way.");
    out.push("Food: 1 Encumbrance a day for each traveller and mount (2/- a day, Enemy in Shadows). Next: travel {stage: 1, of: " + n + (way ? `, by: "${a.by}"` : "") + (way?.water && !way.public ? `, river: "${a.river ?? "down"}", hours: <under way>` : "") + (way?.air ? ', hours: <under way>, power: "fins" | "steam" (an airship), takeoff: true' : "") + "}.");
    try { if (globalThis.MalusFood && j) out.push(...globalThis.MalusFood.travelLines(SPACE, foodCtx(j), days ?? 0)); } catch (e) { /* food and water not loaded */ }
    return out.join("\n");
  }
  const k = Number(a.stage), N = Number(a.of ?? a.stages ?? 0);
  // 2. one Encounter
  if (a.encounter) {
    const key = ENC_KEYS[lc(a.encounter)];
    if (!key) return 'encounter is "positive", "coincidental" or "harmful"';
    const t = await tableBy(key[0], [key[1]]);
    if (!t) return `the Enemy in Shadows table "${key[1]}" (key "${key[0]}") was not found; is the wfrp4e-eis module enabled? Stop and pick an encounter from the book, or none.`;
    const r = await rollOn(t, a.roll);
    return `Stage ${k}, ${key[1]} (${a.roll !== undefined ? "the player's roll" : "rolled"} ${r.total}): ${r.text}\n` +
      "The book's advice: fit it to the story and the party's enemies; pick another or none if it does not fit; at most one Encounter a Stage.";
  }
  // 3. the Stage card: weather and Endeavour targets
  const season = (() => { if (a.season) return String(a.season); try { return CAL?.getCurrentSeason?.()?.name ?? null; } catch (e) { return null; } })();
  const sz = season ? season[0].toUpperCase() + season.slice(1).toLowerCase() : null;
  let t = null;
  if (sz) { try { t = await game.wfrp4e?.tables?.findTable?.("weather", sz); } catch (e) { t = null; } }
  if (!t || !t.results) t = sz ? game.tables.getName(`Weather Table - ${sz}`) ?? null : null;
  if (!t || !t.results) t = sz ? await tableBy("weather-" + lc(sz), [`Weather Table - ${sz}`]) : null;
  if (!t || !t.results) return `the Enemy in Shadows Weather table for ${sz ?? "this season"} was not found (no season from the calendar? give season: "Autumn"); is the wfrp4e-eis module enabled? Stop and say so.`;
  let forced = a.roll;
  const shift = Number(a.shift ?? 0);
  if (shift && (forced === undefined || forced === null || forced === "")) forced = (await new Roll(t.formula || "1d100").evaluate()).total + shift;
  else if (shift) forced = Number(forced) + shift;
  if (forced !== undefined && forced !== null && forced !== "") {
    const lo = Math.min(...t.results.map(r => r.range[0])), hi = Math.max(...t.results.map(r => r.range[1]));
    forced = Math.min(hi, Math.max(lo, Number(forced)));
  }
  const r = await rollOn(t, forced);
  const w = weatherOf(r.text);
  if (!r) return `the ${t.name} table could not be read; stop and say so.`;
  const out = [`Stage ${k}${N ? ` of ${N}` : ""}. Weather, ${sz} (${a.roll !== undefined ? "the player's roll" : "rolled"} ${r.total}${shift ? `, ${shift > 0 ? "+" : ""}${shift} for the region` : ""}): ` +
    (w ? `${w[0]}: ${w[1]}.` : r.text)];
  if (w?.[2] === "soft") out.push("End of Stage: anyone without both a good coat and a tent or other shelter tests for Exposure (Core).");
  if (w?.[2] === "hard") out.push("End of Stage: everyone tests for Exposure even with coat and tent; Difficult (-10) lacking one, Hard (-20) lacking both.");
  if (w?.[2]) out.push("In Winter or Spring, anyone who suffered Exposure on the journey has the Common Cold by the Arrival phase.");
  if (a.by) out.push(...(roadOf() ? await roadOf(a).stage(a.by, { ...byWhom(a, pcs), stage: k, road: lc(a.road) === "bad" ? "bad" : "good", weather: w?.[0] ?? "", ...(a.difficulty ? { difficulty: a.difficulty } : {}) }) : [NO_ROAD]));
  out.push(ENDEAVOUR_LINE);
  out.push(`Ask each player by name. Targets${note}:`);
  for (const x of pcs) out.push(`- ${x.name}: ` + ENDEAVOUR_SKILLS.map(s => skillReport(x, s).text).join("; "));
  out.push("At most one Encounter: positive after an Impressive success (+4 SL) or as a reward; harmful after a fumble or if most failed; " +
    "coincidental otherwise, or for colour; or none. A trace an offstage clock left on this road beats a draw. Draw: travel {stage: " + k + ", encounter: \"...\"}.");
  if (N && k >= N) out.push("This is the last Stage: then the Arrival phase. Describe what they see as they arrive and how the locals are; " +
    "did word of their deeds on the road travel ahead; diseases caught on the road (an incubation period) break out now; rumours about them start.");
  else out.push(`When the Stage ends, \`pass\` its days, then travel {stage: ${k + 1}${N ? `, of: ${N}` : ""}${a.by ? `, by: "${a.by}"` : ""}${onAir(a) ? ', hours: <under way>, power: "fins" | "steam" (an airship)' : onRiver(a) && a.river ? `, river: "${a.river}"` : ""}}.`);
  try { if (globalThis.MalusFood && j) out.push(globalThis.MalusFood.travelLines(SPACE, foodCtx(j), 0, { arrival: !!(N && k >= N) }).at(-1)); } catch (e) { /* food and water not loaded */ }
  return out.join("\n");
}

switch (act) {
  case "place": {
    if (!a.name) return "place needs a name and a size (farm, hamlet, village, town, city)";
    const j = await journal();
    const page = pageFor(j, a.name);
    let rec = page?.getFlag("world", "dmHelper");
    if (rec && !a.reroll && !a.more) {
      let card = "";
      try { card = await globalThis.MalusMarket?.cardAt?.(SPACE, [a.name], { today: townCtx(j).today }) ?? ""; } catch (e) { console.warn("DM Helper | the town's card", e); }
      return `${rec.name} (${rec.size}), as rolled before:\n` + (rec.hirelings.map(brief).join("\n") || "nobody for hire") + (card ? `\n${card}` : "");
    }
    // a town the owned gazetteers list (or the DM made up) has its own size and money card (#215 Build 2, market.js)
    let town = null, card = "";
    try { town = await globalThis.MalusMarket?.sizeAt?.(SPACE, { placeName: a.name }, { party: false }) ?? null; if (town) card = await globalThis.MalusMarket.cardAt(SPACE, [a.name], { today: townCtx(j).today }) ?? ""; }
    catch (e) { console.warn("DM Helper | the town's card", e); }
    const raw = String(a.size ?? town?.size ?? rec?.size ?? "village").toLowerCase();
    const size = SIZE_ALIAS[raw] ?? raw;
    if (!SIZES[size]) return "size must be farm, hamlet, village, town or city";
    const weights = cfgOf(j).hirelingWeights?.[size] ?? WEIGHTS[size];
    const list = a.more && rec ? rec.hirelings : [];
    // extra: the DM's call for the place (+2 a border town full of sellswords, -1 a plague village)
    const n = a.more && rec ? rnd(3) : Math.max(0, SIZES[size]() + Number(a.extra ?? 0));
    for (let i = 0; i < n; i++) list.push(await rollHireling(a.kind ?? pick(weights)));
    rec = { name: a.name, size, hirelings: list, t: Date.now() };
    if (page) await page.update({ "text.content": pageHtml(rec), "flags.world.dmHelper": rec });
    else await j.createEmbeddedDocuments("JournalEntryPage", [{ name: a.name, type: "text", text: { content: pageHtml(rec) }, flags: { world: { dmHelper: rec } } }]);
    return `${a.name} (${size}): ${list.length} for hire\n` + (list.map(brief).join("\n") || "nobody for hire") + (card ? `\n${card}` : "");
  }

  case "hire": {
    const j = await journal();
    const page = pageFor(j, a.place);
    const rec = page?.getFlag("world", "dmHelper");
    if (!rec) return `no place named ${a.place}; run place first`;
    const h = rec.hirelings.find((x, i) => String(i + 1) === String(a.who) || x.name.toLowerCase().includes(String(a.who).toLowerCase()));
    if (!h) return `no hireling "${a.who}" in ${rec.name}`;
    if (h.actorId && game.actors.get(h.actorId)) return `${h.name} is already built: Actor.${h.actorId}`;
    const pack = game.packs.get(PROFILE_PACK);
    const entry = (await pack.getIndex()).find(e => e.name === h.profile);
    if (!entry) return `Up in Arms profile "${h.profile}" not found`;
    const obj = (await pack.getDocument(entry._id)).toObject();
    const hf = SANDBOX ? "Sandbox" : "Hirelings";
    const folder = game.folders.find(f => f.type === "Actor" && f.name === hf) ?? await Folder.create({ name: hf, type: "Actor" });
    delete obj._id;
    obj.name = h.name;
    obj.folder = folder.id;
    if (SANDBOX) foundry.utils.setProperty(obj, "flags.world.sandbox", true);   // the sandbox's: its rebuild may delete it
    obj.prototypeToken = { ...(obj.prototypeToken ?? {}), name: h.name, actorLink: true };
    foundry.utils.setProperty(obj, "system.details.gmnotes.value",
      `<p><strong>${h.profile}</strong>, met in ${rec.name}. ${askText(h).replace(/^asks/, "Asks")}; Status ${h.status}.</p>` +
      `<p><strong>Template</strong>: ${h.template}</p><p><strong>Physical Quirk</strong>: ${h.physical}</p>` +
      `<p><strong>Work Ethic</strong>: ${h.work}</p><p><strong>Personality Quirk</strong>: ${h.personality}</p>`);
    if (foundry.utils.hasProperty(obj, "system.details.gender.value")) obj.system.details.gender.value = h.gender === "male" ? "Male" : "Female";
    // no question marks (Dustin, 2026-11-21: "dont do question marks. just use token images"): a profile that wears the
    // silhouette gets a plain token picture for the trade, species and sex (the Malus Narrator's picture list)
    let picNote = "";
    try {
      const p = await globalThis.MalusLooks?.plainFor?.({ text: h.profile, species: obj.system?.details?.species?.value ?? null, sex: h.gender, seed: h.name,
        token: obj.prototypeToken?.texture?.src ?? obj.img ?? null, portrait: obj.img ?? null });
      if (p) {
        obj.prototypeToken.texture = { ...(obj.prototypeToken.texture ?? {}), src: p.token };
        if (p.portrait) obj.img = p.portrait;
        picNote = `, token picture ${p.key}`;
      }
    } catch (e) { /* the looks sync gives the token a picture on the map */ }
    const actor = await Actor.create(obj);
    let tplNote = "";
    const tplItemId = TEMPLATE_ITEMS[h.templateId];
    if (tplItemId) {
      const item = await warhammer.utility.findItemId(tplItemId);
      // #37 gap 3: the template's own choices (a skill group, its trappings' "or") open dialogs nobody on this login
      // answers; the Malus Narrator's MalusTemplates answers them by dice and waits for the items it makes
      const MT = globalThis.MalusTemplates;
      if (item && MT?.applyTemplate) tplNote = MT.templateNote(await MT.applyTemplate(actor, item.toObject()));
      else if (item) { await actor.createEmbeddedDocuments("Item", [item.toObject()]); tplNote = `, template "${item.name}" added (no Malus Narrator: its choices wait in a dialog)`; }
    }
    h.actorId = actor.id;
    await page.update({ "text.content": pageHtml(rec), "flags.world.dmHelper": rec });
    return `built ${h.name} (${h.profile}) as Actor.${actor.id} in Actors > Hirelings${tplNote}${picNote}. Quirks are in the GM notes. Place the token with manage-actors.`;
  }

  case "places": {
    const j = game.journal.getName(JOURNAL);
    if (!j?.pages.size) return "no places rolled yet";
    return j.pages.map(p => { const r = p.getFlag("world", "dmHelper"); return `${p.name} (${r?.size}): ${r?.hirelings?.map(h => `${h.name}, ${h.profile}`).join("; ") || "nobody"}`; }).join("\n");
  }

  case "forget": {
    const j = game.journal.getName(JOURNAL);
    if (!j) return "nothing to forget";
    const ids = a.all ? j.pages.map(p => p.id) : [pageFor(j, a.name)?.id].filter(Boolean);
    if (!ids.length) return `no place named ${a.name}`;
    await j.deleteEmbeddedDocuments("JournalEntryPage", ids);
    return `forgot ${ids.length} place(s); any hireling actors already built were left alone`;
  }

  case "travel": {
    { const air = ["power", "feet", "takeoff", "land", "gale", "coal", "spill", "fire", "crit", "rounds"].filter(k => a[k] !== undefined);   // a skycraft's own words with no skycraft of that name: say so, not a road answer (#148 B2)
      if (a.by && air.length && globalThis.MalusSky?.journey && !onAir(a)) return `travel by: there is no skycraft "${a.by}" here (${air.join(", ")} are a skycraft's words). Give her token's name on this map, or her sheet's name.`; }
    if (a.miles === undefined && onWings(a)) return `travel by: ${a.by} flies: travel {miles: <in a straight line, off the region map>, by: "${a.by}"} (hours: how long they fly today).`;
    if (a.stages !== undefined || a.stage !== undefined) return await travelStages(a);   // Enemy in Shadows Stage mode
    if (a.hazard !== undefined) return await travelHazard(a);                            // a river's hazard for a boat (#131 Build 3)
    if (a.miles !== undefined && a.by) return await travelMiles(a);                      // so many miles by river or by air: hours under way
    // by air, on the way (#148): hours flown, a take-off, a landing, a gale's answer, coal, what broke; no Stage card
    if (onAir(a) && a.run === undefined && a.pace === undefined) return (await onAir(a).stage(a.by, byWhom(a, travellers(a).list))).join("\n");
    if (a.run !== undefined) return await travelRun(a);                                  // a vehicle's Run, mile by mile (#131)
    if (a.pace !== undefined) return await travelPace(a);                                // Enemy in Shadows riding pace (mounts #111)
    // Core p.262-263: "roll 1d10 per day of travel and have an event occur on the roll of an 8",
    // then the Travel Events table. Settings may tune it per region:
    //   config set {regions: {"<name>": {eventOn: [8, 9], table: "<world roll table name>"}}, pressure: 1}
    // pressure: each point makes one more face an event (9, 10, 7, ...): the party is hunted, the land is at war.
    const j = game.journal.getName(JOURNAL);
    const cfg = cfgOf(j);
    const days = Math.min(30, Math.max(1, Number(a.days ?? 1)));
    const regs = cfg.regions ?? {};
    const reg = regs[a.region] ?? Object.entries(regs).find(([k]) => k.toLowerCase() === String(a.region ?? "").toLowerCase())?.[1] ?? {};
    const faces = new Set(reg.eventOn ?? [8]);
    const extra = Number(cfg.pressure ?? 0) + Number(a.pressure ?? 0);
    for (const f of [9, 10, 7, 6, 5, 4].slice(0, Math.max(0, extra))) faces.add(f);
    const out = [];
    for (let d = 1; d <= days; d++) {
      const roll = rnd(10);
      if (!faces.has(roll)) { out.push(`day ${d}: d10=${roll}, nothing of note`); continue; }
      const own = reg.table ? game.tables.getName(reg.table) : null;
      let ev;
      if (own) { const dr = await own.roll(); ev = `[${reg.table}] ` + dr.results.map(r => strip(r.description || r.text || r.name)).join("; "); }
      else { const t = await draw(CORE, "Travel Table"); ev = `[Core Travel Events] ${t.text}`; }
      out.push(`day ${d}: d10=${roll}, EVENT: ${ev}`);
    }
    const tj = game.journal.getName(JOURNAL);
    const inTrip = tj ? accountsDueWithin(tj, today(), today() + days) : [];
    if (inTrip.length) out.push(`Falls due during the trip (open accounts): ${inTrip.join("; ")}.`);
    try { if (globalThis.MalusFood && tj) out.push(...globalThis.MalusFood.travelLines(SPACE, foodCtx(tj), days)); } catch (e) { /* food and water not loaded */ }
    const hrs = Number(a.hours ?? 6);
    const tired = hrs > 6 ? `\nOver 6 hours' travel a day: each traveller takes an Endurance Test each day or gains a Fatigued Condition (Core).` : "";
    return `${a.region ?? "Travel"}, ${days} day(s), event on a roll of ${[...faces].sort((x, y) => x - y).join(" or ")}:\n${out.join("\n")}${tired}` +
      `\nFit each event to where the party is and to the campaign's open threads; a successful Perception or Outdoor Survival Test may let them avoid a nasty one (Core p.264).`;
  }

  case "spark": {
    // Ideas from the books' own GM tables, for when a scene needs a push.
    const kind = String(a.kind ?? "tavern").toLowerCase();
    if (kind === "tavern") return "In a tavern (GM booklet): " + (await draw(CORE, "You Find Yourself In A Tavern - What Happens Next?")).text;
    if (kind === "job") return `A job (GM booklet). Who: ${(await draw(CORE, "I Need A Job! - Who")).text} What: ${(await draw(CORE, "I Need A Job! - What")).text} Why: ${(await draw(CORE, "I Need A Job! - Why")).text}`;
    if (kind === "contract") return `A contract (Up in Arms). Where: ${(await draw(UIA, "Job Generator - Location")).text}; Objective: ${(await draw(UIA, "Job Generator - Objective")).text}; Employer: ${(await draw(UIA, "Job Generator - Personality")).text}`;
    if (kind === "npc") return `An NPC (GM booklet). Trait: ${(await draw(CORE, "Character Trait")).text}; Motivation: ${(await draw(CORE, "Character Motivation")).text}; Quirk: ${(await draw(CORE, "Character Quirk")).text}; Ambition: ${(await draw(CORE, "Character Ambition")).text}`;
    return "spark kinds: tavern, job, contract, npc";
  }

  case "config": {
    const j = await journal();
    if (a.reset) { await j.unsetFlag("world", "dmHelperConfig"); await j.setFlag("world", "dmHelperConfig", {}); return "campaign settings cleared (places kept; use forget {all: true} for those)"; }
    if (a.set && typeof a.set === "object") {
      const next = foundry.utils.mergeObject(foundry.utils.deepClone(cfgOf(j)), a.set, { inplace: false });
      await j.unsetFlag("world", "dmHelperConfig");
      await j.setFlag("world", "dmHelperConfig", next);
    }
    return "campaign settings: " + JSON.stringify(cfgOf(game.journal.getName(JOURNAL)));
  }

  case "status": {
    // The whole table in about 20 lines, instead of several foundry-mcp reads.
    const scene = findScene(a.scene);
    if (!scene) return a.scene ? `no scene "${a.scene}"${notHere(a.scene)}` : `no ${SPACE} scene is being played (the players and the active scene are elsewhere); name one with scene`;
    const out = [];
    let when = "";
    try { const c = globalThis.CALENDARIA?.api, n = c.getCurrentDateTime(); when = `${c.formatDate(n)} IC, ${String(n.hour).padStart(2, "0")}:${String(n.minute).padStart(2, "0")}`; }
    catch (e) { when = `world time ${game.time.worldTime}`; }
    out.push(`${SANDBOX ? "SANDBOX. " : ""}Scene "${scene.name}"${scene.active ? " (active)" : ""}. ${when}${clockIsMine() ? "" : ` (the ${SANDBOX ? "campaign" : "sandbox"}'s clock: a ${SPACE} scene is not active)`}. Game ${game.paused ? "PAUSED" : "running"}.`);
    // who plays whom comes from Foundry (assigned character, else the characters a player owns), never from code
    const playsOf = u => {
      if (u.character && !u.character.getFlag?.("world", "fallen")) return [u.character.name];
      return u.isGM ? [] : game.actors.filter(x => x.type === "character" && !x.getFlag?.("world", "fallen") && x.testUserPermission(u, "OWNER")).map(x => x.name);
    };
    out.push("Logged in: " + game.users.filter(u => u.active && u.name !== "Claude")
      .map(u => { const p = playsOf(u); return `${u.name}${u.isGM ? " (GM)" : ""}${p.length ? ` plays ${p.join(" / ")}` : (u.isGM ? "" : " (no character)")} on "${game.scenes.get(u.viewedScene)?.name ?? "?"}"`; })
      .join("; ") + ".");
    const playerOf = actor => game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER")).map(u => u.name).join(", ");
    const fx = actor => {
      const names = (actor?.effects ?? []).filter(e => !e.disabled).map(e => {
        const v = Number(e.conditionValue ?? e.system?.condition?.value ?? 0);
        return v > 1 ? `${e.name} ${v}` : e.name;
      });
      return names.length ? names.join(", ") : "no conditions";
    };
    const wounds = actor => { const w = actor?.system?.status?.wounds; return w ? `Wounds ${w.value}/${w.max}` : ""; };
    const pcs = scene.tokens.filter(t => isPC(t.actor));
    // Psychology (#91): a PC's own traits and talents, and what each creature causes, from the module (psych.js)
    const psychOf = actor => { try { const l = globalThis.MalusPsych?.psychTraits?.(actor) ?? []; return l.length ? ` Psychology: ${l.join(", ")}.` : ""; } catch (e) { return ""; } };
    const causesOf = t => { try { const f = globalThis.MalusPsych?.causesOf?.(t); return f ? ` ${f}.` : ""; } catch (e) { return ""; } };
    out.push(pcs.length ? "PCs:" : "PCs: none on this scene.");
    for (const t of pcs) {
      const st = t.actor.system?.status ?? {};
      out.push(`- ${t.name} (${playerOf(t.actor) || "no player"}): ${whereIs(t)}, ${wounds(t.actor)}, Fortune ${st.fortune?.value ?? "?"}, Fate ${st.fate?.value ?? "?"}, ` +
        `Corruption ${st.corruption?.value ?? "?"}; ${fx(t.actor)}${t.hidden ? "; token hidden" : ""}.${psychOf(t.actor)}`);
    }
    const elsewhere = partyActors().filter(x => !pcs.some(t => t.actor?.id === x.id) && isHere(x));
    if (elsewhere.length) out.push("PCs of logged-in players not on this scene: " + elsewhere.map(x => x.name).join(", ") + ".");
    const pcPts = pcs.map(t => ({ t, p: centreOf(t) }));
    // an NPC put away by "> Move: ... out" (npc.js, issue #24) is off the map for the story: left out
    const npcState = t => t.getFlag?.("world", "malusState") ?? t.flags?.world?.malusState ?? null;
    const others = scene.tokens.filter(t => !isPC(t.actor) && !npcState(t)?.gone).map(t => {
      const p = centreOf(t);
      // in reach, or how far, by the fights' own measure (npc.js apart, #138); middle to middle without it
      const far = x => { try { const m = globalThis.MalusNPC?.apart?.(t, x.t); if (m) return { d: m.yards, reach: m.reach }; } catch (e) { /* as before */ }
        return { d: Math.hypot(x.p.x - p.x, x.p.y - p.y) * YD(scene) }; };
      const near = pcPts.map(x => ({ n: x.t.name, ...far(x) })).sort((x, y) => x.d - y.d)[0];
      return { t, near };
    }).sort((x, y) => (x.near?.d ?? 1e9) - (y.near?.d ?? 1e9));
    // nobody a PC could see is told as seen: walls only, as the In view block's (issue #25, the fourth PC step)
    const unseen = t => !t.hidden && pcPts.length > 0 && typeof EYES?.clearSight === "function"
      && !pcPts.some(x => EYES.clearSight(scene, x.p, centreOf(t)));
    if (others.length) out.push(`Others (${others.length}${others.length > 15 ? ", nearest 15" : ""}):`);
    for (const { t, near } of others.slice(0, 15)) {
      out.push(`- ${t.name}${t.hidden ? " [hidden]" : unseen(t) ? " [out of every PC's sight]" : ""}: ${whereIs(t)}${near ? `, ${near.reach ? "in reach of" : `${Math.round(near.d)} yd from`} ${near.n}` : ""}` +
        `${wounds(t.actor) ? `, ${wounds(t.actor)}` : ""}${t.actor?.effects?.size ? `; ${fx(t.actor)}` : ""}.` +
        causesOf(t) + stateWords(npcState(t), t));
    }
    // named people who went out of a map, newest first (NPC movement Build 2): how long ago and what they were doing
    const away = game.journal.getName(JOURNAL)?.getFlag("world", PEOPLE) ?? [];
    if (away.length) out.push(`Away (${away.length}${away.length > 8 ? ", newest 8; people {op: \"list\"} for all" : ""}): ` + away.slice(0, 8).map(personText).join("; ") + ".");
    const doors = scene.walls.filter(w => w.door && w.ds !== 0);
    out.push("Doors open or locked: " + (doors.map(w => `"${doorName(w)}" ${w.ds === 1 ? "open" : "locked"}`).join("; ") || "none (all closed)") + ".");
    // the round counter outside a fight (Malus Narrator rounds.js, issue #75 Build 2) is an encounter but no fight
    const counter = (() => { try { return globalThis.MalusRounds?.statusLine?.(scene) ?? null; } catch (e) { return null; } })();
    const combat = game.combats.find(c => c.started && c.scene?.id === scene.id && !c.flags?.["malus-narrator"]?.counter);
    if (combat) out.push(`Combat: round ${combat.round}, turn: ${combat.combatant?.name ?? "?"}. Order: ` +
      combat.turns.map(c => `${c.name} ${c.initiative ?? "-"}${c.defeated ? " (defeated)" : ""}`).join(", ") + ".");
    else out.push("Combat: none.");
    if (counter) out.push(counter);
    const ws = (game.journal.getName(JOURNAL)?.getFlag("world", "dmHelperWatches") ?? []).filter(w => !w.spent && (!w.scene || w.scene === scene.id));
    out.push("Armed watches here: " + (ws.map(w => `${w.id} "${w.label}"`).join(", ") || "none") + ".");
    const hj = game.journal.getName(JOURNAL);
    const clocks = hj?.getFlag("world", "dmHelperClocks") ?? [];
    const run = clocks.filter(c => !c.finished && !c.paused);
    // living nemeses: names and numbers only, never a trait (nemesis traits, #98)
    try { const line = globalThis.MalusNemesis?.engine.statusLine(nemsOf(hj), today(), dateText); if (line) out.push(line + "."); }
    catch (e) { /* nemesis traits not loaded */ }
    const unfound = clocks.reduce((s, c) => s + (c.steps ?? []).filter(x => x.reached != null && !x.found && x.trace).length, 0);
    try { const line = await soundscape({ op: "statusline" }, 4000); if (typeof line === "string") out.push(line); }
    catch (e) { /* soundscapes not loaded */ }
    // where each PC is in the world, from the travel maps (region travel, 2026-11-20; Malus Narrator travel.js)
    try { const line = await globalThis.MalusTravel?.statusLine?.(SPACE); if (typeof line === "string") out.push(line); }
    catch (e) { /* travel maps not loaded */ }
    // the carried lights burning on this map and their time left (lights that burn down, 2026-11-23; Malus Narrator lights.js)
    try { const line = globalThis.MalusLights?.statusLine?.(scene); if (line) out.push(line); }
    catch (e) { /* lights not loaded */ }
    // Malignant Influence on this map, set by "> Do: influence on" (magic #93; Malus Narrator magic.js)
    try { const line = globalThis.MalusMagic?.statusLine?.(scene); if (line) out.push(line + "."); }
    catch (e) { /* magic not loaded */ }
    // food and water, while counted (issue #80; Malus Narrator food.js)
    try { const line = hj && globalThis.MalusFood?.statusLine?.(SPACE, foodCtx(hj)); if (line) out.push(line); }
    catch (e) { /* food and water not loaded */ }
    // who on this map carries a Critical Wound or an injury (disease and healing #94 Build 2; Malus Narrator sick.js)
    try { const line = globalThis.MalusSick?.carryLine?.(scene); if (line) out.push(line); } catch (e) { /* sick.js not loaded */ }
    // a fallen PC with no NPC card yet (#82; Malus Narrator fallen.js)
    try { out.push(...(await globalThis.MalusFallen?.reminders?.(SPACE) ?? [])); } catch (e) { /* fallen.js not loaded */ }
    // a voyage under way, a chase at sea (sailing, issue #132; Malus Narrator sail.js)
    try { const line = globalThis.MalusSail?.line?.(SPACE); if (line) out.push(line); } catch (e) { /* sail.js not loaded */ }
    // tests a rule forced on a PC that their player has not rolled yet (the test engine, issue #90; Malus Narrator tests.js)
    try { const line = globalThis.MalusTests?.statusLine?.(SPACE); if (line) out.push(line); }
    catch (e) { /* the test engine not loaded */ }
    // who holds which papers on this table (handouts, issue #28 Build 2; Malus Narrator handouts.js)
    try { const line = globalThis.MalusPapers?.statusLine?.(SANDBOX); if (line) out.push(line); }
    catch (e) { /* handouts not loaded */ }
    // letters on the way, and those that wait for a PC (slow mail, issue #183; Malus Narrator mail.js)
    try { const line = hj && await globalThis.MalusMail?.statusLine?.(mailCtx(hj)); if (line) out.push(line); } catch (e) { /* mail.js not loaded */ }
    // the open Grudges of each dwarf in the game who keeps a book (Malus Narrator grudges.js)
    try { const line = globalThis.MalusGrudges?.statusLine?.(SPACE); if (line) out.push(line); } catch (e) { /* grudges.js not loaded */ }
    if (hj) out.push(...await adventureLines(hj));
    // the world timeline: news here not yet heard (world timeline Build 1, #30; Malus Narrator world.js)
    try { const line = await globalThis.MalusWorld?.statusLine?.(SPACE); if (line) out.push(line); }
    catch (e) { out.push(`World timeline: no status line (${e.message}).`); }
    if (hj) await ensureTime(hj);   // so a hand move of the calendar reaches the world's day engine (upkeep.js needs the marker)
    out.push(clocks.length ? `Offstage clocks: ${run.length} running${run.length ? ` (${run.slice(0, 6).map(c => `${c.id} "${c.name}" ${c.done ?? 0}/${clockTotal(c)}`).join(", ")}${run.length > 6 ? ", ..." : ""})` : ""}` +
      `${clocks.length > run.length ? `, ${clocks.length - run.length} paused or finished` : ""}; ${unfound} trace${unfound === 1 ? "" : "s"} not yet found.` : "Offstage clocks: none.");
    const hired = (hj?.getFlag("world", "dmHelperLedger") ?? []).filter(h => h.status === "employed");
    const hcfg = cfgOf(hj), d0 = today();
    out.push("Hirelings: " + (hired.map(h => {
      let k = null;
      for (let i = 0; i <= 2 * weekLength(); i++) if (isPayday(h, d0 + i, hcfg)) { k = i; break; }
      const o = owedOn(h, d0);
      return `${who(h)} ${o > 0.5 ? `owed ${coin(o)}` : "paid up"}, ${k === 0 ? "payday today" : k === 1 ? "payday tomorrow" : k != null ? `payday in ${k} days` : "no payday found"}${h.missed ? `, ${h.missed} missed payday(s)` : ""}`;
    }).join("; ") || "none") + ".");
    if (hj) out.push(...accountsStatus(hj, d0));
    if (hj) { const due = dueLines(hj, { basic: false }); if (due.length) out.push("Due:", ...due); }
    return out.join("\n");
  }

  case "watch": {
    // The DM's tripwires. Invisible to every player; watch.js on the table GM's client trips them.
    const op = lc(a.op ?? "list");
    const j = await journal();
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperWatches") ?? []);
    const save = l => j.update({ "flags.world.dmHelperWatches": l });
    const dropRegions = async gone => {
      for (const w of gone) {
        if (!w.createdRegion || list.some(x => x.createdRegion && x.region === w.region && !gone.includes(x))) continue;
        const s = game.scenes.get(w.scene);
        if (s?.regions.get(w.region)) await s.deleteEmbeddedDocuments("Region", [w.region]);
      }
    };
    if (op === "list") {
      const sc = a.scene ? findScene(a.scene) : null;
      const shown = list.filter(w => !sc || w.scene === sc.id);
      return shown.length ? shown.map(watchText).join("\n") : "no watches";
    }
    if (op === "remove") {
      const gone = list.filter(w => w.id === a.id || lc(w.label) === lc(a.id));
      if (!gone.length) return `no watch "${a.id}"; ids: ${list.map(w => w.id).join(", ") || "none"}`;
      await dropRegions(gone);
      await save(list.filter(w => !gone.includes(w)));
      return `removed ${gone.map(w => w.id).join(", ")}`;
    }
    if (op === "clear") {
      const sc = a.scene ? findScene(a.scene) : null;
      if (a.scene && !sc) return `no scene "${a.scene}"`;
      const gone = list.filter(w => !sc || w.scene === sc.id);
      await dropRegions(gone);
      await save(list.filter(w => !gone.includes(w)));
      return `cleared ${gone.length} watch(es)${sc ? ` on "${sc.name}"` : ""}, with any regions the helper made for them`;
    }
    if (op !== "add") return "watch ops: add | list | remove {id} | clear {scene?}";
    const kind = lc(a.kind);
    if (!WATCH_KINDS.includes(kind)) return `watch kind must be one of ${WATCH_KINDS.join(", ")}`;
    const scene = findScene(a.scene);
    if (!scene && ["area", "door", "near"].includes(kind)) return `no scene "${a.scene ?? ""}" (and no players' scene to default to)${notHere(a.scene)}`;
    const n = Math.max(0, ...list.map(w => Number(String(w.id).replace(/^w/, "")) || 0)) + 1;
    const w = { id: `w${n}`, kind, note: String(a.note ?? ""), scene: scene?.id ?? null, sceneName: scene?.name ?? null,
      once: a.once !== false, cooldown: Number(a.cooldown ?? 5), spent: false, created: Date.now() };
    if (["area", "near"].includes(kind)) w.who = a.who ?? "pcs";
    if (a.mine === true || lc(a.mine) === "true") w.mine = true;   // the DM's own to tell (the roll desk, issue #54 Build 2)
    const whose = a.who ?? a.actor ?? "pcs";                   // vital/condition/item: whose ("actor" can't pass through foundry-mcp)
    if (kind === "area") {
      let r = null;
      if (a.region) {
        r = scene.regions.find(x => lc(x.name) === lc(a.region)) ?? scene.regions.find(x => lc(x.name).includes(lc(a.region)));
        if (!r) return `no region "${a.region}" on "${scene.name}"; regions: ${scene.regions.map(x => `"${x.name}"`).join(", ") || "none"}. Or give rect {x, y, w, h} in yards and a name.`;
      } else if (a.rect) {
        const px = v => Number(v) / YD(scene);
        const R = a.rect;
        if (![R.x, R.y, R.w, R.h].every(v => Number.isFinite(Number(v))) || !(R.w > 0 && R.h > 0)) return "rect needs x, y, w, h in yards (w and h above 0)";
        [r] = await scene.createEmbeddedDocuments("Region", [{
          name: a.name ?? a.label ?? `Watch area ${n}`, color: "#8a2b2b", visibility: CONST.REGION_VISIBILITY.LAYER,
          shapes: [{ type: "rectangle", x: px(R.x), y: px(R.y), width: px(R.w), height: px(R.h), rotation: 0 }],
          flags: { world: { dmHelperWatchRegion: true } },
        }]);
        w.createdRegion = true;
      } else return "area needs region: \"<name of a Region on the scene>\", or rect: {x, y, w, h} in yards plus a name";
      Object.assign(w, { region: r.id, regionName: r.name, label: a.label ?? r.name });
    } else if (kind === "door") {
      const d = findDoor(scene, String(a.door ?? ""));
      if (!d) return `no door "${a.door}" on "${scene.name}"; doors: ${doorList(scene)}`;
      Object.assign(w, { wallId: d.id, doorLabel: doorName(d), on: lc(a.on) === "any" ? "any" : "open", label: a.label ?? `door ${doorName(d)}` });
    } else if (kind === "near") {
      const tn = a.target ?? a.token;                         // "token" can't be passed through foundry-mcp
      if (!tn) return "near needs target: \"<token name>\" (the token to watch) and within: <yards>";
      const t = scene.tokens.find(x => lc(x.name) === lc(tn)) ?? scene.tokens.find(x => lc(x.name).startsWith(lc(tn)));
      if (!t) return `no token "${tn}" on "${scene.name}"`;
      Object.assign(w, { token: t.name, within: Number(a.within ?? 5), los: !!a.los, label: a.label ?? `near ${t.name}` });
    } else if (kind === "vital") {
      const field = lc(a.field ?? "wounds");
      if (a.tokenId) w.tokenId = String(a.tokenId);           // one token's own actor (unlinked tokens share one)
      if (!VITAL_FIELDS.includes(field)) return `field must be one of ${VITAL_FIELDS.join(", ")}`;
      if (a.atOrBelow === undefined && a.atOrAbove === undefined) return "vital needs atOrBelow or atOrAbove";
      Object.assign(w, { actor: whose, field, label: a.label ?? `${whose} ${field}` });
      if (a.atOrBelow !== undefined) w.atOrBelow = Number(a.atOrBelow);
      if (a.atOrAbove !== undefined) w.atOrAbove = Number(a.atOrAbove);
    } else {
      if (!a.name) return `${kind} needs name (the ${kind} to look for) and who (a character's name, or "pcs")`;
      Object.assign(w, { actor: whose, match: String(a.name), label: a.label ?? `${whose} ${a.name}` });
      if (kind === "item") w.lost = !!a.lost;
      if (kind === "condition" && a.tokenId) w.tokenId = String(a.tokenId);
    }
    // an NPC's "when" (npc.js, issue #24): owned by its tokens, removed when their next changes or they are put away
    if (Array.isArray(a.owner) && a.owner.length) w.owner = a.owner.map(String);
    list.push(w);
    await save(list);
    return `added ${watchText(w)}\nPlayers can't see it. When it trips you get a DM Helper alert.`;
  }

  case "name-door": {
    const scene = findScene(a.scene);
    if (!scene) return `no scene "${a.scene ?? ""}"${notHere(a.scene)}`;
    const d = findDoor(scene, String(a.door ?? ""));
    if (!d) return `no door "${a.door}" on "${scene.name}"; doors: ${doorList(scene)}`;
    if (!a.name) return "name-door needs name";
    await d.setFlag("world", "dmHelperName", String(a.name));
    return `door ${d.id} on "${scene.name}" is now "${a.name}"`;
  }

  case "pass": {
    // Move game time and hear, in the same answer, what the offstage clocks and the wage ledger did.
    let secs = Number(a.days ?? 0) * DAYS.S + Number(a.hours ?? 0) * DAYS.sph + Number(a.minutes ?? 0) * DAYS.spm;
    if (!Number.isFinite(secs) || secs === 0) return "pass needs days, hours or minutes (negative numbers go back)";
    if (Math.abs(secs) > 400 * DAYS.S) return `Refused: that is more than 400 days (${Math.round(secs / DAYS.S)}). Check the number; a real jump that long goes in parts.`;
    if (!clockIsMine()) return otherClock();
    // rounds still count (issue #75 Build 2, #66 answer 4): Bleeding, Poisoned, Ablaze, Stunned, Broken, Blinded, Deafened or a
    // real Fear on the players' map, in a fight or out of one. The clock does not jump over them; an open round counter
    // with nothing ticking closes as the time passes.
    const RD = globalThis.MalusRounds;
    let ticks = "";
    try { if (secs > 0 && RD?.ticking) ticks = RD.ticking(SPACE); } catch (e) { /* the round counter not loaded */ }
    if (ticks) return `Refused: rounds still count on the players' map: ${ticks}. Outside a fight, move them with "> Do: round next" ` +
      `(or "next 3"); in a fight, with its "> Combat:" lines; or take a Condition off when a rule ends it. Then pass.`;
    const j = await journal();
    const from = game.time.worldTime;
    // food and water (issue #80): refused across a dawn while a PC's Endurance test waits for its player; a long pass
    // stops at the first dawn a PC's test falls due, and says how much is left to pass
    const FD = globalThis.MalusFood;
    let foodStop = "";
    if (FD && secs > 0) {
      let pl = { stop: null };
      try { pl = await FD.plan(SPACE, from, from + secs, foodCtx(j)); } catch (e) { pl = { stop: null }; }
      if (pl.refuse) return pl.refuse;
      if (pl.stop && pl.stop < from + secs) {
        const rest = from + secs - pl.stop;
        secs = pl.stop - from;
        foodStop = `Stopped at dawn: an Endurance test against hunger or thirst fell due for a player (above), and time waits until it is rolled. ` +
          `Still to pass: ${span(rest).replace(/^on /, "")} (pass {days, hours, minutes} again once it is rolled).`;
      }
    }
    // disease and healing (issue #94): the rest word (refused across a dawn with someone wounded and no word), a PC's
    // Lingering or symptom test still owed, and the stop at the first dawn one falls due
    const SK = globalThis.MalusSick;
    let sickStop = "";
    if (SK?.plan && secs > 0) {
      let pl = { stop: null };
      try { pl = await SK.plan(SPACE, from, from + secs, foodCtx(j), a); } catch (e) { pl = { stop: null }; }
      if (pl.refuse) return pl.refuse;
      if (pl.stop && pl.stop < from + secs) {
        const rest = from + secs - pl.stop;
        secs = pl.stop - from;
        foodStop = "";
        sickStop = `Stopped at dawn: an Endurance test from an illness fell due for a player (above), and time waits until it is rolled. ` +
          `Still to pass: ${span(rest).replace(/^on /, "")} (pass {days, hours, minutes${a.rest ? `, rest: "${a.rest}"` : ""}} again once it is rolled).`;
      }
    }
    let closed = null;
    try { if (secs > 0 && RD?.closeIdle) closed = await RD.closeIdle(SPACE); } catch (e) { /* nothing to close */ }
    const toDay = dayOf(from + secs);
    const t = timeOf(j);
    const last = Number.isFinite(t?.lastDay) ? t.lastDay : dayOf(from);
    const dayLines = toDay > last ? await runDays(j, last, toDay, null, true) : [];
    const note = toDay < last ? [`Time moved back to ${dateText(toDay)}: nothing offstage or in the wage ledger was undone.`] : [];
    if (closed != null) note.push(`The round counter closed after round ${closed}: nothing on it ticked.`);
    // carried lights (lights that burn down, 2026-11-23): what burns through a stretch of an hour or more is named
    // first; each light that went low or out is settled before the clock moves (so lights.js on the table GM's
    // window finds nothing left to say) and its line goes among the day lines in date order
    const LT = globalThis.MalusLights;
    let through = "", lit = [];
    try { if (secs >= DAYS.sph && LT?.litThrough) through = LT.litThrough(SPACE); } catch (e) { /* lights not loaded */ }
    try { if (LT?.settle) lit = (await LT.settle(SPACE, from + secs)).map(x => ({ d: dayOf(x.at), t: x.at, line: x.line, light: true })); }
    catch (e) { lit = [{ d: toDay, t: from + secs, line: `Carried lights: not settled (${e.message}); light {op: "list"} shows them.`, light: true }]; }
    let food = [];
    try { if (FD?.days && secs > 0) food = (await FD.days(SPACE, from, from + secs, foodCtx(j))).map(x => ({ d: dayOf(x.t), t: x.t, line: x.line, light: true })); }
    catch (e) { food = [{ d: toDay, t: from + secs, line: `Food and water: not counted for this stretch (${e.message}); food {op: "status"} shows them.`, light: true }]; }
    let sick = [];
    try { if (SK?.days && secs > 0) sick = (await SK.days(SPACE, from, from + secs, foodCtx(j), a)).map(x => ({ d: dayOf(x.t), t: x.t, line: x.line, light: true })); }
    catch (e) { sick = [{ d: toDay, t: from + secs, line: `Sickness, injuries and rest: not counted for this stretch (${e.message}); due shows where each stands.`, light: true }]; }
    // drinking (issue #182): each Test at its own hour, the penalties and the hangover off at theirs. Nothing here stops a
    // pass: a Test a player still owes lands by its own hour however late it is rolled. (A hand on the calendar: drunk.js)
    let drunk = [];
    try { if (globalThis.MalusDrunk?.days && secs > 0) drunk = (await globalThis.MalusDrunk.days(SPACE, from + secs)).map(x => ({ d: dayOf(x.t), t: x.t, line: x.line, light: true })); }
    catch (e) { drunk = [{ d: toDay, t: from + secs, line: `Drinking: not counted for this stretch (${e.message}); due shows where each stands.`, light: true }]; }
    // letters (issue #183): each that comes in this stretch, on its day
    let mail = [];
    try { if (globalThis.MalusMail?.days && secs > 0) mail = (await globalThis.MalusMail.days(mailCtx(j, from + secs))).map(x => ({ ...x, light: true })); }
    catch (e) { mail = [{ d: toDay, t: from + secs, line: `Mail: not moved for this stretch (${e.message}); mail {op: "list"} shows it.`, light: true }]; }
    // prices that move (issue #215): a fair or a shortage that ran out in this stretch
    let prices = [];
    try { if (globalThis.MalusMarket?.days && secs > 0) prices = (await globalThis.MalusMarket.days(SPACE, townCtx(j, null, from + secs))).map(x => ({ ...x, light: true })); }
    catch (e) { prices = [{ d: toDay, t: from + secs, line: `Prices: not looked at for this stretch (${e.message}); market {op: "list"} shows them.`, light: true }]; }
    // a week in a town: what each PC's keep comes to (#215)
    let keep = [];
    try { if (globalThis.MalusShop?.weeks && secs > 0) keep = (await globalThis.MalusShop.weeks(SPACE, { ...townCtx(j, null, from + secs), from: dayOf(from) })).map(line => ({ d: toDay, t: from + secs, line, light: true })); }
    catch (e) { keep = [{ d: toDay, t: from + secs, line: `Keep: not worked out for this stretch (${e.message}); after a week in a town, shop {op: "bill", to, keep: 7}.`, light: true }]; }
    const lines = [...dayLines, ...lit, ...food, ...sick, ...drunk, ...mail, ...prices, ...keep].sort((x, y) => x.d - y.d || (x.light ? 1 : 0) - (y.light ? 1 : 0) || (x.t ?? 0) - (y.t ?? 0)).map(x => x.line);
    await setTime(j, toDay);              // before the clock moves, so upkeep.js finds nothing left to report
    await game.time.advance(secs);
    // what a fight left on the map that is up has aged with the time that passed (battlefields that remember, #189)
    let left = "";
    try { const sc = game.scenes.active; left = secs > 0 && sc && inSpace(sc) ? String(await globalThis.MalusMarks?.returned?.(sc) ?? "") : ""; }
    catch (e) { console.warn("DM Helper | marks", e); }
    const dawn = (() => {                       // did the move cross 06:00 (or start the day exactly at it)?
      if (secs <= 0) return false;
      const d6 = 6 * DAYS.sph;
      const k = Math.floor((from - DAYS.off - d6) / DAYS.S) + 1;
      return k * DAYS.S + DAYS.off + d6 <= from + secs;
    })();
    const due = dawn ? dueLines(j, { tutorial: a.tutorial }) : [];
    if (due.length) lines.push("At dawn, due (apply what the rules say):", ...due);
    const busy = (j.getFlag("world", "dmHelperClocks") ?? []).length || (j.getFlag("world", "dmHelperLedger") ?? []).length;
    return [`Now ${nowText()} (moved ${span(secs)}).${through ? ` Lit through this: ${through}.` : ""}`, ...note, ...lines,
      ...(!dayLines.length && !due.length && !note.length && busy && toDay > last ? ["Offstage clocks and wages: nothing new."] : []),
      ...(foodStop ? [foodStop] : []), ...(sickStop ? [sickStop] : []), ...(left ? [left] : [])].join("\n");
  }

  case "tick": {
    // The day engine on its own. upkeep.js calls it after world time moved some other way (a GM's
    // hand on the calendar); its lines go into the DM's digest. Tests: {test: true, days, from?, rolls?}
    // runs those days with forced d10s, without moving the calendar or the day marker.
    const j = await journal();
    if (a.test) {
      const from = a.from !== undefined && Number.isFinite(Number(a.from)) ? Number(a.from) : today();
      const lines = await runDays(j, from, from + Math.max(0, Math.min(400, Number(a.days ?? 1))), a.rolls, false, false);
      return lines.join("\n") || "(nothing)";
    }
    if (!clockIsMine()) return "";            // the world clock is the other space's: nothing of this space moved
    // food and water (issue #80): the dawns a hand on the calendar crossed, a need's tests folded into one
    let food = [];
    try { if (globalThis.MalusFood?.days) food = (await globalThis.MalusFood.days(SPACE, null, game.time.worldTime, foodCtx(j))).map(x => x.line); }
    catch (e) { food = [`Food and water: not counted for the time that passed (${e.message}).`]; }
    // disease and healing (issue #94): the same dawns; a hand move carries no rest word, so nobody heals and it says so
    try { if (globalThis.MalusSick?.days) food.push(...(await globalThis.MalusSick.days(SPACE, null, game.time.worldTime, foodCtx(j), { hand: true })).map(x => x.line)); }
    catch (e) { food.push(`Sickness, injuries and rest: not counted for the time that passed (${e.message}).`); }
    // letters (issue #183): the ones a hand on the calendar brought in
    try { if (globalThis.MalusMail?.days) food.push(...(await globalThis.MalusMail.days(mailCtx(j))).map(x => x.line)); }
    catch (e) { food.push(`Mail: not moved for the time that passed (${e.message}).`); }
    // prices that move (issue #215): a fair or a shortage that ran out
    try { if (globalThis.MalusMarket?.days) food.push(...(await globalThis.MalusMarket.days(SPACE, townCtx(j))).map(x => x.line)); }
    catch (e) { food.push(`Prices: not looked at for the time that passed (${e.message}).`); }
    // a hand on the calendar: what a fight left on the map that is up has aged too (battlefields that remember, #189)
    try { const sc = game.scenes.active, m = sc && inSpace(sc) ? await globalThis.MalusMarks?.returned?.(sc) : ""; if (m) food.push(m); }
    catch (e) { console.warn("DM Helper | marks", e); }
    const t = timeOf(j), now = today();
    // a week in a town (#215)
    try { if (globalThis.MalusShop?.weeks && Number.isFinite(t?.lastDay)) food.push(...(await globalThis.MalusShop.weeks(SPACE, { ...townCtx(j), from: t.lastDay }))); }
    catch (e) { food.push(`Keep: not worked out for the time that passed (${e.message}).`); }
    if (!Number.isFinite(t?.lastDay)) { await setTime(j, now); return food.join("\n"); }
    if (now === t.lastDay) return food.join("\n");
    if (now < t.lastDay) { await setTime(j, now); return [`Time moved back to ${dateText(now)}: nothing offstage or in the wage ledger was undone.`, ...food].join("\n"); }
    if (now - t.lastDay > 400) {
      // the world timeline still catches up, as one summary (brief, Design section 4)
      const wl = await worldDays(t.lastDay, now);
      await setTime(j, now);
      return [`Time jumped ${now - t.lastDay} days to ${dateText(now)}. That is more than 400, so the offstage clocks and wages were not run for it (a typo guard); set them right with offstage advance and wages paid.`, ...wl, ...food].join("\n");
    }
    const lines = await runDays(j, t.lastDay, now);
    await setTime(j, now);
    return [...lines, ...food].join("\n");
  }

  case "food": {
    // Food and water (issue #80, brief briefs/food-and-water.md): the DM switches the count on away from anywhere that
    // sells food; at each dawn code takes a day's food off each sheet, counts the days without, calls the book's
    // Endurance tests and applies what they give (Malus Narrator food.js and food-engine.js).
    const F = globalThis.MalusFood;
    if (!F?.act) return "Food and water: not loaded (the Malus Narrator module's food.js). Reload the window (F5) after a deploy.";
    const op = lc(a.op ?? "status");
    if (!["status", "forage"].includes(op) && !clockIsMine()) return otherClock();
    const j = await journal();
    const { action, space, ...rest } = a;
    return String(await F.act(SPACE, rest, foodCtx(j)));
  }

  case "mail": {
    // Letters that take days, and may come late, opened or never (issue #183, brief briefs/slow-mail.md): the DM decides
    // what befalls one, code works out the days from the road and delivers on the day (Malus Narrator mail.js).
    const M = globalThis.MalusMail;
    if (!M?.act) return "Refused: mail is not loaded (the Malus Narrator module's mail.js). Reload the window (F5) after a deploy.";
    if (!["list", "clear"].includes(lc(a.op ?? "list")) && !clockIsMine()) return otherClock();
    const { action, space, ...rest } = a;
    return String(await M.act(rest, mailCtx(await journal())));
  }

  case "market": {
    // What makes things dear in a place (issue #215, brief briefs/moving-prices.md): a failed harvest, foul weather, a fair, a
    // shortage the DM calls. The shop asks the marked price by itself (Malus Narrator market.js, market-engine.js, shop.js).
    const M = globalThis.MalusMarket;
    if (!M?.act) return "Refused: prices that move are not loaded (the Malus Narrator module's market.js). Reload the window (F5) after a deploy.";
    const looks = lc(a.op) === "town" && !["size", "wealth", "makes"].some(k => a[k] != null);   // a town's card is a look-up
    if (!["list", "clear"].includes(lc(a.op ?? "list")) && !looks && !clockIsMine()) return otherClock();
    const { action, space, ...rest } = a;
    return String(await M.act(SPACE, rest, townCtx(await journal())));
  }

  case "world": {
    // The world timeline (world timeline Build 1, #30; brief briefs/world-timeline.md, Design section 4): what has happened
    // in the world, worked out by code from the one data file. Malus Narrator's world.js keeps the world state on this
    // space's journal and answers; the test sandbox has its own world.
    const W = globalThis.MalusWorld;
    if (!W?.act) return "World timeline: not loaded (the Malus Narrator module's world.js). Reload the window (F5) after a deploy.";
    const j = await journal();
    await ensureTime(j);
    const { action, space, ...rest } = a;
    return String(await W.act(SPACE, rest));
  }

  case "offstage": {
    // Hidden clocks for factions and NPCs acting while the party is elsewhere. Players never see them.
    // (Not the same as DM Tools "clock", the visible Global Progress Clocks countdown.)
    const op = lc(a.op ?? "list");
    const j = await journal();
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []);
    const save = l => j.update({ "flags.world.dmHelperClocks": l });
    const find = id => list.find(c => c.id === id || lc(c.name) === lc(id)) ?? list.find(c => lc(c.name).includes(lc(id)));
    if (op === "list") return clockList(list, a.all === true);
    if (op === "clear") { await save([]); return `cleared ${list.length} offstage clock(s)`; }
    if (op === "add") {
      let fell = null;
      if (a.fallen !== undefined) {                  // a fallen PC's clock (#82 Build 2): tied to its NPC sheet, the last step held
        const F = globalThis.MalusFallen;
        if (!F?.clockTie) return "fallen: needs the Malus Narrator module (fallen.js did not load)";
        fell = F.clockTie(a.fallen, SPACE, a.lastWaitsFor || null);
        if (fell.error) return `Refused: ${fell.error}.`;
        const has = list.find(x => !x.finished && (x.fallenActor === fell.id || lc(x.fallen) === lc(fell.name)));
        if (has) return `Refused: ${fell.name} has a clock already (${has.id} "${has.name}"): one hidden clock for each fallen.`;
      } else if (a.lastWaitsFor !== undefined) return "Refused: lastWaitsFor goes with fallen: \"<the fallen's name>\" (only a fallen PC's clock waits for a player's new character).";
      const made = newClock(list, fell ? { ...a, name: a.name ?? fell.name, source: a.source ?? "fallen PC (Core p. 183)" } : a);
      if (made.error) return made.error;
      const c = made.clock;
      let tied = "";
      if (fell) {
        c.fallen = fell.name; c.fallenActor = fell.id;
        if (fell.waitsFor) c.lastWaitsFor = fell.waitsFor;
        const bad = globalThis.MalusFallen.clockError(c);
        if (bad) return `Refused: ${bad}.`;
        tied = `\nThis is the fallen ${fell.name}'s clock${c.lastWaitsFor ? `: its last step waits until ${c.lastWaitsFor} has a new character in play` : " (no player's login is known for it: nothing holds its last step)"}. ` +
          `It changes offstage only where a step says so: then "> Do: mutate ${fell.name}, body" or ", mind".`;
      }
      if (a.nemesis !== undefined) {                 // a leader's Ambition (nemesis traits, #98): three or four steps, one clock
        if (!globalThis.MalusNemesis) return "nemesis: needs the Malus Narrator module (nemesis.js did not load)";
        const nems = nemsOf(j), t = globalThis.MalusNemesis.tie(nems, a.nemesis, c, list);
        if (t.error) return `Refused: ${t.error}.`;
        await nemesisSave(j, nems);
        tied = `\nThis is ${t.rec.name}'s Ambition: each step reached gives him one level of Luck, up to his Fellowship Bonus.`;
      }
      list.push(c);
      await ensureTime(j);
      await save(list);
      return `added ${clockText(c)}${tied}\nHidden from every player. It moves when game time passes (use pass); you hear its steps in pass answers and your digest.`;
    }
    const c = find(String(a.id ?? ""));
    if (!c) return `no offstage clock "${a.id ?? ""}"; ids: ${list.map(x => `${x.id} "${x.name}"`).join(", ") || "none"}`;
    const by = Math.max(1, Number(a.by ?? 1) || 1);
    if (op === "advance") {
      const lines = [];
      const nems = c.nemesis ? nemsOf(j) : null;
      for (let i = 0; i < by && !c.finished && !lastHeld(c); i++) lines.push(reach(c, today(), nems));
      await save(list);
      if (nems?.changed) await nemesisSave(j, nems);
      if (lastHeld(c)) lines.push(`${c.id} "${c.name}": its last step is held: ${c.fallen ?? "it"} does not cross the party's path until ${c.lastWaitsFor} has a new character in play.`);
      return lines.join("\n") || `${c.id} is already finished`;
    }
    if (op === "setback") {
      if (a.days !== undefined) {                    // delay the next step
        const days = Math.max(1, Number(a.days) || 1);
        if (c.pace === "dates") for (const s of c.steps.slice(c.done ?? 0)) { if (s.day != null) s.day += days; }
        else if (c.pace === "every") c.nextAt = (c.nextAt ?? c.start + c.every) + days;
        else c.hold = Math.max(c.hold ?? 0, today() + days + 1);
        await save(list);
        return `${c.id} "${c.name}" set back ${days} day(s): ${clockText(c)}`;
      }
      let undone = 0;                                 // undo the latest steps that left no found trace
      while (undone < by && (c.done ?? 0) > 0) {
        const s = c.steps?.[c.done - 1];
        if (s?.found) break;
        if (s) delete s.reached;
        c.done--; undone++;
      }
      c.finished = false;
      await save(list);
      return `${c.id} "${c.name}": ${undone} step(s) undone${undone < by ? " (a step whose trace the party has found can't be undone)" : ""}. ${c.done} of ${clockTotal(c)} done now.`;
    }
    if (op === "pause" || op === "resume") { c.paused = op === "pause"; await save(list); return `${c.id} "${c.name}" ${op === "pause" ? "paused" : "running again"}`; }
    if (op === "found") {
      const k = Number(a.step);
      const s = c.steps?.[k - 1];
      if (!s || s.reached == null) return `${c.id} has no reached step ${a.step ?? ""}; steps done: ${c.done ?? 0}`;
      s.found = true;
      await save(list);
      return `${c.id} "${c.name}" step ${k}: trace marked found (${s.trace || "no trace"})`;
    }
    if (op === "edit") {
      if (a.lastWaitsFor !== undefined) {            // who a fallen's last step waits for; "" lifts the hold (Dustin's word: the player left)
        if (!c.fallen) return `Refused: ${c.id} is not a fallen PC's clock: nothing waits.`;
        const u = a.lastWaitsFor ? game.users.find(x => x.name !== "Claude" && lc(x.name) === lc(a.lastWaitsFor)) : null;
        if (a.lastWaitsFor && !u) return `Refused: no login called "${a.lastWaitsFor}".`;
        if (u) c.lastWaitsFor = u.name; else delete c.lastWaitsFor;
        if (a.steps === undefined) { await save(list); return `edited: ${clockText(c)}`; }
      }
      const parsed = parseSteps(a.steps, today());
      if (parsed.error) return parsed.error;
      c.steps = (c.steps ?? []).slice(0, c.done ?? 0).concat(parsed.steps);
      c.size = c.steps.length ? null : c.size;
      c.finished = (c.done ?? 0) >= clockTotal(c) && clockTotal(c) > 0;
      { const bad = globalThis.MalusNemesis?.stepsError(c) ?? globalThis.MalusFallen?.clockError?.(c); if (bad) return `Refused: ${bad}.`; }
      await save(list);
      return `edited: ${clockText(c)}`;
    }
    if (op === "remove") { await save(list.filter(x => x !== c)); return `removed ${c.id} "${c.name}"`; }
    return "offstage ops: add {name, goal, source, steps | size, pace?, speed?, every?, fallen?, lastWaitsFor?} | list {all?} | advance {id, by?} | setback {id, by? | days?} | pause {id} | resume {id} | found {id, step} | edit {id, steps | lastWaitsFor} | remove {id} | clear";
  }

  case "adventure": {
    // Loaded adventures (issue #55): list | start {slug} | part {slug, n} | scene {slug, id} | finish {slug}.
    // A pack does nothing until its adventure is started (decision 10); finishing keeps its maps, sheets and cards (13).
    const op = lc(a.op ?? "list");
    const j = await journal();
    const st = advOf(j);
    const got = await bridgeJSON(`/adventures?mode=${SANDBOX ? "tutorial" : "campaign"}`);
    if (got?.error) return `adventure: ${got.error}. The packs are read through the bridge: is it running (Start Malus)?`;
    const packs = got.packs ?? [];
    if (!packs.length) return SANDBOX ? "No adventure is loaded in the sandbox: packs are never loaded there."
      : "No adventure is loaded (adventures\\ in the DM kit is empty). A load is Dustin's word: \"load <adventure>\".";
    // A long book (Build 3): each clock belongs to a part ("part" in clocks.json; none is the first part) and starts the
    // day the party reaches that part, its inDays counted from then. The last part loaded, with more in the outline, is
    // Dustin's word away ("load the next part"); Check Malus shows it yellow.
    const firstN = p => Math.min(...p.parts.map(x => x.n));
    const clockPart = (p, c) => (Number.isInteger(c?.part) ? c.part : firstN(p));
    const lastLoadedNote = (p, n) => n === loadedTo(p) && p.parts.some(x => x.n > n && !x.loaded)
      ? `\nPart ${n} is the last part loaded of ${p.parts.length}: when the party nears its end, say so to Dustin out of the game; the next part is his word ("load the next part"). Check Malus shows it yellow meanwhile.` : "";
    const addClocks = (p, n, day) => {
      const clocks = foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []);
      const made = [];
      for (const spec of (p.clocks ?? []).filter(c => clockPart(p, c) === n)) {
        const r = newClock(clocks, spec, day);
        if (r.error) return { error: `its clock "${spec?.name ?? "?"}" is not right (${r.error})` };
        Object.assign(r.clock, { adventure: p.slug, adventurePart: n });
        clocks.push(r.clock);
        made.push(r.clock);
      }
      return { clocks, made };
    };
    const madeText = (made, day) => {
      const dueNow = made.flatMap(c => c.steps.filter(x => x.day === day).map(x => `${c.id}: ${x.text}`));
      return (made.length ? `Offstage clocks added, hidden from every player: ${made.map(c => `${c.id} "${c.name}"`).join(", ")}.` : "") +
        (dueNow.length ? `\nDue today, the day it starts (a clock moves only as days pass, so play these as the book has them and offstage advance each when it happens): ${dueNow.join("; ")}.` : "");
    };
    const line = p => {
      const v = st[p.slug];
      const state = v?.state === "started" ? `STARTED ${v.startedOn ?? ""}, part ${v.part} of ${p.parts.length}` : v?.state === "finished" ? `finished ${v.finishedOn ?? ""}` : "waiting";
      return `- ${p.slug} "${p.title}": ${state}; ${p.parts.length} part(s), loaded to part ${loadedTo(p)}; ${p.scenes.length} scenes; ${(p.clocks ?? []).length} clock(s) in the pack.`;
    };
    if (op === "list") return `Loaded adventures (${packs.length}):\n${packs.map(line).join("\n")}` + await tellBridge(st);
    const want = lc(a.slug ?? a.title ?? a.name);
    const p = packs.find(x => lc(x.slug) === want) ?? packs.find(x => lc(x.title) === want);
    if (!p) return `no loaded adventure "${a.slug ?? a.title ?? ""}"; loaded: ${packs.map(x => `${x.slug} "${x.title}"`).join(", ")}`;
    const v = st[p.slug];
    const save = async () => { await j.update({ [`flags.world.dmHelperAdventures.${p.slug}`]: st[p.slug] }); return tellBridge(st); };
    if (op === "start") {
      if (v?.state === "started") return `${p.title} is already started (${v.startedOn}), at part ${v.part}.`;
      if (v?.state === "finished") return `${p.title} was finished on ${v.finishedOn}. It does not start again by itself: ask Dustin.`;
      const first = [...p.parts].sort((a, b) => a.n - b.n).find(x => x.loaded);
      if (!first) return `${p.title} has no loaded part yet: Dustin says "load the next part".`;
      const start = today();
      const got = addClocks(p, first.n, start);
      if (got.error) return `${p.title} not started: ${got.error}. Nothing changed; tell Dustin.`;
      const { clocks, made } = got;
      st[p.slug] = { state: "started", title: p.title, part: first.n, parts: p.parts.length, loaded: loadedTo(p), scenes: p.scenes.length,
        startedDay: start, startedOn: dateText(start), visited: [], clocks: made.map(c => c.id), clockParts: [first.n] };
      await ensureTime(j);
      if (made.length) await j.update({ "flags.world.dmHelperClocks": clocks });
      const told = await save();
      const later = (p.clocks ?? []).filter(c => clockPart(p, c) !== first.n).length;
      return `Started "${p.title}" on ${dateText(start)} (day 1), part ${first.n} of ${p.parts.length}. Read adventures\\${p.slug}\\outline.md and ${first.file.replace(/\//g, "\\")} now if you have not.\n` +
        (made.length ? madeText(made, start) : `The pack gives no offstage clocks${later ? " for this part" : ""}.`) +
        (later ? `\n${later} more clock(s) belong to later parts: each starts when adventure part moves there.` : "") + lastLoadedNote(p, first.n) + told;
    }
    if (!v || v.state === "waiting") return `${p.title} is not started: adventure {op: "start", slug: "${p.slug}"} once the party takes its hook.`;
    if (op === "part") {
      if (v.state !== "started") return `${p.title} is finished.`;
      const n = Number(a.n), part = p.parts.find(x => x.n === n);
      if (!part) return `${p.title} has parts ${p.parts.map(x => x.n).join(", ")}; no part ${a.n ?? ""}.`;
      if (!part.loaded) return `Part ${n} of ${p.title} is not loaded yet: tell Dustin, who says "load the next part".`;
      // this part's own clocks, once: they start today, the day the party reaches it
      const had = v.clockParts ?? [firstN(p)];
      let made = [];
      if (!had.includes(n)) {
        const day = today();
        const got = addClocks(p, n, day);
        if (got.error) return `${p.title} stays at part ${v.part}: ${got.error}. Nothing changed; tell Dustin.`;
        made = got.made;
        if (made.length) await j.update({ "flags.world.dmHelperClocks": got.clocks });
        v.clocks = [...(v.clocks ?? []), ...made.map(c => c.id)];
        v.clockParts = [...had, n];
      }
      Object.assign(v, { part: n, parts: p.parts.length, loaded: loadedTo(p), scenes: p.scenes.length });
      const told = await save();
      return `${p.title} is at part ${n} of ${p.parts.length}: read ${part.file.replace(/\//g, "\\")} (adventures\\${p.slug}\\).` +
        (made.length ? `\n${madeText(made, today())}` : "") + lastLoadedNote(p, n) + told;
    }
    if (op === "scene") {
      const sc = p.scenes.find(x => lc(x.id) === lc(a.id));
      if (!sc) return `${p.title} has no scene "${a.id ?? ""}"; scenes: ${p.scenes.map(x => x.id).join(", ")}`;
      v.visited = [...new Set([...(v.visited ?? []), sc.id])];
      v.scenes = p.scenes.length;
      const told = await save();
      return `${p.title}: scene ${sc.id} marked visited (${v.visited.length} of ${p.scenes.length}).` + told;
    }
    if (op === "finish") {
      if (v.state === "finished") return `${p.title} was already finished on ${v.finishedOn}.`;
      const clocks = foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []);
      const stopped = clocks.filter(c => c.adventure === p.slug && !c.finished);
      for (const c of stopped) { c.finished = true; c.stopped = true; }
      if (stopped.length) await j.update({ "flags.world.dmHelperClocks": clocks });
      Object.assign(v, { state: "finished", finishedOn: dateText(today()) });
      const told = await save();
      let prices = "";                     // a failed harvest and foul weather last until the next adventure ends (#215)
      try { prices = await globalThis.MalusMarket?.over?.(SPACE, townCtx(j)) ?? ""; } catch (e) { console.warn("DM Helper | prices", e); }
      return `${p.title} finished on ${v.finishedOn}: out of the start-of-session reading. ${stopped.length ? `Clocks stopped: ${stopped.map(c => `${c.id} "${c.name}"`).join(", ")}.` : "No clock of it was still running."} ` +
        "Its maps, sheets and cards stay where they are; clearing them out is only on Dustin's word." + (prices ? `\n${prices}` : "") + told;
    }
    return 'adventure ops: list | start {slug} | part {slug, n} | scene {slug, id} | finish {slug}';
  }

  case "wages": {
    // The wage ledger. Pay goes through the WFRP4e system's own pay request card, which the player
    // clicks; the DM and this helper never take coin off a PC's sheet.
    const op = lc(a.op ?? "list");
    const j = await journal();
    const cfg = cfgOf(j);
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperLedger") ?? []);
    const save = l => j.update({ "flags.world.dmHelperLedger": l });
    const now = today();
    if (op === "list") return list.length ? list.map(wagesText).join("\n") : "nobody on wages";
    if (op === "clear") { await save([]); return `cleared ${list.length} wage record(s)`; }
    if (op === "settle") {
      // From upkeep.js: a player's "Paid by" chat card. Records it if it answers one of our pay requests.
      const amt = Number(a.amount);
      let hit = null;
      for (const h of list) for (const r of h.requests ?? []) {
        if (r.user === a.user && Math.abs(r.bp - amt) < 0.5 && (!hit || r.t < hit.r.t)) hit = { h, r };
      }
      if (!hit) return "";
      const { h, r } = hit;
      h.requests = h.requests.filter(x => x !== r);
      h.payments.push({ bp: amt, by: String(a.by ?? r.payer), day: now, note: "pay request card", msg: a.msg ?? null });
      if (owedOn(h, now) <= 0.5) { h.missed = 0; h.dueDay = null; }
      await save(list);
      return `Wages: ${a.by ?? r.payer} paid ${h.name} ${coin(amt)}. Paid up to ${dateText(paidUpTo(h))}.`;
    }
    if (op === "employ") {
      if (!a.who || !a.employer) return 'employ needs who (a hireling rolled with place, by name or number with place, or an NPC actor\'s name), employer (the PC who struck the deal), job, and wage if they haggled ("9 SS", per: "day" or "week")';
      const found = await findRolled(j, a.who, a.place);
      const rec = found?.rec ?? null;
      const actor = (rec?.actorId && game.actors.get(rec.actorId)) || game.actors.find(x => x.type !== "character" && lc(x.name) === lc(a.who))
        || game.actors.find(x => x.type !== "character" && lc(x.name).startsWith(lc(a.who))) || null;
      if (!rec && !actor) return `no hireling or NPC "${a.who}" (roll them with place first, or give an NPC actor's name)`;
      const emp = findCharacter(a.employer);
      if (!emp) return `employer must be a player character's name; no character "${a.employer}"`;
      const base = rec ?? { profile: actor?.name, status: actor?.system?.details?.status?.value };
      const ship = !rec && actor?.type === "vehicle" ? actor : null;   // her whole crew, on one line
      const ask = ship ? crewAsking(ship) : asking(base);
      const per = lc(a.per) === "week" ? "week" : "day";
      let agreed = a.wage !== undefined ? parseCoin(a.wage) : ask ? (per === "week" ? ask.week : ask.day) : null;
      if (a.wage !== undefined && agreed === null) return 'wage needs coin units, like "9 SS" or "3 GC 12 SS"';
      if (agreed === null) return `${actor?.name ?? a.who} has no profile or Status to price them by; give wage: "<what was agreed>"`;
      const name = ship ? `the crew of ${ship.name}` : rec?.name ?? actor.name;
      if (list.some(h => h.status === "employed" && lc(h.name) === lc(name))) return `${name} is already on wages: ${list.find(h => h.status === "employed" && lc(h.name) === lc(name)).id}`;
      const hk = rec ? hooksOf(rec) : {};
      const n = Math.max(0, ...list.map(h => Number(String(h.id).replace(/^h/, "")) || 0)) + 1;
      const dayBP = per === "week" ? agreed / weekLength() : agreed;
      const h = { id: `h${n}`, name, profile: rec?.profile ?? null, place: found?.place ?? null, actorId: ship ? null : rec?.actorId ?? actor?.id ?? null,
        employer: emp.name, job: String(a.job ?? ""), per, agreed: `${coin(agreed)} a ${per}`, rates: [{ from: now, bp: dayBP }],
        start: now, end: null, status: "employed", payments: [], danger: [], doubleDays: a.doubleDays !== undefined ? !!a.doubleDays : !!hk.doubleDays,
        hooks: hk, personality: rec?.personality ?? "", missed: 0, dueDay: null, dueBP: 0, requests: [], late: [], created: Date.now() };
      const adv = a.advance !== undefined ? parseCoin(a.advance) : null;
      if (adv) h.payments.push({ bp: adv, by: emp.name, day: now, note: "advance" });
      list.push(h);
      await ensureTime(j);
      await save(list);
      let next = null;
      for (let k = 0; k <= 2 * weekLength(); k++) if (isPayday(h, now + k, cfg)) { next = now + k; break; }
      const out = [`Employed ${name} (${h.id}) for ${emp.name}${h.job ? `: ${h.job}` : ""}. Agreed ${h.agreed} (${coin(dayBP)} for each day worked), from ${dateText(now)}.` +
        `${ask && agreed !== (per === "week" ? ask.week : ask.day) ? ` They had asked: ${ask.text.replace(/^asks? /, "")}.` : ""}`,
        `Payday: every ${cfg.payday ?? PAYDAY}${next != null ? `, next ${dateText(next)}` : ""}; pay counted per day worked.${adv ? ` Advance ${coin(adv)} paid: paid up to ${dateText(paidUpTo(h))}.` : ""}`];
      const notes = [];
      if (h.doubleDays) notes.push("Work Ethic: demands double pay if expected to work on Marktag and Festag (counted automatically; doubleDays: false if they rest those days)");
      if (hk.conArtist) notes.push("Work Ethic: a con artist who demands money up front and won't be around when an actual job needs doing");
      if (hk.miserly) notes.push("Miserly: doesn't care much about a good wage but can't bear to part with money");
      if (hk.pettyTheft) notes.push("Personality: compulsion to commit petty theft");
      if (hk.rogue) notes.push("Template: Reformed Rogue (criminal past)");
      if (BOOK_NOTES[h.profile]) notes.push(`Core p. 309: a ${h.profile} ${BOOK_NOTES[h.profile]}`);
      if (notes.length) out.push(`For you only (Up in Arms p. 116 unless marked): ${notes.join("; ")}.`);
      out.push(`If the job turns unexpectedly dangerous: wages {op: "danger", id: "${h.id}"}. On payday they ask for their pay in character; let the player pay with wages {op: "request", id: "${h.id}"}.`);
      if (!ship) out.push(`On a map with ${emp.name}, ${name} follows ${emp.name} by itself (outside a fight); a > Move: line or a doing of yours makes it wait there, and "> NPC: ${name}, follows ${emp.name}" starts it again.`);
      return out.join("\n");
    }
    const h = list.find(x => x.id === a.id || lc(x.name) === lc(a.id)) ?? list.find(x => lc(x.name).includes(lc(a.id ?? "\u0000")));
    if (op === "danger" && a.all) {
      const on = list.filter(x => x.status === "employed");
      return on.length ? on.map(x => dangerText(x)).join("\n") : "nobody on wages";
    }
    if (!h) return `no wage record "${a.id ?? ""}"; ids: ${list.map(x => `${x.id} ${x.name}`).join(", ") || "none"}`;
    if (op === "danger") {
      if (a.passed === undefined) return dangerText(h);
      if (a.passed === true || lc(a.passed) === "true") return `${h.name} (${h.id}): the Leadership Test passed, so no extra pay (Core p. 309).`;
      const days = Math.max(1, Number(a.days ?? 1) || 1);
      for (let k = 0; k < days; k++) if (!h.danger.includes(now + k)) h.danger.push(now + k);
      await save(list);
      return `${h.name} (${h.id}): double pay for ${days} day(s) from ${dateText(now)} (Core p. 309: unexpectedly dangerous work, Leadership Test failed). Owed now: ${coin(owedOn(h, now))}.`;
    }
    if (op === "request") {
      const amt = a.amount !== undefined ? parseCoin(a.amount) : Math.round(owedOn(h, now));
      if (a.amount !== undefined && amt === null) return 'amount needs coin units, like "1 GC 4 SS"';
      if (!(amt > 0)) return `${h.name} is owed nothing right now (paid up to ${dateText(paidUpTo(h))}).`;
      const payerName = a.payer ?? h.employer;
      let party = null, user = null, viaGM = false;
      try { party = await import("/modules/malus-narrator/party.js"); } catch (e) {}
      // an exact name first (tutorial copies included), then the party's own matching
      let pc = game.actors.find(x => x.type === "character" && !x.getFlag?.("world", "fallen") && lc(x.name) === lc(payerName)) ?? (party ? party.resolve(payerName).pc : findCharacter(payerName)) ?? null;
      if (!pc) return `no character "${payerName}"`;
      const owners = game.users.filter(u => u.active && !u.isGM && u.name !== "Claude" && pc.testUserPermission(u, "OWNER"));
      user = owners.find(u => u.character?.id === pc.id) ?? owners[0] ?? null;
      if (!user && party) {
        const base = party.isTutorialCopy(pc) ? game.actors.get(pc.getFlag("world", "tutorialOf")) ?? pc : pc;
        const g = party.gmUser();
        if (base.id === party.gmPC()?.id && g?.active) { user = g; viaGM = true; }
      }
      if (!user) return `No player of ${pc.name} is logged in, so no pay request was posted. Ask again when they are on, or record coin handed over in play with wages {op: "paid", id: "${h.id}"}.`;
      const PayMsg = CONFIG.ChatMessage.dataModels?.pay;
      if (!PayMsg?.createPayMessage) return "the WFRP4e pay request card isn't available in this system version; record payment with paid";
      const from = paidUpTo(h) + 1, n = Math.max(1, now - from + 1);
      const label = `Wages: ${h.name}, ${n} day${n === 1 ? "" : "s"}`;
      h.requests = (h.requests ?? []).filter(r => Date.now() - r.t < 7 * 86400000);
      h.requests.push({ bp: amt, user: user.id, payer: pc.name, t: Date.now(), label });
      await save(list);
      PayMsg.createPayMessage(payString(amt), { product: label, player: user.name }, { flags: { world: { dmHelperWage: { id: h.id, bp: amt } } } });
      return `Pay request card for ${coin(amt)} ("${label}") whispered to ${user.name}${viaGM ? ` (the GM window, where ${pc.name} is played)` : ""}. ` +
        `When they click Pay, the ledger records it and your digest says so. Never take the coin off the sheet yourself.`;
    }
    if (op === "paid") {
      const amt = a.amount !== undefined ? parseCoin(a.amount) : Math.round(owedOn(h, now));
      if (!(amt > 0)) return a.amount !== undefined ? 'amount needs coin units, like "1 GC 4 SS"' : `${h.name} is owed nothing right now`;
      const by = String(a.by ?? h.employer);
      h.payments.push({ bp: amt, by, day: now, note: String(a.note ?? "recorded by the DM") });
      if (owedOn(h, now) <= 0.5) { h.missed = 0; h.dueDay = null; }
      await save(list);
      return `Wages: ${by} paid ${h.name} ${coin(amt)}. Paid up to ${dateText(paidUpTo(h))}.${owedOn(h, now) > 0.5 ? ` Still owed: ${coin(owedOn(h, now))}.` : ""}`;
    }
    if (op === "late") {
      if (a.sl === undefined && a.passed === undefined) return `late needs sl: the SL of ${h.employer}'s player's Leadership Test${h.lateDiff ? ` (${h.lateDiff})` : ""}`;
      const sl = String(a.sl ?? "").trim();
      const failed = a.passed === false || lc(a.passed) === "false" || (a.passed === undefined && (/^-/.test(sl) || Number(sl) < 0));
      const left = owedOn(h, now);
      let res, text;
      if (!failed) { res = "stays"; text = `${h.name} stays, and grumbles: play it from their rolled personality${h.personality ? ` (${h.personality})` : ""}.`; }
      else if (Number(sl) <= -4 || thieving(h)) {
        res = "absconds";
        text = `${h.name} leaves and takes valuables as compensation (Up in Arms p. 111)${thieving(h) && !(Number(sl) <= -4) ? ", as their thieving streak says" : ""}. ` +
          `What they take is your call, from what they carry or can reach, about the value owed (${coin(left)}); taking from a PC's person or pack still needs the usual opposed test. ` +
          `Mark it with wages {op: "left", id: "${h.id}", note: "absconded"} when they go.`;
      } else { res = "leaves"; text = `${h.name} leaves at the next safe moment (Up in Arms p. 111). Mark it with wages {op: "left", id: "${h.id}"} when they go.`; }
      h.late.push({ day: now, sl, result: res });
      await save(list);
      return `${text} (Dustin's table rule for late pay, not a book rule.)`;
    }
    if (op === "raise") {
      const per = lc(a.per ?? h.per) === "week" ? "week" : "day";
      const bp = parseCoin(a.wage);
      if (bp === null) return 'raise needs wage with coin units, like "10 SS"';
      h.rates.push({ from: now, bp: per === "week" ? bp / weekLength() : bp });
      h.per = per; h.agreed = `${coin(bp)} a ${per}`;
      await save(list);
      return `${h.name} (${h.id}) now earns ${h.agreed} from ${dateText(now)}.`;
    }
    if (op === "dismiss" || op === "left") {
      h.status = op === "dismiss" ? "dismissed" : "left";
      h.end = now;
      if (a.note) h.note = String(a.note);
      await save(list);
      const fin = owedOn(h, now);
      return `${h.name} (${h.id}) ${op === "dismiss" ? "dismissed" : "has left"} on ${dateText(now)}. ` +
        (fin > 0.5 ? `Final pay owed: ${coin(fin)} (request or paid settles it).` : "Nothing owed.") + " The record stays as history.";
    }
    return "wages ops: employ {who, employer, job, wage?, per?, advance?, place?} | list | request {id, payer?, amount?} | paid {id, amount?, by?} | " +
      "danger {id | all: true, passed?, days?} | late {id, sl} | raise {id, wage, per?} | dismiss {id} | left {id, note?} | clear";
  }

  case "soundscape": {
    // a.op: status (default) | play {mood|url} | resume | stop | set {scene?, mood|url, title?, volume?} |
    //       keep {scene?} | clear {scene?} | moods | mood {name, url, title?, volume?}
    const { action, ...rest } = a;
    const op = lc(rest.op ?? "status");
    if (["set", "keep", "clear"].includes(op) && !rest.scene) rest.scene = playersScene()?.id;
    const r = await soundscape({ ...rest, op });
    if (r === null) return "the soundscape part of the malus-narrator module isn't installed";
    return typeof r === "string" ? r : JSON.stringify(r);
  }

  case "accounts": {
    // Open accounts: who holds, owes and promised what. Entries: promise, debt, reward, carried, stash, banked, held, reminder.
    const j = await journal();
    const store = accOf(j);
    const op = lc(a.op ?? "list"), now = today();
    const byId = id => store.list.find(e => e.id === String(id ?? ""));
    if (op === "add") {
      const kind = lc(a.kind);
      if (!ACC_KINDS.includes(kind)) return `accounts add needs kind: ${ACC_KINDS.join(" | ")}`;
      if (!a.text && !a.item) return "accounts add needs text (written as the party knows it)";
      const amount = a.amount !== undefined && a.amount !== "" ? parseCoin(a.amount) : null;
      if (a.amount !== undefined && a.amount !== "" && amount === null) return `can't read the amount "${a.amount}": use coin units, like "12 SS" or "2 GC 5 SS"`;
      if (kind === "reward" && amount === null) return "A reward needs a number: say the amount first (if the NPC named none, the NPC names one now), then add it with amount.";
      const due = dueDay(a, now);
      if (Number.isNaN(due)) return `can't read the date "${a.by ?? a.inDays}": use "17 Brauzeit 2512" or inDays: N`;
      const pcActor = a.pc ? findActor(a.pc) : null;
      if (a.pc && !pcActor && kind === "carried") return `no actor called "${a.pc}"`;
      store.seq = (store.seq ?? 0) + 1;
      const e = {
        id: `a${store.seq}`, kind, text: String(a.text ?? a.item), state: "open", since: now, added: Date.now(),
        ...(a.who ? { who: String(a.who) } : {}), ...(pcActor ? { pc: pcActor.name } : a.pc ? { pc: String(a.pc) } : {}),
        ...(amount !== null ? { amount } : {}), ...(a.item ? { item: String(a.item) } : {}), ...(a.where ? { where: String(a.where) } : {}),
        ...(a.result ? { result: String(a.result) } : {}), ...(a.lands ? { lands: String(a.lands) } : {}),
        ...(due !== undefined ? { due } : {}), ...(a.note ? { note: String(a.note) } : {}), ...(a.taint ? { taint: true } : {}),
        dir: a.dir ? String(a.dir) : kind === "debt" ? "party-owes" : kind === "promise" ? "party" : undefined,
        hidden: kind === "held" ? true : a.hidden !== undefined ? !!a.hidden : kind === "reminder",
      };
      if (e.dir === undefined) delete e.dir;
      store.list.push(e);
      await accSave(j, store);
      const h = holderCheck(e);
      return `Added ${accLine(e, now)}.${h ? ` Check: ${h}.` : ""}${e.hidden ? "" : ` Shown on the "${LEDGER}" page.`}`;
    }
    if (op === "list") {
      const kinds = a.kind ? [lc(a.kind)] : ACC_KINDS;
      const cut = now - 30;
      // closed: true lists every closed entry ever, newest first (record-keeping gaps, issue #76, 2026-11-27: "did we ever
      // pay the smith?" at session 60); search: words that must all be in the entry (text, who, PC, item, place, notes,
      // outcome), on open entries too
      const words = String(a.search ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const hay = e => lc([e.text, e.who, e.pc, e.item, e.where, e.note, e.result, e.outcome, e.lands, e.kind].filter(Boolean).join(" "));
      const hits = e => words.every(w => hay(e).includes(w));
      if (a.closed === true) {
        const rows = store.list.filter(e => kinds.includes(e.kind) && !isOpen(e) && hits(e)).sort((x, y) => (y.closed ?? 0) - (x.closed ?? 0));
        if (!rows.length) return `no closed ${a.kind ? `${a.kind} ` : ""}entries${words.length ? ` with "${words.join(" ")}"` : ""}`;
        return [`Closed entries${words.length ? ` with "${words.join(" ")}"` : ""}, newest first (${rows.length}):`,
          ...rows.map(e => `- ${ACC_TITLE[e.kind] ?? e.kind}: ${accLine(e, now)}.`)].join("\n");
      }
      const rows = store.list.filter(e => kinds.includes(e.kind) && (isOpen(e) || ((a.all || words.length) && (e.closed ?? now) >= cut)) && hits(e));
      if (!rows.length) return words.length ? `no open ${a.kind ? `${a.kind} ` : ""}entries with "${words.join(" ")}" (closed ones: closed: true)` : a.kind ? `no open ${a.kind} entries` : "no open accounts";
      const out = [];
      for (const k of kinds) {
        const r = rows.filter(e => e.kind === k);
        if (!r.length) continue;
        out.push(`${ACC_TITLE[k]}:`);
        for (const e of r) { const h = holderCheck(e); out.push(`- ${accLine(e, now)}${h ? `. Check: ${h}` : ""}.`); }
      }
      return out.join("\n");
    }
    if (op === "due") {
      const days = Math.max(0, Number(a.days ?? 3));
      const rows = store.list.filter(e => isOpen(e) && Number.isFinite(e.due) && e.due <= now + days).sort((x, y) => x.due - y.due);
      return rows.length ? `Due within ${days} days (today is ${dateText(now)}):\n` + rows.map(e => `- ${accLine(e, now)}.`).join("\n")
        : `Nothing falls due within ${days} days.`;
    }
    if (op === "clear") {
      const n = store.list.length;
      await accSave(j, { seq: 0, list: [] });
      return `Cleared ${n} account entr${n === 1 ? "y" : "ies"} (new campaign).`;
    }
    const e = byId(a.id);
    if (!e) return `no account "${a.id ?? ""}" (accounts {op: "list"} shows the ids)`;
    if (op === "close") {
      e.state = "closed"; e.outcome = String(a.outcome ?? "settled"); e.closed = now; e.closedAt = Date.now();
      await accSave(j, store);
      return `Closed ${accLine(e, now)}.`;
    }
    if (op === "reopen") { e.state = "open"; delete e.outcome; delete e.closed; await accSave(j, store); return `Reopened ${accLine(e, now)}.`; }
    if (op === "edit") {
      if (a.kind !== undefined) { if (!ACC_KINDS.includes(lc(a.kind))) return `kind must be one of ${ACC_KINDS.join(", ")}`; e.kind = lc(a.kind); }
      for (const f of ["text", "who", "item", "where", "result", "lands", "note", "dir"]) if (a[f] !== undefined) { if (a[f] === "" || a[f] === null) delete e[f]; else e[f] = String(a[f]); }
      if (a.pc !== undefined) { if (!a.pc) delete e.pc; else e.pc = findActor(a.pc)?.name ?? String(a.pc); }
      if (a.amount !== undefined) { if (a.amount === "" || a.amount === null) delete e.amount; else { const v = parseCoin(a.amount); if (v === null) return `can't read the amount "${a.amount}"`; e.amount = v; } }
      if (a.by !== undefined || a.inDays !== undefined) {
        if (a.by === "" || a.by === null) delete e.due;
        else { const d = dueDay(a, now); if (Number.isNaN(d)) return `can't read the date "${a.by ?? a.inDays}"`; e.due = d; delete e.overdueSaid; }
      }
      if (a.hidden !== undefined) e.hidden = !!a.hidden;
      if (a.taint !== undefined) e.taint = !!a.taint;
      await accSave(j, store);
      return `Now ${accLine(e, now)}.`;
    }
    if (op === "give") {
      if (e.kind !== "carried") return `${e.id} is a ${e.kind}, not a carried thing`;
      if (!a.to) return "give needs to: the actor (or person) who has it now";
      const target = findActor(a.to);
      const from = e.pc ? findActor(e.pc) : null;
      const it = from?.items?.find(i => lc(i.name) === lc(e.item ?? e.text) || lc(i.name).startsWith(lc(e.item ?? e.text)));
      let moved = "";
      if (target && it && target.id !== from.id) {
        await target.createEmbeddedDocuments("Item", [it.toObject()]);
        await it.delete();
        moved = ` Moved the item "${it.name}" from ${from.name}'s sheet to ${target.name}'s.`;
      } else if (target && !it) {
        const onT = target.items?.find(i => lc(i.name) === lc(e.item ?? e.text) || lc(i.name).startsWith(lc(e.item ?? e.text)));
        moved = onT ? ` It is already on ${target.name}'s sheet.` : ` No item "${e.item ?? e.text}" was on ${from?.name ?? "anyone"}'s sheet, so only the record changed.`;
      }
      if (target) { e.pc = target.name; delete e.who; }
      else { e.who = String(a.to); delete e.pc; moved = ` ${a.to} is no actor, so the record says "handed to ${a.to}"${it ? `; the item is still on ${from.name}'s sheet: remove it if it really left` : ""}.`; }
      await accSave(j, store);
      return `${e.id}: ${accLine(e, now)}.${moved}`;
    }
    if (op === "remove") {
      store.list = store.list.filter(x => x.id !== e.id);
      await accSave(j, store);
      return `Removed ${e.id} (${e.kind}: ${e.text}).`;
    }
    return 'accounts ops: add {kind, text, who?, pc?, amount?, item?, where?, result?, lands?, by? | inDays?, dir?, taint?, hidden?, note?} | ' +
      "list {kind?, all?, closed?, search?} | due {days?} | close {id, outcome} | reopen {id} | edit {id, ...} | give {id, to} | remove {id} | clear";
  }

  case "people": {
    // Named people who left a map (NPC movement Build 2, #24): npc.js writes them when a "> Move: ... out" puts a token
    // away, and takes one off when a cast brings them back. A new campaign clears them.
    const op = lc(a.op ?? "list");
    const j = await journal();
    const list = j.getFlag("world", PEOPLE) ?? [];
    if (op === "list") return list.length ? `Away (${list.length}, newest first):\n` + list.slice(0, 40).map(p => `- ${personText(p)}`).join("\n") +
      (list.length > 40 ? `\n(+${list.length - 40} older)` : "") : "Nobody named has left a map.";
    if (op === "forget") {
      const want = lc(a.name ?? a.who);
      if (!want) return 'forget needs name: the person as status lists them under "Away"';
      const keep = list.filter(p => lc(p.name) !== want && lc(p.card) !== want && lc(p.key) !== want);
      if (keep.length === list.length) return `Nobody called "${a.name ?? a.who}" is on the Away list.`;
      await j.setFlag("world", PEOPLE, keep);
      return `Forgot ${list.length - keep.length} on the Away list: ${list.filter(p => !keep.includes(p)).map(p => p.name).join(", ")}.`;
    }
    if (op === "clear") {
      await j.setFlag("world", PEOPLE, []);
      return `Cleared the Away list (${list.length} ${list.length === 1 ? "person" : "people"}).`;
    }
    return "people ops: list | forget {name} | clear";
  }

  case "who-has": {
    // Which present PCs can roll a skill, at what, with which talents. Hand the moment to that PC.
    const wants = [].concat(a.skills ?? a.skill ?? []).map(s => String(s).trim()).filter(Boolean);
    if (!wants.length) return 'who-has needs skill: "Track" (or skills: ["Track", "Lore (Law)"])';
    const pcs = partyActors(a);
    if (!pcs.length) return a.tutorial ? "no tutorial copies of PCs found" : "no PCs found (a PC is a character owned by a player login)";
    const out = [];
    for (const want of wants) {
      // a talent asked by name (Read/Write, before a paper that matters: issue #28 Build 2): who has it
      const talentOf = x => itemsOf(x, "talent").find(t => lc(t.name) === lc(want) || lc(t.name).replace(/\W/g, "") === lc(want).replace(/\W/g, ""));
      if (!pcs.some(x => itemsOf(x, "skill").some(sk => lc(sk.name) === lc(want) || lc(sk.name).startsWith(`${lc(want)} (`)))
        && (pcs.some(talentOf) || /^read\s*\/?\s*write$/i.test(want))) {
        out.push(`${want} (a talent):`);
        for (const x of pcs) out.push(`- ${x.name} (${isHere(x) ? "here" : "away"}): ${talentOf(x) ? `has ${talentOf(x).name}` : `no ${want}`}.`);
        continue;
      }
      out.push(`${want}:`);
      const reps = pcs.map(x => ({ x, here: isHere(x), r: skillReport(x, want) }));
      for (const { x, here, r } of reps) out.push(`- ${x.name} (${here ? "here" : "away"}): ${r.text}.`);
      const trained = reps.filter(r => r.r.trained);
      if (trained.length === 1 && !trained[0].here) out.push(`Only ${trained[0].x.name} has ${want} trained, and they are away: give tonight's step another way in.`);
      else if (!trained.length) out.push(`Nobody has ${want} trained.`);
    }
    return out.join("\n");
  }

  case "roll": {
    // Any roll of an NPC's that is not an attack (issue #90): the system's own test from the NPC's sheet, real dice, in
    // the open; hidden: whispered to the hidden Claude login alone. Refuses a PC (theirs to roll) and an attack.
    const TE = globalThis.MalusTests;
    if (!TE?.dmRoll) return "the test engine is not loaded (Malus Narrator tests.js): press F5 in the table's window; until then say so and roll nothing by hand";
    // an NPC healer (#94): roll {who, test: "Heal", on: "<patient>", ending?: "staunch" | "dressed" | "tend"}: code applies it
    if (a.on != null && String(a.on).trim()) {
      if (!/^heal$/i.test(String(a.test ?? (a.target != null ? "heal" : "")).trim())) return 'refused: on names a patient, so the test is "Heal" (or target and ib for a healer with no sheet)';
      if (!globalThis.MalusSick?.npcHeal) return "disease and healing is not loaded (Malus Narrator sick.js): press F5 in the table's window";
      return await globalThis.MalusSick.npcHeal(a, { space: SPACE });
    }
    return await TE.dmRoll(a, { scene: playersScene(), space: SPACE });
  }

  case "notice": {
    // The unseen roll (#90 Build 2, decision 6): only noticing something hidden, never where failing costs the PC. The
    // PC's own numbers, rolled by Foundry's dice and whispered to the hidden Claude login; no player sees a die.
    const TE = globalThis.MalusTests;
    if (!TE?.notice) return "the unseen roll is not loaded (Malus Narrator tests.js): press F5 in the table's window; until then ask for the test in the open";
    return await TE.notice(a, { scene: playersScene(), space: SPACE });
  }

  case "magi": {
    // The MAGI vote (issue #113, brief briefs/magi-vote.md): the bridge asks the two other minds and counts (magi_vote.py,
    // bridge_vote.py), 15 s at most. What it answers is for the DM alone; code shows the table a death's or a ruling's line.
    const { action, space, ...call } = a;
    let pcs = [], foes = [];
    try {
      pcs = globalThis.MalusFight?.partyFacts?.(playersScene()) ?? [];
      foes = globalThis.MalusFight?.foeNames?.(playersScene()) ?? [];
    } catch (e) { console.warn("DM Helper | the table for the MAGI", e); }
    const r = await bridgeJSON("/magi", { ...call, mode: SANDBOX ? "tutorial" : "campaign", pcs, foes }, 18);
    if (r?.ok) return r.text;
    return r?.error ? `MAGI: no vote (${r.error}), so your own pick stands. Do not mention a vote.` : `refused: ${r?.why ?? "no answer"}`;
  }

  case "healer": {
    // A healer for hire (issue #94 Build 2, brief briefs/disease-and-healing.md): the book's fee on the system's pay card
    // first (shop.js's bill), the healer's Heal test rolled by code only once it is paid (Malus Narrator sick.js).
    if (!globalThis.MalusSick?.healer) return "disease and healing is not loaded (Malus Narrator sick.js): press F5 in the table's window";
    return await globalThis.MalusSick.healer(SPACE, a);
  }

  case "shop": {
    // Shopping and coin (issue #95, brief briefs/shopping.md): find, stock, offer, bill, buyer, sale, haggle on the WFRP4e
    // system's own market (Malus Narrator shop.js and shop-engine.js). The place's size on record (place {name, size})
    // is the default size; the game day keeps one stock roll for an item in a place.
    const SH = globalThis.MalusShop;
    if (!SH?.act) return "Shopping: not loaded (the Malus Narrator module's shop.js). Reload the window (F5) after a deploy.";
    const { action, space, ...rest } = a;
    const ctx = townCtx(await journal(), a.place);
    // a listed town (or one the DM made up) gives the place its size, so stock needs none; the book's size wins over
    // a place record's, and a size the DM gives in the call wins over both (#215 Build 2)
    try { ctx.placeSize = (await globalThis.MalusMarket?.sizeAt?.(SPACE, ctx))?.shop ?? ctx.placeSize; } catch (e) { console.warn("DM Helper | the town's size", e); }
    return String(await SH.act(SPACE, rest, ctx));
  }

  case "sail": {
    // Boats at sea (issue #132, brief briefs/sailing.md): one voyage at a time by verbs, out, shift, day, sight, round,
    // ram, chase, board, hull, in, and for a big ship crew, bail, test, stores, mood, morale, leave, quick, week, guns, battery, load,
    // struck (Malus Narrator sail.js and ship.js). Its hours pass by `pass`, never here.
    const SA = globalThis.MalusSail;
    if (!SA?.act) return "Sailing: not loaded (the Malus Narrator module's sail.js). Reload the window (F5) after a deploy.";
    const { action, space, ...rest } = a;
    if (["out", "shift", "day"].includes(String(rest.op ?? "").toLowerCase()) && !clockIsMine()) return otherClock();
    const read = (fn) => { try { return fn() ?? null; } catch (e) { return null; } };   // the day she puts out counts with Manann
    return String(await SA.act(SPACE, rest, { now: game.time.worldTime, S: DAYS.S, sph: DAYS.sph, off: DAYS.off,
      season: CAL?.getCurrentSeason?.()?.name ?? "summer", pcs: partyActors({}).filter(isHere),
      weekday: dayInfo(today()).weekday, monthDay: read(() => CAL.timestampToDate(game.time.worldTime).day), moon: read(() => loc(CAL.getMoonPhase(0).name)) }));
  }

  case "due": {
    // What is pending on each PC and hireling: conditions, wounds, injuries, timed effects, Corruption, reminders.
    const j = await journal();
    const lines = dueLines(j, a);
    try { lines.push(...(await globalThis.MalusFallen?.reminders?.(SPACE) ?? []).map(l => `- ${l}`)); } catch (e) { /* fallen.js not loaded */ }
    return lines.length ? `Due (${nowText()}). Apply what the rules say; this only lists:\n${lines.join("\n")}` : "Nothing pending on any PC or hireling.";
  }

  case "ambitions": {
    // XP by the book (issue #97): what each PC is working toward, read off the sheet, for the night's XP proposal.
    // Read-only: changes nothing and writes nowhere. The sandbox answers for its copies.
    const pcs = partyActors(a);
    if (!pcs.length) return a.tutorial ? "no tutorial copies of PCs found" : "no PCs found (a PC is a character owned by a player login)";
    const txt = v => String(v ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const amb = (o, k) => txt(o?.[k]) || "none set";
    const out = ["Ambitions and Grudges (read off the sheets, changes nothing). Settled ones are yours to propose at the night's end " +
      "(guide/session/xp.md); never write or pick one for a player."];
    let party = null;
    for (const x of pcs) {
      const d = x.system?.details ?? {}, e = d.experience ?? {};
      const total = Number(e.total ?? 0), spent = Number(e.spent ?? 0);
      const pa = d["personal-ambitions"] ?? {};
      out.push(`- ${x.name} (${isHere(x) ? "player here" : "player away"}): XP ${total} total, ${spent} spent, ${total - spent} unspent. ` +
        `Short-term Ambition: ${amb(pa, "short-term")}. Long-term: ${amb(pa, "long-term")}.`);
      const pty = d["party-ambitions"] ?? {};
      if (!party && (txt(pty["short-term"]) || txt(pty["long-term"]))) party = { from: x.name, ...pty };
      const dwarf = /dwarf/i.test(String(d.species?.value ?? "")) || /Dwarf/.test(String(x.getFlag?.("core", "sheetClass") ?? ""));
      const raw = x.getFlag?.("wfrp4e-dwarfs", "grudges");
      if (Array.isArray(raw)) {
        const open = raw.filter(g => g && !g.resolved);
        out.push(open.length ? `  Grudges open: ${open.map(g => `"${txt(g.offence) || "(no offence written)"}"${txt(g.perpetrator) ? ` against ${txt(g.perpetrator)}` : ""}${g.blood ? " (Blood Grudge)" : ""}`).join("; ")}.`
          : "  Grudges open: none written.");
      } else if (dwarf) {
        out.push(game.modules?.get?.("wfrp4e-dwarfs")?.active ? "  Grudges open: none written."
          : "  Grudges: kept on the Dwarf sheet, not readable here; ask the player.");
      }
      // settled in the Book of Grudges with no XP award yet (Malus Narrator grudges.js)
      const due = globalThis.MalusGrudges?.unpaidLine?.(x);
      if (due) out.push(`  ${due}`);
    }
    if (party) out.push(`- The party's Ambitions${txt(party.name) ? ` ("${txt(party.name)}")` : ""}, from ${party.from}'s sheet: short-term ${amb(party, "short-term")}; long-term ${amb(party, "long-term")}.`);
    else out.push("- The party's Ambitions: none set.");
    return out.join("\n");
  }

  case "mutations": {
    // Each PC's mutations against its two limits (issue #82, Core p. 183). Read-only: changes nothing.
    const F = globalThis.MalusFallen;
    if (!F?.list) return "Mutations: not loaded (the Malus Narrator module's fallen.js). Reload the window (F5) after a deploy.";
    return F.list(SPACE, partyActors(a));
  }

  case "fallen": {
    // The PCs who fell to Chaos (issue #82): list | undo {who} (the handover taken back: the sheet is its player's
    // again, the NPC sheet goes to the Build bin). The handover itself is the Do line "fall <PC>", never this action.
    // Build 2: caught {who, free?} (held, not dead: no clock is asked for) | takeover {hireling, player, extraFate,
    // extraResilience} (a player with no character takes over a hireling on the party's wages) | untake {who}.
    const F = globalThis.MalusFallen;
    if (!F?.action) return "Fallen: not loaded (the Malus Narrator module's fallen.js). Reload the window (F5) after a deploy.";
    if (lc(a.op) === "takeover") {
      // Build 2: a player with no character takes over a hireling the party has (Core p. 309): the sheet is fallen.js's,
      // the wage line is closed here
      if (!F.takeover) return "Fallen: the module's fallen.js is an older build. Reload the window (F5) after a deploy.";
      const r = await F.takeover(a, SPACE);
      if (!r.ok) return r.text;
      const j = await journal(), ledger = foundry.utils.deepClone(j.getFlag("world", "dmHelperLedger") ?? []);
      const h = ledger.find(x => x.status === "employed" && (x.actorId === r.npc || lc(x.name) === lc(r.name)));
      if (!h) return r.text;
      const now = today(), fin = owedOn(h, now);
      h.status = "left"; h.end = now; h.note = `taken over as ${a.player}'s character`;
      await j.update({ "flags.world.dmHelperLedger": ledger });
      return `${r.text}\nWage line ${h.id} closed on ${dateText(now)}. ${fin > 0.5 ? `Final pay owed by ${h.employer}: ${coin(fin)} (wages request or paid settles it).` : "Nothing owed."}`;
    }
    return F.action(a, SPACE);
  }

  case "sheet-check": {
    // Reports only: Wounds against the Core formula, size, Move, encumbrance, XP, Fortune/Fate, Resolve/Resilience.
    const pcs = partyActors(a);
    if (!pcs.length) return "no PCs found";
    return `Sheet check (reports only, changes nothing):\n${pcs.map(sheetCheck).join("\n")}`;
  }

  case "pages": {
    // Player journals: a shared "Party notes", one private notes journal per PC, and pages the DM writes for the players.
    const op = lc(a.op ?? "setup");
    const folder = await notesFolder();
    if (op === "setup") {
      const made = [];
      const party = await playerJournal(sbName("Party notes"), { default: OWN }, folder);
      if (!party.pages?.size) await setPageHtml(party, "Notes", "<p>Anything the party wants to remember: standing travel jobs, plans, names. Everyone can write here.</p>");
      made.push(`"${sbName("Party notes")}" (every player can write)`);
      for (const x of partyActors(a)) {
        const owners = game.users.filter(u => !u.isGM && x.testUserPermission(u, "OWNER"));
        const own = Object.fromEntries(owners.map(u => [u.id, OWN]));
        const pj = await playerJournal(`${x.name} notes`, { default: 0, ...own }, folder);
        if (!pj.pages?.size) await setPageHtml(pj, "Notes", `<p>${esc(x.name)}'s private notes. Only this character's player (and the GM) can see them.</p>`);
        made.push(`"${x.name} notes" (${owners.map(u => u.name).join(", ") || "no player login yet: run setup again once there is one"})`);
      }
      return `Player notes ready in the "${NOTES_FOLDER}" folder: ${made.join("; ")}.`;
    }
    if (op === "write") {
      if (!a.page || !a.text) return 'pages write needs page: "<title>" and text';
      const pj = await playerJournal(String(a.page), { default: OBS }, folder);
      const html = String(a.text).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
      await setPageHtml(pj, String(a.page), html);
      return `Wrote "${a.page}" for the players (they can read it, not change it). Show it with DM Tools show {journal: "${a.page}"}.`;
    }
    return "pages ops: setup {tutorial?} | write {page, text}";
  }

  case "geo": {
    // The player-visible "Places you know" page: places the party knows of and days of travel between them.
    const j = await journal();
    const geo = j.getFlag("world", GEO_FLAG) ?? { places: {} };
    geo.places ??= {};
    const op = lc(a.op ?? "list");
    const key = n => Object.keys(geo.places).find(k => lc(k) === lc(n)) ?? String(n).trim();
    if (op === "add") {
      if (!a.place) return 'geo add needs place: "<name>"';
      const p = key(a.place);
      geo.places[p] ??= { links: {} };
      if (a.note) geo.places[p].note = String(a.note);
      for (const l of [].concat(a.links ?? [])) {
        if (!l?.to || !Number.isFinite(Number(l.days))) continue;
        const t = key(l.to);
        geo.places[t] ??= { links: {} };
        const link = { days: Number(l.days), ...(l.by ? { by: String(l.by) } : {}) };
        geo.places[p].links[t] = link; geo.places[t].links[p] = link;
      }
      await j.update({ [`flags.world.${GEO_FLAG}`]: geo });
      await geoPage(geo);
      return `"${p}" is on the players' "Places you know" page${Object.keys(geo.places[p].links).length ? ` with ${Object.entries(geo.places[p].links).map(([t, l]) => `${t} ${l.days} d`).join(", ")}` : ""}.`;
    }
    if (op === "remove") {
      const p = key(a.place);
      if (!geo.places[p]) return `no place "${a.place}"`;
      delete geo.places[p];
      for (const q of Object.values(geo.places)) delete q.links?.[p];
      await j.unsetFlag("world", GEO_FLAG); await j.setFlag("world", GEO_FLAG, geo);
      await geoPage(geo);
      return `Removed "${p}".`;
    }
    if (op === "clear") { await j.unsetFlag("world", GEO_FLAG); await geoPage({ places: {} }); return "Places cleared (new campaign)."; }
    const names = Object.keys(geo.places);
    return names.length ? names.map(n => `${n}${geo.places[n].note ? `: ${geo.places[n].note}` : ""}${Object.keys(geo.places[n].links ?? {}).length ? ` (${Object.entries(geo.places[n].links).map(([t, l]) => `${t} ${l.days} d`).join(", ")})` : ""}`).join("\n")
      : "no places yet (geo {op: \"add\", place, note?, links: [{to, days, by?}]})";
  }

  case "table": return await tableAction(a);

  case "nemesis": {
    // Nemesis traits for a named Orc, Goblin or Hobgoblin leader (Tribes and Tribulations; issue #98): the rules are
    // nemesis-engine.js's, the action nemesis.js's. Hidden from every player: nothing goes to chat.
    if (!globalThis.MalusNemesis) return "nemesis needs the Malus Narrator module (nemesis.js did not load): reload the window (F5) after a deploy";
    const j = await journal();
    await ensureTime(j);
    return await globalThis.MalusNemesis.action(a, nemesisCtx(j));
  }

  case "loot": {
    // Searching a fallen foe (issue #102): the condition of its weapons and armour, its purse, the body a pile. The rows, the
    // rolls and the answer are loot.js's and loot-engine.js's; nothing goes to chat. A PC or a hireling is refused.
    if (!globalThis.MalusLoot) return "loot needs the Malus Narrator module (loot.js did not load): reload the window (F5) after a deploy";
    const hj = game.journal.getName(JOURNAL);
    const ledger = hj?.getFlag("world", "dmHelperLedger") ?? [];
    const hiredIds = new Set([...ledger.map(h => h.actorId), ...[...(hj?.pages ?? [])].flatMap(p => (p.getFlag("world", "dmHelper")?.hirelings ?? []).map(h => h.actorId))].filter(Boolean));
    // by the sheet only (an id in the ledger or a place's record, or the Hirelings folder): a foe who shares a hireling's
    // name is still a foe. The pages are a Foundry Collection, not an Array: spread before flatMap.
    const isHireling = x => !!x && (hiredIds.has(x.id) || lc(x.folder?.name) === "hirelings");
    const { action, space, ...rest } = a;
    return await globalThis.MalusLoot.action(rest, { sandbox: SANDBOX, scene: playersScene(), bridgeJSON, isHireling });
  }

  case "quirks": {
    // A rolled character for a recurring NPC (issue #96): the tables, the rules and the card route are quirks.js's.
    if (!globalThis.MalusQuirks) return "quirks needs the Malus Narrator module (quirks.js did not load)";
    const mineActor = x => !!(x.getFlag?.("world", "sandbox") || x.getFlag?.("world", "tutorialNPC")) === SANDBOX;
    return await globalThis.MalusQuirks.action(a, {
      sandbox: SANDBOX, bridgeJSON, tableCatalog, tableTiers, now: nowText,
      roll: async f => (await new Roll(f).evaluate()).total,
      actors: [...game.actors.filter(x => x.type !== "character" && mineActor(x)), ...game.actors.filter(x => x.type !== "character" && !mineActor(x))],
      tokens: game.scenes.filter(inSpace).flatMap(sc => sc.tokens?.contents ?? []),
      hireRecord: async name => {
        const j = game.journal.getName(JOURNAL);
        const rec = j ? (await findRolled(j, name))?.rec : null;
        return rec && lc(rec.name) === lc(name) && (rec.template || rec.physical || rec.personality) ? rec : null;
      },
    });
  }

  case "downtime": {
    // Core chapter 6 helpers: the Events table (pp. 192-194) and the Income Endeavour (p. 198).
    const op = lc(a.op ?? "event");
    if (op === "event") {
      const t = await tableBy("event", ["Events Table", "Events", "Between Adventures Events"]);
      if (!t) return 'the Core Events table (key "event") was not found in the world or the compendia';
      const r = await rollOn(t, a.roll);
      let prices = "";                     // a failed harvest or foul weather makes food dear there, by the number (#215)
      try { prices = await globalThis.MalusMarket?.event?.(SPACE, r.total, a, townCtx(await journal())) ?? ""; } catch (e) { prices = `Prices: the event's mark was not set (${e.message}).`; }
      return `Events (Core pp. 192-194), ${a.roll !== undefined ? "the player's roll" : "rolled"} ${r.total}: ${r.text}\n` + (prices ? `${prices}\n` : "") +
        "Use an NPC who already has a card where the event needs a friend, rival or ally; play it as a short scene with a choice in it.";
    }
    if (op === "income") {
      const x = a.pc ? findActor(a.pc) : null;
      if (!x) return `downtime income needs pc: "<PC name>"${a.pc ? ` (no actor "${a.pc}")` : ""}`;
      const st = statusOf(x);
      if (!st || !st.standing) return `${x.name} has no Status on the sheet (Career > Status)`;
      const n = st.standing;
      let amount, how;
      if (st.tier === "Gold") { amount = n * GC; how = `1 GC x ${n}`; }
      else if (st.tier === "Silver") { const r = Array.from({ length: n }, () => rnd(10)); amount = r.reduce((s, v) => s + v, 0) * SSH; how = `${n}d10 SS (${r.join("+")})`; }
      else { const r = Array.from({ length: n }, () => rnd(10) + rnd(10)); amount = r.reduce((s, v) => s + v, 0); how = `${n}x2d10 BP (${r.join("+")})`; }
      const sk = earningSkill(x);
      return `Income Endeavour for ${x.name} (${st.tier} ${n}; Core p. 198, amounts as Earning p. 51): ${coin(amount)} [${how}] on a passed ` +
        `${sk ? `${sk} test (the career's Earning skill)` : "test with the career's Earning skill (in italics in the career's first level)"}; ` +
        `half (${coin(Math.floor(amount / 2))}) on a fail; nothing on an Astounding Failure (-6 SL). The player rolls; then put what they earned on the sheet ` +
        `with "> Do: coin ${x.name.split(/\s+/)[0]}, +<amount>, Income" (never the sheet's own Income button as well).`;
    }
    return "downtime ops: event {roll?, place?} | income {pc}";
  }

  default:
    return "actions: place {name, size, extra?, more?, reroll?, kind?} | hire {place, who} | places | forget {name | all} | " +
      "travel {region?, days?, hours?, pressure?} or {stages, days?, mounted?} (who rides is read from the sheets) or {pace: walk|trot|canter, hours, rests?} or {miles, by: a PC's flying mount, hours?} or {run: miles, by} (by: a vehicle, or \"coach\" for a public one, goes with each; road: \"bad\", driver, aboard) or {stage, of, roll?} or {stage, encounter} | downtime {op: event|income} | spark {kind: tavern|job|contract|npc} | config {set? | reset?} | " +
      "status {scene?} | roll {who, test | target, difficulty?, mod?, why?, hidden?} | notice {who, test, cost: false, why?, difficulty?, mod?} | magi {kind: death|ruling|plot, question, options, pick, why, facts?, rule?, pages?, secret?, again?} | watch {op: add|list|remove|clear, ...} | name-door {door, name, scene?} | pass {days?, hours?, minutes?} | " +
      "mail {op: send|answer|late|lost|opened|list|clear, ...} | market {op: mark|list|clear|over|town, ...} | offstage {op: add|list|advance|setback|pause|resume|found|edit|remove|clear, ...} | adventure {op: list|start|part|scene|finish, slug?} | wages {op: employ|list|request|paid|danger|late|raise|dismiss|left|clear, ...} | " +
      "accounts {op: add|list|due|close|reopen|edit|give|remove|clear, ...} | shop {op: find|stock|offer|bill|buyer|sale|haggle, ...} | sail {op: out|shift|day|sight|round|ram|chase|board|hull|in, ...; a big ship: crew|bail|test|stores|mood|morale|leave|quick|week|guns|battery|load|struck, ...} | people {op: list|forget|clear, name?} | who-has {skill} | due | sheet-check | mutations | fallen {op: list|undo|caught|takeover|untake, who?} | ambitions | pages {op: setup|write} | geo {op: add|list|remove|clear} | " +
      "soundscape {op: status|play|resume|stop|set|keep|clear|moods|mood, ...} | table {name, roll?, mod?, from?, all?} or {find} | " +
      "nemesis {op: make|list|get|asset|brutal|known|luck|card|end|forget|clear, ...} | loot {from, owner?, god?, carried?, damage?, tainted?, coin?, asis?, pile?, check?}";
}
