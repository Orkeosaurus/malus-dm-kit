// Nemesis traits for Orc and Goblin leaders (issue #98 Build 1, brief project-files/briefs/nemesis-traits.md, "The PC
// step, Build 1"): the real test in Foundry. Run from the clone's top folder with no player in the game, after a world
// backup, after the push is in, the deploy (the DM Helper macro), the Gamemaster window's reload
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale) and a bridge restart
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/nemesis/test-nemesis.mjs              checks 1 to 11
//   node dm-kit/build-test/nemesis/test-nemesis.mjs --keep       no clean-up at the end
//   node dm-kit/build-test/nemesis/test-nemesis.mjs --cleanup    only the clean-up
// All in the sandbox, with set dice where a roll decides. No DM turn is played (no usage). Checks:
//   1 the probe: the three trait tables and the Animosity table are found by key and column, every name parses;
//   2 make, tied to a sandbox Orc and a test card: three traits, each the entry its roll falls on, nothing in chat,
//     the record on a journal no player can open;
//   3 rolls: 2 gives six traits, none twice;
//   4 Gorfang's book list is kept as given with nothing rolled; a wrong trait name is refused;
//   5 asset, then list: nothing still to do for that trait;
//   6 a tied clock of three steps: pass to its first step says Luck 1; at its third, Luck stays at the maximum (2);
//   7 brutal: the date is a week on, the Animosity draw carries the line, and after the week the "can squabble
//     again" line comes and the draw's line is gone;
//   8 the card has rolled: nemesis and its Rolled line; the bridge hands the leader's line for his name and an alias;
//   9 a fight with the leader's token: his turn sheet has the line;
//   10 end: his clock is paused and status no longer lists him;
//   11 the campaign's DM Helper journal has no nemesis record; the clean-up (test cards moved aside to the temp
//      folder, never deleted; the sandbox reset) leaves none in the sandbox either, and none at the bridge.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: it knows no adventure and no campaign.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { KIT, MODE, sleep, fail, info, check, done, get, preflight } from "../fresh-conversation/lib.mjs";

