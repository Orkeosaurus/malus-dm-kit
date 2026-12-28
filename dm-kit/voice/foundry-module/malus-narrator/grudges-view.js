// Malus Narrator: the Book of Grudges' pages as HTML (brief project-files/briefs/book-of-grudges.md). Pure: a model in, a
// string out; grudges.js puts it in the window and takes the presses (data-act, with data-i an entry's place, data-id a
// pencil note's id, data-to a login's id). Tests: tools/test/grudges-view.test.mjs; its look on this file alone:
// dm-kit/build-test/grudges/look.mjs.
// model: {view, name (the character), book (grudges-engine.js readBook), error?} and, by view:
//   book; jot {note?: the pencil note written over}; tonight {picked: [ids], quote}; settle {i}; pass {i}; show {i, people: [{id, name}]};
//   shown {entry}: a page someone shows this window; first {ambitions}; kin {dead, count}
import { START, XP, BLOOD_XP, first, missing } from "./grudges-engine.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const btn = (act, label, { data = "", cls = "", title = "", off = false } = {}) =>
  `<button type="button" data-act="${act}"${data ? ` ${data}` : ""}${cls ? ` class="${cls}"` : ""}${title ? ` title="${esc(title)}"` : ""}${off ? " disabled" : ""}>${label}</button>`;
const foot = (...b) => `<footer>${b.join("")}</footer>`;
const field = (name, label, { value = "", hint = "", long = false } = {}) => `<label><span>${label}</span>${long
  ? `<textarea name="${name}" rows="2" maxlength="300">${esc(value)}</textarea>`
  : `<input type="text" name="${name}" maxlength="160" value="${esc(value)}">`}${hint ? `<small>${hint}</small>` : ""}</label>`;
const BLOOD = `<span class="mg-blood" title="Only the culprit's death settles it">Blood Grudge</span>`;
const against = (e) => esc(e.culprit) || "<i>nobody named</i>";
const quoted = (e) => `<blockquote>${e.blood ? `${BLOOD} ` : ""}${esc(e.offence) || "<i>no offence written</i>"}<br><small>against ${against(e)}</small></blockquote>`;

