// Malus Narrator: "Talk to the DM" panel.
// Talks to the Malus DM bridge (panel\bridge.py) on this PC, which runs Claude Code as the GM.
const BRIDGE = "http://127.0.0.1:30777";
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, tableUser, bookmark, repliesPath, newReplies } from "./table.js";   // which window acts as the table (#135)
import { pcOf, pcNameOf, tutorialCopyOf, isPC, tutorialRunning, playCopies, playCopyOf, claimedCopies, ownerHere, atSeat, ownSeat, ownersAre } from "./party.js";
import { ownerAct, ownerDo } from "./owner.js";   // the owner's buttons, from the GM login or the owner's seat (#168)
import { pickFor } from "./pick.js";
// Private messages to the DM stay with their sender (GM logins see them folded away): private.js
import { forViewer, stateForViewer, keptLine } from "./private.js";
// Who a test the DM offers belongs to, and which roll answers it (offers.js)
import { norm, claim, offerFor, markRolled, paragraphOf, nameMatches, firstName, offerOf, rollFields, doubleOf, READ_AT, asksTest, keepOpen, keepRolls, dropStale, asPCs, waitsFor, ruleRoll, ruleRolled, rolledAlready } from "./offers.js";
// Table-chat posts no person typed (a module's weather, a result card) never wake the DM: chat-kind.js
import { machinePost } from "./chat-kind.js";
// What the speaker's PC can see, for the DM's "In view" block (issue #25 Build 3, view.js)
import { sightOf, attachView } from "./view.js";
// Fights by code (fight.js): the token an "Attack on <token>" offer is on, the Defend and Hit buttons, and which
// rolls the engine reports itself (those don't go to the DM a second time)
import { attackTarget, fightPart, preparePCAttack, clearStaleOppose, engineTakes, fightOffers, afterSetup, isStraying, ownsCard, shotBlockedFor, shotRefusal, sheetRoll, aloneSkill, anotherAttack, targetsChanged, spreadContext, isWhirl, engineRunning, offhandOf, furiousWord, paidFor, ownSecond, secondAtDown, tellStopped } from "./fight.js";
import { asideMark } from "./fight.js";   // a roll that is no defence never answers a blow that waits (#209)
import { patchRolls } from "./limits.js";   // every roll's modifiers held to the book (#156, #157)
import { addModifier, limitWords } from "./limits-engine.js";
import { settledTest } from "./late-spend.js";   // a reroll of a defence whose hit had landed is no roll for the DM (#105 B2)
import { isRoundEndTest } from "./round-end.js";
import { isEngineTest, owedFor, openOwed, waitingTests, isUnseen, opposed, extendedOn, extendedLabel, extendedRoll, extendedFromLine, isExtended, extendedResult, windowOf, skillsOn, tell as tellTests } from "./tests.js";   // the test engine (#90): owed tests
import { label as owedLabel, lineEnds, lineDifficulty, isDifficulty, sameExtended, extendedText, pickSkill, whichLine } from "./tests-engine.js";
import { healEnds } from "./sick-engine.js";   // disease and healing (#94): a Heal line's endings   // Build 2: against, extended N
// Who is typing a line for the table, so the DM answers lines that come together in one turn (typing.js, #57)
import { startTyping, statusLine } from "./typing.js";
import { logText } from "./dm-stopped.js";   // why the DM has stopped, in this window's own time (#137)
// the DM's voice plays on each login from its own queue (issue #25 Build 1): the panel's play buttons use it
import { hearAgain } from "./chat-story.js";
import { entryClips, newestStory } from "./story.js";
// Build 2 (#25): players type to the DM in Foundry's chat, and the panel is a strip (chat-lines.js; the setting
// "Play through" brings the old panel back)
import { initChatLines, playsThroughChat } from "./chat-lines.js";
import { asLine } from "./chat-route.js";
// A round counter is a Combat that is no fight (rounds-engine.js): it never ends a carried test (#116)
import { isCounter } from "./rounds-engine.js";
// Which character this login plays comes from Foundry (party.js): its assigned character, else the
// character it owns; on the GM login, the "PC played from the GM login" setting.
const NO_PC = "This login has no character to roll for: give it one in User Configuration (or, on the GM login, set Malus Narrator > PC played from the GM login).";
// One-click tests. Skills are looked up on the sheet by name when clicked.
const QUICK = [
  { label: "Attack", weapon: "Hand Weapon" },
  { label: "Dodge", skill: "Dodge" },
  { label: "Perception", skill: "Perception" },
  { label: "Intuition", skill: "Intuition" },
  { label: "Cool", skill: "Cool" },
  { label: "Endurance", skill: "Endurance" },
  { label: "Haggle", skill: "Haggle" },
  { label: "Evaluate", skill: "Evaluate" },
  { label: "Gossip", skill: "Gossip" },
  { label: "Stealth", skill: "Stealth" },
  { label: "Athletics", skill: "Athletics" },
];

let count = 0, online = null, el = null;

// Sandbox mode (2026-11-19; it took over the tutorial mode, so the key and flags keep the name
// "tutorial"): while the viewed scene is a sandbox scene (flags.world.tutorial, space.js), the panel
// talks to the separate sandbox DM and rolls for the "<PC> (Tutorial)" copy.
const isTutorialCopy = (a) => !!a?.getFlag?.("world", "tutorialCopy");
const tutorial = () => !!canvas?.scene?.getFlag?.("world", "tutorial");
export const mode = () => (tutorial() ? "tutorial" : "campaign");   // the conversation this window is in

// The sandbox has a copy of each PC ("<PC> (Tutorial)", flag world.tutorialOf = the PC).
// A player with an assigned character plays that one's copy; the GM picks in "Playing as".
// a player only sees the sandbox characters they own (the GM sees them all)
// While the guided tutorial runs (issue #101) the characters are its play copies: a login plays the one it claimed (the
// pick, pick.js); the Gamemaster window's "Playing as" lists its own and the ones nobody holds, and choosing one claims it.
const tutorialPCs = () => (tutorialRunning()
  ? playCopies().filter((a) => game.user.isGM ? [game.user.id, undefined, null].includes(a.getFlag("world", "tutorialClaim")) : playCopyOf(game.user)?.id === a.id)
  : game.actors.filter((a) => isTutorialCopy(a) && (game.user.isGM || a.isOwner)))
  .sort((a, b) => a.name.localeCompare(b.name));
const PICK_KEY = "malus-dm-tutorial-pc";
function tutorialPC() {
  if (tutorialRunning()) return playCopyOf(game.user);
  const list = tutorialPCs();
  const own = pcOf(game.user);
  const mine = own ? (list.find((a) => a.id === tutorialCopyOf(own)?.id) ?? null) : null;
  if (mine && (!game.user.isGM || game.user.character)) return mine;   // a player plays their own copy
  let id = null; try { id = localStorage.getItem(PICK_KEY); } catch {}
  return list.find((a) => a.id === id) ?? mine ?? list[0];
}

function drawPicker() {
  const sel = el?.querySelector(".mdm-as");
  if (!sel) return;
  const list = tutorialPCs();
  const own = game.user.character && !isTutorialCopy(game.user.character);
  const run = tutorialRunning();
  sel.hidden = !tutorial() || (run ? !game.user.isGM || !list.length : list.length < 2 || own);
  const cur = tutorialPC()?.id;
  sel.innerHTML = (run && !cur ? `<option value="" selected>Playing as: pick a character</option>` : "") + list.map((a) => `<option value="${a.id}"${a.id === cur ? " selected" : ""}>Playing as ${esc(a.name.replace(/\s*\(Tutorial\)$/, ""))}</option>`).join("");
}

const pc = () => (tutorial() ? tutorialPC() : pcOf(game.user));
export const currentPC = () => pc();   // the character this login plays now (look.js)

// The bridge only listens on the GM's PC (127.0.0.1). Players on their own computers
// can't reach it, so their panel relays each call through Foundry's socket to
// the GM client on that PC, which makes the call and sends the answer back.
const RELAY = "module.malus-narrator";
let relayOnly = false;          // set once a direct call fails on a player's computer
let lastDirect = 0;             // when the owner's seat last tried the bridge itself: it may sit on the PC (#168)
const DIRECT_AGAIN_MS = 30000;
const relayWaits = new Map();

export async function direct(path, body) {
  // a line for the DM goes with what its speaker's PC can see, made here, in the window that reaches the bridge
  if (/^\/say(?![\w-])/.test(path) && body?.sight) body = await attachView(body);
  const r = await fetch(BRIDGE + path, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return r.json();
}

// the window a player's call is relayed to: the table's own GM login, else any GM window
const relayGM = tableUser;

// Paths that window answers itself, never the bridge (rules.js's /rules-show, #109): fn(body, sender) is registered by
// its own file, and gets the sender the relay names (the message's "from", as for /rules), never who the body says.
const local = new Map();
export function relayLocal(path, fn) { local.set(path, fn); }

function relayed(path, body) {
  const gm = relayGM();
  if (!gm) return Promise.reject(new Error("no GM online"));
  const id = foundry.utils.randomID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { relayWaits.delete(id); reject(new Error("relay timeout")); }, 10000);
    relayWaits.set(id, { resolve, reject, timer });
    game.socket.emit(RELAY, { malusApi: { id, to: gm.id, from: game.user.id, path, body } });
  });
}

export async function api(path, body) {
  if (body !== undefined) body = { ...body, mode: mode() };
  const own = local.get(path.split("?")[0]);
  if (own) return relayGM()?.id === game.user.id ? own(body, game.user) : relayed(path, body);
  // a player's tastes always go through the GM window, which stamps who asked from the socket's sender: a player
  // login running on the PC itself (it can reach the bridge) must not get another's note or the DM's block (#77)
  if (/^\/tastes(?![\w-])/.test(path) && !game.user.isGM) return relayed(path, body);
  // the owner's seat tries the bridge again now and then: on the PC itself it was only restarting, and what the owner
  // must hear when no window is the table comes no other way
  if (!relayOnly || (Date.now() - lastDirect > DIRECT_AGAIN_MS && ownSeat(game.user))) {
    lastDirect = Date.now();
    try { const r = await direct(path, body); relayOnly = false; return r; }
    catch (e) { if (game.user.isGM) throw e; relayOnly = true; }   // a player's own PC has no bridge
  }
  return relayed(path, body);
}

export function initRelay() {   // exported for tools/test/panel-relay.test.mjs
  game.socket.on(RELAY, async (msg) => {
    const q = msg?.malusApi, a = msg?.malusApiReply;
    if (a && a.to === game.user.id) {
      const w = relayWaits.get(a.id);
      if (!w) return;
      relayWaits.delete(a.id); clearTimeout(w.timer);
      a.error ? w.reject(new Error(a.error)) : w.resolve(a.result);
    }
    if (q && q.to === game.user.id) {
      // only the bridge's own calls, only from a logged-in user of this world
      if (!/^\/(state|say|new|stop-voice|rules|rules-quick|rules-show|bug|ready|typing|tastes)(?![\w-])/.test(q.path) || !game.users.get(q.from)) return;
      if (/[?&]table=/.test(q.path)) return;     // how far the table has read is the table's own window's to say (table.js)
      // a rules question, a bug report or a ready check answer: the sender is whoever sent it over the socket, never what the body says
      if (/^\/(rules|rules-show|bug|ready)(?![\w-])/.test(q.path)) q.body = { ...(q.body ?? {}), user_id: q.from, user: game.users.get(q.from).name };
      // from a player's computer a ready check can only be answered (ready.js); the GM windows start and close it
      if (/^\/ready(?![\w-])/.test(q.path) && q.body.op !== "answer" && !game.users.get(q.from).isGM) return;
      // what each player enjoys (tastes.js, #77): the sender is the socket's, and the bridge knows it came over the
      // relay, so a player's window can only read and save its own note, never the DM's block or another's
      const tastes = /^\/tastes(?![\w-])/.test(q.path);
      if (tastes) {
        const op = q.body?.op;
        if (!["get", "save", "answer"].includes(op) && !game.users.get(q.from).isGM) return;
        q.body = { ...(q.body ?? {}), user_id: q.from, user: game.users.get(q.from).name, via: "relay" };
      }
      // a private message to the DM is kept for its sender alone: the bridge records who sent it. The "In view"
      // block is made here from the sender's sight (direct), never taken ready-made from another window.
      if (/^\/say(?![\w-])/.test(q.path)) { const { view, ...body } = q.body ?? {}; q.body = { ...body, user_id: q.from }; }
      // who is typing (typing.js): the socket's sender too; a player's name is their login's (a GM login names its PC)
      if (/^\/typing(?![\w-])/.test(q.path)) {
        const u = game.users.get(q.from);
        q.body = { ...(q.body ?? {}), user_id: q.from, ...(u.isGM ? {} : { user: u.name }) };
      }
      let reply;
      const own = local.get(q.path.split("?")[0]);
      try { reply = { result: own ? await own(q.body, game.users.get(q.from)) : await direct(q.path, q.body) }; }
      catch (e) { reply = { error: String(e?.message ?? e) }; }
      // the conversation as the asking player may see it: never another player's private message to the DM
      // (this answer goes out over the socket to every window, so it is filtered here, before it leaves)
      const seat = /^\/state(?![\w-])/.test(q.path) && atSeat(game.users.get(q.from));
      if (reply.result && /^\/state(?![\w-])/.test(q.path)) reply.result = stateForViewer(reply.result, game.users.get(q.from), { seat });
      // a player's own note, and the machine's lines at the owner's seat, go to that user's sockets alone (Foundry's socket
      // recipients), never past the others
      if (tastes || seat) game.socket.emit(RELAY, { malusApiReply: { id: q.id, to: q.from, ...reply } }, { recipients: [q.from] });
      else game.socket.emit(RELAY, { malusApiReply: { id: q.id, to: q.from, ...reply } });
    }
  });
}

