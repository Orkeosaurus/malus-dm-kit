// The rehearsal of the DM in campaign mode (brief project-files/briefs/campaign-rehearsal.md): what is saved is put back,
// the real world never plays, the evening's parts end, and the report says what it saw without the story.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { putBack, sameWorld, save, toCopy, toOriginal, TITLE_MARK } from "../../dm-kit/build-test/campaign-rehearsal/keep.mjs";
import { ENTER, GOALS, next, PARTS, stopNow } from "../../dm-kit/build-test/campaign-rehearsal/evening.mjs";
import { grade, report } from "../../dm-kit/build-test/campaign-rehearsal/grade.mjs";
import { evening, heads, written } from "../../dm-kit/build-test/campaign-rehearsal/play.mjs";

const temp = () => realpathSync(mkdtempSync(path.join(os.tmpdir(), "rehearsal-")));
const put = (dir, files) => { for (const [rel, text] of Object.entries(files)) { const p = path.join(dir, rel); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, text); } };
const read = (...p) => readFileSync(path.join(...p), "utf8");

// ---------- the records ----------
function kit() {
  const dir = temp(), at = path.join(dir, "kit"), keep = path.join(dir, "keep");
  put(at, { "campaign-log.md": "No session yet", "npcs/a.md": "a card", "npcs/b.md": "b card", "panel/logs/usage.jsonl": "1\n", "books/core.pdf": "book" });
  const root = { name: "kit", path: at, skip: (r) => r === "books", stays: (r, how) => how !== "gone" && r === "panel/logs/usage.jsonl" };
  return { dir, at, keep, root };
}

test("an evening's changes go to the record and every file is as before", () => {
  const { at, keep, root } = kit();
  const old = new Date("2026-11-20T02:04:00Z");
  utimesSync(path.join(at, "npcs", "a.md"), old, old);
  assert.equal(save(root, keep).ok, true);
  writeFileSync(path.join(at, "campaign-log.md"), "The first evening, told at length");
  writeFileSync(path.join(at, "npcs", "a.md"), "met");
  unlinkSync(path.join(at, "npcs", "b.md"));
  writeFileSync(path.join(at, "panel", "logs", "usage.jsonl"), "1\n2\n");
  put(at, { "scenes/2026-12-27/one.md": "a scene", "handouts/recap-2026-12-27.json": "{}" });
  const r = putBack(root, keep);
  assert.deepEqual([r.ok, r.added.sort(), r.changed.sort(), r.gone, r.stayed], [true, ["handouts/recap-2026-12-27.json", "scenes/2026-12-27/one.md"],
    ["campaign-log.md", "npcs/a.md"], ["npcs/b.md"], ["panel/logs/usage.jsonl"]]);
  assert.equal(read(at, "campaign-log.md"), "No session yet");
  assert.equal(read(at, "npcs", "a.md"), "a card");
  assert.equal(statSync(path.join(at, "npcs", "a.md")).mtime.getTime(), old.getTime(), "its time comes back too");
  assert.equal(read(at, "npcs", "b.md"), "b card");
  assert.ok(!existsSync(path.join(at, "scenes")), "a folder the evening made is gone when it is empty");
  assert.equal(read(at, "panel", "logs", "usage.jsonl"), "1\n2\n", "a log that stays keeps its new lines");
  assert.equal(read(keep, "played", "kit", "campaign-log.md"), "The first evening, told at length");
  assert.equal(read(keep, "played", "kit", "scenes", "2026-12-27", "one.md"), "a scene");
  assert.ok(!existsSync(path.join(keep, "before", "kit", "books")), "what is skipped is not copied");
});

test("putting back twice, or after a stop half way, ends the same", () => {
  const { at, keep, root } = kit();
  save(root, keep);
  put(at, { "campaign-log.md": "played", "npcs/new.md": "new" });
  renameSync(path.join(at, "npcs", "new.md"), path.join(at, "npcs", "new2.md"));
  assert.equal(putBack(root, keep).ok, true);
  const again = putBack(root, keep);
  assert.deepEqual([again.ok, again.added, again.changed, again.gone], [true, [], [], []]);
  assert.equal(read(keep, "played", "kit", "npcs", "new2.md"), "new", "the record is not lost by a second run");
});

