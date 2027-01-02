// Notes for the records (2026-11-26, brief project-files/briefs/do-lines.md "PC step, Build 2", issue #56): the real
// test, for the PC step. Run from the clone's top folder with no player in the game, after the deploy, a bridge restart
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window's reload
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale; watch.js posts the game date now):
//   node dm-kit/build-test/do-lines/test-notes.mjs              checks 1 to 5 (about 9 sandbox DM turns, 15 minutes)
//   node dm-kit/build-test/do-lines/test-notes.mjs --only 1,3   only those checks (0, the set-up, always runs)
//   node dm-kit/build-test/do-lines/test-notes.mjs --no-new     without starting a fresh sandbox conversation
//   node dm-kit/build-test/do-lines/test-notes.mjs --keep       no sandbox reset at the end
// It reloads the hidden Claude login first, so that page runs the deployed watch.js and do.js (--no-reload: not).
// Checks: 1 each block once through POST /do {text} (a note on a card, a log note, a ruling, a new card, a card that
// exists refused, a handout that parses and one that does not), read back from the sandbox's files; 2 the card's
// summary on the next prompt that names the NPC carries the note; 3 meet (a line) sets the card's met, token and
// seen_as; 4 a forced refresh: the handover names the card and folds a play-like note into its sections (and empties
// "Notes from play (to file)");
// 5 the DM in the loop, five scripted player lines that change the records: blocks, no Edit or Write call on a card,
// a handout or the sandbox log, and each block filed.
// What it changes: the sandbox only (its cards, handouts and log, a test stranger on the hub), then the sandbox reset
// puts them back; the sandbox conversation (a fresh one unless --no-new).
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { BRIDGE, KIT, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight, cast, play, usageLines, refreshStatus,
  nextRefresh } from "../fresh-conversation/lib.mjs";
import { dmTurns, doLog } from "./do-lib.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const ONLY = has("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const T0 = Date.now() / 1000;
const SB = path.join(KIT, "sandbox");
const CARDS = path.join(SB, "npcs"), HANDOUTS = path.join(SB, "handouts"), SLOG = path.join(SB, "sandbox-log.md");
const TEST_SLUG = "pc-step-tester";
const STRANGER = "Grey-cloaked stranger";
const NOTES_HEAD = "## Notes from play (to file)";
const read = (p) => { try { return fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n"); } catch { return null; } };
const card = (slug) => read(path.join(CARDS, `${slug}.md`));
const meta = (text, k) => new RegExp(`^${k}:[ \\t]*([^#\\n]*?)[ \\t]*(?:#.*)?$`, "m").exec(text ?? "")?.[1] ?? null;
// the bullets under a card's "Notes from play (to file)" (none when the section is empty or gone)
const notesOf = (text) => {
  const i = (text ?? "").indexOf(NOTES_HEAD);
  if (i < 0) return [];
  const rest = text.slice(i + NOTES_HEAD.length).split(/\n(?=#{1,2}\s)/)[0];
  return rest.split("\n").filter((l) => /^\s*-\s+/.test(l) && !/^\s*-\s+none\.?\s*$/i.test(l));   // ("- none": the DM's word for an emptied section)
};
const now = () => Date.now() / 1000;
const blocks = (text) => post("/do", { mode: MODE, text });
const show = (rs) => (rs?.results ?? []).map((r) => `${r.text} -> ${r.result}`);
async function until(fn, test, ms, step = 1000) {
  const t = Date.now();
  let v;
  while (Date.now() - t < ms) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v, s: (Date.now() - t) / 1000 };
    await sleep(step);
  }
  return { ok: false, v, s: ms / 1000 };
}
const idle = () => until(() => Promise.all([state(MODE, 999999), refreshStatus(MODE)]), (v) => v && !v[0].busy && !v[1].busy, 8 * 60000, 2000);
const RECORD_FILE = /[\\/](npcs|handouts)[\\/]|sandbox-log\.md$|campaign-log\.md$/i;
const recordEdits = (turns) => turns.flatMap((t) => t.requests.flatMap((r) => r.calls))
  .filter((c) => /^(Edit|Write|MultiEdit)$/.test(c.name) && RECORD_FILE.test(String(c.input?.file_path ?? "")));
const blockLog = (t) => doLog(t).filter((x) => x.mode === MODE && ["note", "card", "handout"].includes(x.form));

// ---------- 0. the set-up ----------
const { f, table } = await preflight();
// the hidden login's page must run the deployed module files (watch.js posts the game date, do.js runs meet)
if (!has("--no-reload")) {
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
  if (!back) { fail("0. the hidden Claude login came back after a reload"); done(); }
  await sleep(8000);                                    // its table hand starts asking for chores
  const dj = await f.ev(`import("/modules/malus-narrator/do.js").then((D) => typeof D.runLines).catch((e) => String(e))`, 30000);
  check(dj === "function", "0. the hidden Claude login was reloaded and runs do.js", dj);
}
const inPage = (fn, arg = null, ms = 60000) => f.ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
// a text with no block is refused with HTTP 400 and a why; post() throws on a 400 before it reads the body
const probe = await fetch(BRIDGE + "/do", { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ mode: MODE, text: "no block here" }), signal: AbortSignal.timeout(8000) })
  .then((r) => r.json()).catch((e) => ({ why: String(e?.message ?? e) }));
