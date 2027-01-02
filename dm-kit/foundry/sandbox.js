// Sandbox setup (2026-11-19). The test sandbox: a place inside the Malus world to play and try everything the
// game and the DM tools can do, without anything reaching the campaign. It took over the tutorial mode: the same
// panel mode and flags (world.tutorial on scenes, world.tutorialCopy / tutorialOf on the PC copies); people read
// "Sandbox". Brief: project-files/briefs/test-sandbox.md in the repo.
//
// GENERIC (Dustin's rule): no campaign, PC or player name in this file. The party is read from Foundry (party.js
// in malus-narrator: a character owned by a player login, or named in "PC played from the GM login"); a PC
// nobody logs in as yet is added with also: ["<name>"] once and remembered on "DM Helper (Sandbox)".
// The places, people and the stocked start are data: dm-kit/sandbox/start/start.json; the test card is
// dm-kit/sandbox/test-card.json. Both are copied beside this file (Data/worlds/<world>/dm-helper/sandbox/).
//
// Run through foundry-mcp:  execute-macro {macroId: "Sandbox setup", args: {action: ..., ...}}
// The "Sandbox setup" macro is only a loader for Data/worlds/<world>/dm-helper/sandbox.js. Edit THIS file
// (the repo's dm-kit/foundry/sandbox.js), then run tools\deploy.ps1. Never edit the copy.
//
// actions
//   build  {also?: ["<PC>"], force?, dry?}   rebuild: bin everything flagged as the sandbox's (Build bin) and make it fresh: the
//                                      copies, the fixed maps, the hub's people, the stocked start, the test card.
//   add    {key}                       makes one fixed map from start.json that this sandbox lacks (a map added after it
//                                      was built, e.g. "camp"), with its people, its reset start and its rebuild start;
//                                      touches nothing else. Refused while a player is logged in, like build.
//                                      For a build or the main Claude, never in play (refused while a player is on).
//                                      With dry, nothing changes: it lists what a build would bin. Another build's test pieces in the sandbox (a world flag "...Test": movementTest, placementTest) stop it, named.
//   reset  {only?: "<PC>"}             back to the stocked start (any player may order it; the DM runs it). With only,
//                                      just that copy matches its real sheet again ("Restore <PC>").
//   mark   {test, as: "tried" | "bug" | "clear", note?}   a mark on the test card (the DM, after a named test)
//   status {}                          what the sandbox holds now
//   tutorial {op, ...}                 the guided tutorial (issue #101; data dm-kit/sandbox/tutorial/, beside this file):
//                                      start (the sandbox at the tutorial's start set: its maps, files, date, a play copy
//                                      of each ready-made character, nobody's yet) | reset {claims?: false} (back at its
//                                      start, each login keeping its character unless claims: false) | end (the report,
//                                      then the stocked start) | status | claim {user, actor} | release {user} |
//                                      lesson {id, who?} | beat {id} (the DM's marks) | masters (makes missing masters) | remake-maps (bins the three maps; the next start makes them again).
//                                      Reset and build are refused while a tutorial runs.
// Reset and build never touch a real PC, a campaign scene, or anything not flagged as the sandbox's.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "status").trim().toLowerCase();
if (!game.user.isGM) return "GM only";

const lc = s => String(s ?? "").trim().toLowerCase();
const DATA = `worlds/${game.world.id}/dm-helper/sandbox`;
const HELPER = "DM Helper (Sandbox)", CAMP_HELPER = "DM Helper";
const CARD = "Sandbox test card";
const FOLDER = "Sandbox";
const BRIDGE = "http://127.0.0.1:30777";
const OBS = CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = [];
const say = m => { out.push(m); console.log("[Sandbox]", m); };

