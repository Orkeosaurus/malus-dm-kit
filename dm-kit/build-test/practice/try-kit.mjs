// The second practice fight night's set-up tried in Foundry before the night (brief project-files/briefs/practice-fight-night.md,
// part 2): what a scenario's kit and set dice (dm-kit/practice/kit.mjs) really do on the sandbox copies. About two minutes, and no
// model is asked anything: no roll is posted, so the DM hears nothing. Run from the clone's top folder on the PC, with no player in:
//
//   node dm-kit/build-test/practice/try-kit.mjs [scatter,misfire,off-hand,surprise,ambushed]
//
// For each scenario: the sandbox reset, each PC's kit put on its copy, then each set die rolled there on the hidden Claude login (a
// test set up and its dice thrown, no card), and what the system makes of it: a Pistol's 100 a misfire, a trained Bomb's Blast, a Dual
// Wielder's hit open for the second strike, the other hand's -20, and the attack card's Dual Wield as a button a stand-in finds. The
// world is backed up first; at the end the sandbox reset, and no die left set. It changes nothing outside the sandbox. Prints
// PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const { kitFn, diceFn, diceUsedFn } = await import(pathToFileURL(path.resolve("dm-kit/practice/kit.mjs")).href);

const SCENARIOS = (process.argv[2] ?? "scatter,misfire,off-hand,surprise,ambushed").split(",").map((x) => x.trim()).filter(Boolean);
let fails = 0;
const info = (w) => console.log(`INFO ${w}`);
const check = (ok, w, got) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${w}${ok || got === undefined ? "" : `\n     got: ${JSON.stringify(got).slice(0, 600)}`}`); return !!ok; };
const { page, why } = await findGamePage();
if (!page) { console.log(`FAIL the hidden Claude login is in the world\n     got: ${why}`); process.exit(1); }
const inPage = (fn, args = [], ms = 30000) => evaluate(page, `(${fn})(...${JSON.stringify(args)})`, ms);

const reset = () => inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } }) ?? "reset"), [], 180000);
const wasReset = (said) => /^Sandbox reset to the stocked start/.test(said);     // the macro tells its failures as words too
// the copies in the practice logins' order (windows.mjs stateFn)
const copies = () => inPage(() => {
  const flag = (d, k) => d?.getFlag?.("world", k);
  const campaign = game.actors.filter((a) => a.type === "character" && !flag(a, "tutorialCopy") && !flag(a, "tutorialMaster")
    && !flag(a, "sandbox") && game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER")));
  const order = (a) => campaign.findIndex((c) => c.id === flag(a, "tutorialOf"));
  return game.actors.filter((a) => a.type === "character" && flag(a, "tutorialCopy") && !flag(a, "tutorialPlay") && !flag(a, "tutorialMaster"))
    .sort((x, y) => (order(x) - order(y)) || x.name.localeCompare(y.name)).map((a) => ({ id: a.id, name: a.name }));
});
// one test of that weapon or skill, its dice thrown and worked out, no card
const throwDice = (id, on) => inPage(async (id, on) => {
  const a = game.actors.get(id), held = a.itemTypes.weapon.filter((i) => i.system.equipped?.value), lc = on.toLowerCase();
  const w = held.find((i) => i.name.toLowerCase() === lc) ?? held.find((i) => i.name.toLowerCase().includes(lc));
  // of a grouped skill ("Stealth") the one the kit trained, not the first by name (Stealth (Underground), 2026-12-30)
  const adv = (i) => Number(i.system.advances?.value ?? 0);
  const sk = a.itemTypes.skill.filter((i) => i.name.toLowerCase().startsWith(on.toLowerCase())).sort((x, y) => adv(y) - adv(x))[0];
  const t = w ? await a.setupWeapon(w, { skipDialog: true }) : await a.setupSkill(sk?.name ?? on, { skipDialog: true });
  if (!t) return { error: "the system made no test" };
  t.reset(); await t.rollDices(); await t.computeResult();
  const r = t.result ?? {};
  return { what: t.item?.name ?? sk?.name ?? on, roll: r.roll, target: r.target, outcome: r.outcome, misfire: !!r.misfire, second: !!r.canDualWield,
    qualities: (w?.system?.qualities?.value ?? []).map((q) => `${q.name}${q.value ? ` ${q.value}` : ""}`.toLowerCase()), offhand: !!w?.system?.offhand?.value };
}, [id, on], 45000).catch((e) => ({ error: e.message }));

// the lines of the system's weapon card that carry Dual Wield, as the system's own files have them
const dualLines = () => inPage(async () => {
  const at = ["systems/wfrp4e/templates/roll/weapon-card.hbs", "systems/wfrp4e/templates/chat/roll/weapon-card.hbs"], out = [];
  for (const url of at) {
    const r = await fetch(url).catch(() => null);
    if (r?.ok) out.push(...(await r.text()).split("\n").filter((l) => /dual/i.test(l)).map((l) => l.trim().slice(0, 240)));
  }
  return { lines: out, action: Object.keys(CONFIG.ChatMessage?.dataModels?.test?.actions ?? {}).filter((k) => /dual|offhand/i.test(k)), name: game.i18n.localize("Dual Wield") };
});

const players = await inPage(() => game.users.filter((u) => u.active && !u.isGM).map((u) => u.name));
if (!check(!players.length, "0. no player is in the game", players)) process.exit(1);
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before anything is changed", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
try {
  for (const sid of SCENARIOS) {
    const sc = JSON.parse(fs.readFileSync(path.resolve("dm-kit/practice/scenarios", `${sid}.json`), "utf8"));
    const said = await reset().catch((e) => `reset failed: ${e.message}`);
    if (!check(wasReset(said), `${sid}: the sandbox is reset`, said)) continue;
    const cs = await copies();
    for (let i = 0; i < sc.party; i++) {
      const c = cs[i], kit = sc.kit?.[`pc${i + 1}`], dice = sc.dice?.[`pc${i + 1}`] ?? [];
      if (!check(!!c, `${sid}: a sandbox copy for pc${i + 1}`)) continue;
      if (kit) {
        const got = await inPage(kitFn, [c.id, kit], 90000).catch((e) => ({ error: e.message }));
        if (!check(!got.error, `${sid}: ${c.name} is given ${got.given?.join(", ") ?? "its kit"}`, got.error)) continue;
      }
      check(await inPage(diceFn, [dice]) > 0, `${sid}: the system's rolls heed a set die`);
      for (const d of dice) for (const n of d.rolls) {
        const r = await throwDice(c.id, d.on);
        if (!check(r.roll === n, `${sid}: ${c.name}'s ${d.on} rolls ${n}`, r)) continue;
        info(`${sid}: ${r.what} ${r.roll} against ${r.target}, ${r.outcome}${r.qualities.length ? ` (${r.qualities.join(", ")})` : ""}`);
        if (sid === "misfire") check(r.outcome === "failure" && r.misfire, `${sid}: the system marks a misfire`, r);
        if (d.on === "Bomb") check(r.qualities.some((q) => /blast/.test(q)), `${sid}: the Bomb keeps its Blast in trained hands`, r);
        if (d.on === "Hand Weapon") check(r.outcome === "success" && r.second && !r.offhand, `${sid}: the hit opens a second strike`, r);
        if (sid === "scatter" && n > 60) check(r.outcome === "failure" && !r.misfire, `${sid}: a miss that scatters, and no misfire`, r);
      }
      const used = await inPage(diceUsedFn), want = dice.flatMap((d) => d.rolls);
      check(JSON.stringify(used.map((d) => d.roll)) === JSON.stringify(want), `${sid}: the record names the dice that were set (${want.join(", ") || "none"})`, used);
      const [main, off] = ["main", "off"].map((hand) => { const w = kit?.weapons?.find((x) => x.hand === hand); return w?.as ?? w?.name; });
      if (off) {
        await inPage(diceFn, [[]]);
        const [a, b] = [await throwDice(c.id, main), await throwDice(c.id, off)];
        check(b.offhand && a.target - b.target === 20, `${sid}: ${c.name}'s ${off} in the other hand is at -20 (${a.target} and ${b.target})`, { a, b });
      }
    }
  }
  const d = await dualLines().catch((e) => ({ error: e.message }));
  info(`an attack card's Dual Wield in the system's files: ${JSON.stringify(d).slice(0, 900)}`);
  if (d.lines?.length) check(d.lines.some((l) => /<(?:button|a)\b/i.test(l)), "the Dual Wield is a button or a link, as practice.js cardEls looks for it", d.lines);
} finally {
  await inPage(diceFn, [[]]).catch(() => check(false, "no die is left set on the hidden login"));
  const said = await reset().catch((e) => `reset failed: ${e.message}`);
  check(wasReset(said), "the sandbox is reset at the end", said);
}
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
