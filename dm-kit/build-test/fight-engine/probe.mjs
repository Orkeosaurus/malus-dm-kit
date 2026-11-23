// Fights by code (issue #32, brief project-files/briefs/fights-by-code.md, "Facts to confirm on the PC"): the
// read-only probe, first step of the PC step. It reads WFRP4e 10.1.2 in the Malus world through the hidden Claude
// login and prints what the engine (malus-narrator/fight.js) relies on: the system's settings that touch damage,
// Advantage and criticals, who else listens to the system's hooks, the opposed-test message models and the actor
// calls the engine makes, the critical and Oops! tables, the defences a Core "Human" and each sandbox copy have,
// and where the engine runs. It changes nothing, rolls nothing and posts nothing.
//   node dm-kit/build-test/fight-engine/probe.mjs            (from the clone's top folder)
// Prints PASS / FAIL / INFO lines, then the facts as JSON for the brief's "Choices made in the build"; exits 1 if a
// call the engine makes is missing.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

const PROBE = `(async () => {
  const out = {};
  const S = (ns, k) => { try { return game.settings.get(ns, k); } catch (e) { return "(no such setting)"; } };
  out.world = game.world?.id; out.system = game.system.id + " " + game.system.version; out.foundry = game.version;
  out.self = game.user.name;
  out.gms = game.users.filter((u) => u.active && u.isGM).map((u) => u.name);
  out.players = game.users.filter((u) => u.active && !u.isGM).map((u) => u.name);
  // the system's settings that touch what the engine does (the brief: is there an automatic-damage setting?)
  const keys = [...game.settings.settings.keys()].filter((k) => k.startsWith("wfrp4e.")).map((k) => k.slice(7));
  const RE = /damage|advantage|oppos|crit|shield|bleed|wound|prone|fortune|auto|defeat|dead|hitloc|unopposed|fast|limit|range|length|test/i;
  out.settings = Object.fromEntries(keys.filter((k) => RE.test(k)).map((k) => [k, S("wfrp4e", k)]));
  out.homebrew = S("wfrp4e", "homebrew");
  out.allSettingKeys = keys;
  // who else listens: the system's own hooks, and the damage and opposed ones
  out.hooks = Object.fromEntries(Object.entries(Hooks.events ?? {}).filter(([k]) => /^wfrp4e:|applyDamage|oppos/i.test(k)).map(([k, v]) => [k, v.length]));
  out.modules = game.modules.filter((m) => m.active).map((m) => m.id + " " + (m.version ?? ""));
  // the opposed flow's message models and the calls the engine makes
  const DM = CONFIG.ChatMessage.dataModels ?? {};
  out.messageModels = Object.keys(DM);
  const proto = CONFIG.Actor.documentClass.prototype;
  const has = (o, k) => typeof o?.[k] === "function";
  out.actorCalls = Object.fromEntries(["applyDamage", "setupWeapon", "setupSkill", "setupTrait", "modifyAdvantage", "setAdvantage", "clearOpposed",
    "physicalNonDamagedArmourAtLocation", "convertHitLoc", "addCondition", "removeCondition", "hasCondition"].map((k) => [k, has(proto, k)]));
  out.isOpposing = "isOpposing" in proto || !!Object.getOwnPropertyDescriptor(proto, "isOpposing");
  // the engine calls it on a handler message's system.opposedHandler, an OpposedHandler (game.wfrp4e.opposedHandler),
  // not on the message model (PC step 2026-11-23: the model has none, the handler has it)
  const liveHandler = game.messages.contents.findLast?.((m) => m.type === "handler")?.system?.opposedHandler;
  out.handlerCalls = { resolveUnopposed: has(game.wfrp4e?.opposedHandler?.prototype, "resolveUnopposed") || has(liveHandler, "resolveUnopposed"),
    on: game.wfrp4e?.opposedHandler ? "game.wfrp4e.opposedHandler" : liveHandler ? "a handler message's opposedHandler" : "neither" };
  out.resultCalls = { updateResultMessage: has(DM.opposed?.prototype, "updateResultMessage"), onApplyDamage: has(DM.opposed, "onApplyDamage") };
  out.failedRanged = game.i18n.localize("OPPOSED.FailedRanged");
  out.damageTypes = game.wfrp4e?.config?.DAMAGE_TYPE ?? null;
  // the tables the engine rolls (a Critical Wound by location, Oops!), as the system finds them
  const T = game.wfrp4e?.tables;
  out.tables = {};
  for (const k of ["crithead", "critlArm", "critrArm", "critbody", "critlLeg", "critrLeg", "oops", "hitloc"]) {
    const key = T?.generalizeTable?.(k) ?? k;
    let t = null;
    try { t = T?.findTable?.(key); } catch (e) { t = { error: e.message }; }
    const r0 = t?.results?.contents?.[0] ?? (t?.results ? [...t.results][0] : null);
    out.tables[k] = t ? { key, name: t.name ?? null, formula: t.formula ?? null, results: t.results?.size ?? null,
      firstLinks: r0?.documentUuid ?? r0?.documentCollection ?? null, error: t.error ?? null } : { key, name: null };
  }
  // the defences a stat block and each sandbox copy have (the engine's choice for an NPC; the Defend buttons for a PC)
  const F = globalThis.MalusFight;
  out.engine = F ? { build: F.build, running: F.running(), here: F.tableGM(),
    setting: S("malus-narrator", "fightEngine") } : null;
  const weapons = (a) => (a.itemTypes?.weapon ?? []).map((w) => ({ name: w.name, melee: w.system?.isMelee, ranged: w.system?.isRanged,
    equipped: w.system?.isEquipped, skill: w.system?.skillToUse?.name ?? null, target: w.system?.skillToUse?.system?.total?.value ?? null,
    shield: w.system?.properties?.qualities?.shield?.value ?? null, offhand: w.system?.offhand?.value ?? null }));
  const look = (a) => ({ name: a.name, type: a.type, wounds: a.system?.status?.wounds?.value, max: a.system?.status?.wounds?.max,
    advantage: a.system?.status?.advantage?.value, fortune: a.system?.status?.fortune?.value, tb: a.system?.characteristics?.t?.bonus,
    dodge: (a.itemTypes?.skill ?? []).find((s) => s.name === "Dodge")?.system?.total?.value ?? null, weapons: weapons(a),
    traits: (a.itemTypes?.trait ?? []).filter((t) => t.system?.rollable?.damage || t.system?.isMelee).map((t) => t.name),
    defences: F ? F.defenceOptions(a).map((o) => o.kind + ":" + o.name + "=" + o.target + (o.shield ? " shield " + o.shield : "")) : null });
  out.actors = [];
  try {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = (await pack.getIndex()).find((i) => i.name === "Human");
    if (e) out.actors.push({ from: "wfrp4e-core.actors", ...look(await pack.getDocument(e._id)) });
  } catch (e) { out.actors.push({ error: "Core Human: " + e.message }); }
  for (const c of game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"))) out.actors.push({ from: "sandbox copy", ...look(c) });
  out.staleFlags = game.actors.filter((a) => a.flags?.oppose).map((a) => a.name);
  out.openHandlers = game.messages.filter((m) => m.type === "handler" && !m.system?.opposedData?.resultMessageId).length;
  out.combats = game.combats.map((c) => ({ scene: c.scene?.name ?? null, started: c.started, round: c.round }));
  return out;
})()`;