async function json(name) {
  const r = await fetch(`${DATA}/${name}?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`${DATA}/${name} not found: run tools\\deploy.ps1`);
  return r.json();
}
async function folder(type, name = FOLDER) {
  return game.folders.find(f => f.type === type && f.name === name && !f.folder) ?? await Folder.create({ name, type, color: "#3d5a2f" });
}
// Internal calls pass { args } only: Foundry makes every top-level key a variable name, so a key that is a
// reserved word (with, for, break) was a SyntaxError (PC step 2026-11-19). Each loader reads args first.
// A failure comes back as a WARNING line, so the build's summary and its test see it.
async function macro(name, args) {
  const m = game.macros.getName(name);
  if (!m) return `WARNING: macro "${name}" missing`;
  try {
    const r = String(await m.execute({ args }) ?? "");
    return /^\S.* error: /.test(r.split("\n")[0]) && r.startsWith(name) ? `WARNING: ${r}` : r;
  } catch (e) { return `WARNING: ${name} failed: ${e.message}`; }
}
const SM = x => macro("Scene Maker", { space: "sandbox", ...x });
const DH = x => macro("DM Helper", { space: "sandbox", ...x });
const DT = x => macro("DM Tools", x);
async function bridge(path, body) {
  try {
    const r = await fetch(BRIDGE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(30000) });
    return await r.json();
  } catch (e) { return { ok: false, error: `WARNING: the DM bridge did not answer (${e?.name === "TimeoutError" ? "30 s" : "not running?"}; start it with Start Malus): the sandbox's files were not reset` }; }
}
let PARTY = null;
try { PARTY = await import("/modules/malus-narrator/party.js"); } catch (e) { PARTY = null; }

// a copy points at a real PC that is not itself (a stray flag on a real sheet does not make it a copy)
const isCopy = x => { const of = x?.getFlag?.("world", "tutorialOf"); return !!x?.getFlag?.("world", "tutorialCopy") && !!of && of !== x.id; };
const isSandboxScene = s => !!s?.getFlag?.("world", "tutorial");
const helper = () => game.journal.getName(HELPER);
const copyOf = pc => game.actors.find(x => isCopy(x) && x.getFlag("world", "tutorialOf") === pc.id) ?? null;
const realOf = copy => game.actors.get(copy?.getFlag?.("world", "tutorialOf")) ?? null;
const firstWord = s => String(s ?? "").trim().split(/\s+/)[0];

// the real PCs: the party as Foundry knows it (party.js), plus the ones remembered from also
function realPCs(alsoIds = []) {
  const isPC = PARTY?.isPC ?? (x => x.type === "character" && !x.getFlag?.("world", "fallen") && game.users.some(u => !u.isGM && x.testUserPermission(u, "OWNER")));
  // a binned actor (an old copy in the Build bin, flag buildBin) is never a PC: the second PC step of the bin fix
  // (2026-11-28) copied the three binned copies, still their players', as "(bin) (Tutorial)"
  const list = game.actors.filter(x => x.type === "character" && !isCopy(x) && !x.getFlag?.("world", "buildBin") && isPC(x));
  for (const id of alsoIds) { const x = game.actors.get(id); if (x && !isCopy(x) && !x.getFlag?.("world", "buildBin") && !list.includes(x)) list.push(x); }
  // players' own PCs first, in user order: "the first PC" is the first player's
  const order = x => { const i = game.users.contents.findIndex(u => !u.isGM && u.character?.id === x.id); return i < 0 ? 999 : i; };
  return list.sort((p, q) => order(p) - order(q) || p.name.localeCompare(q.name));
}
function findActorNamed(n) {
  const all = game.actors.filter(x => x.type === "character" && !isCopy(x) && !x.getFlag?.("world", "buildBin") && !x.getFlag?.("world", "fallen"));
  return all.find(x => lc(x.name) === lc(n)) ?? all.find(x => firstWord(x.name).toLowerCase() === firstWord(n).toLowerCase()) ?? null;
}

// ---------- what a build may delete (tested by tools/test/sandbox-cleanup.test.mjs) ----------
// Only what carries one of the sandbox's own flags, never what a folder or a name points at. On 2026-11-19 the second
// build also took "actors in the Tutorial folder" after the first build had removed that folder: undefined ===
// undefined matched every actor outside a folder, and the real PCs, an NPC and the item pile were deleted (put back
// from the world backup). So: actors by flag only, and a flagged actor that a player owns or plays, or that is a
// party PC, stops the build before any change (a copy is owned by its player by design: owning one is the exception).
// Journals: by flag, or by one of the exact "(Sandbox)" names the DM Helper gave its pages before they were flagged.
const SB_ACTOR_FLAGS = ["sandbox", "tutorialNPC", "tutorialCopy"];
const SB_JOURNAL_FLAGS = ["sandbox", "sandboxCard", "malusPeopleSandbox"];
const SB_JOURNAL_NAMES = [HELPER, "Party ledger (Sandbox)", "Places you know (Sandbox)", "Party notes (Sandbox)",
  "Places you've been (Sandbox)", "People you've met (Sandbox)"];
const SB_FOLDERS = ["Sandbox", "Sandbox cast", "Sandbox handouts", "Sandbox recaps", "Tutorial"];
const playedBy = x => game.users.some(u => u.character?.id === x.id);
const ownedByPlayer = x => game.users.some(u => !u.isGM && !!x.testUserPermission?.(u, "OWNER"));
// What is in the Build bin already (flag buildBin) is never taken again.
// Another build's test pieces: a world flag "<something>Test" that is set (movementTest, placementTest, lightsTest ...),
// put on by a build's PC test (dm-kit/build-test). On 2026-11-28 token placement Build 2's test ran a build that
// deleted NPC movement Build 2's test scene and actor. So a build that finds one stops before any change and names
// them: that build's own clean-up bins them (its --cleanup), then the sandbox build can run.
const TEST_FLAG = /^[a-z][A-Za-z0-9]*Test$/;
// (a bin flag outside the Build bin folder is no bin: on 2026-11-28 three copies of binned copies were made in the
// Sandbox folder with the flag copied over; the next build bins them like any other leftover)
const binned = d => !!d?.getFlag?.("world", "buildBin") && d?.folder?.name === "Build bin";
const testFlags = d => Object.keys(d?.flags?.world ?? {}).filter(k => TEST_FLAG.test(k) && !!d.flags.world[k]);
function sandboxLeftovers(alsoIds = []) {
  const flagged = d => SB_ACTOR_FLAGS.some(k => !!d.getFlag?.("world", k));
  const party = new Set([...realPCs(alsoIds).map(x => x.id), ...alsoIds]);
  const actors = game.actors.filter(x => flagged(x) && !binned(x));
  // an animal bought in the sandbox (mounts #111: flag malusMount, its buyer's player owns it) is the sandbox's like a copy
  const sandboxAnimal = x => x.type !== "character" && !!x.getFlag?.("world", "malusMount");
  const blocked = actors.filter(x => party.has(x.id) || playedBy(x) || (!isCopy(x) && !sandboxAnimal(x) && ownedByPlayer(x)));
  const journals = game.journal.filter(j => !binned(j) && (SB_JOURNAL_FLAGS.some(k => !!j.getFlag?.("world", k))
    || String(j.getFlag?.("world", "handout")?.id ?? "").startsWith("sandbox-") || SB_JOURNAL_NAMES.includes(j.name)));
  // what sits in a sandbox folder without a flag is left, and named, so nothing goes unseen
  const inFolder = d => !!d.folder && SB_FOLDERS.includes(d.folder.name);
  const unflagged = [...game.actors.filter(x => inFolder(x) && !binned(x) && !actors.includes(x)), ...game.journal.filter(j => inFolder(j) && !binned(j) && !j.getFlag?.("world", "tutorialReport") && !journals.includes(j))];
  const scenes = game.scenes.filter(s => isSandboxScene(s) && !binned(s));
  const others = [...scenes.map(d => ["scene", d]), ...actors.map(d => ["actor", d]), ...journals.map(d => ["journal", d])]
    .map(([kind, d]) => ({ kind, doc: d, flags: testFlags(d) })).filter(o => o.flags.length);
  return { scenes, actors, journals, blocked, unflagged, others };
}
const othersText = others => others.map(o => `${o.kind} "${o.doc.name}" (${o.doc.id}; ${o.flags.join(", ")})`).join(", ");
// a document to the Build bin, as World CLI bins (tools/world-cli/runner.mjs): renamed "(bin) <name>", in the
// "Build bin" folder, flag buildBin {name, folder, by, at} (+ navigation for a scene), so World CLI's unbin puts its
// name and folder back. Its world flags go into buildBin.world and come off it, so that nothing reads a binned
// scene, copy or journal as the sandbox's any more (the next build, reset, the space switch, the panel); its owners go
// into buildBin.ownership and it is the GM's alone while binned.
function binPatch(d, { by, at, folder }) {
  const world = { ...(d.flags?.world ?? {}) };
  delete world.buildBin;
  const flag = { name: d.name, folder: d.folder?.id ?? null, by, at };
  if ("navigation" in d) flag.navigation = !!d.navigation;
  flag.world = world;
  const p = { name: `(bin) ${d.name}`, folder, "flags.world.buildBin": flag };
  if ("navigation" in d) p.navigation = false;
  for (const k of Object.keys(world)) p[`flags.world.-=${k}`] = null;
  // GM only while in the bin, so no player sees "(bin) ..." in their lists; the old owners are kept in the flag
  // (one plain mapping, every user named set to 0: v14 refuses "ownership.-=<user>" and then drops the whole update
  // without throwing, PC step 3, 2026-11-28)
  const own = { ...(d.ownership ?? {}) };
  flag.ownership = own;
  p.ownership = Object.fromEntries([["default", 0], ...Object.keys(own).filter(k => k !== "default").map(k => [k, 0])]);
  return p;
}
// ---------- end of what a build may delete ----------

// the "Build bin" folder of a type (World CLI's own, flag buildBin, else one of that name), made when missing
async function binFolder(type) {
  const all = game.folders.filter(f => f.type === type && f.name === "Build bin");
  return (all.find(f => f.getFlag?.("world", "buildBin")) ?? all[0]
    ?? await Folder.create({ name: "Build bin", type, color: "#5a3a1a", flags: { world: { buildBin: true } } })).id;
}
// Returns the names of those it could not bin: Foundry can drop an update it refuses with no error thrown, so each one
// is read back (its bin flag on, in the Build bin folder).
async function binDocs(cls, docs, by) {
  if (!docs.length) return [];
  const folder = await binFolder(cls.documentName);
  const at = new Date().toISOString().slice(0, 10);
  try { await cls.updateDocuments(docs.map(d => ({ _id: d.id, ...binPatch(d, { by, at, folder }) }))); }
  catch (e) { console.error("[Sandbox] binning failed", e); }
  const coll = cls.documentName === "Scene" ? game.scenes : cls.documentName === "Actor" ? game.actors : game.journal;
  return docs.filter(d => { const x = coll.get(d.id); return !x || !x.getFlag("world", "buildBin") || x.folder?.id !== folder; }).map(d => d.name);
}

// a copy is the real sheet as it stands, with its owners; the same id again when it is remade (tokens stay linked)
async function makeCopy(real, keepId = null) {
  const d = real.toObject();
  d._id = keepId ?? foundry.utils.randomID();
  d.name = `${firstWord(real.name)} (Tutorial)`;
  d.folder = (await folder("Actor")).id;
  d.prototypeToken = { ...(d.prototypeToken ?? {}), name: d.name, actorLink: true };
  d.flags = { ...(d.flags ?? {}), world: { ...(d.flags?.world ?? {}), tutorialCopy: true, tutorialOf: real.id, sandbox: true, madeAt: Date.now() } };   // madeAt: cards from before it lose their buttons (tests.js)
  delete d.flags.world.malusLight;          // the real PC's carried light burns on the campaign's clock: a copy starts with none
  delete d.flags.world.malusFood;           // food and water (#80): a copy starts fed, its days counted in the sandbox only
  delete d.flags.world.malusFoodRolled;
  const hung = d.flags.world.malusDrunk?.hang;
  delete d.flags.world.malusDrunk;          // a copy starts sober (#182): its hours are the sandbox's
  d.effects = (d.effects ?? []).filter(e => !(e.statuses ?? []).some(s => /^(consumealcohol|stinkingdrunk)\d$/.test(s)));
  if (Number.isFinite(hung ?? NaN)) {       // and without the hangover's one Fatigued, whose end is the campaign's too
    const tired = d.effects.find(e => (e.statuses ?? []).includes("fatigued")), v = Number(tired?.system?.condition?.value ?? 1) - 1;
    if (tired && v > 0) tired.system.condition.value = v; else d.effects = d.effects.filter(e => e !== tired);
  }
  delete d.flags.world.buildBin;            // a copy is never in the bin
  if (d.system?.status?.advantage) d.system.status.advantage.value = 0;   // Advantage is a fight's: a copy starts with none
  return Actor.create(d, { keepId: true });
}
async function matchReal(copy) {
  const real = realOf(copy);
  if (!real) return `${copy.name}: its real PC is gone; left as it is`;
  const id = copy.id;
  const S = globalThis.MalusScars, wore = S?.wears?.(copy);   // its tokens stay, in the old copy's picture: a scar of its own, or the real one's since (#181)
  await copy.delete();
  const made = await makeCopy(real, id);
  const left = wore ? await S.redress(made, wore) : "";
  return `${firstWord(real.name)}'s copy matches the real sheet again${left ? `. ${left}` : ""}`;
}

// ---------- the date ----------
// The start date is data (start.json "date": year, month name, hour, weekday). Calendaria's dateToTimestamp
// numbers months and days its own way (on 2026-11-19 {month: 1, day: 3} gave "2 Nachhexen"), so it is only a
// first guess: the code then walks day by day, reading each day back with timestampToDate (the same numbering
// both ways), to the first day of the wanted month and on to the wanted weekday. "date.t" (a raw world time)
// wins when given.
const CAL = globalThis.CALENDARIA?.api ?? null;
const loc = s => { try { return game.i18n.localize(String(s ?? "")); } catch (e) { return String(s ?? ""); } };
const asList = v => (Array.isArray(v) ? v : Object.values(v ?? {}));
function calInfo() {
  const cal = CAL?.getActiveCalendar?.() ?? null;
  const months = asList(cal?.months?.values ?? cal?.months).map(m => lc(loc(m?.name ?? m)));
  const weekdays = asList(cal?.days?.values ?? cal?.weekdays?.values ?? cal?.weekdays).map(w => lc(loc(w?.name ?? w)));
  const d = cal?.days ?? {};
  const hours = Number(d.hoursPerDay) || 24;
  const hourSecs = (Number(d.minutesPerHour) || 60) * (Number(d.secondsPerMinute) || 60);
  return { months, weekdays, hourSecs, daySecs: hours * hourSecs };
}
const dateOf = t => { try { return CAL.timestampToDate(t); } catch (e) { return null; } };
function monthName(t, I) {
  const d = dateOf(t);
  if (!d) return "";
  return I.months[d.month] ?? (() => { try { return lc(CAL.formatDate(d)); } catch (e) { return ""; } })();
}
function weekdayName(t, I) {
  const d = dateOf(t);
  if (!d) return null;
  let r = null;
  try { r = CAL.dayOfWeek?.(d); } catch (e) { r = null; }
  if (r == null && Number.isFinite(d.dayOfWeek)) r = d.dayOfWeek;
  if (typeof r === "number") return I.weekdays[r] ?? null;
  return r ? lc(loc(r.name ?? r)) : null;
}
function startTime(S) {
  const d = S.date ?? {};
  if (Number.isFinite(Number(d.t)) && d.t !== null && d.t !== "") return Number(d.t);
  if (!CAL?.dateToTimestamp || !CAL?.timestampToDate) return null;
  const I = calInfo(), want = lc(d.month), hour = Number(d.hour ?? 9);
  const isWanted = t => { const n = monthName(t, I); return !!n && (n === want || n.includes(want)); };
  const mi = Math.max(0, I.months.findIndex(n => n === want || n.includes(want)));
  let t = null;
  try { t = Number(CAL.dateToTimestamp({ year: Number(d.year), month: mi, day: 1, hour, minute: 0 })); } catch (e) { t = null; }
  if (!Number.isFinite(t)) return null;
  // a day in the wanted month near the guess, then back to that month's first day
  let hit = null;
  for (let k = 0; k <= 70 && hit === null; k++) for (const x of [t + k * I.daySecs, t - k * I.daySecs]) if (hit === null && isWanted(x)) hit = x;
  if (hit === null) return null;
  t = hit;
  for (let k = 0; k < 45 && isWanted(t - I.daySecs); k++) t -= I.daySecs;
  // the wanted hour on that day, exactly
  const now = dateOf(t);
  if (now) t += (hour - Number(now.hour ?? hour)) * I.hourSecs - Number(now.minute ?? 0) * (I.hourSecs / 60) - Number(now.second ?? 0);
  // on to the wanted weekday, inside the month
  if (d.weekday) {
    for (let k = 0; k < 10 && isWanted(t); k++) {
      const wd = weekdayName(t, I);
      if (!wd || wd === lc(d.weekday) || wd.includes(lc(d.weekday))) break;
      t += I.daySecs;
    }
  }
  return t;
}
function dateText(t) {
  try {
    const d = CAL.timestampToDate(t), wd = weekdayName(t, calInfo());
    return `${wd ? wd[0].toUpperCase() + wd.slice(1) + ", " : ""}${CAL.formatDate(d)} IC, ${String(d.hour).padStart(2, "0")}:${String(d.minute).padStart(2, "0")}`;
  } catch (e) { return String(t); }
}
// the sandbox owns the world clock while a sandbox scene is active (space.js); make it so now
// (space.js parks the campaign's date on the table GM's client, which may be another GM window than this one)
async function sandboxClock(t0) {
  const j = helper();
  const jumpUntil = Date.now() + 30000;    // every GM client holds the weather module's prompt and day cards till then (space.js)
  await j.setFlag("world", "sandboxTime", { t: t0, at: Date.now(), weather: j.getFlag("world", "sandboxTime")?.weather ?? null, jumpUntil });
  if (!isSandboxScene(game.scenes.active)) return `saved as ${dateText(t0)}; the active scene is a campaign scene, so the sandbox date comes in when a sandbox scene is active`;
  const parked = () => !!game.journal.getName(CAMP_HELPER)?.getFlag("world", "dmHelperParked");
  if (!parked()) {
    if (globalThis.MalusSpace?.reconcile) await globalThis.MalusSpace.reconcile("sandbox setup");
    for (let i = 0; i < 60 && !parked(); i++) await sleep(250);
    if (!parked()) return "the campaign date could not be parked (is malus-narrator loaded in a GM window?): the date was NOT changed";
    for (let i = 0; i < 20 && game.time.worldTime !== t0; i++) await sleep(250);   // the parking client sets it
  }
  if (game.time.worldTime !== t0) { globalThis.MalusSpace?.markJump?.(30000); await game.time.set(t0); }
  return `the sandbox date is ${dateText(t0)}`;
}

// ---------- positions on the hub (pixels on the ready map's picture) ----------
const dims = s => s.dimensions ?? s.getDimensions();
const fromImg = (s, [x, y]) => { const d = dims(s); return { x: d.sceneX + Number(x), y: d.sceneY + Number(y) }; };
// a start.json spot: "scene": [x, y] in scene pixels (what Foundry shows), else "img": [x, y] on the map's picture
const spotOf = (s, o) => (Array.isArray(o?.scene) ? { x: Number(o.scene[0]), y: Number(o.scene[1]) } : fromImg(s, o.img));
function wallNear(scene, [x1, y1, x2, y2]) {
  const p = fromImg(scene, [x1, y1]), q = fromImg(scene, [x2, y2]);
  let best = null;
  for (const w of scene.walls.filter(w => w.door)) {
    const c = w.c, d = Math.min(Math.hypot(c[0] - p.x, c[1] - p.y) + Math.hypot(c[2] - q.x, c[3] - q.y),
      Math.hypot(c[0] - q.x, c[1] - q.y) + Math.hypot(c[2] - p.x, c[3] - p.y));
    if (!best || d < best.d) best = { w, d };
  }
  return best && best.d < 200 ? best.w : null;
}
const levelOf = s => { try { return s.initialLevel?.id ?? s.levels?.contents?.[0]?.id ?? null; } catch (e) { return null; } };
const L = (s, o) => { const l = levelOf(s); return l ? { ...o, level: l } : o; };

async function bestiary(name) {
  for (const pid of ["wfrp4e-core.actors"]) {
    const pack = game.packs.get(pid); if (!pack) continue;
    const e = (await pack.getIndex()).find(x => x.name === name);
    if (e) return (await pack.getDocument(e._id)).toObject();
  }
  return null;
}
async function coreItem(name) {
  const pack = game.packs.get("wfrp4e-core.items");
  const e = pack ? (await pack.getIndex()).find(x => x.name === name) : null;
  return e ? (await pack.getDocument(e._id)).toObject() : null;
}
// a named person of the sandbox: a linked actor from a Core entry, unchanged, in Actors > Sandbox
async function person(p) {
  const src = await bestiary(p.base);
  if (!src) return null;
  delete src._id;
  src.name = p.name; src.folder = (await folder("Actor")).id;
  src.prototypeToken = { ...(src.prototypeToken ?? {}), name: p.name, actorLink: true, disposition: 0 };
  src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), sandbox: true, sandboxRole: p.role ?? null } };
  foundry.utils.setProperty(src, "system.details.gmnotes.value", `<p>${p.role ? `<b>${p.role}</b>. ` : ""}${p.note ?? ""}</p><p>Test sandbox (not canon).</p>`);
  return Actor.create(src);
}
// ---------- a free spot for a token (tested by tools/test/sandbox-place.test.mjs) ----------
// A token is never put on top of another: if its spot is taken it goes to the nearest free square, reached from the
// spot without crossing a wall that stops feet (PC step 2026-11-19: the employed hireling stood on two PCs at the way
// in). A token's x/y is its top-left corner; pt and the answer are its centre, in scene pixels.
// Token stacking (#106): the search goes on over the whole map, ring by ring, and with no free square anywhere the
// answer is null: the token is not made. A token that has gone out (malusState.gone) stands nowhere.
function crossesWall(a, b, [x1, y1, x2, y2]) {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const c = { x: x1, y: y1 }, e = { x: x2, y: y2 };
  return side(a, b, c) * side(a, b, e) < 0 && side(c, e, a) * side(c, e, b) < 0;
}
function freeSpot(scene, pt, w, h) {
  const d = dims(scene), size = d.size;
  const taken = scene.tokens.filter(t => !t.flags?.world?.malusState?.gone).map(t => ({ x: t.x, y: t.y, w: (t.width ?? 1) * size, h: (t.height ?? 1) * size }));
  const clear = c => taken.every(r => c.x - w / 2 >= r.x + r.w - 1 || c.x + w / 2 <= r.x + 1 || c.y - h / 2 >= r.y + r.h - 1 || c.y + h / 2 <= r.y + 1);
  const inside = c => c.x - w / 2 >= d.sceneX && c.y - h / 2 >= d.sceneY && c.x + w / 2 <= d.sceneX + d.sceneWidth && c.y + h / 2 <= d.sceneY + d.sceneHeight;
  const walled = c => scene.walls.some(wl => Number(wl.move ?? 1) !== 0 && !(wl.door && wl.ds === 1) && crossesWall(pt, c, wl.c));
  if (clear(pt)) return pt;
  const fenced = c => wallThrough(scene, c, w, h);
  const rings = Math.max(6, Math.ceil(Math.max(d.sceneWidth, d.sceneHeight) / size));
  for (let ring = 1; ring <= rings; ring++) {
    const around = [];
    for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++)
      if (Math.max(Math.abs(i), Math.abs(j)) === ring) around.push({ x: pt.x + i * size, y: pt.y + j * size });
    around.sort((p, q) => Math.hypot(p.x - pt.x, p.y - pt.y) - Math.hypot(q.x - pt.x, q.y - pt.y));
    const c = around.find(c => inside(c) && clear(c) && !walled(c) && !fenced(c));
    if (c) return c;
  }
  return null;
}
// a wall that stops feet runs through the middle of a token's square (60% of it, so standing against a wall is fine):
// the token would straddle a wall or fence (a horse half in its pen)
function wallThrough(scene, c, w, h) {
  const hw = w * 0.3, hh = h * 0.3;
  const k = [{ x: c.x - hw, y: c.y - hh }, { x: c.x + hw, y: c.y - hh }, { x: c.x + hw, y: c.y + hh }, { x: c.x - hw, y: c.y + hh }];
  const within = (x, y) => x > c.x - hw && x < c.x + hw && y > c.y - hh && y < c.y + hh;
  return scene.walls.some(wl => Number(wl.move ?? 1) !== 0 && !(wl.door && wl.ds === 1) &&
    (within(wl.c[0], wl.c[1]) || within(wl.c[2], wl.c[3]) || k.some((p, i) => crossesWall(p, k[(i + 1) % 4], wl.c))));
}
// ---------- end of a free spot ----------
// at: [x, y] on the map's picture, or a scene point {x, y} (spotOf)
async function token(scene, actor, at, extra = {}) {
  const td = (await actor.getTokenDocument({}, { parent: scene })).toObject();
  const size = dims(scene).size;
  if (extra.flags) extra = { ...extra, flags: foundry.utils.mergeObject(td.flags ?? {}, extra.flags, { inplace: false }) };
  Object.assign(td, extra);
  const w = (td.width ?? 1) * size, h = (td.height ?? 1) * size;
  const pt = freeSpot(scene, Array.isArray(at) ? fromImg(scene, at) : at, w, h);
  if (!pt) { say(`LEFT OUT: ${td.name ?? actor.name} has no token on "${scene.name}": no free square on the map`); return null; }
  if (wallThrough(scene, pt, w, h)) say(`WARNING: ${td.name ?? actor.name} at ${Math.round(pt.x)},${Math.round(pt.y)} stands across a wall: fix its spot in start.json`);
  td.x = Math.round(pt.x - (td.width ?? 1) * size / 2); td.y = Math.round(pt.y - (td.height ?? 1) * size / 2);
  const [t] = await scene.createEmbeddedDocuments("Token", [L(scene, td)]);
  return t;
}

