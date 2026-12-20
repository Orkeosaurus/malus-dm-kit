// Malus Narrator: the players' "What we know" journal, its pure part (world cards #114 Build 2, decision 6; brief
// project-files/briefs/world-cards.md). The bridge's GET /known gives, for each world card the DM has marked
// `known: true`, only its name and its "Players know" text, grouped Places, Groups, Things, Lore, Table rulings
// (world_cards.known). This turns that into the journal's pages: one page per group, in that order, each entry a
// heading with its "Players know" under it (the small markdown the guide uses: paragraphs, "- " lists, bold, italic).
// No picture, no card path, nothing else of a card: the bridge never sends more. known.js is its hands in Foundry.
// No Foundry here. Tests: tools/test/known.test.mjs.
import { mdToHtml, hash } from "./guide-engine.js";

export { hash };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// The journal's pages, in the bridge's order: [{key, name, html}]. A group with no written entry has no page.
export function knownPages(data) {
  const out = [];
  for (const g of data?.groups ?? []) {
    const entries = (g?.entries ?? []).filter((e) => String(e?.name ?? "").trim() && String(e?.text ?? "").trim());
    if (!g?.key || !entries.length) continue;
    const body = entries.map((e) => `<h2>${esc(String(e.name).trim())}</h2>${mdToHtml(e.text)}`).join("");
    out.push({ key: String(g.key), name: String(g.name ?? g.key), html: `<div class="malus-handout malus-known">${body}</div>` });
  }
  return out;
}

// What to write so the journal's pages are `want`: {create, update, drop}. have: [{id, key, name, sort, hash}] (a page
// with no key is not one of ours and is left alone; hash null forces a rewrite, e.g. after a hand edit).
export function plan(have, want, format = 1) {
  const wanted = new Map(want.map((p, i) => [p.key, { ...p, sort: (i + 1) * 100, h: hash(p.html) }]));
  const drop = [], update = [];
  for (const page of have) {
    if (!page.key) continue;
    const w = wanted.get(page.key);
    if (!w) { drop.push(page.id); continue; }
    if (page.hash !== w.h || page.name !== w.name || page.sort !== w.sort)
      update.push({ _id: page.id, name: w.name, sort: w.sort, "text.content": w.html, "flags.world.malusKnownHash": w.h });
    wanted.delete(page.key);
  }
  const create = [...wanted.values()].map((w) => ({ name: w.name, type: "text", sort: w.sort,
    text: { content: w.html, format }, flags: { world: { malusKnownPage: w.key, malusKnownHash: w.h } } }));
  return { create, update, drop };
}
