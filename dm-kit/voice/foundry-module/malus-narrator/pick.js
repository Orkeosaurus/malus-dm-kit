// Malus Narrator: the guided tutorial's pick (issue #101 Build 1, brief project-files/briefs/tutorial-adventure.md,
// section 3 "The pick"). While a tutorial runs (party.js: a play copy exists), a player login that holds no character
// sees the ready-made characters (name, species, career, what they are good at) and takes one; one taken by someone
// else is greyed out. The take goes to the table's window as a press (table.js; the hidden login's when no Gamemaster
// window is in, #168), which runs "Sandbox setup" tutorial claim for the login that sent it (the claim gives it Owner on that copy and records it). A login whose character died or was let go sees
// the pick again. The Gamemaster window picks in the DM panel's "Playing as" (panel.js), through pickFor below.
// Nothing here names a character: they are read from the play copies' flags (world.tutorialAbout).
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { press, onPress } from "./table.js";   // a press waits for the window that acts as the table (#135)
import { tutorialRunning, playCopies, playCopyOf } from "./party.js";

const CH = "module.malus-narrator", KEY = "malusTutorial";
const WAIT_MS = 90000;               // the table's window may still be loading (table.js gives a press a minute)
const waits = new Map();
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// what the pick shows, from the play copies: each with who holds it (pure: the tests call it with plain objects)
export function choices(copies, userId, users = new Map()) {
  return copies.map((a) => {
    const about = a.getFlag?.("world", "tutorialAbout") ?? {};
    const by = a.getFlag?.("world", "tutorialClaim") ?? null;
    const dead = !!(a.statuses?.has?.("dead"));
    return { id: a.id, name: a.name, dead, about: [about.species, about.career && `${about.career}${about.level ? ` (${about.level})` : ""}`].filter(Boolean).join(" "),
      good: about.good ?? "", mine: by === userId, taken: (!!by && by !== userId) || dead, by: by ? users.get(by)?.name ?? "someone" : null };
  }).sort((p, q) => p.name.localeCompare(q.name));
}

// a claim run on this window (a GM window: the macro runs here)
async function runClaim(userId, actorId) {
  const m = game.macros.getName("Sandbox setup");
  if (!m) return "The Sandbox setup macro is missing.";
  try { return String(await m.execute({ args: { action: "tutorial", op: "claim", user: userId, actor: actorId } }) ?? ""); }
  catch (e) { return `The claim failed: ${e.message}`; }
}

// take a character for this login: a GM window runs the claim itself; a player's window asks the table's
export function pickFor(actorId) {
  if (game.user.isGM) return runClaim(game.user.id, actorId);
  const id = foundry.utils.randomID();
  return new Promise((resolve) => {
    const done = (text) => { clearTimeout(timer); waits.delete(id); resolve(text); };
    const timer = setTimeout(() => done("The table's window didn't answer in time: try again."), WAIT_MS);
    waits.set(id, done);
    press(KEY, { claim: actorId, user: game.user.id, id }, { what: "your character", lost: () => done("No Gamemaster window answered, so nobody can hand out the characters yet. Try again in a moment.") });
  });
}

let box = null;
let queue = Promise.resolve();
function close() { box?.remove(); box = null; }
function draw() {
  if (game.user.isGM || game.user.name === "Claude") return close();
  const held = playCopyOf(game.user);
  if (!tutorialRunning() || (held && !held.statuses?.has?.("dead"))) return close();   // a fallen character: pick again
  const list = choices(playCopies(), game.user.id, game.users);
  if (!list.length) return close();
  if (!box) {
    box = document.createElement("div");
    box.id = "malus-pick";
    box.style.cssText = "position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:1000;background:#1d1a14;color:#eadfc8;"
      + "border:2px solid #8a6d3b;border-radius:8px;padding:14px 18px;width:min(560px,92vw);box-shadow:0 6px 30px #000a;font-family:inherit";
    document.body.appendChild(box);
  }
  box.innerHTML = `<h2 style="margin:0 0 4px;border:0;color:#f0d9a0">Pick your character</h2>
    <p style="margin:0 0 10px">${held ? "Your character has fallen. " : ""}Take one of these. Each player plays a different one; open your sheet once you have it.</p>
    <div class="mp-list" style="display:flex;flex-direction:column;gap:6px">${list.map((c) => `
      <button data-id="${esc(c.id)}" ${c.taken ? "disabled" : ""} style="text-align:left;padding:6px 10px;line-height:1.3;${c.taken ? "opacity:.45" : ""}">
        <b>${esc(c.name)}</b>, ${esc(c.about)}${c.good ? `<br><span style="font-size:.9em">Good at: ${esc(c.good)}</span>` : ""}
        ${c.dead ? `<br><span style="font-size:.85em">fallen</span>` : c.taken ? `<br><span style="font-size:.85em">taken by ${esc(c.by)}</span>` : ""}</button>`).join("")}</div>
    <p class="mp-say" style="margin:8px 0 0;min-height:1em"></p>`;
  for (const b of box.querySelectorAll("button[data-id]")) b.onclick = async () => {
    for (const x of box.querySelectorAll("button")) x.disabled = true;
    box.querySelector(".mp-say").textContent = "Asking...";
    const r = await pickFor(b.dataset.id);
    if (playCopyOf(game.user)?.id !== b.dataset.id) { draw(); if (box) box.querySelector(".mp-say").textContent = r; }
  };
}
let soon = null;
const drawSoon = () => { if (!soon) soon = setTimeout(() => { soon = null; draw(); }, 300); };

export function initPick() {
  game.socket.on(CH, (msg) => {
    const t = msg?.malusTutorial;
    if (t?.answer !== undefined && t.to === game.user.id) waits.get(t.id)?.(t.answer);
  });
  onPress(KEY, async (t, from) => {
    if (!t?.claim) return;                                    // (an answer to another window)
    const who = from ?? t.user;                               // the socket's own word for who sent it
    const answer = await (queue = queue.then(() => runClaim(who, t.claim)));   // one claim at a time: no two for one character
    game.socket.emit(CH, { malusTutorial: { answer, id: t.id, to: who } });
  });
  for (const h of ["createActor", "deleteActor"]) Hooks.on(h, drawSoon);
  Hooks.on("updateActor", (a, ch) => { if (ch?.flags?.world || ch?.ownership) drawSoon(); });
  for (const h of ["createActiveEffect", "deleteActiveEffect"]) Hooks.on(h, drawSoon);   // dead comes and goes as an effect
  drawSoon();
}