let shownMode = null;
function syncMode() {
  // switching scenes between campaign and sandbox swaps the conversation shown
  if (!el || shownMode === mode()) return;
  shownMode = mode();
  el.classList.toggle("mdm-tutorial", shownMode === "tutorial");
  el.querySelector("header h3").textContent = shownMode === "tutorial" ? "Talk to the DM: Sandbox" : "Talk to the DM";
  el.querySelector(".mdm-log").innerHTML = "";
  count = 0; lastReply = null;                // Replay belongs to the conversation shown
  seatNotes = { kept: 0, last: null };
  pending = []; drawPending();
  const other = el.querySelector(".mdm-rolls select.mdm-other");
  if (other) while (other.options.length > 1) other.remove(1);   // re-list skills for the right sheet
  drawPicker();
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function render(text) {
  // light markdown: paragraphs, bold/italic; "> " lines are dice/rules notes
  return text.split(/\n{2,}/).map((para) => {
    const lines = para.split("\n").map((l) => {
      let h = esc(l.replace(/^#+\s*/, ""))
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>")
        .replace(/\{([^{}\/]{1,60})(\/[a-z]*)?\}\s*/gi, '<b class="mdm-npc">$1:</b> ');   // {Name} "speech" tags
      return l.trim().startsWith(">") ? `<span class="mdm-rules">${h.replace(/^&gt;\s?/, "")}</span>` : h;
    });
    return `<p>${lines.join("<br>")}</p>`;
  }).join("");
}

function fillEntry(div, e) {
  div.innerHTML = render(e.text);
  const b = document.createElement("button");
  b.className = "mdm-replay";
  b.title = "Hear this again (only you)";
  b.innerHTML = '<i class="fas fa-play"></i>';
  b.onclick = () => hearAgain(entryClips(e));
  div.prepend(b);
}

function addEntry(e, index) {
  const log = el.querySelector(".mdm-log");
  const div = document.createElement("div");
  div.className = `mdm-entry mdm-${e.role}`;
  div.dataset.index = index;
  if (e.role === "dm" || e.role === "opening") fillEntry(div, e);   // the session opening (bridge.py, opening.py) too
  else if (e.private && e.folded) {   // a GM login: another player's private message, folded away (private.js)
    div.classList.add("mdm-private");
    div.innerHTML = `<p class="mdm-w-folded"><i class="fas fa-eye-slash"></i> ${esc(e.who ? `${e.who}'s` : "A player's")} private message to the DM, hidden here so it stays a secret. <a>Show</a></p>`;
    div.querySelector("a").onclick = (ev) => { ev.preventDefault(); div.innerHTML = `<p><i class="fas fa-user-secret"></i> <i>(privately${e.who ? `, ${esc(e.who)}` : ""})</i> ${esc(e.text)}</p>`; };
  }
  else if (e.private) { div.classList.add("mdm-private"); div.innerHTML = `<p><i class="fas fa-user-secret"></i> <i>(privately)</i> ${esc(e.text)}</p>`; }
  else if (e.role === "kept") {   // the owner's seat (#168): that a line for the Gamemaster came, never what it says
    log.querySelector(".mdm-kept")?.remove();
    div.classList.add("mdm-note", "mdm-kept");
    div.innerHTML = `<p><i class="fas fa-user-secret"></i> ${esc(keptLine(seatNotes.kept))}</p>`;
  }
  else if (e.role === "note") div.innerHTML = `<p><i class="fas fa-user-secret"></i> ${esc(e.text)}</p>`;
  else div.innerHTML = `<p>${esc(logText(e))}</p>`;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

// Played through chat the panel shows no log (asStrip), so the owner's seat has one line there for how the machine does: the
// last such line for half an hour, and how many were kept from it (private.js)
const SEAT_LINE_S = 30 * 60;
let seatNotes = { kept: 0, last: null };
function noteForSeat(e) {
  if (e.role === "kept") seatNotes.kept++;
  else if (e.role === "note" && e.secret) seatNotes.last = { text: e.text, t: e.t };
}
export function seatLine(notes, now = Date.now() / 1000) {
  return [notes.last && now - notes.last.t < SEAT_LINE_S ? notes.last.text.replace(/[.\s]*$/, ".") : "", notes.kept ? keptLine(notes.kept) : ""].filter(Boolean).join(" ");
}
function drawSeat() {
  const line = el?.querySelector(".mdm-seat");
  if (!line) return;
  const text = atSeat(game.user) ? seatLine(seatNotes) : "";
  if (line.textContent !== text) line.textContent = text;
  line.hidden = !text;
}

let alertsOn = true;
function alertsLabel() {
  const b = el?.querySelector(".mdm-alerts");
  if (b) b.textContent = alertsOn ? "Alerts: on" : "Alerts: off";
}
// Scribe (DM Helper local model, GM login only): the switch lives in the bridge (local-config.json)
let scribeOn = true, localState = { state: "off", reason: "" };
const LOCAL_STATES = { ready: "running", starting: "starting", off: "off until someone talks to the DM", unavailable: "unavailable" };
function scribeLabel() {
  const b = el?.querySelector(".mdm-scribe");
  if (!b) return;
  b.textContent = scribeOn ? "Scribe: on" : "Scribe: off";
  const st = LOCAL_STATES[localState.state] ?? localState.state;
  b.title = "A small model on this PC keeps GM-only notes of the story and screens table chat for the DM. " +
    (scribeOn ? `Local model: ${st}${localState.reason ? ` (${localState.reason})` : ""}.` : "Off: the plain chat rule, no notes.");
}

function setStatus(text, cls = "") {
  const s = el.querySelector(".mdm-status");
  s.textContent = text;
  s.className = "mdm-status " + cls;
}

let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  syncMode();
  dropCarried("time");   // a carried test's 30 minutes (#116)
  try {
    const asked = shownMode;
    const st = await api(`/state?since=${count}&mode=${asked}`);
    if (asked !== mode()) { polling = false; return; }   // scene changed mid-request
    if (online === false || st.count < count) {   // reconnected or new session: redraw everything
      // the history comes again from its start: no test of the old conversation is carried into it (#116)
      el.querySelector(".mdm-log").innerHTML = ""; count = 0; seatNotes = { kept: 0, last: null }; lastReply = null; online = true; polling = false; pending = []; return poll();
    }
    online = true;
    ownersAre(st.owners);                         // the logins listed as the table's own (party.js, #168)
    drawOwner();
    const seat = atSeat(game.user);
    forViewer(st.history, game.user, { seat }).forEach((e, i) => {
      if (e.role === "hidden") return;            // another player's private message (private.js): not here
      if (seat) noteForSeat(e);
      addEntry(e, count + i);
      if (e.role === "dm" && e.kind !== "help") lastReply = e;
      trackPending(e);
    });
    count = st.count;
    if (typeof st.alerts_on === "boolean" && st.alerts_on !== alertsOn) { alertsOn = st.alerts_on; alertsLabel(); }
    if (typeof st.scribe_on === "boolean" && (st.scribe_on !== scribeOn || st.local?.state !== localState.state || st.local?.reason !== localState.reason)) {
      scribeOn = st.scribe_on; localState = st.local ?? localState; scribeLabel();
    }
    el.querySelector(".mdm-begin").hidden = count > 0;
    drawSound();
    drawSeat();
    tableChip(st.table?.state);
    Hooks.callAll("malusState", st);   // the ready check (ready.js) reads its part of the state
    const { text, busy, err } = statusLine(st, game.user.id);
    if (st.table_login && ownerHere(game.user)) setStatus(st.table_login, "err");   // no window is the table and the bridge got none back (login_watch.py)
    else setStatus(text, busy ? "busy" : err ? "err" : "");
  } catch {
    drawOwner();
    if (online !== false) setStatus(game.user.isGM || ownSeat(game.user) ? "Can't reach the DM. Start it with the Start Malus shortcut."
      : "Can't reach the DM. It runs on the GM's PC: the GM needs Foundry open with the DM started.", "err");
    online = false;
  }
  polling = false;
}

// Replay: the DM's last reply again, on this computer only (its clips, chat-story.js)
let lastReply = null;
const replayLast = () => hearAgain(entryClips(lastReply));

let privateOn = false;   // the Private button: the next message goes to the DM only
// more: a roll's fields for the roll desk (offers.js rollFields); a chat line's act (a /me) and language (chat-lines.js)
async function send(text, kind = "player", { act = false, language = "", ...more } = {}) {
  text = text.trim();
  if (!text) return;
  const extra = kind === "whisper" ? { from: `${game.user.name} (${pcNameOf(game.user)})`, pc: pcNameOf(game.user), in_log: true,
    user_id: game.user.id } : kind === "player" || kind === "roll" ? { user_id: game.user.id } : {};   // user_id: only its sender's panel
  // shows a whisper (private.js); a typed line's sender is who the gatekeeper answers (gate.py). Over the relay the
  // table GM's window puts the socket's sender here, never what the body says.
  // say who is acting (sandbox and campaign alike, 2026-11-20): the DM gets one stream from every login
  if (kind === "player" && !/^Let's begin/.test(text) && (tutorial() || pc())) {
    text = asLine({ who: pc()?.name ?? game.user.name, player: game.user.name, gm: game.user.isGM, text, act, language });
  }
  const sight = kind === "player" || kind === "whisper" ? sightOf(pc()) : null;   // what this PC can see (view.js)
  const dry = globalThis.MalusChatLines;   // the PC test's dry run (chat-lines.js): the line as it would go, no DM turn
  if (dry?.dryRun && kind === "player") { dry.sent.push({ line: text, mode: mode(), sight: !!sight }); return; }
  const dryRolls = globalThis.MalusRollsDry;   // the tests-by-code PC step (#90 Build 2): a roll as it would go, no DM turn
  if (dryRolls?.on && kind === "roll") { dryRolls.sent.push({ text, mode: mode(), ...more }); return; }
  try { await api("/say", { ...more, text, kind, ...extra, ...(sight ? { sight } : {}) }); poll(); }
  catch { ui.notifications.warn("The DM isn't running. Use the Start Malus shortcut."); }
}

async function quickRoll(q) {
  const actor = pc();
  if (!actor) return ui.notifications.warn(NO_PC);
  if (typeof matchPending === "function") {
    const w = q.weapon && (actor.items.find((i) => i.type === "weapon" && i.name === q.weapon)
      ?? actor.items.find((i) => i.type === "weapon" && i.system.equipped?.value));
    const t = q.weapon ? matchPending(actor, "weapon", w?.name) : matchPending(actor, "skill", q.skill);
    if (t) return rollPreset(t);
  }
  try {
    let test;
    if (q.weapon) {
      const w = actor.items.find((i) => i.type === "weapon" && i.name === q.weapon)
        ?? actor.items.find((i) => i.type === "weapon" && i.system.equipped?.value);
      if (!w) return ui.notifications.warn("No weapon to attack with.");
      test = await actor.setupWeapon(w);
    } else {
      test = await actor.setupSkill(q.skill);
    }
    await test?.roll();   // the wfrp4e:rollTest hook below sends the result to the DM
  } catch (err) {
    if (err) console.warn("Malus DM | roll cancelled or failed", err);
  }
}

// the skill or characteristic a test rolled, by its name on the sheet ("Perception", "Melee (Basic)", "Toughness")
function skillOf(test) {
  const pd = test.preData ?? test.data?.preData ?? {};
  if (pd.skillName) return pd.skillName;
  if (test.item?.type === "skill") return test.item.name;
  const ch = pd.characteristic ?? test.characteristicKey;
  const label = ch && game.wfrp4e?.config?.characteristics?.[ch];
  if (label) return game.i18n?.localize?.(label) ?? label;
  return String(test.context?.title ?? test.item?.name ?? "").replace(/\s+-\s+.*$/, "").replace(/\s+test$/i, "").trim();
}

// Core p. 152's optional rule (doubles on every test) as the world has it (ON, Dustin 2026-11-28)
const critsAll = () => { try { return !!game.settings.get("wfrp4e", "criticalsFumblesOnAllTests"); } catch (e) { return false; } };

const difficultyOf = (test) => Object.entries(game.wfrp4e?.config?.difficultyModifiers ?? {}).find(([, v]) => v === (test.preData ?? test.data?.preData)?.testDifficulty)?.[0];
function describe(test) {
  const r = test.result ?? {};
  const name = test.actor?.name?.split(" ")[0] ?? "Someone";
  const title = test.context?.title ?? test.item?.name ?? "a test";
  const sl = Number(r.SL);
  const slText = /^[+-]/.test(String(r.SL)) ? r.SL : `${sl >= 0 ? "+" : ""}${r.SL}`;
  let s = `${name} rolled ${title}: ${r.roll} against ${r.target}, ${slText} SL, ${r.description ?? r.outcome}.`;
  const pd = test.preData ?? test.data?.preData, dk = difficultyOf(test);
  if (pd && (dk || pd.testModifier)) s += ` (set at ${DIFF_LABEL[dk] ?? "Challenging +0"}${pd.testModifier ? `, ${pd.testModifier > 0 ? "+" : ""}${pd.testModifier}` : ""})`;
  const d = critsAll() ? doubleOf(r) : "";   // a double outside an attack: the system says so only in its description
  if (r.critical || d === "critical") s += " Critical!";
  if (r.fumble || d === "fumble") s += " Fumble!";
  if (r.damage !== undefined && r.outcome === "success") s += ` Damage ${r.damage}.`;
  if (r.hitloc?.description) s += ` Hit location: ${r.hitloc.description}.`;
  // an injury's or a Critical Wound's penalty the roll's own window counted (disease and healing #94 Build 2)
  const cnt = globalThis.MalusSick?.counted?.(test) ?? "";
  if (cnt) s += ` (${cnt})`;
  const held = limitWords(test);   // Conditions that do not stack, the book's -30 and +60 (limits.js, #156, #157)
  if (held) s += ` (${held})`;
  return s;
}


// ---------- DM-set tests ----------
// The DM calls a test with a rules line in its reply, e.g.
//   > Test: Perception, Hard (-20), +10 good lantern light
//   > Test for <PC>: Athletics, Challenging
// The panel shows a "Roll ..." button that rolls it with that difficulty and modifier already
// set (no dialog), and any roll of the same test from the sheet opens with them pre-filled.
const DIFFICULTY = { "very easy": "veasy", "easy": "easy", "average": "average", "challenging": "challenging",
  "difficult": "difficult", "hard": "hard", "very hard": "vhard" };
const DIFF_LABEL = { veasy: "Very Easy +60", easy: "Easy +40", average: "Average +20", challenging: "Challenging +0",
  difficult: "Difficult -10", hard: "Hard -20", vhard: "Very Hard -30" };
const CHARS = { "weapon skill": "ws", ws: "ws", "ballistic skill": "bs", bs: "bs", strength: "s", toughness: "t",
  initiative: "i", agility: "ag", dexterity: "dex", intelligence: "int", willpower: "wp", fellowship: "fel" };
const ATTACK = ["attack", "melee attack", "ranged attack"];
let pending = [];   // tests the DM's latest reply asked for

// the first names of the PCs in play (sandbox copies on a sandbox scene), for reading who an unnamed test is for
const pcsInPlay = () => (tutorial() && tutorialRunning() ? claimedCopies()
  : game.actors.filter((a) => a.type === "character" && isPC(a) && isTutorialCopy(a) === tutorial()));
const pcNames = () => pcsInPlay().map((a) => a.name.replace(/\s*\(Tutorial\)$/, ""));
// who plays whom now, {player's first name: their PC's}: the DM often calls a test by the player's name (offers.js asPCs, #231)
const players = () => Object.fromEntries(pcsInPlay().map((a) => [windowOf(a), a]).filter(([u]) => u && !u.isGM)
  .map(([u, a]) => [u.name.split(/[\s(]+/)[0], a.name.split(/[\s(]+/)[0]]));

// #131: "Boat Handling" is no skill on a sheet: the boat this PC is on says whose Test it is, by which skill, and what
// counts on it (boat.js asked). On no boat that code knows: Sail or Row, whichever they have advances in
function boatTest(t) {
  if (!/^boat[\s-]*handling$/i.test(t.name)) return t;
  const boat = globalThis.MalusBoat, who = t.names[0] ?? firstName(pc()?.name), b = boat?.asked?.(who) ?? null;
  if (b) return { ...t, name: b.name, who: b.who, names: [firstName(b.who)], everyone: false, modifier: t.modifier + b.modifier, minus: (t.minus ?? 0) + Math.min(0, b.modifier), slBonus: t.slBonus + b.slBonus, notes: [...b.notes, ...t.notes] };
  const a = game.actors.find((x) => x.type === "character" && isPC(x) && nameMatches(who, x.name));
  return { ...t, name: ["Sail", "Row"].find((s) => a && boat?.trainedIn?.(a, s)) ?? "Row", notes: ["handling a boat", ...t.notes] };
}

function parseTests(text) {
  const out = [];
  const lines = String(text ?? "").split("\n");
  for (const [i, line] of lines.entries()) {
    const m = line.trim().match(/^>\s*\**\s*Test(?:\s+for\s+([^:*]+?))?\s*\**\s*:\s*\**\s*(.+)$/i);
    if (!m) continue;
    const parts = m[2].replace(/\*+/g, "").split(/\s*[,;]\s*(?![^()]*\))/);
    const t = { who: m[1]?.trim() ?? "", name: parts.shift().trim(), difficulty: "challenging", modifier: 0, slBonus: 0, notes: [],
      line: line.trim() };   // the line as the DM wrote it: the roll desk finds its test by it (offers.js rollFields)
    const at = attackTarget(t.name);   // "Attack on Bandit 2": fights by code resolves it against that token
    if (at.on && isAttackName(at.name)) { t.name = at.name; t.on = at.on; }
    // #90 Build 2: "against <someone>'s <test>", "against 45", "<Difficulty> for them", "hidden", "extended N[, name]"
    // (tests-engine.js lineEnds); an attack's line keeps its own parts
    const ends = t.on ? { rest: parts } : lineEnds(parts);
    if (!t.on) {
      if (ends.against) Object.assign(t, { against: ends.against, them: ends.them, hidden: ends.hidden });
      if (ends.extended) Object.assign(t, { extended: ends.extended, xname: ends.xname });
    }
    // #94: a Heal test's own endings: "on <patient>", staunch, dressed, tend, what was used (sick-engine.js healEnds)
    if (!t.on && norm(t.name) === "heal") { const h = healEnds(ends.rest); if (h) { t.heal = { on: h.on, mode: h.mode, used: h.used, ...(h.what ? { what: h.what } : {}) }; ends.rest = h.rest; } }
    // the difficulty the line names by itself; a reason that only opens with such a word stays a note (#162)
    const set = lineDifficulty(ends.rest.map((p) => (t.on && fightPart(p.replace(/[−–]/g, "-").trim()) ? "" : p)));
    t.difficulty = set.difficulty;
    for (let [i, p] of ends.rest.entries()) {
      p = p.replace(/[−–]/g, "-").trim();
      const fp = t.on ? fightPart(p) : null;   // defend: <skill> (the engine reads it), free, charge, furious assault
      if (fp) { Object.assign(t, fp); addModifier(t, fp.called ?? 0); continue; }
      let mm;
      if (i === set.at || isDifficulty(p)) continue;
      else if ((mm = p.match(/^([+-]\s*\d+)\s*SB\b\s*(.*)$/i))) { t.successBonus = (t.successBonus ?? 0) + Number(mm[1].replace(/\s/g, "")); if (mm[2]) t.notes.push(mm[2]); }
      else if ((mm = p.match(/^([+-]\s*\d+)\s*SL\b\s*(.*)$/i))) { t.slBonus += Number(mm[1].replace(/\s/g, "")); if (mm[2]) t.notes.push(mm[2]); }
      else if ((mm = p.match(/^([+-]\s*\d+)\s*(.*)$/))) { addModifier(t, Number(mm[1].replace(/\s/g, ""))); if (mm[2]) t.notes.push(mm[2]); }
      else if (p) t.notes.push(p);
    }
    out.push(boatTest(claim(t, paragraphOf(lines, i), pcNames(), players())));
  }
  return out.length ? out : guessTests(text);
}

// "Attack", "Melee Attack", or a weapon a PC carries ("Sword on Bandit 2")
const isAttackName = (n) => ATTACK.includes(norm(n))
  || game.actors.some((a) => a.type === "character" && a.items.some((i) => i.type === "weapon" && norm(i.name) === norm(n)));

// No "> Test:" line: look for a difficulty named next to one of the PC's skills or characteristics.
function guessTests(text) {
  const a = pc();
  if (!a) return [];
  const plain = asPCs(String(text ?? "").replace(/[*_]/g, "").replace(/[\u2212\u2013]/g, "-"), players(), pcNames());
  if (!/\b(test|roll|click)/i.test(plain)) return [];
  // "> Read at Average (+20): ...": the DM reads a roll it got at its own difficulty and asks for no new one (the
  // skill and difficulty it names nearby are that reading's, never a new test: dm-kit/CLAUDE.md, 2026-12-02)
  if (READ_AT.test(plain)) return [];
  const names = [...new Set([...a.items.filter((i) => i.type === "skill").map((i) => i.name),
    ...Object.keys(CHARS).filter((k) => k.length > 2).map((k) => k[0].toUpperCase() + k.slice(1))])]
    .sort((x, y) => y.length - x.length);
  const esc2 = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameRe = new RegExp("\\b(" + names.map(esc2).join("|") + ")\\b", "gi");
  const diffRe = /\b(very easy|very hard|easy|average|challenging|difficult|hard)\b(\s*\(\s*[+-]\s*\d+\s*\))?/gi;
  let best = null;
  for (const whole of plain.split(/\n\s*\n/)) {
    const para = whole.split(/(?<=[.!?])\s+/).filter((x) => asksTest(x, pcNames())).join(" ");
    const ns = [...para.matchAll(nameRe)], ds = [...para.matchAll(diffRe)];
    for (const d of ds) for (const n of ns) {
      const gap = Math.abs(d.index - n.index);
      if (gap > 70) continue;
      if (!d[2] && !/\btest\b/i.test(para.slice(Math.min(d.index, n.index), Math.max(d.index, n.index) + n[0].length + 12))) continue;
      if (!best || gap <= best.gap) best = { gap, para, name: names.find((x) => x.toLowerCase() === n[1].toLowerCase()), diff: d[1].toLowerCase() };
    }
  }
  return best ? [claim({ who: "", name: best.name, difficulty: DIFFICULTY[best.diff], modifier: 0, slBonus: 0, read: true, notes: ["read from the DM's words"] },
    best.para, pcNames())] : [];
}

// an offer is this login's when it is open for the PC played here (offers.js: named, or read from the prose)
const forMe = (t) => offerFor(t, pc()?.name);

function presetLabel(t) {
  let s = `${t.name}${t.on ? ` on ${t.on}` : ""}: ${DIFF_LABEL[t.difficulty] ?? t.difficulty}`;
  if (t.modifier) s += `, ${t.modifier > 0 ? "+" : ""}${t.modifier}`;
  if (t.slBonus) s += `, ${t.slBonus > 0 ? "+" : ""}${t.slBonus} SL`;
  if (t.successBonus) s += `, ${t.successBonus > 0 ? "+" : ""}${t.successBonus} SL on a success`;
  if (t.free) s += ", a free attack (+20, +1 Advantage)";
  if (t.extra) s += ", one more attack this Round";
  if (t.charge) s += ", charging (+1 Advantage)";
  if (t.furious) s += `, a Furious Assault (${t.byMove ? "the Move" : "1 Advantage, or the Move with none"})`;
  if (t.group) s += ", into the group (no -20; whom it hits is rolled)";
  if (t.outnumber) s += t.outnumber.bonus ? `, outnumbering (+${t.outnumber.bonus})` : ", not outnumbered";
  if (t.moving != null) s += t.moving ? ", it is moving" : ", it stands still";   // a vehicle attacked in melee (#129)
  if (t.called != null) s += `, a called shot${t.part ? ` at the ${t.part}` : ""}`;
  if (t.extended) s += `, extended ${t.extended} SL${t.xname ? `: ${t.xname}` : ""}`;
  if (t.heal) s += `, on ${t.heal.on}${t.heal.mode !== "heal" ? `, ${t.heal.mode}${t.heal.what ? ` ${t.heal.what}` : ""}` : ""}`;
  if (t.against) s += `, against ${t.against.target != null ? t.against.target : `${t.against.who}'s ${t.against.test}`}`;
  return s;
}

// what a test name means for this actor: a weapon attack, a characteristic or a skill
function resolve(actor, name) {
  const n = norm(name);
  const weapons = actor.items.filter((i) => i.type === "weapon");
  if (ATTACK.includes(n))
    return { kind: "weapon", item: weapons.find((w) => w.system.equipped?.value) ?? weapons.find((w) => w.name === "Hand Weapon") ?? weapons[0] };
  const w = weapons.find((i) => norm(i.name) === n);
  if (w) return { kind: "weapon", item: w };
  if (CHARS[n]) return { kind: "characteristic", key: CHARS[n] };
  const { name: on, many } = pickSkill(skillsOn(actor), n);   // many: the DM is asked which of them it is (askWhich)
  return { kind: "skill", name: on ?? name, ...(many ? { many } : {}) };
}

// the pending DM test, if any, that a roll of this kind and name is
// The GM login may roll a named offer from that PC's own sheet and gets the DM's settings too.
function matchPending(actor, kind, name) {
  if (!actor) return null;
  const mine = actor.id === pc()?.id;
  if (!mine && !(game.user.isGM && isPC(actor) && isTutorialCopy(actor) === tutorial())) return null;
  const n = norm(name);
  return pending.find((t) => {
    if (t.extended) return false;      // an Extended Test is rolled through its item on the sheet (#90 Build 2)
    if (!offerFor(t, actor.name)) return false;
    const r = resolve(actor, t.name);
    if (r.kind !== kind) return false;
    if (kind === "weapon") return norm(r.item?.name) === n || ATTACK.includes(norm(t.name));
    if (kind === "characteristic") return r.key === name;
    return norm(r.name) === n || n.startsWith(norm(r.name) + " (");
  }) ?? null;
}

// Rolls of a pending test (panel button or sheet) get the DM's difficulty and modifier.
function patchSetup() {
  const proto = CONFIG.Actor.documentClass.prototype;
  if (proto._malusPreset) return;
  proto._malusPreset = true;
  const wrap = (fn, kind, nameOf) => {
    const orig = proto[fn];
    proto[fn] = function (what, context = {}, options) {
      if (kind === "weapon" && !what && context?.dualWieldOffhand) what = offhandOf(this) ?? what;   // the card's Dual Wield with one runed weapon: the system finds none in the other hand (#179)
      if (kind === "weapon" && isStraying(what)) return orig.call(this, what, context, options);   // the engine's stray shot
      if (context?.malusForce != null) {   // the PC step's forced die (tests.js extendedRoll): on the test before it is rolled
        const die = Number(context.malusForce);
        context = { ...context };
        delete context.malusForce;
        return Promise.resolve(proto[fn].call(this, what, context, options)).then((test) => { if (test?.preData) test.preData.roll = die; return test; });
      }
      let t = null;
      const ours = !!context?.malusOwed;
      try {
        const owed = ours;   // an owed test (tests.js, #90) comes set by its rule, never by an offer
        if (owed) {
          context = { ...context }; delete context.malusOwed;
          if (context.malusFields) {   // an Extended Test's own modifier (tests.js extendedRoll): the system set fields anew
            context.fields = { ...(context.fields ?? {}), ...context.malusFields };
            delete context.malusFields;
          }
        }
        // (nor a Furious Assault by its player's button: at their own target, paid for already, #179)
        t = owed || context?.malusFurious ? null : context?.malusPreset ?? matchPending(this, kind, nameOf(what));
        if (t) {
          const f = context.fields ?? {};
          context = { ...context, fields: { ...f, difficulty: t.difficulty, modifier: (Number(f.modifier) || 0) + t.modifier,
            ...(t.slBonus ? { slBonus: t.slBonus } : {}), ...(t.successBonus ? { successBonus: t.successBonus } : {}) },
            ...(t.minus ? { malusMinus: t.minus } : {}) };   // the line's penalties in that number (limits.js)
          delete context.malusPreset;
        }
        const mark = kind === "weapon" ? null : asideMark({ owed: ours, offer: t });   // may it answer a blow that waits on them (#209)
        if (mark && !context?.malusAside) context = { ...context, malusAside: mark };
      } catch (e) { console.warn("Malus DM | preset failed", e); }
      if (kind === "weapon") {   // a second attack this Round that no rule gives them: stopped before the dice (#200)
        let no = null;
        // a Furious Assault: by its player's button, or on the DM's line while it is open (said below when its button finds it is not)
        const furious = () => !!context?.malusFurious || (!!t?.furious && (!!context.malusButton || !furiousWord(this, what, t).why));
        try { no = ownSecond(this, what, { offer: t, second: !!context?.dualWieldOffhand || furious(), touch: !!context?.malusTouch }); } catch (e) { console.warn("Malus DM | second attack", e); }
        if (no) { ui.notifications.warn(no.player); tellStopped(no, canvas?.scene); return Promise.resolve(null); }
        if (context?.malusTouch) { context = { ...context }; delete context.malusTouch; }
        if (context?.dualWieldOffhand && !t?.on) {   // the card's Dual Wield at one who is down (#221)
          let down = null;
          try { down = secondAtDown(this, context); } catch (e) { console.warn("Malus DM | second strike", e); }
          if (down) { ui.notifications.warn(down); return Promise.resolve(null); }
        }
      }
      // rain, fog and the sea's own lore on a test made on deck (sail.js, sailing #132)
      try { context = globalThis.MalusSail?.onDeck?.(this, kind, nameOf(what), context, { item: typeof what === "string" ? null : what, owed: ours, notes: `${t?.notes ?? ""} ${context?.appendTitle ?? ""}` }) ?? context; }
      catch (e) { console.warn("Malus DM | the weather on deck", e); }
      // fights by code: an "Attack on <token>" offer gets its target and what the rules add (fight.js), and a
      // flag left by a finished attack is cleared first, or the system would take this roll as a defence
      // every weapon roll at a target, from a sheet too: Shooting into Melee's -20 (fight.js afterSetup, Core p. 162)
      // an attacker afraid of its target's kind: -1 SL where the system does not take it itself (psych.js, #91)
      const feared = (c) => (kind === "weapon" ? globalThis.MalusPsych?.withFear?.(this, c) ?? c : c);
      // A player's Whirlwind of Death is rolled at nobody: the DM picks which of those Engaged opposes it (fight-whirl.js); a Spread
      // weapon's shot goes at everyone its shot takes in (fight-area.js, #178)
      if (kind === "weapon" && context?.whirlwind && !context.malusArea && isPC(this) && engineRunning()) context = { ...context, skipTargets: true, targets: [] };
      const fear = (c) => (kind === "weapon" ? spreadContext(this, what, feared(c)) : c);
      const group = context?.malusGroup ?? null;
      // an NPC's attack line (fight-attack.js npcAttack) hands over the DM's words on it: these odds are worked out first
      const words = kind === "weapon" ? context?.malusWords ?? null : null;
      if (words) { context = { ...context }; delete context.malusWords; }
      const odds = words ? words.outnumber : t?.on ? t.outnumber ?? null : null;   // the DM's word on outnumbering on the line (#85 Build 2)
      const vehicle = words ? words.vehicle : t?.on ? { moving: t.moving, called: t.called, part: t.part } : {};   // and on a vehicle attacked (#129, #131)
      const shot = (test) => { if (test && kind === "weapon") afterSetup(test, { group, outnumber: odds, vehicle }); return test; };
      if (!(t?.on && kind === "weapon") && !this.flags?.oppose) {
        return kind === "weapon" ? Promise.resolve(orig.call(this, what, fear(context), options)).then(shot) : orig.call(this, what, context, options);
      }
      return (async () => {
        let ups = 0, prep = null, extra = null;
        try {
          if (t?.on && kind === "weapon") {
            const button = !!context.malusButton;
            delete context.malusButton;
            if (t.furious) {   // the player said "furious assault" (#179). A sheet's roll that cannot be one is a plain attack: the line was an earlier Turn's
              extra = furiousWord(this, what, t);
              if (extra.why) { if (button) { ui.notifications.warn(extra.why); return null; } extra = null; }
            }
            prep = await preparePCAttack(this, what, t.on, { free: !!t.free, charge: !!t.charge, group: !!t.group, button });
            if (prep.why) { ui.notifications.warn(prep.why); if (button) return null; }
            ups = prep.ups ?? 0;
            if (prep.targets) context = { ...context, targets: prep.targets };
            if (prep.modifier) context = { ...context, fields: { ...(context.fields ?? {}), modifier: (Number(context.fields?.modifier) || 0) + prep.modifier } };
          } else await clearStaleOppose(this);
        } catch (e) { console.warn("Malus DM | fight setup failed", e); }
        // the library's dialog answers nobody when it is closed, unless it is asked to: what was given or paid must come back
        if (extra) context = { ...context, ...extra.ctx };
        const setup = () => orig.call(this, what, fear(context), ups || extra ? { ...options, resolveClose: true } : options);
        const test = extra ? await paidFor(extra.td, extra.pay, setup) : await setup();
        if (test && kind === "weapon") afterSetup(test, { group: prep?.group ?? group, outnumber: odds, vehicle });
        // the roll's dialog was cancelled: the Advantage the attack gave goes back (it was never made)
        if (!test && ups) { try { await this.modifyAdvantage(-ups); } catch (e) { console.warn("Malus DM | Advantage back", e); } }
        return test;
      })();
    };
  };
  wrap("setupSkill", "skill", (s) => (typeof s === "string" ? s : s?.name));
  wrap("setupCharacteristic", "characteristic", (c) => c);
  wrap("setupWeapon", "weapon", (w) => w?.name);
}

// The test of this window's PC that already waits and that this offer only speaks of (#231), or null
function waiting(t) { try { return waitsFor(t, waitingTests(pc())); } catch (e) { console.warn("Malus DM | waiting tests", e); return null; } }

// A test a rule gave was rolled here: the DM's words about it leave no button behind (#231)
function byRule(test) {
  const dk = difficultyOf(test), r = ruleRolled(pending, ruleRolls, { who: test.actor.name, rolled: { test: skillOf(test), difficulty: dk }, at: Date.now() });
  pending = r.offers;
  ruleRolls = r.rolls;
  drawPending();
}

async function rollPreset(t) {
  const actor = pc();
  if (!actor) return ui.notifications.warn(NO_PC);
  const w = waiting(t);   // what hangs on it lands with its own roll, never with a loose one
  if (w) return w.app ? w.app.bringToFront?.() : openOwed(w.id);
  const r = resolve(actor, t.name);
  if (r.many) return ui.notifications.warn(`You have ${r.many.join(" and ")}: the DM is asked which one this is. Roll on the new button.`);
  if (t.extended) {   // #90 Build 2: the line's Extended Test, made on the sheet once and carried on by its name
    const got = await extendedRoll(actor, extendedSpec(actor, t));
    if (got !== "rolled" && got !== "closed") ui.notifications.warn(`Extended Test: ${got}`);
    return;
  }
  const context = { malusPreset: t, skipDialog: true, malusButton: true };
  try {
    let test;
    if (r.kind === "weapon") {
      if (!r.item) return ui.notifications.warn("No weapon to attack with.");
      const shut = t.on ? shotBlockedFor(actor, r.item) : null;   // never into the system's own abort (#85)
      if (shut) return ui.notifications.error(shotRefusal(actor.name, shut).replace(/,? or "> Do:[^.]*\./, "."));
      test = await actor.setupWeapon(r.item, context);
    } else if (r.kind === "characteristic") test = await actor.setupCharacteristic(r.key, context);
    else test = await actor.setupSkill(r.name, context);
    await test?.roll();   // the wfrp4e:rollTest hook sends the result to the DM
  } catch (err) { if (err) console.warn("Malus DM | preset roll failed", err); }
}

// #90 Build 2: a line's Extended Test as the system's item for this PC (tests-engine.js extendedItem): the test by the
// sheet's own name, a characteristic by its label
function extendedSpec(actor, t) {
  const r = resolve(actor, t.name);
  const test = r.kind === "characteristic" ? (game.i18n.localize(game.wfrp4e?.config?.characteristics?.[r.key] ?? "") || t.name) : r.name ?? t.name;
  return { name: t.xname ?? t.name, test, target: t.extended, difficulty: t.difficulty, modifier: t.modifier, slBonus: t.slBonus };
}
// the table GM's window puts a new reply's Extended Tests on the sheets it names at once (tests.js extendedFromLine):
// "everyone" is each PC whose player is in the game
const askedOf = (x) => game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner && isTutorialCopy(a) === tutorial()
  && offerFor(x, a.name) && (!x.everyone || !!windowOf(a)));
function putExtended(x, e) {
  const pcs = askedOf(x).filter((a) => !resolve(a, x.name).many);
  if (!pcs.length) return;
  extendedFromLine({ at: e.t ?? null, line: x.line, put: pcs.map((actor) => ({ actor, x: extendedSpec(actor, x) })) })
    .catch((err) => console.warn("Malus DM | Extended Test", err));
}

// A line that names a Skill of which a PC it asks has several kinds ("Stealth", with Stealth (Rural) and Stealth (Urban) on
// the sheet) is nobody's to roll yet: the table's window asks the DM once which one it is. (practice night, 2027-01-01, #220:
// the panel rolled the plain characteristic, 30 points lower, and told nobody)
const askedWhich = new Set();
function askWhich(x, e) {
  const key = `${e.t ?? ""}|${x.line ?? x.name}`;
  if (x.on || !tableGM() || askedWhich.has(key) || Date.now() - x.seen > 60000) return;   // (an old line, read again after F5)
  const who = askedOf(x).map((a) => ({ name: a.name, many: resolve(a, x.name).many })).filter((p) => p.many);
  if (!who.length) return;
  askedWhich.add(key);
  tellTests(whichLine({ line: x.line ?? x.name, who }), tutorial() ? "sandbox" : "campaign", true);
}

// World rolls the DM hands to a player (CLAUDE.md "World rolls go to a player"):
//   > Roll for <PC>: 1d10, the road's luck
// A gold button for that PC's player; the die is rolled in public chat and the total goes to the DM.
let worldRolls = [];
function parseWorldRolls(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) {
    const m = line.trim().replace(/\*+/g, "").match(/^>\s*Roll\s+for\s+([^:]+?)\s*:\s*(\d{0,2})d(\d{1,3})(?:\s*([+-])\s*(\d{1,3}))?\s*(?:[,;]\s*(.+?))?\s*$/i);
    if (!m) continue;
    const n = Math.max(1, Number(m[2] || 1)), d = Number(m[3]);
    if (!d || n > 20) continue;
    out.push({ who: m[1].trim(), formula: `${n}d${d}${m[5] ? `${m[4]}${m[5]}` : ""}`, label: (m[6] ?? "").trim() || "the DM" });
  }
  return out;
}
async function rollWorld(w) {
  const actor = pc();
  if (!actor) return ui.notifications.warn(NO_PC);
  worldRolls = worldRolls.filter((x) => x !== w);
  drawPending();
  try {
    const r = await new Roll(w.formula).evaluate();
    await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `For the DM: ${w.label}` });
    send(`${actor.name} rolled ${w.formula} for ${w.label}: ${r.total}`, "roll", { src: "world" });   // the DM's, never the roll desk's
  } catch (err) { console.warn("Malus DM | world roll failed", err); }
}

// The DM's offers for this login: the fight's Defend and Hit choices, world rolls, the tests it set. In the old
// panel they are buttons in the panel; played through chat (Build 2), they sit on the DM's newest chat message.
function drawPending() {
  const mine = pending.filter(forMe);
  const rolls = worldRolls.filter((w) => { const a = pc(); return !!a && nameMatches(w.who, a.name); });
  let owedTests = [];   // tests a rule forced on this PC, still unrolled (tests.js, #90): they stay until rolled or dropped
  try { owedTests = game.user.name === "Claude" ? [] : owedFor(pc()); } catch (e) { console.warn("Malus DM | owed tests", e); }
  let fights = [];
  try { fights = fightOffers(); } catch (e) { console.warn("Malus DM | fight buttons", e); }
  let spells = [];   // a player's cast waiting on them: the miscast's wait, the boon, the apply, a touch (magic-pc.js, #93 Build 2a)
  try { spells = game.user.name === "Claude" ? [] : globalThis.MalusMagic?.offers?.() ?? []; } catch (e) { console.warn("Malus DM | spell buttons", e); }
  // the DM's Extended Tests on this PC's sheet (#90 Build 2): a button each until it is done or the DM ends it; the
  // line's own button gives way to it once the item is there
  let xs = [];
  try { xs = game.user.name === "Claude" || !pc() ? [] : extendedOn(pc()); } catch (e) { console.warn("Malus DM | Extended Tests", e); }
  const xName = (i) => i.flags?.["malus-narrator"]?.extended?.name ?? i.name;
  const lines = mine.filter((t) => !(t.extended && xs.some((i) => sameExtended(xName(i), t.xname ?? t.name))))
    .filter((t) => t.on || !pc() || !resolve(pc(), t.name).many);   // (the DM is asked which one it is: its new line brings the button, #235)
  const waits = new Map(lines.map((t) => [t, waiting(t)]));
  const items = [
    ...fights.map((f) => ({ icon: "fa-shield-alt", label: f.label, title: f.title,
      run: async () => { try { await f.run(); } catch (e) { console.warn("Malus DM | fight button", e); } drawPending(); } })),
    ...spells.map((s) => ({ icon: "fa-hat-wizard", label: s.label, title: s.title,
      run: async () => { try { await s.run(); } catch (e) { console.warn("Malus DM | spell button", e); } drawPending(); } })),
    ...owedTests.map((o) => ({ icon: "fa-dice-d20", label: `Roll ${owedLabel(o)}`,
      title: "The rules call for this test and it is yours to roll. It stays here until you do.", run: () => openOwed(o.id) })),
    ...xs.map((i) => ({ icon: "fa-dice-d20", label: `Roll ${extendedLabel(i)}`,
      title: "An Extended Test the DM set: each roll adds its SL toward the total, a failure takes SL off. It stays until it is done or the DM ends it.",
      run: () => extendedRoll(pc(), { name: xName(i) }) })),
    ...rolls.map((w) => ({ icon: "fa-dice", label: `Roll ${w.formula} for ${w.label}`,
      title: "The DM asked you to roll this for the world. The die is shown to everyone.", run: () => rollWorld(w) })),
    ...lines.filter((t) => !waits.get(t)?.id).map((t) => ({ icon: "fa-dice-d20", label: `Roll ${waits.get(t)?.title ?? presetLabel(t)}`,   // (an owed one has its button above)
      title: waits.get(t) ? "This test waits in its own window. Click to bring it to the front."
        : "The DM set this test" + (t.notes.length ? ` (${t.notes.join("; ")})` : "") + ". Click to roll it.", run: () => rollPreset(t) })),
  ];
  const paint = (box) => {
    box.innerHTML = "";
    for (const it of items) {
      const b = document.createElement("button");
      b.innerHTML = `<i class="fas ${it.icon}"></i> ${esc(it.label)}`;
      b.title = it.title;
      b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); Promise.resolve(it.run()).catch((e) => console.warn("Malus DM | button", e)); };
      box.appendChild(b);
    }
  };
  const box = el?.querySelector(".mdm-preset");
  document.querySelectorAll(".mdm-chat-preset").forEach((n) => n.remove());
  const id = asStrip && items.length && game.user.name !== "Claude" ? newestStory(game.messages, mode()) : null;
  const hosts = id ? [...document.querySelectorAll(`.chat-message[data-message-id="${id}"] .message-content`)] : [];
  // the old panel, or no DM message in this chat to hold them (a cleared chat, a fight before any story): the panel
  if (box) { box.hidden = !items.length || hosts.length > 0; if (!box.hidden) paint(box); }
  for (const host of hosts) {
    const d = document.createElement("div");
    d.className = "mdm-chat-preset";
    paint(d);
    host.appendChild(d);
  }
}

