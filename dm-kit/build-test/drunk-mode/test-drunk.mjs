// Drunk mode (issue #182, brief project-files/briefs/drunk-mode.md, "How to check it worked", PC step): the real test in
// Foundry. Run from the clone's top folder with no player in the game and nobody logged in but the hidden Claude login
// (Foundry open at its login page), after the push is in and the bridge restarted (resume-rule/restart-bridge.mjs: a new
// Do line), the places' and the fights' sounds switched off first:
//   node dm-kit/build-test/drunk-mode/test-drunk.mjs            every step, after a backup of the world
//   node dm-kit/build-test/drunk-mode/test-drunk.mjs --keep     the sandbox left as the test left it
//   node dm-kit/build-test/drunk-mode/test-drunk.mjs --cleanup  only the clean-up: everyone in the sandbox sober, its reset
// Needs: the Malus world and the test sandbox, the DM bridge, and two sandbox copies whose players log in without a
// password, each from a headless Edge of its own (../player-window.mjs). In the sandbox only, with no DM turn (the lines
// for the DM stay in the table's window, a player's typed line is a dry run). The sandbox clock moves about a day.
//   1. a PC drinks until Stinking Drunk, its dice set; the system's own effect, one at a time, -30 at most
//   2. the 1d10 by the button on the player's note; a Move or an Action in the turn sheet
//   3. that player's map sways, the other one's stands still; tokens and clicks are where they look; it rests in the hand
//   4. a spoken line is slurred on the screen, in the chat and over the token; what is stored and what the DM gets are the typed words
//   5. the switch stops both at once
//   6. the hours by `pass`: sober, a hangover nobody can take off, and a clean sheet
//   7. an NPC's drink, rolled in the open; "sober" takes all of it off
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. The pictures it takes are named in the output: look at
// them, a script cannot tell whether a slow sway looks right.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";
import { cdp } from "../effects/fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(MODULE, "drunk-engine.js")).href);
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "drunk.js"), "utf8"))[1];
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial";
const KEEP = process.argv.includes("--keep"), CLEANUP = process.argv.includes("--cleanup");
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const FAILS = 94, PASSES = 11;               // the d100s: over any skill here, and under any

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 15000, step = 400) {
  let v;
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) { try { if ((v = await fn())) return v; } catch {} }
  return v;
}
const doLine = async (line) => String((await bridge("/do", { mode: MODE, lines: [line] }))?.results?.[0]?.result);
const helper = (args) => inPage(async (a) => String(await game.macros.getName("DM Helper").execute({ args: a })), { space: "sandbox", ...args });
const pass = (args) => helper({ action: "pass", rest: "rough", ...args });

// everyone of the sandbox sober by the DM's own line, and what they owe for it dropped
const allSober = () => inPage(async () => {
  const said = [];
  const sand = (a) => a && (a.getFlag("world", "sandbox") || a.getFlag("world", "tutorialCopy") || a.token?.parent?.getFlag?.("world", "tutorial"));
  const list = [...game.actors, ...game.scenes.contents.flatMap((s) => s.tokens.filter((t) => !t.actorLink && t.delta?.flags?.world?.malusDrunk).map((t) => t.actor))];
  for (const a of list) if (sand(a) && MalusDrunk.state(a)) said.push(await MalusDrunk.line({ op: "sober" }, { actors: [a] }));
  return said;
});

