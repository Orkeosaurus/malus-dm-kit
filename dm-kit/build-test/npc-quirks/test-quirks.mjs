// A rolled character for recurring NPCs (issue #96, brief project-files/briefs/npc-quirks.md, "How to check it
// worked"): the real test in Foundry, for the PC step. Run from the clone's top folder with no player in the game,
// after a world backup, after the push is in, the deploy (the DM Helper macro), the Gamemaster window's reload
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale) and a bridge restart
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/npc-quirks/test-quirks.mjs              checks 1 to 7 (two sandbox DM turns in check 6)
//   node dm-kit/build-test/npc-quirks/test-quirks.mjs --only 1,5   only those checks (0, the set-up, and 7 always run)
//   node dm-kit/build-test/npc-quirks/test-quirks.mjs --no-dm      without check 6's DM turns
//   node dm-kit/build-test/npc-quirks/test-quirks.mjs --keep       no clean-up at the end
//   node dm-kit/build-test/npc-quirks/test-quirks.mjs --cleanup    only the clean-up
// Checks, in the sandbox only:
//   1 an improvised [card] block says rolled: owed; the owed Do line (the one the bridge runs before a prompt) makes
//     it rolled: character with every Human line a real entry of its table; no chat card; nothing of it in what
//     players can read; the shared stat block is not written;
//   2 a Dwarf stranger with a prep card, met by name: the meet marks it owed, and it gets the Dwarf lines;
//   3 a book NPC's card, an Orc's card and an already-met person met again: none marked, none rolled;
//   4 a hireling's card carries the lines the hire rolled, with no new dice;
//   5 again draws one line, drop takes one off, none marks a card as not rolled;
//   6 the DM in the loop: a person the DM invents gets a card, the next prompt carries what code rolled;
//   7 the clean-up: the test's cards moved aside (to the temp folder, never deleted by this script), then the sandbox
//     reset; the campaign's cards are byte for byte what they were.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: it knows no adventure and no campaign.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BRIDGE, KIT, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, cast, play, refreshStatus }
  from "../fresh-conversation/lib.mjs";
import { dmTurns } from "../do-lines/do-lib.mjs";

const Q = await import(pathToFileURL(path.join(KIT, "voice", "foundry-module", "malus-narrator", "quirks.js")).href);
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const CARDS = path.join(KIT, "sandbox", "npcs"), CAMPAIGN = path.join(KIT, "npcs");
const PRE = "zz-quirk-";
const ONE = `${PRE}one`, TWO = `${PRE}two`, BOOK = `${PRE}book`, ORC = `${PRE}orc`, MET = `${PRE}met`, HIRE = `${PRE}hire`;
const DM_NAME = "Hanna Kopp";
const TODAY = new Date().toISOString().slice(0, 10);
const read = (p) => { try { return fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n"); } catch { return null; } };
const card = (slug) => read(path.join(CARDS, `${slug}.md`));
const meta = (text, k) => new RegExp(`^${k}:[ \\t]*([^#\\n]*?)[ \\t]*(?:#.*)?$`, "m").exec(text ?? "")?.[1] ?? null;
// the lines under a card's "## Rolled": [[label, text]]
const rolled = (text) => {
  const m = /(?:^|\n)## Rolled[ \t]*\n([\s\S]*?)(?=\n## |$)/.exec(text ?? "");      // no m flag: $ is the card's end
  return (m ? m[1] : "").split("\n").map((l) => /^\s*-\s+([^:]+):\s*(.+?)\s*$/.exec(l)).filter(Boolean).map((x) => [x[1], x[2]]);
};
const labels = (text) => rolled(text).map(([k]) => k);
const cardText = (o) => `---\nname: ${o.name}\naliases: []\nrole: ${o.role ?? "a pedlar (PC step test)"}\nplace: the hub\nstatus: alive\n` +
  `met: ${o.met ?? "false"}\nsource: ${o.source ?? `improvised ${TODAY} (PC step)`}\nseen_as: ${o.seen_as ?? ""}\nseen_token:\ntoken:\n---\n` +
  `## Wants\n- To be tested.\n\n## Players know\nSomeone a PC step made.\n`;
const blocks = (text) => post("/do", { mode: MODE, text });
const doLines = async (...lines) => ((await post("/do", { mode: MODE, lines }))?.results ?? []).map((r) => String(r.result ?? ""));
const owedLine = (slug) => `> Do: DM Helper quirks {"card": "${slug}", "owed": true}`;
async function until(fn, test, ms, step = 1000) {
  const t = Date.now();
  let v;
  while (Date.now() - t < ms) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v };
    await sleep(step);
  }
  return { ok: false, v };
}
const idle = () => until(() => Promise.all([state(MODE, 999999), refreshStatus(MODE)]), (v) => v && !v[0].busy && !v[1].busy, 8 * 60000, 2000);
const snapshot = (dir) => { try { return fs.readdirSync(dir).filter((x) => x.endsWith(".md")).sort().map((x) => `${x}:${fs.readFileSync(path.join(dir, x)).length}:${fs.statSync(path.join(dir, x)).mtimeMs}`).join("|"); } catch { return ""; } };
const testCards = () => { try { return fs.readdirSync(CARDS).filter((x) => x.startsWith(PRE) && x.endsWith(".md")); } catch { return []; } };
const dmCard = () => { try { return fs.readdirSync(CARDS).filter((x) => x.endsWith(".md") && !x.startsWith("_")).map((x) => x.slice(0, -3)).find((s) => meta(card(s), "name") === DM_NAME) ?? null; } catch { return null; } };

