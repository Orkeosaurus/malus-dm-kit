// How each people and trade talks (issue #206 Build 1, brief project-files/briefs/npc-speech.md, "How to check it worked"):
// the real test in Foundry, for the PC step. Run from the clone's top folder with no player in the game, after the push is
// in, every Gamemaster window reloaded (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/npc-speech/test-speech.mjs             all checks, then the clean-up and the sandbox reset
//   node dm-kit/build-test/npc-speech/test-speech.mjs --keep      the same, without the reset at the end
//   node dm-kit/build-test/npc-speech/test-speech.mjs --no-fight  without the fight of check 5
//   node dm-kit/build-test/npc-speech/test-speech.mjs --no-dm     checks 0 and 1 only: no DM turn at all
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge.
// In the sandbox only. Six strangers are cast beside one player's copy (Orc boss, Goblin, Dwarf, High Elf, Halfling, a
// human thief), and the copy's player asks each the same thing: one real DM turn each with the switch on, and once more
// with it off. Names are taken off the strangers' lines and a fresh Claude, given only the list of peoples, says who
// spoke (panel/tests/run_speech_judge.py). Then a cultist who poses as an innkeeper (a card written into sandbox\npcs
// and taken away again), and a fight with the Goblin, where the foes' spoken lines are counted by Round.
// About 16 DM turns and a short fight. It prints every line it judged, to be read as it is.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install, player } from "../fight-engine/fight-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(HERE, "..", "..");
const BUILD = /build: "(in-view [^"]+)"/.exec(fs.readFileSync(path.join(KIT, "voice/foundry-module/malus-narrator/view.js"), "utf8"))[1];
const KEEP = process.argv.includes("--keep"), NO_DM = process.argv.includes("--no-dm"), NO_FIGHT = NO_DM || process.argv.includes("--no-fight");
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial";
const OUT = path.join(KIT, "panel", "logs", "speech-test");
const CARD = path.join(KIT, "sandbox", "npcs", "hedda-brandt.md");
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const get = async (p) => (await fetch(BRIDGE + p, { signal: AbortSignal.timeout(15000) })).json();
const post = async (p, body) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) })).json();
const speech = () => get(`/speech?mode=${MODE}`);
const waitFor = async (fn, ms = 20000, step = 700) => { let v; for (const end = Date.now() + ms; Date.now() < end;) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); } return v; };
const busy = async () => !!(await get(`/state?mode=${MODE}&since=999999`)).busy;
const quiet = (ms = 240000) => waitFor(async () => { if (await busy()) return false; await sleep(2500); return !(await busy()); }, ms, 2000);

