// Malus Narrator: a player writes a letter (slow mail, issue #183; brief project-files/briefs/slow-mail.md).
// Each window's own side: the small form (/letter, "Write a letter" in the player's papers) and the Send button on an open
// letter their PC holds. The letter becomes a paper (handouts.js) in that PC's hands, in the player's own words: code reads none of
// them. Send tells the DM once and moves nothing: the DM settles it in play and sends it (mail.js). Nobody else's screen
// shows any of this. A PC who cannot write (no Read/Write, Core p. 142) has someone set it down, and the DM hears who.
// What is typed is kept in this window until the letter is made, so a closed form or a bridge that is off loses nothing.
// Campaign-neutral. In Foundry: dm-kit/build-test/slow-mail/test-mail.mjs.
import { askTable } from "./handouts.js";
import { canSend, first, writesIn } from "./papers-view.js";
import { pcOf } from "./party.js";
import { commonTongue } from "./common-tongue.js";
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

export const BUILD = "letters 2027-01-01 (#183)";
const RX_LETTER = /^\/letter\b/i;
const MAX = 3000;          // the bridge's own limit (handouts.py LETTER_MAX)
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const claude = () => game.user.name === "Claude";

function languages(actor) {
  let literate = null;
  try { literate = game.polyglot?.provider?.getUserLanguages?.(actor)?.[1] ?? null; } catch { /* no Polyglot */ }
  return writesIn({ literate, languages: game.polyglot?.provider?.languages ?? {}, common: commonTongue() });
}

// ---------- the form ----------
let draft = { to: "", at: "", text: "", penned: "", language: "" }, form = null;
const html = (pc, langs, why) => `<div class="mdm-letter">${why ? `<p class="mdm-letter-why">${esc(why)}</p>` : ""}
  <label>To whom <input type="text" name="to" maxlength="60" value="${esc(draft.to)}" autofocus></label>
  <label>Where they are <input type="text" name="at" maxlength="60" value="${esc(draft.at)}"></label>
  ${langs && !langs.length ? `<label>${esc(pc)} cannot write. Who sets it down? <input type="text" name="penned" maxlength="60" value="${esc(draft.penned)}"></label>` : ""}
  ${langs && langs.length > 1 ? `<label>Written in <select name="language">${langs.map((l) => `<option value="${esc(l.key)}"${l.key === draft.language ? " selected" : ""}>${esc(l.label)}</option>`).join("")}</select></label>` : ""}
  <label>Your words <textarea name="text" rows="9" maxlength="${MAX}">${esc(draft.text)}</textarea></label></div>`;
const read = (el) => { for (const k of Object.keys(draft)) { const f = el?.querySelector?.(`.mdm-letter [name="${k}"]`); if (f) draft[k] = f.value; } };

// Opens the form in this window. Answers when it is closed.
export async function open({ why = "" } = {}) {
  const actor = pcOf(game.user);
  if (claude() || !actor) { if (!claude()) ui.notifications.warn("This login plays no character, so it writes no letters."); return null; }
  if (form?.rendered) { form.bringToFront?.(); return null; }
  const pc = first(actor.name), langs = languages(actor);
  const mine = form = new foundry.applications.api.DialogV2({ window: { title: `${pc} writes a letter` }, position: { width: 460 }, content: html(pc, langs, why),
    buttons: [{ action: "write", label: "Write it", icon: "fas fa-feather", default: true, callback: (ev, btn, dialog) => { read(dialog?.element ?? btn?.form); form = null; write(pc, langs); } },
      { action: "keep", label: "Not now", callback: (ev, btn, dialog) => { read(dialog?.element ?? btn?.form); } }] });
  mine.addEventListener?.("close", () => { if (form === mine) form = null; }, { once: true });
  await mine.render(true);
  const el = mine.element;
  el?.addEventListener("input", () => read(el));           // kept as it is typed, however the form is closed
  return true;
}

