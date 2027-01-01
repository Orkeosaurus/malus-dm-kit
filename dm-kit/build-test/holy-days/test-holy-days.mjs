// Holy days (#191): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/holy-days.md, "How to check it worked", "PC, sandbox".
//
//   node dm-kit/build-test/holy-days/test-holy-days.mjs             every check (check 5 plays two or three real sandbox DM turns)
//   node dm-kit/build-test/holy-days/test-holy-days.mjs --no-dm     the same without check 5
//   node dm-kit/build-test/holy-days/test-holy-days.mjs --cleanup   only the sandbox reset, after a run that stopped part-way
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// no tutorial running, the push deployed (tools/deploy.ps1: timeline.json; world.js and world-engine.js are live through
// the module's link after a reload), the DM bridge running (Start Malus), the sandbox built with its PCs on the travel
// maps. Both sound switches off (project memory, build-queue). Run it from the clone's top folder.
// It works in the SANDBOX only. It resets the sandbox first and last, makes it the active scene for the run (the
// campaign's date is parked and comes back with it), and moves the sandbox's date by hand to four days before the
// Mitterfruhl behind it: back, never on, so no wages fall due and nobody goes hungry for the days between. From there it
// uses `pass`, a day at a time. The campaign's date never moves.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, pass, fail, info, check, done, post, play, preflight, cast, activate, foundry, MODE } from "../fresh-conversation/lib.mjs";

const NO_DM = process.argv.includes("--no-dm"), CLEANUP_ONLY = process.argv.includes("--cleanup");
const MODULE = "dm-kit/voice/foundry-module/malus-narrator";
const BUILD = fs.readFileSync(path.resolve(MODULE, "world.js"), "utf8").match(/const BUILD = "([^"]+)"/)[1];
const W = await import(pathToFileURL(path.resolve(MODULE, "world-engine.js")).href);
const DATA = JSON.parse(fs.readFileSync(path.resolve("dm-kit/foundry/timeline.json"), "utf8"));
const cal = W.plainCalendar({ months: DATA.calendar.months });         // only for how many days lie between two dates
const DAY = "Mitterfruhl, spring equinox", FEST = "mitterfruhl", HOST = "Marta";       // its name in the list (others fall on the same date)

let { f, table } = await preflight();
const ev = (expr, ms) => f.ev(expr, ms);
const macro = (name, args) => ev(`(async () => { const m = game.macros.getName(${JSON.stringify(name)}); if (!m) return "(no macro ${name})";
  try { return String(await m.execute({ args: ${JSON.stringify(args)} }) ?? ""); } catch (e) { return "(threw: " + e.message + ")"; } })()`, 300000);
const call = (args) => macro("DM Helper", { space: "sandbox", ...args });
const reset = () => macro("Sandbox setup", { action: "reset" });
const isReset = (t) => /^Sandbox reset to the stocked start:/.test(t);

if (CLEANUP_ONLY) { const r = await reset(); check(isReset(r), "the sandbox is reset", r.split("\n")[0]); done(); }

// ---------- the hidden login on this push's files: fetched past the browser's cache, then the page reloaded ----------
{
  info("reloading the hidden login, so it runs the narrator module files on disk");
  const files = ["world.js", "world-engine.js"].map((n) => `modules/malus-narrator/${n}`);
  await ev(`Promise.all(${JSON.stringify(files)}.map((u) => fetch(u, { cache: "reload" }))).then((r) => r.length)`, 30000).catch(() => {});
  const was = await ev("performance.timeOrigin").catch(() => null);
  await ev("setTimeout(() => location.reload(), 100), 'reloading'").catch(() => {});
  let build = null;
  for (const end = Date.now() + 120000; Date.now() < end && !build; ) {
    await sleep(2000);
    const g = await foundry().catch(() => ({}));
    if (!g.ev) continue;
    const r = await g.ev("({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, build: globalThis.MalusWorld?.build ?? null })", 5000).catch(() => null);
    if (r && r.origin !== was && r.ready && r.build) { f = g; build = r.build; }
  }
  check(build === BUILD, `0. the hidden login runs ${BUILD}`, build);
  if (build !== BUILD) done();
  await sleep(4000);
}
const live = await ev(`(async () => { const r = await fetch("worlds/" + game.world.id + "/dm-helper/timeline.json?t=" + Date.now(), { cache: "no-store" });
  const d = await r.json(); return { days: (d.holyDays ?? []).length, folk: Object.keys(d.holyFolk ?? {}).length }; })()`);
check(live.days === DATA.holyDays.length && live.folk === Object.keys(DATA.holyFolk).length, `0. deployed: ${DATA.holyDays.length} holy days in Foundry's timeline.json`, live);

const JOURNAL = 'game.journal.getName("DM Helper (Sandbox)")', FLAG = "dmHelperWorld";
const campFlags = () => ev(`(() => { const j = game.journal.getName("DM Helper"); const f = foundry.utils.deepClone(j?.flags?.world ?? {});
  delete f.dmHelperParked; return JSON.stringify(f); })()`);