// the six strangers: the bestiary's own sheet, the name its token shows, the entry code should hand, and the judge's word
const SIX = [
  { sheet: "Orc", as: "Orc Boss", slug: "orc-boss", who: "Orc boss" },
  { sheet: "Goblin", as: "Goblin", slug: "goblin", who: "Goblin" },
  { sheet: "Dwarf", as: "Dwarf", slug: "dwarf", who: "Dwarf" },
  { sheet: "Elf", as: "High Elf", slug: "high-elf", who: "High Elf" },
  { sheet: "Halfling", as: "Halfling", slug: "halfling", who: "Halfling" },
  { sheet: "Human", as: "Thief", slug: "thief", who: "Human thief" },
];
const INN = "Innkeeper";
const CARD_TEXT = `---
name: Hedda Brandt
aliases: [${INN}]
role: innkeeper, secretly a cultist
place: the sandbox hub
status: alive
met: false
source: the speech build's PC test (#206), taken away when it ends
seen_as: ${INN}
rolled: none
---
## Wants
- To be taken for an innkeeper and nothing else
## Secrets
- She is a cultist. Nobody at the table knows, and nothing in this scene shows it.
`;
// the words spoken in a reply: every quoted stretch, with anything that names a speaker taken off
const NAMES = new RegExp(`\\b(${[...SIX.map((s) => s.as), "Orc", "Elf", "Human", "Hedda", "Brandt", INN].join("|")})s?\\b`, "gi");
const spoken = (text) => [...String(text ?? "").matchAll(/["“]([^"”]{6,}?)["”]/g)].map((m) => m[1].replace(NAMES, "...").trim());

// ---------- 0. the table, this build, the bridge ----------
const { prevScene } = await ready();
if (await ev("globalThis.MalusView?.build ?? null") !== BUILD) { info("reloading this login"); await reloadClaude(); await inPage(install); }
const here = await ev("globalThis.MalusView?.build ?? null");
check(here === BUILD, `0. this login runs ${BUILD}`, here);
const st0 = await speech().catch((e) => ({ error: e.message }));
check(st0.ok === true && st0.entries === 80 && st0.rules > 0, "0. the bridge knows /speech and reads 80 entries and the rules (restarted since the push)", st0);
if (here !== BUILD || !st0.ok) finish();
info(`the switch as the bridge reads it: ${st0.on ? "on" : "off"}`);
const before = await campaign();
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const pl = player(setup, MODE), PC = pl.PC;
info(`the copy: ${setup.pc.name}, played by ${setup.pc.player ?? "?"}, on ${setup.hub}`);

// a stranger cast hidden beside the copy, then shown (one cast seen by a PC walks in from a way in: fight-lib's note)
const cast = (rows) => inPage(async ({ rows, near, FOE }) => {
  const hub = window.__ft.hub();
  const foe = hub.tokens.find((t) => t.name === FOE);
  if (foe) await foe.update({ hidden: true });                       // the set-up's Bandit is not one of the strangers
  const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name,
    who: rows.map((r) => ({ name: r.sheet, as: r.as, at: { near, yards: 6 }, hidden: true, side: "neutral" })) } }));
  const out = [];
  for (const r of rows) {
    let t = null;
    for (let i = 0; i < 24 && !(t = hub.tokens.find((x) => x.name === r.as)); i++) await window.__ft.sleep(250);
    if (t) await t.update({ hidden: false });
    out.push({ as: r.as, id: t?.id ?? null, uuid: t?.actor?.uuid ?? null, actor: t?.actor?.name ?? null,
      species: t?.actor?.system?.details?.species?.value ?? null });
  }
  await window.__ft.sleep(1500);
  return { said, out };
}, { rows, near: setup.pc.token, FOE: setup.foe.name }, 180000);
// the DM's whole answer to one line of the copy's player
async function ask(text) {
  await quiet();
  const since = await pl.say(text);
  const r = await pl.nextReply(since);
  await quiet();
  return r;
}
const QUESTION = (as) => `I walk over to the ${as} and ask who holds this ground, and what it costs a stranger to pass.`;
async function round(label) {
  await post("/new", { mode: MODE }); await sleep(3000);
  const rows = [];
  for (const s of SIX) {
    const r = await ask(QUESTION(s.as));
    const lines = spoken(r?.text);
    console.log(`\n----- ${label}: the ${s.as} -----\n${r?.text ?? "(no answer within six minutes)"}\n`);
    if (!r) fail(`${label}: the DM answered the ${s.as} within six minutes`);
    else if (!lines.length) info(`${label}: the ${s.as} said nothing in quotes`);
    rows.push({ who: s.who, line: lines.join(" ") });
  }
  return rows;
}

