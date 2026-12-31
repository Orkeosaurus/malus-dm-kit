// Malus Narrator: the ready check (thread "Add ready checks and emotes, fix roll claiming", 2026-11-20; brief
// project-files/briefs/ready-check-bubbles-rolls.md part A; Dustin's answers: all recommended).
// The DM starts one with "> Table: ready check[: why]" in a reply (bridge.py, ready.py); the game's owner starts
// one with the panel's "Ready?" button or "/ready <why>" in the chat, from the GM login or the owner's seat (#168). Every login that plays a PC then gets a popup
// of its own (never inside the panel, so it works with the panel closed): the reason, "Ready" and "Give me a
// minute", who has answered, and one soft chime. It closes for everyone when all are ready, or when the owner presses
// "Start anyway". The table's GM window (the GM login, else the hidden Claude login) tells the bridge who is
// expected: the logged-in players who play a PC, and the GM login when it plays one and that PC's player is away.
// The bridge's /state carries the check; the panel's poll hands it here (Hooks "malusState").
// Test: tools/test/ready.test.mjs; in Foundry dm-kit/build-test/ready-check/test-ready-check.mjs.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { api, direct, mode } from "./panel.js";
import { ownerAct, ownerDo } from "./owner.js";   // from the owner's seat it goes to the table's window (#168)
import { pcOf, pcNameOf, gmPC, gmPCPlayerOnline, isPC, inGame, isTutorialCopy, tutorialRunning, claimedCopies, ownerHere } from "./party.js";
import * as TE from "./tests-engine.js";   // Fortune at a session's start (issue #90): the sums and the line
import { bookOf, readBook, OWED } from "./grudges-engine.js";   // what a dwarf's extra Grudges cost of it

const CHIME = "sounds/notify.wav";
const RX = /^\/ready\b\s*/i;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- pure parts (tested in tools/test/ready.test.mjs) ----------
// Who should answer: users is [{id, name, active, isGM, plays}] where plays = the login plays a PC now.
export function expectedPeople(users) {
  return (users ?? []).filter((u) => u.active && u.name !== "Claude" && u.plays).map((u) => ({ id: u.id, name: u.name }));
}

// me: {id, name, plays, owner}: owner, the game's owner is at this login now (party.js ownerHere).
// What this login shows for a check: null (nothing) or {title, reason, rows, mine, canAnswer, canStart, closed}.
export function viewFor(ready, me) {
  if (!ready || me?.name === "Claude") return null;
  const expected = ready.expected ?? [];
  const isExpected = expected.some((p) => p.id === me.id);
  if (!isExpected && !me.owner && !me.plays) return null;
  const answers = ready.answers ?? {};
  const rows = expected.map((p) => ({ name: p.name, state: answers[p.id]?.answer ?? "waiting" }));
  for (const [id, a] of Object.entries(answers)) if (!expected.some((p) => p.id === id)) rows.push({ name: a.name, state: a.answer });
  return {
    id: ready.id, open: !!ready.open, closed: ready.closed ?? null,
    title: ready.open ? "Ready?" : ready.closed === "ready" ? "Everyone's ready" : "Starting",
    reason: ready.reason || "", rows, mine: answers[me.id]?.answer ?? null,
    canAnswer: !!ready.open && (isExpected || me.plays), canStart: !!ready.open && !!me.owner,
  };
}

// ---------- in Foundry ----------
const plays = (u) => {
  if (!u || u.name === "Claude") return false;
  if (!u.isGM) return !!pcOf(u);
  return !!gmPC() && !gmPCPlayerOnline();     // the GM window plays a PC only while that PC's player is away
};
const meNow = () => ({ id: game.user.id, name: game.user.name, owner: ownerHere(game.user), plays: plays(game.user) });

let box = null, shownId = null, chimed = new Set(), lastExpect = { id: null, key: "", t: 0 }, hideTimer = null;

