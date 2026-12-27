// Malus Narrator: the Book of Grudges, the Foundry half (brief project-files/briefs/book-of-grudges.md; Dwarf Player's
// Guide, "Grudges"; Core p. 190). Any dwarf PC may keep one, in place of personal Ambitions:
//   - THE BOOK: a "Book of Grudges" trapping on the sheet with an Open button, or /grudges in the chat. The player writes
//     it, their own window saves it on their own character, where the Dwarf module's Dwarf Character Sheet keeps its
//     Grudges (grudges-engine.js), so the two are one. "/grudges he spilled my ale" starts a pencil note with those words;
//   - WHO READS IT: its player, and the DM. Another player's window, and a Gamemaster window that plays another PC, do not
//     open it; the player's Show button puts one page before one person. (Foundry gives every window every character, as
//     it does the sheets: this keeps a book closed, it does not lock it.);
//   - THE NIGHT'S END: "> Do: grudge tonight" opens "Tonight's Grudges" in each keeper's window; the player picks what goes
//     in ink. An extra one costs 1 Fortune, which ready.js takes off at the next session's start;
//   - THE DM hears of each new, settled or passed on Grudge once (from the sheet or from the book), gets the open ones in
//     the DM Helper's status, and a line when a culprit's token stands on the players' map with the dwarf's;
//   - MEETING A CULPRIT: "> Do: grudge <PC>, <culprit>[, Hard]" opens the Cool Test in the player's window through the test
//     engine (tests.js, #90); the DM gets what the result means by the book;
//   - THE XP for a settled Grudge is the DM's proposal on Dustin's card (#97): xpGiven marks the entry when it lands;
//   - A DEAD DWARF: "> Do: grudge legacy <PC>, for <new PC>" works out what the new character starts with (the DM then
//     writes the xp line), and asks the new one's player whether the two were kin.
// What runs where: the book in its player's window; the DM's lines, the watch on the map and the Do line in the table's
// window (table.js). Rule Zero: code never writes, rewords, settles or removes a Grudge, and never picks what a PC does.
// Campaign-neutral: no name of a character, a place or a plot in this file.
// Pure parts: grudges-engine.js, grudges-view.js; this file on a mock: tools/test/grudges.test.mjs.
// PC step: dm-kit/build-test/grudges/.
import * as E from "./grudges-engine.js";
import * as V from "./grudges-view.js";
import { isPC, pcOf, sandboxPCOf, inGame } from "./party.js";
import { isSandboxActor, sceneSpace, modeOfSpace } from "./space.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)

export const BUILD = "book of grudges 2026-12-27 d";
const MOD = "malus-narrator", CHANNEL = `module.${MOD}`, BRIDGE = "http://127.0.0.1:30777";
export const ASKER = "grudge";
const TRAPPING = "Book of Grudges", ICON = "icons/sundries/books/book-red-exclamation.webp";
const CHAT = /^\/grudges?\b\s*/i;
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests ?? null;
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");
const claude = () => G().user?.name === "Claude";       // the hidden login: it reads for the DM, it keeps no book
// read and set by the PC step (globalThis.MalusGrudges; the table's through MalusTests.ask("grudges", ...)): quiet keeps the
// DM's lines here; settleMs is the wait a test may shorten
const S = { build: BUILD, lines: [], quiet: false, settleMs: 5000 };

// ---------------------------------------------------------------- the player's own window
// the character this login plays on the players' map (its sandbox copy on a sandbox scene)
function mine() {
  const u = G().user;
  if (claude()) return null;
  return (sceneSpace(G().scenes?.active) === "sandbox" ? sandboxPCOf(u) : null) ?? pcOf(u);
}
// may this window open that book? Its player's, and the window that plays the PC now
const mayRead = (actor) => !claude() && !!actor && (actor.id === mine()?.id || (!G().user.isGM && !!actor.isOwner));
const today = () => { try { const c = globalThis.CALENDARIA?.api; return String(c.formatDate(c.getCurrentDateTime()) ?? ""); } catch { return ""; } };
function context(actor) {
  let s = null;
  try { s = G().settings.get(MOD, "fortuneSession"); } catch { /* no session has started here yet */ }
  const max = globalThis.MalusReady?.fortune?.of?.(actor) ?? actor.system?.status?.fortune?.max;
  return { session: s?.id && !!s.sandbox === (spaceOf(actor) === "sandbox") ? s.id : null, now: Date.now(), fortune: Number(max) || 0, date: today() };
}

