// Malus Narrator: Corruption whispers, the player's half (issue #187, brief project-files/briefs/corruption-whispers.md). As
// a character's Corruption climbs, that player alone gets a private line now and then from something that is not the
// character. The bridge says when one may come and the DM writes it (dm-kit/panel/dark_voice.py); whispers.js delivers it:
//   - post(): the message, to that player's login alone, in a quiet look of its own and with no sender's name. It makes
//     no sound: the DM's voice never reads it. Nothing of it goes in the action log (log.js);
//   - the bargain (Dark Whispers, Core p. 183; once a session, the bridge counts): the act and two buttons. Take it: 1
//     Corruption point comes off at once and the DM is told; the player plays the act. Refuse: the DM is told that
//     nothing follows. Its state is the character's flag world.darkBargain, written by its own player's window, so it
//     survives a reload; the table's window tells the DM, once (POST /dark-voice, its own next prompt, never the fight
//     desk's), and writes the answer on the message;
//   - "No whispers for my character": a switch of each player's own (the card's link, or the game settings), kept as the
//     login's flag world.noDarkVoice. The book's own Corruption lines (corruption.js) still come;
//   - rows(): the characters with Corruption whose players are in, for the bridge (hand.js, POST /hand-state).
// Rule Zero: nothing here presses, chooses or acts for a character. Campaign-neutral: no name in this file.
// Test: tools/test/dark-voice.test.mjs. PC step: dm-kit/build-test/dark-voice/.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { mayPress } from "./fallen.js";
import { isPC, pcOf, sandboxPCOf } from "./party.js";
import { isSandboxActor, modeOfSpace } from "./space.js";
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)

export const BUILD = "dark voice 2027-01-01";
const MOD = "malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
const FLAG = "malusWhisper";         // the message's flag (whispers.js); a voice's has voice: true, and act and actor with a bargain
const BARGAIN = "darkBargain";       // the character's world flag: {id, act, state: open | taken | refused, at, by, value, told}
const OFF = "noDarkVoice";           // a login's world flag: its player wants none
const KEY = "darkVoiceOff";          // the switch in the game settings
const OFFER_MS = 6 * 3600e3;         // an offer nobody answered is gone after this
const AGAIN_MS = 30000;              // the bridge was down when the DM was to be told: tried again after this
const CARD_OPEN = ["roll", "kind", "name", "choice"];     // fallen.js: a mutation card its player has not finished
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const corruption = (actor) => ({ value: num(actor?.system?.status?.corruption?.value), max: num(actor?.system?.status?.corruption?.max) });
const flagOf = (doc, key) => doc?.getFlag?.("world", key) ?? null;
const isOpen = (b) => b?.state === "open" && Date.now() - num(b.at) < OFFER_MS;
const unwanted = (user) => !!flagOf(user, OFF);

// ---------------------------------------------------------------- for the bridge: who could hear one
export function rows(mode, users = game.users) {
  const here = new Map();
  for (const u of users ?? []) {
    const a = u.active ? (mode === "tutorial" ? sandboxPCOf(u) : pcOf(u)) : null;
    if (a && isPC(a) && !(u.isGM && here.has(a.id))) here.set(a.id, { a, u });       // its player's own login before the Gamemaster's
  }
  const owed = [...here.values()].some(({ a }) => waits(a));      // anybody's test: the moment is the table's
  return [...here.values()].filter(({ a }) => corruption(a).value > 0).map(({ a, u }) => ({ pc: a.name, user: u.name, ...corruption(a),
    cause: flagOf(a, "corruptionCause") ?? "", off: unwanted(u), owed, open: isOpen(flagOf(a, BARGAIN)) }));
}
// a test this player has not rolled, or a mutation card they have not finished
const waits = (a) => !!globalThis.MalusTests?.owed?.({ actor: a })?.length || CARD_OPEN.includes(flagOf(a, "mutationCard")?.stage) || !!flagOf(a, "falling");