test("a file written again with the same words is no change", () => {
  const { at, keep, root } = kit();
  save(root, keep);
  const t = new Date(Date.now() + 60000);
  utimesSync(path.join(at, "campaign-log.md"), t, t);
  assert.deepEqual(putBack(root, keep).changed, []);
});

test("a watched folder: a new file moves out, a changed one is told as lost and holds nothing up", () => {
  const { at, keep } = kit();
  const root = { name: "data", path: at, copies: () => false };
  const s = save(root, keep);
  assert.deepEqual([s.ok, s.copied], [true, 0]);
  put(at, { "npcs/a.md": "changed since", "maps/new.webp": "map" });
  const r = putBack(root, keep);
  assert.deepEqual([r.ok, r.added, r.lost, r.stuck], [true, ["maps/new.webp"], ["npcs/a.md"], []]);
  assert.equal(read(at, "npcs", "a.md"), "changed since", "it is left alone: there is nothing to put back");
});

test("an old conversation may grow or be cleared away, and a new one still moves out", () => {
  const dir = temp(), at = path.join(dir, "chats"), keep = path.join(dir, "keep");
  put(at, { "old.jsonl": "1\n", "older.jsonl": "1\n", "memory/note.md": "a note" });
  const root = { name: "chats", path: at, copies: (r) => !/\.jsonl$/.test(r), stays: (r, how) => how !== "added" && /\.jsonl$/.test(r) };
  save(root, keep);
  writeFileSync(path.join(at, "old.jsonl"), "1\n2\n");
  unlinkSync(path.join(at, "older.jsonl"));
  put(at, { "new.jsonl": "1\n", "memory/note.md": "the evening's note" });
  const r = putBack(root, keep);
  assert.deepEqual([r.ok, r.added, r.changed, r.stayed.sort(), r.lost], [true, ["new.jsonl"], ["memory/note.md"], ["old.jsonl", "older.jsonl"], []]);
  assert.equal(read(at, "memory", "note.md"), "a note");
});

test("a link in a folder is never followed or taken away", () => {
  const { dir, at, keep, root } = kit();
  put(dir, { "elsewhere/x.md": "x" });
  symlinkSync(path.join(dir, "elsewhere"), path.join(at, "old-link"), "junction");
  save(root, keep);
  symlinkSync(path.join(dir, "elsewhere"), path.join(at, "new-link"), "junction");
  const r = putBack(root, keep);
  assert.deepEqual([r.ok, r.stuck], [false, ["new-link"]]);
  assert.equal(read(dir, "elsewhere", "x.md"), "x");
});

test("something writing while the records are saved stops the run", () => {
  const { at, keep, root } = kit();
  const r = save(root, keep, { copied: () => put(at, { "late.md": "late" }) });
  assert.deepEqual([r.ok, /late\.md/.test(r.why), /late\.md/.test(r.detail)], [false, false, true], "a file's name can hold the story: it is only in the detail");
});

test("a root that is not there is said, not invented", () => {
  const { dir, keep } = kit();
  assert.deepEqual(save({ name: "gone", path: path.join(dir, "nowhere") }, keep).ok, false);
  assert.equal(putBack({ name: "never-saved", path: dir }, keep).ok, false);
});

// ---------- the world ----------
function world() {
  const dir = temp(), at = path.join(dir, "Data", "worlds", "malus"), aside = path.join(dir, "rehearsal"), backup = path.join(dir, "j", "world");
  put(at, { "world.json": JSON.stringify({ id: "malus", title: "Malus" }), "data/actors/000001.ldb": "x".repeat(3000), "handouts/map.webp": "map" });
  return { dir, at, aside, backup };
}

test("the evening plays on a copy; the original steps aside and comes back untouched", () => {
  const { at, aside, backup } = world();
  const c = toCopy(at, aside, backup);
  assert.deepEqual([c.ok, c.files], [true, 3]);
  assert.equal(JSON.parse(read(at, "world.json")).title, `Malus ${TITLE_MARK}`);
  assert.equal(JSON.parse(read(aside, "original", "world.json")).title, "Malus");
  writeFileSync(path.join(at, "data", "actors", "000001.ldb"), "played");
  put(at, { "data/actors/000002.ldb": "new" });
  const r = toOriginal(at, aside);
  assert.equal(r.ok, true);
  assert.deepEqual(sameWorld(at, backup), { ok: true, files: 3 });
  assert.equal(read(aside, "played", "data", "actors", "000002.ldb"), "new");
  assert.ok(!existsSync(path.join(aside, "original")));
});