const N = await import(pathToFileURL(path.join(KIT, "voice", "foundry-module", "malus-narrator", "nemesis.js")).href);
const E = await import(pathToFileURL(path.join(KIT, "voice", "foundry-module", "malus-narrator", "nemesis-engine.js")).href);
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const CARDS = path.join(KIT, "sandbox", "npcs"), CAMPAIGN = path.join(KIT, "npcs");
const PRE = "zz-nemesis-";
const ONE = `${PRE}one`;
const A = "Zz Grukk Probe", B = "Zz Warlord Probe", G = "Gorfang Rotgut", BAD = "Zz Wrong Probe", ALIAS = "Zz Probe Boyz";
const TODAY = new Date().toISOString().slice(0, 10);
const read = (p) => { try { return fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n"); } catch { return null; } };
const card = (slug) => read(path.join(CARDS, `${slug}.md`));
const meta = (text, k) => new RegExp(`^${k}:[ \\t]*([^#\\n]*?)[ \\t]*(?:#.*)?$`, "m").exec(text ?? "")?.[1] ?? null;
const rolledLines = (text) => {
  const m = /(?:^|\n)## Rolled[ \t]*\n([\s\S]*?)(?=\n## |$)/.exec(text ?? "");
  return (m ? m[1] : "").split("\n").map((l) => /^\s*-\s+([^:]+):\s*(.+?)\s*$/.exec(l)).filter(Boolean).map((x) => [x[1], x[2]]);
};
const snapshot = (dir) => { try { return fs.readdirSync(dir).filter((x) => x.endsWith(".md")).sort().map((x) => `${x}:${fs.readFileSync(path.join(dir, x)).length}:${fs.statSync(path.join(dir, x)).mtimeMs}`).join("|"); } catch { return ""; } };
const testCards = () => { try { return fs.readdirSync(CARDS).filter((x) => x.startsWith(PRE) && x.endsWith(".md")); } catch { return []; } };

// ---------- 0. the set-up ----------
const { f } = await preflight();
const campaign0 = snapshot(CAMPAIGN);
const inPage = (fn, arg = null, ms = 60000) => f.ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 120000)
  .catch((e) => `failed: ${e?.message ?? e}`);
// the DM Helper with set d10s: Foundry's own dice, fed these faces in order (put back whatever happens)
const helperDice = (args, dice) => inPage(async ({ args, dice }) => {
  const was = CONFIG.Dice.randomUniform, left = [...dice];
  CONFIG.Dice.randomUniform = () => (left.length ? 1 - (left.shift() - 0.5) / 10 : was());   // Foundry: face = ceil((1 - u) * faces), seen on the PC 12-16
  try { return { said: String(await game.macros.getName("DM Helper").execute({ args })), unused: left.length }; }
  finally { CONFIG.Dice.randomUniform = was; }
}, { args: { ...args, space: "sandbox" }, dice }, 120000).catch((e) => ({ said: `failed: ${e?.message ?? e}`, unused: -1 }));
const record = (space) => inPage((space) => {
  const j = game.journal.getName(space === "sandbox" ? "DM Helper (Sandbox)" : "DM Helper");
  return { journal: !!j, list: j?.getFlag("world", "dmHelperNemeses") ?? null, clocks: j?.getFlag("world", "dmHelperClocks") ?? [],
    open: j ? game.users.filter((u) => !u.isGM && j.testUserPermission(u, "LIMITED")).map((u) => u.name) : [] };
}, space);
const rec = async (name) => ((await record("sandbox")).list ?? []).find((r) => r.name === name) ?? null;
const names = (r) => E.COLUMNS.flatMap((c) => (r?.traits?.[c] ?? []).map((t) => t.name));

async function cleanup() {
  const mine = testCards();
  if (mine.length) {
    const aside = fs.mkdtempSync(path.join(os.tmpdir(), "malus-nemesis-test-"));
    for (const x of mine) { try { fs.renameSync(path.join(CARDS, x), path.join(aside, x)); } catch (e) { try { fs.copyFileSync(path.join(CARDS, x), path.join(aside, x)); } catch {} } }
    info(`11. ${mine.length} test card(s) moved aside to ${aside}`);
  }
  await inPage(async () => { for (const c of game.combats.filter((x) => x.getFlag("world", "nemesisTest"))) await c.delete(); });
  const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 240000)
    .catch((e) => `failed: ${e?.message ?? e}`);
  info(`11. sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
  check(!/^failed|refused/i.test(rs), "11. the sandbox reset ran", rs.slice(0, 400));
  const after = await record("sandbox");
  check(!(after.list ?? []).length, "11. the sandbox reset left no nemesis record on the sandbox's DM Helper journal", after.list);
  const b = await get(`/nemeses?mode=${MODE}`).catch((e) => ({ error: String(e?.message ?? e) }));
  check(b?.ok === true && !(b.list ?? []).length, "11. the bridge holds no sandbox leader after the reset", b);
  check(testCards().length === 0, "11. no test card is left in sandbox/npcs", testCards());
  const left = await inPage(() => game.scenes.filter((s) => s.getFlag("world", "sandbox") || s.getFlag("world", "sandboxFixed"))
    .flatMap((s) => s.tokens.filter((t) => t.name.startsWith("Zz ")).map((t) => `${t.name} on ${s.name}`)));
  check(!left.length, "11. no test token is left on a sandbox map", left);
  check(snapshot(CAMPAIGN) === campaign0, "11. the campaign's cards are what they were (no file added, changed or touched)");
}
if (has("--cleanup")) { await cleanup(); done(); }

// the hidden login's page must run the deployed module files: reloaded only when it runs another build
if ((await f.ev("globalThis.MalusNemesis?.BUILD ?? null").catch(() => null)) !== N.BUILD) {
  await helper({ action: "nemesis", op: "list" });      // the DM Helper loads nemesis.js on its first call
  if ((await f.ev("globalThis.MalusNemesis?.BUILD ?? null").catch(() => null)) !== N.BUILD) {
    let was = null;
    try { was = await f.ev("performance.timeOrigin", 5000); } catch {}
    try { await f.ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
    let back = false;
    for (const end = Date.now() + 90000; Date.now() < end && !back;) {
      await sleep(1500);
      const p = await f.findGamePage().catch(() => ({}));
      if (!p?.page) continue;
      try {
        const r = await f.evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
        if (!r || r.origin === was || !r.ready) continue;
        f.page = p.page;
        f.ev = (expr, ms = 20000) => f.evaluate(p.page, expr, ms);
        back = true;
      } catch {}
    }
    if (!back) { fail("0. the hidden Claude login came back after a reload (run node tools/start-foundry.mjs, then this again)"); done(); }
    await sleep(8000);
    await helper({ action: "nemesis", op: "list" });
  }
}
const build = await f.ev("globalThis.MalusNemesis?.BUILD ?? null").catch(() => null);
const first = await helper({ action: "nemesis", op: "list" });
check(build === N.BUILD && /^(No nemesis yet|Nemeses \()/.test(first), `0. the DM Helper has the nemesis action and this login runs ${N.BUILD}`, { build, first: first.slice(0, 300) });
const probe = await get(`/nemeses?mode=${MODE}&text=nobody`).catch((e) => ({ error: String(e?.message ?? e) }));
check(probe?.ok === true && "block" in probe, "0. the bridge runs this build (GET /nemeses answers): else restart it", probe);
if (build !== N.BUILD || probe?.ok !== true) done();
if (testCards().length || ((await record("sandbox")).list ?? []).some((r) => /^Zz |^Gorfang/.test(r.name))) {
  info("0. pieces left from an earlier run: cleaning up first");
  await cleanup();
}
const camp0 = await record("campaign");
const chatIds = () => inPage(() => game.messages.contents.map((m) => m.id));
const chat0 = await chatIds();
// the calendar's own weather line on a new day is not the build's
const newChat = async () => (await inPage((old) => game.messages.contents.filter((m) => !old.includes(m.id))
  .map((m) => ({ id: m.id, text: String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 200) })), chat0))
  .filter((m) => !/^\s*-?\d+°[FC] - /.test(m.text));
// the sandbox hub active, so the helper's clock is the sandbox's
const hub = await inPage(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const h = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  if (!h) return null;
  if (game.scenes.active?.id !== h.id) { await h.activate(); await sleep(4000); }
  return { id: h.id, name: h.name };
}, null, 60000);
if (!hub) { fail("0. the sandbox hub is there (run the Sandbox setup first)"); done(); }

// ---------- 1. the probe ----------
const tables = await inPage(() => game.tables.contents.filter((t) => /^orc-goblin-(nemesis-traits|animosity)$/.test(t.flags?.wfrp4e?.key ?? ""))
  .map((t) => ({ id: t.id, name: t.name, key: t.flags.wfrp4e.key, column: t.flags.wfrp4e.column ?? "",
    results: t.results.contents.map((r) => ({ id: r.id, lo: r.range?.[0], hi: r.range?.[1], html: r.description || r.text || r.name || "" })) })));
const found = E.findTables(tables);
const cols = Object.fromEntries(E.COLUMNS.map((c) => [c, found[c] ? E.traitsOf(found[c]) : []]));
for (const c of E.COLUMNS) info(`1. ${E.TITLE[c]}: table ${found[c]?.id ?? "NOT FOUND"} "${found[c]?.name ?? ""}" column flag "${found[c]?.column ?? ""}", ${cols[c].length} entries: ${cols[c].map((t) => t.name).join(", ")}`);
check(E.COLUMNS.every((c) => found[c] && cols[c].length >= 6 && cols[c].every((t) => t.name && t.name.length < 40)),
  "1. the three trait tables are found by key and column, each with its entries and a name that parses", E.COLUMNS.map((c) => [c, found[c]?.id ?? null, cols[c].length]));
check(new Set(E.COLUMNS.map((c) => found[c]?.id)).size === 3, "1. three different tables", E.COLUMNS.map((c) => found[c]?.id));
const ani = tables.filter((t) => E.isAnimosityTable(t));
check(ani.length === 1 && ani[0].results.length >= 6, "1. the Animosity table is found by its key", ani.map((t) => [t.name, t.results.length]));
if (!E.COLUMNS.every((c) => found[c])) { if (!has("--keep")) await cleanup(); done(); }
const at = (c, roll) => cols[c].find((t) => roll >= t.lo && roll <= t.hi)?.name ?? null;

// ---------- 2. make: a leader with a sheet and a card ----------
fs.writeFileSync(path.join(CARDS, `${ONE}.md`), `---\nname: ${A}\naliases: [${ALIAS}]\nrole: an Orc boss (PC step test)\nplace: the hub\nstatus: alive\n` +
  `met: false\nsource: improvised ${TODAY} (PC step)\nseen_as: Zz Scarred Orc\nseen_token:\ntoken:\nrolled:\n---\n## Wants\n- To be tested.\n\n## Players know\nNothing yet.\n`);
const orc = await inPage(async ({ hub, as, slug }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const h = game.scenes.get(hub);
  let t = h.tokens.find((x) => x.name === as);
  const said = t ? "" : String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: h.name,
    who: [{ name: "Orc", as, card: slug, at: "centre", hidden: false, side: "hostile" }] } }));
  for (let i = 0; i < 20 && !(t = h.tokens.find((x) => x.name === as)); i++) await sleep(250);
  if (!t) return { error: said };
  return { id: t.id, actor: t.actor?.name ?? null, base: game.actors.get(t.actorId)?.name ?? null, link: !!t.actorLink, card: t.flags?.world?.malusLook?.card ?? null, fel: t.actor?.system?.characteristics?.fel?.bonus ?? null, notes: String(t.actor?.system?.details?.gmnotes?.value ?? "") };
}, { hub: hub.id, as: "Zz Scarred Orc", slug: ONE }, 120000).catch((e) => ({ error: String(e?.message ?? e) }));
if (orc.error) fail("2. an Orc from an owned book's stat block stands on the hub", orc);
else info(`2. the Orc: ${JSON.stringify({ ...orc, notes: orc.notes.length })}`);
const mk = await helperDice({ action: "nemesis", op: "make", name: A, aliases: [ALIAS], card: ONE, ...(orc.base ? { actor: orc.base } : {}) }, [3, 5, 7]);
info(`2. ${mk.said.replace(/\n/g, " | ")}`);
const rA = await rec(A);
check(/^Nemesis made: /.test(mk.said) && names(rA).length === 3, "2. make gave three traits, one a column", names(rA));
const rolls = Object.fromEntries(E.COLUMNS.map((c) => [c, rA?.traits?.[c]?.[0]?.roll]));
check(mk.unused === 0 && rolls.cunning === 3 && rolls.brutality === 5 && rolls.ambition === 7, "2. the set dice were the rolls (3, 5, 7), kept in the record", { rolls, unused: mk.unused });
check(E.COLUMNS.every((c) => rA?.traits?.[c]?.[0]?.name === at(c, rolls[c])), "2. each trait is the entry its roll falls on in its own table", E.COLUMNS.map((c) => [rA?.traits?.[c]?.[0]?.name, at(c, rolls[c])]));
check((await newChat()).length === 0, "2. nothing was posted to chat", await newChat());
const sand = await record("sandbox");
check(sand.journal && sand.open.length === 0, "2. no player can open the journal that holds the record", sand.open);
const getA = await helper({ action: "nemesis", op: "get", name: A });
check(E.COLUMNS.every((c) => getA.includes(`${E.TITLE[c]} (rolled ${rolls[c]})`)) && !/could not be read/.test(getA), "2. get gives each trait with its roll and the book's words from the world's table", getA.slice(0, 600));
const again = await helper({ action: "nemesis", op: "make", name: A });
check(/^Refused/.test(again) && ((await record("sandbox")).list ?? []).length === 1, "2. a second make for him is refused", again.slice(0, 200));
if (!orc.error) {
  const now = await inPage((id) => String(game.scenes.active.tokens.get(id)?.actor?.system?.details?.gmnotes?.value ?? ""), orc.id);
  check(now === orc.notes, "2. the stat block was not written");
}

