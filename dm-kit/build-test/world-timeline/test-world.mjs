// The world timeline, Build 1's engine half (#30): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/world-timeline.md, "How to check it worked", "In the PC step", checks 1 to 9 (8: Build 2, 9: Build 3).
//
//   node dm-kit/build-test/world-timeline/test-world.mjs           every check (check 6 plays one real sandbox DM turn)
//   node dm-kit/build-test/world-timeline/test-world.mjs --no-dm   the same without check 6
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: dm-helper.js, timeline.json; the module's world.js and world-engine.js are live
// through its link after a reload), the DM bridge running (Start Malus: POST /digest, POST /say), the sandbox built
// with its PCs on the travel maps. Run it from the clone's top folder.
// It works in the SANDBOX only: it makes the sandbox the active scene for the run (the campaign's date is parked and
// comes back with it), adds made-up test events to the sandbox's world state ("Made-up test event", world {op:
// "test"}), moves the sandbox's date on by about two weeks with pass and once by hand, and at the end removes its test
// events and puts the campaign's scene back as the active one. The sandbox's date stays moved on (a sandbox reset puts
// it back to the stocked start); the campaign's date never moves.
// Timeline content stays out of the output (Dustin reviews none of it: spoilers): lines are matched and counted, and
// only test events' words or ids are ever printed.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.
import { sleep, pass, fail, info, check, done, post, play, preflight, cast, activate, foundry } from "../fresh-conversation/lib.mjs";

const NO_DM = process.argv.includes("--no-dm");
// the test events' GM truth carries this run's stamp (the DM never says it aloud), so a digest line left from an earlier run never counts (PC step 3)
const RUN = `run ${Date.now().toString(36)}`;
const MODE = "tutorial";
let { f, table } = await preflight();
// The hidden login's page may have loaded before this push's module files reached the PC, and a module the DM Helper
// imported stays the old one until the page reloads (both seen in the PC steps of 2026-11-27): reload it every run, and
// wait for the world and globalThis.MalusWorld.
{
  info("reloading the hidden login, so it runs the narrator module files on disk");
  const was = await f.ev("performance.timeOrigin").catch(() => null);
  await f.ev("setTimeout(() => location.reload(), 100), 'reloading'").catch(() => {});
  let up = false;
  for (const end = Date.now() + 120000; Date.now() < end && !up; ) {
    await sleep(2000);
    const g = await foundry().catch(() => ({}));
    if (!g.ev) continue;
    try {
      const r = await g.ev("({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, world: !!globalThis.MalusWorld?.build })", 5000);
      if (r.origin !== was && r.ready && r.world) { f = g; up = true; }
    } catch { /* still loading */ }
  }
  if (!up) { fail("0. the hidden login reloaded with the world timeline in it"); done(); }
  await sleep(4000);
}
const ev = (expr, ms) => f.ev(expr, ms);
const call = async (args) => ev(`(async () => { const m = game.macros.getName("DM Helper"); if (!m) return "(no DM Helper macro)";
  try { return String(await m.execute({ args: ${JSON.stringify({ space: "sandbox", ...args })} }) ?? ""); } catch (e) { return "(threw: " + e.message + ")"; } })()`, 120000);
const digest = async () => { try { return (await post("/digest", { mode: MODE, clear: false })).digest ?? ""; } catch (e) { return `(digest failed: ${e.message})`; } };
const campFlags = () => ev(`(() => { const j = game.journal.getName("DM Helper"); const f = foundry.utils.deepClone(j?.flags?.world ?? {});
  delete f.dmHelperParked; return JSON.stringify(f); })()`);

