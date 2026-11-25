// The probe (Do lines, issue #56, brief project-files/briefs/do-lines.md "PC step, Build 1", check 1): read only,
// through the hidden Claude login. The Condition calls and the door, light and sheet fields do.js uses are there at
// the installed WFRP4e version, the four macros and the door labels are there, do.js loads in a Foundry page and the
// table hand is asking for chores. Changes nothing. Run from the clone's top folder, after the deploy and an F5:
//   node dm-kit/build-test/do-lines/probe.mjs
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import { pass, fail, info, check, done, get, foundry } from "../fresh-conversation/lib.mjs";

const f = await foundry();
if (!f.ev) { fail("1. the hidden Claude login is in the Malus world", f.why); done(); }
const p = await f.ev(`(async () => {
  const out = { system: game.system?.id, version: game.system?.version, core: game.release?.version ?? game.version };
  const fx = game.wfrp4e?.config?.statusEffects ?? [];
  out.effects = fx.map((e) => e.id);
  const bleed = fx.find((e) => e.id === "bleeding");
  out.bleedNumbered = bleed ? !!(bleed.system?.condition?.numbered ?? bleed.flags?.wfrp4e?.value !== undefined) : null;
  const copy = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"));
  out.copy = copy?.name ?? null;
  if (copy) {
    out.condFns = ["addCondition", "removeCondition", "hasCondition"].map((k) => [k, typeof copy[k]]);
    const has = copy.hasCondition?.("bleeding");
    out.hasShape = has ? Object.keys(has).filter((k) => /numbered|conditionValue/i.test(k)) : "none on the copy";
    const st = copy.system?.status ?? {};
    out.sheet = ["fortune", "fate", "resolve", "resilience", "corruption"].map((k) => [k, typeof st[k]?.value]);
    const xp = copy.system?.details?.experience;
    out.xp = { total: typeof xp?.total, spent: typeof xp?.spent, log: Array.isArray(xp?.log) };
  }
  const npc = game.actors.find((a) => a.type === "npc");
  out.npcFortune = npc ? typeof npc.system?.status?.fortune?.value : null;
  const wf = CONFIG.Wall?.documentClass?.schema?.fields ?? {};
  out.wall = { ds: !!wf.ds, door: !!wf.door, states: CONST.WALL_DOOR_STATES ?? null };
  out.light = { hidden: !!CONFIG.AmbientLight?.documentClass?.schema?.fields?.hidden };
  out.token = { hidden: !!CONFIG.Token?.documentClass?.schema?.fields?.hidden };
  out.macros = ["DM Helper", "Scene Maker", "YouTube Music", "DM Tools"].map((n) => [n, !!game.macros.getName(n)]);
  out.doorLabel = typeof globalThis.DMHelperWatch?.doorLabel;
  try {
    const D = await import("/modules/malus-narrator/do.js");
    out.doJs = { runLines: typeof D.runLines, doors: D.DOOR_STATES ?? null };
  } catch (e) { out.doJs = { error: String(e?.message ?? e) }; }
  return out;
})()`, 30000);
if (!p || p.error) { fail("1. the probe ran in the hidden login's page", p); done(); }
info(`1. ${p.system} ${p.version} on Foundry ${p.core}`);
check(p.system === "wfrp4e", "1. the game system is WFRP4e", p.system);
const want = ["ablaze", "bleeding", "blinded", "broken", "deafened", "entangled", "fatigued", "poisoned", "prone", "stunned", "surprised", "unconscious"];
const missing = want.filter((c) => !p.effects.includes(c));
check(!missing.length, `1. the system's Condition list has the twelve Conditions (${p.effects.length} entries)`, { missing, all: p.effects });
info(`1. the Condition list: ${p.effects.join(", ")}`);
check(p.copy, "1. a sandbox copy of a PC is there to read", p.copy);
if (p.copy) {
  check((p.condFns ?? []).every(([, t]) => t === "function"), "1. an actor has addCondition, removeCondition and hasCondition", p.condFns);
  info(`1. hasCondition's answer on ${p.copy}: ${JSON.stringify(p.hasShape)} (do.js reads isNumberedCondition and conditionValue)`);
  check((p.sheet ?? []).every(([, t]) => t === "number"), "1. the sheet values are numbers at system.status.<field>.value", p.sheet);
  check(p.xp?.total === "number" && p.xp?.spent === "number" && p.xp?.log, "1. XP is details.experience.total and spent, with a log list", p.xp);
}
info(`1. an NPC's Fortune: ${p.npcFortune} (do.js refuses fortune, fate, resolve and resilience on an NPC)`);
check(p.wall.ds && p.wall.door && p.wall.states?.CLOSED === 0 && p.wall.states?.OPEN === 1 && p.wall.states?.LOCKED === 2,
  "1. a wall has door and ds, and the door states are closed 0, open 1, locked 2", p.wall);
check(p.light.hidden && p.token.hidden, "1. a light and a token each have hidden", { light: p.light, token: p.token });
check(p.macros.every(([, ok]) => ok), "1. the four macros a line can run are in the world", p.macros);
check(p.doorLabel === "function", "1. the DM Helper's door labels are there (DMHelperWatch.doorLabel)", p.doorLabel);
check(p.doJs?.runLines === "function", "1. do.js loads in a Foundry page (the module is deployed)", p.doJs);
const h = await get("/hand").catch((e) => ({ error: String(e?.message ?? e) }));
const seen = Object.entries(h?.table ?? {}).map(([m, s]) => `${m} ${s.seen_ago} s ago on ${s.scene}`);
check(seen.some((x) => /^(tutorial|campaign) \d/.test(x)), "1. the table hand is asking for chores (GET /hand: a window reported its table)", h);
if (seen.length) info(`1. the table hand: ${seen.join("; ")}`);
done();