const digest = async () => { try { return (await post("/digest", { mode: MODE, clear: false })).digest ?? ""; } catch (e) { return `(digest failed: ${e.message})`; } };
const holyIn = (t) => String(t).split("\n").filter((l) => l.startsWith("Holy day"));
// the sandbox's world date, by its calendar, as a day number of `cal`
async function dateNow() {
  const said = (await call({ action: "world", op: "today" })).match(/^World timeline: (.+?) by its calendar/)?.[1];
  const y = Number(said?.match(/(\d{4})$/)?.[1] ?? NaN);
  if (!Number.isFinite(y)) return { said };
  for (let n = cal.start(y); n < cal.start(y + 1); n++) if (W.dateName(cal, n) === said) return { said, n, y };
  return { said, y };
}
// the helper has taken the date in: no jump between the spaces going on (a reset holds the day engine for 30 seconds), and
// its last day is the clock's. Until then a pass would see time going back and give no day lines.
async function settled() {
  for (const end = Date.now() + 90000; Date.now() < end; await sleep(1000)) {
    const ok = await ev(`(() => { const t = ${JOURNAL}?.getFlag("world", "dmHelperTime");
      return !MalusSpace.jumping && MalusSpace.activeSpace() === "sandbox" && (!Number.isFinite(t?.lastDay) || t.lastDay === Math.floor((game.time.worldTime - t.off) / t.S)); })()`);
    if (ok) return;
  }
  throw new Error("the DM Helper did not take the sandbox's date in within 90 seconds");
}
const byHand = async (days) => { await ev(`game.time.advance(${days * 86400}).then(() => true)`, 60000); await sleep(1000); await settled(); };
const toldNone = () => ev(`${JOURNAL}.setFlag("world", "${FLAG}", { holy: [] }).then(() => true)`, 60000);

