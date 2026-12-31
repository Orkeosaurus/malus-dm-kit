// Malus Narrator: what each player enjoys (issue #77, brief project-files/briefs/player-tastes.md; Dustin's answers:
// all recommended, 2026-11-26).
// The quiz: the DM writes "> Table: quiz" (or the game's owner types /quiz, from the GM login or the owner's seat, #168) and every login that plays a PC and has
// no quiz line yet gets "What do you enjoy?" as a popup of its own: each kind of play marked "love it", "fine" or
// "less please", one free line, Save or Not now. "> Table: tastes check" (or /quiz check) asks "Is this still
// right?" at the end of an adventure. /tastes (or the panel's "My tastes" button) opens a player's own note at any
// time, with what the DM has noticed in play shown read-only, and a line to correct it.
// A note never reaches another player's window: the bridge answers POST /tastes {op: "get"} with the asker's own
// note only, by the user id the relay puts there from the socket's sender (panel.js), and the relay's answer goes
// to that user's sockets alone. /state carries only who is asked and who has answered.
// Test: tools/test/tastes.test.mjs; in Foundry dm-kit/build-test/tastes/test-tastes.mjs.
import { api, direct, mode } from "./panel.js";
import { ownerAct, ownerDo } from "./owner.js";   // from the owner's seat it goes to the table's window (#168)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import { expectedPeople } from "./ready.js";
import { pcOf, gmPC, gmPCPlayerOnline, ownerHere } from "./party.js";

const CHIME = "sounds/notify.wav";
const TASTES_RX = /^\/tastes\b\s*/i;
const QUIZ_RX = /^\/quiz\b\s*/i;
const MARKS = [["love", "love it"], ["fine", "fine"], ["less", "less please"]];
const FOOT = "This is for the DM only. Nobody else at the table sees it, and you can open it again and change it at any "
  + "time (/tastes). 'Less please' is a taste: you will get less of it. Something you never want in the game is a "
  + "limit: send it with the Private button and no name is kept.";
// the tick box (practice players, issue #100 Build 3; Dustin's decision 11): off until the player ticks it
export const PRACTICE_TICK = "Let the practice players play with my tastes. Dustin reads how they played, so he may see "
  + "what this note says.";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- pure parts (tested in tools/test/tastes.test.mjs) ----------
// Should this login's window open the form for the open quiz or check? Only a login the bridge expects, that has not
// answered, and never the hidden Claude login.
export function shouldOpen(tastes, me, shown) {
  if (!tastes?.open || !me || me.name === "Claude") return false;
  if (!(tastes.expected ?? []).includes(me.id) || (tastes.answered ?? []).includes(me.id)) return false;
  return !shown?.has?.(tastes.id);
}

// The form's model: one row per kind with this player's mark (none until they mark it), the free line, and the
// read-only lines. note is the asker's own note as the bridge returned it, never anyone else's.
export function formModel(kinds, note, kind) {
  const marks = note?.marks ?? {};
  return {
    title: kind === "check" ? "Is this still right?" : "What do you enjoy?",
    rows: (kinds ?? []).map((k) => ({ id: k.id, name: k.name, means: k.means ?? "", mark: marks[k.id] ?? null })),
    words: note?.words ?? "",
    seems: kind === "quiz" ? [] : (note?.seems ?? []),
    correction: kind !== "quiz",
    // a practice login's own form has no tick box: its note is a stand-in's
    practice: note?.stand_in ? null : { on: note?.practice_ok === true },
    buttons: kind === "check" ? ["still", "changed"] : kind === "quiz" ? ["save", "notnow"] : ["save", "close"],
  };
}

// What the form sends: only marks for kinds on the list, the free line and a correction as one line of 200.
export function formAnswer(kinds, marks, words, correction, practiceOk) {
  const ids = new Set((kinds ?? []).map((k) => k.id));
  const clean = {};
  for (const [k, v] of Object.entries(marks ?? {})) if (ids.has(k) && MARKS.some(([m]) => m === v)) clean[k] = v;
  const line = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const out = { marks: clean, words: line(words), correction: line(correction) };
  if (typeof practiceOk === "boolean") out.practice_ok = practiceOk;      // only a form that showed the box sends it
  return out;
}

// ---------- in Foundry ----------
const plays = (u) => {
  if (!u || u.name === "Claude") return false;
  if (!u.isGM) return !!pcOf(u);
  return !!gmPC() && !gmPCPlayerOnline();     // as the ready check: the GM window plays a PC while its player is away
};

