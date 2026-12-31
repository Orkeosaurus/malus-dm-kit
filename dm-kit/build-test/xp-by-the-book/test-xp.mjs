// XP by the book (issue #97, brief project-files/briefs/xp-by-the-book.md, "How to check it worked", the PC step's
// checks 1 to 8): the real test in Foundry and the bridge, in the sandbox only.
// Run from the clone's top folder with no player in the game, after the push is in and the windows reloaded:
//   node dm-kit/build-test/xp-by-the-book/test-xp.mjs            checks 1 to 6 and 8, no DM turn
//   node dm-kit/build-test/xp-by-the-book/test-xp.mjs --dm       check 7 too: three real sandbox DM turns
//   node dm-kit/build-test/xp-by-the-book/test-xp.mjs --keep     no clean-up at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (tools/claude-login.mjs), the DM
// bridge. Dustin's Gamemaster window, when it is open, is looked into over the module's socket (awards.js's probe,
// read-only); without it the card's own checks say INFO and wait for his look at the first real session.
// The sandbox's gate is set to "ask" by the test's own switch (POST /do {set: {sandbox_awards: "ask"}}), never written
// to do-config.json, and lifted at the end. The copy's XP and Fate are put back by Sandbox setup's reset of that copy
// (it restores, never deletes), and the test's proposal file is moved aside (POST /awards {op: "aside"}).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { get, post, play, sleep, pass, fail, info, check, done, PANEL } from "../fresh-conversation/lib.mjs";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const DM = process.argv.includes("--dm");
const KEEP = process.argv.includes("--keep");
const MODE = "tutorial";
const FILE = path.join(PANEL, "state-awards-tutorial.json");
const TAG = "PC test";

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const ev = (expr, ms = 60000) => evaluate(found.page, expr, ms);
const inPage = (fn, arg = null, ms = 90000) => ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const gate = (v, seconds = 1800) => post("/do", { mode: MODE, set: { sandbox_awards: v }, seconds });

// ---------- 0. the table ----------
const table = await inPage(() => ({ world: game.world?.id, self: game.user?.name,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  gm: game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? null,
  gmId: game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.id ?? null,
  gmName: game.users.find((u) => u.isGM && u.name !== "Claude")?.name ?? "Gamemaster",
  ownerId: game.users.find((u) => u.isGM && u.name !== "Claude")?.id ?? null,       // the bridge asks by id (#168)
  claudeId: game.user.id,
  copy: (() => { const a = game.actors.find((x) => x.type === "character" && x.getFlag("world", "tutorialCopy"));
    return a ? { id: a.id, name: a.name } : null; })() }));