if (!/no \[note\]/.test(String(probe?.why ?? ""))) { fail("0. the bridge runs this build (POST /do takes text): restart it", probe); done(); }
pass("0. the bridge files notes (POST /do takes text)");
const { a: A } = cast(table);
if (!A) { fail("0. a login with a PC to stand in for a player (User Configuration)", table.party); done(); }
const others = fs.readdirSync(CARDS).filter((x) => x.endsWith(".md") && !x.startsWith("_") && x !== `${TEST_SLUG}.md` && x.toLowerCase() !== "readme.md");
const NPC = others.map((x) => ({ slug: x.slice(0, -3), name: meta(card(x.slice(0, -3)), "name") })).find((c) => c.name);
if (!NPC) { fail("0. the sandbox has an NPC card (sandbox/npcs)", others); done(); }
const date = await inPage(() => { try { const C = globalThis.CALENDARIA?.api; return `${C.formatDate(C.getCurrentDateTime())} IC`; } catch { return null; } });
info(`0. the sandbox card for checks 1 and 2: ${NPC.slug} (${NPC.name}); the game date: ${date ?? "no calendar"}`);
const say = (text, opts = {}) => play(text, { who: A.pc, user: A.user, userId: A.id, ...opts });

// ---------- 1. each block once ----------
if (want(1)) {
  const log0 = read(SLOG) ?? "";
  const cardText = `---\nname: Testy Tester\naliases: []\nrole: a PC step's test card\nplace: the hub\nstatus: alive\nmet: false\n` +
    `source: improvised ${new Date().toISOString().slice(0, 10)} (PC step)\nseen_as: ${STRANGER}\nseen_token:\ntoken:\n---\n` +
    `## Wants\n- To be tested.\n\n## Players know\nA stranger in a grey cloak.\n`;
  const rs = await blocks([
    `[note ${NPC.slug}]`, "PC step: promised a test that never happens. Why: the Build 2 check.", "[/note]",
    "[note log]", "PC step: a log note.", "[/note]",
    "[note ruling]", "PC step: a ruling note.", "[/note]",
    `[card ${TEST_SLUG}]`, cardText, "[/card]",
    `[card ${NPC.slug}]`, cardText, "[/card]",
    "[handout pc-step-note]", JSON.stringify({ title: "PC step note", text: "A scrap that says nothing." }), "[/handout]",
    "[handout pc-step-bad]", '{"title": "Bad", "for": ["all"],}', "[/handout]",
  ].join("\n"));
  const r = (rs?.results ?? []).map((x) => x.result);
  info(`1. ${show(rs).join(" | ")}`);
  check(r.length === 7 && r.slice(0, 4).every((x) => x === "ok") && /^failed: .*exists already: use a \[note/.test(r[4] ?? "")
    && r[5] === "ok" && /^failed: the handout's JSON does not parse/.test(r[6] ?? ""), "1. five blocks filed, an existing card and bad JSON refused", show(rs));
  const notes = notesOf(card(NPC.slug));
  check(notes.some((l) => /PC step: promised a test/.test(l)), `1. the note is at the end of ${NPC.slug}.md under "Notes from play (to file)"`, notes);
  check(!date || notes.some((l) => l.includes(date)), `1. it carries the game date (${date})`, notes);
  const log = read(SLOG) ?? "";
  check(log.startsWith(log0.trimEnd().split("\n## Notes")[0]) && /PC step: a log note\./.test(log) && /Ruling: PC step: a ruling note\./.test(log),
    "1. the log note and the ruling are under the sandbox log's Notes, nothing else changed", log.slice(-600));
  check(meta(card(TEST_SLUG), "name") === "Testy Tester", `1. the new card ${TEST_SLUG}.md was written`, card(TEST_SLUG)?.slice(0, 200));
  let h = null;
  try { h = JSON.parse(read(path.join(HANDOUTS, "pc-step-note.json"))); } catch {}
  check(h?.title === "PC step note" && !fs.existsSync(path.join(HANDOUTS, "pc-step-bad.json")), "1. the handout that parses was written, the other not", h);
  const recs = blockLog(T0).filter((x) => x.turn === "test");
  check(recs.length === 7, `1. do.log has a line for each block (${recs.length})`, recs.map((x) => x.line));
}

// ---------- 3. meet sets the card's lines ----------
if (want(3)) {
  if (!card(TEST_SLUG)) await blocks(`[card ${TEST_SLUG}]\n---\nname: Testy Tester\nmet: false\nseen_as: ${STRANGER}\ntoken:\n---\n## Wants\n- x\n[/card]`);
  const cast1 = await inPage(async ({ STRANGER, TEST_SLUG }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
    if (!hub) return { error: "no sandbox hub" };
    if (game.scenes.active?.id !== hub.id) { await hub.activate(); await sleep(4000); }
    let t = hub.tokens.find((x) => x.name === STRANGER);
    const said = t ? "" : String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: hub.name,
      who: [{ name: "Human", as: STRANGER, card: TEST_SLUG, at: "centre", hidden: false, side: "neutral" }] } }));
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === STRANGER)); i++) await sleep(250);
    return t ? { id: t.id, name: t.name, said } : { error: `no "${STRANGER}" on the hub: ${said}` };
  }, { STRANGER, TEST_SLUG }, 120000);
  if (cast1?.error) fail("3. the test stranger, tied to the test card, is on the hub", cast1);
  else {
    await sleep(6000);                                       // looks.js reads the new card from the bridge
    const rs = await post("/do", { mode: MODE, lines: [`> Do: Scene Maker meet {"who": "${STRANGER}"}`] });
    const res = rs?.results?.[0]?.result ?? "";
    info(`3. ${res}`);
    const c = card(TEST_SLUG);
    check(/^ok: code set sandbox\\npcs\\pc-step-tester\.md: met: true/.test(res), "3. the meet line answered what code set on the card", res);
    check(meta(c, "met") === "true" && (meta(c, "token") ?? "") !== "" && meta(c, "seen_as") === STRANGER,
      "3. the card says met: true, a token and seen_as by itself", { met: meta(c, "met"), token: meta(c, "token"), seen_as: meta(c, "seen_as") });
    await post("/do", { mode: MODE, lines: ['> Do: Scene Maker meet {"who": "Testy Tester", "known": false}'] });
  }
}