// the people on these maps in the look the party knows them by, from the sandbox's cards (Malus Narrator looks.js)
async function dressLooks(scenes) {
  const LK = globalThis.MalusLooks;
  if (!LK) return "WARNING: token looks not set (the Malus Narrator module is not loaded in this window)";
  try {
    await LK.load();
    let n = 0, nob = false;
    for (const s of scenes) if (s) { const r = await LK.dressScene(s, {}); n += r.changed ?? 0; nob ||= !!r.noBridge; }
    return nob ? "WARNING: token looks not set (the bridge is not running, so the cards cannot be read)" : `Token looks: ${n} token(s) dressed as the party knows them.`;
  } catch (e) { return `WARNING: token looks failed: ${e.message}`; }
}

// ---------- the start snapshot: what reset puts back ----------
const FIXED = "sandboxFixed";        // scene flag: one of the fixed maps (its key)
async function snapScene(scene) {
  const pc = t => isCopy(t.actor);
  await scene.setFlag("world", "sandboxStart", {
    tokens: scene.tokens.filter(t => !pc(t)).map(t => t.toObject()),
    walls: scene.walls.map(w => w.toObject()), lights: scene.lights.map(l => l.toObject()),
    tiles: scene.tiles.map(t => t.toObject()), notes: scene.notes.map(n => n.toObject()),
    sounds: scene.sounds.map(s => s.toObject()),
    darkness: scene.environment?.darknessLevel ?? 0, sm: foundry.utils.deepClone(scene.getFlag("world", "sceneMaker") ?? null),
    at: Date.now(),
  });
}
async function restoreType(scene, type, coll, snap, keep = () => false, update = null) {
  const want = new Map((snap ?? []).map(o => [o._id, o]));
  const gone = coll.filter(d => !want.has(d.id) && !keep(d)).map(d => d.id);
  if (gone.length) await scene.deleteEmbeddedDocuments(type, gone);
  const missing = [...want.values()].filter(o => !coll.get(o._id));
  if (missing.length) await scene.createEmbeddedDocuments(type, missing, { keepId: true });
  if (update) {
    const ups = [...want.values()].filter(o => coll.get(o._id)).map(o => update(o, coll.get(o._id))).filter(Boolean);
    if (ups.length) await scene.updateEmbeddedDocuments(type, ups);
  }
  return { gone: gone.length, back: missing.length };
}
// the sounds at a spot on the map (background sounds #174, Build 3): as they started. A start kept before there were any
// gets them now, from the map as it has just been put back, and keeps them; when that fails nothing is kept, so the next
// reset tries again. -> what went wrong, or null
const mineSpot = s => !!s.flags?.world?.sceneMaker?.spot;
async function restoreSounds(scene, st) {
  if (st.sounds) {
    await restoreType(scene, "AmbientSound", scene.sounds, st.sounds, () => false, (o, d) => {
      const ch = Object.fromEntries(["x", "y", "radius", "volume", "path", "hidden"].filter(k => d[k] !== o[k]).map(k => [k, o[k]]));
      return Object.keys(ch).length ? { _id: o._id, ...ch } : null;
    });
    return null;
  }
  const old = scene.sounds.filter(mineSpot).map(s => s.id);
  if (old.length) await scene.deleteEmbeddedDocuments("AmbientSound", old);
  const said = String(await SM({ action: "spot-sounds", place: scene.id }));
  if (!/^spot-sounds: \d+ made/.test(said)) return said;
  await scene.update({ "flags.world.sandboxStart.sounds": scene.sounds.map(s => s.toObject()) });
  return null;
}
async function restoreScene(scene) {
  const st = scene.getFlag("world", "sandboxStart");
  if (!st) return `${scene.name}: no start saved`;
  const pc = t => isCopy(t.actor);
  // a spell's area still standing on the map (area-lasting.js, #178) goes first, and with it what it put on the PCs; the
  // table's window tells nobody of it
  const rings = [...(scene.regions ?? [])].filter(r => r.flags?.["malus-narrator"]?.area).map(r => r.id);
  if (rings.length) await scene.deleteEmbeddedDocuments("Region", rings, { malusReset: true });
  // tokens: everyone but the PCs goes; the start's people and creatures come back as they were (made anew, same id)
  const startIds = new Set(st.tokens.map(t => t._id));
  const back = scene.tokens.filter(t => startIds.has(t.id)).map(t => t.id);
  if (back.length) await scene.deleteEmbeddedDocuments("Token", back);
  const tk = await restoreType(scene, "Token", scene.tokens, st.tokens, pc);
  const wl = await restoreType(scene, "Wall", scene.walls, st.walls, () => false, (o, d) => (d.ds !== o.ds ? { _id: o._id, ds: o.ds } : null));
  const li = await restoreType(scene, "AmbientLight", scene.lights, st.lights, () => false,
    (o, d) => (d.hidden !== o.hidden || JSON.stringify(d.config.toObject?.() ?? d.config) !== JSON.stringify(o.config) ? { _id: o._id, hidden: o.hidden, config: o.config } : null));
  const ti = await restoreType(scene, "Tile", scene.tiles, st.tiles, () => false, (o, d) => (d.x !== o.x || d.y !== o.y || d.hidden !== o.hidden ? { _id: o._id, x: o.x, y: o.y, hidden: o.hidden } : null));
  const no = await restoreType(scene, "Note", scene.notes, st.notes);
  const upd = { "environment.darknessLevel": st.darkness };
  if (st.sm) upd["flags.world.sceneMaker"] = st.sm;
  // what the fights left (battlefields that remember, #189): the Tiles went with restoreType; the record and its bodies go here
  const mn = scene.flags?.["malus-narrator"] ?? {};
  if (mn.marks) upd["flags.malus-narrator.-=marks"] = null;
  if ((mn.bodies ?? []).some(b => b.mark)) upd["flags.malus-narrator.bodies"] = mn.bodies.filter(b => !b.mark);
  await scene.update(upd);
  const mute = await restoreSounds(scene, st);
  try { if (scene.getFlag("fxmaster", "effects") || scene.getFlag("fxmaster", "presets")) await DT({ action: "fx", scene: scene.name, preset: "off" }); } catch (e) { /* no FX module */ }
  const n = tk.gone - tk.back;
  // someone put back on a square a player's copy now stands on steps aside (token stacking, #106)
  let aside = "";
  try {
    const plan = globalThis.MalusStack?.look ? await globalThis.MalusStack.look(scene, { why: "a sandbox reset" })
      : JSON.parse(String(await SM({ action: "unstack", place: scene.id, json: true })));
    if (plan?.moved?.length) aside = `; stepped off a taken square: ${plan.moved.map(m => m.name).join(", ")}`;
    if (plan?.stuck?.length || plan?.pcs?.length) aside += `; STILL ON ONE SQUARE: ${[...(plan.stuck ?? []).map(m => `${m.name} on ${m.on}`), ...(plan.pcs ?? []).map(x => `${x.a.name} and ${x.b.name}`)].join(", ")}`;
  } catch (e) { aside = `; stacks not looked at (${e.message})`; }
  return `${scene.name}: ${tk.back} start token(s) back, ${Math.max(0, n)} other token(s) gone; doors, lights, sounds, props and pins as they started${aside}${mute ? `; WARNING: its spot sounds are not back (${mute})` : ""}`;
}
// the sandbox helper's memory (watches, clocks, wages, accounts, places rolled, time) as it started
const HELPER_KEEP = ["sandbox", "sandboxStart", "sandboxAlso", "sandboxTime", "sandboxMarks", "sandboxStartTime", "sandboxHidClocks"];
async function snapHelper() {
  const j = helper();
  const flags = Object.fromEntries(Object.entries(foundry.utils.deepClone(j.flags.world ?? {})).filter(([k]) => !HELPER_KEEP.includes(k)));
  await j.setFlag("world", "sandboxStart", { flags, pages: j.pages.map(p => p.toObject()), at: Date.now() });
}
async function restoreHelper() {
  const j = helper(), st = j?.getFlag("world", "sandboxStart");
  if (!st) return "the sandbox helper has no start saved";
  // two updates: a set would merge into what is there now, so every record is dropped first, then the start's put back
  const drop = Object.fromEntries(Object.keys(j.flags.world ?? {}).filter(k => !HELPER_KEEP.includes(k)).map(k => [`flags.world.-=${k}`, null]));
  if (Object.keys(drop).length) await j.update(drop);
  const put = Object.fromEntries(Object.entries(st.flags).map(([k, v]) => [`flags.world.${k}`, v]));
  if (Object.keys(put).length) await j.update(put);
  const want = new Set(st.pages.map(p => p._id));
  const gone = j.pages.filter(p => !want.has(p.id)).map(p => p.id);
  if (gone.length) await j.deleteEmbeddedDocuments("JournalEntryPage", gone);
  const missing = st.pages.filter(p => !j.pages.get(p._id));
  if (missing.length) await j.createEmbeddedDocuments("JournalEntryPage", missing, { keepId: true });
  return `the sandbox helper's memory is back to the start (${Object.keys(st.flags).length} records, ${st.pages.length} place page(s))`;
}
// start actors (the hub's people, the hirelings): their sheets as they started
async function snapActors(ids) {
  const { actors: mine, blocked } = sandboxLeftovers(helper()?.getFlag("world", "sandboxAlso") ?? []);
  for (const id of ids) {
    const x = game.actors.get(id); if (!x) continue;
    if (!mine.includes(x) || blocked.includes(x)) { say(`WARNING: "${x.name}" is not the sandbox's own; its sheet is not recorded for resets`); continue; }
    await x.setFlag("world", "sandboxStartSheet", { system: x.toObject().system, items: x.items.map(i => i.toObject()), effects: x.effects.map(e => e.toObject()) });
  }
}
// Making an item or effect runs WFRP4e's creation scripts: "immediate" ones before it is made (awaited), "onCreate"
// and "addItems" ones after, and some open a dialog (Item Dialog, Choices) that nobody answers on the hidden Claude
// login. The first reset deleted and re-made every item and hung on one (PC step, 2026-11-19). So a reset changes
// sheets in place, makes again only what is missing, takes those scripts out while it makes them (an update puts them
// back; an update runs none of them), and never waits more than 20 s on any of it. A character's advances put back are no
// Experience spent: without skipExperienceChecks the system asks about them in a dialog of its own (#131's PC run 2).
const CREATE_TRIGGERS = ["immediate", "onCreate", "addItems"];
const WAIT_MS = 20000;
const PUT_BACK = { skipExperienceChecks: true };
const withTimeout = (p, what) => Promise.race([p, sleep(WAIT_MS).then(() => { throw new Error(`${what}: no answer in ${WAIT_MS / 1000} s (a dialog waiting on this login?)`); })]);
const quietEffect = e => {
  const sd = e?.system?.scriptData;
  if (Array.isArray(sd) && sd.some(sc => CREATE_TRIGGERS.includes(sc.trigger))) e.system.scriptData = sd.filter(sc => !CREATE_TRIGGERS.includes(sc.trigger));
  return e;
};
const hasCreateScripts = e => (e?.system?.scriptData ?? []).some?.(sc => CREATE_TRIGGERS.includes(sc.trigger));
async function createQuiet(parent, type, list) {
  if (!list.length) return;
  const quiet = list.map(o => { const c = foundry.utils.deepClone(o); if (type === "Item") (c.effects ?? []).forEach(quietEffect); else quietEffect(c); return c; });
  await withTimeout(parent.createEmbeddedDocuments(type, quiet, { keepId: true, skipSpecialisationChoice: true }), `making ${list.length} ${type}(s) on ${parent.name}`);
  for (const o of list) {
    if (type === "Item") {
      const it = parent.items.get(o._id);
      const ups = (o.effects ?? []).filter(e => hasCreateScripts(e) && it?.effects.get(e._id)).map(e => ({ _id: e._id, "system.scriptData": e.system.scriptData }));
      if (ups.length) await it.updateEmbeddedDocuments("ActiveEffect", ups);
    } else if (hasCreateScripts(o) && parent.effects.get(o._id)) await parent.updateEmbeddedDocuments("ActiveEffect", [{ _id: o._id, "system.scriptData": o.system.scriptData }]);
  }
}
// one embedded collection back to a snapshot: extra ones deleted, changed ones updated, missing ones made quietly
const SAME_KEYS = new Set(["_id", "_stats", "effects", "sort", "folder", "ownership"]);
async function restoreEmbedded(parent, type, want) {
  const coll = parent.getEmbeddedCollection(type), ids = new Set(want.map(o => o._id));
  const gone = coll.filter(d => !ids.has(d.id)).map(d => d.id);
  if (gone.length) await withTimeout(parent.deleteEmbeddedDocuments(type, gone), `removing ${gone.length} ${type}(s) from ${parent.name}`);
  const ups = [];
  for (const o of want) {
    const d = coll.get(o._id); if (!d) continue;
    const cur = d.toObject(), ch = {};
    for (const [k, v] of Object.entries(o)) if (!SAME_KEYS.has(k) && JSON.stringify(cur[k] ?? null) !== JSON.stringify(v ?? null)) ch[k] = v;
    if (Object.keys(ch).length) ups.push({ _id: o._id, ...ch });
  }
  if (ups.length) await withTimeout(parent.updateEmbeddedDocuments(type, ups, { recursive: false, ...PUT_BACK }), `updating ${ups.length} ${type}(s) on ${parent.name}`);
  await createQuiet(parent, type, want.filter(o => !coll.get(o._id)));
  return { gone: gone.length, changed: ups.length };
}
async function restoreActor(x) {
  const st = x.getFlag("world", "sandboxStartSheet");
  if (!st) return false;
  try {
    if (x.flags?.world?.malusDrunk !== undefined) await x.unsetFlag("world", "malusDrunk");   // drunk (#182): before its effects go, or drunk.js holds a hangover's Fatigued
    const ch = foundry.utils.diffObject(x.toObject().system, st.system);
    // skipCorruption: a count put back is no exposure: no test for mutation, no player told (Corruption #92)
    if (!foundry.utils.isEmpty(ch)) await withTimeout(x.update({ system: ch }, { skipCorruption: true, ...PUT_BACK }), `updating ${x.name}'s sheet`);
    await restoreEmbedded(x, "Item", st.items);
    await restoreEmbedded(x, "ActiveEffect", st.effects);
    const fw = x.flags?.world ?? {};
    if (fw.malusFood !== undefined || fw.malusFoodRolled !== undefined) await x.update({ "flags.world.-=malusFood": null, "flags.world.-=malusFoodRolled": null });   // food and water (#80)
    for (const k of ["corruptionTested", "corruptionDue", "corruptionCause", "darkBargain"]) if (fw[k] !== undefined) await x.unsetFlag("world", k);   // Corruption's marks (#92)
    return true;
  } catch (e) { say(`WARNING: ${x.name}'s sheet not fully back: ${e.message}`); return false; }
}
async function threatClock(S, fresh) {
  const db = globalThis.clockDatabase, t = S.threat;
  if (!db || !t) return "threat clocks: the Global Progress Clocks module is off";
  for (const c of [...db.values()]) if (/^sandbox:/i.test(c.name) && (fresh || lc(c.name) !== lc(t.name))) db.delete(c.id);
  await sleep(300);
  const c = [...db.values()].find(x => lc(x.name) === lc(t.name));
  if (c) await db.update({ id: c.id, value: Number(t.value ?? 0), max: Number(t.max ?? 6), private: !isSandboxScene(game.scenes.active) });
  else db.addClock({ name: t.name, max: Number(t.max ?? 6), value: Number(t.value ?? 0), private: !isSandboxScene(game.scenes.active) });
  await sleep(300);
  return `threat clock "${t.name}" at ${t.value ?? 0}/${t.max ?? 6}`;
}
// the notice board's pin opens the start handout's journal, once handouts.js has made it
async function noticePin(S, hub) {
  const nb = S.hub?.noticeBoard;
  if (!nb || !hub) return "";
  const j = game.journal.find(x => x.getFlag("world", "handout")?.id === `sandbox-${nb.handout}`);
  if (!j) return "notice board: its handout's journal is not made yet (the bridge and a GM window make it); reset pins it";
  const at = spotOf(hub, nb);
  const old = hub.notes.find(n => n.getFlag("world", "sandboxNotice"));
  if (old) { if (old.entryId !== j.id) await old.update({ entryId: j.id }); return "notice board pinned"; }
  await hub.createEmbeddedDocuments("Note", [L(hub, { x: at.x, y: at.y, entryId: j.id, text: "Notice board", fontSize: 24, iconSize: 40, textAnchor: 1,
    texture: { src: "icons/svg/book.svg", tint: "#e8d9b0" }, flags: { world: { sandboxNotice: true } } })]);
  return "notice board pinned to its handout";
}