function chime() {
  try {
    const H = foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
    H?.play({ src: CHIME, volume: 0.5, autoplay: true, loop: false, channel: "interface" }, false);
  } catch (e) { console.warn("Malus DM | ready check chime failed", e); }
}

function build() {
  const css = document.createElement("style");
  css.textContent = `
  #malus-ready{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:1000;width:340px;padding:14px 16px 12px;
    background:#1d1a16f5;color:#eadfc8;border:2px solid #c9a24a;border-radius:10px;box-shadow:0 6px 30px #000c;font-family:var(--font-body, serif)}
  #malus-ready[hidden]{display:none}
  #malus-ready h2{margin:0 0 4px;border:none;color:#f1d79a;font-size:22px;text-align:center}
  #malus-ready .mr-reason{margin:0 0 10px;text-align:center;font-style:italic}
  #malus-ready .mr-buttons{display:flex;gap:8px;margin-bottom:10px}
  #malus-ready .mr-buttons button{flex:1;line-height:30px;font-size:15px}
  #malus-ready button.mr-ready{background:#3d5a2a;color:#e8f5d8;border:1px solid #7fae5a}
  #malus-ready button.mr-on{outline:2px solid #f1d79a}
  #malus-ready ul{list-style:none;margin:0;padding:0;font-size:13px}
  #malus-ready li{display:flex;justify-content:space-between;padding:1px 0}
  #malus-ready li .ready{color:#9fd67a}#malus-ready li .minute{color:#f1c36a}#malus-ready li .waiting{opacity:.6}
  #malus-ready footer{margin-top:8px;text-align:right}#malus-ready footer button{width:auto;padding:0 10px;font-size:12px}`;
  document.head.appendChild(css);
  box = document.createElement("section");
  box.id = "malus-ready";
  box.hidden = true;
  document.body.appendChild(box);
  box.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.answer) answer(b.dataset.answer);
    else if (b.classList.contains("mr-anyway")) startAnyway();
    else if (b.classList.contains("mr-close")) { box.hidden = true; }
  });
}

const warn = () => ui.notifications.warn("The DM isn't reachable for the ready check. Use the Start Malus shortcut.");
const LABEL = { ready: "ready", minute: "a minute", waiting: "waiting" };

async function answer(a) {
  if (!shownId) return;
  try { await api("/ready", { op: "answer", id: shownId, answer: a, user_id: game.user.id, user: game.user.name }); }
  catch { warn(); }
}

function draw(ready) {
  if (!box) build();
  const v = viewFor(ready, meNow());
  if (!v) { if (!hideTimer) box.hidden = true; shownId = null; return; }
  if (!v.open && shownId !== v.id) { box.hidden = true; return; }    // a check that closed before this window saw it
  if (!v.open && hideTimer) return;    // already closing: each poll redrew it and restarted the timer (PC step 2026-11-20)
  clearTimeout(hideTimer); hideTimer = null;
  if (v.open && !chimed.has(v.id)) { chimed.add(v.id); if (v.canAnswer) chime(); }
  shownId = v.open ? v.id : shownId;
  box.innerHTML = `<h2>${esc(v.title)}</h2>
    ${v.reason ? `<p class="mr-reason">${esc(v.reason[0].toUpperCase() + v.reason.slice(1))}</p>` : ""}
    ${v.canAnswer ? `<div class="mr-buttons">
      <button class="mr-ready${v.mine === "ready" ? " mr-on" : ""}" data-answer="ready"><i class="fas fa-check"></i> Ready</button>
      <button class="${v.mine === "minute" ? "mr-on" : ""}" data-answer="minute"><i class="fas fa-hourglass-half"></i> Give me a minute</button></div>` : ""}
    <ul>${v.rows.map((r) => `<li><span>${esc(r.name)}</span><span class="${r.state}">${LABEL[r.state] ?? esc(r.state)}</span></li>`).join("")}</ul>
    <footer>${v.canStart ? `<button class="mr-anyway" title="Close the check for everyone and tell the DM to go on">Start anyway</button>` : ""}
      ${!v.canAnswer && !v.canStart ? `<button class="mr-close">Hide</button>` : ""}</footer>`;
  box.hidden = false;
  box.dataset.id = v.id;
  if (!v.open) hideTimer = setTimeout(() => { box.hidden = true; hideTimer = null; shownId = null; }, 3000);
}

