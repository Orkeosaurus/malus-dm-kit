// The Book of Grudges (brief project-files/briefs/book-of-grudges.md, "How to check it worked", steps 0 to 7): the real
// test in Foundry, for the PC step. Run from the clone's top folder with no player in the game, after the push is in,
// every GM window reloaded (reload-gm.mjs) and the bridge restarted (resume-rule/restart-bridge.mjs: a new Do line):
//   node dm-kit/build-test/grudges/test-grudges.mjs --look   step 0 alone. It reads and writes nothing: where the Dwarf
//                                                            module keeps its Grudges, how its sheet writes them back
//   node dm-kit/build-test/grudges/test-grudges.mjs          every step, after a backup of the world
//   node dm-kit/build-test/grudges/test-grudges.mjs --dm     the same, then two real turns of the sandbox DM (step 8)
//   node dm-kit/build-test/grudges/test-grudges.mjs --keep   the sandbox left as the test left it
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login, the DM bridge, and two sandbox
// copies whose players log in without a password: each is logged in from a headless Edge of its own (../player-window.mjs).
// In the sandbox only, with no DM turn before step 8 (the lines for the DM stay in the table's window). The keeper is the dwarf among
// the copies; with no dwarf, one copy counts as one for the test by the sheet it is set to. The culprit is the "Test
// Bandit" of ../fight-engine. What the copies hold at the start is taken out for the test, and the sandbox's own reset
// makes both copies again from the real sheets at the end.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed. The pictures it takes are named in the output: look at
// them, a script cannot tell whether a page looks right.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";
import { cdp } from "../effects/fx-lib.mjs";
import { play } from "../fresh-conversation/lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(MODULE, "grudges-engine.js")).href);
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "grudges.js"), "utf8"))[1];
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial", CULPRIT = "Test Bandit";
const LOOK = process.argv.includes("--look"), DM = process.argv.includes("--dm"), KEEP = process.argv.includes("--keep");
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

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
const table = (a = {}) => ev(`MalusTests.ask("grudges", ${J(a)})`, 30000);
const helper = (args) => inPage(async (a) => String(await game.macros.getName("DM Helper").execute({ args: a })), args);