// ---------- the travel maps (region travel Build 2) ----------
// The sandbox's own place on the travel maps: its own state ("Places you've been (Sandbox)", which a reset starts again)
// and its copies' own tokens, set at the stocked start (start.json's journey map: at, pin) for build and reset.
async function travelStart(S) {
  const jd = (S.maps ?? []).find(m => m.how === "journey");
  if (!jd || !Array.isArray(jd.at)) return "Travel maps: no start place in start.json (journey at).";
  if (!globalThis.MalusTravel) return "Travel maps: WARNING the Malus Narrator module's travel maps are not loaded in this window (reload it), so the copies have no place on them yet.";
  const set = String(await SM({ action: "journey", op: "set", who: "party", at: jd.at, map: jd.map, why: "the sandbox's stocked start" })).split("\n")[0];
  const pin = jd.pin ? String(await SM({ action: "journey", op: "pin", name: jd.pin, at: jd.at, map: jd.map, visited: true })).split("\n")[0] : "";
  return `Travel maps: ${set}${pin ? ` ${pin}` : ""}`;
}

// ---------- a made fixed map and the people its premise puts there ----------
// A made map in start.json ("how": "make") may carry "cast": the Scene Maker's own cast list (bestiary names,
// unchanged; hidden unless it says hidden: false), placed by the placement engine when the map is made. The orc camp
// (2026-11-26, Dustin: "try an orc encampment") is the first. Its tokens are kept in the map's start for reset.
async function makeFixed(m) {
  const r = await SM({ action: "make", place: m.name, kind: m.kind, by: m.by, now: m.now, land: m.land, season: m.season, go: false, party: false });
  const scene = game.scenes.find(s => isSandboxScene(s) && s.name === m.name);
  say(`${m.name}: ${scene ? r.split("\n")[0] : "NOT MADE: " + r.slice(0, 200)}`);
  if (!scene || !Array.isArray(m.cast) || !m.cast.length) return scene ?? null;
  const c = await SM({ action: "cast", place: m.name, go: false, who: m.cast.map(w => ({ hidden: true, ...w })) });
  const lines = String(c).split("\n").slice(1);
  say(`${m.name} people: ${lines.join(" ") || c}`);
  const want = m.cast.reduce((n, w) => n + Math.max(1, Number(w.count ?? 1)), 0), have = scene.tokens.filter(t => !isCopy(t.actor)).length;
  if (have < want) say(`WARNING: ${m.name} has ${have} of its ${want} people (cast answer above)`);
  return scene;
}

// ---------- the test card ----------
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function cardPage(g, marks, first) {
  const rows = g.lines.map(l => {
    const m = marks[l.id];
    const tag = m ? ` <span style="color:${m.as === "bug" ? "#a33" : "#2a6a2a"}"><b>(${m.as === "bug" ? "bug" : "tried"} ${esc(m.date)}${m.note ? `: ${esc(m.note)}` : ""})</b></span>` : "";
    return `<li><b>${esc(l.try)}</b>${tag}<br>Say: <i>${esc(l.say)}</i><br>Should happen: ${esc(l.expect)}</li>`;
  }).join("");
  return `<p><b>${esc(first)}</b></p><ul>${rows}</ul>`;
}
async function testCard(fresh) {
  const T = await json("test-card.json");
  let j = game.journal.find(x => x.getFlag("world", "sandboxCard"));
  const marks = j?.getFlag("world", "sandboxMarks") ?? {};
  const pages = [{ name: "0. Report a bug", type: "text", sort: 0, text: { format: 1, content:
    `<p><b>${esc(T.first)}</b></p><p>This is the test sandbox: play freely, or say "run the chase test" (or any line below) and the DM sets it up. ` +
    `Tell the DM plainly what you want changed ("put six goblins on the ridge", "set my Wounds to 2", "skip to payday", "make it night and raining", "reset"): ` +
    `it is done at once. Nothing here reaches the campaign.</p><p>Each page is a group of things to try. A line marked <b>tried</b> has been run; <b>bug</b> means a report was filed during it.</p>` } }];
  T.groups.forEach((g, i) => pages.push({ name: `${i + 1}. ${g.page}`, type: "text", sort: (i + 1) * 100, text: { format: 1, content: cardPage(g, marks, T.first) } }));
  if (j && fresh) { await j.delete(); j = null; }
  if (!j) {
    j = await JournalEntry.create({ name: CARD, folder: (await folder("JournalEntry")).id, ownership: { default: OBS },
      flags: { world: { sandboxCard: true, sandbox: true, sandboxMarks: marks } }, pages });
  } else {
    await j.deleteEmbeddedDocuments("JournalEntryPage", j.pages.map(p => p.id));
    await j.createEmbeddedDocuments("JournalEntryPage", pages);
  }
  return { j, T };
}


// ---------- the guided tutorial (issue #101 Build 1, brief project-files/briefs/tutorial-adventure.md) ----------
// The tutorial is played in the sandbox with ready-made characters. Their masters (flag tutorialMaster, actor folder
// "Sandbox/Tutorial characters", nobody's) are made here once from tutorial/characters.json: in code, not a World CLI
// change file, because WFRP4e talents with creation scripts hang a World CLI import (docs/agents/world-change.md,
// "Items that may ask") and this file already makes sheets with those scripts held back (createQuiet). A master is
// never flagged as the sandbox's, so no build or reset bins it. A start or a reset bins the play copies and makes one
// from each master (flags sandbox, tutorialCopy, tutorialOf = the master, tutorialPlay, tutorialAbout); a login's
// claim gives it Owner on one copy (flag tutorialClaim = its user id; party.js reads that). The run's record (claims,
// lessons, beats, the report) is the bridge's (POST /tutorial, panel/tutorial_run.py); this file keeps on "DM Helper
// (Sandbox)" only what the world needs: flag tutorialRun {started, placesBefore, claims: {userId: masterId}}.
const TDATA = "tutorial";
const TMASTER_FOLDER = "Tutorial characters";
const TRUN = "tutorialRun";
const isPlay = x => !!x?.getFlag?.("world", "tutorialPlay");
const isMaster = x => !!x?.getFlag?.("world", "tutorialMaster");
const plays = () => game.actors.filter(isPlay);
const masters = () => game.actors.filter(isMaster);
const running = () => plays().length > 0;
const OWN = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
const MOVE = { human: 4, halfling: 3, dwarf: 3, "wood elf": 5, "high elf": 5, elf: 5 };
const tKey = k => `tutorial-${k}`;
const userOf = v => game.users.get(v) ?? game.users.find(u => lc(u.name) === lc(v)) ?? null;
const playNamed = v => plays().find(x => x.id === v) ?? plays().find(x => lc(x.name) === lc(v)) ?? plays().find(x => firstWord(x.name).toLowerCase() === lc(firstWord(v))) ?? null;
const isDead = x => !!(x?.statuses?.has?.("dead") || x?.hasCondition?.("dead"));

