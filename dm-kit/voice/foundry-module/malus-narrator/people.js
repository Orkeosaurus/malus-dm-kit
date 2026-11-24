// Malus Narrator: the players' "People you've met" journal (2026-11-18).
// The DM keeps one card per NPC in the Malus DM folder (npcs\*.md). The bridge serves only the
// player-safe part of the cards the party has met, at /people: the name and the "Players know" text.
// The page shows the person's known picture whenever they have one, the same one their tokens wear
// (token art for known characters, 2026-11-20: looks.js works it out with the look engine; the card
// line "portrait:" is retired). On the table GM's client this keeps ONE
// journal, "People you've met" in the Handouts folder, that every player can read: one page per
// person, alphabetical. A changed text rebuilds that page; a card gone or no longer met loses
// its page. It never pops open by itself.
// The test sandbox (2026-11-19) has its own cards (sandbox\npcs, /people?mode=tutorial) and its own
// journal, "People you've met (Sandbox)" in the "Sandbox handouts" folder.
import { setTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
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

// the known picture, from the look engine (looks.js); none when the bridge or the picture list is not there yet
function pictureOf(p, mode) {
  try { return globalThis.MalusLooks?.journalPicture?.(mode === "tutorial" ? "tutorial" : "campaign", p.name) ?? null; } catch (e) { return null; }
}
export function pageHtml(p, mode = "campaign") {
  const src = p.picture !== undefined ? p.picture : pictureOf(p, mode);
  const img = src && !/mystery-man|default/i.test(src) ? `<img class="mh-portrait" src="${esc(src)}" alt="">` : "";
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
  if (!data) return;
  // a changed picture changes no card text, so the pictures are part of what is compared
  const pics = (data.people ?? []).map((p) => `${p.name}=${pictureOf(p, mode) ?? ""}`).join("|");
  const rev = `${data.rev}|${hash(pics)}`;
  if (rev === lastRev[mode]) return;
  // grouped by family or faction (the bridge's order), then by name
  const gk = (p) => [p.group ? 0 : 1, String(p.group ?? "").toLowerCase(), p.name.toLowerCase()];
  const people = [...(data.people ?? [])].filter((p) => p?.name && p?.text)
    .sort((a, b) => { const x = gk(a), y = gk(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]); });
  if (mode !== "campaign" && !(data.people ?? []).length && !game.journal.find((e) => e.getFlag("world", BOOKS[mode].flag))) {
    lastRev[mode] = rev;                      // no sandbox cards met yet: no empty journal
    return;
  }
  const j = await journal(mode);
  const key = (n) => n.trim().toLowerCase();
  const want = new Map(people.map((p, i) => [key(p.name), { p, sort: (i + 1) * 100, html: pageHtml(p, mode) }]));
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
  lastRev[mode] = rev;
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
  // (lastRev is a const object: it is emptied, never reassigned; reassigning it threw in these hooks until 2026-11-20)
  const forget = () => { for (const k of Object.keys(lastRev)) delete lastRev[k]; };
  for (const h of ["deleteJournalEntry", "deleteJournalEntryPage"]) Hooks.on(h, forget);
  Hooks.on("updateJournalEntryPage", (page, change, opts, userId) => { if (userId !== game.user.id) forget(); });
  console.log("Malus DM | people ready");
}
