// Malus Narrator: the rules clerk (2026-11-18).
// Anyone at the table can ask a rules question, with the "Rules" button on the bar beside the chat or by typing
//   /rules <question>
// in Foundry's chat. The question goes to the bridge's rules clerk (panel\rules_clerk.py: a
// separate Claude on Haiku that can open only the rulebooks), never to the DM, and costs the DM
// no turn. The answer comes back as a chat whisper to the asker only, from "Rules clerk".
// A player's own computer has no bridge: the question goes through the panel's relay to the
// table GM's client, which names the asker from the socket message's sender, never from the text.
// From the gatekeeper (2026-11-21, #35; panel\gate.py): a rules or how-to question typed anywhere at the table may be
// answered here too, and that answer ("public") is posted for everyone, under the asker's name, flagged so the chat
// forward never sends it back to the DM.
// The rules question button (2026-12-15, spec #109, brief project-files/briefs/rules-button.md): the bar's "Rules"
// button (chat-story.js) and "/rules" alone open the "Ask the rules clerk" window: one-click questions answered at once
// from the clerk's stored answers (GET /rules-quick, a stale one is asked like a typed one), a question box, the
// answer (matched to its question by the id the whisper carries), and "Asked tonight" read from the chat itself.
// Under an answer, "Ask the DM" sends the player's own private line to the DM (whispers.js, as /w gm does), and
// "Show the table" asks the table GM's window (/rules-show over the relay, panel.js) to post the clerk's own words,
// found in its whisper to that player or in the stored one-click answers, never what the player's window sent.
// The clerk does not see the asker's character. Campaign-neutral: no scene, actor or player name in this file.
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { api, relayLocal } from "./panel.js";
const BRIDGE = "http://127.0.0.1:30777";
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const RX = /^\/rules?\b\s*/i;
const TONIGHT_MS = 12 * 3600 * 1000;      // "Asked tonight": this login's clerk answers of the last 12 hours
const MAX_LEN = 500;                      // as rules_clerk.py
const UNREACHABLE = "The rules clerk isn't reachable: the DM isn't running. Use the Start Malus shortcut.";

let lastAsk = { text: "", t: 0 };
// Ask the clerk. Returns the bridge's {ok, id}; {unreachable: true} when the bridge can't be reached; null when nothing
// was asked (no text, Claude's login, the same line twice). quiet: the window shows its own line, no notice.
export async function askRules(text, { quiet = false } = {}) {
  text = String(text ?? "").trim();
  if (!text) { openRules(); return null; }
  if (game.user.name === "Claude") return null;
  // Chat Commander and the core chat hook can both see one /rules line: ask once
  if (text === lastAsk.text && Date.now() - lastAsk.t < 2000) return null;
  lastAsk = { text, t: Date.now() };
  try {
    const r = await api("/rules", { text, user_id: game.user.id, user: game.user.name });
    if (r?.ok === false) throw new Error(r.error ?? "refused");
    if (!quiet) ui.notifications.info("Asked the rules clerk. The answer comes to you alone, in the chat.");
    return r;
  } catch {
    if (!quiet) ui.notifications.warn(UNREACHABLE);
    return { unreachable: true };
  }
}

// ---------- the table GM delivers the answers ----------
export function card(item) {
  const answer = esc(item.answer)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/gm, "$1<i>$2</i>").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>")
    .replace(/^(.*)$/s, "<p>$1</p>")
    .replace(/(<br>|<p>)(Source:[^<]*)/g, '$1<span class="mrc-source">$2</span>');
  const asked = item.public ? `${esc(item.user)} asked: ` : "";
  return `<div class="malus-rules"><div class="mrc-q"><i class="fas fa-book"></i> ${asked}${esc(item.question)}</div>${answer}</div>`;
}

// The chat message for one answer: a whisper to the asker, or for everyone when the gatekeeper sent the question.
// It carries the question's id and the clerk's own words (malusRules stays true, so nothing that reads it changes):
// the asker's window matches its answer by the id, and "Show the table" posts these words, never the asker's.
export function rulesMessage(item, to) {
  const ids = item.id ? { malusRulesId: item.id, malusRulesText: { question: item.question, answer: item.answer, kind: item.kind ?? "answer" } } : {};
  const flags = { world: { malusDM: true, malusRules: true, ...(item.public ? { kind: "help" } : {}), ...ids } };
  if (item.public) return { speaker: { alias: "Rules clerk" }, content: card(item), flags };
  if (!to) return null;
  return { speaker: { alias: "Rules clerk" }, content: card(item), whisper: [to.id], flags };
}

