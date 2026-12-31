// Effects you can see, Build 1 (issue #50, brief project-files/briefs/effects-you-can-see.md, "How to check it worked",
// check 1): the read-only probe, first step of the PC step. Through the hidden Claude login it reads what
// malus-narrator/effects.js relies on: Sequencer and JB2A free (versions, every database name effects-data.js uses, the
// calls the effects make, the preloader), WFRP4e's weapon groups against the table's, Automated Animations (on or off,
// anything ever set up for it, which weapons of the sandbox copies and a Core "Human" it would match), Sequencer's own
// per-client effects switch, and the effects build loaded here and in the engine's window. It changes nothing, plays
// nothing and posts nothing (a Sequence is made to read its calls, never played).
// Build 2 (2026-11-27) adds: the calls a spell's circle, a flame and a named effect make (belowTokens, duration,
// fadeOut, filter, attachTo, persist, name) and Sequencer's EffectManager; the system's magic lores against the table
// (which ones fall to Dhar's dark green); the four test classes the effects read (CastTest, WomCastTest, ChannelTest,
// PrayerTest); Dice So Nice; and the facts of the newest cast, channelling and prayer cards in the chat, if any.
// The spells' own looks (#180) add delay, playbackRate, tint and scaleIn, and a try at each with the values the looks use
// (on a Sequence that is never played): what a call refuses is said in Sequencer's own words. An area's (#178 Build 3) add
// opacity, fadeIn, startTime, rotate and temporary.
// Since each screen plays its own copy (2026-11-27, second PC run): whether Sequencer lets every player play an effect
// ("permissions-effect-create"), where Sequencer keeps the kept flames (its database journal entry or the tokens), and
// whether the engine's window is seen. When this login runs an older effects build it reloads this login's page first
// (as the tests do; nothing in the world changes).
//   node dm-kit/build-test/effects/probe.mjs            (from the clone's top folder)
// Prints PASS / FAIL / INFO lines, then the facts as JSON for the brief's "What the probe found"; exits 1 on a FAIL.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NARRATOR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const D = await import(pathToFileURL(path.join(NARRATOR, "effects-data.js")).href);
const E = await import(pathToFileURL(path.join(NARRATOR, "effects.js")).href);
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

let found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
{
  const here0 = await evaluate(found.page, "globalThis.MalusEffects?.build ?? null", 5000).catch(() => null);
  if (here0 !== E.BUILD) {
    info(`this login runs effects ${here0 ?? "none"}: reloading it`);
    const { reloadClaude } = await import(pathToFileURL(path.join(HERE, "..", "fight-engine", "fight-lib.mjs")).href);
    if (!(await reloadClaude())) { fail("this login came back after its reload"); process.exit(1); }
    found = await findGamePage();
    if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
  }
}