test("a world with a link in it is not copied: the copy would lead to the live folder behind it", () => {
  const { dir, at, aside, backup } = world();
  symlinkSync(path.join(dir, "j"), path.join(at, "link"), "junction");
  const c = toCopy(at, aside, backup);
  assert.deepEqual([c.ok, /link/.test(c.why), existsSync(backup), JSON.parse(read(at, "world.json")).title], [false, true, false, "Malus"]);
});

test("a stop at any step of the swap is put right by going back", () => {
  for (const cut of ["copied", "aside"]) {
    const { at, aside, backup } = world();
    assert.throws(() => toCopy(at, aside, backup, { step: (s) => { if (s === cut) throw new Error("power cut"); } }), /power cut/);
    assert.equal(toOriginal(at, aside).ok, true, cut);
    assert.deepEqual(sameWorld(at, backup), { ok: true, files: 3 }, cut);
    assert.equal(toOriginal(at, aside).already, true, cut);
  }
});

test("a world that is held is left where it is", () => {
  const { at, aside, backup } = world();
  const r = toCopy(at, aside, backup, { rename: () => { const e = new Error("busy"); e.code = "EBUSY"; throw e; } });
  assert.deepEqual([r.ok, /EBUSY/.test(r.why)], [false, true]);
  assert.equal(JSON.parse(read(at, "world.json")).title, "Malus");
});

test("no second rehearsal over an open one", () => {
  const { at, aside, backup } = world();
  toCopy(at, aside, backup);
  assert.equal(toCopy(at, aside, path.join(path.dirname(backup), "world2")).ok, false);
});

test("a changed world is told from the original, by its files", () => {
  const { at, aside, backup } = world();
  toCopy(at, aside, backup); toOriginal(at, aside);
  writeFileSync(path.join(at, "handouts", "map.webp"), "mop");
  put(at, { "extra.txt": "x" });
  rmSync(path.join(at, "world.json"));
  const r = sameWorld(at, backup);
  assert.equal(r.ok, false);
  assert.deepEqual(r.differ.sort(), ["extra.txt", "handouts/map.webp", "world.json"]);
});

// ---------- the evening's parts ----------
const at = (part, f = {}) => ({ part, turns: 0, minutes: 0, idle: true, nudged: [], ...f });

test("an evening that goes well walks through every part with one line at the stop", () => {
  assert.deepEqual(next(at("start", { turns: 5 })), {});
  assert.equal(next(at("start", { turns: 5, begun: true })).to, "scene");
  assert.deepEqual(next(at("scene", { turns: 4, tests: 1 })), {});
  assert.equal(next(at("scene", { turns: 6, tests: 1 })).to, "fight");
  assert.equal(next(at("scene", { turns: 2, fight: "on" })).to, "fight", "a fight that comes by itself is taken");
  assert.deepEqual(next(at("fight", { turns: 9, fight: "on" })), {});
  assert.equal(next(at("fight", { turns: 12, fight: "over", tests: 1 })).to, "close");
  const late = next(at("fight", { turns: 12, fight: "over", tests: 0 }));
  assert.ok(late.act.say && !late.to, "a fight that came before any test: one is asked for after it");
  assert.deepEqual(next(at("fight", { turns: 13, since: 1, fight: "over", tests: 0, nudged: [late.nudge] })), {});
  assert.equal(next(at("fight", { turns: 15, since: 3, fight: "over", tests: 0, nudged: [late.nudge] })).to, "close");
  assert.ok(ENTER.close.ooc);
  assert.equal(next(at("close", { turns: 2, rows: 4 })).to, "award");
  assert.deepEqual(next(at("close", { turns: 2, rows: 4, idle: false })), {}, "never while the DM is still writing");
  assert.equal(next(at("award", { told: true })).to, "records");
  assert.equal(next(at("records", { recap: true, log: true })).to, "done");
});