let busy = false;
async function deliver() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    const r = await fetch(BRIDGE + "/rules-out", { cache: "no-store" });
    const items = r.ok ? (await r.json()).answers ?? [] : [];
    const done = [];
    for (const it of items) {
      const m = rulesMessage(it, game.users.get(it.user_id));
      if (m) await ChatMessage.create(m);                        // none: a private answer whose asker no longer exists
      done.push(it.id);
    }
    if (done.length) await fetch(BRIDGE + "/rules-delivered", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: done }) });
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | rules clerk", e);   // TypeError = bridge not running
  }
  busy = false;
}

// ---------- the window's pure parts (tools/test/rules.test.mjs) ----------
// The clerk's answers whispered to this login, from the chat: made by a GM window (a player can't fake one), not a
// public answer, within maxAge. Newest first: [{id, question, answer, kind, t}].
export function clerkAnswers(messages, userId, now = Date.now(), maxAge = TONIGHT_MS) {
  const out = [];
  for (const m of messages ?? []) {
    const w = m?.flags?.world;
    if (!w?.malusRules || w.kind === "help" || !w.malusRulesId || !w.malusRulesText?.question) continue;
    if (!m.author?.isGM || !(m.whisper ?? []).includes(userId)) continue;
    const t = Number(m.timestamp) || 0;
    if (now - t > maxAge) continue;
    const x = w.malusRulesText;
    out.push({ id: w.malusRulesId, question: String(x.question), answer: String(x.answer ?? ""), kind: x.kind ?? "answer", t });
  }
  return out.sort((a, b) => b.t - a.t);
}

// "Asked tonight": the clerk's whispers and the one-click answers this window opened (sessionStorage), newest first
export function tonightList(answers, quickSeen = [], now = Date.now()) {
  const quick = (quickSeen ?? []).filter((q) => q?.id && now - Number(q.t) <= TONIGHT_MS).map((q) => ({ ...q, kind: "answer", quick: true }));
  return [...(answers ?? []), ...quick].sort((a, b) => b.t - a.t);
}

// The clerk's whisper with this id to this user, of any age, or null
export const findAnswer = (messages, id, userId) => (id ? clerkAnswers(messages, userId, Date.now(), Infinity).find((a) => a.id === id) ?? null : null);

// A one-click answer from GET /rules-quick, only while its stamp matches (the bridge sends null for a stale one)
export function quickFound(quick, key) {
  const q = (quick?.questions ?? []).find((x) => x.key === key);
  return q?.answer ? { id: `quick-${key}`, key, question: q.question, answer: q.answer, kind: "answer", quick: true } : null;
}

// What "Show the table" posts: the clerk's words under the asker's name, flagged as help (never sent to the DM).
// Only a real answer: a refusal or "ask the DM" line is not for the table.
export function showMessage(found, asker) {
  if (!found?.answer || !asker?.name || (found.kind ?? "answer") !== "answer") return null;
  return rulesMessage({ id: found.id, user: asker.name, question: found.question, answer: found.answer, kind: "answer", public: true }, null);
}

// The table GM's window answers /rules-show (the relay names the sender, as it does for /rules). body: {id} for a typed
// question (an id holds a random part, so only its asker knows it), {key} for a one-click one; anything else the body
// carries is ignored. Once a question.
const shown = new Set();
export async function showForTable(body, asker, deps = {}) {
  const { messages = globalThis.game?.messages?.contents ?? [], quick = fetchQuick, create = (m) => ChatMessage.create(m) } = deps;
  if (!asker?.id || asker.name === "Claude") return { ok: false, error: "nobody asked" };
  const key = body?.key ? `quick-${body.key}` : body?.id ? String(body.id) : null;
  if (!key) return { ok: false, error: "which answer?" };
  if (shown.has(`${asker.id}:${key}`)) return { ok: true, already: true };
  const found = body.key ? quickFound(await quick(), String(body.key)) : findAnswer(messages, String(body.id), asker.id);
  const m = showMessage(found, asker);
  if (!m) return { ok: false, error: "That isn't an answer the rules clerk gave you." };
  shown.add(`${asker.id}:${key}`);
  await create(m);
  return { ok: true };
}
async function fetchQuick() {
  const r = await fetch(BRIDGE + "/rules-quick", { cache: "no-store" });
  return r.ok ? r.json() : null;
}

