// Malus Narrator: the DM speaks in Foundry's chat, and each listener plays the voice (issue #25, Build 1, brief
// project-files/briefs/dm-in-chat.md, "Build 1: the DM speaks in chat, and each listener plays the voice").
//   - The table GM's window posts each DM reply as chat messages (story.js): narration from "The DM" ("The DM
//     (Sandbox)"), each NPC line by its token on the players' scene (portrait, speech bubble) or under its name alone.
//     It hears of a reply at once over the bridge's GET /events (server-sent events: no timer in a covered window stands
//     between the DM and the table); the /state poll is the fallback. Text is posted at once, never waiting for a voice.
//   - Every login plays the clips of each DM message itself, from its own queue (voice-queue.js), on this computer only;
//     never the Claude login, nor the Gamemaster window while its PC's player is on their own login (party.js). A
//     whisper's clips play for its recipient alone (whispers.js calls hearWhisper).
//   - Controls on each login: Hush, Skip, "DM voice: on/off", a play button on each DM message (hear it again, mine
//     only); the Gamemaster login also has "Hush for everyone", and every one of them "Rules" (the rules clerk's window,
//     rules.js, #109). While the browser holds sound back, a banner asks for a
//     click; then what is more than 20 s old is dropped. Each login tells the Gamemaster window whether its sound is
//     on (health.js gives it to Check Malus).
// Pure parts are tested in tools/test/story.test.mjs and voice-queue.test.mjs; the rest in the PC step
// (dm-kit/build-test/dm-in-chat/).
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, handOver } from "./table.js";   // which window acts as the table (#135)
import { gmPCPlayerOnline } from "./party.js";
import { forViewer } from "./private.js";
import { storyMessages, storyFlags, speakerToken, toPost, dmName } from "./story.js";
import { voiceQueue } from "./voice-queue.js";
import { stopMessage, localTime } from "./dm-stopped.js";   // "the DM has stopped" (#137)

const BRIDGE = "http://127.0.0.1:30777";
const CHANNEL = "module.malus-narrator";
const VOICE = "malus-narrator/";
const MODES = ["campaign", "tutorial"];
const VOICE_KEY = "malus-dm-voice";
const IC = () => globalThis.CONST?.CHAT_MESSAGE_STYLES?.IC ?? 2;

// ---------- the table GM's window: replies into chat ----------
const posted = new Set();         // clips of the replies already in chat
const since = {};                 // per mode: the /state count read so far
const chains = {};                // per mode: one read at a time, so nothing is posted twice

// the scenes the players look at, for the mode's NPC tokens (hidden tokens never speak: a bubble would give them away)
function playerScenes(mode) {
  const want = mode === "tutorial";
  const ids = [...game.users.filter((u) => u.active && u.name !== "Claude").map((u) => u.viewedScene), game.scenes.active?.id, canvas?.scene?.id];
  return [...new Set(ids.filter(Boolean))].map((id) => game.scenes.get(id))
    .filter((s) => s && !!s.getFlag?.("world", "tutorial") === want)
    .map((s) => ({ id: s.id, tokens: s.tokens.filter((t) => !t.hidden).map((t) => ({ id: t.id, name: t.name, actorName: t.actor?.name })) }));
}

async function postReply(entry, index, mode, { whisper } = {}) {
  posted.add(entry.clip);
  const scenes = playerScenes(mode);
  for (const m of storyMessages(entry)) {
    let speaker = { alias: dmName(mode) }, opts = {};
    if (m.speaker) {
      const tk = speakerToken(scenes, m.speaker);
      const doc = tk && game.scenes.get(tk.scene)?.tokens.get(tk.token);
      if (doc) { speaker = { scene: tk.scene, token: tk.token, actor: doc.actorId ?? null, alias: tk.alias }; opts = { chatBubble: true }; }
      else speaker = { alias: m.speaker.name };
    }
    try {
      await ChatMessage.create({ speaker, style: IC(), content: `<div class="malus-dm-story">${m.html}</div>`,
        ...(whisper ? { whisper } : {}), flags: { world: storyFlags(entry, m, { mode, index }) } }, opts);
    } catch (e) { console.warn("Malus DM | story message", e); }
  }
}

