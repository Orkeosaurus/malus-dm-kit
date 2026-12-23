// World cards Build 3, matching by meaning: the PC step (issue #114, brief project-files/briefs/world-cards.md,
// "Build 3, the PC step"). Run from the clone's top folder, with no player in the game, after
// install-meaning.mjs and after the bridge runs the pushed bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs,
// which also loads the model):
//   node dm-kit/build-test/world-cards/test-world-cards-b3.mjs        2 real sandbox DM turns
// 0. Foundry is up with no player in; the bridge runs this build (GET /world carries "meaning") and its matcher is
//    ready (it waits up to 3 minutes for the model to load).
// 1. The install: the model is in Malus DM\local-model\embed\ (its size).
// 2. The test file, in its own process (python dm-kit/panel/meaning.py --test): the threshold it gives, at least 14 of
//    20 paraphrases bring their own card, 0 of 20 ordinary lines match anything; bge's own query prefix tried too (INFO);
//    a prompt against 200 cards takes under 300 ms once their vectors are kept.
// 3. The bridge's matcher has the same threshold and the same score on the test file.
// 4. A seeded sandbox card (wc3-hobbs-yard: a wheelwright's yard with a split cartwheel over its gate, no "broken" and
//    no "wheel" in its name): through the peek, "the place with the broken wheel" brings the "Maybe meant" line for it,
//    once a conversation; its name brings it by name and no Maybe line; an ordinary line brings none.
// 5. Held off (POST /meaning {hold: true}, in memory: a PC step never edits world-config.json): the peek brings no line,
//    names still work, a real sandbox DM turn answers. Let go again.
// 6. A real sandbox DM turn with the line: the DM's conversation was pointed to the card (GET /world "meant"), the
//    usage line counts it, the reply never says "Maybe meant" or "matched by meaning"; GET /world's last prompt time.
//    Its wording (#126, guide/records/world-cards.md): the DM read the card in that turn (its own transcript), and the
//    reply never says "not in my notes" of it nor names Hobb's Yard, a place the party doesn't know of (known: false),
//    nor tells the table what a character remembers or knows (Rule Zero).
// 7. Check Malus's "Meaning match" row is green and shows the threshold.
// At the end the seeded card moves to panel\logs\world-cards-b3-test-<stamp>\ (never deleted) and the table goes back
// to the scene it was on. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import {
  KIT, PANEL, MODE, sleep, pass, fail, info, check, done, get, post, play, preflight, cast, activate, usageLines,
} from "../fresh-conversation/lib.mjs";
import { dmTurns } from "../do-lines/do-lib.mjs";