// ---------- 3. a Warlord: two rolls a column, none twice ----------
const mk2 = await helperDice({ action: "nemesis", op: "make", name: B, rolls: 2 }, [4, 4, 4, 9, 2, 2, 2, 6, 1, 10]);
const rB = await rec(B);
info(`3. ${mk2.said.split("\n").slice(1, 3).join(" | ")}`);
check(names(rB).length === 6 && E.COLUMNS.every((c) => new Set(rB.traits[c].map((t) => t.name)).size === 2), "3. rolls: 2 gave six traits, no trait twice in a column (the doubles were rolled again)", names(rB));

// ---------- 4. a book leader, and a wrong name ----------
const GORFANG = { cunning: ["Preferred Enemy", "Fortifier"], brutality: ["Sadistic", "Besieger", "Horror"], ambition: ["Complacency", "Revenge"] };   // Tribes' own list
const mk3 = await helperDice({ action: "nemesis", op: "make", name: G, traits: GORFANG, source: "Tribes and Tribulations, Orc and Goblin Nemeses" }, []);
const rG = await rec(G);
info(`4. ${mk3.said.split("\n").slice(0, 3).join(" | ")}`);
check(rG && E.COLUMNS.every((c) => rG.traits[c].map((t) => t.name).join() === GORFANG[c].join() && rG.traits[c].every((t) => t.how === "book")) && /nothing was rolled/.test(mk3.said),
  "4. Gorfang keeps the book's list, nothing rolled", { said: mk3.said.slice(0, 300), traits: names(rG) });
