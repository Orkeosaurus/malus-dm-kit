// Slow mail (issue #183, brief project-files/briefs/slow-mail.md, "How to check it worked", PC step): the real test in Foundry.
// Run from the clone's top folder with no player in the game and nobody logged in but the hidden Claude login (Foundry open
// at its login page), after the push is in and the bridge restarted (resume-rule/restart-bridge.mjs: new routes and a new Do
// line), the places' and the fights' sounds switched off first:
//   node dm-kit/build-test/slow-mail/test-mail.mjs            every step, after a backup of the world
//   node dm-kit/build-test/slow-mail/test-mail.mjs --keep     the sandbox left as the test left it
//   node dm-kit/build-test/slow-mail/test-mail.mjs --cleanup  only the clean-up: the sandbox's reset
// Needs: the Malus world and the test sandbox, the DM bridge, the travel maps, and two sandbox copies whose players log in
// without a password, each from a headless Edge of its own (../player-window.mjs). In the sandbox only, with no DM turn: the
// DM's lines go to the bridge as a reply's would. The sandbox clock moves about two weeks; its reset puts all of it back.
//   1. a player writes a letter in the form: a paper in their hands, open on their screen and nobody else's
//   2. Send tells the DM once, and the button goes
//   3. the DM's line sends it: the days from the maps; the paper leaves their hands and says where to
//   4. late, and a road through nobody's screen: no chat line, no change to what the players hold
//   5. `pass` to the day: the DM gets the player's own words
//   6. the answer goes back, is opened on the way, and comes days later; the DM's line hands it over with a broken seal
//   7. the party has moved on: a letter waits, and the DM hears when they are there again
//   8. the campaign's own mail is untouched
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. The pictures it takes are named in the output: look at them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";
import { cdp } from "../effects/fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const buildOf = (f) => /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, f), "utf8"))[1];
const MAIL = buildOf("mail.js"), LETTERS = buildOf("letters.js");
const SAND = path.resolve("dm-kit/sandbox/handouts");
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial", SETTLE = 9000;      // the table's window reads the papers every 4 s
const HOME = "Weissbruck", FAR = "Altdorf", AWAY = "Bogenhafen", NPC = "Otto Testmann";
const KEEP = process.argv.includes("--keep"), CLEANUP = process.argv.includes("--cleanup");
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const RUN = Date.now().toString(36);
const WORDS = `Come at once, the ${RUN} barge is here.\n\nTell nobody.`;

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 15000, step = 500) {
  let v;
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) { try { if ((v = await fn())) return v; } catch {} }
  return v;
}
const mailLine = async (o) => String((await bridge("/do", { mode: MODE, lines: [`> Do: DM Helper mail ${JSON.stringify(o)}`] }))?.results?.[0]?.result);
const helper = (args) => inPage(async (a) => String(await game.macros.getName("DM Helper").execute({ args: a })), { space: "sandbox", ...args });
const pass = (args) => helper({ action: "pass", rest: "rough", ...args });
const served = async (id) => ((await bridge(`/handouts?mode=${MODE}`)).handouts ?? []).find((h) => h.id === `sandbox-${id}`);
const place = (who, at) => inPage(({ who, at }) => MalusTravel.set("sandbox", { who, at, why: "the slow mail test" }), { who, at });
// what a window has of a paper: the journal it may open, and the open sheet; laid: where our lines and the page stand in it
const paperIn = (W, id) => W.run((id) => {
  const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === `sandbox-${id}` && x.testUserPermission(game.user, "OBSERVER"));
  const el = j?.sheet?.rendered ? (j.sheet.element instanceof HTMLElement ? j.sheet.element : j.sheet.element?.[0]) : null;
  const at = (q) => { const b = el?.querySelector(q)?.getBoundingClientRect(); return b ? { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom), width: Math.round(b.width) } : null; };
  return j ? { title: j.name, open: !!el, laid: { lines: at(".mdm-paper-bars"), content: at(".window-content"), page: at(".malus-handout") }, where: el?.querySelector(".mdm-paper-where > span")?.textContent?.trim() ?? null, send: !!el?.querySelector('[data-op="send"]'),
    broken: el?.querySelectorAll(".mh-seal-broken .mh-seal").length ?? 0, seen: el?.querySelector(".mh-seen")?.textContent?.trim() ?? null, text: j.pages.contents[0]?.text?.content?.replace(/<[^>]+>/g, " ") ?? "" } : null;
}, id);
// readable: our lines above the paper, not beside it, and the page wide enough to read and not cut off (seen squeezed 2027-01-01)
const readable = (x) => { const { lines, content, page } = x?.laid ?? {}; return !!lines && !!content && !!page && lines.bottom <= content.top + 1 && page.width >= 320 && page.right <= content.right + 1; };
// (the calendar posts a public weather card as the clock moves: not ours)
const feed = (W) => W.run(() => ({ chat: game.messages.filter((m) => m.visible && !/weather/i.test(`${m.speaker?.alias ?? ""} ${m.content}`)).length, papers: game.journal.filter((j) => j.getFlag("world", "handout") && j.testUserPermission(game.user, "OBSERVER")).map((j) => [j.name, j.getFlag("world", "handout").gone ?? null]).sort() }));
async function picture(W, what) {
  try {
    const got = await cdp(W.page(), "Page.captureScreenshot", { format: "png" }), file = path.join(os.tmpdir(), `malus-mail-${what}.png`);
    fs.writeFileSync(file, Buffer.from(got.data, "base64"));
    info(`a picture to look at: ${file}`);
  } catch (e) { info(`no picture of ${what} (${e.message})`); }
}