async function postStop(entry, mode) {
  posted.add(entry.clip);
  try { await ChatMessage.create(stopMessage(entry, mode)); } catch (e) { console.warn("Malus DM | the DM has stopped", e); }
}

async function pull(mode) {
  if (!tableGM()) return;
  const first = since[mode] === undefined;
  let from = first ? 0 : since[mode];
  let st = await (await fetch(`${BRIDGE}/state?since=${from}&mode=${mode}`, { cache: "no-store" })).json();
  if (!first && st.count < from) {             // a new session: its history starts again at 0
    from = 0;
    st = await (await fetch(`${BRIDGE}/state?since=0&mode=${mode}`, { cache: "no-store" })).json();
  }
  const history = forViewer(st.history, null);  // the table's view: nothing private, no desk lines
  for (const { entry, index } of toPost(history, from, posted, Date.now() / 1000, { fresh: first }))
    await (entry.stop ? postStop(entry, mode) : postReply(entry, index, mode));
  since[mode] = st.count;
}

const queuePull = (mode) => {
  if (!MODES.includes(mode)) return;
  chains[mode] = (chains[mode] ?? Promise.resolve()).then(() => pull(mode)).catch(() => {});   // bridge down: next time
};

// every GM window (the hidden Claude login too, when nobody else is GM) is ready to post; only the table GM does
function initPoster() {
  if (!game.user.isGM) return;
  for (const m of game.messages) { const c = m.flags?.world?.malusDM?.clip; if (c) posted.add(c); }
  Hooks.on("createChatMessage", (m) => { const c = m.flags?.world?.malusDM?.clip; if (c) posted.add(c); });   // another GM's posts
  handOver("replies", () => [...posted].slice(-60), (clips) => { for (const c of clips) posted.add(c); });   // posted while this window was loading
  if (typeof EventSource !== "undefined") {
    const es = new EventSource(`${BRIDGE}/events`);      // reconnects by itself when the bridge restarts
    es.addEventListener("reply", (ev) => { try { queuePull(JSON.parse(ev.data).mode); } catch {} });
  }
  setInterval(() => MODES.forEach(queuePull), 1500);   // the fallback, and the first read after a reload
  MODES.forEach(queuePull);
}

// ---------- every login: its own voice ----------
const Helper = () => foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
const voiceOn = () => { try { return localStorage.getItem(VOICE_KEY) !== "0"; } catch { return true; } };
// no voice on this login: the hidden Claude login, or a GM window while the player of its PC is on their own login
const silentHere = () => game.user.name === "Claude" || (game.user.isGM && gmPCPlayerOnline());

function play(src) {
  let stopNow = null, stopped = false;
  const done = (async () => {
    let s;
    try { s = await Helper().play({ src, volume: 0.9, autoplay: true, loop: false }, false); } catch { return; }
    if (stopped) { try { s?.stop(); } catch {} return; }
    await new Promise((r) => {
      let over = false;
      const end = () => { if (!over) { over = true; r(); } };
      stopNow = () => { try { s?.stop(); } catch {} end(); };
      try { s?.addEventListener?.("end", end, { once: true }); s?.addEventListener?.("stop", end, { once: true }); } catch {}
      setTimeout(end, Math.max(1500, (s?.duration || 60) * 1000 + 500));   // never stuck on a clip that never says it ended
    });
  })();
  return { done, stop: () => { stopped = true; stopNow?.(); } };
}

const ready = (src) => fetch(src, { method: "HEAD", cache: "no-store" }).then((r) => r.ok).catch(() => false);
const Q = voiceQueue({ play, ready, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });

const clipsOf = (f) => (f?.clips ?? []).map((c) => VOICE + c + ".mp3");