// this window's PC may not make that attack: Engaged, and the weapon it would roll is ranged with no Pistol
function shotShut(t) {
  try {
    const actor = t?.on ? pc() : null;
    if (!actor) return null;
    const r = resolve(actor, t.name);
    return r.kind === "weapon" && r.item ? shotBlockedFor(actor, r.item) : null;
  } catch { return null; }
}
// a history entry's time in ms (the bridge writes seconds)
const msOf = (t) => (Number.isFinite(Number(t)) && Number(t) > 0 ? (Number(t) < 1e11 ? Number(t) * 1000 : Number(t)) : null);
// #116: a test carried over from an earlier reply ends when the map shown changes, a fight on it is made, starts or
// ends ("scene", "fight"), or 30 minutes after its reply ("time", at each poll: offers.js dropStale)
let pendingScene = null;
let ruleRolls = [];   // the tests a rule forced that were rolled lately: words about one that come after it make no button (#231)
function dropCarried(why) {
  if (!pending.some((t) => t.carried)) return;
  if (why === "time") {
    const left = dropStale(pending);
    if (left.length === pending.length) return;
    pending = left;
    return drawPending();
  }
  if (why === "scene") {
    const id = canvas?.scene?.id ?? null;
    if (id === pendingScene) return;
    pendingScene = id;
  }
  pending = pending.filter((t) => !t.carried);
  drawPending();
}
// a fight on the map this window shows (a round counter is no fight): made, started (round 1) or ended
const fightHere = (c) => !!c && !isCounter(c) && (!c.scene || c.scene.id === canvas?.scene?.id);

