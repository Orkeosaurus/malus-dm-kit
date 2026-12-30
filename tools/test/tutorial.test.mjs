// The guided tutorial's cloud checks (spec #101, brief project-files/briefs/tutorial-adventure.md): the lesson list, the six
// ready-made characters against the Core Rulebook's steps, the set's rules, and the story notes' shape. The made-up faults
// show each check bites; the rest run on the real files in dm-kit/sandbox/tutorial/.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { bookLoad, checkCharacter, checkPacked, checkSet, coreIndex, DIR, lintLessons, lintNote, lintTips, readJson, ROOT } from "../tutorial/check.mjs";
import { pcNames } from "../adventure/pack.mjs";

const T = readJson(path.join(DIR, "tutorial.json"));
const C = readJson(path.join(DIR, "characters.json")).characters;
const IDX = coreIndex();
const clone = (x) => JSON.parse(JSON.stringify(x));

// the players and their PCs, from the campaign log (the PC's first word, and the player named first in its notes)
function partyNames() {
  const out = new Set(pcNames());
  const log = path.join(ROOT, "dm-kit", "campaign-log.md");
  if (existsSync(log)) {
    const m = /^##\s+Player character\(s\)\s*$([\s\S]*?)(?=^##\s)/m.exec(readFileSync(log, "utf8"));
    for (const line of (m?.[1] ?? "").split("\n")) {
      const notes = line.split("|")[4]?.trim() ?? "";
      const who = /^([A-Z][a-z]+)\./.exec(notes);
      if (who) out.add(who[1]);
    }
  }
  return [...out];
}

test("the lesson list passes its lint", () => {
  assert.deepEqual(lintLessons(T, partyNames()), []);
});

test("the lint bites: no tip, an unknown signal, a duplicate id, a settled item without a must lesson, a name", () => {
  const t = clone(T);
  t.lessons[0].tip = "";
  t.lessons[1].signal = { kind: "telepathy" };
  t.lessons[2].id = t.lessons[3].id;
  t.lessons.find((l) => l.id === "opposed").must = false;
  t.lessons[4].teaches += " with Zebedee";
  const err = lintLessons(t, ["Zebedee"]).join("\n");
  assert.match(err, /no tip/);
  assert.match(err, /telepathy/);
  assert.match(err, /used twice/);
  assert.match(err, /opposed is not marked must/);
  assert.match(err, /Zebedee/);
});

test("every settled item has a must lesson, and every signal kind the brief names is known", () => {
  for (const k of ["roll", "chat", "sheet", "token", "paper", "whisper", "known", "travel", "map", "light", "door", "reveal", "fight", "host"])
    assert.ok(T.signalKinds.includes(k), k);
  assert.ok(T.settled.length >= 11);
  assert.equal(T.lessons.filter((l) => l.track === "host").length, 8);
  assert.equal(T.lessons.filter((l) => l.track === "player").length, 23);
});

test("the tips (Build 2) cover every lesson once tips.json exists, each under 400 characters", () => {
  const p = path.join(DIR, "tips.json");
  const tips = existsSync(p) ? readJson(p) : null;
  assert.deepEqual(lintTips(T, tips), []);
  const fake = { tips: T.lessons.map((l) => ({ id: l.tip, text: "x".repeat(l.id === "test" ? 420 : 20) })) };
  assert.match(lintTips(T, fake).join("\n"), /tip test: 420/);
});

for (const c of C) {
  test(`${c.name} adds up by the Core Rulebook's steps`, () => {
    assert.deepEqual(checkCharacter(c, IDX?.items ?? null), []);
  });
}

test("the character check bites: a characteristic off its dice, too many career Advances, a wrong talent, a lantern", () => {
  const c = clone(C[0]);
  c.characteristics.ws += 1;
  c.careerSkills[Object.keys(c.careerSkills)[0]] += 1;
  c.careerTalent = "Arcane Magic";
  const err = checkCharacter(c, IDX?.items ?? null).join("\n");
  assert.match(err, /ws \d+ is not/);
  assert.match(err, /total 40/);
  assert.match(err, /Arcane Magic is not a Recruit talent/);
  const set = clone(C);
  set[0].items.push({ name: "Lantern", from: "Lantern", qty: 1 });
  assert.match(checkSet(set).join("\n"), /starts with a lantern/);
});