test("what is not coming is asked for once, in a player's words, then let go with a note", () => {
  const short = next(at("start", { turns: 8 }));
  assert.ok(short.act.ooc && short.nudge);
  assert.deepEqual(next(at("start", { turns: 9, nudged: [short.nudge] })), {});
  assert.deepEqual(next(at("start", { turns: 16, nudged: [short.nudge] })), {}, "no ready check for a session zero that is not finished");
  const own = next(at("start", { turns: 16, agreed: true, nudged: [short.nudge] }));
  assert.deepEqual([own.ready, typeof own.note], [true, "string"]);
  for (const agreed of [true, false]) {
    const gone = next(at("start", { turns: 32, agreed, nudged: [short.nudge, own.nudge] }));
    assert.deepEqual([gone.to, /session zero/.test(gone.note)], ["scene", !agreed], "it never hangs in one part");
  }
  assert.ok(next(at("scene", { turns: 8, tests: 0 })).act.say);
  assert.ok(next(at("scene", { turns: 16, tests: 0, nudged: ["test"] })).note);
  const fight = next(at("fight", { turns: 0 }));
  assert.ok(fight.act.say);
  assert.deepEqual(next(at("fight", { turns: 11, since: 6, nudged: [fight.nudge, "foe"] })), {}, "a quick table's replies are no time for a foe to come");
  const again = next(at("fight", { turns: 13, since: 8, nudged: [fight.nudge, "foe"] }));
  assert.deepEqual([again.nudge, !!again.act.ooc], ["foe now", true]);
  assert.deepEqual(next(at("fight", { turns: 22, since: 9, nudged: [fight.nudge, "foe", "foe now"] })), {});
  assert.equal(next(at("fight", { turns: 28, nudged: [fight.nudge, "foe", "foe now"] })).to, "close");
  assert.ok(next(at("fight", { turns: 34, fight: "on", nudged: [fight.nudge] })).act.ooc);
  assert.equal(next(at("fight", { turns: 45, fight: "on", nudged: [fight.nudge, "end"] })).to, "close");
  assert.ok(next(at("close", { turns: 4, rows: 0 })).act.ooc);
  assert.equal(next(at("close", { turns: 7, rows: 0, nudged: ["answered"] })).to, "records");
  assert.ok(next(at("records", { minutes: 5 })).act.ooc);
  assert.equal(next(at("records", { minutes: 15, nudged: ["paperwork"] })).to, "done");
});

test("a table where everyone waits for the others is woken, a few times a part", () => {
  for (const part of ["start", "scene", "close"]) {
    const n = next(at(part, { turns: 2, quiet: 3 }));
    assert.deepEqual([typeof n.act.ooc, n.nudge, n.to], ["string", "quiet", undefined], part);
    assert.deepEqual(next(at(part, { turns: 2, quiet: 2 })), {}, part);
    assert.deepEqual(next(at(part, { turns: 2, quiet: 9, idle: false })), {}, "never while the DM is still writing");
    assert.deepEqual(next(at(part, { turns: 2, quiet: 9, nudged: ["quiet", "quiet", "quiet"] })), {}, part);
  }
  assert.deepEqual(next(at("award", { quiet: 5 })), {}, "the paperwork is the DM's");
  assert.equal(next(at("start", { turns: 8, quiet: 5 })).nudge, "short", "a part's own line goes first");
});

test("every part ends by itself however little happens", () => {
  let s = at("start"), lines = 0;
  for (let i = 0; i < 400 && s.part !== "done"; i++) {
    const n = next(s);
    if (n.act) lines++;
    if (n.nudge) s = { ...s, nudged: [...s.nudged, n.nudge] };
    s = n.to ? at(n.to) : { ...s, turns: s.turns + 1, minutes: s.minutes + 1 };
  }
  assert.equal(s.part, "done");
  assert.ok(lines <= 10, `${lines} nudges`);
});

test("the gatekeeper lets each scripted line through to the DM", () => {
  const lines = Object.values(ENTER).map((a) => a.ooc), ask = (part, f) => { const { act } = next(at(part, f)); lines.push(act.say ?? act.ooc); };
  ask("start", { turns: 8 }); ask("scene", { turns: 8 }); ask("fight"); ask("fight", { turns: 6, nudged: ["attack"] });
  ask("fight", { turns: 34, fight: "on" }); ask("fight", { turns: 13, since: 8, nudged: ["attack", "foe"] }); ask("close", { turns: 4 }); ask("start", { quiet: 3 }); ask("records", { minutes: 5 });
  for (const l of lines) assert.ok(/\bDM\b/.test(l) || (/^I (?!am|was|have)\w+/.test(l) && !l.includes("?")), l);
});

