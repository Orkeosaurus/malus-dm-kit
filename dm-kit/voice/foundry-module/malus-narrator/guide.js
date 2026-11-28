// Malus Narrator: the players' guide journal (2026-11-28, thread "Write a players' guide to the DM"; Dustin: "yes" to
// having the guide as a Foundry journal the players can open).
// The repo's dm-kit/players-guide.md is deployed by tools\deploy.ps1 to the world's dm-helper folder. On the table GM's
// client (the active GM login that isn't "Claude", else the active GM) this keeps ONE journal, "Players' guide" in the
// Handouts folder, that every player can read: one page per part of the guide (guide-engine.js). A changed part
// rewrites that page only; a part gone loses its page; an unchanged file writes nothing. It never pops open by itself.
// The file is the master: a guide page edited by hand while the writing window is open (by any login, that one too) is
// put back on the next check. An edit made while no GM window is open stays until that part of the file changes. This
// code's own writes carry the option malusGuide, so they are not taken for hand edits.
// Campaign-neutral: the guide names no campaign or PC. Tests: tools/test/guide.test.mjs; in Foundry
// dm-kit/build-test/players-guide/test-guide.mjs.
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { guidePages, plan, hash } from "./guide-engine.js";

const NAME = "Players' guide";
const FLAG = "malusGuide";
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const url = () => `worlds/${game.world.id}/dm-helper/players-guide.md`;
const observer = () => CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;

let last = null;                  // the fingerprint of the file this window last put in the journal
const edited = new Set();         // guide pages someone edited by hand since: rewritten from the file

export const guideJournal = () => game.journal.find((e) => e.getFlag("world", FLAG)) ?? null;

// Bring the journal in line with the guide's text. env.folder: the folder a new journal goes in (the tests' own).
// -> {create, update, drop} counts, or null when nothing was looked at.
export async function syncGuide(text, env = {}) {
  const rev = hash(String(text ?? ""));
  if (rev === last && !edited.size) return null;
  const pages = guidePages(text);
  if (!pages.length) { last = rev; return null; }   // an empty or broken file never empties the journal
  let j = guideJournal();
  if (!j) {
    const folder = env.folder ? await env.folder() : await (await import("./handouts.js")).handoutFolder();
    j = await JournalEntry.create({ name: NAME, folder: folder?.id ?? null,
      ownership: { default: observer() }, flags: { world: { [FLAG]: true } } });
  }
  const have = [...j.pages].map((p) => ({ id: p.id, key: p.getFlag("world", "malusGuidePage") ?? null, name: p.name,
    sort: p.sort, hash: edited.has(p.id) ? null : (p.getFlag("world", "malusGuideHash") ?? null) }));
  const todo = plan(have, pages, CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML);
  const ownWrite = { malusGuide: true };             // read by the hooks below: not a hand edit
  if (todo.drop.length) await j.deleteEmbeddedDocuments("JournalEntryPage", todo.drop, ownWrite);
  if (todo.update.length) await j.updateEmbeddedDocuments("JournalEntryPage", todo.update, ownWrite);
  if (todo.create.length) await j.createEmbeddedDocuments("JournalEntryPage", todo.create, ownWrite);
  if (j.ownership?.default !== observer()) await j.update({ "ownership.default": observer() });
  const n = { create: todo.create.length, update: todo.update.length, drop: todo.drop.length };
  if (n.create || n.update || n.drop)
    console.log(`Malus DM | ${NAME}: ${n.create} added, ${n.update} changed, ${n.drop} removed`);
  edited.clear();
  last = rev;
  return n;
}

let busy = false, warned = false;
async function tick() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    const r = await fetch(url(), { cache: "no-store" });
    if (r.ok) { warned = false; await syncGuide(await r.text()); }
    else if (!warned) { warned = true; console.warn(`Malus DM | ${NAME}: ${url()} is missing (${r.status}): run tools\\deploy.ps1`); }
  } catch (e) {
    if (!warned) { warned = true; console.warn(`Malus DM | ${NAME}`, e); }   // once, not every minute
  }
  busy = false;
}

export function initGuide() {
  setTimeout(tick, 5000);
  setInterval(tick, 60000);
  // the journal or a page deleted: build it again on the next check; a guide page edited by hand: put it back
  const forget = () => { last = null; };
  Hooks.on("deleteJournalEntry", (j) => { if (j.getFlag?.("world", FLAG)) forget(); });
  Hooks.on("deleteJournalEntryPage", (p, opts) => { if (!opts?.malusGuide && p.parent?.getFlag?.("world", FLAG)) forget(); });
  Hooks.on("updateJournalEntryPage", (p, change, opts) => {
    if (!opts?.malusGuide && p.parent?.getFlag?.("world", FLAG) && p.getFlag?.("world", "malusGuidePage")) edited.add(p.id);
  });
  globalThis.MalusGuide = { sync: () => { last = null; return tick(); }, journal: guideJournal };
  console.log("Malus DM | players' guide ready");
}