// ---------------------------------------------------------------- the message (the table's window)
export function cardHtml(text, act) {
  const words = String(text ?? "").split(/\n+/).filter((l) => l.trim()).map((l) => `<p>${esc(l)}</p>`).join("");
  return `<div class="mdm-voice-card">${words}${act ? `<div class="mdm-voice-bargain"><p>${esc(act)}</p><p class="mdm-voice-price">For that, you lose 1 Corruption point (Core p. 183).</p></div>` : ""}</div>`;
}
// w = one of the bridge's whispers; to = {user, pc}. -> the message, or null when that player wants none
export async function post(w, to) {
  if (unwanted(to.user)) return null;
  const actor = w.mode === "tutorial" ? sandboxPCOf(to.user) : pcOf(to.user);
  const act = w.bargain && actor && corruption(actor).value > 0 ? String(w.bargain) : null;
  if (act) await answered(actor);          // the last one's answer, if the DM was not told of it yet
  if (act && flagOf(actor, BARGAIN)?.id !== w.id)
    await actor.setFlag("world", BARGAIN, { id: w.id, act, state: "open", at: Date.now(), by: null, value: null, told: false });
  return ChatMessage.create({ content: cardHtml(w.text, act), whisper: [to.user.id], speaker: { alias: "A whisper" },
    flags: { world: { [FLAG]: { id: w.id, to: to.user.id, pc: to.pc, shown: false, voice: true, ...(act ? { act, actor: actor.id } : {}) } } } });
}

// ---------------------------------------------------------------- the player's answer (their own window)
const busy = new Set();
export async function press(actor, id, act) {
  if (!mayPress(actor)) return "refused: only the character's own player answers this";
  const b = flagOf(actor, BARGAIN);
  if (b?.id !== id || !isOpen(b)) return "failed: this offer has passed";
  if (busy.has(actor.id)) return "failed: the last press is still running";
  busy.add(actor.id);
  try {
    const at = `flags.world.${BARGAIN}`, { value } = corruption(actor);
    if (act === "refuse") await actor.update({ [`${at}.state`]: "refused", [`${at}.by`]: game.user.id });
    else if (act !== "take") return `failed: nothing to ${act}`;
    else if (value < 1) return "failed: there is no Corruption point left to lose";
    // one update, so the point and the answer can never part
    else await actor.update({ "system.status.corruption.value": value - 1, [`${at}.state`]: "taken", [`${at}.by`]: game.user.id, [`${at}.value`]: value - 1 });
    return "ok";
  } catch (e) {
    console.error("Malus whispers | press", e);
    return `failed: ${e?.message ?? e}`;
  } finally { busy.delete(actor.id); }
}

// ---------------------------------------------------------------- telling the DM (the table's window, once)
const telling = new Set();
async function answered(actor) {
  const b = flagOf(actor, BARGAIN);
  if (!b || b.told || !["taken", "refused"].includes(b.state) || telling.has(b.id)) return;
  telling.add(b.id);
  try {
    const ok = await fetch(BRIDGE + "/dark-voice", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op: "answer", mode: modeOfSpace(isSandboxActor(actor) ? "sandbox" : "campaign"), pc: actor.name, act: b.act, state: b.state, value: b.value, max: corruption(actor).max }) })
      .then(async (r) => r.ok && (await r.json()).ok, () => false);
    if (!ok) { setTimeout(() => { if (tableGM()) answered(game.actors.get(actor.id)); }, AGAIN_MS).unref?.(); return; }
    if (flagOf(actor, BARGAIN)?.id === b.id) await actor.update({ [`flags.world.${BARGAIN}.told`]: true });
    const msg = [...(game.messages ?? [])].find((m) => flagOf(m, FLAG)?.id === b.id);
    if (msg) await msg.setFlag("world", FLAG, { ...flagOf(msg, FLAG), answer: b.state });     // an old card keeps its answer
  } catch (e) { console.warn("Malus whispers | telling the DM", e); }
  finally { telling.delete(b.id); }
}

// ---------------------------------------------------------------- the switch
export function registerDarkVoiceSettings() {
  game.settings.register(MOD, KEY, {
    name: "No whispers for my character",
    hint: "From half the Corruption your character can bear, something may whisper to you alone now and then: a voice from outside, never your character's own thoughts. Tick this to have none. The book's own Corruption rules and notes stay.",
    scope: "client", config: true, type: Boolean, default: false, onChange: (v) => { setOff(!!v); },
  });
}
async function setOff(off) {
  try { if (unwanted(game.user) !== off) await game.user.setFlag("world", OFF, off); } catch (e) { console.warn("Malus whispers | the switch", e); }
  redraw((f) => f.to === game.user.id);
}