const p = await evaluate(found.page, PROBE, 60000);
info(`world ${p.world}, ${p.system}, Foundry ${p.foundry}; this login ${p.self}; GMs in: ${p.gms.join(", ")}; players in: ${p.players.join(", ") || "none"}`);
check(p.world === "malus", "the Malus world is running", p.world);
check(/^wfrp4e 10\.1\.2/.test(p.system), "WFRP4e is 10.1.2 (the version the engine was read from)", p.system);
const missing = Object.entries(p.actorCalls).filter(([, v]) => !v).map(([k]) => k);
check(!missing.length, "the actor calls the engine makes are all there", missing);
check(p.messageModels.includes("handler") && p.messageModels.includes("opposed"), "the opposed flow's chat message models (handler, opposed)", p.messageModels);
check(p.handlerCalls.resolveUnopposed && p.resultCalls.updateResultMessage, "resolveUnopposed and updateResultMessage", { ...p.handlerCalls, ...p.resultCalls });
check(p.isOpposing, "actor.isOpposing (how a defence roll is told from any roll)", p.isOpposing);
const tabs = Object.entries(p.tables).filter(([k, v]) => k !== "hitloc" && !v.name).map(([k]) => k);
check(!tabs.length, "the Critical Wound and Oops! tables are found the way the system finds them", tabs);
check(!!p.engine, "fights by code is loaded in this login (F5 after the push)", p.engine);
if (p.engine) info(`engine: build ${p.engine.build}, running ${p.engine.running}, runs in this login: ${p.engine.here}, setting ${p.engine.setting}`);
const auto = Object.entries(p.settings).filter(([k]) => /auto|damage/i.test(k));
info(`settings that might apply damage or Advantage by themselves: ${auto.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ") || "none"}`);
info(`hooks on the system's events: ${Object.entries(p.hooks).map(([k, v]) => `${k} x${v}`).join(", ") || "none"}`);
info(`stale oppose flags: ${p.staleFlags.join(", ") || "none"}; open attack cards: ${p.openHandlers}; combats: ${JSON.stringify(p.combats)}`);
for (const a of p.actors) info(`${a.from}: ${a.name ?? a.error} W ${a.wounds}/${a.max} TB ${a.tb} Fortune ${a.fortune} Dodge ${a.dodge}; defences ${JSON.stringify(a.defences)}`);
console.log("\n----- the facts, for the brief -----");
console.log(JSON.stringify(p, null, 1));
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