test("the six meet the set's rules (no caster, three without Night Vision, Haggle, a sling, a melee weapon each)", () => {
  assert.deepEqual(checkSet(C), []);
});

for (const c of C) {
  test(`${c.name} starts packed by the book, and under the limit`, () => {
    assert.deepEqual(checkPacked(c), []);
  });
}

test("bookLoad: worn things count one less, what is in a bag does not count (Core pp. 293, 301)", () => {
  const c = { items: [{ name: "Cloak", from: "Cloak", qty: 1, worn: true }, { name: "Backpack", from: "Backpack", qty: 1, worn: true }, { name: "Tent", from: "Tent", qty: 1, in: "Backpack" }, { name: "Pan", from: "Pan", qty: 1 }] };
  assert.equal(bookLoad(c), 2);
  assert.equal(bookLoad({ items: c.items.map(({ worn, in: bag, ...x }) => x) }), 6);
});

test("the packing check bites: over the limit, a bag too full, a bag that is not there, a weapon packed, a crowbar worn", () => {
  const by = (n) => clone(C.find((c) => c.name.startsWith(n)));
  const otto = by("Otto");
  for (const x of otto.items) { delete x.worn; delete x.in; }
  assert.match(checkPacked(otto).join("\n"), /carries 9 of 5/);
  const tilly = by("Tilly");
  tilly.items.push({ name: "Tent", from: "Tent", qty: 1, in: "Sling Bag" });
  tilly.items.find((x) => x.name === "Dagger").in = "Backpack";
  tilly.items.find((x) => x.name === "Crowbar").worn = true;
  const err = checkPacked(tilly).join("\n");
  assert.match(err, /Sling Bag holds 3 of 2/);
  assert.match(err, /no Backpack to put the Dagger in/);
  assert.match(err, /a Dagger is packed away/);
  assert.match(err, /a Crowbar is not worn/);
});

// the story notes: the pack's ten headings, 4 KB, a cast call that names only Core bestiary sheets and cards that exist
const STORY = path.join(DIR, "story");
const notes = existsSync(STORY) ? readdirSync(STORY).filter((f) => /^\d\d-[a-z0-9-]+\.md$/.test(f)) : [];
test("there is one notes file per beat", () => {
  assert.deepEqual(notes.map((f) => /^\d\d-([a-z0-9-]+)\.md$/.exec(f)[1]).sort(), T.beats.map((b) => b.id).sort());
});
const cards = new Set(existsSync(path.join(DIR, "npcs")) ? readdirSync(path.join(DIR, "npcs")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)) : []);
const handouts = new Set(existsSync(path.join(DIR, "handouts")) ? readdirSync(path.join(DIR, "handouts")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)) : []);
const sheets = (n) => !IDX || IDX.actors.some((e) => e.n === n);
for (const f of notes) {
  test(`story note ${f} keeps the pack's shape`, () => {
    assert.deepEqual(lintNote(f, readFileSync(path.join(STORY, f), "utf8"), { beats: T.beats.map((b) => b.id), sheets, cards, handouts }), []);
  });
}
test("the story note lint bites: a missing heading, a made-up sheet", () => {
  const text = "---\nbeat: town\nplace: x\nmap: made\nmood: town\n---\n## What is here\n\n## Put them in\n```json\n{\"who\":[{\"name\":\"Dragon Of Nowhere\"}]}\n```\n";
  const err = lintNote("01-town.md", text, { beats: ["town"], sheets: (n) => n === "Human" }).join("\n");
  assert.match(err, /ten headings/);
  assert.match(err, /Dragon Of Nowhere/);
});

test("the cards and papers a start copies are generic JSON and markdown, and start.json names only them", () => {
  const S = readJson(path.join(DIR, "start.json"));
  for (const c of S.npcCards ?? []) assert.ok(cards.has(c), `card ${c}`);
  for (const h of S.handouts ?? []) assert.ok(handouts.has(h), `handout ${h}`);
  for (const h of handouts) readJson(path.join(DIR, "handouts", `${h}.json`));
  assert.ok(existsSync(path.join(DIR, "sandbox-log.md")));
  assert.ok(Buffer.byteLength(readFileSync(path.join(DIR, "TUTORIAL.md"), "utf8")) <= 6144, "TUTORIAL.md is 6 KB at most");
});