// ---------- Fortune at a session's start (issue #90 Build 1, brief project-files/briefs/tests-by-code.md; Core pp. 140, 170) ----------
// When the session-start ready check closes, the table's window sets each PC in the game to their maximum Fortune (the
// system's own maximum where it keeps one, else Fate plus the times Luck was taken), and the prompt that closes the
// check says so (the line goes to the bridge with who is expected, while the check is open). A PC whose player comes
// in later the same session gets theirs then, once. A dwarf who wrote extra Grudges starts with that much less, once
// (Dwarf Player's Guide, "New Grudges"; grudges.js). Sandbox copies on a sandbox scene, campaign PCs otherwise: never both.
const MOD = "malus-narrator", SESSION = "fortuneSession", BRIDGE = "http://127.0.0.1:30777";
const sandbox = () => !!canvas?.scene?.getFlag?.("world", "tutorial");
export function fortuneMaxOf(actor) {
  const st = actor?.system?.status ?? {};
  const lucks = [...(actor?.itemTypes?.talent ?? actor?.items?.filter?.((i) => i.type === "talent") ?? [])].filter((i) => /^luck$/i.test(String(i.name ?? "").trim()));
  const luck = Math.max(lucks.length, ...lucks.map((i) => Number(i.system?.advances?.value) || 0), 0);
  return TE.fortuneMax({ fate: st.fate?.value, luck, max: st.fortune?.max });
}
// the PCs in the game in this window's space: [{id, name, max}]
function fortunePlan() {
  const sb = sandbox();
  const pcs = sb && tutorialRunning() ? claimedCopies() : game.actors.filter((a) => a.type === "character" && isPC(a) && isTutorialCopy(a) === sb);
  return pcs.filter((a) => inGame(a)).map((a) => {
    const full = fortuneMaxOf(a), owed = Math.min(readBook(bookOf(a)).owed, full);
    return { id: a.id, name: a.name, max: full - owed, ...(owed ? { owed } : {}) };
  });
}
const sessionOf = () => { try { return game.settings.get(MOD, SESSION) ?? {}; } catch { return {}; } };
const Fo = { last: null, lines: [], quiet: false };   // read by the PC step (MalusReady.fortune); quiet keeps a late joiner's line here
async function setFortune(people) {
  for (const p of people) {
    const a = game.actors.get(p.id);
    const up = { ...(Number(a?.system?.status?.fortune?.value) !== p.max ? { "system.status.fortune.value": p.max } : {}), ...(p.owed ? { [OWED]: 0 } : {}) };
    if (a && Object.keys(up).length) await a.update(up);
  }
}
let fortuneBusy = false;
async function fortuneStep(ready) {
  if (fortuneBusy || !tableGM()) return;
  fortuneBusy = true;
  try {
    const s = sessionOf(), sb = sandbox();
    if (ready && !ready.open && ["ready", "anyway"].includes(ready.closed) && TE.isSessionStart(ready.reason) && s.id !== ready.id) {
      const people = fortunePlan();
      await setFortune(people);
      await game.settings.set(MOD, SESSION, { id: ready.id, at: Date.now(), sandbox: sb, done: people.map((p) => p.id) });
      Fo.last = { id: ready.id, people, line: TE.fortuneLine(people) };
      return;
    }
    if (!s.id || !!s.sandbox !== sb) return;
    const plan = fortunePlan();
    const ids = TE.lateJoiners(s, plan.map((p) => p.id), Date.now());
    if (!ids.length) return;
    const late = plan.filter((p) => ids.includes(p.id));
    await setFortune(late);
    await game.settings.set(MOD, SESSION, { ...s, done: [...(s.done ?? []), ...ids] });
    const text = `[From the DM Helper: ${TE.fortuneLine(late, true)} Done by code: don't set Fortune yourself. Nobody typed this.]`;
    Fo.last = { id: s.id, people: late, line: text, late: true };
    Fo.lines = [...Fo.lines, text].slice(-10);
    if (Fo.quiet) return;
    try {
      await fetch(BRIDGE + "/round-end", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mode: sb ? "tutorial" : "campaign", now: false }) });   // rides on the DM's next prompt
    } catch (e) { console.warn("Malus DM | Fortune line", e); }
  } catch (e) { console.warn("Malus DM | Fortune at the session's start failed", e); }
  finally { fortuneBusy = false; }
}