const { prevScene } = await ready();
const builds = () => ev("({ mail: globalThis.MalusMail?.build ?? null, letters: globalThis.MalusLetters?.build ?? null })");
let b = await builds();
if (b.mail !== MAIL || b.letters !== LETTERS) {
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);                                   // the reload took fight-lib's helpers with it
}
b = await builds();
check(b.mail === MAIL && b.letters === LETTERS, `0. this login runs ${MAIL} and ${LETTERS}`, b);
if (CLEANUP) { await backToStart(prevScene, { keep: false }); finish(); }
const tableHere = await inPage(async () => (await import("/modules/malus-narrator/table.js")).tableGM());
check(tableHere, "0. the hidden login is the table (nobody is logged in as Gamemaster)", await ev("game.users.filter((u) => u.active).map((u) => u.name)"));
if (!tableHere) finish();

const backup = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
info(`the world is backed up first: ${J(backup).slice(0, 200)}`);
const own = () => inPage(() => game.journal.getName("DM Helper")?.getFlag("world", "dmHelperMail") ?? null);
const before = await campaign(), ownBefore = await own();
const dm0 = (await bridge(`/state?mode=${MODE}&since=999999`)).count;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const A = setup.pc, B = await inPage(({ id }) => { const c = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.id !== id && game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER")));
  return c ? { id: c.id, name: c.name, player: game.users.find((u) => !u.isGM && c.testUserPermission(u, "OWNER")).name } : null; }, A);
const AN = String(A.name).split(" ")[0];
const P = playerWindow({ port: 9381, ready: "!!globalThis.MalusLetters && !!globalThis.MalusPapers" }), Q = playerWindow({ port: 9382, ready: "!!globalThis.MalusPapers" });
const answerId = `test-mail-${RUN}-answer`, waitId = `test-mail-${RUN}-waits`, earlyId = `test-mail-${RUN}-early`, files = [answerId, waitId, earlyId].map((id) => path.join(SAND, `${id}.json`));