// ---------------------------------------------------------------- drawing it
// what stands under the words: {act, state: open | taken | refused | passed} (no act: no bargain), can: may this login answer, off
export function footHtml({ act, state, can, off }) {
  const bargain = !act ? "" : state === "taken" ? `<p class="mdm-voice-said">Taken. The act is yours to play.</p>`
    : state === "refused" ? `<p class="mdm-voice-said">Refused. Nothing comes of it.</p>`
    : state !== "open" ? `<p class="mdm-voice-said">This offer has passed.</p>`
    : `<p><button type="button" data-voice="take"${can ? "" : " disabled"}>Take it</button><button type="button" data-voice="refuse"${can ? "" : " disabled"}>Refuse</button></p>`;
  return `${bargain}<p class="mdm-voice-switch">${off ? `Whispers are off for your character. <a data-voice="on">Let them come</a>` : `<a data-voice="off">No whispers for my character</a>`}</p>`;
}
export function draw(msg, el) {
  const f = flagOf(msg, FLAG);
  if (!f?.voice) return;
  el = el instanceof HTMLElement ? el : el?.[0];
  el?.classList?.add("mdm-voice");
  const card = f.to === game.user.id ? el?.querySelector?.(".mdm-voice-card") : null;
  if (!card || card.querySelector(".mdm-voice-foot")) return;
  const actor = f.actor ? game.actors.get(f.actor) : null, b = flagOf(actor, BARGAIN), mine = b?.id === f.id;
  const foot = document.createElement("div");
  foot.className = "mdm-voice-foot";
  foot.innerHTML = footHtml({ act: f.act, state: f.answer ?? (mine ? (b.state === "open" && !isOpen(b) ? "passed" : b.state) : "passed"),
    can: mayPress(actor), off: unwanted(game.user) });
  for (const x of foot.querySelectorAll("[data-voice]")) x.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const what = x.dataset.voice;
    if (what === "on" || what === "off") return game.settings.set(MOD, KEY, what === "off");
    x.disabled = true;
    const r = await press(actor, f.id, what);
    if (r !== "ok") { ui.notifications?.warn(r.replace(/^\w+: /, "")); x.disabled = false; }
  });
  card.appendChild(foot);
}
function redraw(which) {
  for (const m of (game.messages?.contents ?? []).slice(-60)) { const f = flagOf(m, FLAG); if (f?.voice && which(f)) { try { ui.chat?.updateMessage?.(m); } catch {} } }
}
globalThis.Hooks?.on?.("renderChatMessageHTML", (msg, el) => { try { draw(msg, el); } catch (e) { console.warn("Malus whispers | card", e); } });

export function initDarkVoice() {
  if (globalThis.MalusDarkVoice) return;
  const at = (a) => (typeof a === "string" ? game.actors.get(a) ?? game.actors.getName(a) : a);
  globalThis.MalusDarkVoice = { build: BUILD, rows, press: (a, id, act) => press(at(a), id, act), bargain: (a) => flagOf(at(a), BARGAIN) };
  const css = document.createElement("style");
  css.textContent = `
  .chat-message.mdm-voice{background:#17131d;border-color:#3a2f4a;color:#cfc4de}
  .mdm-voice .message-sender,.mdm-voice .whisper-to,.mdm-voice .message-header img{display:none}
  .mdm-voice .message-header,.mdm-voice .message-metadata{color:#8d819e}
  .mdm-voice-card{font-style:italic;text-align:center;line-height:1.5;padding:4px 8px;color:#cfc4de}
  .mdm-voice-card p{margin:4px 0}
  .mdm-voice-bargain{border-top:1px solid #3a2f4a;margin-top:8px;padding-top:4px}
  .mdm-voice-price,.mdm-voice-said,.mdm-voice-switch{font-style:normal;font-size:12px;color:#a99bbd}
  .mdm-voice-foot button{width:auto;display:inline-block;margin:2px 4px;padding:2px 12px;line-height:1.5;background:#2a2235;color:#e6dcf2;border:1px solid #5b4a73}
  .mdm-voice-switch a{color:#a99bbd;text-decoration:underline;cursor:pointer}`;
  document.head.appendChild(css);
  Hooks.on("updateActor", (actor, changes) => {
    const w = changes?.flags?.world ?? {};
    if (!(BARGAIN in w) && !(`-=${BARGAIN}` in w)) return;
    redraw((f) => f.actor === actor.id);
    if (tableGM()) answered(actor);
  });
  onStart(() => { if (tableGM()) for (const a of game.actors) answered(a); });     // one answered while no table was in
  // the login's flag is the truth: another browser of the same player shows the switch as it stands
  try { if (!!game.settings.get(MOD, KEY) !== unwanted(game.user)) game.settings.set(MOD, KEY, unwanted(game.user)); } catch {}
  redraw((f) => f.to === game.user.id);
  console.log("Malus DM | Corruption whispers ready");
}
