// Malus Narrator: the players' "What we know" journal (world cards #114 Build 2, decision 6; brief
// project-files/briefs/world-cards.md). The DM keeps world cards for what it made up that lasts (dm-kit\world\,
// sandbox\world\); a card it marks `known: true` shows its "Players know" here, and nothing else of it: the bridge's
// GET /known sends only names and that text (world_cards.known). On the table GM's client (the active GM login that
// isn't "Claude", else the active GM) this keeps ONE journal per mode that every player can read: "What we know" in the
// Handouts folder, and "What we know (Sandbox)" in "Sandbox handouts". One page per group (Places, Groups, Things,
// Lore, Table rulings), entries by name, no picture (known-engine.js). No journal is made until a card is known; a
// group with nothing known loses its page. A page edited by hand is put back from the cards. It never pops open.
// Tests: tools/test/known.test.mjs; in Foundry dm-kit/build-test/world-cards/test-world-cards-b2.mjs.
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { knownPages, plan, hash } from "./known-engine.js";

const BRIDGE = "http://127.0.0.1:30777";
export const BOOKS = {
  campaign: { name: "What we know", flag: "malusKnown", folder: undefined },
  tutorial: { name: "What we know (Sandbox)", flag: "malusKnownSandbox", folder: "Sandbox handouts" },
};
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const observer = () => CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER;
const book = (mode) => BOOKS[mode] ?? BOOKS.campaign;

const lastRev = {};               // the bridge's rev each mode's journal was last put in line with
const edited = new Set();         // pages someone edited by hand since: rewritten from the cards

export const knownJournal = (mode = "campaign") => game.journal.find((e) => e.getFlag("world", book(mode).flag)) ?? null;

// Bring a mode's journal in line with GET /known's answer. env.folder(name): the folder a new journal goes in (the
// tests' own). -> {create, update, drop} counts, or null when nothing was looked at.
export async function syncKnown(data, mode = "campaign", env = {}) {
  if (!data || !Array.isArray(data.groups)) return null;
  const b = book(mode);
  let j = knownJournal(mode);
  const handEdited = j ? [...j.pages].filter((p) => edited.has(p.id)) : [];
  if (data.rev && data.rev === lastRev[mode] && !handEdited.length) return null;
  const pages = knownPages(data);
  if (!j && !pages.length) { lastRev[mode] = data.rev; return null; }   // nothing known yet: no empty journal
  if (!j) {
    const folder = env.folder ? await env.folder(b.folder) : await (await import("./handouts.js")).handoutFolder(b.folder);
    j = await JournalEntry.create({ name: b.name, folder: folder?.id ?? null,
      ownership: { default: observer() }, flags: { world: { [b.flag]: true } } });
  }
  const have = [...j.pages].map((p) => ({ id: p.id, key: p.getFlag("world", "malusKnownPage") ?? null, name: p.name,
    sort: p.sort, hash: edited.has(p.id) ? null : (p.getFlag("world", "malusKnownHash") ?? null) }));
  const todo = plan(have, pages, CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML);
  const ownWrite = { malusKnown: true };                  // read by the hooks below: not a hand edit
  if (todo.drop.length) await j.deleteEmbeddedDocuments("JournalEntryPage", todo.drop, ownWrite);
  if (todo.update.length) await j.updateEmbeddedDocuments("JournalEntryPage", todo.update, ownWrite);
  if (todo.create.length) await j.createEmbeddedDocuments("JournalEntryPage", todo.create, ownWrite);
  if (j.ownership?.default !== observer()) await j.update({ "ownership.default": observer() });
  const n = { create: todo.create.length, update: todo.update.length, drop: todo.drop.length };
  if (n.create || n.update || n.drop)
    console.log(`Malus DM | ${j.name}: ${n.create} added, ${n.update} changed, ${n.drop} removed`);
  for (const p of handEdited) edited.delete(p.id);
  lastRev[mode] = data.rev;
  return n;
}

let busy = false;
async function tick() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    for (const mode of ["campaign", "tutorial"]) {
      const r = await fetch(`${BRIDGE}/known?mode=${mode}`, { cache: "no-store" });
      if (r.ok) await syncKnown(await r.json(), mode);
    }
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | what we know", e);   // TypeError = bridge not running
  }
  busy = false;
}

export function initKnown() {
  setInterval(tick, 10000);
  setTimeout(tick, 2500);
  // the journal or a page deleted: build it again on the next tick; a page edited by hand: put it back
  // (lastRev is a const object: it is emptied, never reassigned)
  const forget = () => { for (const k of Object.keys(lastRev)) delete lastRev[k]; };
  const ours = (j) => Object.values(BOOKS).some((b) => j?.getFlag?.("world", b.flag));
  Hooks.on("deleteJournalEntry", (j) => { if (ours(j)) forget(); });
  Hooks.on("deleteJournalEntryPage", (p, opts) => { if (!opts?.malusKnown && ours(p.parent)) forget(); });
  Hooks.on("updateJournalEntryPage", (p, change, opts) => {
    if (!opts?.malusKnown && ours(p.parent) && p.getFlag?.("world", "malusKnownPage")) edited.add(p.id);
  });
  globalThis.MalusKnown = { sync: () => { forget(); return tick(); }, journal: knownJournal, hash };
  console.log("Malus DM | what we know ready");
}