const PROBE = (names) => `(async () => {
  const out = {};
  const mod = (id) => { const m = game.modules.get(id); return m ? { active: m.active, version: m.version ?? null, verified: m.compatibility?.verified ?? null } : null; };
  out.world = game.world?.id; out.system = game.system.id + " " + game.system.version; out.foundry = game.version; out.self = game.user.name;
  out.players = game.users.filter((u) => u.active && !u.isGM).map((u) => u.name);
  out.modules = { sequencer: mod("sequencer"), jb2a: mod("JB2A_DnD5e"), autoanimations: mod("autoanimations"), tokenmagic: mod("tokenmagic") };
  // every database name the table uses, as Sequencer knows it
  const names = ${JSON.stringify(names)};
  out.missing = names.filter((n) => { try { return !Sequencer.Database.entryExists(n); } catch (e) { return true; } });
  // the calls build() makes, on a Sequence that is never played
  try {
    const seq = new Sequence({ moduleName: "malus-narrator", softFail: true });
    const e = seq.effect(), c = seq.canvasPan();
    out.effectCalls = Object.fromEntries(["file", "atLocation", "stretchTo", "missed", "scaleToObject", "size", "rotateTowards", "randomRotation",
      "waitUntilFinished", "forUsers", "elevation", "belowTokens", "duration", "fadeOut", "filter", "attachTo", "persist", "name", "delay", "playbackRate", "tint", "scaleIn", "opacity", "fadeIn", "startTime", "rotate", "temporary"].map((k) => [k, typeof e[k] === "function"]));
    out.panCalls = Object.fromEntries(["shake", "forUsers"].map((k) => [k, typeof c[k] === "function"]));
    const tries = { delay: [1200], playbackRate: [1.6], tint: ["#b6d84a"], scaleIn: [4, 900, { ease: "easeInQuad" }], size: [{ width: 600, height: "auto" }], opacity: [0.35], fadeIn: [1200], startTime: [1200], rotate: [-30], temporary: [], filter: ["ColorMatrix", { hue: 85, saturate: -1, brightness: 0.5 }] };
    out.refused = [];
    for (const [k, v] of Object.entries(tries)) { try { new Sequence({ moduleName: "malus-narrator" }).effect()[k](...v); } catch (err) { out.refused.push(k + ": " + String(err?.message ?? err)); } }
  } catch (err) { out.sequenceError = String(err?.message ?? err); }
  out.preloader = typeof Sequencer?.Preloader?.preloadForClients === "function";
  out.effectManager = Object.fromEntries(["getEffects", "endEffects"].map((k) => [k, typeof Sequencer?.EffectManager?.[k] === "function"]));
  // Build 2: the lores, the test classes, Dice So Nice, and the newest magic cards as the effects read them
  out.magicLores = Object.keys(game.wfrp4e?.config?.magicLores ?? {});
  out.rollClasses = ["CastTest", "WomCastTest", "ChannelTest", "PrayerTest"].filter((k) => typeof game.wfrp4e?.rolls?.[k] === "function");
  out.diceSoNice = mod("dice-so-nice");
  const ME0 = globalThis.MalusEffects;
  out.cards = ME0?.facts ? ["CastTest", "WomCastTest", "ChannelTest", "PrayerTest"].map((cls) => {
    const m = game.messages.contents.findLast((x) => x.type === "test" && x.system?.testData?.preData?.rollClass === cls);
    return m ? { cls, id: m.id, facts: ME0.facts(m), result: Object.fromEntries(Object.entries(m.system.testData.result ?? {}).filter(([k]) => /castOutcome|outcome|mis$|wrath|^SL$/.test(k))) } : { cls, none: true };
  }) : null;
  // each screen plays its own copy: Sequencer must let each user play one (a role above "permissions-effect-create")
  try { out.createLevel = game.settings.get("sequencer", "permissions-effect-create"); } catch { out.createLevel = null; }
  out.userRoles = game.users.map((u) => ({ user: u.name, role: u.role, gm: u.isGM }));
  // where Sequencer keeps a kept effect: its database journal entry, or the token's own flags (Sequencer before it)
  const db = game.journal.getName("sequencerDatabase");
  const dbFx = db?.flags?.sequencer?.effects ?? null;
  out.keptIn = { database: !!db, keys: dbFx ? Object.keys(dbFx).length : 0, sample: dbFx ? Object.entries(dbFx).slice(0, 2).map(([k, v]) => ({ key: k, entries: Array.isArray(v) ? v.length : typeof v, first: Array.isArray(v?.[0]) ? Object.keys(v[0][1] ?? {}).filter((x) => ["name", "file", "sceneId", "users"].includes(x)) : null })) : [],
    onTokens: (canvas?.scene?.tokens?.contents ?? []).filter((t) => t.flags?.sequencer?.effects).length };
  // Sequencer's own per-client switch (the brief: use it if it already does the first of the two switches)
  out.sequencerSettings = [...game.settings.settings.values()].filter((s) => s.namespace === "sequencer")
    .map((s) => ({ key: s.key, scope: s.scope, name: game.i18n.localize(s.name ?? ""), value: (() => { try { return game.settings.get("sequencer", s.key); } catch { return null; } })() }))
    .filter((s) => /enable|effect|sound/i.test(s.key + " " + s.name));
  // WFRP4e's weapon groups, against the table's
  out.weaponGroups = Object.keys(game.wfrp4e?.config?.weaponGroups ?? {});
  // Automated Animations: anything ever set up (world settings stored for it), its auto-recognition lists, and which of
  // the sandbox copies' and a Core Human's weapons it would play for today
  const stored = (game.settings.storage.get("world")?.contents ?? []).filter((s) => String(s.key).startsWith("autoanimations."));
  out.aaStored = stored.map((s) => s.key);
  const labels = [];
  for (const s of stored) {
    if (!/autorec/i.test(s.key)) continue;
    let v = s.value;
    try { if (typeof v === "string") v = JSON.parse(v); } catch {}
    for (const e of Object.values(v ?? {}).flat?.() ?? []) if (e?.label) labels.push(String(e.label));
    if (Array.isArray(v)) for (const e of v) if (e?.label) labels.push(String(e.label));
  }
  out.aaLabels = [...new Set(labels)];
  // an item can carry its own animation too (Automated Animations' item flag), whatever the auto-recognition lists say
  const own = (i) => { const f = i?.flags?.autoanimations; return !!f && Object.keys(f).length > 0 && f.isEnabled !== false; };
  // the item as the fight's hook carries it (fight.js itemFacts), so the line below picks as the effects will
  const facts = (i) => ({ name: i.name, type: i.type === "trait" ? "trait" : "weapon", group: i.type === "weapon" ? String(i.system?.weaponGroup?.value ?? "") : "",
    ranged: i.system?.isRanged === true || i.isRanged === true || i.system?.attackType === "ranged", own: own(i) });
  const weapons = [];
  for (const a of game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"))) for (const w of a.itemTypes?.weapon ?? []) weapons.push({ who: a.name, ...facts(w) });
  try {
    const pack = game.packs.get("wfrp4e-core.actors"), e = (await pack.getIndex()).find((i) => i.name === "Human");
    if (e) { const h = await pack.getDocument(e._id); for (const i of [...(h.itemTypes?.weapon ?? []), ...(h.itemTypes?.trait ?? []).filter((t) => t.system?.rollable?.damage)]) weapons.push({ who: "Core Human", ...facts(i) }); }
  } catch {}
  out.aaWouldPlay = weapons.filter((w) => w.own || out.aaLabels.some((l) => w.name.toLowerCase().includes(l.toLowerCase())))
    .map((w) => w.who + ": " + w.name + (w.own ? " (its own setting)" : ""));
  out.aaItemsSetUp = game.items.filter(own).map((i) => i.name);   // the world's own items with an animation of their own
  out.weapons = weapons;
  // this login's and the engine's window's effects build, and the switches
  const ME = globalThis.MalusEffects;
  out.here = ME ? { build: ME.build, tableGM: ME.tableGM(), on: ME.on() } : null;
  try { out.engine = ME ? await ME.ask("state") : null; } catch (err) { out.engine = { error: String(err?.message ?? err) }; }
  if (out.engine?.plays) out.engine.plays = out.engine.plays.length;
  out.settings = Object.fromEntries(["fightEffects", "effectsMine", "effectsShake", "fightEngine"].map((k) => [k, (() => { try { return game.settings.get("malus-narrator", k); } catch { return "(no such setting)"; } })()]));
  out.userSwitches = game.users.map((u) => ({ user: u.name, effects: u.flags?.["malus-narrator"]?.effects ?? null }));
  return out;
})()`;