function row(e) {
  const i = `data-i="${e.i}"`;
  const presses = [...(e.settled ? [] : [
    btn("settle", "Settled", { data: i, title: "The Grudge was paid: write what for" }),
    btn("pass", "Passes on", { data: i, title: "The culprit died without paying: it passes to their closest kin, liege or master" })]),
  btn("show", "Show", { data: i, title: "Show this one page to someone" })];
  return `<tr${e.settled ? ` class="mg-settled"` : ""}><td>${e.blood ? `${BLOOD} ` : ""}<span class="mg-words">${esc(e.offence)}</span><div class="mg-press">${presses.join("")}</div></td>
    <td><span class="mg-words">${against(e)}</span>${e.from ? `<small>once ${esc(e.from)}'s</small>` : ""}</td>
    <td><span class="mg-words">${e.payment ? esc(e.payment) : e.blood ? "their death" : ""}</span></td><td>${esc(e.date)}</td>
    <td>${e.settled ? `${esc(e.settledDate) || "settled"}${e.paid ? `<small>${esc(e.paid)}</small>` : ""}` : ""}</td></tr>`;
}
const note = (n, extra = "") => `<span class="mg-pencil">${esc(n.offence)}</span>${n.culprit ? ` <span class="mg-pencil">(${esc(n.culprit)})</span>` : ""}${n.blood ? ` ${BLOOD}` : ""}${extra}`;

const VIEWS = {
  book({ book }) {
    const n = book.entries.length;
    return `${n ? `<table><thead><tr><th>Grudge</th><th>Grudge Against</th><th>What would settle it</th><th>Date of Grudge</th><th>Date Satisfied</th></tr></thead>
        <tbody>${book.entries.map(row).join("")}</tbody></table>`
      : `<p class="mg-empty">Nothing is written here yet. A dwarf starts with up to three Grudges, one of them a Blood Grudge at most. Jot down who wronged you, then write it in ink.</p>`}
      ${book.notes.length ? `<section class="mg-notes"><h3>In pencil</h3><ul>${book.notes.map((x) =>
        `<li>${note(x)}${btn("edit", "Change", { data: `data-id="${esc(x.id)}"`, cls: "mg-edit" })}${btn("rub", "&times;", { data: `data-id="${esc(x.id)}"`, cls: "mg-rub", title: "Rub it out" })}</li>`).join("")}</ul></section>` : ""}
      ${book.owed ? `<p class="mg-owed">You start the next session with ${book.owed} Fortune less, for the extra Grudges.</p>` : ""}
      ${foot(btn("jot", "Jot down"), book.notes.length ? btn("tonight", "Write in ink") : "", btn("close", "Close"))}`;
  },
  jot({ note: n = {} }) {
    return `<h3>${n.id ? "Write it over" : "Jot it down"}</h3><p>In pencil, for now. You choose what goes in ink when the session ends.</p>
      ${field("offence", "What was done", { long: true, value: n.offence })}
      ${field("culprit", "Who did it", { value: n.culprit, hint: "A name, or as near as you know: a gang, a goblin with two missing teeth." })}
      ${field("payment", "What would settle it", { value: n.payment, hint: "An apology, coin, labour: what you hold to be fair. It can wait until the ink." })}
      <label class="mg-tick"><input type="checkbox" name="blood"${n.blood ? " checked" : ""}><span>A Blood Grudge: grievous harm, a broken oath, a monstrous foe. Only their death settles it.</span></label>
      ${foot(btn("write", "Write it down", n.id ? { data: `data-id="${esc(n.id)}"` } : {}), btn("back", "Back"))}`;
  },
  tonight({ book, picked = [], quote }) {
    const how = new Map((quote?.plan ?? []).map((p) => [p.id, p.how]));
    const cost = { starting: "one of your starting Grudges", free: "free", fortune: "costs 1 Fortune at the next session's start" };
    const start = Math.max(0, START - book.entries.length);
    return `<h3>Tonight's Grudges</h3><p>One new Grudge is free at a session's end; each more costs 1 Fortune when the next one starts.${start
      ? ` Your book is new: ${start} may go in as starting Grudges.` : ""} Once in ink it cannot be taken out, only settled.</p>
      ${book.notes.length ? `<ul class="mg-pick">${book.notes.map((x) => `<li><label class="mg-tick"><input type="checkbox" data-pick="${esc(x.id)}"${picked.includes(x.id) ? " checked" : ""}>
        <span>${note(x)}${missing(x).length ? ` <small class="mg-short">still needs ${missing(x).join(" and ")}</small>` : ""}${how.has(x.id) ? ` <small class="mg-cost-${how.get(x.id)}">${cost[how.get(x.id)]}</small>` : ""}</span></label>${missing(x).length ? btn("edit", "Add it", { data: `data-id="${esc(x.id)}"`, cls: "mg-edit" }) : ""}</li>`).join("")}</ul>`
      : `<p class="mg-empty">Nothing in pencil. Did nobody wrong you tonight? An old grievance will do: jot it down first.</p>`}
      ${quote?.error ? `<p class="mg-error">${esc(quote.error)}</p>` : ""}
      ${foot(btn("ink", "Write in ink", { off: !quote?.plan?.length || !!quote?.error }), btn("jot", "Jot down"), btn("back", "Not tonight"))}`;
  },
  settle({ book, i }) {
    const e = book.entries.find((x) => x.i === i);
    return `<h3>Settled</h3>${quoted(e)}${e.payment ? `<p>It was to be settled by: ${esc(e.payment)}</p>` : ""}
      ${field("paid", e.blood ? "Who slew them, and how?" : "What was paid?", { long: true,
        hint: e.blood ? "It counts by your own hand, or by an ally's or kin's on your behalf." : "In a few words, as the book will keep it." })}
      ${foot(btn("strike", "Strike it out", { data: `data-i="${i}"` }), btn("back", "Back"))}`;
  },
  pass({ book, i }) {
    const e = book.entries.find((x) => x.i === i);
    return `<h3>Passes on</h3>${quoted(e)}<p>If ${esc(e.culprit) || "the culprit"} died and the Grudge was not paid, it falls to their closest kin, their liege or their master.
      Not sure who that is? Ask the DM.</p>${field("heir", "Who bears it now?")}${foot(btn("pass-on", "Write the name in", { data: `data-i="${i}"` }), btn("back", "Back"))}`;
  },
  show({ book, i, people = [] }) {
    const e = book.entries.find((x) => x.i === i);
    return `<h3>Show this page</h3>${quoted(e)}${people.length ? `<p>To whom? They see this one page, nothing else.</p><div class="mg-people">${people.map((p) =>
      btn("send", esc(p.name), { data: `data-to="${esc(p.id)}"` })).join("")}</div>` : "<p>Nobody else is in the game now.</p>"}${foot(btn("back", "Back"))}`;
  },
  shown: ({ name, entry: e }) => `<h3>${esc(first(name))} shows you a page</h3><table class="mg-one"><tbody>
      <tr><th>Grudge</th><td>${e.blood ? `${BLOOD} ` : ""}${esc(e.offence)}</td></tr><tr><th>Grudge Against</th><td>${against(e)}</td></tr>
      ${e.payment ? `<tr><th>What would settle it</th><td>${esc(e.payment)}</td></tr>` : ""}${e.date ? `<tr><th>Date of Grudge</th><td>${esc(e.date)}</td></tr>` : ""}
      ${e.settled ? `<tr><th>Date Satisfied</th><td>${esc(e.settledDate) || "settled"}${e.paid ? `: ${esc(e.paid)}` : ""}</td></tr>` : ""}</tbody></table>${foot(btn("close", "Close"))}`,
  first: ({ name, ambitions }) => `<h3>Keep a Book of Grudges?</h3><p>${esc(first(name))} may keep Grudges in place of personal Ambitions (Dwarf Player's Guide): one or the other, not both.
      You write down who wronged you; settling a Grudge earns ${XP} XP, a Blood Grudge ${BLOOD_XP}. Meeting someone you bear one against calls for a Cool Test.</p>
      ${ambitions ? "<p>The Ambitions on your sheet stay as they are, but earn nothing while you keep the book.</p>" : ""}
      <p>Only you and the DM can read the book.</p>${foot(btn("keep", "Keep a book"), btn("close", "Not now"))}`,
  kin: ({ dead, name, count }) => `<h3>The dead leave their Grudges</h3><p>Was ${esc(first(dead))} kin to ${esc(first(name))}? Then ${count === 1 ? "the 1 open Grudge" : `the ${count} open Grudges`}
      in ${esc(first(dead))}'s book ${count === 1 ? "goes" : "go"} into yours, at no cost.</p>${foot(btn("inherit", "Yes, take them over"), btn("close", "No, they were not kin"))}`,
};

// The pages that need no wide window.
export const SMALL = new Set(["jot", "settle", "pass", "show", "shown", "first", "kin"]);

export function page(m) {
  const own = !["shown", "first", "kin"].includes(m.view);
  return `<header><h2>Book of Grudges</h2>${own ? `<p>${esc(m.name)}</p>` : ""}</header>${m.error ? `<p class="mg-error">${esc(m.error)}</p>` : ""}${VIEWS[m.view](m)}`;
}

export const CSS = `
  #malus-grudges{position:fixed;left:50%;top:8%;transform:translateX(-50%);z-index:1001;width:820px;max-width:94vw;max-height:82vh;overflow:auto;
    padding:18px 24px 14px;background:#ead7b0;color:#2a1f14;border:10px solid #4a2c18;border-radius:6px;
    box-shadow:inset 0 0 50px #8a6a3a66,0 8px 34px #000c;font-family:"CaslonAntique",var(--font-serif,Georgia),serif;font-size:16px;line-height:1.4}
  #malus-grudges[hidden]{display:none}
  #malus-grudges.mg-small{width:520px}
  #malus-grudges header{text-align:center;border-bottom:3px double #6b1e10;margin:0 0 10px;padding:0 0 4px}
  #malus-grudges h2{margin:0;border:none;color:#6b1e10;font-family:"Modesto Condensed",var(--font-serif,Georgia),serif;font-size:32px;line-height:1.1}
  #malus-grudges header p{margin:0;font-style:italic}
  #malus-grudges h3{margin:0 0 6px;border:none;color:#3a2814;font-size:20px;font-weight:700}
  #malus-grudges p{margin:0 0 8px}
  #malus-grudges table{width:100%;margin:0 0 10px;border-collapse:collapse;background:none;border:none;color:inherit}
  #malus-grudges thead,#malus-grudges tbody,#malus-grudges tr{background:none;border:none;color:inherit;text-shadow:none}
  #malus-grudges th{padding:3px 8px;text-align:left;font-size:13px;color:#5a4630;background:none;border-bottom:1px solid #7a6440;white-space:nowrap}
  #malus-grudges td{padding:6px 8px;vertical-align:top;border-bottom:1px solid #7a644055;background:none}
  #malus-grudges td small,#malus-grudges label small{display:block;font-size:13px;color:#5a4630}
  #malus-grudges .mg-settled .mg-words{text-decoration:line-through;text-decoration-color:#6b1e10;text-decoration-thickness:2px;opacity:.7}
  #malus-grudges .mg-blood{display:inline-block;padding:0 6px;border-radius:3px;background:#7a1610;color:#fbeee0;font-size:12px;line-height:18px;text-decoration:none}
  #malus-grudges button{display:inline-flex;align-items:center;justify-content:center;width:auto;height:auto;min-height:0;padding:3px 14px;border:1px solid #7a6440;border-radius:4px;background:#f6ecd2;color:#2a1f14;font:inherit;font-size:15px;line-height:1.5;cursor:pointer}
  #malus-grudges button:hover,#malus-grudges button:focus-visible{background:#fff8e4;box-shadow:0 0 0 2px #6b1e1088;outline:none}
  #malus-grudges button[disabled]{opacity:.45;cursor:default;box-shadow:none}
  #malus-grudges .mg-press{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}#malus-grudges .mg-press button{padding:0 7px;font-size:13px}
  #malus-grudges thead th:first-child{width:36%}
  #malus-grudges .mg-one th{width:150px;vertical-align:top;padding-top:7px}
  #malus-grudges .mg-notes,#malus-grudges .mg-owed{border-top:1px dashed #7a6440;padding-top:8px}
  #malus-grudges ul{list-style:none;margin:0 0 8px;padding:0}#malus-grudges li{margin:2px 0}
  #malus-grudges .mg-pencil{font-family:"MalusHandRough","CaslonAntique",serif;font-size:20px;color:#4d4a47}
  #malus-grudges .mg-edit{padding:0 7px;margin-left:8px;font-size:13px}#malus-grudges .mg-short{display:inline;color:#7a1610}
  #malus-grudges .mg-pick li{display:flex;align-items:baseline;justify-content:space-between}
  #malus-grudges .mg-rub{padding:0 7px;margin-left:8px;border:none;background:none;font-size:18px;line-height:1.1;color:#6b1e10}
  #malus-grudges .mg-empty{font-style:italic;text-align:center;padding:14px 20px}
  #malus-grudges .mg-error{padding:6px 10px;border-left:4px solid #7a1610;background:#7a161018;color:#5e1009}
  #malus-grudges blockquote{margin:0 0 10px;padding:6px 12px;border-left:3px solid #7a6440;background:#7a644018}
  #malus-grudges label{display:block;margin:0 0 10px}#malus-grudges label>span{display:block;font-weight:700}
  #malus-grudges label.mg-tick{display:flex;gap:8px;align-items:flex-start}#malus-grudges label.mg-tick>span{font-weight:400}
  #malus-grudges input[type=text],#malus-grudges textarea{width:100%;height:auto;padding:5px 8px;border:1px solid #7a6440;border-radius:3px;background:#fbf4e0;color:#2a1f14;font:inherit}
  #malus-grudges input[type=checkbox]{appearance:none;position:relative;flex:none;width:18px;height:18px;margin:3px 0 0;border:1px solid #7a6440;border-radius:3px;background:#fbf4e0;opacity:1;cursor:pointer}
  #malus-grudges input[type=checkbox]::before,#malus-grudges input[type=checkbox]::after{content:none}
  #malus-grudges input[type=checkbox]:checked::after{content:"\\2713";position:absolute;inset:0;font:700 17px/16px Georgia,serif;text-align:center;color:#6b1e10}
  #malus-grudges input[type=checkbox]:focus-visible{outline:2px solid #6b1e1088}
  #malus-grudges .mg-cost-fortune{display:inline;color:#7a1610;font-weight:700}#malus-grudges .mg-cost-free,#malus-grudges .mg-cost-starting{display:inline}
  #malus-grudges .mg-people{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}
  #malus-grudges footer{position:sticky;bottom:-8px;display:flex;gap:8px;justify-content:flex-end;margin-top:8px;padding:6px 0;background:linear-gradient(90deg,#ead7b000,#ead7b0 40px,#ead7b0 calc(100% - 20px),#ead7b0aa)}
  .malus-grudges-open{width:auto;height:auto;min-height:0;margin-left:6px;padding:0 8px;line-height:20px;font-size:12px}`;