function hear(msg) {
  const f = msg.flags?.world?.malusDM;
  if (f?.kind !== "story" || !f.clips?.length || silentHere() || !voiceOn()) return;
  Q.add({ id: msg.id, reply: `${f.mode}:${f.clip}`, t: msg.timestamp ?? Date.now(), clips: clipsOf(f) });
}

// a whisper's clips, for this login alone (whispers.js): w = {id, clips: [src], t}
export function hearWhisper(w) {
  if (!w?.clips?.length || silentHere() || !voiceOn()) return;
  Q.add({ id: `wh:${w.id}`, reply: `wh:${w.id}`, t: w.t ?? Date.now(), clips: w.clips });
}

// play these clips again now, on this computer only (the panel's play buttons and Replay): [src]
export function hearAgain(clips) {
  if (!clips?.length || game.user.name === "Claude") return;
  Q.again({ id: `again:${Date.now()}:${Math.random()}`, reply: `again:${Date.now()}`, t: Date.now(), clips });
}

// ---------- the sound lock, and each login's sound state for the Gamemaster window ----------
const sounds = new Map();         // on the GM windows: user id -> {name, locked, on, t}
const myState = () => ({ id: game.user.id, name: game.user.name, locked: !!game.audio?.locked, on: voiceOn(), quiet: silentHere(),
  playing: Q.status().playing });
const tell = () => { try { game.socket.emit(CHANNEL, { voiceState: myState() }); } catch {} if (game.user.isGM) sounds.set(game.user.id, { ...myState(), t: Date.now() }); };

let banner = null;
function showBanner(on) {
  if (on && !banner) {
    banner = document.createElement("div");
    banner.id = "malus-sound-banner";
    banner.textContent = "Click anywhere to hear the DM";
    document.body.appendChild(banner);
  } else if (!on && banner) { banner.remove(); banner = null; }
}

function watchLock() {
  if (!game.audio?.locked) return;
  Q.hold(true);
  showBanner(true);
  const go = () => { showBanner(false); Q.hold(false, 20000); tell(); };
  if (typeof game.audio.awaitFirstGesture === "function") game.audio.awaitFirstGesture().then(go, go);
  else document.addEventListener("pointerdown", go, { once: true, capture: true });
}

// ---------- controls ----------
// every login's DM voice, and what plays through latest.json (the opening, the test line), which is the table's one sound
function hushAll() {
  try { game.socket.emit(CHANNEL, { voiceHush: true }); } catch {}
  Q.hush();
  fetch(`${BRIDGE}/stop-voice`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
}

function buildBar() {
  const bar = document.createElement("div");
  bar.id = "malus-voicebar";
  bar.innerHTML = `<span><i class="fas fa-volume-high"></i> DM</span>
    <button class="mdm-v-hush" title="Stop the DM's voice and drop what waits (only on this computer)">Hush</button>
    <button class="mdm-v-skip" title="Jump to the DM's newest reply">Skip</button>
    <button class="mdm-v-on"></button>
    ${game.user.isGM ? `<button class="mdm-v-all" title="Stop the DM's voice on every computer">Hush for everyone</button>` : ""}
    <button class="mdm-v-rules" title="Ask the rules clerk how a rule works. Only you see the answer, and the DM isn't told."><i class="fas fa-book"></i> Rules</button>`;
  document.body.appendChild(bar);
  const onBtn = bar.querySelector(".mdm-v-on");
  const label = () => { onBtn.textContent = voiceOn() ? "DM voice: on" : "DM voice: off"; };
  onBtn.onclick = () => { try { localStorage.setItem(VOICE_KEY, voiceOn() ? "0" : "1"); } catch {} if (!voiceOn()) Q.hush(); label(); tell(); };
  label();
  bar.querySelector(".mdm-v-hush").onclick = () => Q.hush();
  bar.querySelector(".mdm-v-skip").onclick = () => Q.skip();
  bar.querySelector(".mdm-v-all")?.addEventListener("click", hushAll);
  bar.querySelector(".mdm-v-rules").onclick = () => globalThis.MalusRules?.open?.();   // the window is rules.js's (#109)
}

// a small play button on each DM message with a voice: hear it again, on this computer only
function addPlayButton(msg, el) {
  const f = msg.flags?.world?.malusDM;
  if (f?.kind !== "story" || !f.clips?.length || game.user.name === "Claude") return;
  el = el instanceof HTMLElement ? el : el?.[0];
  const head = el?.querySelector?.(".message-header .message-metadata") ?? el?.querySelector?.(".message-header");
  if (!head || head.querySelector(".mdm-hear")) return;
  const a = document.createElement("a");
  a.className = "mdm-hear";
  a.title = "Hear this again (only you)";
  a.innerHTML = '<i class="fas fa-play"></i>';
  a.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); hearAgain(clipsOf(f)); };
  head.appendChild(a);
}