async function coreIndex() {
  const pack = game.packs.get("wfrp4e-core.items");
  if (!pack) throw new Error("the wfrp4e-core items compendium is missing");
  const idx = await pack.getIndex({ fields: ["type"] });
  const cache = new Map();
  return async (name, type) => {
    const e = idx.find(x => x.name === name && (!type || x.type === type));
    if (!e) return null;
    if (!cache.has(e._id)) cache.set(e._id, (await pack.getDocument(e._id)).toObject());
    const o = foundry.utils.deepClone(cache.get(e._id));
    delete o._id;
    return o;
  };
}
// one master from characters.json, by the Core's numbers as the file has them (the cloud check adds them up)
async function makeMaster(c, get, folderId) {
  const items = [], miss = [];
  const add = (o, patch) => { o._id = foundry.utils.randomID(); for (const [k, v] of Object.entries(patch ?? {})) foundry.utils.setProperty(o, k, v); items.push(o); };
  // the basic skills every sheet carries (WFRP4e asks to add them to an actor made with none), then the trained ones
  let basics = [];
  try { basics = (await game.wfrp4e.utility.allBasicSkills()).map(i => (i.toObject ? i.toObject() : foundry.utils.deepClone(i))); } catch (e) { basics = []; }
  const skills = { ...(c.skills ?? {}) };
  for (const b of basics) { delete b._id; add(b, { "system.advances.value": Number(skills[b.name] ?? 0) }); delete skills[b.name]; }
  for (const [n, adv] of Object.entries(skills)) {
    let o = await get(n, "skill");
    if (!o) { o = await get(`${n.replace(/\s*\(.*\)$/, "")} ()`, "skill"); if (o) o.name = n; }
    if (!o) { miss.push(`skill ${n}`); continue; }
    add(o, { "system.advances.value": Number(adv) });
  }
  const taken = {};
  for (const t of c.talents ?? []) taken[t] = (taken[t] ?? 0) + 1;
  for (const [t, n] of Object.entries(taken)) {
    const o = await get(t, "talent") ?? await get(t.replace(/\s*\(.*\)\s*$/, ""), "talent");
    if (!o) { miss.push(`talent ${t}`); continue; }
    o.name = t;
    const spec = /\(([^)]*)\)\s*$/.exec(t)?.[1];
    add(o, { "system.advances.value": n, ...(spec ? { "system.specification.value": spec } : {}) });
  }
  const career = await get(c.level, "career");
  if (career) add(career, { "system.current.value": true });
  else miss.push(`career ${c.level}`);
  for (const x of c.items ?? []) {
    const o = x.from ? await get(x.from) : { name: x.name, type: "trapping", system: { trappingType: { value: "misc" }, encumbrance: { value: 0 } } };
    if (!o) { miss.push(`item ${x.from}`); continue; }
    o.name = x.name;
    add(o, { "system.quantity.value": Number(x.qty ?? 1) });
  }
  const ch = Object.fromEntries(Object.entries(c.characteristics ?? {}).map(([k, v]) => [k, { initial: Number(v), advances: Number(c.advances?.[k] ?? 0) }]));
  // the creation scripts held back while it is made (a deep copy: the originals put them back after)
  const quiet = items.map(o => { const q = foundry.utils.deepClone(o); (q.effects ?? []).forEach(quietEffect); return q; });
  const d = {
    name: c.name, type: "character", folder: folderId, img: c.portrait, ownership: { default: 0 },
    prototypeToken: { name: c.name, actorLink: true, disposition: 1, texture: { src: c.token } },
    system: {
      characteristics: ch,
      details: { species: { value: c.species, subspecies: c.subspecies ?? "" }, gender: { value: c.gender ?? "" }, age: { value: String(c.age ?? "") },
        motivation: { value: c.motivation ?? "" }, move: { value: MOVE[lc(c.species)] ?? 4 },
        experience: { total: Number(c.xp?.total ?? 0), spent: Number(c.xp?.spent ?? 0) } },
      status: { fate: { value: c.fate }, fortune: { value: c.fate }, resilience: { value: c.resilience }, resolve: { value: c.resilience } },
    },
    flags: { world: { tutorialMaster: true, tutorialKey: c.key, tutorialAbout: { species: c.species, career: c.career, level: c.level, good: c.good } } },
  };
  const x = await withTimeout(Actor.create({ ...d, items: quiet }, { skipSpecialisationChoice: true }), `making ${c.name}`);
  // the creation scripts held back above go back on (an update runs none of them)
  for (const o of items) {
    const it = x.items.get(o._id) ?? x.items.find(i => i.name === o.name && i.type === o.type);
    const ups = (o.effects ?? []).filter(e => hasCreateScripts(e) && it?.effects.get(e._id)).map(e => ({ _id: e._id, "system.scriptData": e.system.scriptData }));
    if (ups.length) await it.updateEmbeddedDocuments("ActiveEffect", ups);
  }
  return { x, miss };
}
// what they wear and what is in which bag ("worn" and "in" in characters.json), on a new master and once on one made
// before (flag tutorialPacked): by the Core a worn thing counts one less and what is in a bag does not count (pp. 293,
// 301). Returns what could not be done, "" when all of it was.
async function packMaster(x, c) {
  if (x.getFlag("world", "tutorialPacked")) return "";
  const on = (name, bag) => x.items.find(i => i.name === name && (bag ? i.type === "container" : i.type !== "skill" && i.type !== "talent"));
  const ups = [], miss = [], want = [];
  for (const s of (c.items ?? []).filter(i => i.worn || i.in)) {
    const it = on(s.name), up = {};
    if (!it) { miss.push(`${s.name} is not on the sheet`); continue; }
    const sys = it.toObject().system ?? {};
    // the field is a yes/no on a trapping and { value } on armour and bags
    if (s.worn) for (const k of ["worn", "equipped"]) if (k in sys) up[sys[k] !== null && typeof sys[k] === "object" ? `system.${k}.value` : `system.${k}`] = true;
    if (s.worn && !Object.keys(up).length) miss.push(`${s.name} cannot be worn`);
    const bag = s.in ? on(s.in, true) : null;
    if (s.in && !bag) miss.push(`${s.name}: no ${s.in} on the sheet`);
    if (bag) up["system.location.value"] = bag.id;
    if (Object.keys(up).length) { ups.push({ _id: it.id, ...up }); want.push([it, up]); }
  }
  if (ups.length) await x.updateEmbeddedDocuments("Item", ups);
  for (const [it, up] of want) for (const [k, v] of Object.entries(up)) if (foundry.utils.getProperty(it, k) !== v) miss.push(`${it.name}: ${k} did not take`);
  if (!miss.length) await x.setFlag("world", "tutorialPacked", true);
  return miss.join("; ");
}
async function ensureMasters(C) {
  const have = masters();
  const pack = async (x, c) => { const miss = await packMaster(x, c); if (miss) say(`WARNING: ${x.name}'s bags are not packed: ${miss}`); };
  for (const x of have) { const c = C.characters.find(k => k.key === x.getFlag("world", "tutorialKey")); if (c) await pack(x, c); }
  const want = C.characters.filter(c => !have.some(x => x.getFlag("world", "tutorialKey") === c.key));
  if (!want.length) return `Tutorial characters: all ${C.characters.length} masters are there.`;
  const parent = await folder("Actor");
  const f = game.folders.find(x => x.type === "Actor" && x.name === TMASTER_FOLDER) ?? await Folder.create({ name: TMASTER_FOLDER, type: "Actor", folder: parent.id, color: "#3d5a2f" });
  const get = await coreIndex();
  const made = [];
  for (const c of want) {
    try { const { x, miss } = await makeMaster(c, get, f.id); made.push(x.name); await pack(x, c); if (miss.length) say(`WARNING: ${c.name} lacks ${miss.join(", ")} (not in wfrp4e-core.items)`); }
    catch (e) { say(`WARNING: ${c.name} was not made: ${e.message}`); }
  }
  return `Tutorial characters: made ${made.length} master(s) (${made.join(", ") || "none"}) in Actors > ${FOLDER} > ${TMASTER_FOLDER}.`;
}
// a play copy of a master: its sheet as it stands, nobody's until claimed
async function makePlay(m) {
  const d = m.toObject();
  d._id = foundry.utils.randomID();
  d.folder = (await folder("Actor")).id;
  d.ownership = { default: 0 };
  d.prototypeToken = { ...(d.prototypeToken ?? {}), name: m.name, actorLink: true };
  const w = { ...(d.flags?.world ?? {}) };
  delete w.tutorialMaster; delete w.buildBin;
  d.flags = { ...(d.flags ?? {}), world: { ...w, sandbox: true, tutorialCopy: true, tutorialOf: m.id, tutorialPlay: true, tutorialClaim: null, madeAt: Date.now() } };
  return withTimeout(Actor.create(d, { keepId: true }), `copying ${m.name}`);
}
// every play copy off every map, then to the Build bin (bin, never delete)
async function binPlays(by) {
  const ids = new Set(plays().map(x => x.id));
  for (const sc of game.scenes.filter(isSandboxScene)) {
    const t = sc.tokens.filter(t => ids.has(t.actorId)).map(t => t.id);
    if (t.length) await sc.deleteEmbeddedDocuments("Token", t);
  }
  const left = await binDocs(Actor, plays(), by);
  return left.length ? `WARNING: ${left.length} play cop(ies) not binned: ${left.join(", ")}` : `${ids.size} play cop(ies) binned`;
}
// the places made on the fly since the tutorial started (none of the fixed maps, none there before), to the bin
async function binPlacesSince(run, by) {
  const before = new Set(run?.placesBefore ?? []);
  const made = game.scenes.filter(sc => isSandboxScene(sc) && !sc.getFlag("world", FIXED) && !before.has(sc.id) && !binned(sc));
  if (!made.length) return "no places made in play";
  if (made.some(sc => sc.active)) { const t = game.scenes.find(sc => sc.getFlag("world", FIXED) === tKey("town")); if (t) await t.activate(); }
  const left = await binDocs(Scene, made, by);
  return `places made in play binned: ${made.length - left.length}${left.length ? ` (WARNING: not binned: ${left.join(", ")})` : ""}`;
}
// the tutorial's maps: made once (quietly, nobody on them, hidden from the scene list), else put back as they started
async function tutorialMaps(TS) {
  const out2 = [];
  const sceneFolder = await folder("Scene");
  for (const m of TS.maps ?? []) {
    let sc = game.scenes.find(x => isSandboxScene(x) && x.getFlag("world", FIXED) === tKey(m.key));
    if (sc) { out2.push(await restoreScene(sc)); continue; }
    let r;
    if (m.how === "make") r = await SM({ action: "make", place: m.name, kind: m.kind, land: m.land, season: m.season, size: m.size, go: false, party: false });
    else r = await SM({ action: "open", place: m.name, map: m.map, floor: m.floor, time: m.time, season: m.season, mood: m.mood ?? null, darkness: m.darkness, go: false, card: false });
    sc = game.scenes.find(x => isSandboxScene(x) && x.name === m.name);
    if (!sc) { out2.push(`WARNING: ${m.name} NOT MADE: ${String(r).slice(0, 200)}`); continue; }
    if (m.dress?.length) out2.push(`${m.name} props: ${String(await SM({ action: "dress", place: m.name, props: m.dress })).split("\n")[0]}`);
    await sc.update({ folder: sceneFolder.id, [`flags.world.${FIXED}`]: tKey(m.key), navigation: false, ...(m.mood ? { "flags.world.sceneMaker.mood": m.mood } : {}) });
    await snapScene(sc);
    const k = await SM({ action: "rebuild", keep: true, scene: sc.name, why: "Sandbox setup tutorial" });
    out2.push(`${m.name}: made (${String(r).split("\n")[0].slice(0, 120)})${/^Start kept/.test(k) ? "" : `; WARNING rebuild start not kept: ${k.split("\n")[0]}`}`);
  }
  return out2;
}
// the helper's memory empty for the tutorial (no hireling, clocks, accounts or watches); its start is kept for the end
async function blankHelper() {
  const j = helper();
  const drop = Object.fromEntries(Object.keys(j.flags.world ?? {}).filter(k => !HELPER_KEEP.includes(k) && ![TRUN, "dmHelperConfig", "malusLooksLive"].includes(k)).map(k => [`flags.world.-=${k}`, null]));
  if (Object.keys(drop).length) await j.update(drop);
  if (j.pages.size) await j.deleteEmbeddedDocuments("JournalEntryPage", j.pages.map(p => p.id));
  const db = globalThis.clockDatabase;
  let n = 0;
  if (db) for (const c of [...db.values()]) if (/^sandbox:/i.test(c.name)) { db.delete(c.id); n++; }
  return `the helper's memory is empty for the tutorial (no hireling, offstage clocks, accounts or watches)${n ? `; ${n} threat clock(s) off` : ""}`;
}
// a login takes a play copy: Owner on it, the claim flag, the bridge's record, its place on the travel map
async function claimFor(u, x, TS) {
  const old = plays().find(y => y.getFlag("world", "tutorialClaim") === u.id && y.id !== x.id);
  if (old) say(await letGo(u, old));
  const upd = { "flags.world.tutorialClaim": u.id };
  if (!u.isGM) upd[`ownership.${u.id}`] = OWN;
  await x.update(upd);
  const j = helper(), run = foundry.utils.deepClone(j.getFlag("world", TRUN) ?? {});
  run.claims = { ...(run.claims ?? {}), [u.id]: x.getFlag("world", "tutorialOf") };
  await j.setFlag("world", TRUN, run);
  const b = await bridge("/tutorial", { op: "claim", user: u.name, actor: x.name });
  if (b.ok === false) say(`WARNING: the bridge's record: ${b.text ?? b.error}`);
  if (TS?.journey && globalThis.MalusTravel) say(String(await SM({ action: "journey", op: "set", who: x.name, at: TS.journey.at, map: TS.journey.map, why: "the tutorial's start" })).split("\n")[0]);
  return `${u.name} plays ${x.name}.`;
}
async function letGo(u, x) {
  const dead = isDead(x);
  const upd = { "flags.world.tutorialClaim": null };
  if (!u.isGM) upd[`ownership.${u.id}`] = 0;
  await x.update(upd);
  const j = helper(), run = foundry.utils.deepClone(j.getFlag("world", TRUN) ?? {});
  if (run.claims) delete run.claims[u.id];
  await j.setFlag("world", TRUN, run);
  await bridge("/tutorial", { op: dead ? "death" : "release", user: u.name });
  return dead ? `${x.name} is dead: ${u.name} picks another.` : `${u.name} let ${x.name} go.`;
}
// the report as a journal page for the host (Build 2): "Tutorial reports" in Journal > Sandbox, GM only, one page an ended
// run (newest first) and a "Running now" page that status rewrites and the end takes away. Flagged tutorialReport, not
// sandbox, so no reset or build bins it.
const REPORTS = "Tutorial reports";
async function reportPage(html, now) {
  try {
    let j = game.journal.find(x => x.getFlag("world", "tutorialReport"));
    if (!j) j = await JournalEntry.create({ name: REPORTS, folder: (await folder("JournalEntry")).id, flags: { world: { tutorialReport: true } } });
    const cur = j.pages.find(p => p.getFlag("world", "tutorialReportNow"));
    if (cur) await cur.delete();
    const when = new Date().toLocaleString();
    await j.createEmbeddedDocuments("JournalEntryPage", [{ name: now ? "Running now" : `Ended ${when}`, type: "text", sort: now ? -2e9 : -Math.floor(Date.now() / 1000),
      text: { content: html, format: 1 }, flags: { world: now ? { tutorialReportNow: true } : {} } }]);
    return `Report page: Journal > ${FOLDER} > ${REPORTS} (${now ? "Running now" : `Ended ${when}`}).`;
  } catch (e) { return `WARNING: the report page could not be written (${e.message}).`; }
}