// What was typed goes to the table's window; it comes back as a paper in the PC's hands and opens here.
export async function write(pc, langs = null) {
  const cannot = langs && !langs.length;
  const lang = langs?.length ? draft.language || langs[0].key : "";
  const again = (why) => { open({ why }); return { ok: false, why }; };
  if (!draft.to.trim() || !draft.at.trim() || !draft.text.trim()) return again("A letter needs someone to go to, where they are, and words.");
  if (cannot && !draft.penned.trim()) return again(`${pc} cannot write, so someone must set it down for them.`);
  const r = await askTable("letter", { op: "write", to: draft.to, at: draft.at, text: draft.text, penned: cannot ? draft.penned : "", language: lang && lang !== commonTongue() ? lang : "" });
  if (!r?.ok) return again(`The letter was not written: ${r?.why ?? r?.text ?? "no answer"}. Your words are still here.`);
  draft = { to: "", at: "", text: "", penned: "", language: "" };
  ui.notifications.info("The letter is in your hands. Send it with the button on it, or say so in play.");
  for (let i = 0; i < 20; i++) {
    const entry = game.journal.find((j) => j.getFlag("world", "handout")?.id === r.id);
    if (entry) { entry.sheet.render(true); break; }
    await new Promise((res) => setTimeout(res, 500));
  }
  return r;
}

// ---------- Send, on the open letter ----------
function onRender(app, el) {
  const entry = app?.document, f = entry?.getFlag?.("world", "handout");
  if (!f?.letter || !canSend({ claude: claude(), viewerPC: pcOf(game.user)?.name ?? null, holder: f.holder, gone: f.gone, letter: f.letter })) return;
  el = el instanceof HTMLElement ? el : el?.[0];
  const bar = el?.querySelector?.(".mdm-paper-pass");
  if (!bar || bar.querySelector('[data-op="send"]')) return;
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.op = "send";
  b.innerHTML = '<i class="fas fa-paper-plane"></i> Send';
  b.onclick = (ev) => { ev.preventDefault(); send(entry).catch((e) => console.error("Malus DM | letters", e)); };
  bar.append(b);
}
export async function send(entry, { sure = false } = {}) {
  const f = entry.getFlag("world", "handout") ?? {};
  if (!sure && !(await foundry.applications.api.DialogV2.confirm({ window: { title: "Send the letter?" }, rejectClose: false,
    content: `<p>To ${esc(f.letter?.to)}, in ${esc(f.letter?.at)}. The DM hears of it with the table's next line, and how it goes and what it costs is settled in play.</p>` }).catch(() => false))) return null;
  const r = await askTable("letter", { op: "send", id: f.id });
  if (r?.ok) ui.notifications.info("The DM will hear that you want to send it.");
  else ui.notifications.warn(`Not sent: ${r?.why ?? r?.text ?? "no answer"}.`);
  return r;
}

let last = 0;
const command = () => {
  if (claude() || Date.now() - last < 1500) return;          // Chat Commander and the core hook both see it
  last = Date.now();
  open().catch((e) => console.error("Malus DM | /letter", e));
};
export function initLetters() {
  const css = document.createElement("style");
  css.textContent = `.mdm-letter{display:flex;flex-direction:column;gap:8px}.mdm-letter label{display:flex;flex-direction:column;gap:2px;font-size:13px}
    .mdm-letter textarea{resize:vertical;min-height:150px;font-size:15px;line-height:1.4}.mdm-letter .mdm-letter-why{margin:0;color:var(--color-level-warning,#ee9b3a)}`;
  document.head.appendChild(css);
  Hooks.on("renderJournalEntrySheet", onRender);             // after handouts.js's own, which draws the bar it goes in
  Hooks.on("chatMessage", (log, message) => { if (!RX_LETTER.test(String(message ?? "").trim())) return; command(); return false; });
  const register = (cc) => {
    try {
      cc?.register?.({ name: "/letter", module: "malus-narrator", description: "Write a letter in your character's own hand (only you)",
        icon: "<i class='fas fa-feather'></i>", requiredRole: "NONE", callback: () => { command(); return {}; } });
    } catch (e) { console.warn("Malus DM | /letter not registered with Chat Commander", e); }
  };
  if (game.chatCommands) register(game.chatCommands);
  Hooks.on("chatCommandsReady", register);
  globalThis.MalusLetters = { build: BUILD, open, send, write: (d) => { Object.assign(draft, d); const a = pcOf(game.user); return a ? write(first(a.name), languages(a)) : null; } };
  console.log("Malus DM | players' letters ready");
}
