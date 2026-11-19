// Malus Narrator: the players' "People you've met" journal (2026-11-18).
// The DM keeps one card per NPC in the Malus DM folder (npcs\*.md). The bridge serves only the
// player-safe part of the cards the party has met, at /people: the name, the "Players know" text
// and, when the card allows it, the actor's picture. On the table GM's client this keeps ONE
// journal, "People you've met" in the Handouts folder, that every player can read: one page per
// person, alphabetical. A changed text rebuilds that page; a card gone or no longer met loses
// its page. It never pops open by itself.
// The test sandbox (2026-11-19) has its own cards (sandbox\npcs, /people?mode=tutorial) and its own
// journal, "People you've met (Sandbox)" in the "Sandbox handouts" folder.
import { handoutFolder } from "./handouts.js";
const BRIDGE = "http://127.0.0.1:30777";
const BOOKS = {
  campaign: { name: "People you've met", flag: "malusPeople", folder: undefined },
  tutorial: { name: "People you've met (Sandbox)", flag: "malusPeopleSandbox", folder: "Sandbox handouts" },
};
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const paras = (text) => String(text).split(/\n{2,}/).map((p) =>
  `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<i>$2</i>").replace(/\n/g, "<br>")}</p>`).join("");

export function pageHtml(p) {
  const actor = p.portrait && p.actor ? game.actors?.getName?.(p.actor) : null;
  const img = actor?.img && !/mystery-man|default/i.test(actor.img) ? `<img class="mh-portrait" src="${esc(actor.img)}" alt="">` : "";
  const grp = p.group ? `<p class="mh-group"><i>${esc(p.group)}</i></p>` : "";
  return `<div class="malus-handout malus-people"><h2>${esc(p.name)}</h2>${grp}${img}${paras(p.text)}</div>`;
}

async function journal(mode = "campaign") {
  const b = BOOKS[mode] ?? BOOKS.campaign;
  const j = game.journal.find((e) => e.getFlag("world", b.flag));
  if (j) return j;
  return JournalEntry.create({ name: b.name, folder: (await handoutFolder(b.folder)).id,
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER }, flags: { world: { [b.flag]: true } } });
}

// a short fingerprint of a page's HTML, kept in a page flag (Foundry may tidy the stored HTML,
// so the stored text is never compared directly)
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

const lastRev = {};
export async function sync(data, mode = "campaign") {
  if (!data || data.rev === lastRev[mode]) return;
  // grouped by family or faction (the bridge's order), then by name
  const gk = (p) => [p.group ? 0 : 1, String(p.group ?? "").toLowerCase(), p.name.toLowerCase()];
  const people = [...(data.people ?? [])].filter((p) => p?.name && p?.text)
    .sort((a, b) => { const x = gk(a), y = gk(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]); });
  if (mode !== "campaign" && !(data.people ?? []).length && !game.journal.find((e) => e.getFlag("world", BOOKS[mode].flag))) {
    lastRev[mode] = data.rev;                 // no sandbox cards met yet: no empty journal
    return;
  }
  const j = await journal(mode);
  const key = (n) => n.trim().toLowerCase();
  const want = new Map(people.map((p, i) => [key(p.name), { p, sort: (i + 1) * 100, html: pageHtml(p) }]));
  const drop = [], update = [];
  for (const page of j.pages) {
    const k = page.getFlag("world", "malusPerson");
    const w = k && want.get(k);
    if (!w) { drop.push(page.id); continue; }
    if (page.getFlag("world", "malusPersonHash") !== hash(w.html) || page.name !== w.p.name || page.sort !== w.sort)
      update.push({ _id: page.id, name: w.p.name, sort: w.sort, "text.content": w.html, "flags.world.malusPersonHash": hash(w.html) });
    want.delete(k);
  }
  const create = [...want].map(([k, w]) => ({ name: w.p.name, type: "text", sort: w.sort,
    text: { content: w.html, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML }, flags: { world: { malusPerson: k, malusPersonHash: hash(w.html) } } }));
  if (drop.length) await j.deleteEmbeddedDocuments("JournalEntryPage", drop);
  if (update.length) await j.updateEmbeddedDocuments("JournalEntryPage", update);
  if (create.length) await j.createEmbeddedDocuments("JournalEntryPage", create);
  if (j.ownership.default !== CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER)
    await j.update({ "ownership.default": CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER });
  if (drop.length || update.length || create.length)
    console.log(`Malus DM | ${j.name}: ${create.length} added, ${update.length} changed, ${drop.length} removed`);
  lastRev[mode] = data.rev;
}

let busy = false;
async function tick() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    for (const mode of ["campaign", "tutorial"]) {
      const r = await fetch(BRIDGE + "/people?mode=" + mode, { cache: "no-store" });
      if (r.ok) await sync(await r.json(), mode);
    }
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | people", e);   // TypeError = bridge not running
  }
  busy = false;
}

export function initPeople() {
  setInterval(tick, 10000);
  setTimeout(tick, 2000);
  // the journal was deleted or a page edited by hand: build it again on the next tick
  for (const h of ["deleteJournalEntry", "deleteJournalEntryPage"]) Hooks.on(h, () => { lastRev = null; });
  Hooks.on("updateJournalEntryPage", (page, change, opts, userId) => { if (userId !== game.user.id) lastRev = null; });
  console.log("Malus DM | people ready");
}
