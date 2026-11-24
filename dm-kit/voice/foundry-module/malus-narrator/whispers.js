// Malus Narrator: private DM whispers.
// The DM writes [whisper <PC>] ... [/whisper] in a reply; the bridge (panel\bridge.py) cuts it out
// and serves it at /whispers. The active GM's client delivers each one to that player only:
//   - a Foundry chat whisper to their user (a record they can scroll back to),
//   - a private story box on their screen, one page at a time,
//   - the whisper's voice, played on their client alone (the table's narrator plays for everyone).
// A player who has no Foundry user yet (or is offline) gets it as soon as their user exists and
// logs in. Players whisper back from the box's "Reply privately", or with /w gm in chat; the
// active GM's client forwards those to the DM. Someone may play a PC from the Gamemaster login,
// and GMs see every whisper in Foundry, so on GM screens other players' whispers are folded
// away ("Show" opens one) so nobody reads another PC's secrets by accident.
// Who plays which PC comes from Foundry (party.js), never from names in the code.
const BRIDGE = "http://127.0.0.1:30777";
const CHANNEL = "module.malus-narrator";
const FLAG = "malusWhisper";
import { setTimeout, setInterval, clearInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { resolve as resolveParty, pcNameOf } from "./party.js";
// which DM conversation a whisper to the DM goes to: the sandbox's while the writer looks at a sandbox
// scene (space.js), else the campaign's (2026-11-19: private whispers work in the sandbox too)
const modeFor = (user) => (game.scenes.get(user?.viewedScene) ?? (user?.isSelf ? canvas?.scene : null))?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>")
  .replace(/\{([^{}\/]{1,60})(\/[a-z]*)?\}\s*/gi, "<b>$1:</b> ");
const html = (text) => String(text).split(/\n{2,}/).map((p) => `<p>${p.split("\n").map((l) =>
  l.trim().startsWith(">") ? `<span class="mdm-w-rules">${inline(l.replace(/^\s*>\s?/, ""))}</span>` : inline(l)).join("<br>")}</p>`).join("");
const plain = (s) => String(s).replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1$2");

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
function show(user, w, pc) {
  const payload = { whisper: true, to: user.id, id: w.id, pc, beats: w.beats, clips: w.clips ?? {} };
  if (user.isSelf) openBox(payload);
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
      if (!msg) {
        msg = await ChatMessage.create({
          content: card(w, r), whisper: [r.user.id], speaker: { alias: "The DM, privately" },
          flags: { world: { [FLAG]: { id: w.id, to: r.user.id, pc: r.pc, shown: false } } },
        });
      }
      const f = msg.getFlag("world", FLAG);
      if (f.shown) parts.push(`shown to ${r.label} as user ${r.user.name}`);
      else if (r.user.active) {
        show(r.user, w, r.pc);
        await msg.setFlag("world", FLAG, { ...f, shown: true });
        parts.push(`shown to ${r.label} as user ${r.user.name}`);
      } else {
        parts.push(`in ${r.user.name}'s chat as a whisper; the private box pops up when they log in`);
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
  if (busy || !game.user.isGM || !(game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf) return;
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
  if (!(game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf) return;
  const a = msg.author;
  if (!a || a.isGM || !msg.whisper?.length) return;
  if (!msg.whisper.every((id) => game.users.get(id)?.isGM)) return;           // a whisper between players
  if (msg.rolls?.length || /chat-card|dice-roll|wfrp4e/i.test(msg.content ?? "")) return;   // private rolls
  const div = document.createElement("div");
  div.innerHTML = msg.content ?? "";
  const text = div.textContent.trim();
  if (!text) return;
  const pc = pcOf(a);
  try {
    await fetch(BRIDGE + "/say", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: modeFor(a), kind: "whisper", text, from: `${a.name} (${pc})`, pc }) });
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
    what = `The DM's private note to ${f.pc}`;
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

// ---------- the player side: the private story box ----------
let box = null, queue = [], cur = null, sound = null, typing = null;

function buildBox() {
  box = document.createElement("section");
  box.id = "malus-whisper";
  box.className = "mdm-w-hidden";
  box.innerHTML = `
    <div class="mdm-w-tag"><i class="fas fa-user-secret"></i> Private: only you can see this</div>
    <div class="mdm-w-name"></div>
    <div class="mdm-w-text"></div>
    <div class="mdm-w-rules"></div>
    <div class="mdm-w-reply" hidden>
      <textarea placeholder="Whisper back to the DM (only the DM sees this). Enter to send."></textarea>
    </div>
    <footer><span class="mdm-w-count"></span>
      <button class="mdm-w-again" title="Say this page again"><i class="fas fa-rotate-left"></i></button>
      <button class="mdm-w-answer" title="Whisper back to the DM">Reply privately</button>
      <button class="mdm-w-close" title="Close (it stays in your chat log)">Close</button>
      <span class="mdm-w-more">▼</span></footer>`;
  document.body.appendChild(box);
  box.addEventListener("click", (ev) => { if (!ev.target.closest("button, textarea")) next(); });
  box.querySelector(".mdm-w-close").onclick = () => close();
  box.querySelector(".mdm-w-again").onclick = () => voice();
  const reply = box.querySelector(".mdm-w-reply"), ta = reply.querySelector("textarea");
  box.querySelector(".mdm-w-answer").onclick = () => { reply.hidden = !reply.hidden; if (!reply.hidden) ta.focus(); };
  ta.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter" && !ev.shiftKey) {
      ev.preventDefault();
      const t = ta.value.trim();
      if (!t) return;
      ta.value = "";
      reply.hidden = true;
      whisperToDM(t, cur?.pc);
    }
  });
}