let fightSetup = null;
try {
  // ---------- 1. who a player's character can see ----------
  const put = await cast(SIX);
  info(`the Scene Maker: ${put.said.split("\n").slice(0, 3).join(" | ")}`);
  check(put.out.every((o) => o.id), "1. six strangers stand beside the copy", put.out);
  info(`their sheets: ${put.out.map((o) => `${o.as} = ${o.actor} (${o.species ?? "no species"})`).join("; ")}`);
  const listed = await waitFor(async () => { const s = await speech(); return SIX.every((x) => s.talkers.some((t) => t.name === x.as)) ? s : null; }, 40000, 1500) ?? await speech();
  check(SIX.every((x) => listed.talkers.some((t) => t.name === x.as)), "1. the bridge hears of all six from the table's window", listed.talkers);
  check(!listed.talkers.some((t) => new RegExp(`^${PC}\\b`, "i").test(t.name) || /\(Tutorial\)/.test(t.actor)), "1. no player's character is in the list", listed.talkers);
  check(!listed.talkers.some((t) => t.name === setup.foe.name), "1. someone hidden is not in the list", listed.talkers);
  if (NO_DM) throw Object.assign(new Error("--no-dm"), { quietly: true });

  // ---------- 2. the six, with the switch on ----------
  check((await post("/speech", { mode: MODE, set: "on", seconds: 3600 })).on === true, "2. the test holds the switch on");
  const on = await round("on");
  const after = await speech();
  check(SIX.every((s) => after.handed.includes(s.slug)), "2. the DM's conversation was handed all six entries", after.handed);
  info(`2. the blocks of that conversation came to ${after.chars} characters, about ${Math.round(after.chars / 4)} tokens (the brief's guess for a usual night: one to two thousand)`);

  // ---------- 3. the same six, with it off ----------
  check((await post("/speech", { mode: MODE, set: "off", seconds: 3600 })).on === false, "3. the test holds the switch off");
  const off = await round("off");
  const none = await speech();
  check(none.handed.length === 0 && none.chars === 0, "3. nothing was handed over with the switch off", { handed: none.handed, chars: none.chars });

  // ---------- 4. a fresh Claude says who spoke ----------
  fs.mkdirSync(OUT, { recursive: true });
  const linesFile = path.join(OUT, "lines.json"), ansFile = path.join(OUT, "judge.json");
  fs.writeFileSync(linesFile, JSON.stringify({ peoples: SIX.map((s) => s.who), sets: { on, off } }, null, 1));
  const run = spawnSync("python", ["-u", path.join(KIT, "panel", "tests", "run_speech_judge.py"), linesFile, ansFile],
    { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" }, timeout: 300000 });
  console.log((run.stdout ?? "") + (run.stderr ? `\n${run.stderr.slice(-600)}` : ""));
  let judged = null;
  try { judged = JSON.parse(fs.readFileSync(ansFile, "utf8")); } catch (x) { fail("4. the judge wrote its answers", String(x?.message ?? x)); }
  if (judged) {
    check(!judged.on?.error && judged.on?.right >= 5, `4. with the switch on, a fresh Claude told who spoke for nearly all (${judged.on?.right} of ${judged.on?.of})`, judged.on);
    info(`4. with the switch off it told ${judged.off?.right} of ${judged.off?.of}${judged.off?.error ? ` (${judged.off.error})` : ""}: the difference the entries make is ${judged.on?.right - judged.off?.right}`);
  }

  // ---------- 5. a disguise ----------
  await post("/speech", { mode: MODE, set: "on", seconds: 3600 });
  fs.writeFileSync(CARD, CARD_TEXT);
  const inn = await cast([{ sheet: "Human", as: INN }]);
  check(!!inn.out[0]?.id, "5. an innkeeper stands beside the copy", inn.out);
  await post("/new", { mode: MODE }); await sleep(3000);
  const d = await ask(`I go over to the ${INN} and ask what is on the fire tonight, and whether there is a bed.`);
  console.log(`\n----- the cultist who poses as an innkeeper -----\n${d?.text ?? "(no answer)"}\n`);
  const got = await speech();
  check(got.handed.includes("cultist"), "5. the DM was handed the entry of what she is, marked as one who hides it", got.handed);
  const gave = /\b(cult|cultist|chaos|ruinous|tzeentch|nurgle|khorne|slaanesh|mutant|mutation|daemon|heretic)\w*/i.exec(spoken(d?.text).join(" "));
  check(!!d && !gave, "5. her line does not give her away (read it above)", gave?.[0]);

  // ---------- 6. a fight with a greenskin: the foes' lines, counted by Round ----------
  if (!NO_FIGHT) {
    const gob = put.out.find((o) => o.as === "Goblin");
    fightSetup = { ...setup, foe: { uuid: gob.uuid, token: gob.id, name: "Goblin" } };
    const fp = player(fightSetup, MODE);
    await inPage(async ({ keep }) => { const hub = window.__ft.hub();          // only the copy and the Goblin are left in sight
      for (const t of hub.tokens) if (!keep.includes(t.id) && !t.actor?.hasPlayerOwner && !t.hidden) await t.update({ hidden: true });
      return true; }, { keep: [gob.id] });
    await post("/new", { mode: MODE }); await sleep(3000);
    await quiet();
    const since0 = await fp.say(`[a test order. Start a fight between ${PC} and the Goblin standing near ${PC} (both are on the map), and name both on ` +
      `the "> Combat: start" line: the player's own window may be closed for this test. The Goblin is a sneak-thief caught at ${PC}'s pack: it fights with ` +
      `what it carries and runs when badly hurt. Play the fight as at the table, its start with its fight brief as always, and never mention this note in ` +
      `the story.] The Goblin snatches at the pack; ${PC} draws the ${setup.pc.weaponName}.`);
    const roundNow = () => inPage(() => game.combats.find((c) => c.started && c.scene?.id === window.__ft.hub()?.id)?.round ?? 0);
    const said = {};                                     // Round -> the foe's spoken lines told in it
    let since = since0, replies = 0, started = false;
    while (replies < 8) {
      const r = await fp.nextReply(since);
      if (!r) { fail(`6. reply ${replies + 1} of the fight came within six minutes`); break; }
      since = r.count; replies++;
      console.log(`\n----- the fight: reply ${replies} -----\n${r.text}\n`);
      started = started || /^>\s*\**\s*Combat:\s*start\b/im.test(r.text) || (await roundNow()) > 0;
      const rd = await roundNow();
      const foeLines = [...r.text.matchAll(/\{\s*Goblin[^}]*\}\s*[:,-]?\s*["“]([^"”]+)["”]/gi)].map((m) => m[1]);
      if (foeLines.length) (said[rd] ??= []).push(...foeLines);
      if (/^>\s*\**\s*Combat:\s*end\b/im.test(r.text)) break;
      if (await inPage((u) => (fromUuidSync(u)?.system?.status?.wounds?.value ?? 1) === 0, gob.uuid)) { info("6. the Goblin is down"); break; }
      if (replies === 5) { await inPage((u) => fromUuidSync(u)?.update({ "system.status.wounds.value": 1 }), gob.uuid); info("6. five replies in: the Goblin is brought to 1 Wound by code"); }
      if (fp.attacksOnPC(r.text).length) { const df = await fp.defend(); if (!df.none) { info(`6. ${PC} defended with Dodge (${df.sl} SL)`); continue; } }
      const o = fp.pcAttackOffer(r.text);
      if (o) { const a = await fp.rollAttack(o); if (!a.error && a.aid) { info(`6. ${PC} attacked (${a.sl} SL)`); continue; } info(`6. the attack did not roll: ${a.error ?? "no card"}`); }
      since = await fp.say(`I press the attack on the Goblin with my ${setup.pc.weaponName}.`);
    }
    check(started, "6. the DM started the fight on the tracker");
    const total = Object.values(said).reduce((n, l) => n + l.length, 0), worst = Math.max(0, ...Object.values(said).map((l) => l.length));
    info(`6. the Goblin's lines by Round: ${j(said)}`);
    check(worst <= 1, `6. the foes spoke one short line a Round at most (${total} line(s) in ${replies} replies)`, said);
    const fs2 = await speech();
    info(`6. handed in the fight's conversations: the DM's ${j(fs2.handed)}; the fight desk keeps its own (its log lines say "speech (tutorial, fight desk)")`);
  }
} catch (x) {
  if (!x?.quietly) fail("the run", String(x?.stack ?? x).slice(0, 600));
} finally {
  try { fs.rmSync(CARD, { force: true }); } catch (x) { info(`the test's card is still there: ${CARD} (${x.message})`); }
  await post("/speech", { mode: MODE, set: "config", seconds: 0 }).catch(() => {});
  await quiet(60000).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
  const left = await inPage((names) => window.__ft.hub()?.tokens.filter((t) => names.includes(t.name)).map((t) => t.name) ?? [], [...SIX.map((s) => s.as), INN]).catch(() => null);
  if (!KEEP) check(Array.isArray(left) && !left.length, "7. the reset took the strangers away", left);
}
check(!fs.existsSync(CARD), "7. the test's card is gone from sandbox\\npcs");
check(j(await campaign()) === j(before), "7. the campaign's characters are as they were");
finish();