const bad = await helper({ action: "nemesis", op: "make", name: BAD, traits: { cunning: ["Zz No Such Trait"] }, source: "PC step" });
check(/^Refused/.test(bad) && !(await rec(BAD)), "4. a trait name the table does not have is refused, nothing made", bad.slice(0, 300));

// ---------- 5. the asset ----------
const need = E.needsAsset(rA ?? { traits: {} });
const list0 = await helper({ action: "nemesis", op: "list" });
if (!need.length) {
  info(`5. ${A}'s Cunning trait (${rA?.traits?.cunning?.[0]?.name}) brings no asset: the asset op is checked on its refusal only`);
  const no = await helper({ action: "nemesis", op: "asset", name: A, trait: rA?.traits?.cunning?.[0]?.name, asset: "a test", source: "PC step" });
  check(!/Noted/.test(no), "5. asset is refused for a trait that brings none", no.slice(0, 200));
} else {
  const lineOf = (text) => text.split("\n").find((l) => l.includes(A)) ?? "";
  check(/asset/i.test(lineOf(list0)), "5. list says the asset is still to do", lineOf(list0));
  const as = await helper({ action: "nemesis", op: "asset", name: A, trait: need[0].name, asset: "a test asset (PC step)", source: "PC step, no book" });
  const list1 = await helper({ action: "nemesis", op: "list" });
  check(/Noted/.test(as) && !/asset/i.test(lineOf(list1)), "5. after asset, list has nothing still to do for that trait", { as: as.slice(0, 200), line: lineOf(list1) });
}

