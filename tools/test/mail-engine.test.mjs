// Tests for malus-narrator/mail-engine.js: letters that take days (slow mail #183; brief project-files/briefs/slow-mail.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/mail-engine.js")).href);

const HOUR = 3600, DAY = 24 * HOUR;
const clock = (day, hour = 12) => ({ now: day * DAY + hour * HOUR, hour: HOUR, dayOf: (t) => Math.floor(t / DAY), dateText: (d) => `day ${d}` });
const letter = (over = {}) => ({ paper: "letter-miri-1", title: "Letter to Otto", sender: "Miri", senderPC: true, to: "Otto Weiss", pc: null,
  from: { name: "Weissbruck", w: [0, 0] }, at: { name: "Altdorf", w: [90, 0] }, by: "post", miles: 90, ...over });
const sent = (over, c = clock(10)) => { const box = E.box(null); const r = E.send(box, letter(over), c); assert.ok(r.rec, r.error); return { box, rec: r.rec }; };
const nowhere = () => null;

test("the days by distance: three routes at the book's speeds", () => {
  assert.deepEqual([E.daysFor({ by: "hand", miles: 90 }).days, E.daysFor({ by: "post", miles: 90 }).days, E.daysFor({ by: "barge", miles: 90 }).days], [4, 3, 2]);
  assert.equal(E.daysFor({ by: "coach", miles: 36 }).days, 1, "a day's road is a day");
  assert.equal(E.daysFor({ by: "messenger", miles: 43 }).days, 2);
  assert.equal(E.daysFor({ by: "hand", miles: 2 }).days, 0, "the same town: the same day");
});

test("a book's own time wins, either way round, for the way it is given for", () => {
  const there = E.daysFor({ by: "messenger", from: "Black Fire Pass", to: "Altdorf", miles: 300 });
  assert.equal(there.days, 11);
  assert.match(there.how, /Enemy in Shadows/);
  assert.equal(E.daysFor({ by: "messenger", from: "altdorf", to: "the Kislev border", miles: null }).days, 6, "no miles needed");
  assert.equal(E.daysFor({ by: "post", from: "Black Fire Pass", to: "Altdorf", miles: 300 }).days, 9, "the post is not the messengers");
});

test("the DM's own number of days wins with a why; no miles and no days is an error", () => {
  assert.equal(E.daysFor({ by: "post", miles: 90, days: 12, why: "the book gives it" }).days, 12);
  assert.match(E.daysFor({ by: "post", miles: 90, days: 12 }).error, /why/);
  assert.match(E.daysFor({ by: "post", miles: 90, days: 1.5, why: "x" }).error, /whole number/);
  assert.match(E.daysFor({ by: "post", miles: null }).error, /miles/);
  assert.match(E.daysFor({ by: "pigeon", miles: 90 }).error, /hand, post, coach, messenger, barge/);
});

test("a letter arrives on its day, once, and not before", () => {
  const { box, rec } = sent();
  assert.deepEqual([rec.id, rec.days, rec.due], ["m1", 3, 13]);
  assert.deepEqual(E.pass(box, clock(12, 23), nowhere), []);
  const [x] = E.pass(box, clock(15), nowhere);
  assert.deepEqual([x.rec.id, x.d, x.kind], ["m1", 13, "npc"], "named on the day it came, though the clock went past it");
  assert.deepEqual(E.pass(box, clock(20), nowhere), []);
});

test("a letter across town arrives an hour later, the same day", () => {
  const { box } = sent({ miles: 1, by: "hand" }, clock(10, 9));
  assert.deepEqual(E.pass(box, { ...clock(10, 9), now: 10 * DAY + 9 * HOUR + 600 }, nowhere), []);
  assert.equal(E.pass(box, clock(10, 11), nowhere).length, 1);
});

test("late: the days move, with a why; the same again adds up", () => {
  const { box, rec } = sent();
  assert.match(E.late(box, "m1", 2, "", clock(11)).error, /why/);
  assert.match(E.late(box, "m1", 0, "mud", clock(11)).error, /whole number/);
  assert.equal(E.late(box, "m1", 2, "the road is under water", clock(11)).rec.due, 15);
  assert.deepEqual(E.pass(box, clock(13), nowhere), []);
  E.late(box, "m1", 1, "a broken axle", clock(14));
  assert.equal(E.pass(box, clock(16), nowhere)[0].d, 16);
  assert.deepEqual(rec.late.map((l) => l.days), [2, 1]);
});

test("lost: it never arrives, until the DM has it turn up", () => {
  const { box } = sent();
  assert.match(E.lost(box, "m1", "").error, /why/);
  assert.ok(E.lost(box, "m1", "the coach was robbed").rec);
  assert.deepEqual(E.pass(box, clock(400), nowhere), []);
  assert.match(E.lost(box, "m1", "again").error, /lost already/);
  const back = E.late(box, "m1", 4, "a boy found the bag", clock(30));
  assert.deepEqual([back.rec.state, back.rec.due], ["way", 34], "the days run from the day it turned up");
  assert.equal(E.pass(box, clock(34), nowhere).length, 1);
});

test("opened: by whom and why, copied and changed kept; not once it has arrived", () => {
  const { box, rec } = sent();
  assert.match(E.opened(box, "m1", { why: "x" }).error, /by/);
  assert.match(E.opened(box, "m1", { by: "the innkeeper" }).error, /why/);
  E.opened(box, "m1", { by: "the innkeeper", why: "paid to watch them", copied: true, changed: "the meeting is a day later" });
  assert.deepEqual(rec.opened, { by: "the innkeeper", why: "paid to watch them", copied: true, changed: "the meeting is a day later" });
  E.pass(box, clock(20), nowhere);
  assert.match(E.opened(box, "m1", { by: "x", why: "y" }).error, /arrived/);
  assert.match(E.late(box, "m1", 1, "y", clock(20)).error, /arrived/);
  assert.match(E.lost(box, "m1", "y").error, /arrived/);
  assert.match(E.lost(box, "m9", "y").error, /no letter "m9"; there is: m1/);
});