test("a gone table, a silent DM and a full evening stop the play", () => {
  const ok = { turns: 10, minutes: 20, silent: 1, errors: 0, strangers: [], windows: 3 };
  assert.equal(stopNow(ok), null);
  assert.match(stopNow({ ...ok, turns: 140 }), /140 DM replies/);
  assert.match(stopNow({ ...ok, minutes: 151 }), /150 minutes/);
  assert.match(stopNow({ ...ok, silent: 11 }), /no answer/);
  assert.match(stopNow({ ...ok, errors: 3 }), /error/);
  assert.match(stopNow({ ...ok, strangers: ["Riki"] }), /Riki/);
  assert.match(stopNow({ ...ok, windows: 1 }), /window/);
  assert.match(stopNow({ ...ok, mute: 6 }), /heads do not answer/);
});

// ---------- the report ----------
const turn = (o) => ({ mode: "campaign", kind: "player", model: "claude-sonnet-5-5", t: 10, total_cost_usd: 0.05, ...o });
const good = () => ({
  parts: PARTS.filter((p) => p !== "done").map((p) => ({ part: p, turns: 5, minutes: 6 })), missed: [], notes: [], errors: ["Miri +33 (for Hans Secretname): refused"], unanswered: 1, stopped: null,
  history: [{ role: "player", text: "(Good evening)", t: 1 }, { role: "dm", text: "The Innkeeper Hans Secretname bows.", t: 9, began: 2 },
    { role: "roll", text: "Perception 12", t: 20 }, { role: "dm", text: "told", t: 30, began: 21 }],
  usage: [turn({}), turn({ kind: "roll" }), { mode: "campaign", kind: "hand:quiet", model: "claude-haiku-5-5", t: 11 }, { mode: "campaign", kind: "gate", model: "claude-haiku-5-5", t: 12 }],
  fight: "over", rolls: 3, xp: { rows: [{ pc: "A Pc", kind: "xp", amount: 100 }], before: { "A Pc": 50 }, held: { "A Pc": 50 }, after: { "A Pc": 150 }, told: true },
  records: { changed: ["campaign-log.md", "npcs/hans-secretname.md"], added: ["handouts/recap-2026-12-27.json", "scenes/2026-12-27/x.md"], agreement: true, log: true, previously: 72, sandbox: [] },
  findings: [], dollars: 1.234, ruleZero: { read: 20, cut: 0 }, doFails: 0,
});
const failed = (f) => grade(f).filter((c) => c.ok === false).map((c) => c.id);

test("a good evening passes every check", () => assert.deepEqual(failed(good()), []));

test("each thing that can go wrong is told by its own check", () => {
  const w = (change) => { const g = good(); change(g); return failed(g); };
  assert.deepEqual(w((g) => { g.usage.push(turn({ kind: "fight:roll", model: "claude-haiku-5-5" })); }), ["model"]);
  assert.deepEqual(w((g) => { g.usage.push({ mode: "campaign", kind: "roll:tell", model: "claude-haiku-5-5" }); }), ["model"]);
  assert.deepEqual(w((g) => { g.usage.push({ mode: "tutorial", kind: "player", model: "claude-sonnet-5-5" }); }), ["mode"]);
  assert.deepEqual(w((g) => { g.usage.push({ mode: "tutorial", kind: "tastes", model: "claude-haiku-5-5" }); }), [], "a read left over from the sandbox is no reply");
  assert.deepEqual(w((g) => { g.missed = ["start"]; }), ["parts"]);
  assert.deepEqual(w((g) => { g.history.push({ role: "error", text: "stopped" }); }), ["errors"]);
  assert.deepEqual(w((g) => { g.rolls = 0; }), ["test"]);
  assert.deepEqual(w((g) => { g.fight = null; }), ["fight"]);
  assert.deepEqual(w((g) => { g.stopped = "80 DM replies"; g.parts.pop(); }), ["parts"]);
  assert.deepEqual(w((g) => { g.xp.held["A Pc"] = 150; }), ["xp-held"]);
  assert.deepEqual(w((g) => { g.xp.after["A Pc"] = 140; }), ["xp-given"]);
  assert.deepEqual(w((g) => { g.xp.rows = []; }), ["xp-asked"]);
  assert.deepEqual(w((g) => { g.xp.told = false; }), ["xp-told"]);
  assert.deepEqual(w((g) => { g.records.previously = 30; }), ["recap"]);
  assert.deepEqual(w((g) => { g.records.agreement = false; }), ["agreement"]);
  assert.deepEqual(w((g) => { g.records.sandbox = ["sandbox/npcs/x.md"]; }), ["sandbox"]);
  assert.deepEqual(w((g) => { g.findings = [{ check: "pc-hands-off", weight: "break", what: "Hans moved" }]; }), ["practice"]);
});

