// What the summoning tests share (issue #176): a cast by the DM's line with its dice set, the records as the table has them,
// the creatures as the map has them, the clock, and a scene of a test's own. test-summoning.mjs (Build 1) and test-rituals.mjs
// (Build 2) use it, with hub-lib.mjs and pc-lib.mjs. No test in this file.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, info, inPage } from "../fight-engine/fight-lib.mjs";
import { waitFor, ask, askF, askT, lineMark, linesSince } from "./pc-lib.mjs";

const MODULE = "dm-kit/voice/foundry-module/malus-narrator";
export const E = await import(pathToFileURL(path.resolve(MODULE, "summon-engine.js")).href);
export const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(`${MODULE}/summon.js`, "utf8"))?.[1] ?? null;
export const summons = () => ask("summons");

// a cast by the DM's line, its d100 set; -> the answer. tests: the d100s of the Tests that follow (control, Charm Animal)
export async function line(text, { die = 5, tests = [] } = {}) {
  const n0 = await lineMark();
  await ask("force", [{ roll: die }]);
  await askT("force", tests);
  await ask("line", { text, mode: "tutorial" });
  const said = await waitFor(async () => { const l = await linesSince(n0); return l.length ? l.join("\n") : null; }, 60000);
  await ask("force", []); await askT("force", []);
  await sleep(1000);                      // what the table wrote reaches this window
  return said ?? "(no answer)";
}
export const records = async () => (await summons()).records;
export const toldSince = async (t0) => (await summons()).lines.filter((l) => l.at >= t0).map((l) => l.text);
export const fightLines = async (t0) => (await askF("state")).lines.filter((l) => l.at >= t0).map((l) => l.text);
export const endAll = async () => { for (const r of await records()) info(`put away: ${await ask("summon", { op: "end", who: r.caster, spell: r.spell }).catch((e) => e.message)}`); };
// every token a record names, as the map has it now
export const look = (rec) => inPage(({ ids }) => {
  const c = game.combats.find((c) => c.getFlag("world", "fightTest")), all = game.scenes.contents.flatMap((s) => s.tokens.contents);
  return ids.map((id) => all.find((t) => t.id === id)).filter(Boolean).map((t) => { const cb = c?.combatants.find((x) => x.tokenId === t.id); return { id: t.id, name: t.name, x: t._source.x, y: t._source.y, side: t.disposition, linked: t.actorLink, hidden: t.hidden, gone: !!t.flags?.world?.malusState?.gone,
    prone: !!t.actor?.hasCondition?.("prone"), dead: !!t.actor?.hasCondition?.("dead"), w: t.actor?.system?.status?.wounds?.value, owners: Object.entries(t.actor?.ownership ?? {}).filter(([k, v]) => k !== "default" && v === 3 && !game.users.get(k)?.isGM).map(([k]) => game.users.get(k)?.name ?? k),
    flag: t.flags?.["malus-narrator"]?.summon ?? null, sheet: t.actor?.name, traits: (t.actor?.itemTypes?.trait ?? []).filter((i) => !i.system.disabled).map((i) => i.name), ini: cb?.initiative ?? null, out: cb ? !!cb.defeated : null }; });
}, { ids: rec.tokens.map((t) => t.id) });
export const squares = (toks) => new Set(toks.map((t) => `${t.x},${t.y}`)).size;
export const cond = (name, k, on = true) => inPage(async ({ name, k, on }) => { const t = game.scenes.active.tokens.find((x) => x.name === name); await (on ? t.actor.addCondition(k) : t.actor.removeCondition(k)); return !!t.actor.hasCondition(k); }, { name, k, on });
export const whole = (names) => inPage(async ({ names }) => { for (const n of names) { const a = window.__ft.hub().tokens.find((t) => t.name === n)?.actor; if (!a) continue;
  for (const k of ["unconscious", "prone", "dead"]) if (a.hasCondition(k)) await a.removeCondition(k, 20); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); } return true; }, { names });
export const boost = (uuid, wp) => inPage(async ({ uuid, wp }) => { const a = fromUuidSync(uuid), c = a.system.characteristics.wp, was = a._source.system.characteristics.wp.modifier ?? 0; await a.update({ "system.characteristics.wp.modifier": was + wp - c.value }); return { was, bonus: a.system.characteristics.wp.bonus, int: a.system.characteristics.int.bonus }; }, { uuid, wp });
// what the last cast of that spell rolled: SL, and the system's own overcast columns (probe 1). The system builds a test again
// as it is read, and that throws on an old message whose actor is gone: from the newest back, those passed over
export const lastCast = (spell) => inPage(({ spell }) => { const read = (m) => { try { const t = m.system?.test; return t?.item?.name === spell ? t : null; } catch { return null; } }; let t = null; for (const m of [...game.messages.contents].slice(-60).reverse()) if ((t = read(m))) break; return t ? { sl: Number(t.result.SL), roll: t.result.roll, overcast: JSON.parse(JSON.stringify(t.result.overcast ?? null)), wom: game.settings.settings.has("wfrp4e-wom.overcasting") ? game.settings.get("wfrp4e-wom", "overcasting") : "no such setting" } : null; }, { spell });
export const clockTo = (hour) => inPage(async ({ hour }) => { const c = MalusNPC.clockNow(), want = hour / 24 * c.day; await game.time.advance(Math.round(((want - c.into) % c.day + c.day) % c.day)); await window.__ft.sleep(2500); return MalusNPC.clockNow().into / 3600; }, { hour });
export const owned = async (names) => JSON.parse(await inPage(async ({ names }) => String(await game.macros.getName("Scene Maker").execute({ args: { action: "summon", op: "owned", names } })), { names })).names;

// ---------- a scene of the test's own: outdoors, bare, flag world.summonTest; binned at the end, never deleted ----------
export const fieldOf = (name) => inPage(async ({ name }) => { let s = game.scenes.find((x) => x.getFlag("world", "summonTest") && !x.getFlag("world", "buildBin"));
  s ??= await Scene.create({ name, width: 2400, height: 1600, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false, grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, summonTest: true, sceneMaker: { place: name } } } });
  await s.activate(); await window.__ft.sleep(3000); return s.id; }, { name }, 60000);
export const tokenOn = (sid, id) => inPage(async ({ sid, id }) => { const s = game.scenes.get(sid), a = game.actors.get(id), have = s.tokens.find((t) => t.actorId === id); if (have) return have.id; const td = await a.getTokenDocument({ x: 1000, y: 800, hidden: false }, { parent: s }); const [t] = await s.createEmbeddedDocuments("Token", [td.toObject()]); return t.id; }, { sid, id });
export const binFields = () => inPage(async () => {
  const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" })), out = [];
  for (const s of game.scenes.filter((x) => x.getFlag("world", "summonTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "the summoning tests", at: new Date().toISOString().slice(0, 10) } });
    out.push(`binned "${s.name}"`);
  }
  return out;
});