// "Ask the DM": the player's own private line, with what the clerk said, so the DM rules knowing it
export const askDMText = (a) => `Rules question: ${a.question}\nThe rules clerk said: ${String(a.answer ?? "").split(/\s+/).join(" ").trim()}`;

// ---------- the window (every login but Claude's) ----------
const SS_QUICK = "malus-rules-quick", SS_DONE = "malus-rules-done";
const ss = {
  get: (k, d) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
let box = null, cur = null, waiting = null, quick = null, quickNote = "";

const myAnswers = () => clerkAnswers(game.messages?.contents ?? [], game.user.id);
const list = () => tonightList(myAnswers(), ss.get(SS_QUICK, []));

function build() {
  box = document.createElement("section");
  box.id = "malus-rulesbox";
  box.hidden = true;
  box.innerHTML = `<header class="mrb-head"><i class="fas fa-book"></i> Ask the rules clerk<a class="mrb-x" title="Close"><i class="fas fa-xmark"></i></a></header>
    <div class="mrb-quick"></div>
    <div class="mrb-ask"><input class="mrb-q" maxlength="${MAX_LEN}" placeholder="How does ... work?"><button class="mrb-go">Ask</button></div>
    <p class="mrb-note">Only you see the answer, and the DM isn't told. The clerk can't see your character: name the talent, spell or Condition you mean.</p>
    <p class="mrb-wait" hidden></p>
    <div class="mrb-answer"></div>
    <div class="mrb-tonight"></div>`;
  document.body.appendChild(box);
  box.querySelector(".mrb-x").onclick = closeRules;
  box.querySelector(".mrb-go").onclick = () => askTyped();
  box.querySelector(".mrb-q").addEventListener("keydown", (ev) => {
    ev.stopPropagation();                                    // typing here never moves a token or opens a sheet
    if (ev.key === "Enter") { ev.preventDefault(); askTyped(); }
    if (ev.key === "Escape") closeRules();
  });
  box.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-quick],[data-act],[data-open]");
    if (!b) return;
    if (b.dataset.quick) clickQuick(b.dataset.quick);
    else if (b.dataset.act === "dm") askDM();
    else if (b.dataset.act === "show") showTable();
    else if (b.dataset.open) { cur = list().find((e) => e.id === b.dataset.open) ?? cur; render(); }
  });
  drag(box, box.querySelector(".mrb-head"));
}

// a movable box: drag it by its title
function drag(el, handle) {
  handle.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest(".mrb-x")) return;
    const r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const move = (e) => Object.assign(el.style, { left: `${Math.max(0, e.clientX - dx)}px`, top: `${Math.max(0, e.clientY - dy)}px`, right: "auto", bottom: "auto" });
    const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  });
}

function render() {
  if (!box) return;
  const q = box.querySelector(".mrb-quick");
  const made = (quick ?? []).filter((x) => x.made);
  q.innerHTML = quickNote ? `<p class="mrb-note">${esc(quickNote)}</p>`
    : made.map((x) => `<button data-quick="${esc(x.key)}" title="${esc(x.question)}">${esc(x.label)}</button>`).join("");
  const w = box.querySelector(".mrb-wait");
  w.hidden = !waiting;
  w.textContent = waiting ? (waiting.error ?? "The clerk is looking it up... (answers take 10 to 60 seconds)") : "";
  const a = box.querySelector(".mrb-answer");
  if (!cur) a.innerHTML = "";
  else {
    const done = ss.get(SS_DONE, {}), dm = done[`dm:${cur.id}`], sh = done[`show:${cur.id}`];
    a.innerHTML = `${card(cur)}<div class="mrb-acts">
      <button data-act="dm" ${dm ? "disabled" : ""} title="Send this question and the clerk's answer to the DM as your private line, for a ruling. It costs the DM a turn.">${dm ? "Sent to the DM" : "Ask the DM"}</button>
      ${cur.kind === "answer" ? `<button data-act="show" ${sh ? "disabled" : ""} title="Post this answer in the chat for everyone, under your name. The DM isn't told.">${sh ? "Shown" : "Show the table"}</button>` : ""}</div>`;
  }
  const items = list();
  box.querySelector(".mrb-tonight").innerHTML = items.length ? `<h4>Asked tonight</h4><ul>${items.map((e) =>
    `<li><a data-open="${esc(e.id)}" class="${cur?.id === e.id ? "mrb-cur" : ""}">${esc(e.question)}</a></li>`).join("")}</ul>` : "";
}

