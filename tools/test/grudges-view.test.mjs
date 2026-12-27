// Tests for the Book of Grudges' pages (malus-narrator/grudges-view.js): what a player reads and can press on each one.
// Pure HTML, no Foundry. Run: node --test tools/test/*.test.mjs. How it looks: dm-kit/build-test/grudges/look.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const load = (f) => import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href);
const E = await load("grudges-engine.js"), V = await load("grudges-view.js");

const words = (html) => html.replace(/<(?:input|textarea|button)[^>]*title="([^"]*)"[^>]*>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const acts = (html) => [...html.matchAll(/data-act="([a-z-]+)"(?: data-(?:i|id|to)="([^"]*)")?/g)].map((m) => (m[2] === undefined ? m[1] : `${m[1]}:${m[2]}`));
const CTX = { session: "s1", now: 1, fortune: 3, date: "12 Vorhexen 2511" };
let raw = { grudges: [
  { offence: "Cheated <b>me</b> & laughed", perpetrator: "Otto", blood: false, resolved: false },
  { offence: "Burned the forge", perpetrator: "Snikrat", blood: true, resolved: false },
  { offence: "Called me a stunty", perpetrator: "a ferryman", blood: false, resolved: false }], extra: {} };
raw = E.settle(raw, 2, { paid: "a public apology" }, CTX).raw;
raw = E.jot(raw, { offence: "Spilled my ale", culprit: "Willi", payment: "a new barrel" }, { date: CTX.date });
raw = E.jot(raw, { offence: "Sneezed on my beard", culprit: "Willi", payment: "an apology" }, { date: CTX.date });
const model = (o = {}) => ({ name: "Gundrik Gimlisnev", book: E.readBook(raw), ...o });

test("the book: its five columns, a Blood Grudge marked, a settled one struck through with its date and what was paid", () => {
  const h = V.page(model({ view: "book" }));
  for (const head of ["Grudge", "Grudge Against", "What would settle it", "Date of Grudge", "Date Satisfied"]) assert.match(h, new RegExp(`<th[^>]*>${head}</th>`));
  assert.match(h, /mg-blood[^]*Burned the forge/);
  assert.match(h, /<tr class="mg-settled"[^>]*>[^]*Called me a stunty[^]*12 Vorhexen 2511[^]*a public apology/);
  assert.match(words(h), /Gundrik/);
  assert.match(h, /Cheated me &amp; laughed/);
  assert.doesNotMatch(h, /<b>me/);
  assert.deepEqual(acts(h).filter((a) => /:\d/.test(a)), ["settle:0", "pass:0", "show:0", "settle:1", "pass:1", "show:1", "show:2"], "nothing removes an entry");
  assert.deepEqual(acts(h).filter((a) => !/:/.test(a)), ["jot", "tonight", "close"]);
  assert.match(words(h), /In pencil.*Spilled my ale.*Willi/);
});

test("an empty book says how it starts; with no pencil notes there is nothing to ink", () => {
  const h = V.page({ view: "book", name: "Gundrik", book: E.readBook({ grudges: [], extra: {} }) });
  assert.match(words(h), /three Grudges.*one.*Blood Grudge/i);
  assert.ok(!acts(h).includes("tonight"));
});

test("the ink page: a box for each pencil note, what each costs as it is picked, and the reason when it is too many", () => {
  const ids = E.readBook(raw).notes.map((n) => n.id);
  const h = V.page(model({ view: "tonight", picked: ids, quote: E.quote(raw, ids, CTX), tonight: true }));
  assert.match(words(h), /Tonight's Grudges/);
  assert.equal([...h.matchAll(/type="checkbox"[^>]*checked/g)].length, 2);
  assert.match(words(h), /free.*costs 1 Fortune at the next session's start/s);
  assert.match(words(h), /cannot be taken out/i);
  const none = V.page(model({ view: "tonight", picked: [], quote: E.quote(raw, [], CTX) }));
  assert.match(none, /data-act="ink" disabled/);
  const poor = V.page(model({ view: "tonight", picked: ids, quote: E.quote(raw, ids, { ...CTX, fortune: 0 }) }));
  assert.match(words(poor), /Pick fewer/);
  assert.match(poor, /data-act="ink" disabled/);
});

test("the small pages: jotting, settling (a Blood Grudge asks by whose hand), passing on, showing", () => {
  assert.match(V.page(model({ view: "jot" })), /name="offence"[^]*name="culprit"[^]*name="payment"[^]*name="blood"/);
  assert.match(words(V.page(model({ view: "settle", i: 0 }))), /What was paid/);
  assert.match(words(V.page(model({ view: "settle", i: 1 }))), /Who slew them/);
  assert.match(words(V.page(model({ view: "pass", i: 0 }))), /Otto.*died.*closest kin/s);
  const s = V.page(model({ view: "show", i: 0, people: [{ id: "u1", name: "Miri" }] }));
  assert.deepEqual(acts(s), ["send:u1", "back"]);
  assert.match(words(V.page(model({ view: "show", i: 0, people: [] }))), /Nobody else/);
  assert.match(V.page(model({ view: "jot", note: E.readBook(raw).notes[0] })), /value="Willi"[^]*value="a new barrel"[^]*data-act="write" data-id="n1"/, "a note written over");
  const short = E.readBook(E.jot(raw, { offence: "Trod on my foot" }));
  assert.match(words(V.page(model({ view: "tonight", book: short }))), /Trod on my foot.*still needs who did it and what would settle it/);
  assert.match(V.page(model({ view: "jot", error: "Write what was done first." })), /mg-error[^>]*>Write what was done first\./);
});

test("a page shown by someone else: that one entry, nothing to press but Close", () => {
  const h = V.page({ view: "shown", name: "Gundrik Gimlisnev", entry: E.readBook(raw).entries[0] });
  assert.match(words(h), /Gundrik shows you a page.*Cheated me &amp; laughed.*Otto/s);
  assert.deepEqual(acts(h), ["close"]);
});

test("the first time: Grudges in place of Ambitions is the player's choice; kin of a dead dwarf are asked too", () => {
  const h = V.page({ view: "first", name: "Gundrik Gimlisnev", ambitions: true });
  assert.match(words(h), /in place of (?:personal )?Ambitions/);
  assert.match(words(h), /Ambitions on your sheet stay/i);
  assert.deepEqual(acts(h), ["keep", "close"]);
  const k = V.page({ view: "kin", name: "Thorin", dead: "Gundrik Gimlisnev", count: 2 });
  assert.match(words(k), /Was Gundrik .*kin.*2 open Grudges/s);
  assert.deepEqual(acts(k), ["inherit", "close"]);
});