// keep the pending list in step with the conversation: a DM reply sets it (a test still open for this window's PC
// stays, #116), rolling one clears it
function trackPending(e) {
  if (e.role === "dm" && (e.desk === "roll" || e.desk === "blow")) return;   // the roll desk's telling, or a blow code told (#88), asks for nothing: other PCs keep their buttons
  if (e.role === "dm") {   // the rest of a reply after its early beat adds to the buttons instead of replacing them
    // an Engaged PC's bow or crossbow "Attack on" gets no button (Core p. 161, #85): the DM was told why (fight.js)
    const all = parseTests(e.text).filter((x) => !shotShut(x)), w = parseWorldRolls(e.text);
    for (const x of all) x.at = e.t ?? null;   // which reply: the same words later are a new Opposed Test (#90 Build 2)
    for (const x of all) x.seen = msOf(e.t) ?? Date.now();   // when its reply came: a carried test goes after 30 minutes (#116)
    const t = all.filter((x) => !rolledAlready(x, ruleRolls, pc()?.name));
    for (const x of t) { askWhich(x, e); if (x.extended) putExtended(x, e); }
    // #116: a reply that calls no test for this window's PC leaves its open one standing (the DM may answer another
    // player first); one that calls a test for it replaces it (offers.js keepOpen)
    pending = keepOpen(pending, t, { me: pc()?.name, follows: !!e.follows });
    for (const x of w) x.seen = msOf(e.t) ?? Date.now();
    worldRolls = keepRolls(worldRolls, w, { me: pc()?.name, follows: !!e.follows });
  }
  else if (e.role === "roll") {
    ruleRolls = ruleRoll(ruleRolls, e.text, msOf(e.t) ?? Date.now());
    pending = markRolled(pending, e.text);   // only the roller's own share of an offer goes
  } else return;
  drawPending();
}