{ // both ways whatever the dice gave: Gorfang's Fortifier takes an asset, and list then asks for one fewer
  const as = await helper({ action: "nemesis", op: "asset", name: G, trait: "Fortifier", asset: "a test asset (PC step)", source: "PC step, no book" });
  const line = (await helper({ action: "nemesis", op: "list" })).split("\n").find((l) => l.includes(G)) ?? "";
  check(/Noted/.test(as) && E.needsAsset((await rec(G)) ?? { traits: {} }).map((t) => t.name).join() === "Preferred Enemy", "5. an asset for a trait that brings one is noted (Gorfang's Fortifier), and only the other is still to do", { as: as.slice(0, 200), line });
}

// ---------- 6. the Ambition's clock and Luck ----------
const step = (n) => ({ text: `Zz step ${n}`, trace: `zz trace ${n}` });
const five = await helper({ action: "offstage", op: "add", nemesis: B, name: "Zz Probe Ambition", goal: "to be tested", source: "made up", pace: "every", every: 1, steps: [1, 2, 3, 4, 5].map(step) });
check(/^Refused/.test(five), "6. a clock of five steps is refused for an Ambition", five.slice(0, 200));
const add = await helper({ action: "offstage", op: "add", nemesis: B, name: "Zz Probe Ambition", goal: "to be tested", source: "made up", pace: "every", every: 1, steps: [1, 2, 3].map(step) });
check(/^added/.test(add) && /Ambition/.test(add), "6. a clock of three steps is tied to him", add.slice(0, 300));
const p1 = await helper({ action: "pass", days: 1 });
info(`6. pass 1 day: ${p1.replace(/\n/g, " | ").slice(0, 500)}`);
check(/Zz step 1/.test(p1) && /Luck now 1 of 2/.test(p1) && (await rec(B))?.luck === 1, "6. the first step gives Luck 1, said in the pass answer", (await rec(B))?.luck);
const p2 = await helper({ action: "pass", days: 2 });
info(`6. pass 2 days: ${p2.replace(/\n/g, " | ").slice(0, 700)}`);
check(/Zz step 3/.test(p2) && /Luck stays at 2 of 2/.test(p2) && (await rec(B))?.luck === E.LUCK_NO_SHEET, `6. at the third step Luck stays at the maximum (${E.LUCK_NO_SHEET}, no sheet tied)`, (await rec(B))?.luck);