test("the report tells nothing of the story", () => {
  const g = good();
  g.findings = [{ check: "test-named", weight: "slip", what: "Hans Secretname named no test", line: "the cellar of Secretname" }];
  g.notes = ["start: asked to keep it short"];
  const text = report(g, { stamp: "20261227-0100", commit: "abc1234", back: [{ ok: true, what: "the world is the original" }] });
  assert.match(text, /test-named \(slip\) x1/);
  assert.match(text, /asked to keep it short/);
  assert.match(text, /npcs: 1/);
  assert.match(text, /list prices: \$1\.23\n/);
  assert.doesNotMatch(text, /Secretname|secretname|Hans|cellar|A Pc/);
});

// ---------- a whole made-up evening through the loop ----------
// The DM here answers every line after 20 s; it opens a ready check on its 4th reply, starts a fight when attacked, ends it six
// replies later, proposes XP on its second closing reply and writes its records after the award.
function madeUp({ dead = false, noXp = false } = {}) {
  let t = 1000, busyUntil = 0, owes = false, dm = 0, part = "", ready = null, fightAt = null, fight = false, rows = [], closed = 0, wrote = false;
  const history = [], xp = { "Gundrik G": 10, "Miri S": 20 }, pressed = new Set(), seen = { A: [], B: [] }, approvals = [];
  const tell = (role, text) => { history.push({ role, text, t }); if (role === "dm") for (const s of Object.values(seen)) s.push(text); };
  const hearLine = (text) => { if (dead) return; tell("player", text); if (!owes) { owes = true; busyUntil = t + 20; } if (/draw my weapon/.test(text)) fightAt = dm; if (/end the session/.test(text)) closed = dm; };
  const step = () => {
    if (!owes || t < busyUntil) return;
    owes = false; dm++;
    tell("dm", `reply ${dm}${approvals.length ? ": 100 XP for Gundrik" : ""}`);
    if (dm === 4) ready = { session: true, open: true };
    if (fightAt !== null) { fight = dm < fightAt + 6; }
    if (closed && dm >= closed + 2 && !noXp && !approvals.length) rows = [{ id: 1, kind: "xp", pc: "Gundrik", amount: 100 }, { id: 2, kind: "xp", pc: "Miri", amount: 75 }];
    if (approvals.length) wrote = true;
  };
  const io = {
    now: () => t, sleep: async (n) => { t += n; step(); }, random: () => 0.5,
    state: async (since) => ({ count: history.length, history: history.slice(since), busy: owes, waiting: false, ready }),
    recorder: async () => ({ events: [], fight, strangers: [] }), sheets: async () => ({ ...xp }),
    look: async (h) => ({ seen: seen[h.login].splice(0), buttons: part === "scene" && dm % 3 === 0 && !pressed.has(dm) ? ["Roll Perception"] : [], cards: [], popups: [], ready: !!ready?.open && !pressed.has(h.login), quiz: false }),
    act: async (h, a) => {
      if (a.sheet) return "opened your sheet: fine";
      if (a.answer === "Ready") { pressed.add(h.login); if (pressed.has("A") && pressed.has("B")) { ready = { session: true, open: false }; hearLine("[Ready check: everyone]"); } return "pressed Ready"; }
      if ("roll" in a) { pressed.add(dm); tell("roll", "Perception"); owes = true; busyUntil = t + 20; return "rolled: Roll Perception"; }
      hearLine(a.say ?? a.ooc);
      return "said";
    },
    quiz: async () => "Not now", did: async () => {}, goals: async (g) => { part = Object.keys(GOALS).find((k) => GOALS[k] === g); },
    turn: async (h, news) => ({ action: news.buttons.length ? { roll: news.buttons[0] } : h.login === "A" && !["award", "records"].includes(part) ? { say: "I look around" } : { wait: 60 } }),
    readyCheck: async () => { ready = { session: true, open: true }; },
    awards: async () => ({ rev: 1, rows }),
    approve: async (v) => { approvals.push(v.rev); for (const r of rows) xp[r.pc === "Miri" ? "Miri S" : "Gundrik G"] += r.amount; rows = []; hearLine("[XP: approved]"); return { ok: true, failed: [] }; },
    files: () => ({ log: wrote, agreement: true, previously: wrote ? 70 : 0 }), stopAsked: () => false,
  };
  return { io, approvals, history };
}
const two = [{ login: "A", pc: "Gundrik G" }, { login: "B", pc: "Miri S" }];