// "Huddle" / "Break" in the panel title while the DM keeps the table waiting (> Table: lines)
function tableChip(state) {
  const h = el?.querySelector("header h3");
  if (!h) return;
  let c = el.querySelector(".mdm-table-chip");
  if (!c) {
    c = document.createElement("span");
    c.className = "mdm-table-chip";
    c.style.cssText = "margin-left:8px;padding:0 6px;border-radius:8px;background:#7a6440;color:#1d1a16;font-size:11px";
    h.appendChild(c);
  }
  const label = { huddle: "Huddle", break: "Break", ready: "Ready check" }[state];
  c.hidden = !label;
  c.textContent = label ?? "";
  c.title = label ? "The DM is waiting for the table. Type to the DM when you're ready." : "";
}

// Played through chat (Build 2): the panel is a strip, the busy line and the buttons, with no log, typing box or roll row
const asStrip = playsThroughChat();

// who has sound, on the Gamemaster login's strip: "Sound: Dustin (Player) on · Sable: click to hear"
function drawSound() {
  const box = el?.querySelector(".mdm-sound");
  if (!box) return;
  let list = [];
  try { list = globalThis.MalusVoice?.sounds?.() ?? []; } catch {}
  const word = (x) => (x.quiet ? null : x.locked ? `${x.name}: waits for a click` : x.on === false ? `${x.name}: voice off`
    : x.on ? `${x.name}: on` : `${x.name}: ?`);
  const parts = list.map(word).filter(Boolean);
  box.textContent = parts.length ? `Sound: ${parts.join(" · ")}` : "";
  box.hidden = !parts.length;
}

function begin() {
  if (game.paused && game.user.isGM) game.togglePause(false, { broadcast: true });   // Begin unpauses the table
  try { Hooks.callAll("malusBegin"); } catch {}   // the tutorial's tips (tips.js): the welcome
  return send(tutorial() ? "Let's begin the sandbox." : "Let's begin the session.");
}

// The owner's buttons (Ready?, Tone, Practice night, Start tutorial): where the game's owner is now (party.js ownerHere),
// a person's Gamemaster window or, while none is open, the owner's seat (#168); looked at again with every poll
function drawOwner() {
  const here = ownerHere(game.user), set = (name, on) => { const b = el?.querySelector(`.mdm-${name}`); if (b && b.hidden === on) b.hidden = !on; };
  set("readybtn", here);
  set("tonebtn", here && (game.user.isGM || !relayOnly));   // the bridge takes the Tone from the PC itself only (tone.js)
  set("practicebtn", here && tutorial());
  set("tutbtn", here && tutorial());
}