// ---------- 7. Brutality: a week free of Animosity ----------
const week = await inPage(() => { const c = globalThis.CALENDARIA?.api?.getActiveCalendar?.(); return c?.days?.values?.length ?? c?.weekdays?.length ?? null; }).catch(() => null);
const br = await helper({ action: "nemesis", op: "brutal", name: A, what: "a test act (PC step)" });
const m = /a week of (\d+) days/.exec(br);
info(`7. ${br.slice(0, 300)} (the calendar's week as read here: ${week ?? "not read"})`);
check(m && Number(m[1]) === 8, "7. brutal starts a week of 8 days (the Imperial week)", br.slice(0, 300));
const W = m ? Number(m[1]) : 8;
const calm = await rec(A);
const draw1 = await helperDice({ action: "table", name: ani[0]?.name }, [5]);
check(draw1.said.includes(`${A}'s forces`) && /free of Animosity/.test(draw1.said), "7. a draw on the Animosity table carries his line while the week runs", draw1.said.slice(0, 300));
check((await newChat()).length === 0, "7. still nothing in chat", await newChat());
const p3 = await helper({ action: "pass", days: W - 1 });
check(!/can squabble again/.test(p3) && E.calm(await rec(A), calm.calmUntil), "7. on the week's last day it still runs", p3.slice(0, 300));
const p4 = await helper({ action: "pass", days: 1 });
check(/can squabble again/.test(p4) && p4.includes(A), "7. the day after, pass says his forces can squabble again", p4.slice(0, 400));
const draw2 = await helperDice({ action: "table", name: ani[0]?.name }, [5]);
check(!/free of Animosity/.test(draw2.said), "7. the draw's line is gone", draw2.said.slice(0, 300));

// ---------- 8. the card and the bridge ----------
const c1 = card(ONE), lines = rolledLines(c1);
check(meta(c1, "rolled") === "nemesis" && lines.length === 1 && lines[0][0] === E.LABEL && names(rA).every((n) => lines[0][1].includes(n)),
  "8. the card says rolled: nemesis and has the one Rolled line with his trait names", { rolled: meta(c1, "rolled"), lines });
const g1 = await get(`/nemeses?mode=${MODE}&text=${encodeURIComponent(`What is ${A} doing?`)}`).catch((e) => ({ error: String(e?.message ?? e) }));
check(g1?.ok && (g1.list ?? []).some((x) => x.name === A) && String(g1.block ?? "").includes(names(rA)[0]), "8. the bridge hands his line when a prompt names him", g1?.block ?? g1);
const g2 = await get(`/nemeses?mode=${MODE}&text=${encodeURIComponent(`We track the ${ALIAS} to their camp.`)}`).catch((e) => ({ error: String(e?.message ?? e) }));
check(String(g2?.block ?? "").includes(A) && String(g2.block).includes(names(rA)[0]), "8. a prompt naming an alias brings it too", g2?.block ?? g2);
const g3 = await get(`/nemeses?mode=${MODE}&text=${encodeURIComponent("We order another round of ale.")}`).catch(() => ({}));
check(g3?.ok && !g3.block, "8. a prompt that names nobody brings nothing", g3?.block);
const g4 = await get(`/nemeses?mode=campaign&text=${encodeURIComponent(A)}`).catch(() => ({}));
check(g4?.ok && !(g4.list ?? []).some((x) => /^Zz /.test(x.name)) && !g4.block, "8. the campaign's side of the bridge knows nothing of him", g4);
const people = JSON.stringify(await get(`/people?mode=${MODE}`).catch(() => ({})));
check(!names(rA).some((n) => n.length >= 6 && people.includes(n)) && !/Nemesis traits/.test(people), "8. the people list players can read carries none of it", people.slice(0, 200));