// what the window shows: {view, actorId, and by view i, noteId, draft (a note's words as typed so far), picked, entry, name,
// deadId, then: the page a note goes back to; error}; null: closed
let at = null, box = null;
const waits = [];                                       // pages that came while the player had one open, oldest first
const actorNow = () => G().actors.get(at?.actorId) ?? null;
function model() {
  const actor = actorNow(), raw = E.bookOf(actor);
  const m = { ...at, name: at.name ?? actor?.name, book: E.readBook(raw) };
  if (at.view === "tonight") m.quote = E.quote(raw, at.picked ?? [], context(actor));
  if (at.view === "jot") m.note = { ...m.book.notes.find((n) => n.id === at.noteId), ...at.draft };
  if (at.view === "show") m.people = people(actor);
  if (at.view === "first") { const a = actor?.system?.details?.["personal-ambitions"]; m.ambitions = !!(a?.["short-term"] || a?.["long-term"]); }
  if (at.view === "kin") { const d = G().actors.get(at.deadId); m.dead = d?.name; m.count = E.readBook(E.bookOf(d)).open.length; }
  return m;
}
// the others at the table, by the name of who they play
const people = (actor) => [...G().users].filter((u) => u.active && u.name !== "Claude" && u.id !== G().user.id)
  .map((u) => ({ id: u.id, name: E.first(pcOf(u)?.name ?? u.name), pc: pcOf(u)?.id })).filter((p) => p.pc && p.pc !== actor?.id);

function draw() {
  if (typeof document === "undefined" || !document?.body) return;
  if (!at) { if (box) box.hidden = true; return; }
  if (!box) {
    box = document.createElement("section");
    box.id = "malus-grudges";
    document.body.appendChild(box);
    box.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-act]");
      if (b && !b.disabled) press(b.dataset.act, b.dataset).catch((e) => console.warn("Malus grudges | a press failed", e));
    });
    box.addEventListener("change", (ev) => {
      const id = ev.target.dataset?.pick;
      if (id && at) pick(ev.target.checked ? [...(at.picked ?? []), id] : (at.picked ?? []).filter((x) => x !== id));
    });
    box.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Escape") go(null); });   // Foundry's own keys stay out of the writing
  }
  const m = model();
  box.className = V.SMALL.has(m.view) ? "mg-small" : "";
  box.innerHTML = V.page(m);
  box.hidden = false;
  box.querySelector("textarea, input[type=text]")?.focus?.();
}
function go(next) {
  at = next;
  draw();
  if ((!at || at.view === "book") && waits.length) take(waits.shift());
}
// the pencil notes ticked on "Tonight's Grudges"
export function pick(ids) { if (at) go({ ...at, picked: ids, error: undefined }); }
const words = (name) => box?.querySelector?.(`[name="${name}"]`)?.value ?? "";
const typed = () => ({ offence: words("offence"), culprit: words("culprit"), payment: words("payment"), blood: !!box?.querySelector?.('[name="blood"]')?.checked, paid: words("paid"), heir: words("heir") });

