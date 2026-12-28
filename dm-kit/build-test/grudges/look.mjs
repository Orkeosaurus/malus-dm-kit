// How the Book of Grudges looks, without Foundry: draws each page of grudges-view.js in a browser and saves a picture.
//   node dm-kit/build-test/grudges/look.mjs <folder for the pictures>
// Needs Playwright (the cloud container has it). Foundry's own style sheet is not here, so the PC step still looks at it;
// FOUNDRY below is what of it showed through there (2026-12-27): a dark bar on a table's head, buttons a line each, its own ticks.
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const MOD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../voice/foundry-module/malus-narrator");
const load = (f) => import(pathToFileURL(path.join(MOD, f)).href);
const E = await load("grudges-engine.js"), V = await load("grudges-view.js");
const { chromium } = createRequire(import.meta.url)("playwright");
const out = path.resolve(process.argv[2] ?? "."), ctx = { session: "s", now: 1, fortune: 2, date: "12 Vorhexen 2511" };
mkdirSync(out, { recursive: true });

let raw = { grudges: [], extra: {} };
const put = (o, inked = true) => {
  raw = E.jot(raw, o, { date: o.date ?? ctx.date });
  if (inked) raw = E.ink(raw, [E.readBook(raw).notes.at(-1).id], { ...ctx, session: Math.random() }).raw;
};
put({ offence: "Sold me a mule he swore was sound, and laughed when it died on the road", culprit: "Rolf the horse trader", payment: "the price of the mule and a public apology", date: "3 Kaldezeit 2511" });
put({ offence: "Burned my uncle's forge with him in it", culprit: "Snikrat", blood: true, date: "a hundred years ago" });
put({ offence: "Watered my ale", culprit: "the innkeeper at the ford", payment: "a full barrel" });
raw = E.settle(raw, 2, { paid: "A full barrel, and he carried it himself" }, ctx).raw;
put({ offence: "Called me a stunty before the whole taproom", culprit: "a ferryman", payment: "his hat" }, false);
put({ offence: "Trod on my foot and kept walking", culprit: "a tall Elf" }, false);
put({ offence: "Took my seat", culprit: "Otto", payment: "the seat" }, false);
const book = E.readBook(raw), name = "Borin Example", pick = [book.notes[0].id, book.notes[2].id];
const m = (view, o = {}) => ({ view, name, book, ...o });
const pages = { book: m("book"), jot: m("jot"), tonight: m("tonight", { picked: pick, quote: E.quote(raw, pick, ctx) }), settle: m("settle", { i: 1 }), pass: m("pass", { i: 0 }),
  show: m("show", { i: 0, people: [{ id: "a", name: "Miri" }, { id: "b", name: "Lambert" }] }), shown: { view: "shown", name, entry: book.entries[1] },
  first: { view: "first", name, ambitions: true }, kin: { view: "kin", name, dead: "Durin Example", count: 2 }, empty: { view: "book", name, book: E.readBook({}) } };

const FOUNDRY = `button{display:flex;width:100%;height:32px}thead{background:#2a1d3a;color:#eee;text-shadow:1px 1px #000}tbody tr:nth-child(even){background:#0003}
  input[type=checkbox]{appearance:none;width:20px;height:20px}input[type=checkbox]::before{content:"\\25A0";font-size:24px;color:#222}`;
const font = readFileSync(path.join(MOD, "fonts/caveat-brush.woff2")).toString("base64");
const browser = await chromium.launch(), p = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1280, height: 860 } });
for (const [k, model] of Object.entries(pages)) {
  await p.setContent(`<style>${FOUNDRY}*{box-sizing:border-box}body{background:#333}@font-face{font-family:MalusHandRough;src:url(data:font/woff2;base64,${font})}${V.CSS}</style>
    <section id="malus-grudges" class="${V.SMALL.has(model.view) ? "mg-small" : ""}">${V.page(model)}</section>`);
  await p.evaluate(() => document.fonts.ready);
  await p.locator("#malus-grudges").screenshot({ path: path.join(out, `${k}.png`) });
  const cut = await p.evaluate(() => { const b = document.getElementById("malus-grudges"), f = b.querySelector("footer")?.getBoundingClientRect(); return f ? f.bottom > b.getBoundingClientRect().bottom : true; });
  if (cut) console.log(`${k}: the buttons at the bottom are cut off`);
}
await browser.close();
console.log(`${Object.keys(pages).length} pages drawn in ${out}`);
