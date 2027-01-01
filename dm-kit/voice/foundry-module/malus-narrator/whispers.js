// Malus Narrator: private DM whispers.
// The DM writes [whisper <PC>] ... [/whisper] in a reply; the bridge (panel\bridge.py) cuts it out
// and serves it at /whispers. The active GM's client delivers each one to that player only:
//   - a Foundry chat whisper to their user (what they read, and can scroll back to),
//   - the whisper's voice, played on their client alone, in their own voice queue (chat-story.js; issue #25 Build 1:
//     the private story box is gone with the table's dialogue box).
// A player who has no Foundry user yet (or is offline) gets it as soon as their user exists and
// logs in. Players whisper back with /w gm in chat (the card's reply arrow starts one); the
// active GM's client forwards those to the DM. Someone may play a PC from the Gamemaster login,
// and GMs see every whisper in Foundry, so on GM screens other players' whispers are folded
// away ("Show" opens one) so nobody reads another PC's secrets by accident.
// One marked voice comes from something that is not the character (Corruption whispers, #187): dark-voice.js makes its
// message and its buttons, and it has no sound.
// Who plays which PC comes from Foundry (party.js), never from names in the code.
const BRIDGE = "http://127.0.0.1:30777";
const CHANNEL = "module.malus-narrator";
const FLAG = "malusWhisper";
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { resolve as resolveParty, pcNameOf } from "./party.js";
import { gmReaders } from "./gm-lines.js";   // who reads a line for the Gamemaster (#168)
import { hearWhisper } from "./chat-story.js";
import { post as postVoice } from "./dark-voice.js";
import { whisperBody, typedFlags } from "./made-by.js";   // how a message was made (#103): a card code made is no player's whisper
// which DM conversation a whisper to the DM goes to: the sandbox's while the writer looks at a sandbox
// scene (space.js), else the campaign's (2026-11-19: private whispers work in the sandbox too)
const modeFor = (user) => (game.scenes.get(user?.viewedScene) ?? (user?.isSelf ? canvas?.scene : null))?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>")
  .replace(/\{([^{}\/]{1,60})(\/[a-z]*)?\}\s*/gi, "<b>$1:</b> ");
const html = (text) => String(text).split(/\n{2,}/).map((p) => `<p>${p.split("\n").map((l) =>
  l.trim().startsWith(">") ? `<span class="mdm-w-rules">${inline(l.replace(/^\s*>\s?/, ""))}</span>` : inline(l)).join("<br>")}</p>`).join("");

// who a recipient name (a PC's name or first name, or a player's login) means, and where it goes now:
// the PC's player login, or the GM login for the PC played from the GM window while its player is off
function resolve(name) {
  const r = resolveParty(name);
  return { name, pc: r.pcName, label: r.label, user: r.user };
}

// which PC a user plays (for labelling their whispers to the DM)
const pcOf = (user) => pcNameOf(user);

const card = (w, r) => `<div class="mdm-w-card"><header><i class="fas fa-user-secret"></i> Private, for ${esc(r.pc)} only</header>${html(w.text)}</div>`;

// ---------- the GM side: deliver queued whispers ----------
// the whisper's voice, beat by beat, for that login alone
const clipList = (clips) => Object.keys(clips ?? {}).sort((a, b) => Number(a) - Number(b)).map((k) => clips[k]);
function show(user, w) {
  const payload = { whisperVoice: true, to: user.id, id: w.id, clips: clipList(w.clips), t: Date.now() };
  if (user.isSelf) hearWhisper(payload);
  else game.socket.emit(CHANNEL, payload);
}

async function deliver(list) {
  const status = {}, done = [];
  for (const w of list) {
    if (!w.ready) { status[w.id] = "waiting for its voice to finish rendering"; continue; }
    const parts = [];
    let complete = true;
    for (const name of w.to) {
      const r = resolve(name);
      if (!r.user) {
        parts.push(`waiting for a Foundry user for ${r.label} (arrives automatically once they have one)`);
        complete = false;
        continue;
      }
      let msg = game.messages.find((m) => m.getFlag("world", FLAG)?.id === w.id && m.getFlag("world", FLAG)?.to === r.user.id);
      if (!msg && w.voice) {
        msg = await postVoice(w, r);
        if (!msg) { parts.push(`not shown: ${r.label}'s player wants no whispers`); continue; }
      }
      if (!msg) {
        msg = await ChatMessage.create({
          content: card(w, r), whisper: [r.user.id], speaker: { alias: "The DM, privately" },
          flags: { world: { [FLAG]: { id: w.id, to: r.user.id, pc: r.pc, shown: false } } },
        });
      }
      const f = msg.getFlag("world", FLAG);
      if (f.shown) parts.push(`shown to ${r.label} as user ${r.user.name}`);
      else if (r.user.active) {
        if (!w.voice) show(r.user, w);
        await msg.setFlag("world", FLAG, { ...f, shown: true });
        parts.push(`shown to ${r.label} as user ${r.user.name}`);
      } else {
        parts.push(`in ${r.user.name}'s chat as a whisper; they get it when they log in`);
        complete = false;
      }
    }
    status[w.id] = parts.join("; ") + ".";
    if (complete) done.push(w.id);
  }
  if (Object.keys(status).length)
    fetch(BRIDGE + "/whisper-status", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, done }) }).catch(() => {});
}