// only what changed is written: a jotted note never writes the Dwarf module's list
async function save(actor, next) {
  const now = E.bookOf(actor), up = E.writeOf(next);
  if (JSON.stringify(now.grudges ?? []) === JSON.stringify(next.grudges)) delete up[`flags.${E.MODULE}.${E.LIST}`];
  await actor.update(up);
}
// One press of a button in the book. f: what stands in its fields. Every page reads the book afresh, so a change made on
// the Dwarf sheet meanwhile is kept.
export async function press(act, d = {}, f = typed()) {
  if (!at) return;
  if (act === "close") return go(null);
  const actor = actorNow(), book = { view: "book", actorId: at.actorId };
  if (!actor) return go(null);
  const home = at.then ? { ...book, view: at.then, picked: at.picked } : book;   // a note begun on "Tonight's Grudges" goes back there
  if (act === "back") return go(home);
  const raw = E.bookOf(actor), i = Number(d.i), fail = (error) => go({ ...at, error, draft: { offence: f.offence, culprit: f.culprit, payment: f.payment, blood: f.blood } });
  if (act === "jot" || act === "edit") return go({ ...book, view: "jot", noteId: d.id, ...(at.view === "tonight" ? { then: "tonight", picked: at.picked } : {}) });
  if (["settle", "pass", "show"].includes(act)) return go({ ...book, view: act, i });
  if (act === "tonight") return go({ ...book, view: "tonight", picked: [] });
  if (act === "rub") { await save(actor, E.rubOut(raw, d.id)); return go(book); }
  if (act === "keep") { await keep(actor); return go(at.draft ? { ...book, view: "jot", draft: at.draft } : book); }
  if (act === "write") {
    const r = E.jot(raw, f, { date: today(), id: d.id });
    if (r.error) return fail(r.error);
    await save(actor, r);
    return go(home);
  }
  if (act === "ink") {
    const r = E.ink(raw, at.picked ?? [], context(actor));
    if (r.error) return fail(r.error);
    await save(actor, r.raw);
    return go(book);
  }
  if (act === "strike" || act === "pass-on") {
    const r = act === "strike" ? E.settle(raw, i, { paid: f.paid }, { date: today() }) : E.passOn(raw, i, f.heir);
    if (r.error) return fail(r.error);
    await save(actor, r.raw);
    return go(book);
  }
  if (act === "send") {
    const entry = E.readBook(raw).entries.find((e) => e.i === at.i);
    if (!entry) return go(book);
    emit({ op: "shown", to: d.to, name: actor.name, entry });
    globalThis.ui?.notifications?.info?.("They have that page before them now.");
    return go(book);
  }
  if (act === "inherit") {
    const dead = G().actors.get(at.deadId);
    await keep(actor);
    if (dead) await save(actor, E.inherit(E.bookOf(actor), E.bookOf(dead)));
    return go(book);
  }
}

// The trapping, put on the sheet once: a book lost in the story is not made again (the Grudges are the dwarf's, not the
// paper's), and /grudges still opens it.
async function keep(actor) {
  const { extra } = E.bookOf(actor);
  if (extra?.made) return;
  const has = [...(actor.items ?? [])].some((x) => x.name?.trim().toLowerCase() === TRAPPING.toLowerCase());
  if (!has) {
    await actor.createEmbeddedDocuments("Item", [{ name: TRAPPING, type: "trapping", img: ICON,
      system: { trappingType: { value: "booksAndDocuments" }, quantity: { value: 1 }, encumbrance: { value: 0 },
        description: { value: "<p>Who wronged you, and what would settle it. Press Open, or type /grudges in the chat.</p>" } } }]);
  }
  await actor.update({ [`flags.world.${E.EXTRA}.made`]: true });
}

// Opens the book of the character this login plays (or that one, from its sheet). say: words to start a pencil note with.
export async function open(actor = mine(), say = "") {
  const warn = (t) => globalThis.ui?.notifications?.info?.(t), draft = say ? { offence: say } : undefined;
  if (claude()) return "not here";
  if (!actor) return warn("You play no character here."), "no character";
  if (!mayRead(actor)) return warn(`That book is ${E.first(actor.name)}'s: only their player and the DM read it.`), "not yours";
  if (!E.keepsBook(actor)) {
    if (!E.isDwarf(actor)) return warn("Only a dwarf keeps a Book of Grudges."), "no dwarf";
    go({ view: "first", actorId: actor.id, draft });
    return "first";
  }
  await keep(actor);
  go(draft ? { view: "jot", actorId: actor.id, draft } : { view: "book", actorId: actor.id });
  return at.view;
}