const p = await evaluate(found.page, PROBE(D.databaseNames()), 60000);
info(`world ${p.world}, ${p.system}, Foundry ${p.foundry}; this login ${p.self}; players in: ${p.players.join(", ") || "none"}`);
check(p.world === "malus", "the Malus world is running", p.world);
check(p.modules.sequencer?.active, `Sequencer is on (${p.modules.sequencer?.version})`, p.modules.sequencer);
check(p.modules.jb2a?.active, `JB2A free is on (${p.modules.jb2a?.version})`, p.modules.jb2a);
check(!p.missing.length, `Sequencer's database has every one of the ${D.databaseNames().length} names effects-data.js uses`, p.missing);
const noCall = [...Object.entries(p.effectCalls ?? {}), ...Object.entries(p.panCalls ?? {}).map(([k, v]) => [`canvasPan.${k}`, v])].filter(([, v]) => !v).map(([k]) => k);
check(!p.sequenceError && !noCall.length, "every Sequencer call the effects make is there", p.sequenceError ?? noCall);
check(!(p.refused ?? []).length, "Sequencer takes the values the spells' looks give it (delay, playbackRate, tint, scaleIn, size, the ColorMatrix hue) and the areas' (opacity, fadeIn, startTime, rotate, temporary)", p.refused);
check(p.preloader, "Sequencer's preloader (preloadForClients) is there", p.preloader);
check(p.effectManager?.getEffects && p.effectManager?.endEffects, "Sequencer's EffectManager (getEffects, endEffects) is there, for the Ablaze flames", p.effectManager);
check(p.rollClasses.length === 4, "WFRP4e has the four test classes the magic effects read (CastTest, WomCastTest, ChannelTest, PrayerTest)", p.rollClasses);
const lores = p.magicLores.map((k) => `${k} -> ${E.loreKey(k)}`);
check(p.magicLores.filter((k) => E.loreKey(k) === k).length >= 10, `the system's lores have their own look in the table: ${lores.join(", ")}`, lores);
info(`Dice So Nice: ${JSON.stringify(p.diceSoNice)} (a spell's effect waits for its dice, at most 4 s)`);
info(`the newest magic cards in the chat, as the effects read them: ${JSON.stringify(p.cards)}`);
const groups = Object.keys(D.GROUPS).sort(), live = [...p.weaponGroups].sort();
check(JSON.stringify(groups) === JSON.stringify(live), "WFRP4e's weapon groups are the table's", { table: groups, system: live });
check(!!p.here && p.here.build === E.BUILD, `this login runs effects ${E.BUILD} (reload it after the push)`, p.here);
check(p.engine?.build === E.BUILD, `the engine's window (${p.engine?.user ?? "?"}) runs effects ${E.BUILD} (F5 the Gamemaster window after the push)`, p.engine);
const lvl = Number(p.createLevel);
const cannot = p.userRoles.filter((u) => Number.isFinite(lvl) && u.role <= lvl).map((u) => u.user);
check(!cannot.length, `Sequencer lets every user play an effect on their own screen ("permissions-effect-create" ${p.createLevel})`, { cannot, roles: p.userRoles });
info(`the engine's window is ${JSON.stringify(p.engine?.page ?? null)} (each screen plays its own copy; a covered one plays nothing)`);
info(`Sequencer keeps kept effects in: ${JSON.stringify(p.keptIn)}`);
info(`Automated Animations: ${JSON.stringify(p.modules.autoanimations)}; world settings stored for it: ${p.aaStored.join(", ") || "none (never set up)"}; auto-recognition labels: ${p.aaLabels.length}; world items with their own: ${p.aaItemsSetUp.join(", ") || "none"}; it would play for: ${p.aaWouldPlay.join(", ") || "none of the sandbox copies' or a Core Human's weapons"}`);
info(`Sequencer's own switches: ${JSON.stringify(p.sequencerSettings)}`);
info(`Malus settings: ${JSON.stringify(p.settings)}; users' switches: ${JSON.stringify(p.userSwitches)}`);
info(`weapons looked at: ${p.weapons.map((w) => `${w.who}: ${w.name} (${w.type}${w.group ? `, ${w.group}` : ""}${w.ranged ? ", ranged" : ""}) -> ${E.pickAttack(w).anim ?? "none"}`).join("; ")}`);
console.log("\n----- the facts, for the brief -----");
console.log(JSON.stringify(p, null, 1));
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