let box = null, shown = new Set(), lastExpect = { id: null, key: "", t: 0 }, cur = null;

function chime() {
  try {
    const H = foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
    H?.play({ src: CHIME, volume: 0.5, autoplay: true, loop: false, channel: "interface" }, false);
  } catch (e) { console.warn("Malus DM | tastes chime failed", e); }
}

function build() {
  const css = document.createElement("style");
  css.textContent = `
  #malus-tastes{position:fixed;left:50%;top:10%;transform:translateX(-50%);z-index:1001;width:520px;max-width:94vw;max-height:80vh;
    overflow:auto;padding:14px 16px 12px;background:#1d1a16f8;color:#eadfc8;border:2px solid #c9a24a;border-radius:10px;
    box-shadow:0 6px 30px #000c;font-family:var(--font-body, serif)}
  #malus-tastes[hidden]{display:none}
  #malus-tastes h2{margin:0 0 8px;border:none;color:#f1d79a;font-size:22px;text-align:center}
  #malus-tastes .mt-row{display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid #3a3127}
  #malus-tastes .mt-kind{flex:1}#malus-tastes .mt-kind small{display:block;opacity:.7;font-size:12px}
  #malus-tastes .mt-row button{width:auto;padding:0 6px;line-height:24px;font-size:12px}
  #malus-tastes .mt-row button.mt-on{background:#3d5a2a;color:#e8f5d8;outline:2px solid #f1d79a}
  #malus-tastes label{display:block;margin:10px 0 3px}
  #malus-tastes input{width:100%;color:#1d1a16}
  #malus-tastes .mt-seems{margin:10px 0 0;font-size:13px}#malus-tastes .mt-seems li{opacity:.85}
  #malus-tastes .mt-practice{display:flex;gap:8px;align-items:flex-start;margin:10px 0 0;font-size:13px}
  #malus-tastes .mt-practice input{width:auto;flex:none;margin-top:2px}
  #malus-tastes .mt-foot{margin:10px 0;font-size:12px;opacity:.8}
  #malus-tastes .mt-buttons{display:flex;gap:8px}#malus-tastes .mt-buttons button{flex:1;line-height:30px}`;
  document.head.appendChild(css);
  box = document.createElement("section");
  box.id = "malus-tastes";
  box.hidden = true;
  document.body.appendChild(box);
  box.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b || !cur) return;
    if (b.dataset.kind) {
      cur.marks[b.dataset.kind] = cur.marks[b.dataset.kind] === b.dataset.mark ? undefined : b.dataset.mark;
      for (const o of box.querySelectorAll(`button[data-kind="${b.dataset.kind}"]`)) o.classList.toggle("mt-on", cur.marks[b.dataset.kind] === o.dataset.mark);
    } else if (b.dataset.act) act(b.dataset.act);
  });
}

const warn = () => ui.notifications.warn("The DM isn't reachable for your tastes. Use the Start Malus shortcut.");

async function act(what) {
  const c = cur;
  if (!c) return;
  const words = box.querySelector(".mt-words")?.value, correction = box.querySelector(".mt-correction")?.value;
  const tick = box.querySelector(".mt-practice input");
  const a = formAnswer(c.kinds, c.marks, words, correction, tick ? tick.checked : undefined);
  const base = { id: c.id ?? "-", user_id: game.user.id, user: game.user.name, pc: pcOf(game.user)?.name ?? "" };
  try {
    if (what === "close") { /* nothing sent */ }
    else if (what === "notnow") await api("/tastes", { ...base, op: "answer", how: "notnow" });
    else if (what === "still") await api("/tastes", { ...base, op: "answer", how: "still" });
    else await api("/tastes", { ...base, op: "save", how: what === "changed" ? "changed" : "saved", ...a });
    if (what === "save" || what === "changed") ui.notifications.info("Saved. Only the DM sees it.");
  } catch { warn(); return; }
  box.hidden = true;
  cur = null;
}