// ---------- 0. the set-up ----------
const { f, table } = await preflight();
const campaign0 = snapshot(CAMPAIGN);
const inPage = (fn, arg = null, ms = 60000) => f.ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 120000);

async function cleanup() {
  await idle();
  const mine = [...testCards()];
  const made = dmCard();
  if (made && !mine.includes(`${made}.md`)) mine.push(`${made}.md`);
  if (mine.length) {
    const aside = fs.mkdtempSync(path.join(os.tmpdir(), "malus-quirks-test-"));
    for (const x of mine) { try { fs.renameSync(path.join(CARDS, x), path.join(aside, x)); } catch (e) { try { fs.copyFileSync(path.join(CARDS, x), path.join(aside, x)); } catch {} } }
    info(`7. ${mine.length} test card(s) moved aside to ${aside}`);
  }
  const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 240000)
    .catch((e) => `failed: ${e?.message ?? e}`);
  info(`7. sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
  check(!/^failed|refused/i.test(rs), "7. the sandbox reset ran", rs.slice(0, 400));
  check(testCards().length === 0 && !dmCard(), "7. no test card is left in sandbox/npcs", testCards());
  const left = await inPage((names) => game.scenes.filter((s) => s.getFlag("world", "sandbox") || s.getFlag("world", "sandboxFixed"))
    .flatMap((s) => s.tokens.filter((t) => names.some((n) => t.name.startsWith(n))).map((t) => `${t.name} on ${s.name}`)), ["Zz "]);
  check(!left.length, "7. no test token is left on a sandbox map", left);
  check(snapshot(CAMPAIGN) === campaign0, "7. the campaign's cards are what they were (no file added, changed or touched)");
}
if (has("--cleanup")) { await cleanup(); done(); }

// the hidden login's page must run the deployed module files (quirks.js, do.js): reloaded only when it runs another
// build (a reload lost the login once, 2026-12-16; `node tools/start-foundry.mjs` brings it back)
if ((await f.ev("globalThis.MalusQuirks?.BUILD ?? null").catch(() => null)) !== Q.BUILD) {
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
  await sleep(8000);                                    // its table hand starts asking for chores
}
const usage = await helper({ action: "quirks" }).catch((e) => `failed: ${e?.message ?? e}`);
const build = await f.ev("globalThis.MalusQuirks?.BUILD ?? null");
check(/^quirks \{card: "<slug>"\} rolls a character/.test(usage) && build === Q.BUILD, `0. the DM Helper has the quirks action and this login runs ${Q.BUILD}`, { usage: usage.slice(0, 200), build });
const probe = await get(`/quirks?mode=${MODE}&card=${PRE}nobody`).catch((e) => ({ error: String(e?.message ?? e) }));
check(probe?.ok === true && probe.exists === false && /sandbox/.test(probe.rel ?? ""), "0. the bridge runs this build (GET /quirks answers for the sandbox): else restart it", probe);
if (build !== Q.BUILD || probe?.ok !== true) done();
if (testCards().length) { info(`0. test cards left from an earlier run: ${testCards().join(", ")}: cleaning up first`); await cleanup(); }
const { a: A } = cast(table);
const say = (text) => play(text, { who: A?.pc, user: A?.user, userId: A?.id });
const chatIds = () => inPage(() => game.messages.contents.map((m) => m.id));
const chat0 = new Set(await chatIds());
const newChat = async () => inPage((old) => game.messages.contents.filter((m) => !old.includes(m.id))
  .map((m) => ({ id: m.id, text: String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300), whisper: m.whisper?.length ?? 0 })), [...chat0]);

// A stranger on the hub, tied to a card: {id, actor} or {error}.
const stranger = (kind, as, slug) => inPage(async ({ kind, as, slug }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  if (!hub) return { error: "no sandbox hub" };
  if (game.scenes.active?.id !== hub.id) { await hub.activate(); await sleep(4000); }
  let t = hub.tokens.find((x) => x.name === as);
  const said = t ? "" : String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: hub.name,
    who: [{ name: kind, as, card: slug, at: "centre", hidden: false, side: "neutral" }] } }));
  for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === as)); i++) await sleep(250);
  if (!t) return { error: `no "${as}" on the hub: ${said}` };
  return { id: t.id, actor: t.actor?.name ?? null, species: t.actor?.system?.details?.species?.value ?? null, link: !!t.actorLink,
    card: t.flags?.world?.malusLook?.card ?? null, notes: String(t.actor?.system?.details?.gmnotes?.value ?? "").includes("Rolled (DM Helper") };
}, { kind, as, slug }, 120000);

// Is each rolled line a real entry of its table? In the page, with the module's own text rules: [{label, ok, table}].
const realEntries = (lines, species) => inPage(async ({ lines, species }) => {
  const M = await import("/modules/malus-narrator/quirks.js");
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return lines.map(([label, text]) => {
    const def = M.lineByKey(label);
    if (!def) return { label, ok: false, why: "no such line" };
    const name = typeof def.table === "function" ? def.table(species) : def.table;
    const tables = game.tables.filter((t) => t.name === name);
    const bare = text.replace(/\s*\((?:Up in Arms|Core|GM Screen)[^()]*\)\s*$/, "").replace(/\s*\(roll \d+\)\s*$/, "").replace(/, from [^,]+$/, "");
    const ok = tables.some((t) => t.results.some((r) => {
      const e = M.entryText(r, def).replace(/\[\[(?:\/r(?:oll)?\s+)?([^\]]+)\]\](?:\{[^}]*\})?/g, "$1");
      return new RegExp("^" + esc(e).replace(/\b\d*d\d+(?:\s*[+-]\s*\d+)?\b/g, "-?\\d+") + "$", "i").test(bare);
    }));
    return { label, ok, table: name, tables: tables.length, bare };
  });
}, { lines, species }, 60000);
const HUMAN = ["Trait", "Motivation", "Ambition", "Quirk", "Looks", "Manner", "Status", "Eyes", "Hair", "Dooming"];
const DWARF = ["Trait", "Motivation", "Ambition", "Quirk", "Looks", "Manner", "Status", "Eyes", "Hair", "Feature", "From"];

// ---------- 1. an improvised card is marked, rolled, and stays hidden ----------
if (want(1)) {
  const rs = await blocks(`[card ${ONE}]\n${cardText({ name: "Zz Anselm Probe", seen_as: "Zz Grey-cloaked stranger" })}\n[/card]`);
  check(rs?.results?.[0]?.result === "ok" && meta(card(ONE), "rolled") === "owed", "1. an improvised [card] block is filed and says rolled: owed", { rs: rs?.results, rolled: meta(card(ONE), "rolled") });
  const st = await stranger("Human", "Zz Grey-cloaked stranger", ONE);
  if (st.error) fail("1. a Human stranger tied to the card is on the hub", st);
  else {
    info(`1. the stranger: ${JSON.stringify(st)}`);
    const [res] = await doLines(owedLine(ONE));
    check(/^ok/.test(res), "1. the owed Do line ran in the table's window", res);
    const c = card(ONE), got = rolled(c);
    check(meta(c, "rolled") === "character", "1. the card says rolled: character", meta(c, "rolled"));
    check(labels(c).join() === HUMAN.join(), "1. the card has the ten Human lines under ## Rolled, in order", labels(c));
    const real = await realEntries(got, "Human");
    check(real.length === 10 && real.every((x) => x.ok), "1. every line is a real entry of its own table", real.filter((x) => !x.ok));
    for (const [k, v] of got) info(`1.   ${k}: ${v}`);
    const fresh = await newChat();
    check(fresh.length === 0, "1. nothing was posted to chat", fresh);
    const long = got.map(([, v]) => v.replace(/\s*\([^()]*\)\s*$/, "")).filter((v) => v.length >= 14);
    const people = JSON.stringify(await get(`/people?mode=${MODE}`).catch(() => ({})));
    const journals = await inPage(() => game.journal.filter((j) => /people you've met/i.test(j.name)).map((j) => j.name + " " + j.pages.map((p) => String(p.text?.content ?? "")).join(" ")).join(" "));
    check(!long.some((v) => people.includes(v) || journals.includes(v)) && !/Rolled/.test(people), "1. what players can read (the people list, People you've met) carries none of it", long.filter((v) => people.includes(v) || journals.includes(v)));
    const after = await stranger("Human", "Zz Grey-cloaked stranger", ONE);
    check(!after.notes, "1. the stat block the token shares was not written", after);
    const again = (await doLines(owedLine(ONE)))[0];
    check(labels(card(ONE)).join() === HUMAN.join() && JSON.stringify(rolled(card(ONE))) === JSON.stringify(got), "1. a second owed call rolls nothing more (one roll set per NPC)", again);
  }
}

// ---------- 2. a Dwarf, by the meet route ----------
if (want(2)) {
  fs.writeFileSync(path.join(CARDS, `${TWO}.md`), cardText({ name: "Zz Borri Probe", seen_as: "Zz Soot-bearded stranger" }));
  check(!meta(card(TWO), "rolled"), "2. a prep card written by hand has no rolled line", meta(card(TWO), "rolled"));
  const st = await stranger("Dwarf", "Zz Soot-bearded stranger", TWO);
  if (st.error) fail("2. a Dwarf stranger tied to the card is on the hub", st);
  else {
    info(`2. the stranger: ${JSON.stringify(st)}`);
    await sleep(6000);                                   // looks.js reads the new card from the bridge
    const [met] = await doLines('> Do: Scene Maker meet {"who": "Zz Soot-bearded stranger"}');
    info(`2. ${met}`);
    check(meta(card(TWO), "met") === "true" && meta(card(TWO), "rolled") === "owed", "2. the meet set met: true and rolled: owed", { met: meta(card(TWO), "met"), rolled: meta(card(TWO), "rolled") });
    const [res] = await doLines(owedLine(TWO));
    const c = card(TWO), got = rolled(c);
    check(/^ok/.test(res) && meta(c, "rolled") === "character" && labels(c).join() === DWARF.join(), "2. the card has the Dwarf lines (Feature and From, no Dooming)", { res, rolled: meta(c, "rolled"), labels: labels(c) });
    const real = await realEntries(got, "Dwarf");
    check(real.length && real.every((x) => x.ok), "2. every line is a real entry of its own table", real.filter((x) => !x.ok));
    check(!got.some(([k, v]) => k === "Looks" && /mistaken for an? dwarf/i.test(v)), "2. a Dwarf is not mistaken for a Dwarf", got.find(([k]) => k === "Looks"));
    for (const [k, v] of got) info(`2.   ${k}: ${v}`);
  }
}

// ---------- 3. who is never rolled ----------
if (want(3)) {
  const rs = await blocks([
    `[card ${BOOK}]`, cardText({ name: "Zz Book Probe", source: "Rough Nights & Hard Days p. 10 (PC step test)" }), "[/card]",
    `[card ${ORC}]`, cardText({ name: "Zz Gruk Probe", role: "Orc boss (PC step test)" }), "[/card]",
  ].join("\n"));
  check((rs?.results ?? []).every((x) => x.result === "ok") && !meta(card(BOOK), "rolled") && !meta(card(ORC), "rolled"),
    "3. a book NPC's card and an Orc's card are not marked", { rs: rs?.results, book: meta(card(BOOK), "rolled"), orc: meta(card(ORC), "rolled") });
  const orc = await helper({ action: "quirks", card: ORC });
  check(/^Refused: .*nothing changed/.test(orc) && !meta(card(ORC), "rolled") && !rolled(card(ORC)).length, "3. the Orc is refused by the action too, and its card is free for the nemesis traits", orc);
  fs.writeFileSync(path.join(CARDS, `${MET}.md`), cardText({ name: "Zz Known Probe", met: "true", seen_as: "Zz Known Probe" }));
  const st = await stranger("Human", "Zz Known Probe", MET);
  if (st.error) fail("3. someone already met is on the hub", st);
  else {
    await sleep(6000);
    const [met] = await doLines('> Do: Scene Maker meet {"who": "Zz Known Probe"}');
    info(`3. ${met}`);
    check(!meta(card(MET), "rolled") && !rolled(card(MET)).length, "3. someone already in play, met again, is left alone", meta(card(MET), "rolled"));
  }
  const owed = await doLines(owedLine(BOOK));
  check(!meta(card(BOOK), "rolled") && !rolled(card(BOOK)).length, "3. an owed call on a card that is not owed rolls nothing", owed);
}

// ---------- 4. a hireling keeps what the hire rolled ----------
if (want(4)) {
  const place = `Zz Probe Market ${Date.now().toString(36)}`;
  const listed = await helper({ action: "place", name: place, size: "city" });
  const rec = await inPage((place) => {
    for (const j of game.journal) for (const p of j.pages) {
      const r = p.getFlag("world", "dmHelper");
      if (r?.hirelings?.length && p.name === place) return r.hirelings[0];
    }
    return null;
  }, place);
  if (!rec) fail("4. a city has someone for hire", listed.slice(0, 400));
  else {
    info(`4. the hire record: ${rec.name} (${rec.profile}); no actor is built, the record is what the card copies`);
    const rs = await blocks(`[card ${HIRE}]\n${cardText({ name: rec.name, role: `${rec.profile ?? "hireling"} (PC step test)` })}\n[/card]`);
    check(rs?.results?.[0]?.result === "ok" && meta(card(HIRE), "rolled") === "owed", "4. the hireling's card is filed and owed", rs?.results);
    const dice0 = (await chatIds()).length;
    const [res] = await doLines(owedLine(HIRE));
    const c = card(HIRE), got = Object.fromEntries(rolled(c));
    check(/^ok/.test(res) && meta(c, "rolled") === "hireling", "4. the card says rolled: hireling", { res, rolled: meta(c, "rolled") });
    const first = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().split(/[.!?](?:\s|$)/)[0];
    check(got.Looks && first(rec.physical).startsWith(got.Looks.replace(/\s*\(roll \d+\)$/, "").slice(0, 30)) && !["Trait", "Motivation", "Dooming"].some((k) => k in got),
      "4. its lines are the hire's own (Template, Looks, Work ethic, Manner), with no new roll", { card: got, hire: { physical: rec.physical, personality: rec.personality, template: rec.template } });
    check((await chatIds()).length === dice0, "4. nothing was posted to chat", (await newChat()).slice(-2));
  }
}

// ---------- 5. again, drop, none ----------
if (want(5)) {
  if (meta(card(ONE), "rolled") !== "character") fail("5. check 1's card is there (run check 1 with this one)", meta(card(ONE), "rolled"));
  else {
    const before = Object.fromEntries(rolled(card(ONE)));
    const again = await helper({ action: "quirks", card: ONE, again: "looks" });
    let now = Object.fromEntries(rolled(card(ONE)));
    info(`5. ${again.split("\n")[0].slice(0, 300)}`);
    check(/^Drawn again/.test(again) && now.Looks && Object.keys(before).every((k) => k === "Looks" || now[k] === before[k]) && Object.keys(now).length === Object.keys(before).length,
      "5. again drew the Looks line and no other line changed", { before, now });
    check(now.Looks !== before.Looks || /unremarkable/i.test(now.Looks), "5. the new Looks line is not the old one", now.Looks);
    const real = await realEntries([["Looks", now.Looks]], "Human");
    check(real[0]?.ok, "5. the new Looks line is a real entry of Physical Quirks", real);
    const drop = await helper({ action: "quirks", card: ONE, drop: "hair" });
    const after = Object.fromEntries(rolled(card(ONE)));
    check(/^Dropped/.test(drop) && !("Hair" in after) && Object.keys(after).length === Object.keys(now).length - 1 && Object.keys(after).every((k) => after[k] === now[k]),
      "5. drop took the Hair line off and nothing else", { drop: drop.slice(0, 200), after });
    const none = await helper({ action: "quirks", card: ONE, none: true });
    check(/^Refused: .*nothing changed/.test(none) && meta(card(ONE), "rolled") === "character", "5. none is refused on a card that has a roll", none);
  }
  const slug = `${PRE}none`;
  fs.writeFileSync(path.join(CARDS, `${slug}.md`), cardText({ name: "Zz Nobody Probe", source: "prep (PC step test)" }));
  const none = await helper({ action: "quirks", card: slug, none: true });
  check(meta(card(slug), "rolled") === "none" && !rolled(card(slug)).length, "5. none marks a card with no roll as rolled: none", none);
  const refused = await helper({ action: "quirks", card: slug });
  check(/^Refused: .*already has a roll/.test(refused), "5. a card marked none is not rolled afterwards", refused);
  check((await newChat()).length === 0, "5. nothing was posted to chat by any of it", await newChat());
}

// ---------- 6. the DM in the loop ----------
if (want(6) && !has("--no-dm")) {
  if (!A) fail("6. a login with a PC to stand in for a player (User Configuration)", table.party);
  else {
    await idle();
    await post("/new", { mode: MODE });
    await sleep(1500);
    const t = Date.now();
    const r1 = await say(`(Test order) A new person: a pedlar woman called ${DM_NAME} sells me a candle. Make her a card.`);
    await idle();
    const slug = dmCard();
    check(r1.ok && slug, `6. the DM made a card for ${DM_NAME}`, { ok: r1.ok, why: r1.why, text: r1.text?.slice(0, 400) });
    if (slug) {
      info(`6. the card: sandbox/npcs/${slug}.md, rolled: ${meta(card(slug), "rolled") || "blank"} after the first turn`);
      // a card the DM wrote with the Write tool is marked by the pass before the next prompt, a [card] block at once
      check(["owed", "character"].includes(meta(card(slug), "rolled")) || meta(card(slug), "rolled") === "", "6. the DM's new card is marked, or has the blank line the pass marks", meta(card(slug), "rolled"));
      const r2 = await say(`(Test order) I ask ${DM_NAME} which road she came in by.`);
      await idle();
      const c = card(slug), got = rolled(c);
      check(r2.ok && meta(c, "rolled") === "character" && got.length >= 7, "6. by the next prompt the card has its rolled character", { ok: r2.ok, rolled: meta(c, "rolled"), lines: got.length });
      const turns = dmTurns(t);
      const told = turns.find((x) => new RegExp(`Rolled by code for ${DM_NAME}`).test(x.prompt));
      check(!!told, "6. a prompt told the DM what code rolled, in one hidden line", turns.map((x) => x.prompt.slice(0, 200)));
      const real = await realEntries(got, got.some(([k]) => k === "Feature") ? "Dwarf" : got.some(([k]) => k === "Dooming") ? "Human" : null);
      check(real.every((x) => x.ok), "6. every line is a real entry of its own table", real.filter((x) => !x.ok));
      const hist = (await state(MODE, 0)).history.filter((e) => e.t >= t / 1000);
      check(!hist.some((e) => e.role !== "prompt" && /Rolled by code|## Rolled|rolled: (owed|character)/.test(e.text ?? "")), "6. nothing of the roll's bookkeeping reached the panel's history",
        hist.filter((e) => /Rolled by code|## Rolled/.test(e.text ?? "")).map((e) => `${e.role}: ${e.text.slice(0, 200)}`));
      const fresh = (await newChat()).filter((m) => /Rolled by code|Dooming|Character Trait|Physical Quirks/i.test(m.text));
      check(!fresh.length, "6. no table card or roll line is in the chat", fresh);
      for (const [k, v] of got) info(`6.   ${k}: ${v}`);
      info(`6. READ (the DM's two replies; a rolled line may show only as something seen or said in the story):\n${r1.text}\n---\n${r2.text}`);
    }
  }
}

// ---------- 7. the clean-up ----------
if (!has("--keep")) await cleanup();
else check(snapshot(CAMPAIGN) === campaign0, "7. the campaign's cards are what they were (kept: no clean-up)");
done();
