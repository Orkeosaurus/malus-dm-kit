// Malus Narrator: the players' guide journal, its pure part (2026-11-28, thread "Write a players' guide to the DM").
// dm-kit/players-guide.md (deployed beside the DM Helper's files, worlds/<world>/dm-helper/players-guide.md) becomes
// one journal every player can read, "Players' guide": one page per "## " part, the text before the first part on the
// first page, the "# " title left out (the journal has its own name). guide.js is its hands in Foundry.
// The markdown is the small set the guide uses: "###" headings, paragraphs, "- " lists (two spaces a level, a line
// indented under an item goes on with it), tables with a "| --- |" line, **bold**, *italic* and `code`.
// No Foundry here. Tests: tools/test/guide.test.mjs.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// One line of text: escaped first, code spans kept as they are, then bold and italic.
export function inline(text) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (m, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/\*\*(?=\S)(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^\w*])\*(?=\S)(.+?)(?<=\S)\*(?![\w*])/g, "$1<i>$2</i>");
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${codes[Number(i)]}</code>`);
}

// A table row's cells; a "|" inside `code` is part of its cell.
function cells(line) {
  const out = [];
  let cur = "", code = false;
  for (const ch of line.trim()) {
    if (ch === "`") code = !code;
    if (ch === "|" && !code) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  if (out.length && out[0].trim() === "") out.shift();
  if (out.length && out[out.length - 1].trim() === "") out.pop();
  return out.map((c) => c.trim());
}
const isRule = (line) => /^\s*\|?\s*:?-{3,}/.test(line ?? "");

// List entries ({depth, text}) as nested <ul>s.
function listHtml(entries) {
  let i = 0, html = "";
  const list = (depth) => {
    let out = "<ul>";
    while (i < entries.length && entries[i].depth === depth) {
      let li = inline(entries[i].text);
      i++;
      if (i < entries.length && entries[i].depth > depth) li += list(entries[i].depth);
      out += `<li>${li}</li>`;
    }
    return out + "</ul>";
  };
  while (i < entries.length) html += list(entries[i].depth);
  return html;
}

export function mdToHtml(md) {
  const lines = String(md ?? "").replace(/\r\n?/g, "\n").split("\n");
  let html = "", para = [], items = [];
  const flush = () => {
    if (para.length) html += `<p>${inline(para.join(" "))}</p>`;
    if (items.length) html += listHtml(items);
    para = []; items = [];
  };
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n];
    if (!line.trim()) { flush(); continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { flush(); html += `<h${h[1].length}>${inline(h[2].trim())}</h${h[1].length}>`; continue; }
    if (/^\s*\|/.test(line) && isRule(lines[n + 1])) {
      flush();
      const head = cells(line);
      n += 1;
      const body = [];
      while (n + 1 < lines.length && /^\s*\|/.test(lines[n + 1])) body.push(cells(lines[++n]));
      html += "<table><thead><tr>" + head.map((c) => `<th>${inline(c)}</th>`).join("") + "</tr></thead><tbody>" +
        body.map((r) => "<tr>" + r.map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") + "</tbody></table>";
      continue;
    }
    const li = line.match(/^( *)- (.*)$/);
    if (li) {
      if (para.length) { html += `<p>${inline(para.join(" "))}</p>`; para = []; }
      items.push({ depth: Math.floor(li[1].length / 2), text: li[2].trim() });
      continue;
    }
    if (items.length && /^ {2,}\S/.test(line)) { items[items.length - 1].text += " " + line.trim(); continue; }
    if (items.length) flush();
    para.push(line.trim());
  }
  flush();
  return html;
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// A part's key, the page's lasting name: its heading without the part number ("1. How it works" -> "how-it-works"), so
// renumbering or moving a part keeps its page. A key used already, or none at all, gets the part's place after it.
function keys(names) {
  const seen = new Set();
  return names.map((name, i) => {
    let k = slug(name.replace(/^\d+[.)]?\s+/, "")) || "part";
    if (seen.has(k)) k = `${k}-${i + 1}`;
    seen.add(k);
    return k;
  });
}

// The journal's pages, in order: [{key, name, html}].
export function guidePages(md) {
  const lines = String(md ?? "").replace(/\r\n?/g, "\n").split("\n").filter((l) => !/^#\s/.test(l));
  const parts = [];
  let intro = [], cur = null;
  for (const line of lines) {
    const h = line.match(/^##\s+(.*)$/);
    if (h) { cur = { name: h[1].trim(), body: [] }; parts.push(cur); continue; }
    (cur ? cur.body : intro).push(line);
  }
  const k = keys(parts.map((p) => p.name));
  return parts.map((p, i) => ({
    key: k[i], name: p.name,
    html: `<div class="malus-guide">${mdToHtml((i === 0 ? [...intro, "", ...p.body] : p.body).join("\n"))}</div>`,
  }));
}

// A short fingerprint of a page's HTML, kept in a page flag (Foundry may tidy the stored HTML, so the stored text is
// never compared directly). The same one people.js uses.
export const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

// What to write so the journal matches the file. have: the journal's pages as [{id, key, name, sort, hash}] (key null:
// a page code did not make, left alone; hash null: unknown, so rewritten). want: guidePages(). format: Foundry's HTML
// page format (1). flag: the world flags that mark a page as code's and keep its fingerprint (the players' "What we
// know" journal, known-engine.js, has its own).
export function plan(have, want, format = 1, flag = { page: "malusGuidePage", hash: "malusGuideHash" }) {
  const wanted = new Map(want.map((p, i) => [p.key, { ...p, sort: (i + 1) * 100, h: hash(p.html) }]));
  const drop = [], update = [];
  for (const page of have) {
    if (!page.key) continue;
    const w = wanted.get(page.key);
    if (!w) { drop.push(page.id); continue; }
    if (page.hash !== w.h || page.name !== w.name || page.sort !== w.sort)
      update.push({ _id: page.id, name: w.name, sort: w.sort, "text.content": w.html, [`flags.world.${flag.hash}`]: w.h });
    wanted.delete(page.key);
  }
  const create = [...wanted.values()].map((w) => ({ name: w.name, type: "text", sort: w.sort,
    text: { content: w.html, format }, flags: { world: { [flag.page]: w.key, [flag.hash]: w.h } } }));
  return { create, update, drop };
}