// "Start tutorial" / "End tutorial" (issue #101 Build 2): on a sandbox scene; asks once, then the "Sandbox setup" macro's
// tutorial start or end runs in the window that may (owner.js; the end's report goes to Journal > Sandbox)
function drawTutorialButton() {
  drawOwner();
  const b = el?.querySelector(".mdm-tutbtn");
  if (b) b.textContent = tutorialRunning() ? "End tutorial" : "Start tutorial";
}

// What the owner's two sandbox buttons do, in the window that does it. A line of the macro's may name what the tutorial
// keeps from its players: the seat hears a refusal, which is all code's own words, and of anything else only that it was.
export function registerPanelOwner() {
  ownerAct("practice", (m) => direct("/practice", m.start === true ? { start: true }
    : m.stop === true ? { stop: true, why: "stopped by the Practice night button" } : { op: "status" }));
  ownerAct("tutorial", async (m, user) => {
    const sheet = game.macros.getName("Sandbox setup"), op = m.op === "end" ? "end" : m.op === "start" ? "start" : null;
    if (!sheet || !op) return { ok: false, error: sheet ? "No such button." : "The Sandbox setup macro is missing." };
    const r = String(await sheet.execute({ args: { action: "tutorial", op } }) ?? "");
    const bad = r.split("\n").find((l) => /^(Refused|STOPPED|WARNING|FAILED)/.test(l));
    if (!bad) return { ok: true };
    return { ok: false, error: user.isGM || bad.startsWith("Refused") ? bad : `The tutorial's ${op} left a warning that may spoil it: a Gamemaster login reads it with Sandbox setup, tutorial status.` };
  });
}

// "Practice night" (practice players, issue #100 Build 1): on a sandbox scene. Asks once, then POST /practice {start} (the
// bridge starts windows.mjs) or {stop}; a refusal comes back on a notice.
async function practiceButton() {
  const practice = (m) => ownerDo("practice", m, { what: "the practice night" });
  const st = await practice({ op: "status" });
  if (st?.told) return;
  if (!st?.ok) return ui.notifications.error(`Practice night: the DM bridge does not answer (${st?.error ?? st?.why ?? "no answer"})`);
  const on = st.state === "on" || st.windows;
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: on ? "Stop the practice night" : "Practice night" },
    content: on ? `<p>A practice night is on (${st.dm_turns ?? 0} DM turns${st.run ? `, run ${st.run}` : ""}). Stop it? The sandbox is reset and the table comes back within a minute.</p>`
      : `<p>Stand-ins on the practice logins play the sandbox DM until the cap of DM turns, 07:00 or a player logging in. The sound here is turned off and back on at the end. Start?</p>`,
  }).catch(() => false);
  if (!ok) return;
  const r = await practice(on ? { stop: true } : { start: true });
  if (r?.told) return;
  if (!r?.ok) return ui.notifications.warn(`Practice night: ${r?.why ?? r?.error}`);
  ui.notifications.info(on ? "Practice night: stopping." : "Practice night: starting.");
  if (on) return;
  setTimeout(async () => {
    const s = await practice({ op: "status" });
    if (s?.refused?.why) ui.notifications.warn(`Practice night will not start: ${s.refused.why}`);
  }, 45000);
}
async function tutorialButton() {
  const on = tutorialRunning();
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: on ? "End tutorial" : "Start tutorial" },
    content: on
      ? "<p>End the tutorial? Its report goes to Journal &gt; Sandbox, the characters are put away and the sandbox goes back to its start.</p>"
      : "<p>Start the guided tutorial? The sandbox is reset to the tutorial's start (its own maps and characters); each player then picks a character.</p>",
  });
  if (!ok) return;
  ui.notifications.info(on ? "Ending the tutorial..." : "Starting the tutorial: this takes a minute...");
  const r = await ownerDo("tutorial", { op: on ? "end" : "start" }, { what: on ? "the tutorial's end" : "the tutorial's start" });
  if (r?.ok) ui.notifications.info(on ? `The tutorial has ended; its report is in ${game.user.isGM ? "Journal > Sandbox" : "the Gamemaster's journal"}.` : "The tutorial has started.");
  else if (!r?.told) ui.notifications.warn(r?.error ?? "The tutorial's button did nothing.");
  drawTutorialButton();
}

async function newSession() {
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: "New session" },
    content: tutorial()
      ? "<p>Start the sandbox conversation over? The sandbox's maps and state stay as they are (ask the DM to reset for that).</p>"
      : "<p>End this DM session and start a fresh one? Ask the DM to update the campaign log first if you haven't.</p>",
  });
  if (ok) { await api("/new", {}).catch(() => {}); el.querySelector(".mdm-log").innerHTML = ""; count = 0; lastReply = null; poll(); }
}