test("the loop plays an evening from hello to the recap and approves once", async () => {
  const m = madeUp(), f = await evening(m.io, two);
  assert.equal(f.stopped, null);
  assert.deepEqual(f.parts.map((p) => p.part), PARTS.filter((p) => p !== "done"));
  assert.deepEqual([f.fight, f.xp.told, m.approvals.length], ["over", true, 1]);
  assert.ok(f.rolls >= 1);
  assert.deepEqual([f.missed, f.errors], [[], []]);
  assert.ok(f.xp.to > f.xp.from);
  assert.deepEqual([f.xp.before, f.xp.held, f.xp.after], [{ "Gundrik G": 10, "Miri S": 20 }, { "Gundrik G": 10, "Miri S": 20 }, { "Gundrik G": 110, "Miri S": 95 }]);
  assert.deepEqual(f.xp.rows.map((r) => r.pc), ["Gundrik G", "Miri S"]);
  assert.equal(f.history.length, m.history.length, "nothing said at the table is missed");
});

test("a ready check that closes before session zero is written down begins no scene", async () => {
  const m = madeUp();
  let part = "", at = 0;
  const f = await evening({ ...m.io, files: () => ({ ...m.io.files(), agreement: m.io.now() > 1400 }),
    goals: async (g) => { await m.io.goals(g); if (part === "start") at = m.io.now(); part = Object.keys(GOALS).find((k) => GOALS[k] === g); } }, two);
  assert.ok(at > 1400, `the scene began at ${at}`);
  assert.deepEqual([f.stopped, f.missed], [null, []]);
  assert.ok(f.waits.B > 0, "how often a player looked up and waited is kept");
});

test("players who all wait for one another still get through the evening", async () => {
  const m = madeUp(), f = await evening({ ...m.io, turn: async (h, news) => ({ action: news.buttons.length ? { roll: news.buttons[0] } : { wait: 60 } }) }, two);
  assert.equal(f.stopped, null);
  assert.ok(f.notes.some((n) => /^start: nobody spoke/.test(n)));
  const [start] = f.parts;
  assert.ok(start.minutes < 20, `${start.minutes} minutes in the start`);
});