async function loadQuick() {
  try {
    const r = await api("/rules-quick");
    quick = r?.questions ?? [];
    quickNote = "";
  } catch {
    quick = [];
    quickNote = UNREACHABLE;
  }
  render();
  return quick;
}

async function ask(text) {
  text = String(text ?? "").trim();
  if (!text) return;
  waiting = { question: text, id: null };
  render();
  const r = await askRules(text, { quiet: true });
  if (!r?.id) {
    waiting = r?.unreachable ? { question: text, error: UNREACHABLE } : null;
    render();
    return;
  }
  waiting.id = r.id;
  const already = myAnswers().find((x) => x.id === r.id);     // a refusal can come back before the bridge's reply
  if (already) { waiting = null; cur = already; }
  render();
}

function askTyped() {
  const input = box?.querySelector(".mrb-q");
  const text = input?.value ?? "";
  if (!text.trim()) return;
  input.value = "";
  ask(text);
}

async function clickQuick(key) {
  const fresh = quickFound({ questions: await loadQuick() }, key);   // looked at again: a stale answer is never shown
  const q = (quick ?? []).find((x) => x.key === key);
  if (!fresh) { if (q) ask(q.question); return; }
  const seen = ss.get(SS_QUICK, []).filter((e) => e.id !== fresh.id);
  ss.set(SS_QUICK, [...seen, { ...fresh, t: Date.now() }]);
  cur = { ...fresh, t: Date.now() };
  waiting = null;
  render();
}

function mark(what) {
  const done = ss.get(SS_DONE, {});
  done[`${what}:${cur.id}`] = 1;
  ss.set(SS_DONE, done);
}

async function askDM() {
  if (!cur || ss.get(SS_DONE, {})[`dm:${cur.id}`]) return;
  const toDM = game.malusWhisper?.toDM;
  if (!toDM) return ui.notifications.warn("The private line to the DM isn't ready. Try again in a moment.");
  const a = cur;
  await toDM(askDMText(a));
  cur = a;
  mark("dm");
  render();
}

async function showTable() {
  if (!cur || cur.kind !== "answer" || ss.get(SS_DONE, {})[`show:${cur.id}`]) return;
  const a = cur;
  if (a.quick) {                       // the table gets the clerk's answer as it stands now: the one shown here, or none
    const fresh = quickFound({ questions: await loadQuick() }, a.key);
    if (!fresh) return ui.notifications.info("The clerk is answering that one again for a new table rule. Click it again in a minute.");
    if (fresh.answer !== a.answer) {
      cur = { ...fresh, t: Date.now() };
      ss.set(SS_QUICK, [...ss.get(SS_QUICK, []).filter((e) => e.id !== fresh.id), cur]);
      render();
      return ui.notifications.info("The clerk's answer changed with a new table rule. Read it, then show it again.");
    }
  }
  try {
    const r = await api("/rules-show", a.quick ? { key: a.key } : { id: a.id });
    if (r?.ok === false) throw new Error(r.error);
  } catch (e) {
    return ui.notifications.warn(e?.message && !/relay|GM online|fetch/i.test(e.message) ? e.message
      : "The table's own login isn't on, so the answer can't be posted.");
  }
  cur = a;
  mark("show");
  render();
}

// an answer for this login arrived in the chat: the one waited for shows; the list follows in any case
function onMessage(msg) {
  const [a] = clerkAnswers([msg], game.user.id);
  if (!a || !box) return;
  if (waiting?.id && a.id === waiting.id) { waiting = null; cur = a; }
  else if (!waiting && !box.hidden) cur = a;                      // a /rules typed in the chat while the window is open
  render();
}