const { prevScene } = await ready();
if ((await ev("globalThis.MalusDrunk?.build ?? null")) !== BUILD && !(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
await inPage(install);                       // (a reload wipes the helpers ready() put in the page)
check((await ev("globalThis.MalusDrunk?.build ?? null")) === BUILD, `0. this login runs ${BUILD}`, await ev("globalThis.MalusDrunk?.build ?? null"));
if (CLEANUP) {
  info(`clean-up: ${J(await allSober())}`);
  await ev("(MalusDrunk.quiet(false), MalusDrunk.view.dice = [], true)");
  await ev(`MalusTests.ask("quiet", false)`, 30000);
  await backToStart(prevScene, { keep: false });
  finish();
}
// the table is this login: with a Gamemaster window in, the Tests and the sheets would be worked out there
const tableHere = await inPage(async () => (await import("/modules/malus-narrator/table.js")).tableGM());
check(tableHere, "0. the hidden login is the table (nobody is logged in as Gamemaster)", await ev("game.users.filter((u) => u.active).map((u) => u.name)"));
if (!tableHere) finish();

const backup = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
info(`the world is backed up first: ${J(backup).slice(0, 200)}`);
const before = await campaign();
const states = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy")).map((a) => [a.name, a.getFlag("world", "malusDrunk") ?? null, a.effects.size]));
const statesBefore = await states();
const dm0 = (await bridge(`/state?mode=${MODE}&since=999999`)).count;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const A = setup.pc, B = await inPage(({ id }) => { const b = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.id !== id && game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER")));
  return b ? { id: b.id, name: b.name, player: game.users.find((u) => !u.isGM && b.testUserPermission(u, "OWNER")).name } : null; }, A);
const AN = E.first(A.name);
await allSober();
const sheet = () => inPage((id) => { const a = game.actors.get(id), c = a.system.characteristics;
  return { tb: c.t.bonus, ws: c.ws.value, cool: c.wp.value, keys: [...a.effects].flatMap((e) => [...e.statuses]).filter((k) => /^(consumealcohol|stinkingdrunk)\d$/.test(k)).sort(),
    fatigued: a.hasCondition("fatigued")?.conditionValue ?? 0, poisoned: a.hasCondition("poisoned")?.conditionValue ?? 0, state: a.getFlag("world", "malusDrunk") ?? null, effects: a.effects.size }; }, A.id);
const start = await sheet();
info(`${AN}, played by ${A.player}: Toughness Bonus ${start.tb}, WS ${start.ws}; the other one: ${B?.name}, played by ${B?.player}`);

const P = playerWindow({ port: 9371, ready: "!!globalThis.MalusDrunk && !!globalThis.MalusChatLines" }), Q = playerWindow({ port: 9372, ready: "!!globalThis.MalusDrunk" });
const said = (rx, ms = 12000) => waitFor(() => inPage((src) => MalusDrunk.lines().findLast((l) => new RegExp(src).test(l.text)) ?? null, rx.source), ms);
// the map as that window has it, over this long: how far it turned and whether it moved at all
const watch = (W, ms = 6000) => W.run(async (ms) => {
  const r = [], x = [];
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((ok) => setTimeout(ok, 120))) { r.push(canvas.stage.rotation); x.push(canvas.stage.position.x); }
  const deg = (v) => Math.round(v * 180 / Math.PI * 1000) / 1000;
  return { from: deg(Math.min(...r)), to: deg(Math.max(...r)), drift: Math.round((Math.max(...x) - Math.min(...x)) * 10) / 10, different: new Set(r).size, on: MalusDrunk.view.on, degree: MalusDrunk.view.degree };
}, ms, ms + 30000);
async function picture(W, what) {
  try {
    const got = await cdp(W.page(), "Page.captureScreenshot", { format: "png" }), file = path.join(os.tmpdir(), `malus-drunk-${what}.png`);
    fs.writeFileSync(file, Buffer.from(got.data, "base64"));
    info(`a picture to look at: ${file}`);
  } catch (e) { info(`no picture of ${what} (${e.message})`); }
}
const mouse = (W, type, x, y, more = {}) => cdp(W.page(), "Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, ...more });
const myToken = () => inPage((id) => { const t = game.scenes.active.tokens.find((x) => x.actorId === id); return { x: t.x, y: t.y, r: t.rotation }; }, A.id);

try {
  if (!B) throw new Error("only one sandbox copy has a player login: this test needs two");
  await ev("(MalusDrunk.quiet(true), true)");
  await ev(`MalusTests.ask("quiet", true)`, 30000);
  await P.open(A.player); await Q.open(B.player);
  for (const [W, who] of [[P, A.player], [Q, B.player]]) await W.run(async () => { await game.settings.set("malus-narrator", "drunkView", true); return true; }).catch((e) => info(`${who}'s switch: ${e.message}`));
  check((await P.run(() => globalThis.MalusDrunk?.build ?? null)) === BUILD, `0. ${A.player}'s window runs the same build`);
  const place = await P.run(() => ({ r: canvas.stage.rotation, x: canvas.stage.position.x, y: canvas.stage.position.y }));
  const t0 = await myToken();

  // ---------- 1. drinking until Stinking Drunk ----------
  const first = await doLine(`> Do: drink ${AN}, ale`);
  check(/^ok: .*Consume Alcohol Test for /.test(first), "1. the DM's line owes the Test", first);
  const owed = await P.owes(A.id, "drunk");
  check(owed?.skill === E.SKILL && owed.difficulty === "challenging", `1. in ${A.player}'s own window: Consume Alcohol, Challenging`, owed);
  check((await sheet()).keys.length === 0, "1. and nothing is on the sheet before it is rolled");
  for (let i = 1; i <= start.tb; i++) {
    if (i > 1) await doLine(`> Do: drink ${AN}, ale`);
    await P.rollOwed(A.id, "drunk", { roll: FAILS });
    const s = await waitFor(async () => { const x = await sheet(); return x.state?.fails === i ? x : null; }) ?? await sheet();
    check(s.keys.filter((k) => k.startsWith("consume")).join() === `consumealcohol${Math.min(3, i)}`, `1. ${i} failed: the system's own effect, one of them (${s.keys.join(", ")})`, s);
    check(s.ws === start.ws - 10 * Math.min(3, i), `1. and WS ${start.ws} is ${s.ws}`, s);
  }
  const drunk = await sheet();
  check(drunk.state?.stink?.owed === true, `1. ${start.tb} failed, as many as the Toughness Bonus: Stinking Drunk, its 1d10 owed`, drunk.state);
  check(/never roll it/.test((await said(/Stinking Drunk/))?.text ?? ""), "1. the DM's line says the die is the player's", (await said(/Stinking Drunk/))?.text);
  const note = await inPage(() => { const m = game.messages.contents.findLast((x) => x.flags?.["malus-narrator"]?.drunkNote); return m ? { to: m.whisper.map((u) => game.users.get(u)?.name), text: m.content.replace(/<[^>]+>/g, " ") } : null; });
  check(note?.to.includes(A.player) && !note.to.includes(B.player), `1. the note is ${A.player}'s alone`, note);

  // ---------- 2. the 1d10 ----------
  // logged out and in again first: the note was in the chat before the game's code started, and its button must still work
  await P.close(); await P.open(A.player);
  const how = await P.run(async (uuid) => {
    MalusDrunk.view.dice = [5];
    const b = [...document.querySelectorAll('button[data-malus-drunk="roll"]')].find((x) => !x.disabled);
    if (b) { b.click(); return "by the note's button"; }
    return `no button drawn: ${await MalusDrunk.rollDie(await fromUuid(uuid))}`;
  }, A.uuid);
  check(how === "by the note's button", "2. the player rolls it by the button on the note", how);
  const wob = await waitFor(async () => { const x = await sheet(); return x.state?.stink?.key ? x : null; });
  check(wob?.state.stink.key === "wobble", "2. a 5: everything wobbles", wob?.state);
  check(!!(await said(/a Move or an Action/)), "2. the DM hears what it does", await ev("MalusDrunk.lines().at(-1)"));
  const turn = await inPage(async (id) => {
    const s = game.scenes.active, t = s.tokens.find((x) => x.actorId === id);
    const c = await Combat.create({ scene: s.id, active: true, flags: { world: { fightTest: true } } });
    await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: s.id, actorId: id, initiative: 50 }]);
    await c.startCombat();
    const out = MalusNPC.sheetsFor(c);
    await c.delete();
    return out;
  }, A.id);
  check(/Stinking Drunk: a Move or an Action on their Turn, not both/.test(turn?.[0] ?? ""), "2. the turn sheet has it on that PC's Turn", turn);

  // ---------- 3. the sway ----------
  const sway = await watch(P, 12000), still = await watch(Q, 4000);
  info(`3. in ${A.player}'s window over 12 s: ${J(sway)}`);
  check(sway.on && sway.degree === 4 && sway.different > 20 && sway.to - sway.from > 0.3 && sway.to - sway.from < 10, "3. the map turns slowly, a little", sway);
  check(!still.on && still.different === 1 && still.drift === 0, `3. ${B.player}'s does not`, still);
  check((await ev("MalusDrunk.view.on")) === false, "3. nor the table's own window");
  check(J(await myToken()) === J(t0), "3. no token moved", await myToken());
  await picture(P, "sway");
  // a click on the turned map lands on the token under it
  const aim = () => P.run((id) => { const t = canvas.tokens.placeables.find((x) => x.actor?.id === id), p = canvas.clientCoordinatesFromCanvas(t.center), back = canvas.canvasCoordinatesFromClient(p);
    return { x: p.x, y: p.y, off: Math.hypot(back.x - t.center.x, back.y - t.center.y), seen: p.x > 0 && p.y > 0 && p.x < window.innerWidth && p.y < window.innerHeight, over: document.elementFromPoint(p.x, p.y)?.id ?? null }; }, A.id);
  await P.run(async (id) => { const t = canvas.tokens.placeables.find((x) => x.actor?.id === id); await canvas.animatePan({ x: t.center.x, y: t.center.y, duration: 200 }); canvas.tokens.releaseAll(); return true; }, A.id);
  await sleep(600);
  const at = await aim();
  check(at.seen && at.off < 1, "3. Foundry's own sums for the turned map agree with each other", at);
  for (const t of ["mouseMoved", "mousePressed", "mouseReleased"]) await mouse(P, t, at.x, at.y, t === "mouseMoved" ? { button: "none", buttons: 0, clickCount: 0 } : {});
  check(await waitFor(() => P.run((id) => canvas.tokens.controlled.some((t) => t.actor?.id === id), A.id), 4000), "3. a click where the token is drawn picks it up", at);
  // held: it rests
  await mouse(P, "mousePressed", at.x + 250, at.y + 150);
  await sleep(300);
  const held = await watch(P, 1500);
  await mouse(P, "mouseReleased", at.x + 250, at.y + 150);
  check(held.different === 1, "3. while the button is down on the map it rests", held);
  const on = await watch(P, 2500);
  check(on.different > 3, "3. and goes on when it is let go", on);
  const target = await P.run(async () => { try { await ui.controls.activate({ control: "tokens", tool: "target" }); } catch (e) { return String(e?.message ?? e); } return game.activeTool; });
  if (target === "target") { await sleep(300); check((await watch(P, 1500)).different === 1, "3. while a target is being picked it rests too"); } else info(`3. the target tool was not picked (${target}): that rest was not checked here`);
  await P.run(async () => { try { await ui.controls.activate({ control: "tokens", tool: "select" }); } catch {} return game.activeTool; });

  // ---------- 4. the slur ----------
  const typed = `Listen, ${E.first(setup.foe.name)}, this is the best ale I have tasted since the siege, and I had 14 mugs.`;
  // the bubble Foundry draws over the token, or ours, as it stands there
  const bubble = () => P.run(async () => {
    for (const end = Date.now() + 4000; Date.now() < end; await new Promise((ok) => setTimeout(ok, 100))) { const b = [...document.querySelectorAll(".chat-bubble")].at(-1); if (b?.innerText?.trim()) return b.innerText.replace(/\s+/g, " ").trim(); }
    return null;
  });
  await P.run(async (t) => { MalusChatLines.dry(true); await ui.chat.processMessage(t); return true; }, typed);
  const over = await bubble();
  await sleep(1500);
  const line = await inPage(() => { const m = game.messages.contents.findLast((x) => x.flags?.world?.malusLine?.kind === "say"); return m ? { id: m.id, content: m.content, degree: m.flags?.["malus-narrator"]?.drunk ?? null } : null; });
  check(line?.content === typed && line.degree === 4, "4. the stored line has the words as typed", line);
  const sent = await P.run(() => MalusChatLines.sent);
  check(sent.length === 1 && sent[0].line.includes(typed), "4. and so has the line the DM gets", sent);
  const drawn = (W) => W.run(async (id) => {
    const el = await game.messages.get(id).renderHTML(), c = el.querySelector(".message-content");
    return { text: c.textContent.trim(), title: c.title };
  }, line?.id);
  const seen = await drawn(P), theirs = await drawn(Q);
  info(`4. as drawn: ${seen.text}`);
  check(seen.text !== typed && /\b14\b/.test(seen.text) && seen.text.includes(E.first(setup.foe.name)), "4. slurred on the screen, its number and the name whole", seen);
  check(over === seen.text, "4. the speech bubble over the token reads the same", { over, seen: seen.text });
  check(theirs.text === seen.text && seen.title.includes(typed), "4. the same on the other player's, the typed words under the mouse", { theirs, seen });
  await P.run(async () => { ui.sidebar?.changeTab?.("chat", "primary"); return true; }).catch(() => {});
  await sleep(500); await picture(P, "slur");
  // (the player's dry run does not hold table talk: the table's window sends that on by itself, so it is held there)
  await ev(`(window.__drunkFetch ??= window.fetch, window.fetch = (u, o) => (/\\/say$/.test(String(u)) ? Promise.resolve(new Response("{}", { headers: { "Content-Type": "application/json" } })) : window.__drunkFetch(u, o)), true)`);
  const own = await P.run(async () => { await ui.chat.processMessage("/ooc I had 3 of those myself, the best ale since summer"); await new Promise((r) => setTimeout(r, 1500)); return game.messages.contents.at(-1).flags?.["malus-narrator"]?.drunk ?? null; });
  check(own === null, "4. table talk is left alone", own);
  await P.run(() => { MalusChatLines.dry(false); return true; });

  // ---------- 5. the switch ----------
  await P.run(() => { const b = [...document.querySelectorAll('button[data-malus-drunk="view"]')].at(-1); if (b) b.click(); else game.settings.set("malus-narrator", "drunkView", false); return !!b; });
  await sleep(700);
  const off = await watch(P, 1500), put = await P.run(() => ({ r: canvas.stage.rotation, x: canvas.stage.position.x, y: canvas.stage.position.y, hud: canvas.hud.element?.style?.rotate ?? "" }));
  check(!off.on && off.different === 1 && put.r === place.r && Math.abs(put.x - place.x) < 1 && Math.abs(put.y - place.y) < 1 && !put.hud, "5. switched off, the map stands straight at once", { off, put, place });
  check((await drawn(P)).text === typed, "5. and the line reads as typed there", await drawn(P));
  for (const end = Date.now() + 20000; Date.now() < end && await P.run(() => document.querySelectorAll(".chat-bubble").length > 0); await sleep(500));
  await P.run(async ({ id, line }) => { canvas.hud.bubbles.say(canvas.tokens.placeables.find((t) => t.actor?.id === id), game.messages.get(line).content, {}); return true; }, { id: A.id, line: line?.id });
  const sober = await bubble();
  check(sober === typed, "5. and the bubble too", sober);
  check((await drawn(Q)).text !== typed, "5. the other player's screen is their own");
  await P.run(async () => { await game.settings.set("malus-narrator", "drunkView", true); return true; });
  check((await watch(P, 3000)).different > 3, "5. switched on, it sways again");

  // ---------- 6. the hours ----------
  const h1 = await pass({ hours: 1, minutes: 5 });
  check(/Drinking: .*an hour without a drink/.test(h1), "6. an hour on, the sobering Test is owed", h1);
  await P.rollOwed(A.id, "drunk", { roll: PASSES });
  const so = await waitFor(async () => { const x = await sheet(); return x.state?.off ? x : null; });
  check(!!so?.state.off, "6. rolled, code knows when it wears off", so?.state);
  const h2 = await pass({ hours: 9 });
  check(/sober again/.test(h2), "6. ten hours after the last drink at the latest they are sober", h2);
  const s2 = await sheet();
  check(!s2.keys.length && s2.ws === start.ws, "6. the penalties are off", s2);
  check(!(await watch(P, 1500)).on, "6. and the map stands still");
  await P.rollOwed(A.id, "drunk", { roll: FAILS });
  const hung = await waitFor(async () => { const x = await sheet(); return x.state?.hang ? x : null; });
  check(hung?.fatigued === start.fatigued + 1, "6. the hangover's Test failed: Fatigued", hung);
  const tried = await inPage(async (id) => { const a = game.actors.get(id); for (let i = 0; i < 2; i++) await a.removeCondition("fatigued", 9); return a.hasCondition("fatigued")?.conditionValue ?? 0; }, A.id);
  check(tried === 1, "6. and nobody can take it off before its time", tried);
  const due = await helper({ action: "due" });
  check(/Hungover until/.test(due), "6. the DM Helper's due names it", due.slice(0, 600));
  const hours = Math.ceil(((hung?.state.hang ?? 0) - (await ev("game.time.worldTime"))) / 3600) + 1;
  await pass({ hours });
  const end = await sheet();
  check(end.state === null && !end.keys.length && end.fatigued === 0, `6. ${hours} hours on: a clean sheet`, end);

  // ---------- 7. an NPC, and "sober" ----------
  const npc = await doLine(`> Do: drink ${setup.foe.name}, strong spirits`);
  check(/^ok: .*strong spirits: Consume Alcohol \d+ against \d+/.test(npc), "7. an NPC's is rolled by code, in the open, and answered with the line", npc);
  await doLine(`> Do: drink ${AN}, ale`); await P.rollOwed(A.id, "drunk", { roll: FAILS });
  await waitFor(async () => (await sheet()).state?.fails === 1);
  const sob = await doLine(`> Do: drink ${AN} and ${setup.foe.name}, sober`);
  const clean = await waitFor(async () => { const x = await sheet(); return x.state === null ? x : null; }) ?? await sheet();
  check(/^ok: /.test(sob) && !clean.keys.length && clean.ws === start.ws && !(await P.owes(A.id, "drunk", { ms: 1000 })), "7. sober: nothing is left of it", { sob, clean });
  check(/^failed/.test(await doLine(`> Do: drink Nobody At All, ale`)), "7. a name that is not there is refused");
  const dm1 = (await bridge(`/state?mode=${MODE}&since=999999`)).count;
  check(dm1 === dm0, "the DM had no turn from any of it", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e));
} finally {
  await P.close(); await Q.close();
  await ev("(window.__drunkFetch && (window.fetch = window.__drunkFetch), delete window.__drunkFetch, true)").catch(() => {});
  info(`sober at the end: ${J(await allSober().catch((e) => e.message))}`);
  await ev("(MalusDrunk.quiet(false), MalusDrunk.view.dice = [], MalusTests.forced = [], true)").catch(() => {});
  await ev(`MalusTests.ask("quiet", false)`, 30000).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
  check(J(await campaign()) === J(before) && J(await states()) === J(statesBefore), "the campaign's characters are untouched");
}
finish();