// The Open button on the trapping's row, on the system's sheet and those built on it (the hook fires for each class), and
// the Dwarf sheet's Restitution button
function onSheet(app, html) {
  const actor = app?.actor ?? app?.document, root = html?.querySelectorAll ? html : html?.[0];
  if (!root?.querySelectorAll || !mayRead(actor)) return;
  for (const el of root.querySelectorAll(".list-row[data-uuid]")) {
    const item = [...(actor.items ?? [])].find((x) => x.uuid === el.dataset.uuid);
    if (item?.name?.trim().toLowerCase() !== TRAPPING.toLowerCase() || el.querySelector(".malus-grudges-open")) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "malus-grudges-open";
    b.textContent = "Open";
    b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); open(actor); });
    (el.querySelector(".list-name") ?? el).appendChild(b);
  }
  // The Dwarf sheet's Restitution button gives the XP at once and posts the Grudge in the chat for all to read. In its
  // player's window it opens Settled in the book instead: what was paid, and the XP on Dustin's card.
  for (const b of root.querySelectorAll('[data-action="resolveGrudge"]')) {
    const i = b.closest("[data-index]")?.dataset.index;
    if (i === undefined) continue;
    delete b.dataset.action;                             // the module's own press is off
    b.addEventListener("click", async (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if ((await open(actor)) === "book") await press("settle", { i });
    });
  }
}

// ---------------------------------------------------------------- between windows
function emit(m) { try { G().socket.emit(CHANNEL, { grudges: m }); } catch (e) { console.warn("Malus grudges | socket", e); } }
function onSocket(msg) {
  const m = msg?.grudges;
  if (m && m.to === G().user?.id && !claude()) take(m);
}
// a page from another window: at once, or when the player is done with the one they have open (they may be writing)
function take(m) {
  if (at?.view === "tonight" && m.op === "tonight") return;
  if (at && at.view !== "book") return void waits.push(m);
  if (m.op === "shown") return go({ view: "shown", name: m.name, entry: m.entry });
  const actor = G().actors.get(m.actorId);
  if (!mayRead(actor)) return;
  if (m.op === "tonight") return go({ view: "tonight", actorId: actor.id, picked: [] });
  if (m.op === "kin") return go({ view: "kin", actorId: actor.id, deadId: m.deadId });
}
// to the window that plays this character now; false: their player is not in
function toPlayer(actor, m) {
  const u = tests()?.windowOf?.(actor) ?? null;
  if (!u) return false;
  const full = { ...m, to: u.id, actorId: actor.id };
  if (u.id === G().user.id) take(full); else emit(full);
  return true;
}

// ---------------------------------------------------------------- the table's window: what the DM hears
async function tell(text, space) {
  const mode = modeOfSpace(space), line = `[Book of Grudges, from the DM Helper: ${text} Yours alone: no other player reads that book. Nobody typed this.]`;
  S.lines = [...S.lines, { at: Date.now(), mode, text: line }].slice(-30);
  if (S.quiet) return;
  try {
    await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line, mode, now: false, private: true }) });
  } catch (e) { console.warn("Malus grudges | couldn't reach the DM", e); }
}
const keepers = (space) => [...(G().actors ?? [])].filter((a) => a.type === "character" && isPC(a) && spaceOf(a) === space && E.keepsBook(a));