test("a player whose turn it is in the fight is told so, as the banner on its screen does", async () => {
  const m = madeUp(), notes = [];
  await evening({ ...m.io, look: async (h) => ({ ...(await m.io.look(h)), turn: h.login === "B" ? "Miri S · your turn" : "Miri S's turn", mine: h.login === "B" }),
    turn: async (h, news) => { notes.push([h.login, news.note]); return m.io.turn(h, news); } }, two);
  const of = (login) => notes.filter(([l]) => l === login).map(([, n]) => n);
  assert.ok(of("B").length && of("B").every((n) => /Miri S · your turn\. It is your turn in the fight/.test(n)));
  assert.ok(of("A").length && of("A").every((n) => /Miri S's turn\./.test(n) && !/It is your turn/.test(n)));
});

test("a DM that never hears the table stops the evening in minutes", async () => {
  const f = await evening(madeUp({ dead: true }).io, two);
  assert.match(f.stopped, /never reached the DM/);
  assert.ok(f.minutes < 6);
});

test("without a proposal nothing is approved and the evening still ends", async () => {
  const m = madeUp({ noXp: true }), f = await evening(m.io, two);
  assert.equal(f.stopped, null);
  assert.equal(m.approvals.length, 0);
  assert.ok(!f.parts.some((p) => p.part === "award"));
  assert.ok(f.notes.some((n) => /no XP was proposed/.test(n)));
  assert.deepEqual(f.missed, ["close", "records"], "the made-up DM writes its records after the award");
});

test("a word from outside stops the evening, and one that breaks still tells what it saw", async () => {
  const m = madeUp();
  let asked = 0;
  assert.equal((await evening({ ...m.io, stopAsked: () => ++asked > 20 }, two)).stopped, "asked to stop");
  const f = await evening({ ...madeUp().io, awards: async () => { throw new Error("gone"); }, files: () => { throw new Error("no such folder"); } }, two);
  assert.deepEqual([f.stopped, /no such folder/.test(f.errors[0])], ["the rehearsal's own code broke", true]);
  assert.ok(f.history.length > 20);
});

test("heads that never answer stop the evening, and a refused Approve is told without its reason", async () => {
  const mute = await evening({ ...madeUp().io, turn: async () => ({ action: { wait: 1 }, why: "no answer: logged out" }) }, two);
  assert.match(mute.stopped, /heads do not answer/);
  const f = await evening({ ...madeUp().io, approve: async () => ({ ok: false, error: "Miri +33 (for the cellar): not a step of 5" }) }, two);
  assert.ok(f.notes.includes("award: Approve was refused"));
  assert.ok(!f.notes.some((n) => /cellar/.test(n)) && f.errors.some((n) => /cellar/.test(n)));
});

test("a reply in two pieces is one reply", async () => {
  const m = madeUp(), whole = await evening(m.io, two), n = madeUp(), state = n.io.state;
  const f = await evening({ ...n.io, state: async (since) => { const s = await state(since); return { ...s, history: s.history.flatMap((e) => (e.role === "dm" ? [e, { ...e, follows: true }] : [e])) }; } }, two);
  assert.equal(f.parts.reduce((a, p) => a + p.turns, 0), whole.parts.reduce((a, p) => a + p.turns, 0));
});

test("the players' heads answer by line, and a broken ask is an error, not a hang", async () => {
  const h = heads("python3", ["--fake"]);
  await h.ask("cast", { cast: two });
  assert.deepEqual((await h.ask("goals", { goals: ["{pc} or {login}"] })).ok, true);
  assert.deepEqual((await h.ask("turn", { login: "A", seen: ["hello"] })).action, { wait: 1 });
  await assert.rejects(h.ask("turn", { login: "nobody" }), /nobody/);
  // a line's total_cost_usd runs on through its conversation (the first evening read $38 for a few dollars): the tokens count
  const line = (t, total) => ({ t, mode: "campaign", kind: "player", model: "claude-sonnet-5-5", input: 1000, output: 1000, total_cost_usd: total });
  const one = (await h.ask("checks", { rec: { usage: [line(1, 5)] } })).dollars, three = (await h.ask("checks", { rec: { usage: [line(1, 5), line(2, 10), line(3, 15)] } })).dollars;
  assert.ok(one > 0 && one < 1 && Math.abs(three - 3 * one) < 0.02, `${one} and ${three}`);
  h.close();
  const dying = heads(process.execPath);                              // node cannot read heads.py: gone at once: every ask is an error, and the run lives on
  await Promise.all([1, 2, 3].map(() => assert.rejects(dying.ask("turn", { login: "A", seen: ["x".repeat(200000)] }))));
});

test("what the DM wrote is read off the files", () => {
  const dir = temp(), before = "# Log\n\n## Table agreement\n_Not set yet: run session zero._\n- Tone:\n\n## Session log\n(Newest first.)\n\n## Next up\n";
  put(dir, { "campaign-log.md": before, "handouts/_example.json": "{}" });
  assert.deepEqual(written(dir, before), { log: false, agreement: false, previously: 0 });
  put(dir, { "campaign-log.md": before.replace("_Not set yet: run session zero._\n", "").replace("(Newest first.)", `(Newest first.)\n${"Fight. ".repeat(30)}`).replace(/\n/g, "\r\n"),
    "handouts/recap-2026-12-27.json": JSON.stringify({ previously: "Previously " + "word ".repeat(64) }) });
  assert.deepEqual(written(dir, before), { log: true, agreement: true, previously: 65 });
});