function sendExpected(ready) {
  if (!ready?.open || !tableGM()) return;
  const people = expectedPeople(game.users.map((u) => ({ id: u.id, name: u.name, active: u.active, isGM: u.isGM, plays: plays(u) })));
  let fortune = null;   // a session-start check: what each PC's Fortune goes back to when it closes
  try {   // with the kept greenskin leaders who hold Fortune (nemesis traits #98 Build 2: theirs is counted by session, so nothing is set)
    if (TE.isSessionStart(ready.reason)) fortune = [TE.fortuneLine(fortunePlan()) ?? "", globalThis.MalusNemesis?.fortuneNames?.(sandbox() ? "sandbox" : "campaign") ?? ""].filter(Boolean).join(" ");
  } catch (e) { console.warn("Malus DM | Fortune plan", e); }
  const key = JSON.stringify([people, fortune]);
  if (lastExpect.id === ready.id && lastExpect.key === key && Date.now() - lastExpect.t < 15000) return;
  lastExpect = { id: ready.id, key, t: Date.now() };
  api("/ready", { op: "expect", id: ready.id, people, ...(fortune !== null ? { fortune } : {}) }).catch(() => {});
}

// The game's owner starts one, and closes one ("Start anyway"): asked of the bridge by the window that does it (owner.js)
const ask = async (m) => { const r = await ownerDo("ready", { ...m, mode: mode() }, { what: "your ready check" }); if (!r?.ok && !r?.told) ui.notifications.warn(r?.error ?? "The ready check did not start."); };
export async function startReady(reason = "") {
  if (!ownerHere(game.user)) return ui.notifications.info("Only the game's owner starts a ready check.");
  await ask({ op: "start", reason: String(reason ?? "").trim() });
}
export const startAnyway = () => ask({ op: "anyway" });
export function registerReadyOwner() {
  ownerAct("ready", async (m, user) => (await direct("/ready", { ...(m.op === "anyway" ? { op: "anyway" } : { op: "start", reason: String(m.reason ?? "") }), by: user.name,
    mode: m.mode === "tutorial" ? "tutorial" : "campaign" })) ?? { ok: true });
}

export function initReady() {
  registerReadyOwner();
  Hooks.on("malusState", (st) => {
    try { draw(st?.ready ?? null); sendExpected(st?.ready); fortuneStep(st?.ready ?? null); } catch (e) { console.warn("Malus DM | ready check failed", e); }
  });
  Hooks.on("chatMessage", (log, message) => {
    const m = String(message ?? "").trim();
    if (!RX.test(m)) return;
    startReady(m.replace(RX, ""));
    return false;
  });
  globalThis.MalusReady = { build: "ready-check 2026-11-20", start: startReady, answer, view: () => (box && !box.hidden ? box.innerText : null),
    expectedNow: () => expectedPeople(game.users.map((u) => ({ id: u.id, name: u.name, active: u.active, isGM: u.isGM, plays: plays(u) }))),
    who: () => pcNameOf(game.user),
    fortune: Object.assign(Fo, { plan: fortunePlan, session: sessionOf, of: fortuneMaxOf, maxOf: (name) => fortuneMaxOf(game.actors.getName(name)), step: fortuneStep }) };
  console.log("Malus DM | ready check ready");
}