// Every Gamemaster window remembers each book as it last read it, so whichever is the table can say what changed. The
// Dwarf sheet writes at every field left, so the DM hears once the writing has rested.
const seen = new Map(), resting = new Map();
const see = (a) => seen.set(a.id, structuredClone(E.bookOf(a)));
function onUpdateActor(a, ch) {
  if (!G().user?.isGM || !(ch?.flags?.[E.MODULE]?.[E.LIST] || ch?.flags?.world?.[E.EXTRA])) return;
  clearTimeout(resting.get(a.id));
  resting.set(a.id, setTimeout(() => {
    resting.delete(a.id);
    const was = seen.get(a.id) ?? { grudges: [], extra: {} };
    see(a);
    if (!tableGM() || !isPC(a)) return;
    const said = E.changes(a.name, was, E.bookOf(a));
    if (said.length) tell(said.join(" "), spaceOf(a));
    look();                                              // the one it is against may stand there already
  }, S.settleMs));
}

// A culprit's token in sight on the players' map, with the dwarf's: once a map (until this window loads again)
const met = new Set();
function look(scene = G().scenes?.active) {
  if (!tableGM() || !scene || scene.id !== G().scenes?.active?.id) return;
  const tokens = [...(scene.tokens ?? [])].filter((t) => !t.hidden && t.actor);
  for (const t of tokens.filter((x) => isPC(x.actor) && inGame(x.actor) && E.keepsBook(x.actor))) {
    const { open: grudges } = E.readBook(E.bookOf(t.actor));
    for (const o of tokens.filter((x) => !isPC(x.actor))) {
      const plain = E.known(grudges, o.name), e = plain ?? E.known(grudges, o.actor.name), key = `${t.actor.id}|${e?.culprit}|${scene.id}`;
      if (!e || met.has(key)) continue;
      met.add(key);
      const who = E.first(t.actor.name);
      tell(`${who} bears ${E.whyText(e)}, and "${o.name}" on this map answers to that name${plain ? "" : ` (${o.actor.name} by its sheet: ${who} may not know)`}. ` +
        `When ${who} meets them and knows them, write "> Do: grudge ${who}, ${e.culprit}" for the Cool Test.`, spaceOf(t.actor));
    }
  }
}