function page() {
  const b = cur.beats[cur.i] ?? { text: "" };
  box.classList.remove("mdm-w-hidden");
  box.classList.toggle("mdm-w-speech", !!b.speaker);
  box.querySelector(".mdm-w-name").textContent = b.speaker ?? "";
  box.querySelector(".mdm-w-rules").textContent = b.rules ?? "";
  box.querySelector(".mdm-w-count").textContent = `${cur.i + 1} / ${cur.beats.length}`;
  box.querySelector(".mdm-w-more").textContent = cur.i + 1 < cur.beats.length ? "▼" : "■";
  const t = box.querySelector(".mdm-w-text"), full = plain(b.text ?? "");
  clearInterval(typing);
  let n = 0;
  t.textContent = "";
  typing = setInterval(() => {
    n += 2;
    t.textContent = full.slice(0, n);
    if (n >= full.length) { clearInterval(typing); typing = null; }
  }, 30);
  cur.full = full;
  voice();
}

function stopVoice() { try { sound?.stop(); } catch {} sound = null; }

// the table's narrator may be mid-line: wait for it, then play this page on this client only
async function voice() {
  stopVoice();
  const src = cur?.clips?.[String(cur.i)];
  if (!src) return;
  const mine = cur, i = cur.i;
  for (let n = 0; n < 120; n++) {
    const talking = [...(game.audio?.playing?.values?.() ?? [])].some((s) => s.playing && /malus-narrator\/dm-/.test(String(s.src)));
    if (!talking) break;
    await new Promise((r) => setTimeout(r, 500));
    if (cur !== mine || cur.i !== i) return;
  }
  const Helper = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  try {
    // play() waits until the browser allows audio, so the page may have moved on by then
    const s = await Helper.play({ src, volume: 0.9, autoplay: true, loop: false }, false);
    if (cur !== mine || cur.i !== i) { try { s?.stop(); } catch {} return; }
    stopVoice();
    sound = s;
  } catch (e) { console.warn("Malus DM | whisper voice", e); }
}

function next() {
  if (!cur) return;
  if (typing) {
    clearInterval(typing); typing = null;
    box.querySelector(".mdm-w-text").textContent = cur.full;
    return;
  }
  if (cur.i + 1 >= cur.beats.length) return close();
  cur.i += 1;
  page();
}

function close() {
  clearInterval(typing); typing = null;
  stopVoice();
  cur = null;
  box.classList.add("mdm-w-hidden");
  box.querySelector(".mdm-w-reply").hidden = true;
  if (queue.length) setTimeout(() => openBox(queue.shift()), 300);
}

function openBox(p) {
  if (!p?.beats?.length) return;
  if (cur) { if (cur.id !== p.id && !queue.some((q) => q.id === p.id)) queue.push(p); return; }
  cur = { ...p, i: 0 };
  page();
}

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
  await ChatMessage.create({ content: `<p>${esc(text)}</p>`, whisper: game.users.filter((u) => u.isGM).map((u) => u.id),
    speaker: ChatMessage.getSpeaker({ actor: game.user.character }) });
  ui.notifications.info("Whispered to the DM.");
}

