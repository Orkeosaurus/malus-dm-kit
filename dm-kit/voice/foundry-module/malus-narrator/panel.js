// Malus Narrator: "Talk to the DM" panel.
// Talks to the Malus DM bridge (panel\bridge.py) on this PC, which runs Claude Code as the GM.
const BRIDGE = "http://127.0.0.1:30777";
import { setTimeout, setInterval, clearTimeout, clearInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { pcOf, pcNameOf, tutorialCopyOf, gmPCPlayerOnline, isPC } from "./party.js";
// Private messages to the DM stay with their sender (GM logins see them folded away): private.js
import { forViewer, stateForViewer } from "./private.js";
// Who a test the DM offers belongs to, and which roll answers it (offers.js)
import { norm, claim, offerFor, markRolled, paragraphOf, nameMatches, firstName, offerOf, rollFields } from "./offers.js";
// Table-chat posts no person typed (a module's weather, a result card) never wake the DM: chat-kind.js
import { machinePost } from "./chat-kind.js";
// What the speaker's PC can see, for the DM's "In view" block (issue #25 Build 3, view.js)
import { sightOf, attachView } from "./view.js";
// Fights by code (fight.js): the token an "Attack on <token>" offer is on, the Defend and Hit buttons, and which
// rolls the engine reports itself (those don't go to the DM a second time)
import { attackTarget, fightPart, preparePCAttack, clearStaleOppose, engineTakes, fightOffers } from "./fight.js";
import { isRoundEndTest } from "./round-end.js";
// Who is typing a line for the table, so the DM answers lines that come together in one turn (typing.js, #57)
import { startTyping, waitingLine } from "./typing.js";
// Which character this login plays comes from Foundry (party.js): its assigned character, else the
// character it owns; on the GM login, the "PC played from the GM login" setting.
const NO_PC = "This login has no character to roll for: give it one in User Configuration (or, on the GM login, set Malus Narrator > PC played from the GM login).";
// The player of the PC played from the GM window is on their own player login on this PC while
// the GM login stays open: the GM window keeps running the table but stays quiet, so the voice is heard once.
const gmWindowQuiet = () => game.user.isGM && game.user.name !== "Claude" && gmPCPlayerOnline();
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
const mode = () => (tutorial() ? "tutorial" : "campaign");

// The sandbox has a copy of each PC ("<PC> (Tutorial)", flag world.tutorialOf = the PC).
// A player with an assigned character plays that one's copy; the GM picks in "Playing as".
// a player only sees the sandbox characters they own (the GM sees them all)
const tutorialPCs = () => game.actors.filter((a) => isTutorialCopy(a) && (game.user.isGM || a.isOwner))
  .sort((a, b) => a.name.localeCompare(b.name));
const PICK_KEY = "malus-dm-tutorial-pc";
function tutorialPC() {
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
  sel.hidden = !tutorial() || list.length < 2 || own;
  const cur = tutorialPC()?.id;
  sel.innerHTML = list.map((a) => `<option value="${a.id}"${a.id === cur ? " selected" : ""}>Playing as ${esc(a.name.replace(/\s*\(Tutorial\)$/, ""))}</option>`).join("");
}

const pc = () => (tutorial() ? tutorialPC() : pcOf(game.user));
export const currentPC = () => pc();   // the character this login plays now (look.js)

// The bridge only listens on the GM's PC (127.0.0.1). Players on their own computers
// can't reach it, so their panel relays each call through Foundry's socket to
// the GM client on that PC, which makes the call and sends the answer back.
const RELAY = "module.malus-narrator";
let relayOnly = false;          // set once a direct call fails on a player's computer
const relayWaits = new Map();

async function direct(path, body) {
  // a line for the DM goes with what its speaker's PC can see, made here, in the window that reaches the bridge
  if (/^\/say(?![\w-])/.test(path) && body?.sight) body = await attachView(body);
  const r = await fetch(BRIDGE + path, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return r.json();
}

function relayed(path, body) {
  const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.find((u) => u.active && u.isGM);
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
  if (!relayOnly) {
    try { return await direct(path, body); }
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
      if (!/^\/(state|say|new|replay|stop-voice|play-beat|rules|bug|ready|typing)(?![\w-])/.test(q.path) || !game.users.get(q.from)) return;
      // a rules question, a bug report or a ready check answer: the sender is whoever sent it over the socket, never what the body says
      if (/^\/(rules|bug|ready)(?![\w-])/.test(q.path)) q.body = { ...(q.body ?? {}), user_id: q.from, user: game.users.get(q.from).name };
      // from a player's computer a ready check can only be answered (ready.js); the GM windows start and close it
      if (/^\/ready(?![\w-])/.test(q.path) && q.body.op !== "answer" && !game.users.get(q.from).isGM) return;
      // a private message to the DM is kept for its sender alone: the bridge records who sent it. The "In view"
      // block is made here from the sender's sight (direct), never taken ready-made from another window.
      if (/^\/say(?![\w-])/.test(q.path)) { const { view, ...body } = q.body ?? {}; q.body = { ...body, user_id: q.from }; }
      // who is typing (typing.js): the socket's sender too; a player's name is their login's (a GM login names its PC)
      if (/^\/typing(?![\w-])/.test(q.path)) {
        const u = game.users.get(q.from);
        q.body = { ...(q.body ?? {}), user_id: q.from, ...(u.isGM ? {} : { user: u.name }) };
      }
      let reply;
      try { reply = { result: await direct(q.path, q.body) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
      // the conversation as the asking player may see it: never another player's private message to the DM
      // (this answer goes out over the socket to every window, so it is filtered here, before it leaves)
      if (reply.result && /^\/state(?![\w-])/.test(q.path)) reply.result = stateForViewer(reply.result, game.users.get(q.from));
      game.socket.emit(RELAY, { malusApiReply: { id: q.id, to: q.from, ...reply } });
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
  count = 0;
  primed = false;
  vnClose();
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

// markdown for the first n beats of a DM reply (the log only shows what the dialogue box has reached)
const beatsText = (beats, n) => beats.slice(0, n).map((b) =>
  (b.speaker ? `{${b.speaker}} ${b.text}` : b.text) + (b.rules ? "\n" + b.rules.split("\n").map((r) => "> " + r).join("\n") : "")
).join("\n\n");

function fillEntry(div, e, upto) {
  div.innerHTML = render(upto === undefined || !e.beats ? e.text : beatsText(e.beats, upto));
  const b = document.createElement("button");
  b.className = "mdm-replay";
  b.title = "Replay this";
  b.innerHTML = '<i class="fas fa-play"></i>';
  b.onclick = () => replay(Number(div.dataset.index));
  div.prepend(b);
}

function addEntry(e, index) {
  const log = el.querySelector(".mdm-log");
  const div = document.createElement("div");
  div.className = `mdm-entry mdm-${e.role}`;
  div.dataset.index = index;
  if (e.role === "dm" || e.role === "opening") fillEntry(div, e);   // the session opening (bridge.py, opening.py): in the log, never the dialogue box
  else if (e.private && e.folded) {   // a GM login: another player's private message, folded away (private.js)
    div.classList.add("mdm-private");
    div.innerHTML = `<p class="mdm-w-folded"><i class="fas fa-eye-slash"></i> ${esc(e.who ? `${e.who}'s` : "A player's")} private message to the DM, hidden here so it stays a secret. <a>Show</a></p>`;
    div.querySelector("a").onclick = (ev) => { ev.preventDefault(); div.innerHTML = `<p><i class="fas fa-user-secret"></i> <i>(privately${e.who ? `, ${esc(e.who)}` : ""})</i> ${esc(e.text)}</p>`; };
  }
  else if (e.private) { div.classList.add("mdm-private"); div.innerHTML = `<p><i class="fas fa-user-secret"></i> <i>(privately)</i> ${esc(e.text)}</p>`; }
  else if (e.role === "note") div.innerHTML = `<p><i class="fas fa-user-secret"></i> ${esc(e.text)}</p>`;
  else div.innerHTML = `<p>${esc(e.text)}</p>`;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
  return div;
}

// ---------- the visual-novel dialogue box ----------
// A new DM reply is shown one beat (page) at a time; click the box to go on.
let vn = null, vnBox = null, typing = null, primed = false;
const vnOn = () => { try { return localStorage.getItem("malus-dm-vn") !== "0"; } catch { return true; } };
const drivesVoice = () => game.user.name !== "Claude" && !gmWindowQuiet();   // only the player's screen asks for audio

function vnShow() {
  const b = vn.e.beats[vn.i];
  vnBox.classList.remove("mdm-vn-hidden");
  vnBox.classList.toggle("mdm-vn-speech", !!b.speaker);
  vnBox.querySelector(".mdm-vn-name").textContent = b.speaker ?? "";
  vnBox.querySelector(".mdm-vn-rules").textContent = b.rules ?? "";
  vnBox.querySelector(".mdm-vn-count").textContent = `${vn.i + 1} / ${vn.e.beats.length}`;
  vnBox.querySelector(".mdm-vn-more").textContent = vn.i + 1 < vn.e.beats.length ? "▼" : "■";
  fillEntry(vn.div, vn.e, vn.i + 1);
  el.querySelector(".mdm-log").scrollTop = 1e9;
  // typewriter: click once to finish the line, again to go on
  const t = vnBox.querySelector(".mdm-vn-text");
  const full = b.text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1$2");
  clearInterval(typing);
  let n = 0;
  t.textContent = "";
  typing = setInterval(() => {
    n += 2;
    t.textContent = full.slice(0, n);
    if (n >= full.length) { clearInterval(typing); typing = null; }
  }, 30);
  vn.full = full;
}

function vnStart(e, index, div, voiceFirst = false) {
  if (!e.beats?.length) return;
  vn = { e, index, div, i: 0 };
  vnShow();   // the bridge already started beat 1's voice, except for a reply that follows an early beat
  if (voiceFirst && drivesVoice()) api("/play-beat", { index, beat: 0 }).catch(() => {});
}
// The rest of a reply whose story beat came first (bridge.py, "early beat") waits for the box.
let vnQueue = [];
function vnArrive(e, index, div) {
  if (e.follows && vn) return vnQueue.push({ e, index, div });
  vnStart(e, index, div, !!e.follows);
}

function vnNext() {
  if (!vn) return;
  if (typing) {   // finish the line first
    clearInterval(typing); typing = null;
    vnBox.querySelector(".mdm-vn-text").textContent = vn.full;
    return;
  }
  if (vn.i + 1 >= vn.e.beats.length) {
    vnClose();
    const q = vnQueue.shift();
    if (q) vnStart(q.e, q.index, q.div, true);
    return;
  }
  vn.i += 1;
  vnShow();
  if (drivesVoice()) api("/play-beat", { index: vn.index, beat: vn.i }).catch(() => {});
}

function vnClose(stopVoice = false) {
  clearInterval(typing); typing = null;
  if (stopVoice) vnQueue = [];   // Skip: the rest is in the log
  if (vn) fillEntry(vn.div, vn.e);
  vn = null;
  vnBox?.classList.add("mdm-vn-hidden");
  if (stopVoice) api("/stop-voice", {}).catch(() => {});
}

function buildVN() {
  vnBox = document.createElement("section");
  vnBox.id = "malus-vn";
  vnBox.className = "mdm-vn-hidden";
  vnBox.innerHTML = `
    <div class="mdm-vn-name"></div>
    <div class="mdm-vn-text"></div>
    <div class="mdm-vn-rules"></div>
    <footer><span class="mdm-vn-count"></span>
      <button class="mdm-vn-again" title="Say this page again"><i class="fas fa-rotate-left"></i></button>
      <button class="mdm-vn-skip" title="Show the whole reply in the log and close the box">Skip</button>
      <span class="mdm-vn-more">▼</span></footer>`;
  document.body.appendChild(vnBox);
  vnBox.addEventListener("click", (ev) => { if (!ev.target.closest("button")) vnNext(); });
  vnBox.querySelector(".mdm-vn-skip").onclick = () => vnClose(true);
  vnBox.querySelector(".mdm-vn-again").onclick = () => {
    if (vn) api("/play-beat", { index: vn.index, beat: vn.i }).catch(() => {});
  };
  // Enter or Space continues while you aren't typing somewhere
  document.addEventListener("keydown", (ev) => {
    if (!vn || ev.repeat || !(ev.key === " " || ev.key === "Enter")) return;
    if (ev.target.closest?.("input, textarea, select, [contenteditable]")) return;
    ev.preventDefault(); ev.stopPropagation();
    vnNext();
  }, true);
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
  try {
    const asked = shownMode;
    const st = await api(`/state?since=${count}&mode=${asked}`);
    if (asked !== mode()) { polling = false; return; }   // scene changed mid-request
    if (online === false || st.count < count) {   // reconnected or new session: redraw everything
      el.querySelector(".mdm-log").innerHTML = ""; count = 0; online = true; primed = false; polling = false; return poll();
    }
    online = true;
    forViewer(st.history, game.user).forEach((e, i) => {
      if (e.role === "hidden") return;            // another player's private message (private.js): not here
      const div = addEntry(e, count + i);
      trackPending(e);
      // a reply arriving now (not one loaded when the page opened) goes through the dialogue box
      if (primed && e.role === "dm" && vnOn()) vnArrive(e, count + i, div);
    });
    count = st.count;
    primed = true;
    if (typeof st.alerts_on === "boolean" && st.alerts_on !== alertsOn) { alertsOn = st.alerts_on; alertsLabel(); }
    if (typeof st.scribe_on === "boolean" && (st.scribe_on !== scribeOn || st.local?.state !== localState.state || st.local?.reason !== localState.reason)) {
      scribeOn = st.scribe_on; localState = st.local ?? localState; scribeLabel();
    }
    el.querySelector(".mdm-begin").hidden = count > 0;
    tableChip(st.table?.state);
    Hooks.callAll("malusState", st);   // the ready check (ready.js) reads its part of the state
    // lines held for another player still typing (gather.py, #57): "The DM is waiting for Riki to finish typing…"
    const waiting = !st.busy && st.waiting ? (waitingLine(st.waiting, game.user.id) ?? "thinking") : null;
    setStatus(st.busy ? `The DM is ${st.status}…` : waiting ? `The DM is ${waiting}…` : "Your move.", st.busy || waiting ? "busy" : "");
  } catch {
    if (online !== false) setStatus(game.user.isGM ? "Can't reach the DM. Start it with the Start Malus shortcut."
      : "Can't reach the DM. It runs on the GM's PC: the GM needs Foundry open with the DM started.", "err");
    online = false;
  }
  polling = false;
}

async function replay(index) {
  try { await api("/replay", index === undefined ? {} : { index }); }
  catch { ui.notifications.warn("The DM isn't running. Use the Start Malus shortcut."); }
}

let privateOn = false;   // the Private button: the next message goes to the DM only
async function send(text, kind = "player", more = {}) {   // more: a roll's fields for the roll desk (offers.js rollFields)
  text = text.trim();
  if (!text) return;
  if (vn && kind === "player") vnClose();   // answering mid-reply: show the rest in the log
  const extra = kind === "whisper" ? { from: `${game.user.name} (${pcNameOf(game.user)})`, pc: pcNameOf(game.user), in_log: true,
    user_id: game.user.id } : kind === "player" || kind === "roll" ? { user_id: game.user.id } : {};   // user_id: only its sender's panel
  // shows a whisper (private.js); a typed line's sender is who the gatekeeper answers (gate.py). Over the relay the
  // table GM's window puts the socket's sender here, never what the body says.
  // say who is acting (sandbox and campaign alike, 2026-11-20): the DM gets one stream from every login
  if (kind === "player" && !/^Let's begin/.test(text) && (tutorial() || pc())) {
    const who = (pc()?.name ?? game.user.name).replace(/\s*\(Tutorial\)$/, "");
    text = `[As ${who}${game.user.isGM ? "" : `, played by ${game.user.name}`}] ${text}`;
  }
  const sight = kind === "player" || kind === "whisper" ? sightOf(pc()) : null;   // what this PC can see (view.js)
  try { await api("/say", { ...more, text, kind, story_box: vnOn(), ...extra, ...(sight ? { sight } : {}) }); poll(); }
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

function describe(test) {
  const r = test.result ?? {};
  const name = test.actor?.name?.split(" ")[0] ?? "Someone";
  const title = test.context?.title ?? test.item?.name ?? "a test";
  const sl = Number(r.SL);
  const slText = /^[+-]/.test(String(r.SL)) ? r.SL : `${sl >= 0 ? "+" : ""}${r.SL}`;
  let s = `${name} rolled ${title}: ${r.roll} against ${r.target}, ${slText} SL, ${r.description ?? r.outcome}.`;
  const pd = test.preData ?? test.data?.preData;
  const dk = Object.entries(game.wfrp4e?.config?.difficultyModifiers ?? {}).find(([, v]) => v === pd?.testDifficulty)?.[0];
  if (pd && (dk || pd.testModifier)) s += ` (set at ${DIFF_LABEL[dk] ?? "Challenging +0"}${pd.testModifier ? `, ${pd.testModifier > 0 ? "+" : ""}${pd.testModifier}` : ""})`;
  if (r.critical) s += " Critical!";
  if (r.fumble) s += " Fumble!";
  if (r.damage !== undefined && r.outcome === "success") s += ` Damage ${r.damage}.`;
  if (r.hitloc?.description) s += ` Hit location: ${r.hitloc.description}.`;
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
const pcNames = () => game.actors.filter((a) => a.type === "character" && isPC(a) && isTutorialCopy(a) === tutorial())
  .map((a) => a.name.replace(/\s*\(Tutorial\)$/, ""));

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
    for (let p of parts) {
      p = p.replace(/[−–]/g, "-").trim();
      const fp = t.on ? fightPart(p) : null;   // defend: <skill> (the engine reads it), free, charge
      if (fp) { Object.assign(t, fp); continue; }
      const d = Object.keys(DIFFICULTY).sort((a, b) => b.length - a.length).find((k) => p.toLowerCase().startsWith(k));
      let mm;
      if (d) t.difficulty = DIFFICULTY[d];
      else if ((mm = p.match(/^([+-]\s*\d+)\s*SB\b\s*(.*)$/i))) { t.successBonus = (t.successBonus ?? 0) + Number(mm[1].replace(/\s/g, "")); if (mm[2]) t.notes.push(mm[2]); }
      else if ((mm = p.match(/^([+-]\s*\d+)\s*SL\b\s*(.*)$/i))) { t.slBonus += Number(mm[1].replace(/\s/g, "")); if (mm[2]) t.notes.push(mm[2]); }
      else if ((mm = p.match(/^([+-]\s*\d+)\s*(.*)$/))) { t.modifier += Number(mm[1].replace(/\s/g, "")); if (mm[2]) t.notes.push(mm[2]); }
      else if (p) t.notes.push(p);
    }
    out.push(claim(t, paragraphOf(lines, i), pcNames()));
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
  const plain = String(text ?? "").replace(/[*_]/g, "").replace(/[\u2212\u2013]/g, "-");
  if (!/\b(test|roll|click)/i.test(plain)) return [];
  const names = [...new Set([...a.items.filter((i) => i.type === "skill").map((i) => i.name),
    ...Object.keys(CHARS).filter((k) => k.length > 2).map((k) => k[0].toUpperCase() + k.slice(1))])]
    .sort((x, y) => y.length - x.length);
  const esc2 = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameRe = new RegExp("\\b(" + names.map(esc2).join("|") + ")\\b", "gi");
  const diffRe = /\b(very easy|very hard|easy|average|challenging|difficult|hard)\b(\s*\(\s*[+-]\s*\d+\s*\))?/gi;
  let best = null;
  for (const para of plain.split(/\n\s*\n/)) {
    const ns = [...para.matchAll(nameRe)], ds = [...para.matchAll(diffRe)];
    for (const d of ds) for (const n of ns) {
      const gap = Math.abs(d.index - n.index);
      if (gap > 70) continue;
      if (!d[2] && !/\btest\b/i.test(para.slice(Math.min(d.index, n.index), Math.max(d.index, n.index) + n[0].length + 12))) continue;
      if (!best || gap <= best.gap) best = { gap, para, name: names.find((x) => x.toLowerCase() === n[1].toLowerCase()), diff: d[1].toLowerCase() };
    }
  }
  return best ? [claim({ who: "", name: best.name, difficulty: DIFFICULTY[best.diff], modifier: 0, slBonus: 0, notes: ["read from the DM's words"] },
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
  if (t.charge) s += ", charging (+1 Advantage)";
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
  const skills = actor.items.filter((i) => i.type === "skill");
  const sk = skills.find((i) => norm(i.name) === n) ?? skills.find((i) => norm(i.name).startsWith(n + " ("));
  return { kind: "skill", name: sk?.name ?? name };
}

// the pending DM test, if any, that a roll of this kind and name is
// The GM login may roll a named offer from that PC's own sheet and gets the DM's settings too.
function matchPending(actor, kind, name) {
  if (!actor) return null;
  const mine = actor.id === pc()?.id;
  if (!mine && !(game.user.isGM && isPC(actor) && isTutorialCopy(actor) === tutorial())) return null;
  const n = norm(name);
  return pending.find((t) => {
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
      let t = null;
      try {
        t = context?.malusPreset ?? matchPending(this, kind, nameOf(what));
        if (t) {
          const f = context.fields ?? {};
          context = { ...context, fields: { ...f, difficulty: t.difficulty, modifier: (Number(f.modifier) || 0) + t.modifier,
            ...(t.slBonus ? { slBonus: t.slBonus } : {}), ...(t.successBonus ? { successBonus: t.successBonus } : {}) } };
          delete context.malusPreset;
        }
      } catch (e) { console.warn("Malus DM | preset failed", e); }
      // fights by code: an "Attack on <token>" offer gets its target and what the rules add (fight.js), and a
      // flag left by a finished attack is cleared first, or the system would take this roll as a defence
      if (!(t?.on && kind === "weapon") && !this.flags?.oppose) return orig.call(this, what, context, options);
      return (async () => {
        let ups = 0;
        try {
          if (t?.on && kind === "weapon") {
            const button = !!context.malusButton;
            delete context.malusButton;
            const prep = await preparePCAttack(this, what, t.on, { free: !!t.free, charge: !!t.charge, button });
            if (prep.why) { ui.notifications.warn(prep.why); if (button) return null; }
            ups = prep.ups ?? 0;
            if (prep.targets) context = { ...context, targets: prep.targets };
            if (prep.modifier) context = { ...context, fields: { ...(context.fields ?? {}), modifier: (Number(context.fields?.modifier) || 0) + prep.modifier } };
          } else await clearStaleOppose(this);
        } catch (e) { console.warn("Malus DM | fight setup failed", e); }
        const test = await orig.call(this, what, context, options);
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

async function rollPreset(t) {
  const actor = pc();
  if (!actor) return ui.notifications.warn(NO_PC);
  const r = resolve(actor, t.name);
  const context = { malusPreset: t, skipDialog: true, malusButton: true };
  try {
    let test;
    if (r.kind === "weapon") {
      if (!r.item) return ui.notifications.warn("No weapon to attack with.");
      test = await actor.setupWeapon(r.item, context);
    } else if (r.kind === "characteristic") test = await actor.setupCharacteristic(r.key, context);
    else test = await actor.setupSkill(r.name, context);
    await test?.roll();   // the wfrp4e:rollTest hook sends the result to the DM
  } catch (err) { if (err) console.warn("Malus DM | preset roll failed", err); }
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

function drawPending() {
  const box = el?.querySelector(".mdm-preset");
  if (!box) return;
  box.innerHTML = "";
  const mine = pending.filter(forMe);
  const rolls = worldRolls.filter((w) => { const a = pc(); return !!a && nameMatches(w.who, a.name); });
  let fights = [];
  try { fights = fightOffers(); } catch (e) { console.warn("Malus DM | fight buttons", e); }
  box.hidden = !mine.length && !rolls.length && !fights.length;
  for (const f of fights) {   // fights by code: Defend with ..., Hit: take it now, Deflect it
    const b = document.createElement("button");
    b.innerHTML = `<i class="fas fa-shield-alt"></i> ${esc(f.label)}`;
    b.title = f.title;
    b.onclick = async () => { try { await f.run(); } catch (e) { console.warn("Malus DM | fight button", e); } drawPending(); };
    box.appendChild(b);
  }
  for (const w of rolls) {
    const b = document.createElement("button");
    b.innerHTML = `<i class="fas fa-dice"></i> Roll ${esc(w.formula)} for ${esc(w.label)}`;
    b.title = "The DM asked you to roll this for the world. The die is shown to everyone.";
    b.onclick = () => rollWorld(w);
    box.appendChild(b);
  }
  for (const t of mine) {
    const b = document.createElement("button");
    b.innerHTML = `<i class="fas fa-dice-d20"></i> Roll ${esc(presetLabel(t))}`;
    b.title = "The DM set this test" + (t.notes.length ? ` (${t.notes.join("; ")})` : "") + ". Click to roll it.";
    b.onclick = () => rollPreset(t);
    box.appendChild(b);
  }
}

// keep the pending list in step with the conversation: a DM reply sets it, rolling one clears it
function trackPending(e) {
  if (e.role === "dm" && e.desk === "roll") return;   // the roll desk's telling asks for nothing: other PCs keep their buttons
  if (e.role === "dm") {   // the rest of a reply after its early beat adds to the buttons instead of replacing them
    const t = parseTests(e.text), w = parseWorldRolls(e.text);
    pending = e.follows ? [...pending, ...t] : t;
    worldRolls = e.follows ? [...worldRolls, ...w] : w;
  }
  else if (e.role === "roll") {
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
  #malus-vn{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);width:min(780px,calc(100vw - 680px));min-width:420px;
    z-index:75;background:linear-gradient(#1d1a16f5,#14110ef5);color:#f2e8d0;border:2px solid #a8864e;border-radius:10px;
    box-shadow:0 6px 28px #000c;padding:18px 22px 10px;cursor:pointer;font-family:var(--font-body, serif);user-select:none}
  #malus-vn.mdm-vn-hidden{display:none}
  #malus-vn .mdm-vn-name{position:absolute;top:-15px;left:18px;padding:2px 14px;background:#4a3a22;border:2px solid #a8864e;
    border-radius:6px;color:#f1d79a;font-weight:bold;font-size:15px;display:none}
  #malus-vn.mdm-vn-speech .mdm-vn-name{display:block}
  #malus-vn .mdm-vn-text{font-size:19px;line-height:1.45;min-height:56px;white-space:pre-wrap}
  #malus-vn.mdm-vn-speech .mdm-vn-text{color:#fff4d6}
  #malus-vn .mdm-vn-rules{font-family:monospace;font-size:12px;color:#b8a98a;white-space:pre-wrap;margin-top:6px}
  #malus-vn .mdm-vn-rules:empty{display:none}
  #malus-vn footer{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;color:#b8a98a}
  #malus-vn footer .mdm-vn-count{flex:1}
  #malus-vn footer button{flex:0 0 auto;width:auto;padding:0 8px;line-height:20px;font-size:12px}
  #malus-vn .mdm-vn-more{color:#f1d79a;font-size:14px;animation:mdmBob 1s infinite}
  @keyframes mdmBob{50%{transform:translateY(3px)}}
  #malus-dm-toggle{position:fixed;right:320px;bottom:12px;z-index:69;width:auto;padding:4px 10px;background:#2c241a;color:#f1d79a;border:1px solid #7a6440}
  `;
  document.head.appendChild(css);

  el = document.createElement("section");
  el.id = "malus-dm";
  el.innerHTML = `
    <header><h3>Talk to the DM</h3>
      <button class="mdm-vntoggle" title="Show new replies a page at a time in a dialogue box">Story box</button>
      ${game.user.isGM ? `<button class="mdm-alerts" title="Let the DM speak up by itself when something it was waiting for happens at the table, or a PC drops to 0 Wounds. Off: it still learns what happened, but only when someone types.">Alerts</button>` : ""}
      ${game.user.isGM ? `<button class="mdm-scribe">Scribe</button>` : ""}
      ${game.user.isGM && game.user.name !== "Claude" ? `<button class="mdm-readybtn" title="Ask everyone at the table whether they're ready (a popup with a soft chime; /ready <why> in the chat does the same)">Ready?</button>` : ""}
      <button class="mdm-mapbtn" title="Look at the map with the party on it: only on your screen, nothing is posted (/map in the chat does the same). Press again to go back.">Map</button>
      <button class="mdm-replaylast" title="Replay the DM's last reply">Replay</button>
      <button class="mdm-stopvoice" title="Stop the narrator voice">Hush</button>
      <button class="mdm-new" title="End this session and start a fresh one">New session</button>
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
        <button class="mdm-begin" hidden>Begin</button>
      </div>
    </div>`;
  document.body.appendChild(el);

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
  as.onchange = () => {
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
  el.querySelector(".mdm-begin").onclick = () => {
    if (game.paused && game.user.isGM) game.togglePause(false, { broadcast: true });   // Begin unpauses the table
    send(tutorial() ? "Let's begin the sandbox." : "Let's begin the session.");
  };
  el.querySelector(".mdm-replaylast").onclick = () => replay();
  const vnBtn = el.querySelector(".mdm-vntoggle");
  const vnLabel = () => { vnBtn.textContent = vnOn() ? "Story box: on" : "Story box: off"; };
  vnBtn.onclick = () => {
    try { localStorage.setItem("malus-dm-vn", vnOn() ? "0" : "1"); } catch {}
    if (!vnOn()) vnClose();
    vnLabel();
  };
  vnLabel();
  // Alerts (DM Helper, GM login only): the switch lives in the bridge (watch-config.json)
  const readyBtn = el.querySelector(".mdm-readybtn");
  if (readyBtn) readyBtn.onclick = async () => { try { (await import("./ready.js")).startReady(""); } catch (e) { console.warn("Malus DM | ready check", e); } };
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
  buildVN();
  el.querySelector(".mdm-stopvoice").onclick = () => api("/stop-voice", {}).catch(() => {});
  el.querySelector(".mdm-new").onclick = async () => {
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "New session" },
      content: tutorial()
        ? "<p>Start the sandbox conversation over? The sandbox's maps and state stay as they are (ask the DM to reset for that).</p>"
        : "<p>End this DM session and start a fresh one? Ask the DM to update the campaign log first if you haven't.</p>",
    });
    if (ok) { await api("/new", {}).catch(() => {}); el.querySelector(".mdm-log").innerHTML = ""; count = 0; poll(); }
  };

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
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const strip = (html) => { const d = document.createElement("div"); d.innerHTML = String(html ?? ""); return d.textContent.replace(/\s+/g, " ").trim(); };

function initChatBridge() {
  Hooks.on("createChatMessage", (msg) => {
    try {
      if (!tableGM()) return;
      const f = msg.flags?.world ?? {};
      if (f.malusDM || f.malusWhisper) return;                     // the DM's own posts, private notes
      if (msg.whisper?.length || msg.blind) return;                 // whispers go through whispers.js
      if (msg.isRoll || msg.rolls?.length || msg.flags?.testData || msg.system?.testData) return;  // roll cards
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
      direct("/say", { mode: m, kind: "chat", story_box: true, chat: text, author: `${author.name}${as}`, user_id: author.id, ...machine,
        text: `[OOC chat] ${author.name}${as}: ${text}` }).catch((e) => console.warn("Malus DM | chat forward", e));
    } catch (e) { console.warn("Malus DM | chat forward", e); }
  });

  // post new DM replies into the chat
  const seen = {};
  const pump = async () => {
    if (!tableGM()) return;
    for (const m of ["campaign", "tutorial"]) {
      try {
        if (seen[m] === undefined) { seen[m] = (await direct(`/state?since=999999&mode=${m}`)).count; continue; }
        const st = await direct(`/state?since=${seen[m]}&mode=${m}`);
        if (st.count < seen[m]) { seen[m] = st.count; continue; }   // new session
        for (const e of st.history) {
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
        seen[m] = st.count;
      } catch { /* bridge down: try again next time */ }
    }
  };
  setInterval(pump, 2000);
  const css = document.createElement("style");
  css.textContent = `.malus-dm-chat .mdm-rules{display:block;font-family:monospace;font-size:11px;opacity:.75}.malus-dm-chat .mdm-npc{color:#7a4a10}.malus-dm-chat p{margin:0 0 4px}`;
  document.head.appendChild(css);
}

export function initPanel() {
  initRelay();
  initChatBridge();
  build();
  patchSetup();
  poll();
  setInterval(poll, 1500);
  Hooks.on("canvasReady", () => poll());
  for (const h of ["createActor", "deleteActor", "updateActor"]) Hooks.on(h, () => drawPicker());
  Hooks.on("malusFightOffers", () => drawPending());   // a Defend or Hit choice came or went (fight.js)
  // Any test a character rolls on this client (panel button or character sheet) goes to the DM.
  Hooks.on("wfrp4e:rollTest", (test) => {
    try {
      if (test.actor?.type !== "character" || game.user.name === "Claude") return;   // only the player's own rolls
      if (isTutorialCopy(test.actor) !== tutorial()) return;   // sandbox copies' rolls go to the sandbox DM, real ones to the campaign
      if (isRoundEndTest(test)) return;   // a round end's own test (#75): the round's line tells the DM, no roll turn
      if (engineTakes(test)) {   // fights by code: the engine sends the whole result, so the roll alone doesn't go
        const me = firstName(test.actor.name);
        for (const t of pending) if (t.on && offerFor(t, test.actor.name)) t.done = [...(t.done ?? []), me];
        pending = markRolled(pending, describe(test)).filter((t) => t.everyone || !t.on || (t.names ?? []).some((n) => !(t.done ?? []).includes(firstName(n))));
        drawPending();
        return;
      }
      const text = describe(test);
      let fields = {};
      try {   // what the dice gave, for the roll desk (roll_desk.py); without them the roll goes to the DM as before
        fields = rollFields({ actor: test.actor.name, skill: skillOf(test), result: test.result, offer: offerOf(pending, text),
          reroll: !!(test.context?.fortuneUsedReroll || test.context?.fortuneUsedAddSL || test.context?.reroll) });
      } catch (e) { console.warn("Malus DM | roll fields", e); }
      send(text, "roll", fields);
    } catch (e) { console.warn("Malus DM | couldn't send roll", e); }
  });
  // for the PC step's test (dm-kit/build-test/roll-offers): feed made-up entries to the offer tracking, read the buttons
  globalThis.MalusOffers = {
    build: "roll-offers 2026-11-20",
    rollDesk: "roll-desk 2026-11-25",   // the roll desk's fields (issue #54): what a roll of this text would send
    fields: (actor, skill, result, text) => rollFields({ actor, skill, result, offer: offerOf(pending, text) }),
    pc: () => pc()?.name ?? null,
    feed: (e) => { trackPending(e); return globalThis.MalusOffers.buttons(); },
    buttons: () => [...(el?.querySelectorAll(".mdm-preset button") ?? [])].map((b) => b.textContent.trim()),
    preset: (actorId, kind, name) => !!matchPending(game.actors.get(actorId), kind, name),
    clear: () => { pending = []; worldRolls = []; drawPending(); },
  };
  console.log("Malus DM | panel ready");
}