// ---------- 0. what the Dwarf module does with its Grudges (reads only) ----------
async function look() {
  const m = await inPage(async ({ TRAPPING }) => {
    const mod = game.modules.get("wfrp4e-dwarfs");
    if (!mod) return { none: true };
    const near = (text) => {                             // each place the text says "grudge", with what stands around it
      const spots = [];
      for (const x of text.matchAll(/grudge/gi)) { const last = spots.at(-1); if (last && x.index - last[1] < 160) last[1] = x.index; else spots.push([x.index, x.index]); }
      return spots.map(([a, b]) => text.slice(Math.max(0, a - 140), b + 160).replace(/\s+/g, " "));
    };
    const get = async (url) => { try { const r = await fetch(foundry.utils.getRoute(url)); return r.ok ? await r.text() : null; } catch { return null; } };
    const code = {}, templates = {}, names = new Set();
    for (const f of [...(mod.esmodules ?? []), ...(mod.scripts ?? [])]) {
      const text = await get(f.startsWith("modules/") ? f : `modules/wfrp4e-dwarfs/${f}`);
      code[f] = text === null ? ["(could not be read)"] : near(text);
      for (const x of (text ?? "").matchAll(/modules\/wfrp4e-dwarfs\/[\w\-/.]+\.(?:hbs|html)/g)) names.add(x[0]);
    }
    for (const n of names) { const s = near((await get(n)) ?? ""); if (s.length) templates[n] = s; }
    const shape = (g) => Object.fromEntries(Object.entries(g ?? {}).map(([k, v]) => [k, typeof v]));   // the fields' names, never the words
    const items = [];
    for (const p of game.packs.filter((x) => x.documentName === "Item")) for (const i of p.index) if (/grudge/i.test(i.name)) items.push(`${p.collection}: ${i.name} (${i.type})`);
    const icon = "icons/sundries/books/book-red-exclamation.webp";
    return { version: mod.version, active: mod.active, code, templates, items,
      sheets: Object.entries(CONFIG.Actor.sheetClasses?.character ?? {}).map(([k, v]) => `${k}: ${v.label}`),
      kept: game.actors.filter((a) => a.flags?.["wfrp4e-dwarfs"]?.grudges).map((a) => { const g = a.flags["wfrp4e-dwarfs"].grudges;
        return { who: a.name, list: Array.isArray(g), n: Object.keys(g).length, fields: shape(Object.values(g)[0]), sheet: a.flags?.core?.sheetClass ?? null, book: a.items.some((i) => i.name === TRAPPING) }; }),
      icon: (await fetch(foundry.utils.getRoute(icon), { method: "HEAD" }).catch(() => null))?.ok ?? false,
      kinds: Object.keys(game.wfrp4e.config.trappingCategories ?? {}),
      logs: game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy")).map((a) => ({ who: a.name, total: a.system.details.experience.total,
        first: (a.system.details.experience.log ?? []).filter((l) => l.type === "total").slice(0, 4).map((l) => `${l.amount}: ${String(l.reason).slice(0, 60)}`) })) };
  }, { TRAPPING: "Book of Grudges" });
  if (m.none) { fail("0. the Dwarf module is installed"); return; }
  info(`0. wfrp4e-dwarfs ${m.version}, ${m.active ? "on" : "OFF"}; the sheets a character can have: ${m.sheets.join(" | ")}`);
  for (const [f, spots] of [...Object.entries(m.code), ...Object.entries(m.templates)]) { info(`0. ${f}: "grudge" in ${spots.length} place(s)`); for (const s of spots) console.log(`     ${s}`); }
  check(m.kept.every((k) => k.list), `0. every sheet that keeps Grudges keeps them as a list (${m.kept.map((k) => k.who).join(", ") || "none does"})`, m.kept);
  info(`0. as kept now: ${J(m.kept)}`);
  info(`0. items named for Grudges: ${m.items.join("; ") || "none"}`);
  check(m.icon, "0. the trapping's icon is there", m.icon);
  check(m.kinds.includes("booksAndDocuments"), "0. the system knows the trapping's kind", m.kinds);
  info(`0. each sheet's first XP entries (what character creation is called there): ${J(m.logs)}`);
}
if (LOOK) { await look(); finish(); }

