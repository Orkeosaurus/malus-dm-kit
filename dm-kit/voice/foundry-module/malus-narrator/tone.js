// Malus Narrator: the Tone button (world cards #114 Build 2, decision 14; brief project-files/briefs/world-cards.md,
// "Build 2: the Tone line"). SillyTavern's "author's note" inside the kit: where the game's owner is now, their own
// Gamemaster window or the owner's seat (#168, party.js ownerHere; never another player's window, never the hidden
// Claude login), the DM panel has a Tone button. It sets or clears one short line of mood,
// at most 150 characters, one for the campaign and one for the sandbox (the mode the window is in). Until he clears
// it, the bridge ends every story DM prompt with it (tone.py); the fight and roll desks, the handover, the helpers, the
// practice stand-ins and the rules clerk never get it. Players never see it: it is not in /state, the relay never
// carries /tone, and no other player's window has the button. Check Malus shows it while it is set.
// Tests: tools/test/tone.test.mjs; in Foundry dm-kit/build-test/world-cards/test-world-cards-b2.mjs.
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { ownerHere } from "./party.js";

export const MAX = 150;
const LABEL = { campaign: "campaign", tutorial: "sandbox" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Who has the button now (the bridge refuses the rest too, tone.refused).
export const canSet = (user) => ownerHere(user);

// The button's words and tooltip for the mode's Tone ({text, since, by} or null).
export function buttonText(tone) { return tone ? "Tone: on" : "Tone"; }   // as "Alerts: on"
export function buttonTitle(tone, mode) {
  const where = LABEL[mode] ?? "campaign";
  return tone ? `The ${where} DM's Tone line, on every story prompt until you clear it: "${tone.text}". Press to change or clear it.`
    : `Set a Tone line for the ${where} DM: one line of mood at the end of every story prompt until you clear it (players never see it).`;
}

// The dialog's body: the mode, what it does, the box with the current line, when it was set.
export function dialogContent(tone, mode) {
  const where = LABEL[mode] ?? "campaign";
  const since = tone?.since ? new Date(Number(tone.since) * 1000) : null;
  const when = since && !Number.isNaN(since.getTime())
    ? `<p class="hint">Set ${since.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${tone.by ? ` by ${esc(tone.by)}` : ""}.</p>` : "";
  return `<p>One line of mood for the ${where} DM, at the end of every story prompt until you clear it. Mood only: it never ` +
    `goes above Rule Zero, the rules or a book's facts. Players never see it.</p>` +
    `<input type="text" name="tone" maxlength="${MAX}" value="${esc(tone?.text ?? "")}" ` +
    `placeholder="e.g. bleak and rain-soaked; the town is afraid" autofocus>${when}`;
}

// What the bridge is asked for a dialog's answer: {text} to set, {clear: true}, or null for nothing.
export function request(choice, tone) {
  if (!choice || choice === "cancel") return null;
  if (choice === "clear") return tone ? { clear: true } : null;
  const text = String(choice?.text ?? "").replace(/\s+/g, " ").trim();
  if (!text) return tone ? { clear: true } : null;      // an emptied box and Set: the same as Clear
  if (tone && text === tone.text) return null;
  return { text };
}

// Read the mode's Tone, open the dialog, ask the bridge. deps: {api, mode, user, D (DialogV2), notify}. -> the new
// Tone or the old one.
export async function toneDialog(deps) {
  const { api, mode, user, D, notify } = deps;
  if (!canSet(user)) return null;
  const m = mode();
  let got;
  try { got = await api(`/tone?mode=${m}`); }
  catch { notify.warn("The DM isn't running. Use the Start Malus shortcut."); return null; }
  const tone = got?.tone ?? null;
  const buttons = [{ action: "set", label: "Set", default: true,
    callback: (event, button) => ({ text: button.form?.elements?.tone?.value ?? "" }) }];
  if (tone) buttons.push({ action: "clear", label: "Clear" });
  buttons.push({ action: "cancel", label: "Cancel" });
  const choice = await D.wait({ window: { title: `Tone (${LABEL[m] ?? "campaign"})` }, content: dialogContent(tone, m),
    buttons, rejectClose: false }).catch(() => null);
  const ask = request(choice, tone);
  if (!ask) return tone;
  let r;
  try { r = await api("/tone", { ...ask, user: user.name, user_id: user.id, gm: !!user.isGM }); }
  catch { notify.warn("The DM isn't running. Use the Start Malus shortcut."); return tone; }
  if (!r?.ok) { notify.warn(`Tone: ${r?.error ?? "the DM did not take it"}`); return tone; }
  notify.info(ask.clear ? `Tone cleared for the ${LABEL[m]} DM.` : `Tone set for the ${LABEL[m]} DM.`);
  return r.tone ?? null;
}

// The panel's button: its words follow the mode's Tone (asked every 30 s and after each press).
export function initToneButton(btn, { api, mode }) {
  if (!btn || game.user.name === "Claude") return;
  const show = (tone) => { btn.textContent = buttonText(tone); btn.title = buttonTitle(tone, mode()); };
  const look = async () => {
    if (!canSet(game.user)) return;                       // (panel.js drawOwner hides it meanwhile)
    try { show((await api(`/tone?mode=${mode()}`))?.tone ?? null); } catch { /* the bridge is not running */ }
  };
  btn.onclick = async () => {
    show(await toneDialog({ api, mode, user: game.user, D: foundry.applications.api.DialogV2, notify: ui.notifications }));
  };
  look();
  setInterval(look, 30000);
}