const CSS = `
  .malus-dm-story p{margin:0 0 4px}
  .malus-dm-story .mdm-chat-rules{display:block;font-family:monospace;font-size:11px;opacity:.75}
  .chat-message .mdm-hear{margin-left:6px;opacity:.6;cursor:pointer}.chat-message .mdm-hear:hover{opacity:1}
  #malus-voicebar{position:fixed;bottom:44px;right:calc(var(--sidebar-width, 300px) + 24px);z-index:70;display:flex;gap:4px;align-items:center;
    background:#1d1a16e0;color:#eadfc8;border:1px solid #7a6440;border-radius:8px;padding:2px 6px;font-size:12px}
  #malus-voicebar button{width:auto;flex:0 0 auto;line-height:18px;padding:0 6px;font-size:12px}
  #malus-sound-banner{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:100;background:#7a1e12;color:#fff;
    padding:6px 18px;border-radius:8px;font-size:16px;box-shadow:0 2px 12px #000a;pointer-events:none}`;

export function initChatStory() {
  const css = document.createElement("style");
  css.textContent = CSS;
  document.head.appendChild(css);
  initPoster();
  Hooks.on("createChatMessage", (msg) => { try { hear(msg); } catch (e) { console.warn("Malus DM | story voice", e); } });
  Hooks.on("renderChatMessageHTML", (msg, el) => { try { addPlayButton(msg, el); localTime(msg, el); } catch {} });
  game.socket.on(CHANNEL, (msg) => {
    if (msg?.voiceHush) Q.hush();
    if (msg?.voiceAsk) tell();
    if (msg?.voiceState && game.user.isGM) sounds.set(msg.voiceState.id, { ...msg.voiceState, t: Date.now() });
  });
  if (game.user.name !== "Claude") { buildBar(); watchLock(); }
  tell();
  if (game.user.isGM) try { game.socket.emit(CHANNEL, { voiceAsk: true }); } catch {}
  Hooks.on("userConnected", () => setTimeout(() => { try { game.socket.emit(CHANNEL, { voiceAsk: true }); } catch {} }, 2000));   // a login that joins tells its sound
  globalThis.MalusVoice = {
    build: "dm-in-chat B1 2026-11-26",
    status: () => Q.status(),
    hush: () => Q.hush(), skip: () => Q.skip(), hushAll,
    // each active login's sound, for Check Malus (health.js) and the PC step: [{name, locked, on, quiet, playing}]
    // (as each login last told it: ask() first for a fresh answer)
    ask: () => { try { game.socket.emit(CHANNEL, { voiceAsk: true }); } catch {} tell(); },
    sounds: () => game.users.filter((u) => u.active && u.name !== "Claude").map((u) => {
      const s = sounds.get(u.id);
      return { name: u.name, locked: s ? !!s.locked : null, on: s ? !!s.on : null, quiet: s ? !!s.quiet : null, playing: s?.playing ?? null };
    }),
    postNow: () => MODES.forEach(queuePull),
    // for the PC step (dm-kit/build-test/dm-in-chat/): post a made-up reply as the table GM's window would, whispered to
    // the test's own logins (whisper: [user ids]) so nobody else's chat holds it
    postEntry: (entry, index, mode = "tutorial", whisper) => postReply(entry, index, mode, { whisper }),
  };
  console.log("Malus DM | chat story ready");
}