Hooks.once("ready", () => {
  const css = document.createElement("style");
  css.textContent = `
  .mdm-w-card header{font-weight:bold;color:#6a3f8a;margin-bottom:4px}
  .mdm-w-card .mdm-w-rules{display:block;font-family:monospace;font-size:11px;opacity:.8}
  .mdm-w-folded{font-style:italic;opacity:.8}.mdm-w-folded a{text-decoration:underline;cursor:pointer}
  #malus-whisper{position:fixed;left:50%;top:70px;transform:translateX(-50%);width:min(680px,calc(100vw - 680px));min-width:400px;
    z-index:76;background:linear-gradient(#1c1622f5,#120e16f5);color:#efe6f4;border:2px solid #8a6aa8;border-radius:10px;
    box-shadow:0 6px 28px #000c;padding:22px 22px 10px;cursor:pointer;font-family:var(--font-body, serif);user-select:none}
  #malus-whisper.mdm-w-hidden{display:none}
  #malus-whisper .mdm-w-tag{position:absolute;top:-13px;right:16px;padding:1px 10px;background:#3a2a4a;border:1px solid #8a6aa8;
    border-radius:6px;font-size:12px;color:#d8c0ee}
  #malus-whisper .mdm-w-name{position:absolute;top:-15px;left:18px;padding:2px 14px;background:#3a2a4a;border:2px solid #8a6aa8;
    border-radius:6px;color:#e8d0ff;font-weight:bold;font-size:15px;display:none}
  #malus-whisper.mdm-w-speech .mdm-w-name{display:block}
  #malus-whisper .mdm-w-text{font-size:18px;line-height:1.45;min-height:50px;white-space:pre-wrap;font-style:italic}
  #malus-whisper .mdm-w-rules{font-family:monospace;font-size:12px;color:#b8a8c8;white-space:pre-wrap;margin-top:6px}
  #malus-whisper .mdm-w-rules:empty{display:none}
  #malus-whisper .mdm-w-reply textarea{width:100%;height:50px;margin-top:8px;resize:none;background:#f1eaf6;color:#191813;font-size:14px;cursor:text;user-select:text}
  #malus-whisper footer{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;color:#b8a8c8}
  #malus-whisper footer .mdm-w-count{flex:1}
  #malus-whisper footer button{flex:0 0 auto;width:auto;padding:0 8px;line-height:20px;font-size:12px}
  #malus-whisper .mdm-w-more{color:#e8d0ff;font-size:14px}`;
  document.head.appendChild(css);
  buildBox();
  game.socket.on(CHANNEL, (msg) => { if (msg?.whisper && msg.to === game.user.id) openBox(msg); });
  Hooks.on("createChatMessage", (msg) => forward(msg).catch((e) => console.warn("Malus DM | whisper forward", e)));
  setInterval(tick, 3000);
  tick();
  for (const hook of ["userConnected", "createUser", "updateUser"]) Hooks.on(hook, () => setTimeout(tick, 800));
  // re-open a private note from its chat card
  Hooks.on("renderChatMessageHTML", (msg, el) => {
    const f = msg.getFlag("world", FLAG);
    if (!f || f.to !== game.user.id) return;
    el = el instanceof HTMLElement ? el : el[0];
    const h = el?.querySelector?.(".mdm-w-card header");
    if (!h || h.querySelector("a")) return;
    const a = document.createElement("a");
    a.innerHTML = ' <i class="fas fa-reply" title="Whisper back to the DM"></i>';
    a.onclick = () => { openReply(f.pc); };
    h.appendChild(a);
  });
  game.malusWhisper = { toDM: whisperToDM, open: openBox, deliverNow: tick };
  console.log("Malus DM | whispers ready");
});

function openReply(pc) {
  if (cur) { box.querySelector(".mdm-w-reply").hidden = false; return; }
  cur = { id: "reply", pc, beats: [{ text: "Whisper to the DM:" }], clips: {}, i: 0 };
  page();
  box.querySelector(".mdm-w-reply").hidden = false;
  box.querySelector(".mdm-w-reply textarea").focus();
}