test("to a PC who is there: the DM is told once. To one who moved on: it waits, and is told when they come back", () => {
  const { box, rec } = sent({ to: "Gundrik", pc: "Gundrik", sender: "Otto Weiss", senderPC: false });
  const away = () => false, there = () => true;
  assert.equal(E.pass(box, clock(13), away)[0].kind, "waits");
  assert.deepEqual(E.pass(box, clock(14), away), [], "told once that it waits");
  assert.ok(E.opened(box, "m1", { by: "the postmaster", why: "curious" }).rec, "a letter that waits can still be opened");
  assert.deepEqual(E.pass(box, clock(20), there).map((x) => [x.kind, x.d]), [["here", 20]]);
  assert.deepEqual(E.pass(box, clock(21), there), []);
  assert.equal(rec.state, "arrived");
  const b = sent({ to: "Gundrik", pc: "Gundrik" }).box;
  assert.equal(E.pass(b, clock(13), there)[0].kind, "pc");
  const c = sent({ to: "Gundrik", pc: "Gundrik" }).box;
  assert.equal(E.pass(c, clock(13), nowhere)[0].kind, "unsure", "where they are is not set: the DM judges, and is told so");
});

test("a letter the DM has handed over by themselves is delivered, and never told of again", () => {
  const has = (...ids) => (id) => ids.includes(id), here = () => true;
  const { box, rec } = sent({ paper: "otto-answer", to: "Gundrik", pc: "Gundrik", sender: "Otto Weiss", senderPC: false });
  assert.equal(E.delivered(box, has("another")), false);
  assert.equal(E.delivered(box, has("otto-answer")), true);
  assert.equal(rec.state, "arrived");
  assert.deepEqual(E.pass(box, clock(30), here), []);
  const w = sent({ paper: "otto-answer", to: "Gundrik", pc: "Gundrik", sender: "Otto Weiss", senderPC: false });
  E.pass(w.box, clock(13), () => false);
  assert.equal(E.delivered(w.box, has("otto-answer")), true, "one that waited too");
  assert.deepEqual(E.pass(w.box, clock(30), here), []);
  assert.equal(E.delivered(sent({}).box, has("letter-miri-1")), false, "a letter to someone who is no PC is not handed to one");
});

test("one paper travels once at a time", () => {
  const { box } = sent();
  assert.match(E.send(box, letter(), clock(11)).error, /on the way already \(m1\)/);
  E.lost(box, "m1", "robbed");
  assert.match(E.send(box, letter(), clock(11)).error, /lost.*late/s);
  E.late(box, "m1", 1, "found", clock(11));
  E.pass(box, clock(12), nowhere);
  assert.equal(E.send(box, letter(), clock(13)).rec.id, "m2");
});

test("an answer goes the same way back, the ends swapped", () => {
  const { box } = sent();
  assert.match(E.answerTo(box, "m1").error, /not reached Otto Weiss/);
  E.pass(box, clock(13), nowhere);
  const a = E.answerTo(box, "m1").letter;
  assert.deepEqual([a.sender, a.to, a.from.name, a.at.name, a.by, a.miles], ["Otto Weiss", "Miri", "Altdorf", "Weissbruck", "post", 90]);
  const r = E.send(box, { ...a, paper: "otto-answer", title: "An answer", pc: "Miri", senderPC: false }, clock(14)).rec;
  assert.deepEqual([r.due, r.answers], [17, "m1"]);
  assert.equal(box.list[0].answered, "m2");
});

test("the DM's own days go back the same", () => {
  const { box } = sent({ miles: null, days: 9, why: "over the mountains" });
  E.pass(box, clock(19), nowhere);
  const a = E.answerTo(box, "m1").letter;
  assert.deepEqual([a.days, a.why], [9, "over the mountains"]);
});

test("the list and the status line", () => {
  const { box } = sent();
  E.late(box, "m1", 2, "mud", clock(11));
  const one = E.listLine(box.list[0], clock(11));
  assert.match(one, /^m1 "Letter to Otto" \(paper letter-miri-1\): Miri, from Weissbruck, to Otto Weiss in Altdorf, by the post; on the way, due day 15/);
  assert.match(one, /2 days late \(mud\)/);
  assert.equal(E.statusLine(box, clock(11), nowhere), "Mail (the DM's alone): on the way m1 to Otto Weiss, due day 15.");
  assert.equal(E.statusLine(E.box(null), clock(11), nowhere), null);
  const w = sent({ to: "Gundrik", pc: "Gundrik" }).box;
  E.pass(w, clock(13), () => false);
  assert.match(E.statusLine(w, clock(13), () => false), /waiting m1 for Gundrik in Altdorf/);
});

test("an old record stays readable, and done letters do not pile up", () => {
  const box = E.box({ seq: 3, list: [{ id: "m3", state: "way", due: 5 }] });
  assert.equal(box.seq, 3);
  for (let i = 0; i < 80; i++) { E.send(box, letter({ paper: `p${i}`, miles: 1 }), clock(10)); E.pass(box, clock(11), nowhere); }
  assert.ok(box.list.length <= E.KEEP + 1, `${box.list.length}`);
  assert.equal(E.send(box, letter({ paper: "last" }), clock(12)).rec.id, "m84", "ids are never used twice");
});