// start and reset: the sandbox at the tutorial's start set
async function tutorialStart(op) {
  const TS = await json(`${TDATA}/start.json`), C = await json(`${TDATA}/characters.json`);
  const j = helper();
  const prev = j.getFlag("world", TRUN) ?? null;
  const keepClaims = op === "reset" && a.claims !== false ? (prev?.claims ?? {}) : {};
  const by = `Sandbox setup tutorial ${op}`;
  for (const c of game.combats.filter(c => isSandboxScene(c.scene))) await c.delete();
  say(await ensureMasters(C));
  if (!masters().length) return out.concat("STOPPED: no tutorial character could be made.").join("\n");
  say(await binPlays(by));
  if (op === "reset") say(await binPlacesSince(prev, by));
  const placesBefore = op === "reset" ? (prev?.placesBefore ?? []) : game.scenes.filter(sc => isSandboxScene(sc) && !sc.getFlag("world", FIXED)).map(sc => sc.id);
  // the sandbox's own fixed maps as they started (nobody on them but the start's people), the tutorial's made or put back
  for (const sc of game.scenes.filter(x => isSandboxScene(x) && x.getFlag("world", FIXED) && !String(x.getFlag("world", FIXED)).startsWith("tutorial-"))) say(await restoreScene(sc));
  for (const l of await tutorialMaps(TS)) say(l);
  say(await blankHelper());
  const files = await bridge("/sandbox-reset", { set: "tutorial" });
  say("Files: " + (files.ok ? files.done.join("; ") : files.error));
  const dropped = game.journal.filter(x => { const id = x.getFlag("world", "handout")?.id; return id && String(id).startsWith("sandbox-") && !(TS.handouts ?? []).includes(String(id).slice(8)); });
  if (dropped.length) await JournalEntry.deleteDocuments(dropped.map(x => x.id));
  // the copies, nobody's yet (a reset gives each login back the character it had)
  const made = [];
  for (const m of masters().sort((p, q) => p.name.localeCompare(q.name))) made.push(await makePlay(m));
  say(`Play copies: ${made.map(x => x.name).join(", ")}.`);
  const run = { started: Date.now(), placesBefore, claims: {} };
  await j.setFlag("world", TRUN, run);
  const host = game.users.find(u => u.isGM && u.name !== "Claude");
  const b = await bridge("/tutorial", op === "reset" ? { op: "reset", claims: a.claims !== false } : { op: "start", host: host?.name ?? null });
  say(`The run's record: ${b.ok === false ? `WARNING ${b.text ?? b.error}` : b.text}`);
  // the travel map: the tutorial's pins (each claimed character is put there when claimed)
  if (TS.journey && globalThis.MalusTravel) for (const p of TS.journey.pins ?? []) say(String(await SM({ action: "journey", op: "pin", name: p.name, at: p.at, map: TS.journey.map, visited: !!p.visited })).split("\n")[0]);
  // the first map, with nobody on it yet, as the active scene; the tutorial's date
  const first = game.scenes.find(x => x.getFlag("world", FIXED) === tKey(TS.first));
  if (first) { await first.activate(); await sleep(600); say(`Active scene: ${first.name} (nobody on it until the DM brings the party in).`); }
  const t0 = startTime(TS);
  if (Number.isFinite(t0)) say("Date: " + await sandboxClock(t0));
  else say("WARNING: the tutorial's date could not be set (Calendaria)");
  await owedGone();
  for (const [uid, mid] of Object.entries(keepClaims)) {
    const u = game.users.get(uid), x = made.find(y => y.getFlag("world", "tutorialOf") === mid);
    if (u && x) say(await claimFor(u, x, TS));
  }
  return [`Tutorial ${op === "reset" ? "reset" : "started"}:`, ...out].join("\n");
}

// the tests still owed by the characters as they were: none of them is the new ones' (#232). Last, when all is made new
async function owedGone() {
  try { const t = await globalThis.MalusTests?.dropSpace?.("sandbox"); if (t) say(t); }
  catch (e) { say(`WARNING: the tests owed from before could not be dropped (${e.message}): see the owed list`); }
}

// the sandbox back at its stocked start (the reset action, and the end of a tutorial)
async function stockedReset() {
  const S = await json("start.json");
  const j = helper();
  // a copy that fell to Chaos (#82) is its player's again first: tokens point back, its sandbox NPC sheet is removed
  // (fallen.js undo; only a sheet carrying the sandbox flag is ever deleted), then any sandbox fallen sheet left over
  try {
    const F = globalThis.MalusFallen;
    // a sandbox hireling a player took over (#82 Build 2) is an NPC hireling again, its sandbox character sheet removed
    for (const c of game.actors.filter(x => x.type === "character" && x.getFlag("world", "sandbox") && x.getFlag("world", "takenOver") && !binned(x))) say(F?.untake ? await F.untake(c, { remove: true }) : `WARNING: ${c.name} is a taken-over hireling and fallen.js is not loaded: it was not put back`);
    for (const c of game.actors.filter(x => isCopy(x) && x.getFlag("world", "fallen"))) say(F?.undo ? await F.undo(c, { remove: true }) : `WARNING: ${c.name} fell to Chaos and fallen.js is not loaded: its fall was not undone`);
    const left = game.actors.filter(x => x.getFlag("world", "sandbox") && x.getFlag("world", "fallenFrom") && !binned(x));
    for (const x of left) await x.delete();
    if (left.length) say(`${left.length} fallen sheet${left.length === 1 ? "" : "s"} of the sandbox removed.`);
  } catch (e) { say(`WARNING: a fall on a copy could not be undone (${e.message})`); }
  // the fights end on the old copies, before they are made new: a fight's end still gives its tests (an Infection, #232)
  for (const c of game.combats.filter(c => isSandboxScene(c.scene))) await c.delete();
  for (const c of game.actors.filter(isCopy)) say(await matchReal(c));
  for (const s of game.scenes.filter(s => isSandboxScene(s) && s.getFlag("world", FIXED))) say(await restoreScene(s));
  const places = game.scenes.filter(s => isSandboxScene(s) && !s.getFlag("world", FIXED) && !binned(s));   // a scene another build's test binned is not a place
  for (const s of places) {
    const gone = s.tokens.filter(t => !isCopy(t.actor)).map(t => t.id);
    if (gone.length) await s.deleteEmbeddedDocuments("Token", gone);
  }
  if (places.length) say(`Places made on request kept (the same name opens the same map), their other tokens removed: ${places.map(s => s.name).join(", ")}.`);
  let people = 0;
  // only the sandbox's own people: a real sheet is never put back to a snapshot, whatever flag it carries
  const own = sandboxLeftovers(j.getFlag("world", "sandboxAlso") ?? []);
  for (const x of own.actors.filter(x => !own.blocked.includes(x) && x.getFlag("world", "sandboxStartSheet"))) if (await restoreActor(x)) people++;
  say(`${people} start people's sheets as they started.`);
  say(await restoreHelper());
  // nemesis traits (#98): the journal has none again, and this tells the bridge so (its copy outlives the reset)
  try { await DH({ action: "nemesis", op: "list" }); } catch (e) { /* the bridge hears at the next nemesis call */ }
  const files = await bridge("/sandbox-reset", {});
  say("Files: " + (files.ok ? files.done.join("; ") : files.error));
  say(await dressLooks(game.scenes.filter(s => isSandboxScene(s) && s.getFlag("world", FIXED))));
  const keep = new Set((S.handouts ?? []).map(h => `sandbox-${h}`));
  const drop = game.journal.filter(x => { const id = x.getFlag("world", "handout")?.id; return id && String(id).startsWith("sandbox-") && !keep.has(id); });
  const drop2 = game.journal.filter(x => [ "Party ledger (Sandbox)", "Places you know (Sandbox)", "Places you've been (Sandbox)" ].includes(x.name) && !drop.includes(x));
  if (drop.length + drop2.length) await JournalEntry.deleteDocuments([...drop, ...drop2].map(x => x.id));
  say(`Handouts and recaps made in play removed (${drop.length}); the player ledger and place pages start again (${drop2.length}).`);
  say(await travelStart(S));
  const acc = j.getFlag("world", "dmHelperAccounts")?.list?.[0];
  if (acc) await DH({ action: "accounts", op: "edit", id: acc.id, note: acc.note ?? "" });   // redraws "Party ledger (Sandbox)"
  say(await threatClock(S, false));
  const t0 = j.getFlag("world", "sandboxStartTime") ?? startTime(S);
  say("Date: " + await sandboxClock(t0));
  const hub = game.scenes.find(s => s.getFlag("world", FIXED) === "hub");
  const pinned = await noticePin(S, hub);
  if (pinned) say(pinned);
  await owedGone();
  return ["Sandbox reset to the stocked start:", ...out].join("\n");
}