const campaignBefore = await campFlags();
const was = table.active;
if (!table.hub) { fail("0. the world has a sandbox scene"); done(); }
if (!was?.sandbox) { info(`the table is on ${was ? `"${was.name}"` : "no scene"}: bringing it to the sandbox for the test`); await activate(f, table.hub); await sleep(8000); }
const first = await reset();
check(isReset(first), "0. the sandbox starts from its stocked start", first.split("\n")[0]);
try {
  if (!isReset(first)) throw new Error("no reset, so the date stays where it is");
  // ---------- four days before the last Mitterfruhl ----------
  await settled();
  const t0 = await dateNow();
  if (!Number.isFinite(t0.n)) throw new Error(`the date was not read (${t0.said})`);
  const fest = cal.fest(t0.y, FEST) - 4 <= t0.n ? cal.fest(t0.y, FEST) : cal.fest(t0.y - 1, FEST);
  await byHand(fest - 4 - t0.n);
  const t1 = await dateNow();
  check(t1.n === fest - 4, `1. the sandbox's date is four days before Mitterfruhl: ${t1.said}`, t1);
  await toldNone();

  // ---------- by pass, a day at a time ----------
  const days = [], passes = [];
  for (let i = 0; i < 5; i++) {
    const p = await call({ action: "pass", days: 1, rest: "sleep" });
    if (!/^Now .*\(moved/.test(p)) { fail(`2. pass number ${i + 1} moved the time`, p); throw new Error("a pass was refused"); }
    days.push(holyIn(p)); passes.push(p);
  }
  const [three, two, one, on, after] = days, of = (lines) => lines.filter((l) => l.includes(DAY));
  info(`three days before:\n       ${three.join("\n       ")}\n     on the day:\n       ${on.join("\n       ")}`);
  check(of(three).length === 1 && /^Holy day, in 3 days: /.test(of(three)[0]) && /\[.*(Core|2e) pp?\. \d+.*\]$/.test(of(three)[0]),
    "2. three days before, the pass says so once, with who keeps it, book and page", three);
  const plays = (p) => p.split("\n").filter((l) => l === W.HOLY_PLAY).length;
  check(plays(passes[0]) === 1 && plays(passes[3]) === 1, "2b. how to play it comes once with the lines, on both days", passes[3]);
  check(!two.length && !one.length, "3. the two days between say nothing", [...two, ...one]);
  check(of(on).length === 1 && /^Holy day, today: /.test(of(on)[0]) && /Still talked of tomorrow\./.test(of(on)[0]), "4. on the day, once, with the day after in the same line", on);
  check(!of(after).length, "4b. the day after, nothing more", after);
  check(three.some((l) => l.includes("Materfran")) && on.some((l) => l.includes("Materfran")), "4c. the Dwarfs' own day comes with it", on);

  // ---------- the scene for check 5: the PC at Marta's side in the taproom, and a first turn, the eve of the day ----------
  // The reset begins the sandbox's play again, and the DM's first turn is how to play and where everyone stands. So that
  // turn is spent before the day comes, and the one that is judged is an ordinary one (PC step, 2027-01-01).
  await byHand(-2);
  await toldNone();
  const { a: A } = cast(table), say = (text) => play(text, { who: A?.pc, user: A?.user });
  if (!NO_DM) {
    const sat = await ev(`(async () => {
      const s = game.scenes.active, host = s.tokens.find((t) => t.name.startsWith("${HOST}"));
      const pc = s.tokens.find((t) => t.actor?.getFlag("world", "tutorialCopy") && t.name.startsWith(${JSON.stringify(A?.pc)}));
      if (!host || !pc) return { error: "not on the active scene", host: !!host, pc: !!pc };
      const g = s.grid.size, wall = CONFIG.Canvas.polygonBackends.move, c = { x: host.x + g / 2, y: host.y + g / 2 };
      const free = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [0, -2], [-2, 0]].map(([dx, dy]) => ({ x: host.x + dx * g, y: host.y + dy * g }))
        .find((p) => !wall.testCollision({ x: p.x + g / 2, y: p.y + g / 2 }, c, { type: "move", mode: "any" }) && !s.tokens.some((t) => t.id !== pc.id && Math.hypot(t.x - p.x, t.y - p.y) < g / 2));
      if (!free) return { error: "no free square beside ${HOST}" };
      await pc.move([free], { method: "api", autoRotate: false, showRuler: false, animate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } });
      return { off: Math.round(Math.hypot(pc.x - host.x, pc.y - host.y) / g * 10) / 10 };
    })()`, 60000);
    if (!(sat.off <= 3)) throw new Error(`the PC was not put beside ${HOST}: ${JSON.stringify(sat)}`);
    const r = await say(`I'm in the taproom with ${HOST}. I eat my supper and keep to myself.`);
    info(`the eve: the DM set the scene (${(r.text ?? "").length} characters)`);
    if (!r.ok) throw new Error(`the DM gave no answer on the eve: ${r.why}`);
    const eve = await dateNow();
    if (eve.n !== fest - 1) await byHand(fest - 1 - eve.n);                // the DM may have let the night pass by itself
    await toldNone();
  }

  // ---------- a hand on the calendar: the same line reaches the DM by its digest, and is told once ----------
  const inDigest = async () => (await digest()).split("\n").filter((l) => l.includes(`Holy day, today: ${DAY}`));
  const old = (await inDigest()).length;
  await byHand(1);
  let got = [];
  for (let i = 0; i < 30 && !got.length; i++) { await sleep(1000); got = (await inDigest()).slice(old); }
  check(got.length === 1, "4d. the calendar moved by hand brings the day's line to the digest, once", got);

  // ---------- check 5: the day at the inn, with a person there ----------
  if (NO_DM) info("5. skipped (--no-dm)");
  else {
    const day = /mitterfr|equinox|materfran|valaya|spring(?:['’]s)? (?:day|feast|night|rites|is here|has come)|first day of spring|festival|feast day|holy day/i;
    const turns = [];
    for (const line of [`(It is the next morning; the calendar has moved already.) I come down, take a stool by ${HOST} and order an ale.`, `I drink, and give ${HOST} a nod.`]) {
      const r = await say(line);
      check(r.ok && r.text.length > 0, `5. the sandbox DM answers (turn ${turns.length + 1} of the day)`, r.why);
      turns.push(r.text ?? "");
      info(`turn ${turns.length} of the day, to be read by whoever runs this:\n       ${turns.at(-1).replace(/\n/g, "\n       ")}`);
      if (day.test(turns.at(-1))) break;                                   // the second only when the first left it out
    }
    const t = turns.join("\n\n");
    check(day.test(t), `5a. the day comes up, unasked (${turns.length === 1 ? "at once" : "two turns played"})`);
    check([...t.matchAll(/["“]([^"“”]*)["”]/g)].some((m) => day.test(m[1])), "5b. and someone says it aloud");
    const pcs = table.party.map((p) => p.pc.split(/\s+/)[0]).join("|");
    const acts = "pray|prays|believe|believes|worship|worships|kneel|kneels|revere|reveres|give thanks|gives thanks|make the sign|makes the sign|your faith|your god|your prayers";
    const belief = t.match(new RegExp(`\\b(?:you|${pcs})\\s+(?:\\w+\\s+)?(?:${acts})\\b|\\byour (?:faith|god|prayers)\\b`, "i"))?.[0];
    check(!belief, "5c. no player character is given a belief or a prayer", belief);
    check(!/h-mitterfruhl|h-materfran|timeline|\[2e|\[Core/i.test(t), "5d. nothing of the line's own wording shows (no id, no book and page)");
  }
} catch (e) { fail("the run stopped part-way", e.message); }
finally {
  // ---------- put things back ----------
  const last = await reset();
  check(isReset(last), "6. the sandbox is back at its stocked start, its date too", last.split("\n")[0]);
  await settled().catch((e) => info(e.message));
  if (!was?.sandbox && was?.id) { await activate(f, was.id); await sleep(8000); info(`the active scene back to "${was.name}"`); }
}
check((await campFlags()) === campaignBefore, "7. the campaign's helper journal flags are the same before and after");
done();