function build() {
  const css = document.createElement("style");
  css.textContent = `
  #malus-dm{position:fixed;right:320px;bottom:12px;width:420px;height:560px;z-index:70;display:flex;flex-direction:column;
    background:#1d1a16f2;color:#eadfc8;border:1px solid #7a6440;border-radius:8px;box-shadow:0 4px 20px #000a;font-family:var(--font-body, serif);resize:both;overflow:hidden}
  #malus-dm.mdm-hidden{display:none}
  #malus-dm header{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#2c241a;cursor:move;border-bottom:1px solid #7a6440}
  #malus-dm header h3{flex:1;margin:0;font-size:15px;border:none;color:#f1d79a}
  #malus-dm header button{width:auto;flex:0 0 auto;padding:0 6px;line-height:22px;font-size:12px}
  #malus-dm .mdm-log{flex:1;overflow-y:auto;padding:8px;font-size:14px;line-height:1.4}
  #malus-dm .mdm-entry{margin:0 0 8px;padding:6px 8px;border-radius:6px}
  #malus-dm .mdm-replay{float:right;width:22px;height:22px;line-height:20px;padding:0;margin:0 0 4px 6px;font-size:10px;opacity:.55}
  #malus-dm .mdm-replay:hover{opacity:1}
  #malus-dm .mdm-entry p{margin:0 0 6px}#malus-dm .mdm-entry p:last-child{margin:0}
  #malus-dm.mdm-tutorial{border-color:#5a8a4a}#malus-dm.mdm-tutorial header{background:#1f2c1a}
  #malus-dm .mdm-dm{background:#3a3024}
  #malus-dm .mdm-opening{background:#3a3024;border-left:3px solid #c9a24a;font-style:italic}
  #malus-dm .mdm-player{background:#24303a;margin-left:40px}
  #malus-dm .mdm-roll{background:#2d3524;font-style:italic;margin-left:40px;font-size:13px}
  #malus-dm .mdm-error{background:#4a2020}
  #malus-dm .mdm-player.mdm-private{background:#2e2438;border-left:3px solid #8a6aa8}
  #malus-dm .mdm-note{background:none;color:#b8a8c8;font-style:italic;font-size:12px;padding:2px 8px}
  #malus-dm .mdm-private-on{background:#4a3a5a;color:#f0e0ff;border-color:#8a6aa8}
  #malus-dm textarea.mdm-private-ta{background:#ece2f4}
  #malus-dm .mdm-rulesbtn-on{background:#1f3a4a;color:#dff2ff;border-color:#5a8aa8}
  #malus-dm textarea.mdm-rulesq-ta{background:#e2eef4}
  #malus-dm .mdm-bugbtn-on{background:#4a2a1f;color:#ffe2d8;border-color:#a8644a}
  #malus-dm textarea.mdm-bug-ta{background:#f4e4dc}
  #malus-dm .mdm-npc{color:#f1d79a}
  #malus-dm .mdm-rules{display:block;color:#b8a98a;font-size:12px;font-family:monospace}
  #malus-dm .mdm-status{padding:2px 8px;font-size:12px;color:#b8a98a}
  #malus-dm .mdm-status.busy{color:#f1d79a}#malus-dm .mdm-status.err{color:#ff9a8a}
  #malus-dm .mdm-preset{display:flex;flex-direction:column;gap:3px;padding:4px 8px 0}
  .mdm-chat-preset{display:flex;flex-direction:column;gap:3px;margin-top:4px}
  .mdm-chat-preset button{background:#6b4a12;color:#ffe9b0;border:1px solid #c9a24a;font-weight:bold;line-height:24px;font-size:13px;text-align:left}
  #malus-dm .mdm-preset[hidden]{display:none}
  #malus-dm .mdm-preset button{background:#6b4a12;color:#ffe9b0;border:1px solid #c9a24a;font-weight:bold;line-height:24px;font-size:13px;text-align:left}
  #malus-dm .mdm-rolls{display:flex;flex-wrap:wrap;gap:3px;padding:4px 8px}
  #malus-dm .mdm-rolls button{flex:0 0 auto;width:auto;padding:0 6px;line-height:20px;font-size:12px}
  #malus-dm .mdm-rolls select{flex:1 1 90px;height:22px;font-size:12px}
  #malus-dm .mdm-rolls select.mdm-as{flex:1 1 100%;background:#24331f;color:#d8efc8;border-color:#5a8a4a}
  #malus-dm .mdm-rolls select[hidden]{display:none}
  #malus-dm .mdm-input{display:flex;gap:4px;padding:6px 8px 8px}
  #malus-dm textarea{flex:1;height:58px;resize:none;background:#f4ecd8;color:#191813;font-size:14px}
  #malus-dm .mdm-input button{flex:0 0 64px}
  #malus-dm.mdm-asstrip{height:auto;width:auto;min-width:300px;max-width:560px;resize:none}
  #malus-dm.mdm-asstrip .mdm-log,#malus-dm.mdm-asstrip .mdm-rolls,#malus-dm.mdm-asstrip .mdm-input{display:none}
  #malus-dm.mdm-asstrip .mdm-preset{padding:0 8px 6px}
  #malus-dm .mdm-stripbar{display:flex;align-items:center;gap:4px;padding:0 8px 6px}
  #malus-dm .mdm-stripbar select{flex:1 1 140px;height:22px;font-size:12px;background:#24331f;color:#d8efc8;border-color:#5a8a4a}
  #malus-dm .mdm-stripbar select[hidden]{display:none}
  #malus-dm .mdm-stripbar button{width:auto;flex:0 0 auto;padding:0 8px;line-height:22px;font-size:12px}
  #malus-dm .mdm-sound,#malus-dm .mdm-seat{padding:0 8px 6px;font-size:11px;color:#b8a98a}
  #malus-dm .mdm-sound[hidden],#malus-dm .mdm-seat[hidden]{display:none}
  #malus-dm-toggle{position:fixed;right:320px;bottom:12px;z-index:69;width:auto;padding:4px 10px;background:#2c241a;color:#f1d79a;border:1px solid #7a6440}
  `;
  document.head.appendChild(css);

  el = document.createElement("section");
  el.id = "malus-dm";
  el.innerHTML = `
    <header><h3>Talk to the DM</h3>
      ${game.user.isGM ? `<button class="mdm-alerts" title="Let the DM speak up by itself when something it was waiting for happens at the table, or a PC drops to 0 Wounds. Off: it still learns what happened, but only when someone types.">Alerts</button>` : ""}
      ${game.user.isGM ? `<button class="mdm-scribe">Scribe</button>` : ""}
      <button class="mdm-readybtn" hidden title="Ask everyone at the table whether they're ready (a popup with a soft chime; /ready <why> in the chat does the same)">Ready?</button>
      <button class="mdm-tonebtn" hidden title="A line of mood for the DM's story prompts until you clear it (players never see it)">Tone</button>
      <button class="mdm-mapbtn" title="Look at the map with the party on it: only on your screen, nothing is posted (/map in the chat does the same). Press again to go back.">Map</button>
      <button class="mdm-papersbtn" title="The papers your character holds and has read, and a letter of your own to write: only on your screen (/papers in the chat does the same)">Papers</button>
      <button class="mdm-replaylast" title="Hear the DM's last reply again (only you)">Replay</button>
      <button class="mdm-stopvoice" title="Stop the DM's voice on this computer">Hush</button>
      <button class="mdm-new" title="End this session and start a fresh one">New session</button>
      <button class="mdm-practicebtn" hidden title="A practice night (sandbox only): stand-ins on the practice logins play the sandbox DM until 150 DM turns, 07:00 or a player logging in, and a report waits in the morning. Press again to stop it.">Practice night</button>
      <button class="mdm-tutbtn" hidden title="The guided tutorial (sandbox only): start it, or end it with its report">Start tutorial</button>
      <button class="mdm-close" title="Hide (click Talk to the DM to bring it back)">–</button></header>
    <div class="mdm-log"></div>
    <div class="mdm-status">Connecting…</div>
    <div class="mdm-preset" hidden></div>
    <div class="mdm-rolls"></div>
    <div class="mdm-input">
      <textarea placeholder="What do you do? (Enter to send. Press Win+H to speak instead of typing.)"></textarea>
      <div style="display:flex;flex-direction:column;gap:3px;flex:0 0 64px">
        <button class="mdm-send">Send</button>
        <button class="mdm-private" title="Whisper this to the DM only: the other players won't see or hear it, and the DM answers you privately">Private</button>
        <button class="mdm-rulesbtn" title="Ask the rules clerk: only you see the answer, and it doesn't interrupt the game">Rules</button>
        <button class="mdm-bugbtn" title="Report something that went wrong">Bug</button>
        <button class="mdm-tastesbtn" title="What the DM knows you enjoy: only you and the DM see it, and you can change it (/tastes)">My tastes</button>
        <button class="mdm-begin" hidden>Begin</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  if (asStrip) {   // Build 2: the busy line, Begin, and on the GM login who has sound (Hush for everyone: the voice bar)
    el.classList.add("mdm-asstrip");
    const bar = document.createElement("div");
    bar.className = "mdm-stripbar";
    bar.appendChild(el.querySelector(".mdm-begin"));
    if (game.user.isGM && game.user.name !== "Claude") {
      const sound = document.createElement("div");
      sound.className = "mdm-sound";
      sound.hidden = true;
      el.querySelector(".mdm-status").after(bar, sound);
    } else {
      const seat = document.createElement("div");   // the owner's seat (#168): how the machine does
      seat.className = "mdm-seat";
      seat.hidden = true;
      el.querySelector(".mdm-status").after(bar, seat);
    }
  }

  const toggle = document.createElement("button");
  toggle.id = "malus-dm-toggle";
  toggle.textContent = "Talk to the DM";
  document.body.appendChild(toggle);
  const show = (on) => {
    el.classList.toggle("mdm-hidden", !on);
    toggle.hidden = on;
    try { localStorage.setItem("malus-dm-open", on ? "1" : "0"); } catch {}
  };
  toggle.onclick = () => show(true);
  el.querySelector(".mdm-close").onclick = () => show(false);
  let open = "1"; try { open = localStorage.getItem("malus-dm-open") ?? "1"; } catch {}
  show(open === "1");

  // quick rolls
  const rolls = el.querySelector(".mdm-rolls");
  const as = document.createElement("select");
  as.className = "mdm-as";
  as.title = "Which sandbox character the roll buttons and your messages are for";
  as.hidden = true;
  as.onchange = async () => {
    if (tutorialRunning()) {        // the tutorial: choosing claims it for this window (issue #101)
      if (as.value) ui.notifications.info(String(await pickFor(as.value)).split("\n")[0]);
      drawPicker();
      drawPending();
      return;
    }
    try { localStorage.setItem(PICK_KEY, as.value); } catch {}
    while (other.options.length > 1) other.remove(1);
    drawPending();
  };
  rolls.appendChild(as);
  for (const q of QUICK) {
    const b = document.createElement("button");
    b.textContent = q.label;
    b.title = q.weapon ? `Attack with ${q.weapon}` : `Roll ${q.skill}`;
    b.onclick = () => quickRoll(q);
    rolls.appendChild(b);
  }
  const other = document.createElement("select");
  other.className = "mdm-other";
  other.innerHTML = `<option value="">Other test…</option>`;
  other.onfocus = () => {
    const a = pc(); if (!a || other.options.length > 1) return;
    for (const s of a.items.filter((i) => i.type === "skill").map((i) => i.name).sort())
      other.add(new Option(s, s));
  };
  other.onchange = () => { if (other.value) quickRoll({ skill: other.value }); other.value = ""; };
  rolls.appendChild(other);
  if (asStrip) el.querySelector(".mdm-stripbar")?.prepend(as);   // the sandbox's "Playing as" stays on the strip

  // typing
  const ta = el.querySelector("textarea");
  const priv = el.querySelector(".mdm-private");
  const placeholder = ta.placeholder;
  let typer = null;                            // typing.js, started below
  const setPrivate = (on) => {
    if (on) typer?.stop();                     // a whisper is not a line for the table
    privateOn = on;
    priv.classList.toggle("mdm-private-on", on);
    ta.classList.toggle("mdm-private-ta", on);
    ta.placeholder = on ? "Whisper to the DM: only the DM sees this. (Enter to send; click Private again to talk to the table.)" : placeholder;
  };
  const rulesBtn = el.querySelector(".mdm-rulesbtn");
  let rulesOn = false;
  const setRules = (on) => {
    if (on) typer?.stop();
    rulesOn = on;
    rulesBtn.classList.toggle("mdm-rulesbtn-on", on);
    ta.classList.toggle("mdm-rulesq-ta", on);
    ta.placeholder = on ? "Ask the rules clerk a rules question. Only you see the answer, in the chat. (Enter to send; click Rules again to talk to the DM.)"
      : privateOn ? ta.placeholder : placeholder;
  };
  // Bug (2026-11-19): the next message is a bug report for the findings file (bug.js), never the DM
  const bugBtn = el.querySelector(".mdm-bugbtn");
  let bugOn = false;
  const setBug = (on) => {
    if (on) typer?.stop();
    bugOn = on;
    bugBtn.classList.toggle("mdm-bugbtn-on", on);
    ta.classList.toggle("mdm-bug-ta", on);
    ta.placeholder = on ? "What went wrong? It is saved for fixing with the time and the scene; the DM is not interrupted. (Enter to save; click Bug again to talk to the DM.)"
      : placeholder;
  };
  priv.onclick = () => { if (rulesOn) setRules(false); if (bugOn) setBug(false); setPrivate(!privateOn); ta.focus(); };
  rulesBtn.onclick = () => { if (privateOn) setPrivate(false); if (bugOn) setBug(false); setRules(!rulesOn); ta.focus(); };
  bugBtn.onclick = () => { if (privateOn) setPrivate(false); if (rulesOn) setRules(false); setBug(!bugOn); ta.focus(); };
  const tastesBtn = el.querySelector(".mdm-tastesbtn");   // what each player enjoys (tastes.js, #77)
  if (tastesBtn) tastesBtn.onclick = () => globalThis.MalusTastes?.open();
  el.querySelector(".mdm-papersbtn").onclick = () => { globalThis.MalusPapers?.papers()?.catch?.(() => {}); };   // /papers, and "Write a letter" (#183)
  // Map (2026-11-20, region travel): /map on this screen only; a second press is /map back (map-command.js)
  el.querySelector(".mdm-mapbtn").onclick = () => { globalThis.MalusMap?.toggle?.()?.catch?.(() => {}); };
  // who is typing (typing.js, #57): this login's PC, never what it types; the Claude login and a login with no PC in
  // this mode send nothing. Over the relay the table GM's window puts the socket's sender in user_id.
  const typingName = () => (pc()?.name ?? "").replace(/\s*\(Tutorial\)$/, "");
  typer = startTyping({
    send: (on) => api("/typing", { on, pc: typingName(), user: game.user.isGM ? typingName().split(/\s+/)[0] : game.user.name,
      user_id: game.user.id }).catch(() => {}),
    panelBox: ta, quiet: () => privateOn || rulesOn || bugOn, may: () => game.user.name !== "Claude" && !!pc(),
  });
  const go = () => {
    const t = ta.value; ta.value = "";
    typer.sent();
    if (bugOn) { if (t.trim()) { globalThis.MalusBug?.report(t); setBug(false); } return; }
    if (rulesOn) { if (t.trim()) { globalThis.MalusRules?.ask(t); setRules(false); } return; }
    if (privateOn) { send(t, "whisper"); setPrivate(false); } else send(t);     // private whispers work in the sandbox too
  };
  el.querySelector(".mdm-send").onclick = go;
  ta.addEventListener("keydown", (ev) => {
    ev.stopPropagation();                      // keep Foundry's keyboard shortcuts out of the text box
    if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); go(); }
  });
  el.querySelector(".mdm-begin").onclick = () => begin();
  el.querySelector(".mdm-replaylast").onclick = () => replayLast();
  // Alerts (DM Helper, GM login only): the switch lives in the bridge (watch-config.json)
  const readyBtn = el.querySelector(".mdm-readybtn");
  if (readyBtn) readyBtn.onclick = async () => { try { (await import("./ready.js")).startReady(""); } catch (e) { console.warn("Malus DM | ready check", e); } };
  // Tone (world cards #114 Build 2): the owner's mood line on the story DM's prompts, straight to the bridge (tone.js)
  const toneBtn = el.querySelector(".mdm-tonebtn");
  if (toneBtn) import("./tone.js").then((m) => m.initToneButton(toneBtn, { api: (p, body) => direct(p, body && { ...body, mode: mode() }), mode })).catch((e) => console.warn("Malus DM | tone", e));
  const alertsBtn = el.querySelector(".mdm-alerts");
  if (alertsBtn) alertsBtn.onclick = async () => {
    try { const r = await api("/alerts", { on: !alertsOn }); alertsOn = r?.alerts_on ?? !alertsOn; alertsLabel(); }
    catch { ui.notifications.warn("The DM isn't running. Use the Start Malus shortcut."); }
  };
  alertsLabel();
  const scribeBtn = el.querySelector(".mdm-scribe");
  if (scribeBtn) scribeBtn.onclick = async () => {
    try { const r = await api("/local", { on: !scribeOn }); scribeOn = r?.scribe_on ?? !scribeOn; localState = r?.local ?? localState; scribeLabel(); }
    catch { ui.notifications.warn("The DM isn't running. Use the Start Malus shortcut."); }
  };
  scribeLabel();
  // Hush: this computer's DM voice, and what plays through latest.json (the opening, the test line: one sound for the
  // whole table, so it stops for everyone, as it always has)
  el.querySelector(".mdm-stopvoice").onclick = () => { globalThis.MalusVoice?.hush?.(); api("/stop-voice", {}).catch(() => {}); };
  el.querySelector(".mdm-new").onclick = () => newSession();
  const tut = el.querySelector(".mdm-tutbtn");
  if (tut) tut.onclick = () => tutorialButton();
  const prac = el.querySelector(".mdm-practicebtn");
  if (prac) prac.onclick = () => practiceButton();

  // drag by the header
  const head = el.querySelector("header");
  head.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest("button")) return;
    const r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const move = (e) => { el.style.left = `${e.clientX - dx}px`; el.style.top = `${e.clientY - dy}px`; el.style.right = "auto"; el.style.bottom = "auto"; };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  });
}

// ---------- Foundry's regular chat <-> the DM (Dustin, 2026-11-15) ----------
// Foundry's normal chat is the OUT-OF-CHARACTER channel: table talk and rules questions.
// On the table GM's client only: anything a person types there goes to the DM marked
// "[OOC chat]" (sandbox or campaign, by the scene the writer is looking at). The DM answers
// OOC on "> (OOC)" lines; those answers are posted back in the chat (flagged so they're never
// sent back). Story replies stay in the panel, the in-character channel.
const strip = (html) => { const d = document.createElement("div"); d.innerHTML = String(html ?? ""); return d.textContent.replace(/\s+/g, " ").trim(); };

function initChatBridge() {
  Hooks.on("createChatMessage", (msg) => {
    try {
      if (!tableGM()) return;
      const f = msg.flags?.world ?? {};
      if (f.malusDM || f.malusWhisper || f.malusLine || f.malusSpend) return;   // the DM's own posts, private notes, a character's line (chat-lines.js), a spend's table line (options.js: its fact reaches the DM by itself)
      if (msg.whisper?.length || msg.blind) return;                 // whispers go through whispers.js
      if (msg.isRoll || msg.rolls?.length || msg.flags?.testData || msg.system?.testData) return;  // roll cards
      if (ownsCard(msg)) return;   // an attack's card while fights by code runs: the engine's line tells it (#103 A1)
      const author = msg.author ?? game.users.get(msg.user);
      if (!author || author.name === "Claude") return;
      const text = strip(msg.content);
      if (!text || text.length > 2000) return;
      const scene = game.scenes.get(author.viewedScene) ?? canvas?.scene;
      const m = scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign";
      const as = msg.speaker?.alias && msg.speaker.alias !== author.name ? ` as ${msg.speaker.alias}` : "";
      // a post no person typed (a module's weather, a result card) never wakes the DM: it rides in the digest (chat-kind.js)
      const machine = machinePost(msg, author) ? { machine: true, speaker: msg.speaker?.alias || author.name } : {};
      // kind "chat": the bridge sends questions and lines that name the DM on at once, and holds
      // the rest of the table talk for the DM Helper's next digest (bridge.py, watch.py)
      direct("/say", { mode: m, kind: "chat", chat: text, author: `${author.name}${as}`, user_id: author.id, ...machine,
        text: `[OOC chat] ${author.name}${as}: ${text}` }).catch((e) => console.warn("Malus DM | chat forward", e));
    } catch (e) { console.warn("Malus DM | chat forward", e); }
  });

  // post new DM replies into the chat
  // how far the table has posted: the next table's window goes on from there (#135)
  const place = { campaign: bookmark("OOC answers campaign"), tutorial: bookmark("OOC answers tutorial") };
  const pump = async () => {
    if (!tableGM()) return;
    for (const m of ["campaign", "tutorial"]) {
      try {
        const from = place[m].get(), st = await direct(repliesPath("ooc", m, from));
        if (!tableGM() || place[m].get() !== from) return;   // the table passed on while the bridge answered
        place[m].set(st.count);
        for (const e of newReplies(st, from)) {
          if (e.role !== "dm" || !e.text?.trim()) continue;
          // only the out-of-character answers go to the chat
          const ooc = e.text.split("\n").filter((l) => /^>\s*\(OOC\)/i.test(l.trim()))
            .map((l) => l.trim().replace(/^>\s*\(OOC\)\s*/i, "")).filter(Boolean);
          if (!ooc.length) continue;
          await ChatMessage.create({
            speaker: { alias: m === "tutorial" ? "The DM (Sandbox)" : "The DM (OOC)" },
            content: `<div class="malus-dm-chat">${ooc.map((l) => `<p>${render(l).replace(/^<p>|<\/p>$/g, "")}</p>`).join("")}</div>`,
            flags: { world: { malusDM: true } },
          });
        }
      } catch { /* bridge down: try again next time */ }
    }
  };
  setInterval(pump, 2000);
  const css = document.createElement("style");
  css.textContent = `.malus-dm-chat .mdm-rules{display:block;font-family:monospace;font-size:11px;opacity:.75}.malus-dm-chat .mdm-npc{color:#7a4a10}.malus-dm-chat p{margin:0 0 4px}`;
  document.head.appendChild(css);
}

// the Opposed Test a PC last rolled here (#90 Build 2): a Fortune reroll of it, half an hour at most, meets the same
// other side (its share of the offer is already marked rolled)
const lastAgainst = new Map();
function againAgainst(test) {
  const x = lastAgainst.get(test?.actor?.id);
  if (!x || Date.now() - x.at > 30 * 60000) return null;
  if (!norm(skillOf(test)).includes(norm(resolve(test.actor, x.offer.name).name ?? x.offer.name))) return null;
  const reroll = !!(test?.context?.fortuneUsedReroll || test?.context?.fortuneUsedAddSL || test?.context?.reroll);
  if (!reroll) lastAgainst.delete(test.actor.id);   // a fresh roll of that skill: the Opposed Test is behind it
  return reroll ? x.offer : null;
}

export function initPanel() {
  registerPanelOwner();
  initRelay();
  initChatBridge();
  build();
  // after build(): typing.js's chatMessage hook (in build) runs before the chat lines' one, which stops the message
  initChatLines({ pc, send, begin, newSession, mode });
  if (asStrip) Hooks.on("renderChatMessageHTML", (msg) => {   // the Roll buttons go on the DM's newest message
    if (msg?.flags?.world?.malusDM?.kind === "story") setTimeout(drawPending, 0);
  });
  patchSetup();
  patchRolls();
  poll();
  setInterval(poll, 1500);
  Hooks.on("canvasReady", () => poll());
  for (const h of ["createActor", "deleteActor", "updateActor"]) Hooks.on(h, () => { drawPicker(); drawTutorialButton(); });
  Hooks.on("canvasReady", () => drawTutorialButton());
  pendingScene = canvas?.scene?.id ?? null;                    // #116: a carried test ends with its map ...
  Hooks.on("canvasReady", () => dropCarried("scene"));
  Hooks.on("deleteActor", (a) => {   // a character gone or made new (a sandbox reset): what the DM asked of the old one is over (#232)
    if (a?.type !== "character" || isTutorialCopy(a) !== tutorial()) return;
    for (const t of pending) if (offerFor(t, a.name)) t.done = [...(t.done ?? []), firstName(a.name)];
    worldRolls = worldRolls.filter((w) => !nameMatches(w.who, a.name));
    drawPending();
  });
  for (const h of ["createCombat", "deleteCombat"]) Hooks.on(h, (c) => { if (fightHere(c)) dropCarried("fight"); });   // ... or a fight here
  Hooks.on("updateCombat", (c, ch) => { if (ch?.round === 1 && fightHere(c)) dropCarried("fight"); });
  drawTutorialButton();
  Hooks.on("malusFightOffers", () => drawPending());   // a Defend or Hit choice came or went (fight.js)
  Hooks.on("malusOwed", () => drawPending());           // an owed test came or went (tests.js)
  Hooks.on("malusMagicOffers", () => drawPending());    // a player's cast came to wait on them, or stopped (magic-pc.js, #93 Build 2a)
  for (const h of ["createItem", "updateItem", "deleteItem"]) Hooks.on(h, (it) => {   // an Extended Test of this PC's (#90 Build 2)
    try { if (it?.type === "extendedTest" && it.parent?.id === pc()?.id) drawPending(); } catch {}
  });
  // a foe targeted after a sheet attack at nobody (#170): that roll is the attack on it, unless the DM's line offers one
  Hooks.on("targetToken", (user) => { if (user?.id === game.user.id) targetsChanged((a) => pending.some((t) => t.on && offerFor(t, a.name))); });
  // Any test a character rolls on this client (panel button or character sheet) goes to the DM.
  Hooks.on("wfrp4e:rollTest", (test) => {
    try {
      if (test.actor?.type !== "character" || game.user.name === "Claude") return;   // only the player's own rolls
      if (isUnseen(test)) return;   // the DM's unseen roll (#90 Build 2): the Claude login's alone, no tip, no turn
      try { Hooks.callAll("malusRoll", { test, line: offerOf(pending, describe(test))?.line ?? "" }); } catch {}   // the tutorial's tips (tips.js)
      if (isTutorialCopy(test.actor) !== tutorial()) return;   // sandbox copies' rolls go to the sandbox DM, real ones to the campaign
      if (isRoundEndTest(test)) return byRule(test);   // a round end's own test (#75): the round's line tells the DM, no roll turn
      if (isEngineTest(test)) return byRule(test);     // an owed test (#90): the engine tells the DM its result in one line
      if (settledTest(test)) return;   // a spend after the hit landed: the engine gives it back and tells the DM (#105)
      // fights by code: the engine sends the whole result, so the roll alone doesn't go
      const engineHas = () => {
        const me = firstName(test.actor.name);
        for (const t of pending) if (t.on && offerFor(t, test.actor.name)) t.done = [...(t.done ?? []), me];
        pending = markRolled(pending, describe(test)).filter((t) => t.everyone || !t.on || (t.names ?? []).some((n) => !(t.done ?? []).includes(firstName(n))));
        drawPending();
      };
      // a check that fails never costs the player the roll: it goes to the DM like any other (practice night, 2027-01-01)
      const sure = (fn) => { try { return !!fn(); } catch (e) { console.warn("Malus DM | a check on a roll", e); return false; } };
      if (sure(() => isWhirl(test) && engineRunning())) return engineHas();   // the table's window tells the DM (fight-whirl.js)
      if (sure(() => engineTakes(test))) { anotherAttack(test); return engineHas(); }
      // a player's cast or channel (#93 Build 2a): the table's window tells the DM the whole of it in one turn
      if (sure(() => globalThis.MalusMagic?.takes?.(test))) return engineHas();
      if (sure(() => globalThis.MalusShip?.takes?.(test))) return;   // Fortune on a part of a Crew Test (ship.js, sailing #132)
      const text = describe(test);
      let fields = {};
      try {   // what the dice gave, for the roll desk (roll_desk.py); without them the roll goes to the DM as before
        fields = rollFields({ actor: test.actor.name, skill: skillOf(test), result: test.result, offer: offerOf(pending, text), allTests: critsAll(),
          reroll: !!(test.context?.fortuneUsedReroll || test.context?.fortuneUsedAddSL || test.context?.reroll) });
      } catch (e) { console.warn("Malus DM | roll fields", e); }
      // #90 Build 2: one of the DM's Extended Tests: its running total rides on the roll (the DM's turn, never the desk's)
      if (isExtended(test)) {
        extendedResult(test).then((x) => send(x ? `${text}\n${extendedText(x)}` : text, "roll", { ...fields, src: "extended" }))
          .catch((e) => { console.warn("Malus DM | Extended Test", e); send(text, "roll", fields); });
        return;
      }
      // #90 Build 2: a line "against <someone>'s <test>": the table GM's window rolls the other side and sends both; a
      // Fortune reroll of this side meets the same roll of the other
      const o = offerOf(pending, text);
      // #116: a roll the table's window sends for this one takes its button now, as its echo would (a test carried
      // past a reply to another player no longer goes with the next reply)
      const handedOff = () => { pending = markRolled(pending, text); drawPending(); };
      // #94: a Heal line "on <patient>": the table GM's window applies it and sends the roll with what it did
      const hl = globalThis.MalusSick?.healOffer?.(test, o, fields) ?? null;
      if (hl) {
        handedOff();
        globalThis.MalusSick.healRolled(test, hl.offer, { text, fields, reroll: hl.reroll })
          .then((r) => { if (r !== "taken") send(`${text} (Heal on ${hl.offer.heal.on}: the table's window did not take it, so apply it by hand.)`, "roll", fields); })
          .catch((e) => { console.warn("Malus DM | Heal", e); send(text, "roll", fields); });
        return;
      }
      // #131: a line "..., mending <vehicle>": the table GM's window mends it, and what it did rides on the roll
      const mend = globalThis.MalusVehicle?.mendRolled?.(test, o, fields) ?? null;
      if (mend) {
        handedOff();
        mend.then((line) => send(line ? `${text}\n${line}` : text, "roll", { ...fields, src: "mending" }))
          .catch((e) => { console.warn("Malus DM | mending", e); send(text, "roll", fields); });
        return;
      }
      const again = o?.against ? null : againAgainst(test);   // a Fortune reroll meets the same other side
      const opp = o?.against ? o : again;
      if (opp) {
        if (o?.against) lastAgainst.set(test.actor.id, { offer: o, at: Date.now() });
        handedOff();
        opposed(test, opp, { text, fields, reroll: !o || !!fields.reroll })
          .then((r) => { if (r !== "taken") send(`${text} (Against ${opp.against.target ?? `${opp.against.who}'s ${opp.against.test}`}: the table's window did not take it, so compare by hand.)`, "roll", fields); })
          .catch((e) => { console.warn("Malus DM | Opposed Test", e); send(text, "roll", fields); });
        return;
      }
      // an attack rolled from the sheet on the PC's own turn at no target (#88 Build 2): kept as the attack on the one
      // foe it could be at (the engine then tells its result), else it goes as ever with who could be meant
      const kept = sheetRoll(test);
      if (kept) {
        kept.then((r) => {
          if (r?.carried) return engineHas();
          if (r?.untold) {   // it was at nobody: the player is told too
            try { ui.notifications?.warn?.("Your attack had no target, so it has hit nobody yet. Point at the foe you meant and press T: this same roll becomes the attack on it."); } catch {}
          }
          return send(text + (r?.fact ?? ""), "roll", fields);
        })
          .catch((e) => { console.warn("Malus DM | sheet roll", e); send(text, "roll", fields); });
        return;
      }
      let alone = null;   // a Melee or Ranged Skill by itself in a fight: no attack, and both are told (#222)
      try { alone = o ? null : aloneSkill(test, skillOf(test)); } catch (e) { console.warn("Malus DM | a Skill alone", e); }
      if (alone) ui.notifications?.warn?.(alone.player);
      send(text + (alone?.fact ?? ""), "roll", fields);
    } catch (e) { console.warn("Malus DM | couldn't send roll", e); }
  });
  // for the PC step's test (dm-kit/build-test/roll-offers): feed made-up entries to the offer tracking, read the buttons
  globalThis.MalusOffers = {
    build: "roll-offers 2026-11-20",
    mending: "mending 2026-12-24",   // a line "..., mending <vehicle>": the table's window mends it, and says so on the roll (#131)
    rollDesk: "roll-desk 2026-11-25",   // the roll desk's fields (issue #54): what a roll of this text would send
    openTests: "open-tests 2026-12-19b",   // a called test keeps its button through a reply to another player (#116); "b": a roll handed to the table takes its button
    fields: (actor, skill, result, text) => rollFields({ actor, skill, result, offer: offerOf(pending, text), allTests: critsAll() }),
    describe: (test) => describe(test),   // the line the DM gets for a roll (dm-kit/build-test/difficulty: a double outside a fight)
    pc: () => pc()?.name ?? null,
    feed: (e) => { trackPending(e); return globalThis.MalusOffers.buttons(); },
    buttons: () => [...(el?.querySelectorAll(".mdm-preset button") ?? [])].map((b) => b.textContent.trim()),
    preset: (actorId, kind, name) => !!matchPending(game.actors.get(actorId), kind, name),
    clear: () => { pending = []; worldRolls = []; drawPending(); },
  };
  console.log("Malus DM | panel ready");
}