// ---------- the table, the builds, the two copies ----------
const { prevScene } = await ready();
if ((await ev("globalThis.MalusGrudges?.build ?? null")) !== BUILD && !(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
const tw = await table({ quiet: true, forget: true }).catch((e) => ({ error: e.message }));
check(tw?.build === BUILD && tw.table === true, `0. the table's window (${tw?.user ?? "?"}) runs ${BUILD}`, tw);
if (tw?.build !== BUILD) finish();
await look();
const backup = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
info(`the world is backed up first: ${J(backup).slice(0, 200)}`);
const before = await campaign();
const books = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy")).map((a) => [a.name, a.flags?.["wfrp4e-dwarfs"]?.grudges ?? null, a.flags?.world?.malusGrudges ?? null]));
const booksBefore = await books();
const sessionBefore = await ev(`game.settings.get("malus-narrator", "fortuneSession") ?? {}`);
const dm0 = (await bridge(`/state?mode=${MODE}&since=999999`)).count;

const setup = await setupFight({ tracker: false, species: "dwarf" });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
await ev(`MalusTests.ask("quiet", true)`, 30000);
const A = setup.pc, B = await inPage(({ id }) => { const b = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.id !== id && game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER")));
  return b ? { id: b.id, name: b.name, player: game.users.find((u) => !u.isGM && b.testUserPermission(u, "OWNER")).name } : null; }, A);
const AN = E.first(A.name), BN = E.first(B?.name);
info(`the keeper: ${A.name}, played by ${A.player}; the other one: ${B?.name}, played by ${B?.player}; the culprit: ${CULPRIT} on ${setup.hub}`);

const P = playerWindow({ port: 9361, ready: "!!globalThis.MalusGrudges" }), Q = playerWindow({ port: 9362, ready: "!!globalThis.MalusGrudges" });
const raw = (id) => inPage((id) => { const a = game.actors.get(id); return { grudges: a.flags?.["wfrp4e-dwarfs"]?.grudges, extra: a.flags?.world?.malusGrudges, trapping: a.items.filter((i) => i.name === "Book of Grudges").length }; }, id);
const entries = async (id = A.id) => E.readBook(await raw(id)).entries;
const press = (W, act, d = {}, f = {}) => W.run(async ({ act, d, f }) => { await MalusGrudges.press(act, d, f); return MalusGrudges.view(); }, { act, d, f });
const view = (W) => W.run(() => MalusGrudges.view());
const heard = (rx, ms = 12000) => waitFor(async () => (await table()).lines.find((l) => rx.test(l.text))?.text ?? null, ms);
const testLine = (rx, ms = 20000) => waitFor(async () => (await ev(`MalusTests.ask("state")`, 30000)).lines.find((l) => rx.test(l.text))?.text ?? null, ms);
async function picture(W, what) {
  try {
    const got = await cdp(W.page(), "Page.captureScreenshot", { format: "png" }), file = path.join(os.tmpdir(), `malus-grudges-${what}.png`);
    fs.writeFileSync(file, Buffer.from(got.data, "base64"));
    info(`a picture to look at: ${file}`);
  } catch (e) { info(`no picture of ${what} (${e.message})`); }
}
const jot = async (offence, culprit, payment, blood = false) => { await press(P, "jot"); return press(P, "write", {}, { offence, culprit, payment, blood }); };

try {
  if (!B) throw new Error("only one sandbox copy has a player login: this test needs two");
  // both start with no book. A dwarf by the sheet they are set to, where the species is another
  await inPage(async (ids) => {
    const dwarfSheet = Object.keys(CONFIG.Actor.sheetClasses?.character ?? {}).find((k) => /dwarf/i.test(k));
    for (const id of ids) {
      const a = game.actors.get(id), up = { "flags.wfrp4e-dwarfs.grudges": [] };
      if (a.flags?.world?.malusGrudges) up["flags.world.-=malusGrudges"] = null;
      if (id === ids[0] && dwarfSheet) up["flags.core.sheetClass"] = dwarfSheet;
      await a.update(up);
      const old = a.items.filter((i) => i.name === "Book of Grudges").map((i) => i.id);
      if (old.length) await a.deleteEmbeddedDocuments("Item", old);
    }
    return true;
  }, [A.id, B.id]);
  await P.open(A.player); await Q.open(B.player);
  await table({ forget: true });

  // ---------- 1. the book and the Dwarf sheet are one ----------
  check((await P.run(() => MalusGrudges.open())) === "first", "1. /grudges asks a dwarf's player first whether to keep a book", await view(P));
  await picture(P, "first");
  await press(P, "keep");
  let r = await raw(A.id);
  check(r.trapping === 1 && r.extra?.made === true, "1. Keep a book puts the trapping on the sheet", r);
  await jot("Sold me a lame mule", CULPRIT, "the price of the mule");
  await jot("Burned my uncle's forge", "Snikrat", "", true);
  await jot("Watered my ale", "the innkeeper", "a full barrel");
  await jot("Called me short", "a ferryman", "an apology");
  await jot("Took my seat", "a tall Elf", "the seat");
  check((await entries()).length === 0 && !(await table()).lines.length, "1. in pencil: nothing on the Dwarf module's list, and the DM hears nothing", (await table()).lines);
  const notes = (await view(P)).book.notes.map((n) => n.id);
  const ink = async (ids) => { await press(P, "tonight"); await P.run((ids) => { MalusGrudges.pick(ids); return true; }, ids); const q = (await view(P)).quote; await picture(P, `tonight-${ids.length}`); await press(P, "ink"); return q; };
  const q1 = await ink(notes.slice(0, 3));
  let es = await entries();
  check(q1.cost === 0 && es.length === 3 && es.filter((e) => e.blood).length === 1, "1. the three to start with go in ink for nothing, one of them a Blood Grudge", { q1, es });
  await picture(P, "book");
  await P.run(async (id) => { await MalusGrudges.press("close"); await game.actors.get(id).sheet.render(true); return true; }, A.id);
  const sheet = await waitFor(() => P.run((id) => {
    const s = game.actors.get(id).sheet, el = s.element?.querySelectorAll ? s.element : s.element?.[0];
    if (!el?.querySelector(".malus-grudges-open")) return null;
    const said = `${el.textContent} ${[...el.querySelectorAll("input, textarea")].map((x) => x.value).join(" ")}`;
    return { kind: s.constructor.name, buttons: el.querySelectorAll(".malus-grudges-open").length, shows: said.includes("Sold me a lame mule"),
      fields: [...el.querySelectorAll("input, textarea, [contenteditable]")].filter((x) => /grudge/i.test(x.outerHTML.slice(0, 400)) || x.value === "Sold me a lame mule").slice(0, 12).map((x) => x.outerHTML.slice(0, 220)) };
  }, A.id), 20000);
  check(sheet?.buttons === 1, "1. the trapping's row on the sheet has one Open button", sheet);
  check(!!sheet?.shows, `1. the Dwarf module's own sheet (${sheet?.kind}) shows the book's Grudge`, sheet);
  info(`1. the sheet's own fields for Grudges: ${J(sheet?.fields)}`);
  for (const tab of ["notes", "trappings"]) {            // the Grudges on the one, the book's row with its Open button on the other
    await P.run(async ({ id, tab }) => { const s = game.actors.get(id).sheet, el = s.element?.querySelectorAll ? s.element : s.element[0];
      el.querySelector(`[data-action="tab"][data-tab="${tab}"], nav [data-tab="${tab}"]`)?.click(); s.bringToFront?.(); await new Promise((ok) => setTimeout(ok, 700)); return true; }, { id: A.id, tab });
    await picture(P, `sheet-${tab}`);
  }
  const opened = await P.run((id) => { const s = game.actors.get(id).sheet, el = s.element?.querySelectorAll ? s.element : s.element[0]; el.querySelector(".malus-grudges-open").click(); return new Promise((ok) => setTimeout(() => ok(MalusGrudges.view()?.view ?? null), 1500)); }, A.id);
  check(opened === "book", "1. pressed, it opens the book", opened);
  // the other way: a field of the module's own sheet, written in the player's window as a player would
  const wrote = await P.run(async (id) => {
    const s = game.actors.get(id).sheet, el = s.element?.querySelectorAll ? s.element : s.element[0];
    const x = [...el.querySelectorAll("input, textarea")].find((x) => x.value === "Sold me a lame mule");
    if (!x) return "no field on the sheet holds it";
    x.value = "Sold me a lame mule and laughed"; x.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((ok) => setTimeout(ok, 2500));
    return "written";
  }, A.id);
  es = await entries();
  check(wrote === "written" && es[0].offence === "Sold me a lame mule and laughed", "1. what is written on the Dwarf sheet stands in the book", { wrote, es });
  check(es.length === 3 && es[0].culprit === CULPRIT && es[1].blood && !!es[0].date, "1. and the rest of every Grudge is as it was", es);
  await P.run((id) => { game.actors.get(id).sheet.close(); return true; }, A.id);

  // ---------- 2. who reads it ----------
  check((await Q.run((id) => MalusGrudges.open(game.actors.get(id)), A.id)) === "not yours" && (await view(Q)) === null, "2. another player's window does not open it", await view(Q));
  check((await inPage((id) => MalusGrudges.open(game.actors.get(id)), A.id)) === "not here", "2. nor does the hidden Claude login");
  await P.run(() => MalusGrudges.open());
  await press(P, "show", { i: "0" });
  const to = await P.run((name) => MalusGrudges.view().people.find((p) => p.name === name) ?? null, BN);
  check(!!to, `2. Show offers ${BN}`, (await view(P)).people);
  await press(P, "send", { to: to?.id });
  const shown = await waitFor(() => view(Q), 8000);
  check(shown?.view === "shown" && /lame mule/.test(shown.entry?.offence) && !J(shown).includes("Snikrat"), `2. ${BN}'s window has that one page and nothing else of the book`, shown);
  await Q.run(() => { ui.notifications.clear?.(); return new Promise((ok) => setTimeout(() => ok(true), 800)); });   // the notice of the refused try above
  await picture(Q, "shown");
  await press(Q, "close");
  check(!J((await bridge(`/state?mode=${MODE}&since=0`)).history ?? []).includes("lame mule"), "2. nothing of it in the chat the players' panel shows");

  // ---------- 4. what the DM hears ----------
  check(!!(await heard(/wrote a new Grudge: against Test Bandit, "Sold me a lame mule/)), "4. the DM hears of each new Grudge", (await table()).lines);
  const met = await heard(/Test Bandit" on this map answers to that name/);
  check(!!met && /> Do: grudge \S+, Test Bandit/.test(met), "4. a culprit in sight on the players' map: one line, with the Do line to write", met ?? (await table()).lines);
  const status = await helper({ action: "status", space: "sandbox" });
  check(/Book of Grudges \(yours alone\): \S+ bears 3: against Test Bandit/.test(status), "4. the DM Helper's status names the open ones", status.split("\n").filter((l) => /grudge/i.test(l)));

  // ---------- 5. meeting a culprit ----------
  for (const [name, rx, sl, want] of [[CULPRIT, /Animosity/, -2, /is subject to Animosity/], ["Snikrat", /Hatred/, 1, /holds the Hatred down/]]) {
    const said = await doLine(`> Do: grudge ${AN}, ${name}`);
    check(/^ok: the Cool Test is open/.test(said) && rx.test(said), `5. "> Do: grudge ${AN}, ${name}" opens the Cool Test in the player's window`, said);
    const rolled = await P.rollOwed(A.id, "grudge", { sl });
    const line = await testLine(want);
    const cards = await inPage(() => Promise.all(game.messages.contents.slice(-4).map(async (m) => (await m.renderHTML()).textContent.replace(/\s+/g, " "))));
    check(cards.some((c) => c.includes("a name in the Book of Grudges")) && !cards.some((c) => c.includes(`Grudge against ${name}`)), "5. the roll's card in the chat does not say whose name", cards);
    check(/^rolled/.test(rolled.said) && rolled.skill === "Cool" && !!line, `5. rolled there; the DM reads what it means by the book: ${line?.slice(0, 200)}`, { rolled, lines: (await ev(`MalusTests.ask("state")`)).lines.slice(-3) });
  }
  const nobody = await doLine(`> Do: grudge ${AN}, the Emperor`);
  check(/no open Grudge against "(?:the )?Emperor"/.test(nobody), "5. a name in no book is refused, with the open ones named", nobody);

  // ---------- 3. the night's end and the next session's Fortune ----------
  await press(P, "close");
  const tonight = await doLine("> Do: grudge tonight");
  check(tonight.startsWith(`ok: ${AN} has`) && !!(await waitFor(async () => (await view(P))?.view === "tonight", 8000)) && (await view(Q)) === null, "3. the night's end opens \"Tonight's Grudges\" for the keeper alone", tonight);
  const q2 = await ink(notes.slice(3, 5));
  r = await raw(A.id);
  check(q2.cost === 1 && r.extra.owed === 1 && r.grudges.length === 5, "3. two more Grudges: one free, one for 1 Fortune at the next start", { q2, extra: r.extra });
  const fortune = () => inPage((id) => { const a = game.actors.get(id); return { now: a.system.status.fortune.value, max: MalusReady.fortune.of(a) }; }, A.id);
  await inPage(async (id) => { await game.actors.get(id).update({ "system.status.fortune.value": 0 }); return true; }, A.id);
  const session = async () => {
    try { await bridge("/ready", { op: "cancel", mode: MODE, by: "build test" }); } catch {}
    await bridge("/ready", { op: "start", mode: MODE, reason: "the session starts", by: "build test", test: true });
    const line = await waitFor(async () => { const x = (await bridge(`/state?since=999999&mode=${MODE}`)).ready; return x?.fortune && x.expected?.some((p) => p.name === A.player) ? x.fortune : null; }, 25000);
    await sleep(1500);
    await bridge("/ready", { op: "anyway", mode: MODE, by: "build test" });
    return line;
  };
  const line1 = await session(), f1 = await waitFor(async () => { const x = await fortune(); return x.now > 0 ? x : null; }, 20000);
  check(f1?.now === f1?.max - 1 && /1 less, for extra Grudges/.test(line1 ?? ""), `3. the next session starts with one less (${f1?.now} of ${f1?.max}), and the DM's line says why: ${line1}`, { f1, line1 });
  await sleep(16000);                                    // a closed check stays in /state for 15 s
  await session();
  const f2 = await waitFor(async () => { const x = await fortune(); return x.now === x.max ? x : null; }, 20000);
  check(!!f2, "3. and the one after with all of it: it is taken once", await fortune());

  // ---------- 6. settled ----------
  // by the Dwarf sheet's own Restitution button, which would give the XP at once and post the Grudge in the chat
  await P.run(async (id) => { await MalusGrudges.press("close"); await game.actors.get(id).sheet.render(true); return true; }, A.id);
  const chat0 = await inPage(() => game.messages.size), xp0 = await inPage((id) => game.actors.get(id).system.details.experience.total, A.id);
  const rest = await waitFor(() => P.run(async (id) => {
    const s = game.actors.get(id).sheet, el = s.element?.querySelectorAll ? s.element : s.element?.[0];
    const b = [...(el?.querySelectorAll('[data-index="0"] button') ?? [])].find((x) => /restitution/i.test(x.textContent));
    if (!b) return null;
    b.click();
    await new Promise((ok) => setTimeout(ok, 2500));
    const v = MalusGrudges.view(), asks = [...document.querySelectorAll("dialog, .application.dialog")].filter((d) => /Resolve this Grudge/i.test(d.textContent)).length;
    await game.actors.get(id).sheet.close();
    return { view: v?.view ?? null, i: v?.i ?? null, asks };
  }, A.id), 20000);
  check(rest?.view === "settle" && String(rest.i) === "0" && !rest.asks, "6. the Dwarf sheet's Restitution button opens Settled in the book, and the module's own question does not come", rest);
  check((await inPage(() => game.messages.size)) === chat0 && (await inPage((id) => game.actors.get(id).system.details.experience.total, A.id)) === xp0 && !(await entries())[0].settled,
    "6. with nothing in the chat, no XP and nothing settled yet");
  if (rest?.view !== "settle") { await P.run(() => MalusGrudges.open()); await press(P, "settle", { i: "0" }); }
  await press(P, "strike", { i: "0" }, { paid: "" });
  check(/what was paid/i.test((await view(P)).error ?? ""), "6. it asks what was paid", await view(P));
  await press(P, "strike", { i: "0" }, { paid: "The price, and he carried my pack to the inn" });
  es = await entries();
  check(es.length === 5 && es[0].settled && !!es[0].settledDate && es[0].xpDue === 25, "6. struck through with the day, and still in the book", es[0]);
  await picture(P, "settled");
  check(!!(await heard(/settled the Grudge against Test Bandit.*Propose its 25 XP/)), "6. the DM hears it, and what it is worth", (await table()).lines.slice(-2));
  const amb = await helper({ action: "ambitions", space: "sandbox" });
  check(/Settled, XP not given yet: against Test Bandit \(25\)/.test(amb), "6. the DM Helper's ambitions list it until the XP is given", amb);
  const xp = `> Do: xp ${AN}, +25, a Grudge settled: ${CULPRIT}`;
  try { await bridge("/awards", { mode: MODE, op: "aside" }); } catch {}
  await bridge("/do", { mode: MODE, set: { sandbox_awards: "ask" }, seconds: 300 });
  const held = await doLine(xp);
  check(/^held/.test(held) && (await entries())[0].xpDue === 25, "6. with the campaign's setting the XP waits on Dustin's card", held);
  try { await bridge("/awards", { mode: MODE, op: "aside" }); } catch {}
  await bridge("/do", { mode: MODE, set: { sandbox_awards: "now" }, seconds: 0 });
  const total = () => inPage((id) => game.actors.get(id).system.details.experience.total, A.id), was = await total();
  const given = await doLine(xp);
  check((await waitFor(async () => (await entries())[0].xpDue === 0, 8000)) && (await total()) === was + 25, "6. given, the entry is marked paid", { given, entry: (await entries())[0] });
  const logged = await inPage((id) => (game.actors.get(id).system.details.experience.log ?? []).at(-1) ?? null, A.id);
  check(logged?.type === "total" && Number(logged.amount) === 25 && /Grudge settled/.test(logged.reason), "6. and the sheet's XP log has it: what the legacy counts by", logged);

  // ---------- 7. a dead dwarf's legacy ----------
  await inPage(async ({ a, b }) => {
    const log = [{ amount: 200, reason: "the session", spent: 0, total: 250, type: "total" }, { amount: 140, reason: "an adventure's end", spent: 0, total: 390, type: "total" }];
    await game.actors.get(a).update({ "system.details.experience": { total: 390, spent: 0, log } }, { skipExperienceChecks: true });
    const k = Object.keys(CONFIG.Actor.sheetClasses?.character ?? {}).find((x) => /dwarf/i.test(x));
    if (k) await game.actors.get(b).update({ "flags.core.sheetClass": k });
    return true;
  }, { a: A.id, b: B.id });
  // 390 on the sheet, 50 of it from character creation and so not in the log; earned in play 340, half of it 170; three open Grudges (75) and a Blood Grudge (50) off it: 45
  const leg = await doLine(`> Do: grudge legacy ${AN}, for ${BN}`);
  check(/earned 340 XP in play/.test(leg) && /is 45 for/.test(leg) && /> Do: xp .*\+45, /.test(leg), "7. the legacy: half of what was earned in play, less 25 an open Grudge and 50 a Blood one", leg);
  const kin = await waitFor(async () => { const v = await view(Q); return v?.view === "kin" ? v : null; }, 8000);
  check(kin?.count === 4, `7. ${BN}'s player is asked whether the dead dwarf was kin`, kin ?? (await view(Q)));
  await picture(Q, "kin");
  await press(Q, "inherit");
  const heir = await entries(B.id);
  check(heir.length === 4 && heir.every((e) => !e.settled) && heir.some((e) => e.blood && e.culprit === "Snikrat"), "7. on Yes the open Grudges stand in their book, whole", heir);
  const dm1 = (await bridge(`/state?mode=${MODE}&since=999999`)).count;
  check(dm1 === dm0, "the DM had no turn from any of it", { dm0, dm1 });

  // ---------- 8. the DM uses it (--dm) ----------
  if (DM) {
    await press(P, "close"); await press(Q, "close");
    // from here the lines go to the DM: the Test's result is a turn of its own
    await table({ quiet: false }); await ev(`MalusTests.ask("quiet", false)`, 30000);
    await bridge("/new", { mode: MODE });
    // the figure beside the dwarf is now the "tall Elf" of the book, so the DM has code's own line for it with this prompt
    // and the player's words say nothing of a Grudge, as at a table
    await inPage(async ({ from, to }) => { const t = game.scenes.active.tokens.find((x) => x.name === from); await t.update({ name: to, disposition: 0 }); return true; }, { from: CULPRIT, to: "Tall Elf" });
    check(!!(await heard(/"Tall Elf" on this map answers to that name/)), "8. a figure who takes the culprit's name on the map: the DM's line for it", (await table()).lines.slice(-2));
    const t1 = await play(`[As ${AN}] That tall Elf standing right beside me: I know that face. I turn and look him up and down.`);
    const owed = await P.owes(A.id, "grudge", { ms: 20000 });
    check(t1.ok && !!owed, "8. a culprit met in a scene: the DM gives the Cool Test", { text: t1.text, owed });
    const sofar = (await bridge(`/state?mode=${MODE}&since=999999`)).count;
    if (owed) await P.rollOwed(A.id, "grudge", { sl: 1 });
    const after = owed && await waitFor(async () => { const s = await bridge(`/state?mode=${MODE}&since=${sofar}`); return !s.busy && s.history?.some((e) => e.role === "dm") ? s.history.filter((e) => e.role === "dm").map((e) => e.text).join("\n") : null; }, 180000, 2000);
    check(!!after, "8. the roll's result reaches the DM by itself, and the DM plays on from it", after);
    const loud = `${t1.text}\n${after}`.split("\n").filter((l) => !/\(OOC\)/.test(l) && /\bbook\b|\bgrudge/i.test(l));
    check(!loud.length, "8. neither the book nor the Grudge is named in the chat the others read", loud);
    const t2 = await play(`[As ${AN}] Good place to stop. We end the session here for tonight. [Build test: the session closes now, in full as at a campaign night.]`);
    check(t2.ok && !!(await waitFor(async () => (await view(P))?.view === "tonight", 20000)), "8. the session closes: \"Tonight's Grudges\" is open for the keeper", t2.text);
    console.log(`     the DM's replies, to read (Rule Zero, no word of the book to the others):\n     ${`${t1.text}\n---\n${after}\n---\n${t2.text}`.replace(/\n/g, "\n     ")}`);
  }
} catch (e) { fail("the test ran to its end", String(e?.stack ?? e).slice(0, 600)); }
finally {
  // ---------- back as it was ----------
  await P.close(); await Q.close();
  try { await bridge("/ready", { op: "cancel", mode: MODE, by: "build test" }); await bridge("/do", { mode: MODE, set: { sandbox_awards: "now" }, seconds: 0 }); } catch {}
  await inPage(async (s) => { await game.settings.set("malus-narrator", "fortuneSession", s); return true; }, sessionBefore);
  await table({ quiet: false, forget: true }).catch(() => {});
  await ev(`MalusTests.ask("quiet", false)`, 30000).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
  if (!KEEP) check(!(await inPage(() => game.scenes.some((s) => s.tokens.some((t) => t.name === "Tall Elf")))), "no Tall Elf is left on a map");
  if (!KEEP) check(await inPage((ids) => ids.every((id) => { const c = game.actors.get(id), real = game.actors.get(c?.getFlag("world", "tutorialOf"));
    const of = (a) => JSON.stringify([a.flags?.["wfrp4e-dwarfs"]?.grudges ?? null, a.flags?.world?.malusGrudges ?? null, a.flags?.core?.sheetClass ?? null, a.system.details.experience.total]); return !!real && of(c) === of(real); }), [A.id, B?.id].filter(Boolean)),
  "the copies' books, sheets and XP are the real sheets' again");
  check(J(await campaign()) === J(before) && J(await books()) === J(booksBefore), "the campaign's characters and their Grudges are untouched");
}
finish();