if (table.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (table.players.length) { console.log(`FAIL players are in the game (${table.players.join(", ")})`); process.exit(1); }
if (!table.copy) { console.log("FAIL no sandbox copy of a PC (Sandbox setup build makes them)"); process.exit(1); }
const C = table.copy, first = C.name.replace(/\s*\(tutorial\)\s*$/i, "").split(/\s+/)[0];
info(`the copy: ${C.name} (lines name "${first}"); Dustin's Gamemaster window: ${table.gm ?? "not open"}`);
try { await post("/awards", { mode: MODE, op: "aside" }); } catch {}     // a left-over proposal from an earlier run

const sheet = () => inPage(({ id }) => { const a = game.actors.get(id), e = a.system.details.experience;
  return { total: Number(e.total), spent: Number(e.spent), log: (e.log ?? []).length,
    reasons: (e.log ?? []).slice(-3).map((l) => l.reason), fate: a.system.status.fate.value }; }, C);
const probe = async () => {
  if (!table.gmId) return null;
  return inPage(async ({ to }) => {
    const id = foundry.utils.randomID();
    return await new Promise((res) => {
      const t = setTimeout(() => res({ timeout: true }), 8000);
      const fn = (m) => { const r = m?.malusAwardsProbeReply; if (r?.id === id) { clearTimeout(t); game.socket.off?.("module.malus-narrator", fn); res(r); } };
      game.socket.on("module.malus-narrator", fn);
      game.socket.emit("module.malus-narrator", { malusAwardsProbe: { id, to, from: game.user.id } });
    });
  }, { to: table.gmId }, 20000);
};

const before = await sheet();
info(`${C.name} now: XP ${before.total} (${before.spent} spent), Fate ${before.fate}`);

// ---------- 1. held, not run ----------
await gate("ask");
const r1 = await post("/do", { mode: MODE, lines: [
  `> Do: xp ${first}, +100, the session, good: ${TAG}`, `> Do: xp ${first}, +50, roleplaying: ${TAG}`,
  `> Do: xp ${first}, +25, teamwork: ${TAG}`, `> Do: sheet ${first}, fate +1, the adventure's end: ${TAG}`] });
check(r1.results?.length === 4 && r1.results.every((x) => /^held/.test(x.result)), "1. three xp lines and a fate +1 answer held", r1.results);
await sleep(1500);
const s1 = await sheet();
check(s1.total === before.total && s1.fate === before.fate && s1.log === before.log, "1. the sheet is unchanged", s1);
let disk = {};
try { disk = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { disk = { error: e.message }; }
check(disk.rows?.length === 4, "1. the proposal file holds four rows", disk);
const v1 = await get(`/awards?mode=${MODE}`);
check(v1.open && v1.rows.length === 4 && v1.gate === "ask", "1. GET /awards: four rows, the gate ask", v1);
const st = JSON.stringify(await get(`/state?since=0&mode=${MODE}`));
check(!st.includes(TAG), "1. /state (what the players' relay carries) holds nothing of the proposal");
const claudeCard = await ev(`typeof globalThis.MalusAwards`);
check(claudeCard === "undefined", "1. the hidden Claude login has no card", claudeCard);
if (table.gmId) {
  await sleep(7000);                                   // the window looks every 5 s
  const p = await probe();
  check(p && !p.timeout && /for your OK/.test(p.card?.text ?? "") && p.marked, `1. ${table.gm}'s window shows the card and "XP waiting"`, p);
} else info("1. no Gamemaster window open: the card on the owner's seat is dm-kit/build-test/owners-seat/test-owners-seat.mjs");

// ---------- 2. a bridge restart keeps it ----------
const rs = spawnSync(process.execPath, ["dm-kit/build-test/resume-rule/restart-bridge.mjs"], { encoding: "utf8", timeout: 120000 });
info(`restart-bridge: ${(rs.stdout || rs.stderr || "").trim().split("\n").slice(-1)[0]}`);
let v2 = null;
for (let i = 0; i < 30 && !v2; i++) { await sleep(2000); try { v2 = await get(`/awards?mode=${MODE}`); } catch {} }
check(v2?.rows?.length === 4 && v2.id === v1.id, "2. after the bridge restart the proposal is still there", v2);
await gate("ask");                                     // the test's switch lives in memory: set it again
// a restarted bridge has not heard from the table window yet (hand.js reports its map every few seconds): until it
// has, every Do line is "unreachable". Wait for this space's report before the approval runs them.
let heard = null;
for (let i = 0; i < 45; i++) {
  try { const h = await get("/hand"); heard = h?.table?.[MODE]?.seen_ago; if (h?.running === false || (heard != null && heard < 30)) break; } catch {}
  heard = null; await sleep(2000);
}
info(heard != null ? `2. the table window reported the sandbox's map to the new bridge ${heard} s ago` : "2. the table window has not reported to the new bridge in 90 s");

// ---------- 3. approve: Claude and the relay refused, then the human GM ----------
const rows = [{ id: v2.rows[1].id, amount: 35 }, { id: v2.rows[2].id, struck: true }];
const noC = await post("/awards", { mode: MODE, op: "approve", rev: v2.rev, rows, user: "Claude", user_id: table.claudeId, gm: true, test: true });
check(noC.ok === false && /Claude/.test(noC.error), "3. a press from the Claude login is refused", noC);
const noR = await post("/awards", { mode: MODE, op: "approve", rev: v2.rev, rows, user: table.gmName, user_id: table.ownerId, gm: true, via: "relay", test: true });
check(noR.ok === false, "3. a press over the players' relay is refused", noR);
const ok = await post("/awards", { mode: MODE, op: "approve", rev: v2.rev, rows, user: table.gmName, user_id: table.ownerId, gm: true, test: true });
check(ok.ok && !ok.open && !ok.failed?.length, `3. approved as ${table.gmName}: every kept row on the sheet`, ok);
await sleep(2000);
const s3 = await sheet();
check(s3.total === before.total + 135, `3. XP ${before.total} -> ${s3.total} (+100 and +35)`, s3);
check(s3.log === before.log + 2 && s3.reasons.slice(-2).join("|") === `the session, good: ${TAG}|roleplaying: ${TAG}`,
  "3. two log entries with their reasons", s3.reasons);
check(s3.fate === before.fate + 1, "3. Fate one higher", s3.fate);
check(!s3.reasons.some((r) => r.includes("teamwork")), "3. the struck row is nowhere");
if (table.gmId) {
  const p = await probe();
  const boxes = (p?.windows ?? []).filter((t) => /reason|experience/i.test(t));
  check(p && !p.timeout && !boxes.length, "3. no reason box hangs in the Gamemaster window", p);
}
const hang = await inPage(() => Object.values(ui.windows).map((w) => w.title).concat([...(foundry.applications?.instances?.values?.() ?? [])].map((a) => a.title)));
check(!hang.some((t) => /reason|experience/i.test(String(t))), "3. no reason box hangs in the Claude login's window", hang);

// ---------- 4. the DM's line ----------
check(/^\[XP: Dustin approved\./.test(ok.line ?? "") && ok.line.includes(`Given: ${first} +100 (the session, good: ${TAG})`)
  && ok.line.includes(`Changed by him: ${first} +35 (roleplaying: ${TAG}), was +50`) && ok.line.includes(`Struck by him: ${first} +25 (teamwork: ${TAG})`)
  && ok.line.includes("fate +1"), "4. the DM's line names what was given, changed and struck", ok.line);

// ---------- 5. the tripwire ----------
if (table.gmId) {
  const n0 = (await probe())?.notices?.length ?? 0;
  await inPage(async ({ id }) => { const a = game.actors.get(id); await a.update({ "system.details.experience.total": a.system.details.experience.total + 5 }); return true; }, C);
  await sleep(2000);
  const p1 = await probe();
  check((p1?.notices?.length ?? 0) === n0 + 1 && /rose by 5 outside an approved award/.test(p1.notices.at(-1)?.text ?? ""), "5. a direct rise of the XP total shows the notice", p1?.notices);
  await inPage(async ({ id }) => { const a = game.actors.get(id); await a.update({ "system.details.experience.spent": a.system.details.experience.spent + 5 }); return true; }, C);
  await sleep(2000);
  const p2 = await probe();
  check((p2?.notices?.length ?? 0) === n0 + 1, "5. spending XP on the sheet shows none", p2?.notices);
} else info("5. no Gamemaster window open: the tripwire lives there, checked at Dustin's look");

// ---------- 6. ambitions ----------
const amb = await inPage(async () => String(await game.macros.getName("DM Helper").execute({ args: { action: "ambitions", space: "sandbox" } })));
check(/^Ambitions and Grudges \(read off the sheets/.test(amb) && amb.includes(C.name) && /Short-term Ambition: /.test(amb), "6. ambitions lists each sandbox copy's Ambitions", amb);
const dwarfLine = amb.split("\n").find((l) => /Grudges/.test(l) && /^\s+/.test(l));
info(`6. ${dwarfLine ? `a Dwarf copy: ${dwarfLine.trim()}` : "no Dwarf copy's Grudges line (no Dwarf among the copies)"}`);
console.log(amb.split("\n").map((l) => `     ${l}`).join("\n"));

// ---------- 7. real DM turns (--dm) ----------
if (DM) {
  await post("/new", { mode: MODE });                  // a fresh sandbox conversation: no earlier run's close in it
  await gate("ask");
  const before7 = await sheet();
  const t1 = await play(`[As ${first}] We stop here for the night. [Build test: the session closes now, in full as at a campaign night: the closing questions, then the XP proposal (guide/session/xp.md). SANDBOX.md holds that routine until asked: this asks for it.]`);
  const held1 = (await get(`/awards?mode=${MODE}`)).rows?.length ?? 0;
  check(t1.ok && held1 === 0, "7. \"we stop here for the night\" brings the closing questions and no XP line", { text: t1.text, held1 });
  const t2 = await play(`[As ${first}] It showed a bit. My Ambition is not done yet. Star: the cellar fight. Wish: more talk. Next time we go to the docks. [Build test: the other two players left before answering; propose the XP now from what you have.]`);
  const v7 = await get(`/awards?mode=${MODE}`);
  const by = /^(the session|an adventure's end|a campaign's end|roleplaying|teamwork|short-term Ambition|long-term Ambition|party Ambition|a Grudge|a Blood Grudge|a Party Grudge|away)/i;
  check(t2.ok && v7.rows?.length > 0 && v7.rows.every((r) => r.kind !== "xp" || by.test(r.reason) || /adventure/i.test(r.reason)),
    "7. an answer brings a proposal whose rows are from the book's table, each with a reason", v7.rows);
  check(!/\+\s?\d+\s*XP|\b\d{2,3} XP\b/i.test(t2.text), "7. the public line names no amount", t2.text);
  const s7 = await sheet();
  check(s7.total === before7.total, "7. nothing on the sheet before the OK", s7);
  if (v7.rows?.length) {
    const a7 = await post("/awards", { mode: MODE, op: "approve", rev: v7.rev, rows: [], user: table.gmName, user_id: table.ownerId, gm: true });
    check(a7.ok, "7. approved (the DM is told)", a7);
    await sleep(3000);
    let t3 = null;
    for (let i = 0; i < 60 && !t3; i++) {
      await sleep(5000);
      const s = await get(`/state?since=0&mode=${MODE}`);
      const last = s.history.filter((e) => e.role === "dm").at(-1);
      if (!s.busy && last && last.text && !t2.text.includes(last.text)) t3 = last.text;
    }
    check(!!t3, "7. a third turn: the DM tells the table each award", t3);
    console.log(`     ${String(t3 ?? "").replace(/\n/g, "\n     ")}`);
  }
  console.log(`     the closing reply:\n     ${t1.text.replace(/\n/g, "\n     ")}\n     the proposal reply:\n     ${t2.text.replace(/\n/g, "\n     ")}`);
}

// ---------- 8. clean-up ----------
await gate("now", 0);
if (!KEEP) {
  // check 7's approval reaches every copy the DM proposed for, so every copy is put back, and each is compared to
  // its real sheet (a run left dirty by an earlier one starts above it)
  const copies = await inPage(() => game.actors.filter((x) => x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf")
    && x.getFlag("world", "tutorialOf") !== x.id).map((x) => x.name.replace(/\s*\(tutorial\)\s*$/i, "")));
  for (const pcName of copies) {
    const out = await inPage(async (only) => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset", only } })), pcName, 180000);
    info(`Sandbox setup reset of ${pcName}: ${out.split("\n").slice(0, 2).join(" | ")}`);
  }
  const off = await inPage(() => game.actors.filter((x) => x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf")
    && x.getFlag("world", "tutorialOf") !== x.id).map((c) => { const r = game.actors.get(c.getFlag("world", "tutorialOf"));
    const xp = (a) => Number(a?.system.details.experience.total), fate = (a) => a?.system.status.fate.value;
    return { name: c.name, copy: [xp(c), fate(c)], real: [xp(r), fate(r)] }; }).filter((d) => d.copy.join() !== d.real.join()));
  check(!off.length, "8. every copy's XP and Fate put back to its real sheet", off);
  const aside = await post("/awards", { mode: MODE, op: "aside" });
  check(aside.ok, `8. the test's proposal file moved aside (${aside.moved_to ?? "none was left"})`, aside);
}
done();