// ============================================================================================================
switch (act) {

case "build": {
  if (running()) return "Refused: a tutorial is running. End it first (Sandbox setup tutorial end).";
  if (game.users.some(u => u.active && !u.isGM) && !a.force) return "Refused: a player is logged in. The sandbox is rebuilt only with nobody playing (reset is the in-play way back).";
  const S = await json("start.json");
  const wasActive = game.scenes.active && !isSandboxScene(game.scenes.active) ? game.scenes.active : null;
  const t0 = startTime(S);
  if (!Number.isFinite(t0)) return "STOPPED before any change: the calendar (Calendaria) could not turn the start date in start.json into a time.";
  const old = helper();
  const alsoIds = [...new Set([...(old?.getFlag("world", "sandboxAlso") ?? []),
    ...[].concat(a.also ?? []).map(n => findActorNamed(n)?.id).filter(Boolean)])];
  for (const n of [].concat(a.also ?? [])) if (!findActorNamed(n)) say(`WARNING: no character "${n}" for also`);

  // 1. bin everything flagged as the sandbox's, never anything else (sandboxLeftovers above); a build never deletes
  const { scenes: sbScenes, actors, journals, blocked, unflagged, others } = sandboxLeftovers(alsoIds);
  if (blocked.length) return `STOPPED before any change: ${blocked.map(x => `"${x.name}" (${x.id})`).join(", ")} ` +
    `carr${blocked.length > 1 ? "y" : "ies"} a sandbox flag but ${blocked.length > 1 ? "are" : "is"} a player's or the party's; ` +
    `a build never bins those. Look at its world flags (sandbox, tutorialCopy, tutorialNPC) first.`;
  if (others.length) return `STOPPED before any change: another build's test pieces are in the sandbox: ${othersText(others)}. ` +
    `A rebuild would bin them out from under that build's test. Let that build's test finish and run its clean-up ` +
    `(it bins them), or bin them on Dustin's word; then build again.`;
  if (a.dry) return [`Dry run, nothing changed. A build would bin: ${sbScenes.length} scene(s) (${sbScenes.map(s => s.name).join(", ") || "none"}); ` +
    `${actors.length} actor(s) (${actors.map(x => x.name).join(", ") || "none"}); ${journals.length} journal(s) (${journals.map(j => j.name).join(", ") || "none"}).`,
    unflagged.length ? `It would leave, with no sandbox flag: ${unflagged.map(d => d.name).join(", ")}.` : "",
    `ids: ${JSON.stringify({ scenes: sbScenes.map(x => x.id), actors: actors.map(x => x.id), journals: journals.map(x => x.id) })}`].filter(Boolean).join("\n");
  // a window looking at a scene while it is deleted went black until reloaded (PC step 2026-11-19, the table GM's
  // window); a binned one is no sandbox scene any more either: first every logged-in user looking at a sandbox scene
  // is moved to a campaign scene (only viewed); the new hub's activation brings them to it after
  const away = wasActive ?? game.scenes.find(x => !isSandboxScene(x) && x.navigation) ?? game.scenes.find(x => !isSandboxScene(x));
  const lookers = game.users.filter(u => u.active && sbScenes.some(x => x.id === (u.isSelf ? canvas?.scene?.id : u.viewedScene)));
  if (away && lookers.length) {
    for (const u of lookers) { if (u.isSelf) await away.view(); else game.socket.emit("pullToScene", away.id, u.id); }
    await sleep(1500);
    say(`Moved ${lookers.map(u => u.name).join(", ")} to view "${away.name}" while the old sandbox scenes are binned.`);
  }
  // an active sandbox scene: a campaign scene is made active first, so the campaign gets its date back (space.js, on
  // the table GM's window) before the old scene stops being the sandbox's; deleting it used to do that
  const activeSb = sbScenes.find(x => x.active);
  if (activeSb && away) { await away.activate(); await sleep(600); say(`"${away.name}" made the active scene while the old sandbox is binned.`); }
  // a fight on an old sandbox map is ended (a combat is the tracker's state, not a document of the world's)
  for (const c of game.combats.filter(c => sbScenes.some(s => s.id === c.scene?.id))) await c.delete();
  const by = "Sandbox setup build";
  const notBinned = [...await binDocs(Scene, sbScenes, by), ...await binDocs(Actor, actors, by), ...await binDocs(JournalEntry, journals, by)];
  if (notBinned.length) return out.concat(`STOPPED: ${notBinned.length} of the old sandbox's pieces could not be binned (${notBinned.slice(0, 12).join(", ")}${notBinned.length > 12 ? ", ..." : ""}); ` +
    `nothing new was made. The console of this window says why. Nothing was deleted.`).join("\n");
  say(`Binned the old sandbox and tutorial (Build bin folders, names "(bin) ...", their flags kept in the bin flag): ${sbScenes.length} scene(s) (${sbScenes.map(s => s.name).join(", ") || "none"}), ${actors.length} actor(s) (${actors.map(x => x.name).join(", ") || "none"}), ${journals.length} journal(s).`);
  if (unflagged.length) say(`Left in the sandbox folders, with no sandbox flag (a build bins only flagged ones): ${unflagged.map(d => d.name).join(", ")}.`);
  for (const f of game.folders.filter(f => f.name === "Tutorial" && ["Actor", "Scene"].includes(f.type))) {
    if (!f.contents?.length) await f.delete();
  }
  const tf = game.folders.find(f => f.type === "JournalEntry" && f.name === "Tutorial");
  if (tf && !tf.contents?.length) await tf.delete();
  // the campaign scene made active above gives the campaign its date back (space.js, maybe in another GM window);
  // let that finish, so it cannot write the old sandbox date onto the new helper journal
  for (let i = 0; i < 40 && game.journal.getName(CAMP_HELPER)?.getFlag("world", "dmHelperParked") && !isSandboxScene(game.scenes.active); i++) await sleep(250);
  await sleep(800);
  const strays = game.journal.filter(j => j.name === HELPER);
  if (strays.length) { const left = await binDocs(JournalEntry, strays, by); if (left.length) say(`WARNING: a stray "${HELPER}" journal could not be binned.`); }   // the space switch makes a fresh one by name

  // 2. the sandbox helper journal (GM only), holding the start date before any sandbox scene is active
  if (!game.journal.getName(CAMP_HELPER)) await JournalEntry.create({ name: CAMP_HELPER, ownership: { default: 0 }, flags: { world: { dmHelperConfig: {} } } });
  // malusLooksLive: a token of a sandbox card's own actor ties to its card by itself (looks.js; the sweep's switch)
  await JournalEntry.create({ name: HELPER, ownership: { default: 0 }, flags: { world: { sandbox: true, dmHelperConfig: {}, sandboxAlso: alsoIds,
    sandboxTime: { t: t0, at: Date.now(), weather: null }, malusLooksLive: { at: Date.now() } } } });
  say(`Start date: ${dateText(t0)}.`);

  // 3. the copies: each PC's real sheet as it stands, with its owners
  const reals = realPCs(alsoIds);
  for (const r of reals) await makeCopy(r);
  say(`Copies: ${reals.map(r => `${firstWord(r.name)} (Tutorial)`).join(", ") || "NONE (no PC found)"}.`);
  const copies = reals.map(copyOf).filter(Boolean);

  // 4. the fixed maps (in the scene folder "Sandbox"): the hub, the made ones (start.json), the Journey map
  const sceneFolder = await folder("Scene");
  const made = {};
  const hubDef = S.maps.find(m => m.key === "hub");
  say("Hub: " + (await SM({ action: "open", place: hubDef.name, map: hubDef.map, time: hubDef.time, season: hubDef.season, go: false, card: false, mood: null })).split("\n")[0]);
  made.hub = game.scenes.find(s => isSandboxScene(s) && s.name === hubDef.name);
  if (!made.hub) return out.concat("STOPPED: the hub could not be made (Scene Maker).").join("\n");
  await made.hub.activate();
  await sleep(600);
  say("Date: " + await sandboxClock(t0));
  const bring = copies.map(c => c.name);   // the Scene Maker places each player's own copy; bring adds the rest (no doubles)
  const opened = await SM({ action: "open", place: hubDef.name, time: hubDef.time, season: hubDef.season, card: false, mood: null, bring });
  say("Party on the hub: " + (opened.split("\n")[1] ?? opened));
  const offHub = copies.filter(c => !made.hub.tokens.some(t => t.actorId === c.id));
  if (offHub.length) say(`WARNING: not on the hub: ${offHub.map(c => c.name).join(", ")}`);
  for (const m of S.maps.filter(m => m.how === "make")) made[m.key] = await makeFixed(m);
  const jd = S.maps.find(m => m.how === "journey");
  if (jd) {
    const r = await SM({ action: "journey", op: "show", map: jd.map, go: false });
    made.journey = game.scenes.find(s => isSandboxScene(s) && s.getFlag("world", "sceneMaker")?.journey);
    say(`Journey map: ${made.journey ? made.journey.name : "NOT MADE: " + r.slice(0, 200)}`);
    say(await travelStart(S));
  }
  for (const [key, s] of Object.entries(made)) if (s) await s.update({ folder: sceneFolder.id, [`flags.world.${FIXED}`]: key, navigation: true });

  // 5. the hub: its standing people, horses, the dark store room, a locked door, the notice board
  const hub = made.hub, H = S.hub ?? {};
  const startActors = [];
  // token placement (2026-11-26, brief briefs/token-placement.md): each token is made at its img or scene point, then
  // the Scene Maker's placement engine puts it by its role or at (behind the bar, the pen, the store room): never on a
  // wall, furniture or another token. The answer's words go in the build's lines.
  const stand = async (t, def) => {
    if (!t || !(def?.role || def?.at)) return;
    const r = await SM({ action: "move", place: hub.name, who: t.id, role: def.role ?? undefined, to: def.at ?? undefined, force: true });
    say(`Placed: ${String(r).split("\n").slice(1).join(" ") || r}`);
  };
  for (const p of H.people ?? []) {
    const x = await person(p);
    if (!x) { say(`WARNING: no Core entry "${p.base}" for ${p.name}`); continue; }
    startActors.push(x.id);
    // tied to its card, so the token wears what the party knows of them (token art for known characters, 2026-11-20)
    const t = await token(hub, x, p.img, { rotation: p.rotation ?? 0, ...(p.card ? { flags: { world: { malusLook: { v: 1, card: p.card } } } } : {}) });
    await stand(t, p);
    if (p.merchant && t) {
      const stock = (await Promise.all((p.stock ?? []).map(async ([n, q]) => { const i = await coreItem(n); if (i) i.system.quantity = { value: q }; return i; }))).filter(Boolean);
      if (stock.length) await x.createEmbeddedDocuments("Item", stock);
      try { await game.itempiles.API.turnTokensIntoItemPiles([t], { pileSettings: { type: "merchant", infiniteQuantity: false, displayFreeMerchantItems: false, closed: false } }); say(`${p.name}'s token is an Item Piles shop (${stock.length} wares).`); }
      catch (e) { say(`WARNING: ${p.name}'s shop failed: ${e.message}`); }
    }
  }
  for (const h of [...(H.horses ?? []), ...(H.hidden ?? []).map(x => ({ ...x, hidden: true }))]) {
    const src = await bestiary(h.base);
    if (!src) { say(`WARNING: no Core entry "${h.base}"`); continue; }
    let x = game.actors.find(y => y.getFlag("world", "sandbox") && y.name === h.name);
    if (!x) { delete src._id; src.folder = (await folder("Actor")).id; src.name = h.name; src.flags = { ...(src.flags ?? {}), world: { sandbox: true } };
      src.prototypeToken = { ...(src.prototypeToken ?? {}), actorLink: false, name: h.name }; x = await Actor.create(src); }
    await stand(await token(hub, x, spotOf(hub, h), { hidden: !!h.hidden, actorLink: false }), h);
  }
  say(`Hub people: ${(H.people ?? []).map(p => `${p.name} (${p.role})`).join(", ")}; ${(H.horses ?? []).length} horses; ${(H.hidden ?? []).length} hidden creature(s).`);
  const doorOf = d => (d?.wallId && hub.walls.get(d.wallId)?.door ? hub.walls.get(d.wallId) : null) ?? (d?.wall ? wallNear(hub, d.wall) : null);
  const locked = H.lockedDoor ? doorOf(H.lockedDoor) : null, back = H.otherDoor ? doorOf(H.otherDoor) : null;
  if (locked) { await locked.update({ ds: CONST.WALL_DOOR_STATES.LOCKED, "flags.world.dmHelperName": H.lockedDoor.name }); say(`Locked: "${H.lockedDoor.name}".`); }
  else say("WARNING: the locked door was not found on the hub");
  if (back && back.id !== locked?.id) {
    await back.update({ "flags.world.dmHelperName": H.otherDoor.name, ...(H.otherDoor.locked ? { ds: CONST.WALL_DOOR_STATES.LOCKED } : {}) });
    if (H.otherDoor.locked) say(`Locked: "${H.otherDoor.name}" (so the store room cannot be walked round).`);
  } else if (H.otherDoor) say(`WARNING: "${H.otherDoor.name}" was not found on the hub`);
  if (H.darkRoom) {
    // a darkness source (LightData negative: true, v12 and later); radius in the scene's units (yards)
    const p = fromImg(hub, H.darkRoom.img), r = Number(H.darkRoom.radius ?? 6);
    try {
      const [l] = await hub.createEmbeddedDocuments("AmbientLight", [L(hub, { x: p.x, y: p.y, config: { negative: true, dim: r, bright: r },
        flags: { world: { sandboxDark: H.darkRoom.name } } })]);
      say(l?.config?.negative ? `Dark: ${H.darkRoom.name} (a darkness source: carried light needed there).`
        : `WARNING: the light for ${H.darkRoom.name} was made but is not a darkness source (this Foundry has no config.negative)`);
    } catch (e) { say(`WARNING: the darkness in ${H.darkRoom.name} failed: ${e.message}`); }
  }
  if (H.noticeBoard) {
    const g = dims(hub).size / (hub.grid.distance || 2), nb = spotOf(hub, H.noticeBoard);
    const yd = [Math.round((nb.x - dims(hub).sceneX) / g * 10) / 10, Math.round((nb.y - dims(hub).sceneY) / g * 10) / 10];
    say("Notice board: " + (await SM({ action: "dress", place: hub.name, props: [{ kind: H.noticeBoard.prop, at: yd, rot: Number(H.noticeBoard.rot ?? 0) }] })).split("\n")[0]);
  }
  await hub.setFlag("world", "sceneMaker", { ...(hub.getFlag("world", "sceneMaker") ?? {}), mood: hubDef.mood ?? "tavern" });

  // 6. the stocked start (the sandbox date is the world's now, so "in N days" counts from it)
  const files = await bridge("/sandbox-reset", {});
  say("Files: " + (files.ok ? files.done.join("; ") : files.error));
  const HL = S.hireling ?? {};
  let rolled = null;
  for (let k = 0; k < 8; k++) {
    await DH({ action: "place", name: hub.name, size: HL.size ?? "village", reroll: k > 0 });
    rolled = helper().pages.find(p => lc(p.name) === lc(hub.name))?.getFlag("world", "dmHelper");
    if ((rolled?.hirelings?.length ?? 0) >= 2) break;
  }
  const hl = rolled?.hirelings ?? [];
  if (hl.length >= 2 && copies.length) {
    for (const k of [1, 2]) await DH({ action: "hire", place: hub.name, who: String(k) });
    const after = helper().pages.find(p => lc(p.name) === lc(hub.name))?.getFlag("world", "dmHelper")?.hirelings ?? [];
    const [emp, free] = after.map(h => game.actors.get(h.actorId));
    // one left out for want of a free square (token stacking, #106) is neither employed nor offered: token() said so
    let empTok = null, freeTok = null;
    if (emp) { startActors.push(emp.id); empTok = await token(hub, emp, H.employed?.img ?? [3100, 1350]); await stand(empTok, H.employed); }
    if (free) { startActors.push(free.id); freeTok = await token(hub, free, H.forHire?.img ?? [1997, 1805]); await stand(freeTok, H.forHire); }
    if (empTok) {
      const w = await DH({ action: "wages", op: "employ", who: after[0].name, place: hub.name, employer: copies[0].name, job: HL.job ?? "porter", per: HL.per ?? "week" });
      say(`Hireling: ${w.split("\n")[0]}`);
    } else say(`WARNING: ${after[0].name} has no token on the hub: not put on wages`);
    if (freeTok) say(`For hire on the hub: ${after[1].name} (${after[1].profile}).`);
  } else say("WARNING: the hireling roll gave fewer than two people (or there is no copy): no hireling on wages");
  // nemesis traits (#98): the new journal has none, and this tells the bridge so (its copy outlives the old journal)
  try { await DH({ action: "nemesis", op: "list" }); } catch (e) { /* the bridge hears at the next nemesis call */ }
  for (const c of S.clocks ?? []) {
    const r = await DH({ action: "offstage", op: "add", name: c.name, goal: c.goal, source: c.source, pace: c.pace ?? (c.dated ? "dates" : "dice"), steps: c.steps });
    say(`Offstage clock: ${r.split("\n")[0]}`);
  }
  for (const x of S.accounts ?? []) {
    const r = await DH({ action: "accounts", op: "add", ...x, pc: x.pc ?? copies[0]?.name });
    say(`Account: ${r.split("\n")[0]}`);
  }
  for (const w of S.watches ?? []) {
    const r = await DH({ action: "watch", op: "add", scene: hub.id, ...w });
    say(`Watch: ${r.split("\n")[0]}`);
  }
  say(await threatClock(S, true));
  for (let i = 0; i < 20 && !game.journal.find(x => x.getFlag("world", "handout")?.id === "sandbox-notice"); i++) await sleep(1000);
  const pinned = await noticePin(S, hub);
  if (pinned) say(pinned);

  // the hub's people in the look the party knows them by (the cards are the stocked start's now), before the start is kept
  say(await dressLooks(Object.values(made)));

  // 7. the test card, and the start remembered for reset
  const { j: card } = await testCard(false);
  say(`Test card: "${card.name}" (Journal > Sandbox), ${card.pages.size} pages.`);
  await snapActors(startActors);
  for (const s of Object.values(made)) if (s) await snapScene(s);
  await snapHelper();
  await helper().setFlag("world", "sandboxStartTime", t0);
  say(`Start saved for reset: ${Object.values(made).filter(Boolean).length} maps, ${startActors.length} people, the helper's memory, the date ${dateText(t0)}.`);
  // each fixed map's start for the Scene Maker's rebuild too ("rebuild the map" in play puts back just that map)
  const kept = [];
  for (const s of Object.values(made)) if (s) { const r = await SM({ action: "rebuild", keep: true, scene: s.name, why: "Sandbox setup build" }); if (/^Start kept/.test(r)) kept.push(s.name); else say(`WARNING: rebuild start not kept for ${s.name}: ${r.split("\n")[0]}`); }
  say(`Rebuild starts kept: ${kept.length} of ${Object.values(made).filter(Boolean).length} maps.`);
  // the campaign's scene back as the active one (its date comes back with it); players enter the sandbox from the scene list
  if (wasActive && game.scenes.get(wasActive.id)) {
    await wasActive.activate();
    for (let i = 0; i < 40 && game.journal.getName(CAMP_HELPER)?.getFlag("world", "dmHelperParked"); i++) await sleep(250);
    say(`Active scene back to "${wasActive.name}" (campaign); the world date is the campaign's again${game.journal.getName(CAMP_HELPER)?.getFlag("world", "dmHelperParked") ? " - NOT YET: the campaign date is still parked, check Malus" : ""}.`);
  } else say(`The hub "${made.hub.name}" stays the active scene (no campaign scene was active before the build).`);
  try { ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Sandbox setup" }, content: "<ul>" + out.map(l => `<li>${esc(l)}</li>`).join("") + "</ul>" }); } catch (e) { /* no chat */ }
  return out.join("\n");
}

case "reset": {
  if (!helper()) return "There is no sandbox yet: a build (the Sandbox setup macro, build) makes it.";
  if (running()) return "Refused: a tutorial is running. Sandbox setup tutorial reset puts it back at its start; tutorial end ends it and resets the sandbox.";
  const only = a.only ? String(a.only) : null;
  if (only) {
    const copies = game.actors.filter(isCopy).filter(c => lc(c.name).startsWith(lc(firstWord(only))) || lc(realOf(c)?.name ?? "").startsWith(lc(only)));
    if (!copies.length) return `No sandbox copy for "${only}". Copies: ${game.actors.filter(isCopy).map(c => c.name).join(", ")}.`;
    for (const c of copies) say(await matchReal(c));
    return out.join("\n");
  }
  return stockedReset();
}

case "tutorial": {
  const op = lc(a.op ?? "status");
  if (!helper()) return "There is no sandbox yet: a build (the Sandbox setup macro, build) makes it.";
  if (op === "masters") return ensureMasters(await json(`${TDATA}/characters.json`)).then(r => [r, ...out].join("\n"));
  // the three prepared maps to the bin, so the next start makes them again from start.json (a map made wrong once)
  if (op === "remake-maps") {
    if (running()) return "Refused: a tutorial is running. tutorial end first.";
    const maps = game.scenes.filter(sc => isSandboxScene(sc) && String(sc.getFlag("world", FIXED) ?? "").startsWith("tutorial-"));
    if (maps.some(sc => sc.active)) { const hub = game.scenes.find(sc => sc.getFlag("world", FIXED) === "hub"); if (hub) await hub.activate(); }
    const left = await binDocs(Scene, maps, "Sandbox setup tutorial remake-maps");
    return left.length ? `WARNING: not binned: ${left.join(", ")}` : `${maps.length} tutorial map(s) binned; tutorial start makes them again.`;
  }
  if (op === "start" || op === "reset") {
    if (op === "reset" && !running()) return "No tutorial is running: tutorial start begins one.";
    if (op === "start" && running()) return "Refused: a tutorial is already running. tutorial reset puts it back at its start; tutorial end ends it.";
    if (game.combats.some(c => c.started && isSandboxScene(c.scene))) return `Refused: a fight is on in the sandbox. End it first, then tutorial ${op}.`;
    return tutorialStart(op);
  }
  if (!running()) return op === "status" ? "No tutorial is running." : "No tutorial is running: tutorial start begins one.";
  const TS = await json(`${TDATA}/start.json`);
  if (op === "claim") {
    const u = userOf(a.user), x = playNamed(a.actor ?? a.character);
    if (!u || u.name === "Claude") return `claim: no login "${a.user ?? ""}".`;
    if (!x) return `claim: no tutorial character "${a.actor ?? ""}". Characters: ${plays().map(y => y.name).join(", ")}.`;
    const by = game.users.get(x.getFlag("world", "tutorialClaim"));
    if (by && by.id !== u.id) return `Refused: ${x.name} is ${by.name}'s.`;
    if (by?.id === u.id) return `${u.name} already plays ${x.name}.`;
    return [await claimFor(u, x, TS), ...out].join("\n");
  }
  if (op === "release") {
    const u = userOf(a.user), x = u ? plays().find(y => y.getFlag("world", "tutorialClaim") === u.id) : null;
    if (!x) return `release: ${a.user ?? "that login"} holds no character.`;
    return letGo(u, x);
  }
  if (op === "lesson" || op === "beat" || op === "seen") {
    let who = a.who ? String(a.who) : null;
    const x = who ? playNamed(who) : null;                   // a character's name means the login that plays it
    if (x) who = game.users.get(x.getFlag("world", "tutorialClaim"))?.name ?? who;
    const b = await bridge("/tutorial", { op, id: a.id, who });
    return b.ok === false ? `FAILED: tutorial ${op}: ${b.text ?? b.error}` : `tutorial ${op}: ${b.text}`;
  }
  if (op === "status" || op === "end") {
    const b = await bridge("/tutorial", { op });
    const claims = plays().map(y => `${y.name}: ${game.users.get(y.getFlag("world", "tutorialClaim"))?.name ?? "nobody"}`).join("; ");
    // a practice night's run (practice players #100 Build 4) leaves no page: its report is the night's, lesson ids only
    const page = b.html && !(op === "end" && a.practice) ? await reportPage(b.html, op === "status") : "";
    if (op === "status") return [`Tutorial running. Characters: ${claims}.`, b.ok === false ? `WARNING the bridge: ${b.text ?? b.error}` : b.text, page].filter(Boolean).join("\n");
    // the end: the report, then the sandbox back at its stocked start
    const report = b.ok === false ? `WARNING the bridge gave no report: ${b.text ?? b.error}` : [b.text, page].filter(Boolean).join("\n");
    const run = helper().getFlag("world", TRUN);
    say(await binPlays("Sandbox setup tutorial end"));
    say(await binPlacesSince(run, "Sandbox setup tutorial end"));
    await helper().unsetFlag("world", TRUN);
    const r = await stockedReset();
    return [report, "", "Tutorial ended; the sandbox is back at its stocked start.", r].join("\n");
  }
  return "Sandbox setup tutorial ops: start | reset {claims?} | end {practice?} | status | claim {user, actor} | release {user} | lesson {id, who?} | beat {id} | masters";
}

case "add": {
  if (game.users.some(u => u.active && !u.isGM) && !a.force) return "Refused: a player is logged in. A fixed map is added only with nobody playing.";
  if (!helper()) return "There is no sandbox yet: a build (the Sandbox setup macro, build) makes it, with every fixed map.";
  const S = await json("start.json");
  const key = lc(a.key ?? a.map);
  const m = (S.maps ?? []).find(x => lc(x.key) === key || lc(x.name) === key);
  const makes = (S.maps ?? []).filter(x => x.how === "make").map(x => x.key);
  if (!m || m.how !== "make") return `add: no made map "${a.key ?? ""}" in start.json. Made maps: ${makes.join(", ")}.`;
  const had = game.scenes.find(s => isSandboxScene(s) && s.getFlag("world", FIXED) === m.key);
  if (had) return `add: the sandbox already has "${had.name}" (${m.key}). A reset or the Scene Maker's rebuild puts it back as it started.`;
  if (game.scenes.find(s => isSandboxScene(s) && s.name === m.name)) return `add: a sandbox place called "${m.name}" exists but is not a fixed map; nothing changed. Rename or bin it first.`;
  const scene = await makeFixed(m);
  if (!scene) return ["add: STOPPED, the map was not made:", ...out].join("\n");
  await scene.update({ folder: (await folder("Scene")).id, [`flags.world.${FIXED}`]: m.key, navigation: true });
  say(await dressLooks([scene]));
  await snapScene(scene);
  const r = await SM({ action: "rebuild", keep: true, scene: scene.name, why: "Sandbox setup add" });
  say(/^Start kept/.test(r) ? `Rebuild start kept for ${scene.name}.` : `WARNING: rebuild start not kept for ${scene.name}: ${r.split("\n")[0]}`);
  const { j: card } = await testCard(false);
  say(`Test card: "${card.name}" redrawn from test-card.json (${card.pages.size} pages).`);
  say(`Added the fixed map "${scene.name}" (${m.key}) in the scene folder "${FOLDER}"; its start is saved for reset. Nothing else changed.`);
  return out.join("\n");
}

case "mark": {
  const T = await json("test-card.json");
  const ids = T.groups.flatMap(g => g.lines.map(l => l.id));
  const id = lc(a.test);
  const line = T.groups.flatMap(g => g.lines).find(l => l.id === id) ?? T.groups.flatMap(g => g.lines).find(l => lc(l.try).includes(id));
  if (!line) return `No test "${a.test}". Tests: ${ids.join(", ")}.`;
  const card = game.journal.find(x => x.getFlag("world", "sandboxCard"));
  if (!card) return "No test card yet: a build makes it.";
  const marks = foundry.utils.deepClone(card.getFlag("world", "sandboxMarks") ?? {});
  const as = lc(a.as ?? "tried");
  if (as === "clear") delete marks[line.id];
  else {
    let date = new Date().toISOString().slice(0, 10);
    marks[line.id] = { as: as === "bug" ? "bug" : "tried", date, note: a.note ? String(a.note).slice(0, 120) : "" };
  }
  await card.setFlag("world", "sandboxMarks", marks);
  await testCard(false);
  const left = ids.filter(x => !marks[x]).length;
  return `Marked "${line.try}" ${as === "clear" ? "as not tried" : marks[line.id].as} on the test card. ${left} of ${ids.length} lines not tried yet.`;
}

case "status": {
  const j = helper();
  if (!j) return "There is no sandbox yet: run build.";
  const fixed = game.scenes.filter(s => isSandboxScene(s) && s.getFlag("world", FIXED));
  const places = game.scenes.filter(s => isSandboxScene(s) && !s.getFlag("world", FIXED) && !binned(s));   // a scene another build's test binned is not a place
  const card = game.journal.find(x => x.getFlag("world", "sandboxCard"));
  const marks = card?.getFlag("world", "sandboxMarks") ?? {};
  const st = j.getFlag("world", "sandboxTime");
  const parked = game.journal.getName(CAMP_HELPER)?.getFlag("world", "dmHelperParked");
  return [
    `Fixed maps: ${fixed.map(s => `${s.name}${s.active ? " (ACTIVE)" : ""}`).join(", ") || "none"}.`,
    `Places made on request: ${places.map(s => s.name).join(", ") || "none"}.`,
    `Copies: ${game.actors.filter(isCopy).map(c => c.name).join(", ") || "none"}.`,
    `Date: ${isSandboxScene(game.scenes.active) ? `the world clock is the sandbox's: ${dateText(game.time.worldTime)}` : `saved ${st ? dateText(st.t) : "none"}; the world clock is the campaign's`}${parked ? " (the campaign's date is parked)" : ""}.`,
    `Test card: ${Object.values(marks).filter(m => m.as === "tried").length} tried, ${Object.values(marks).filter(m => m.as === "bug").length} with a bug.`,
  ].join("\n");
}

default:
  return "Sandbox setup actions: build {also?} | add {key} | reset {only?} | mark {test, as: tried|bug|clear, note?} | status | tutorial {op: start|reset|end|status|claim|release|lesson|beat|masters|remake-maps}";
}