async function openForm(kind, id = null) {
  if (game.user.name === "Claude") return;
  let r;
  try { r = await api("/tastes", { op: "get", user_id: game.user.id, user: game.user.name }); } catch { return warn(); }
  if (!r?.ok) {
    if (r?.off) return ui.notifications.info("The DM isn't keeping notes of what players enjoy at this table.");
    return warn();
  }
  if (!box) build();
  const m = formModel(r.kinds, r.note, kind);
  cur = { id, kind, kinds: r.kinds, marks: { ...(r.note?.marks ?? {}) } };
  const label = { save: "Save", notnow: "Not now", close: "Close", still: "Still right", changed: "Save changes" };
  box.innerHTML = `<h2>${esc(m.title)}</h2>
    ${m.rows.map((row) => `<div class="mt-row"><div class="mt-kind">${esc(row.name)}<small>${esc(row.means)}</small></div>
      ${MARKS.map(([v, t]) => `<button data-kind="${esc(row.id)}" data-mark="${v}" class="${row.mark === v ? "mt-on" : ""}">${t}</button>`).join("")}</div>`).join("")}
    <label>Anything else you want more of, or less of?</label><input class="mt-words" maxlength="200" value="${esc(m.words)}">
    ${m.correction ? `${m.seems.length ? `<div class="mt-seems">What the DM has noticed in play:<ul>${m.seems.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div>` : ""}
      <label>Is something here wrong? Say so</label><input class="mt-correction" maxlength="200">` : ""}
    ${m.practice ? `<label class="mt-practice"><input type="checkbox"${m.practice.on ? " checked" : ""}><span>${esc(PRACTICE_TICK)}</span></label>` : ""}
    <p class="mt-foot">${esc(FOOT)}</p>
    <div class="mt-buttons">${m.buttons.map((b) => `<button data-act="${b}">${label[b]}</button>`).join("")}</div>`;
  box.dataset.kind = kind;
  box.hidden = false;
}

function onState(t) {
  if (!t?.open) {                                   // the quiz closed for everyone: an unanswered form goes away
    if (cur?.id && box && !box.hidden && cur.kind !== "mine") { box.hidden = true; cur = null; }
    return;
  }
  const me = { id: game.user.id, name: game.user.name };
  if (shouldOpen(t, me, shown)) {
    shown.add(t.id);
    chime();
    openForm(t.kind, t.id);
  }
  if (!tableGM()) return;
  const people = expectedPeople(game.users.map((u) => ({ id: u.id, name: u.name, active: u.active, isGM: u.isGM, plays: plays(u) })));
  const key = JSON.stringify(people);
  if (lastExpect.id === t.id && lastExpect.key === key && Date.now() - lastExpect.t < 15000) return;
  lastExpect = { id: t.id, key, t: Date.now() };
  api("/tastes", { op: "expect", id: t.id, people }).catch(() => {});
}

export async function startQuiz(kind = "quiz") {
  if (!ownerHere(game.user)) return ui.notifications.info("Only the game's owner starts the quiz.");
  const r = await ownerDo("quiz", { kind, mode: mode() }, { what: "the quiz" });
  if (!r?.ok && !r?.told) ui.notifications.info(r?.error || "The quiz did not start.");
}
export function registerTastesOwner() {
  ownerAct("quiz", (m, user) => direct("/tastes", { op: "start", kind: m.kind === "check" ? "check" : "quiz", by: user.name, mode: m.mode === "tutorial" ? "tutorial" : "campaign" }));
}

export const openMine = () => openForm("mine");

export function initTastes() {
  registerTastesOwner();
  Hooks.on("malusState", (st) => { try { onState(st?.tastes ?? null); } catch (e) { console.warn("Malus DM | tastes failed", e); } });
  Hooks.on("chatMessage", (log, message) => {
    const m = String(message ?? "").trim();
    if (TASTES_RX.test(m)) { openMine(); return false; }
    if (QUIZ_RX.test(m)) { startQuiz(/check/i.test(m.replace(QUIZ_RX, "")) ? "check" : "quiz"); return false; }
  });
  globalThis.MalusTastes = { build: "tastes 2026-12-17", open: openMine, start: startQuiz, act,
    view: () => (box && !box.hidden ? { kind: box.dataset.kind, text: box.innerText } : null),
    mark: (kind, mark) => { if (cur) cur.marks[kind] = mark; },
    fill: (words, correction) => {
      if (!box) return;
      const w = box.querySelector(".mt-words"), c = box.querySelector(".mt-correction");
      if (w && words != null) w.value = words;
      if (c && correction != null) c.value = correction;
    } };
  console.log("Malus DM | player tastes ready");
}