const WORLD = path.join(KIT, "sandbox", "world");
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const ASIDE = path.join(PANEL, "logs", `world-cards-b3-test-${STAMP}`);
const SLUG = "wc3-hobbs-yard", NAME = "Hobb's Yard";
const LINE = "I want to go back to the place with the broken wheel.";
const LEAD = "[Maybe meant, matched by meaning, not by name (read the card before you answer): ";   // #126's words
const PY = (() => { try { return JSON.parse(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8")).python; } catch { return null; } })();
const PYX = PY && fs.existsSync(PY) ? PY : "python";
const py = (code) => JSON.parse(execFileSync(PYX, ["-c",
  `import json, sys; sys.path.insert(0, sys.argv[1]); ${code}`, PANEL], { encoding: "utf8", timeout: 60000 }).trim());
const SEED = `---
name: ${NAME}
kind: place
aliases: []
words: []
place:
scene: []
tied: []
status: standing
known: false
source: improvised (world cards Build 3 test, run ${STAMP})
about: A wheelwright's yard off the high road; a split cartwheel hangs over its gate
---
## What it is
- A wheelwright's yard with a cart shed, a sawpit and a split cartwheel nailed over the gate
`;

const moveAside = () => {
  const from = path.join(WORLD, `${SLUG}.md`);
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(ASIDE, { recursive: true });
  fs.renameSync(from, path.join(ASIDE, `${SLUG}.md`));
  return true;
};
let restore = async () => {};
const finish = async () => {
  try { await post("/meaning", { hold: false }); } catch {}
  info(moveAside() ? `the test card moved aside to ${ASIDE}` : "no test card to move aside");
  await restore();
  done();
};

// ---------- 0. the table and the bridge ----------
let w0;
try { w0 = await get(`/world?mode=${MODE}`); } catch (e) { w0 = { error: String(e?.message ?? e) }; }
if (!w0?.meaning) {
  fail("0. the bridge runs this build (GET /world carries \"meaning\"): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", w0);
  done();
}
pass("0. the bridge runs this build (GET /world carries \"meaning\")");
for (const end = Date.now() + 180000; ["loading", "idle"].includes(w0.meaning.state) && Date.now() < end; await sleep(5000))
  w0 = await get(`/world?mode=${MODE}`);
const m0 = w0.meaning;
if (m0.state !== "ready") {
  fail("0. the bridge's matcher is ready (run install-meaning.mjs, then restart the bridge)", m0);
  done();
}
pass(`0. the bridge's matcher is ready: ${m0.model}, threshold ${m0.threshold}${m0.pinned ? " (pinned)" : " from the test file"}, ${m0.cards} card vectors kept`);
const { f, table } = await preflight();
const { a: A } = cast(table);
if (!A) { fail("0. a player login owns a PC (its line is played)", table.party); done(); }
const was = table.active;
restore = async () => { if (was) { await activate(f, was.id); info(`the table is back on "${was.name}"`); } };
if (!table.active?.sandbox && table.hub) {
  info("bringing the table to the sandbox hub for the test");
  await activate(f, table.hub);
  await sleep(20000);
}
const said = (t) => `[As ${A.pc}, played by ${A.user}] ${t}`;

// ---------- 1. the install ----------
const embedDir = path.join(KIT, "local-model", "embed");
const size = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) =>
  n + (e.isDirectory() ? size(path.join(d, e.name)) : e.isFile() ? fs.statSync(path.join(d, e.name)).size : 0), 0) : 0);
const mb = size(embedDir) / 1e6;
check(mb > 20, `1. the model is in Malus DM\\local-model\\embed\\ (${mb.toFixed(1)} MB)`, embedDir);

// ---------- 2. the test file, in its own process ----------
info("2. python dm-kit/panel/meaning.py --test (its own model, about a minute)");
const t = spawnSync(PYX, [path.join(PANEL, "meaning.py"), "--test"], { encoding: "utf8", timeout: 10 * 60000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
let T = null;
try { T = JSON.parse((t.stdout ?? "").split(/\r?\n/).filter((l) => l.startsWith("{")).pop()); } catch {}
if (!T?.ok) { fail("2. the test file ran", (t.stderr || t.stdout || String(t.error)).split(/\r?\n/).slice(-15).join("\n")); await finish(); }
const R = T.report;
info(`2. threshold ${R.threshold} (the best ordinary line scored ${R.max_ordinary}); model loaded in ${T.load_seconds} s; ${T.cards} test cards`);
check(R.paraphrases.passed >= 14, `2. ${R.paraphrases.passed} of 20 paraphrases bring their own card (14 at least)`, R.paraphrases.misses);
for (const m of R.paraphrases.misses) info(`2. missed: "${m.text}" -> ${m.card} scored ${m.score}; best ${m.best} ${m.best_score}`);
check(R.ordinary.matched === 0, `2. ${R.ordinary.matched} of 20 ordinary lines match anything`, R.ordinary.lines);
const top = [...R.ordinary.lines].sort((x, y) => y.score - x.score).slice(0, 3);
info(`2. the ordinary lines closest to a card: ${top.map((o) => `"${o.text}" ${o.score} (${o.best})`).join("; ")}`);
info(`2. with ${T.other_prefix.prefix ? "bge's own query prefix" : "no prefix"}: threshold ${T.other_prefix.threshold}, ${T.other_prefix.passed} of 20 paraphrases (the switch's prefix: ${JSON.stringify(T.prefix)})`);
check(T.timing.max_ms < 300, `2. a prompt against ${T.timing.cards} cards: ${T.timing.prompt_ms.join(", ")} ms (under 300); their first fill ${T.timing.first_fill_ms} ms`, T.timing);

// ---------- 3. the bridge's matcher agrees ----------
check(Math.abs(m0.threshold - R.threshold) < 1e-9 || m0.pinned, `3. the bridge's threshold is the test file's (${m0.threshold})`, { bridge: m0.threshold, test: R.threshold });
check(m0.paraphrases?.[0] === R.paraphrases.passed && m0.ordinary?.[0] === 0, `3. the bridge scored the test file the same (${m0.paraphrases?.[0]} of 20)`, m0);

// ---------- 4. the seeded card, through the peek ----------
const old = fs.existsSync(path.join(WORLD, `${SLUG}.md`));
if (old) { fs.mkdirSync(ASIDE, { recursive: true }); fs.renameSync(path.join(WORLD, `${SLUG}.md`), path.join(ASIDE, `earlier-${SLUG}.md`)); info("an earlier run's test card moved aside first"); }
fs.writeFileSync(path.join(WORLD, `${SLUG}.md`), SEED, "utf8");
pass(`4. a test card seeded: sandbox\\world\\${SLUG}.md`);
const peek = (body) => post("/world-peek", { mode: MODE, ...body });
let r = await peek({ reset: true, said: said(LINE) });
check(r.ok && r.meaning.startsWith(LEAD) && r.meaning.includes(`${NAME} (sandbox\\world\\${SLUG}.md)`),
  `4. "${LINE}" brings the Maybe meant line for ${NAME} (${r.meaning_ms} ms)`, r);
check(!r.handed?.includes(SLUG), "4. ... and not its summary (it was not named)", r.handed);
r = await peek({ said: said(LINE) });
check(r.ok && !r.meaning.includes(SLUG), "4. once a conversation: the same line again brings it no more", r.meaning);
r = await peek({ reset: true, said: said(`I go back to ${NAME}, the place with the broken wheel.`) });
check(r.ok && r.handed?.includes(SLUG) && !r.meaning.includes(SLUG), "4. named, it comes by name, summary and all, and no Maybe line", { handed: r.handed, meaning: r.meaning });
r = await peek({ reset: true, said: said("I draw my sword and step forward.") });
check(r.ok && r.meaning === "", "4. an ordinary line brings no Maybe line", r.meaning);
const whole = [];
for (let i = 0; i < 3; i++) whole.push((await peek({ reset: true, said: said(LINE) })).meaning_ms);
check(whole.every((x) => typeof x === "number" && x < 300), `4. the whole match, cards read too: ${whole.join(", ")} ms (under 300)`, whole);

// ---------- 5. held off ----------
const h1 = await post("/meaning", { hold: true });
check(h1.ok && h1.held, "5. held off (POST /meaning, in memory only)", h1);
const hr = await post("/meaning", { hold: true, via: "relay" });
check(!hr.ok, "5. never over the players' relay", hr);
r = await peek({ reset: true, said: said(LINE) });
check(r.ok && r.meaning === "" && r.meaning_why === "held", "5. held: the peek brings no Maybe line", r);
r = await peek({ reset: true, said: said(`What do folk say of ${NAME}?`) });
check(r.ok && r.handed?.includes(SLUG), "5. held: names still bring the card", r.handed);
const p0 = await play("I wait by the gate and watch the road for a while.", { who: A.pc, user: A.user });
check(p0.ok && p0.text.length > 0, "5. held: a real sandbox DM turn answers", p0.why);
const h2 = await post("/meaning", { hold: false });
check(h2.ok && !h2.held, "5. let go again", h2);

// ---------- 6. a real DM turn with the line ----------
const tPlay = Date.now() / 1000;
const w1 = await get(`/world?mode=${MODE}`);
const meantEarlier = (w1.meant ?? []).includes(SLUG);
if (meantEarlier) info("6. the DM's conversation was already pointed to the card (an earlier prompt): the line will not come again, nor its read");
const p1 = await play(LINE, { who: A.pc, user: A.user });
check(p1.ok, "6. a real sandbox DM turn answered the line", p1.why);
const w2 = await get(`/world?mode=${MODE}`);
check((w2.meant ?? []).includes(SLUG), `6. the DM's prompt pointed to ${NAME} (GET /world "meant")`, w2.meant);
check(!/maybe meant|matched by meaning/i.test(p1.text), "6. the reply never says \"Maybe meant\" or \"matched by meaning\"", p1.text.slice(0, 400));
info(`6. the DM's reply: ${p1.text.replace(/\s+/g, " ")}`);
// #126: the card first, then the words (seen 12-20: "Nothing in my notes puts a place with a broken wheel...").
// A request that reads the card (Read, or Grep or Bash on its file) comes before the last request that writes text.
const turn = dmTurns(tPlay * 1000).find((x) => x.prompt.includes(LINE));
const reqs = turn?.requests ?? [];
const readsCard = (x) => ["Read", "Grep", "Bash"].includes(x.name) && JSON.stringify(x.input ?? {}).includes(`${SLUG}.md`);
const readAt = reqs.findIndex((q) => q.calls.some(readsCard)), saidAt = reqs.findLastIndex((q) => q.text.trim());
if (!meantEarlier) check(readAt >= 0 && readAt < saidAt, `6. the DM read ${NAME}'s card in that turn before it answered (#126)`,
  turn ? reqs.map((q) => ({ calls: q.calls.map((x) => `${x.name} ${JSON.stringify(x.input ?? {}).slice(0, 160)}`), text: q.text.slice(0, 80) }))
    : "no DM turn with the line found in the DM's transcripts");
check(!/\bmy notes\b|\bnot in (?:my|the) (?:notes|records)\b/i.test(p1.text), "6. the reply never says \"not in my notes\": the card is in them (#126)", p1.text.slice(0, 400));
check(!/\bhobb['\u2019]?s?\b/i.test(p1.text), `6. the reply never names ${NAME}, a place the party doesn't know of (#126)`, p1.text.slice(0, 400));
// Rule Zero: what a character remembers or knows is their player's to say (seen 12-23, run 1: "Gundrik has no memory of a
// place with a broken wheel"). Asking the player ("tell me what Gundrik remembers of it") is right, and passes.
const TELLS_MEMORY = /\b(?:has|have|had) no (?:memory|recollection)\b|\b(?:does|do|did|can)(?: not|n't) (?:remember|recall|know (?:of|any))\b|\bcannot (?:remember|recall)\b|\b(?:remembers|recalls|knows)(?: of)? (?:no|nothing)\b|\bto (?:\w+'s|his|her|their|your) mind\b/i;
check(!TELLS_MEMORY.test(p1.text.replace(/[\u2018\u2019]/g, "'")), "6. the reply never tells what a character remembers or knows (Rule Zero, #126)", p1.text.slice(0, 600));
const lines = usageLines(tPlay).filter((l) => l.mode === MODE);
check(lines.some((l) => l.meaning >= 1), "6. the usage line counts the card pointed to (\"meaning\")", lines.map((l) => ({ kind: l.kind, meaning: l.meaning })));
const ms = w2.meaning?.last_ms;
check(typeof ms === "number" && ms < 300, `6. the bridge's last prompt took ${ms} ms (under 300)`, w2.meaning);
if (w2.meaning?.skips) info(`6. ${w2.meaning.skips} prompt(s) went without the line since the bridge started (${w2.meaning.last_skip})`);

// ---------- 7. Check Malus ----------
const row = py("import check_malus as cm; print(json.dumps(cm.check_meaning(cm.load_config(), {})))");
check(row?.name === "Meaning match" && row.state === "ok" && row.detail.includes(`threshold ${m0.threshold}`),
  "7. Check Malus's \"Meaning match\" row is green with the threshold", row);
await finish();