// ---------- 9. his turn sheet in a fight ----------
if (!orc.error) {
  const ts = await inPage(async ({ hub, id }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const s = game.scenes.get(hub), td = s.tokens.get(id);
    const c = await Combat.create({ scene: s.id, active: true, flags: { world: { nemesisTest: true } } });
    try {
      await c.createEmbeddedDocuments("Combatant", [{ tokenId: td.id, sceneId: s.id, actorId: td.actorId }]);
      await c.startCombat();
      await sleep(800);
      // another Orc of the same stat block, with no card: not him
      await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: s.name,
        who: [{ name: "Orc", as: "Zz Plain Orc", at: "centre", hidden: false, side: "hostile" }] } });
      let o = null;
      for (let i = 0; i < 20 && !(o = s.tokens.find((x) => x.name === "Zz Plain Orc")); i++) await sleep(250);
      return { sheet: globalThis.MalusNPC.turnSheet(td), other: o ? globalThis.MalusNPC.turnSheet(o) : null };
    } finally { try { await c.delete(); } catch (e) {} }
  }, { hub: hub.id, id: orc.id }, 60000).catch((e) => ({ error: String(e?.message ?? e) }));
  info(`9. ${String(ts.sheet ?? ts.error).slice(-300)}`);
  check(String(ts.sheet ?? "").includes("Nemesis (Tribes): ") && names(rA).every((n) => ts.sheet.includes(n)) && /Luck 0/.test(ts.sheet), "9. his turn sheet carries the line: the trait names and his Luck", ts);
  check(ts.other && !/Nemesis/.test(ts.other), "9. another Orc of the same stat block, with no card, has no such line", ts.other?.slice(-200) ?? ts);
} else fail("9. his turn sheet in a fight (no Orc token to test with)");

// ---------- 10. the end ----------
const st0 = await helper({ action: "status" });
check(/Nemeses: /.test(st0) && st0.includes(B) && !names(rB).some((n) => st0.includes(n)), "10. status lists the living leaders, names and numbers only", (st0.split("\n").find((l) => /Nemeses: /.test(l)) ?? st0).slice(0, 300));
const en = await helper({ action: "nemesis", op: "end", name: A, status: "dead", why: "PC step" });
const st1 = await helper({ action: "status" });
check(/is dead/.test(en) && !(st1.split("\n").find((l) => /Nemeses: /.test(l)) ?? "").includes(A), "10. after end, status no longer lists him", en.slice(0, 200));
const add2 = await helper({ action: "offstage", op: "add", nemesis: G, name: "Zz Probe Ambition 2", goal: "to be tested", source: "made up", pace: "manual", steps: [1, 2, 3, 4].map(step) });
const en2 = await helper({ action: "nemesis", op: "end", name: G, status: "gone", why: "PC step" });
const ck = (await record("sandbox")).clocks.find((c) => c.name === "Zz Probe Ambition 2");
check(/^added/.test(add2) && ck?.paused === true && /paused/.test(en2), "10. end pauses his Ambition's clock", { add2: add2.slice(0, 120), en2: en2.slice(0, 200), paused: ck?.paused });

// ---------- 11. nothing reached the campaign; the clean-up ----------
const camp1 = await record("campaign");
check(JSON.stringify(camp1.list) === JSON.stringify(camp0.list) && !(camp1.list ?? []).some((r) => /^Zz |^Gorfang/.test(r.name)) && JSON.stringify(camp1.clocks) === JSON.stringify(camp0.clocks),
  "11. the campaign's DM Helper journal has no nemesis record and its clocks are what they were", camp1.list);
check((await newChat()).length === 0, "11. the whole run posted nothing to chat", await newChat());
if (has("--keep")) info("11. --keep: no clean-up (run this again with --cleanup)");
else await cleanup();
done();