try {
  if (!B) throw new Error("only one sandbox copy has a player login: this test needs two");
  info(`${await place("party", HOME)}`);
  await P.open(A.player); await Q.open(B.player);

  // ---------- 1. writing ----------
  const wrote = await P.run(async ({ npc, far, words }) => {
    await MalusLetters.open();
    const el = [...document.querySelectorAll(".mdm-letter")].at(-1);
    if (!el) return { error: "the form did not open" };
    const set = (k, v) => { const f = el.querySelector(`[name="${k}"]`); if (f) { f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); } return !!f; };
    set("to", npc); set("at", far); set("text", words);
    return { penned: set("penned", "the innkeeper"), language: !!el.querySelector('[name="language"]') };
  }, { npc: NPC, far: FAR, words: WORDS });
  check(!wrote.error, `1. the form opens in ${A.player}'s window`, wrote);
  await picture(P, "form");
  await P.run(() => { [...document.querySelectorAll(".mdm-letter")].at(-1).closest(".application, dialog").querySelector('button[data-action="write"]').click(); return true; });
  const id = await waitFor(() => P.run((t) => game.journal.find((j) => j.name === t && j.getFlag("world", "handout")?.letter && !j.getFlag("world", "handout").letter.asked && j.getFlag("world", "handout").holder)?.getFlag("world", "handout").id.replace(/^sandbox-/, "") ?? null, `Letter to ${NPC}`), 20000);
  check(!!id, "1. it comes back as a paper", id);
  if (!id) throw new Error("no letter to go on with");
  const file = JSON.parse(fs.readFileSync(path.join(SAND, `${id}.json`), "utf8"));
  check(file.text === WORDS && file.letter.by === AN && file.letter.to === NPC && file.letter.at === FAR, "1. in the player's own words, to whom and where", file);
  const mine = await waitFor(async () => { const x = await paperIn(P, id); return x?.open && x.send ? x : null; }) ?? await paperIn(P, id);
  check(mine?.open && mine.where === "In your hands" && mine.send, "1. it opened there, in their hands, with Send on it", mine);
  check((await paperIn(Q, id)) === null, `1. and ${B.player} has nothing of it`);
  check(readable(mine), "1. and the page can be read: our lines above it, not beside it", mine?.laid);
  await sleep(6000);                                       // the notice at the top of the window has gone
  await picture(P, "letter");

  // ---------- 2. Send ----------
  await P.run(async (id) => {
    const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === `sandbox-${id}`), el = j.sheet.element instanceof HTMLElement ? j.sheet.element : j.sheet.element[0];
    el.querySelector('[data-op="send"]').click();
    for (let i = 0; i < 20; i++) { const y = [...document.querySelectorAll('dialog button[data-action="yes"], .application.dialog button[data-action="yes"]')].at(-1); if (y) { y.click(); return true; } await new Promise((r) => setTimeout(r, 250)); }
    return false;
  }, id);
  const told = await waitFor(async () => (await served(id))?.asked);
  check(told === true, "2. Send reached the DM's records");
  const twice = await bridge("/handout-letter", { op: "send", id: `sandbox-${id}`, pc: AN, player: A.player });
  check(twice.ok === false && /told already/.test(twice.why), "2. and the DM is told once", twice);
  check((await served(id)).holder === AN, "2. the letter is still in their hands");
  check(!!(await waitFor(async () => { const x = await paperIn(P, id); return x && !x.send; })), "2. and the button is gone", await paperIn(P, id));

  // ---------- 3. the DM sends it ----------
  const sent = await mailLine({ op: "send", paper: id, to: NPC, at: FAR, by: "post" });
  const days = Number(/: (\d+) days? \(/.exec(sent)?.[1]);
  check(/^ok: Sent: m\d+ /.test(sent) && days >= 1, `3. the DM's line sends it: ${days} days by the post`, sent);
  const m1 = /Sent: (m\d+)/.exec(sent)?.[1];
  const gone = await waitFor(async () => { const x = await paperIn(P, id); return /sent to/.test(x?.where ?? "") ? x : null; }) ?? await paperIn(P, id);
  check(gone?.where === `No longer in the party's hands: sent to ${NPC} in ${FAR}`, "3. the paper says where it went", gone);
  const list = await helper({ action: "mail", op: "list" });
  check(list.includes(`${m1} "Letter to ${NPC}"`) && /on the way, due /.test(list), "3. the DM's list has it on the way", list);
  check(/Mail \(the DM's alone\): on the way m\d+/.test(await helper({ action: "status" })), "3. and the DM Helper's status names it");

  // ---------- 4. late, seen by nobody ----------
  const feeds = [await feed(P), await feed(Q)];
  const late = await mailLine({ op: "late", id: m1, days: 2, why: "a broken axle" });
  check(/^ok: .*2 days late \(a broken axle\)/.test(late), "4. two days late", late);
  const early = await pass({ days });
  check(!early.includes(NPC), "4. on the first day named it has not come", early);
  await sleep(SETTLE);
  check(J([await feed(P), await feed(Q)]) === J(feeds), "4. no player's chat or papers say a word of it", [feeds, [await feed(P), await feed(Q)]]);

  // ---------- 5. it comes ----------
  const came = await pass({ days: 2 });
  check(came.includes(`from ${AN} reaches ${NPC} in ${FAR}`) && came.includes(`the ${RUN} barge is here. / Tell nobody.`), "5. two days later the DM has the player's own words", came);
  check(!(await pass({ hours: 20 })).includes(NPC), "5. once");

  // ---------- 6. the answer ----------
  fs.writeFileSync(files[0], JSON.stringify({ title: `An answer (${RUN})`, style: "letter", seal: "green", text: "I cannot come. Burn this." }, null, 1));
  const back = await mailLine({ op: "answer", id: m1, paper: answerId });
  const m2 = /Sent: (m\d+)/.exec(back)?.[1], backDays = Number(/: (\d+) days? \(/.exec(back)?.[1]);
  check(/^ok: Sent: /.test(back) && back.includes(`${NPC} to ${AN} in ${HOME}`) && backDays === days, `6. the answer goes the same way back, ${backDays} days`, back);
  const open = await mailLine({ op: "opened", id: m2, by: "a toll keeper", why: "paid to look" });
  check(/broken seal/.test(open) || open === "ok", "6. someone opens it on the way", open);
  await sleep(SETTLE);
  check((await paperIn(P, answerId)) === null && (await ev(`!game.journal.find((j) => j.getFlag("world", "handout")?.id === "sandbox-${answerId}")`)), "6. and nothing of it is in Foundry while it travels");
  const home = await pass({ days: backDays });
  check(home.includes(`> Handout for ${AN}: ${answerId}`) && /its seal is broken/.test(home), "6. it comes days later, and the DM has the line that hands it over", home);
  const handed = await bridge("/handout-line", { mode: MODE, text: `> Handout for ${AN}: ${answerId}` });
  info(`the DM's line: ${J(handed.facts)}`);
  const got = await waitFor(async () => { const x = await paperIn(P, answerId); return x?.open && x.broken ? x : null; }, 20000) ?? await paperIn(P, answerId);
  check(got?.broken === 2 && got.seen === "The seal is broken." && got.where === "In your hands", "6. it opens on their screen with its seal broken", got);
  check(readable(got), "6. and its page can be read", got?.laid);
  await sleep(6000);
  await picture(P, "broken-seal");
  check((await paperIn(Q, answerId)) === null, `6. and not on ${B.player}'s`);

  // ---------- 7. the party has moved on ----------
  fs.writeFileSync(files[1], JSON.stringify({ title: `A second letter (${RUN})`, text: "Are you still there?" }, null, 1));
  const second = await mailLine({ op: "send", paper: waitId, to: AN, at: HOME, by: "messenger", from: FAR, sender: NPC });
  check(/^ok: Sent: /.test(second), "7. an NPC writes to a PC unasked", second);
  await place("party", AWAY);
  const waits = await pass({ days: Number(/: (\d+) days? \(/.exec(second)?.[1] ?? 1) });
  check(new RegExp(`they are not there: it waits for them in ${HOME}`).test(waits), "7. they have moved on: it waits where it was sent", waits);
  await place("party", HOME);
  const there = await pass({ hours: 2 });
  check(there.includes(`has waited in ${HOME} for ${AN}`) && there.includes(`> Handout for ${AN}: ${waitId}`), "7. and the DM hears of it when they are there again", there);

  // one the DM hands over by themselves, before its day: code says nothing more of it
  fs.writeFileSync(files[2], JSON.stringify({ title: `A third letter (${RUN})`, text: "This one came early." }, null, 1));
  const third = await mailLine({ op: "send", paper: earlyId, to: AN, at: HOME, by: "messenger", from: FAR, sender: NPC });
  check(/^ok: Sent: /.test(third), "7. a third letter is on its way", third);
  await bridge("/handout-line", { mode: MODE, text: `> Handout for ${AN}: ${earlyId}` });
  await waitFor(() => paperIn(P, earlyId), 20000);
  const after = await pass({ days: Number(/: (\d+) days? \(/.exec(third)?.[1] ?? 1) + 1 });
  check(!after.includes("A third letter"), "7. handed over before its day, it is not told of again", after);

  // ---------- 8. the campaign's ----------
  check(J(await own()) === J(ownBefore), "8. the campaign's own mail is untouched", await own());
  const dm1 = (await bridge(`/state?mode=${MODE}&since=999999`)).count;
  check(dm1 === dm0, "the DM had no turn from any of it", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e));
} finally {
  await P.close(); await Q.close();
  for (const f of files) try { fs.rmSync(f, { force: true }); } catch {}
  await backToStart(prevScene, { keep: KEEP });
  if (!KEEP) check(!(await inPage(() => game.journal.getName("DM Helper (Sandbox)")?.getFlag("world", "dmHelperMail") ?? null)), "the sandbox's reset cleared its mail");
  check(J(await campaign()) === J(before), "the campaign's characters are untouched");
}
finish();
