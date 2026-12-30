// The second practice fight night's set-up tried in Foundry before the night (brief project-files/briefs/practice-fight-night.md,
// part 2): what a scenario's kit and set dice (dm-kit/practice/kit.mjs) really do on the sandbox copies. About two minutes, and no
// model is asked anything: no roll is posted, so the DM hears nothing. Run from the clone's top folder on the PC, with no player in:
//
//   node dm-kit/build-test/practice/try-kit.mjs [scatter,misfire,off-hand,surprise,ambushed]
//
// For each scenario: the sandbox reset, each PC's kit put on its copy, then each set die rolled there on the hidden Claude login (a
// test set up and its dice thrown, no card), and what the system makes of it: a Pistol's 88 a misfire, a trained Bomb's Blast, a Dual
// Wielder's hit open for the second strike. At the end the sandbox reset, and no die left set. It changes nothing outside the
// sandbox. Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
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
  const a = game.actors.get(id), w = a.itemTypes.weapon.find((i) => i.name.toLowerCase().includes(on.toLowerCase()) && i.system.equipped?.value);
  const sk = a.itemTypes.skill.find((i) => i.name.toLowerCase().startsWith(on.toLowerCase()));
  const t = w ? await a.setupWeapon(w, { skipDialog: true }) : await a.setupSkill(sk?.name ?? on, { skipDialog: true });
  if (!t) return { error: "the system made no test" };
  t.reset(); await t.rollDices(); await t.computeResult();
  const r = t.result ?? {};
  return { what: t.item?.name ?? sk?.name ?? on, roll: r.roll, target: r.target, outcome: r.outcome, misfire: !!r.misfire, second: !!r.canDualWield,
    qualities: (w?.system?.qualities?.value ?? []).map((q) => `${q.name}${q.value ? ` ${q.value}` : ""}`.toLowerCase()), offhand: !!w?.system?.offhand?.value };
}, [id, on], 45000).catch((e) => ({ error: e.message }));

const players = await inPage(() => game.users.filter((u) => u.active && !u.isGM).map((u) => u.name));
if (!check(!players.length, "0. no player is in the game", players)) process.exit(1);
try {
  for (const sid of SCENARIOS) {
    const sc = JSON.parse(fs.readFileSync(path.resolve("dm-kit/practice/scenarios", `${sid}.json`), "utf8"));
    info(`${sid}: the sandbox: ${(await reset()).split("\n")[0].slice(0, 160)}`);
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
        if (sid === "misfire") check(r.misfire, `${sid}: the system marks a misfire`, r);
        if (d.on === "Bomb") check(r.qualities.some((q) => /blast/.test(q)), `${sid}: the Bomb keeps its Blast in trained hands`, r);
        if (d.on === "Hand Weapon") check(r.outcome === "success" && r.second && !r.offhand, `${sid}: the hit opens a second strike`, r);
        if (sid === "scatter" && n > 60) check(r.outcome === "failure" && !r.misfire, `${sid}: a miss that scatters, and no misfire`, r);
      }
      const used = await inPage(diceUsedFn), want = dice.flatMap((d) => d.rolls);
      check(JSON.stringify(used.map((d) => d.roll)) === JSON.stringify(want), `${sid}: the record names the dice that were set (${want.join(", ") || "none"})`, used);
    }
  }
} finally {
  await inPage(diceFn, [[]]).catch(() => check(false, "no die is left set on the hidden login"));
  info(`the sandbox: ${(await reset().catch((e) => `NOT reset: ${e.message}`)).split("\n")[0].slice(0, 160)}`);
}
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