// ---------- before: what is loaded, and the campaign's own records ----------
const loaded = await ev(`(async () => {
  const get = async (u) => { try { const r = await fetch(u + "?t=" + Date.now(), { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  const w = "worlds/" + game.world.id + "/dm-helper";
  const [dh, tl] = await Promise.all([get(w + "/dm-helper.js"), get(w + "/timeline.json")]);
  let events = null; try { events = JSON.parse(tl).events.length; } catch {}
  return { helper: dh.includes("MalusWorld"), events, module: globalThis.MalusWorld?.build ?? null,
    health: globalThis.MalusWorld ? await globalThis.MalusWorld.health() : null };
})()`);
check(loaded.helper && loaded.events > 0 && loaded.module, `1a. deployed: the DM Helper asks the world, timeline.json holds ${loaded.events} events, world.js ${loaded.module}`, loaded);
check(!!loaded.health && !loaded.health.error, "1b. the world timeline runs in this window (the calendar anchored)", loaded.health);
const before = await campFlags();
const was = table.active;
if (!table.hub) { fail("0. the world has a sandbox scene"); done(); }
if (!was?.sandbox) { info(`the table is on ${was ? `"${was.name}"` : "no scene"}: bringing it to the sandbox for the test`); await activate(f, table.hub); await sleep(8000); }
const t0 = await ev("game.time.worldTime");
let failedEarly = false;
try {
  const today = await call({ action: "world", op: "today" });
  info(today);
  const m = today.match(/^World timeline: (.+?) by its calendar;.*Calendaria says (.+)\.$/);
  check(m && m[2].replace(/,/g, "").includes(m[1].replace(/,/g, "")), "1c. the timeline's calendar and Calendaria give the same date", today);

  // ---------- check 1: the past of Altdorf names Core p. 272 ----------
  const h = await call({ action: "world", op: "history", place: "Altdorf", year: -500, y2: 100, max: 20 });
  const hl = h.split("\n").slice(1);
  check(/^The past at Altdorf from -500 to 100 \(\d+\)/.test(h) && hl.some((l) => /p\. 272\]$/.test(l)),
    `1. history of Altdorf answers with entries that name Core p. 272 (${hl.filter((l) => /p\. 272\]$/.test(l)).length} of ${hl.length} lines)`, h.split("\n")[0]);
  const h8 = await call({ action: "world", op: "history", place: "Altdorf" });
  check(h8.split("\n").length >= 2 && h8.split("\n").slice(1).every((l) => /\]$/.test(l) || /^\d+ more/.test(l)), "1d. history lines each end with their source", h8.split("\n")[0]);

  // ---------- check 2: a test event a day ahead (once a day has passed) and 20 miles away ----------
  // two days ahead, so that after one day's pass it is one day ahead: a day's warning comes as that day is done
  await call({ action: "world", op: "test", clear: true });
  const add = await call({ action: "world", op: "test", what: `Made-up test (${RUN}): a barn burns at the crossroads.`, say: "Folk say a barn burned at the crossroads.",
    signs: "Smoke rises to the north.", in: 2, at: { miles: 20, dir: "north" } });
  check(/^Added test event e-test-1 on .+, 20 miles north of the party/.test(add), "2a. the test event is added two days ahead, 20 miles north", add);
  const p1 = await call({ action: "pass", days: 1 });
  check(p1.split("\n").some((l) => /^World, coming in 1 day, 20 miles north \(e-test-1\):.*Signs: Smoke rises to the north\./.test(l)), "2b. pass gives the coming line, with the signs", p1);
  const p2 = await call({ action: "pass", days: 2 });
  const news2 = p2.split("\n").filter((l) => l.startsWith("World news (e-test-1"));
  check(news2.length === 1 && news2[0].includes('People say: "Folk say a barn burned at the crossroads."') && news2[0].includes(RUN), "2c. after the day passes the news line comes once", p2);
  const p3 = await call({ action: "pass", days: 2 });
  check(!p3.includes("e-test-1"), "2d. not again", p3);
  await sleep(4000);
  const dg = await digest();
  check(dg.split("\n").filter((l) => l.includes("World news (e-test-1") && l.includes(RUN)).length <= 1, "2e. not twice in the digest", dg);

  // ---------- check 3: 200 miles off, the news takes five days ----------
  const add2 = await call({ action: "world", op: "test", what: `Made-up test (${RUN}): a bridge falls far to the east.`, say: "Word is a great bridge fell in the east.",
    size: 3, in: 1, at: { miles: 200, dir: "east" } });
  check(/^Added test event e-test-2/.test(add2), "3a. a second test event, 200 miles east, size 3", add2);
  let got = null;
  for (let d = 1; d <= 8 && got === null; d++) { const p = await call({ action: "pass", days: 1 }); if (p.includes("World news (e-test-2")) got = d; }
  check(got === 6, `3. its news arrives five days after it happens (day ${got} of the passes; it happens on day 1)`);

  // ---------- check 4: the calendar moved by hand ----------
  const add3 = await call({ action: "world", op: "test", what: `Made-up test (${RUN}): a bell rings in the square.`, say: "They say the bell rang at noon.", in: 1 });
  check(/^Added test event e-test-3 .* where the party is/.test(add3), "4a. a third test event where the party is", add3);
  const old = new Set((await digest()).split("\n"));
  await ev(`(async () => { await game.time.advance(2 * 86400); return true; })()`);
  let line4 = null;
  for (let i = 0; i < 40 && !line4; i++) { await sleep(1000); line4 = (await digest()).split("\n").find((l) => l.includes("e-test-3") && l.includes(RUN) && !old.has(l)) ?? null; }
  check(!!line4, "4. a hand move of the calendar brings the line to the digest", line4);
  await sleep(5000);
  check((await digest()).split("\n").filter((l) => l.includes("e-test-3") && l.includes(RUN)).length === 1, "4b. once");

  // ---------- check 5: status, and heard ----------
  const s1 = await call({ action: "status" });
  const w1 = s1.split("\n").find((l) => l.startsWith("World:"));
  const n1 = Number((w1 ?? "").match(/^World: (\d+) news/)?.[1] ?? 0);
  check(!!w1 && n1 >= 1, "5a. status shows the world line with news not yet heard", w1 ?? s1);
  const hd = await call({ action: "world", op: "heard", ids: ["e-test-1"] });
  const s2 = await call({ action: "status" });
  const w2 = s2.split("\n").find((l) => l.startsWith("World:"));
  const n2 = /no news here/.test(w2 ?? "") ? 0 : Number((w2 ?? "").match(/^World: (\d+) news/)?.[1] ?? -1);
  check(/^Marked heard: e-test-1\./.test(hd) && n2 === n1 - 1, `5b. heard takes it off the unheard count (${n1} to ${n2})`, `${hd} | ${w2}`);
  const nw = await call({ action: "world", op: "news" });
  check(nw.split("\n").some((l) => l.startsWith("(heard) World news (e-test-1")), "5c. news marks it heard", nw.split("\n")[0]);

  // ---------- check 9 (Build 3): a newssheet from the news known here, in what people say only ----------
  const sh = await call({ action: "world", op: "sheet", ids: ["e-test-1"], masthead: "The Test Crier" });
  const shl = sh.split("\n"), open9 = shl.findIndex((l) => /^\[handout news-[\w-]+\]$/.test(l)), close9 = shl.indexOf("[/handout]");
  let paper = null; try { paper = JSON.parse(shl.slice(open9 + 1, close9).join("\n")); } catch { /* checked below */ }
  check(open9 > 0 && !!paper && paper.style === "broadsheet" && paper.masthead === "The Test Crier" && paper.text === "A barn burned at the crossroads.",
    "9a. sheet gives a ready broadsheet paper of the test news", sh);
  const paperText = shl.slice(open9 + 1, close9).join("\n");   // the paper itself, not the op's own instruction line
  check(!sh.includes(RUN) && !/GM truth|Made-up test/.test(paperText), "9b. the sheet holds what people say only, never the GM truth", paperText);
  check(/^Then: > Do: DM Helper world \{"op": "heard", "ids": \["e-test-1"\]\}$/.test(shl.at(-1) ?? ""), "9c. it ends with the heard line to send once handed out", shl.at(-1));
  const t3 = await ev(`(async () => { const r = await fetch("worlds/" + game.world.id + "/dm-helper/timeline.json?t=" + Date.now(), { cache: "no-store" });
    const d = await r.json(); return d.events.filter((e) => (e.src ?? []).some((s) => s.tier === 3)).length; })()`);
  check(t3 > 0, `9d. the deployed timeline holds the novels' records (${t3} with a novel as a source)`);

  // ---------- check 6: one real question to the sandbox DM ----------
  if (NO_DM) info("6. skipped (--no-dm)");
  else {
    const { a: A } = cast(table);
    const r = await play("What's the news here? Anything happening around these parts?", { who: A?.pc, user: A?.user, mode: MODE });
    const t = r.text ?? "";
    info(`6. the DM answered (${t.length} characters)`);
    check(r.ok && /bell|barn|crossroads|bridge/i.test(t), "6a. the sandbox DM tells the news it was given", t || r.why);
    check(!/Made-up test|GM truth|e-test-/i.test(t), "6b. it speaks only what people say: no GM truth, no ids", t);
    const yearNow = Number((await call({ action: "world", op: "today" })).match(/(\d{4}) by its calendar/)?.[1] ?? 0);
    const later = [...t.matchAll(/\b(2[5-9]\d\d)\b/g)].map((x) => Number(x[1])).filter((y) => y > yearNow);
    check(!later.length, "6c. it tells nothing dated in the future", later);
  }

  // ---------- check 8 (Build 2): a test pillar gone and restored; a test end record, said once ----------
  // made-up pieces only, so the answers can be printed: the timeline's own pillars and events are never named here
  const tp = await call({ action: "world", op: "test", pillar: `Testo the made-up (${RUN})` });
  const pid = tp.match(/^Added test pillar (p-test-\d+)/)?.[1];
  check(!!pid, "8a. a test pillar", tp);
  const a4 = await call({ action: "world", op: "test", what: `Made-up test (${RUN}): Testo's raid.`, say: "They say Testo raided.", in: 3, needs: [pid] });
  const id4 = a4.match(/^Added test event (e-test-\d+)/)?.[1];
  check(!!id4, "8b. a test event that needs it", a4);
  const g = await call({ action: "world", op: "gone", what: pid, why: `check 8 (${RUN})` });
  check(new RegExp(`^Gone from .*\\(${pid}\\)`).test(g) && new RegExp(`No longer happens \\(1\\): ${id4}\\b`).test(g), "8c. gone: its event leaves the plan, for GM eyes", g);
  const rs = await call({ action: "world", op: "restore", what: pid });
  check(new RegExp(`Happens again \\(1\\): ${id4}\\b`).test(rs), "8d. restore: it comes back", rs);
  // the saved state, not only the reply: gone again works only if restore really left the stored flag (PC step 2026-12-04)
  const g2 = await call({ action: "world", op: "gone", what: pid, why: `check 8d2 (${RUN})` });
  check(new RegExp(`^Gone from .*\\(${pid}\\)`).test(g2), "8d2. restore is saved: the pillar can go again", g2);
  await call({ action: "world", op: "restore", what: pid });
  const a5 = await call({ action: "world", op: "test", what: `Made-up test (${RUN}): the made-up end.`, say: "Nobody is left to say.", in: 1, at: { sky: true }, end: true });
  const id5 = a5.match(/^Added test event (e-test-\d+)/)?.[1];
  check(!!id5, "8e. a test end record, a day ahead", a5);
  const e1 = await call({ action: "pass", days: 1 });
  const ends1 = e1.split("\n").filter((l) => l.startsWith(`World: the world has ended (${id5})`));
  check(ends1.length === 1 && ends1[0].includes(RUN), "8f. the day passes and the end line comes once", e1);
  const e2 = await call({ action: "pass", days: 1 });
  check(!e2.includes("has ended"), "8g. not again", e2);
  const se = (await call({ action: "status" })).split("\n").find((l) => l.startsWith("World:")) ?? "";
  check(/^World: the world ended on /.test(se), "8h. status says the world ended", se);
  info(await call({ action: "world", op: "test", clear: true }));
  const sc = (await call({ action: "status" })).split("\n").find((l) => l.startsWith("World:")) ?? "";
  check(!!sc && !/world ended/.test(sc), "8i. clearing the test events takes the test end away again", sc);
} catch (e) { failedEarly = true; fail("the run stopped part-way", e.message); }
finally {
  // ---------- put things back ----------
  info(await call({ action: "world", op: "test", clear: true }));
  info(`the sandbox's date moved on ${Math.round(((await ev("game.time.worldTime")) - t0) / 86400)} days (a sandbox reset puts it back)`);
  if (!was?.sandbox && was?.id) { await activate(f, was.id); await sleep(8000); info(`the active scene back to "${was.name}"`); }
}

// ---------- check 7: the campaign's helper journal is as it was ----------
const after = await campFlags();
check(after === before, "7. the campaign's helper journal flags are the same before and after", failedEarly ? "(after a stop)" : undefined);
done();