export function openRules() {
  if (game.user.name === "Claude") return;
  if (!box) build();
  box.hidden = false;
  if (waiting?.id) {                                               // answered while the window was closed
    const a = myAnswers().find((x) => x.id === waiting.id);
    if (a) { waiting = null; cur = a; }
  }
  render();
  loadQuick();
  box.querySelector(".mrb-q").focus();
}

export function closeRules() { if (box) box.hidden = true; }

const CSS = `.malus-rules .mrc-q{font-style:italic;opacity:.8;margin:0 0 4px}.malus-rules p{margin:0 0 4px}
  .malus-rules .mrc-source{display:block;font-size:11px;opacity:.75;margin-top:2px}
  #malus-rulesbox{position:fixed;bottom:80px;right:calc(var(--sidebar-width, 300px) + 24px);z-index:1001;width:380px;max-width:94vw;
    max-height:72vh;overflow:auto;padding:0 12px 10px;background:#1d1a16f8;color:#eadfc8;border:2px solid #c9a24a;border-radius:10px;
    box-shadow:0 6px 30px #000c;font-family:var(--font-body, serif);font-size:14px}
  #malus-rulesbox[hidden]{display:none}
  #malus-rulesbox .mrb-head{cursor:move;user-select:none;font-weight:bold;color:#f1d79a;padding:8px 0 6px;display:flex;gap:6px;align-items:center}
  #malus-rulesbox .mrb-x{margin-left:auto;cursor:pointer;opacity:.8}
  #malus-rulesbox .mrb-quick{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px}
  #malus-rulesbox button{width:auto;flex:0 0 auto;line-height:22px;padding:0 8px;font-size:12px}
  #malus-rulesbox .mrb-ask{display:flex;gap:4px}#malus-rulesbox .mrb-ask input{flex:1;color:#1d1a16}
  #malus-rulesbox .mrb-note{font-size:11px;opacity:.75;margin:4px 0}
  #malus-rulesbox .mrb-wait{font-style:italic;margin:6px 0}
  #malus-rulesbox .mrb-answer .malus-rules{margin:8px 0 4px;padding:6px 8px;background:#2a241c;border-radius:6px}
  #malus-rulesbox .mrb-acts{display:flex;gap:6px;margin-bottom:6px}
  #malus-rulesbox .mrb-tonight h4{margin:8px 0 2px;border:none;font-size:13px;color:#f1d79a}
  #malus-rulesbox .mrb-tonight ul{margin:0;padding-left:16px}#malus-rulesbox .mrb-tonight a{cursor:pointer}
  #malus-rulesbox .mrb-tonight a.mrb-cur{font-weight:bold}`;

export function initRules() {
  // /rules typed in chat: asked on the asker's own client and never posted or sent to the DM; /rules alone opens the window
  Hooks.on("chatMessage", (log, message) => {
    if (!RX.test(String(message ?? "").trim())) return;
    askRules(String(message).trim().replace(RX, ""));
    return false;
  });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/rules", module: "malus-narrator", description: "Ask the rules clerk (only you see the answer)",
        icon: "<i class='fas fa-book'></i>", requiredRole: "NONE",
        callback: (chat, parameters) => { askRules(parameters); return {}; } });
    } catch (e) { console.warn("Malus DM | /rules not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  setInterval(deliver, 3000);
  relayLocal("/rules-show", (body, sender) => showForTable(body, sender));
  Hooks.on("createChatMessage", (msg) => { try { onMessage(msg); } catch (e) { console.warn("Malus DM | rules window", e); } });
  const css = document.createElement("style");
  css.textContent = CSS;
  document.head.appendChild(css);
  globalThis.MalusRules = {
    build: "rules button #109 2026-12-15", ask: askRules, open: openRules, close: closeRules,
    // for the PC step: what the window shows, and its buttons pressed by name
    view: () => (box ? { open: !box.hidden, waiting: waiting ? { ...waiting } : null, current: cur ? { ...cur } : null,
      quick: (quick ?? []).filter((x) => x.made).map((x) => x.label), tonight: list().map((e) => e.question), text: box.innerText } : null),
    type: (text) => { if (!box) openRules(); box.querySelector(".mrb-q").value = text; askTyped(); },
    quick: (key) => clickQuick(key), act: (what) => (what === "dm" ? askDM() : what === "show" ? showTable() : null),
  };
  console.log("Malus DM | rules clerk ready");
}