// ---------------------------------------------------------------- "> Do: grudge ..." (do.js, the table's window)
// a: {op: "meet", culprit, difficulty} with actor; {op: "tonight"}; {op: "legacy"} with actor (the dead) and heir
export async function line(a = {}, { actor = null, heir = null, space = "campaign" } = {}) {
  if (a.op === "tonight") {
    const asked = [], away = [];
    for (const x of keepers(space).filter(inGame)) (toPlayer(x, { op: "tonight" }) ? asked : away).push(E.first(x.name));
    if (!asked.length) return "failed: nobody in the game keeps a Book of Grudges";
    return `ok: ${asked.join(" and ")} ${asked.length > 1 ? "have" : "has"} "Tonight's Grudges" open; you hear of each one that goes in ink`;
  }
  if (!isPC(actor) && a.op === "meet") return `refused: ${actor?.name} is no player's character: play an NPC's grudge yourself`;
  const book = E.bookOf(actor), { open: grudges } = E.readBook(book);
  if (a.op === "meet") {
    const f = E.culprit(grudges, a.culprit);
    if (f.error) return `failed: ${E.first(actor.name)} has ${f.error}`;
    const e = f.hit, r = await tests()?.giveTest?.(actor, { skill: "Cool", difficulty: a.difficulty ?? "challenging", why: E.whyText(e), title: "a name in the Book of Grudges", asker: ASKER,
      data: { culprit: e.culprit, blood: e.blood } });
    if (r?.state === "owed") return `ok: the Cool Test is open for ${E.first(actor.name)} (${E.traitOf(e.blood)}, Core p. 190); its result comes to you by itself. ${E.HUSH}`;
    if (r?.state === "away") return `failed: ${E.first(actor.name)}'s player is away`;
    return `failed: ${r?.why ?? "the test engine is not loaded in the table's window (press F5 there)"}`;
  }
  if (a.op === "legacy") {
    const x = actor.system?.details?.experience ?? {}, l = E.legacy({ log: x.log, total: x.total, book });
    const dead = E.first(actor.name), rows = E.legacyRows(heir.name, dead, l.xp);
    const kin = grudges.length && E.isDwarf(heir) ? (toPlayer(heir, { op: "kin", deadId: actor.id }) ? `; ${E.first(heir.name)}'s player is asked whether ${dead} was kin (then the open Grudges pass on)` : `; ${E.first(heir.name)}'s player is away, so nobody was asked about kin: write this line again when they are in`) : "";
    return `ok: ${dead} earned ${l.earned} XP in play${l.unlogged ? ` (nothing in the sheet's XP log: its ${l.unlogged} XP came with the character)` : ""}; half of it, less ${l.less} for ${l.open} open Grudge${l.open === 1 ? "" : "s"} and ` +
      `${l.blood} open Blood Grudge${l.blood === 1 ? "" : "s"}, rounded down to 5, is ${l.xp} for ${heir.name}. ${rows.length ? `Nothing is given yet, write: ${rows.join(" and ")}` : "So nothing passes on"}${kin}`;
  }
  return "failed: no such grudge line";
}
const onRolled = ({ entry, actor, result }) => ({ left: true,
  text: E.outcome({ name: actor?.name ?? entry?.name, culprit: entry?.data?.culprit, blood: !!entry?.data?.blood, ok: !!result?.ok }) });

// an XP award went on a sheet (do.js): the settled Grudge it was for is paid
export async function xpGiven(actor, reason) {
  const next = E.keepsBook(actor) ? E.markXp(E.bookOf(actor), reason) : null;
  if (next) await save(actor, next);
  return !!next;
}

// the PC step's look into this window; forget: the lines so far, and which culprits were met on which map
function test({ quiet, forget } = {}) {
  if (quiet !== undefined) S.quiet = !!quiet;
  if (forget) { S.lines = []; met.clear(); }
  return { build: BUILD, user: G().user?.name, table: tableGM(), quiet: S.quiet, lines: S.lines };
}

export function initGrudges() {
  if (typeof document !== "undefined" && document?.head) {
    const css = document.createElement("style");
    css.textContent = V.CSS;
    document.head.appendChild(css);
  }
  const H = globalThis.Hooks;
  for (const a of G().actors ?? []) if (E.keepsBook(a)) see(a);
  tests()?.onResult?.(ASKER, onRolled);
  G().socket?.on?.(CHANNEL, onSocket);
  H.on("updateActor", onUpdateActor);
  H.on("createActor", see);                              // made again under its old id too (the sandbox's reset)
  H.on("renderStandardWFRP4eActorSheet", (app, html) => { try { onSheet(app, html); } catch (e) { console.warn("Malus grudges | the sheet", e); } });
  H.on("createToken", (td) => look(td?.parent));
  H.on("updateToken", (td, ch) => { if (ch && ("hidden" in ch || "name" in ch || "actorId" in ch)) look(td?.parent); });
  H.on("updateScene", (scene, ch) => { if (ch?.active) look(scene); });
  H.on("userConnected", (u, there) => { if (there) look(); });   // the dwarf's player, with the culprit in sight already
  onStart(() => look());
  H.on("chatMessage", (log, message) => {
    const m = String(message ?? "").trim();
    if (!CHAT.test(m)) return;
    open(undefined, m.replace(CHAT, "")).catch((e) => console.warn("Malus grudges | open", e));
    return false;
  });
  globalThis.MalusGrudges = Object.assign(S, { open, press, pick, line, xpGiven, test, view: () => (at ? model() : null),
    unpaidLine: (actor) => E.unpaidLine(E.bookOf(actor)), statusLine: (space) => E.statusLine(keepers(space).filter(inGame).map((a) => ({ name: a.name, book: E.bookOf(a) }))) });
  console.log("Malus DM | the Book of Grudges ready");
}