// ---------- the fresh conversation; 2: the summary carries the note ----------
if ([2, 4, 5].some(want) && !has("--no-new")) {
  await idle();
  await post("/new", { mode: MODE });
  await sleep(1500);
}
if (want(2)) {
  if (!notesOf(card(NPC.slug)).length) await blocks(`[note ${NPC.slug}]\nPC step: promised a test that never happens.\n[/note]`);
  await idle();
  const t = Date.now();
  const r = await say(`I look for ${NPC.name}.`);
  const turn = dmTurns(t).find((x) => x.prompt.includes(`I look for ${NPC.name}`));
  check(r.ok && turn && /Noted in play, to file: .*PC step: promised a test/.test(turn.prompt),
    `2. the prompt naming ${NPC.name} carries the card's newest note`, turn?.prompt?.slice(0, 2000));
}

// ---------- 5. the DM in the loop ----------
if (want(5)) {
  await idle();
  const t = now();
  const lines = [
    `(Test order) I promise ${NPC.name} that I will bring back a lost mule by sundown, and we shake on it.`,
    "(Test order) Rule on this for the record: is climbing a rain-slick wall Hard? Note it as a provisional ruling.",
    `(Test order) A new person: a pedlar woman called Hanna Kopp sells me a candle. Make her a card.`,
    `(Test order) ${NPC.name} hands me a folded note that reads "Meet at the mill at midnight." Give it to me as a handout.`,
    "(Test order) Note in the log that the ford to the east is flooded.",
  ];
  const said = [];
  for (const line of lines) {
    const r = await say(line);
    said.push({ line, ok: r.ok, text: r.text });
    await idle();
  }
  check(said.every((x) => x.ok), `5. the DM answered all ${lines.length} lines`, said.filter((x) => !x.ok));
  const turns = dmTurns(t * 1000);
  const bl = blockLog(t).filter((x) => x.turn !== "test");
  info(`5. the DM's blocks: ${bl.map((x) => `${x.line} -> ${x.result}`).join("; ") || "none"}`);
  check(bl.filter((x) => x.result === "ok").length >= 4, `5. the DM filed blocks for the records (${bl.length})`, bl.map((x) => x.line));
  check(bl.some((x) => x.form === "card" && x.result === "ok") && bl.some((x) => x.form === "handout" && x.result === "ok"),
    "5. a new card and a handout went by block", bl.map((x) => `${x.line} -> ${x.result}`));
  const ed = recordEdits(turns);
  check(ed.length === 0, "5. no Edit or Write call on a card, a handout or the log", ed.map((c) => `${c.name} ${c.input?.file_path}`));
  const hist = (await state(MODE, 0)).history.filter((e) => e.role === "dm" && e.t >= t);
  check(!hist.some((e) => /\[\/?(note|card|handout)\b/i.test(e.text ?? "")), "5. no block reached the panel's history", hist.map((e) => e.text));
  for (const x of said) info(`5. READ for Rule Zero: "${x.line}"\n${x.text}`);
}

// ---------- 4. a forced refresh folds the notes ----------
// A note that reads like play (the DM dropped an obvious "PC step: ..." note instead of folding it, 2026-11-26), and the
// fold must carry its gist into the card's own sections, not only empty "Notes from play (to file)".
const FOLD_NOTE = "Promised to keep two barrels of pickled herring in her cellar for Gundrik until the next market day. " +
  "Why: he paid three shillings in advance and said he would come back for them.";
const outsideNotes = (text) => {
  const i = (text ?? "").indexOf(NOTES_HEAD);
  if (i < 0) return text ?? "";
  const rest = text.slice(i + NOTES_HEAD.length), m = /\n(?=#{1,2}\s)/.exec(rest);
  return text.slice(0, i) + (m ? rest.slice(m.index) : "");
};
if (want(4)) {
  if (!want(2)) {                                      // a refresh needs a conversation: play one turn first
    await idle();
    await say(`I look for ${NPC.name}.`);
  }
  check(!/herring/i.test(outsideNotes(card(NPC.slug))), `4. ${NPC.slug}.md says nothing of herring before the note`, card(NPC.slug));
  const fr = await blocks(`[note ${NPC.slug}]\n${FOLD_NOTE}\n[/note]`);
  check(fr?.results?.[0]?.result === "ok", "4. the play-like note was filed", show(fr));
  await idle();
  const before = notesOf(card(NPC.slug)).length;
  const t = Date.now();
  const asked = await post("/refresh", { mode: MODE });
  check(asked.ok, "4. POST /refresh is taken", asked);
  const rec = await nextRefresh(t / 1000);
  check(rec?.ok, "4. the refresh went through", rec);
  const ho = dmTurns(t).find((x) => /\[Handover\. Nobody typed this/.test(x.prompt));
  check(ho && /Notes from play \(to file\)/.test(ho.prompt), "4. the handover prompt asks for the notes to be folded", ho?.prompt?.slice(0, 1500));
  check(ho && new RegExp(`notes to fold now: [^\\n]*${NPC.slug}\\.md`).test(ho.prompt),
    `4. the handover prompt names ${NPC.slug}.md as having notes to fold`, ho?.prompt?.slice(0, 1500));
  const now4 = card(NPC.slug), after = notesOf(now4);
  check(before > 0 && after.length === 0, `4. ${NPC.slug}.md's notes were emptied (${before} -> ${after.length})`, now4);
  check(/herring/i.test(outsideNotes(now4)), `4. the herring promise was folded into ${NPC.slug}.md's own sections`, now4);
}

// ---------- the end ----------
await idle();
if (!has("--keep")) {
  const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 240000)
    .catch((e) => `failed: ${e?.message ?? e}`);
  info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
}
// (the Rule Zero check's own reads, #127, are no DM turns: a run of 6 player lines had 12 to 15 of them on 2026-12-30)
const turns = usageLines(T0).filter((x) => x.mode === MODE && !/^(?:hand:|(?:rulezero|oldfacts)$)/.test(String(x.kind ?? "")));
info(`model turns in this run: ${turns.length} (${turns.map((x) => x.kind).join(", ")})`);
check(turns.length <= 20, "the run took at most twenty DM turns", turns.length);
done();