let busy = false;
async function tick() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    const r = await fetch(BRIDGE + "/whispers", { cache: "no-store" });
    if (r.ok) await deliver((await r.json()).whispers ?? []);
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | whispers", e);   // TypeError = bridge not running
  }
  busy = false;
}

// a player's whisper to the GM(s) in Foundry chat goes on to the DM
async function forward(msg) {
  if (!tableGM()) return;
  const a = msg.author;
  if (!a || a.isGM || !msg.whisper?.length) return;
  if (!msg.whisper.every((id) => game.users.get(id)?.isGM)) return;           // a whisper between players
  if (msg.rolls?.length || /chat-card|dice-roll|wfrp4e/i.test(msg.content ?? "")) return;   // private rolls
  const div = document.createElement("div");
  div.innerHTML = String(msg.content ?? "").replace(/<\/(?:h\d|p|div|li)>|<br\s*\/?>/gi, "$& ");   // a card's parts keep a space between them
  const text = div.textContent.trim();
  if (!text) return;
  const pc = pcOf(a);
  const body = whisperBody(msg, a, text, pc, modeFor(a));
  try {
    await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    ui.notifications.warn(`Couldn't pass ${a.name}'s whisper on to the DM: start it with the Start Malus shortcut.`);
  }
}

// ---------- GM screens: fold away whispers that aren't for this login ----------
function fold(msg, el) {
  if (!game.user.isGM || !msg.whisper?.length || !el) return;
  el = el instanceof HTMLElement ? el : el[0];
  const f = msg.getFlag("world", FLAG);
  let what;
  if (f) {
    if (f.to === game.user.id) return;
    what = f.voice ? `What whispered to ${f.pc}` : `The DM's private note to ${f.pc}`;
  } else if (msg.author && !msg.author.isGM && msg.whisper.every((id) => game.users.get(id)?.isGM)) {
    if (msg.rolls?.length) return;
    what = `${msg.author.name}'s private whisper to the DM`;
  } else return;
  const c = el?.querySelector?.(".message-content");
  if (!c || c.dataset.mdmFolded) return;
  c.dataset.mdmFolded = "1";
  const original = c.innerHTML;
  c.innerHTML = `<p class="mdm-w-folded"><i class="fas fa-eye-slash"></i> ${esc(what)}, hidden here so it stays a secret. <a>Show</a></p>`;
  c.querySelector("a").onclick = (ev) => { ev.preventDefault(); c.innerHTML = original; };
}
Hooks.on("renderChatMessageHTML", fold);

// a whisper from this player to the DM
export async function whisperToDM(text, pc) {
  text = String(text).trim();
  if (!text) return;
  pc = pc || pcOf(game.user);
  if (game.user.isGM) {   // playing from the GM login: straight to the bridge, and into this panel's log
    try {
      await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: modeFor(game.user), kind: "whisper", text, from: `${game.user.name} (${pc})`, pc, in_log: true,
          user_id: game.user.id }) });   // only this login's panel shows it (private.js)
      ui.notifications.info("Whispered to the DM.");
    } catch { ui.notifications.warn("The DM isn't running. Use the Start Malus shortcut."); }
    return;
  }
  await ChatMessage.create({ content: `<p>${esc(text)}</p>`, whisper: gmReaders("whispers", game.users),
    speaker: ChatMessage.getSpeaker({ actor: game.user.character }), flags: typedFlags() });
  ui.notifications.info("Whispered to the DM.");
}

Hooks.once("ready", () => {
  const css = document.createElement("style");
  css.textContent = `
  .mdm-w-card header{font-weight:bold;color:#6a3f8a;margin-bottom:4px}
  .mdm-w-card .mdm-w-rules{display:block;font-family:monospace;font-size:11px;opacity:.8}
  .mdm-w-folded{font-style:italic;opacity:.8}.mdm-w-folded a{text-decoration:underline;cursor:pointer}`;
  document.head.appendChild(css);
  game.socket.on(CHANNEL, (msg) => { if (msg?.whisperVoice && msg.to === game.user.id) hearWhisper(msg); });
  Hooks.on("createChatMessage", (msg) => forward(msg).catch((e) => console.warn("Malus DM | whisper forward", e)));
  setInterval(tick, 3000);
  tick();
  for (const hook of ["userConnected", "createUser", "updateUser"]) Hooks.on(hook, () => setTimeout(tick, 800));
  // whisper back from a private note's chat card: the chat box starts a /w gm
  Hooks.on("renderChatMessageHTML", (msg, el) => {
    const f = msg.getFlag("world", FLAG);
    if (!f || f.to !== game.user.id) return;
    el = el instanceof HTMLElement ? el : el[0];
    const h = el?.querySelector?.(".mdm-w-card header");
    if (!h || h.querySelector("a")) return;
    const a = document.createElement("a");
    a.innerHTML = ' <i class="fas fa-reply" title="Whisper back to the DM"></i>';
    a.onclick = () => {
      const box = document.querySelector("#chat-message, textarea[name='chat-message'], .chat-form textarea, #chat-form textarea");
      if (box) { box.value = "/w gm "; box.focus(); }
    };
    h.appendChild(a);
  });
  game.malusWhisper = { toDM: whisperToDM, deliverNow: tick };
  console.log("Malus DM | whispers ready");
});
