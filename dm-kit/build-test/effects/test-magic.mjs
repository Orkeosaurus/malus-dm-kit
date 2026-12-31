// Effects you can see, Build 2 (issue #50, brief project-files/briefs/effects-you-can-see.md, "How to check it worked",
// check 8): spells, prayers, miscasts, the DM's named effects and Ablaze, for real in Foundry, for the PC step. Run from
// the clone's top folder with no player in the game, after the push is in, deploy.ps1 has loaded the DM Tools macro and
// every GM window is reloaded (reload-gm.mjs):
//   node dm-kit/build-test/effects/test-magic.mjs               every check, then the sandbox reset
//   node dm-kit/build-test/effects/test-magic.mjs --keep        the same, without the reset at the end
//   node dm-kit/build-test/effects/test-magic.mjs --no-shots    without the pixel counts and screenshots (8i)
//   node dm-kit/build-test/effects/test-magic.mjs --no-reload   8j without reloading the engine's window (the load's
//                                                               own clean-up is asked for instead)
//   node dm-kit/build-test/effects/test-magic.mjs --only prayers,left    those parts alone, after the same set-up: lores
//                                                               (8a, 8b), looks (8l), miscasts, prayers, hidden, named,
//                                                               ablaze (8g, 8h), areas (8m), pictures (8i), left (8j)
// Needs what test-effects.mjs needs (fight-lib.mjs does the set-up): Foundry up with the Malus world and the test
// sandbox, Malus Narrator, Sequencer and JB2A on, the hidden Claude login (Edge, CDP 9333), the Scene Maker macro. No
// DM turn is spent: a roll card is no player's line. In the sandbox only: one sandbox copy beside a Core "Human" cast
// as "Test Bandit", who is given the Core pack's spells (the lowest CN of each lore, no area spell when there is
// another), a prayer and later the Arcane Magic talent. Every die is set (preData.roll), so no dice are thrown.
//   8a. a successful cast of each lore at the copy: the lore's circle (or a cantrip's or hedge magic's plain cast)
//       under the Bandit, then the look of that spell (spell-looks.js, #180) as the plan worked out here from the card
//       has it, the grey and white filters on Ulgu and Hysh; a witchcraft cast crackles too (the system miscasts every
//       witchcraft cast)
//   8l. hand-picked spells (#180), one for each thing a look can do: they come one after another as planned; what Sequencer
//       made of each piece on this screen (delay, speed, tint, size, colour, fall) is printed to be read, not judged
//   8b. an Arcane spell (no lore of its own): the plain cast, then the Wind of the caster's Arcane Magic talent
//   8c. a fumbled cast (a minor miscast: the crackle), a fumbled witchcraft cast (a major one: the crackle and the
//       blast), a fumbled channelling; a failed cast with no miscast shows nothing
//   8d. a prayer heard (the light, a mark on the copy), a fumbled prayer (the Wrath's lightning alone), a prayer heard
//       by a sinner (both)
//   8e. a hidden caster shows nothing; a hidden target loses only its mark; a blind roll shows to the GMs alone
//   8f. the DM Tools "effect": each of the ten names at the copy, one at a spot in yards, lightning from the Bandit to
//       the copy, once through the macro; a hidden token, an unknown name and no place are refused in one line
//   8g. Ablaze on the Bandit: a flame while it burns, gone when hidden, back when seen, gone when the Condition goes;
//       this login's own "Show effects on my screen" off takes the burning flame off its screen alone, and back
//   8h. "Effects on the map" off: no cast plays, the named effect is refused, the flame goes; on again: it is back
//   8m. areas at their true size (#178 Build 3): how long Sequencer really shows a piece that is played faster, or starts part-way
//       in (effects.js build() counts on its rule); a creature's Breath, Vomit, Howl, Whirlwind, Corrosive Blood and a gun's
//       Spread asked of the engine's window with no fight behind them: each plays on every screen, and is as wide on the map as
//       planned. A spell that lands on its area and the loop in its ring are checked where they are cast: ../magic/test-areas.mjs
//   8i. on the hidden login's map: the fire circle, the spell's look at the copy, Hysh's and Ulgu's circles, the flame and a named
//       smoke put pixels there; the screenshots show whether Hysh reads white and Ulgu grey
//   8j. a flame with no burning token under it (as a crash leaves one) is gone after the engine's window reloads, and
//       the burning Bandit has one flame after it, not two
//   8k. no console error or warning from the effects on the hidden login, which draws them as another screen
// Every cast, prayer and named effect that plays is also checked on the hidden login: it played its own copy, once
// (since 2026-11-27 each screen plays its own, so a covered Gamemaster window cannot hold the pieces back).
// Last the sandbox reset (it takes the Bandit away) and a look at the campaign's PCs: untouched.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FOE, sleep, pass, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, reloadClaude, install } from "../fight-engine/fight-lib.mjs";
import { cdp, installMeasure, SHOT_CSS, SHOT_CSS_LIST, screenFor, watchConsole, OURS } from "./fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOD_DIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(MOD_DIR, "effects.js")).href);
const { DATA } = await import(pathToFileURL(path.join(MOD_DIR, "effects-data.js")).href);
const { GODS, MISCASTS, godOf } = await import(pathToFileURL(path.join(MOD_DIR, "spell-looks.js")).href);
const { addMagicSounds, srcOf } = await import(pathToFileURL(path.join(MOD_DIR, "effects-sounds.js")).href);
const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const KEEP = process.argv.includes("--keep");
const SHOTS = !process.argv.includes("--no-shots");
const RELOAD = !process.argv.includes("--no-reload");
const PARTS = { lores, looks: picked, miscasts, prayers, hidden, named: namedEffects, ablaze: ablazeChecks, areas: () => step("8m", areas), pictures, left: () => step("8j", leftBehind) };
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").split(",").filter(Boolean) : null;
if (only && (!only.length || only.some((n) => !PARTS[n]))) { fail(`--only takes some of: ${Object.keys(PARTS).join(", ")}`, only); finish(); }
const SETTING = `game.settings.set("malus-narrator", "fightEffects", `;

const { prevScene } = await ready();
const before = await campaign();
const fx = (run, args) => ev(`MalusEffects.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 20000);
let engineUser = null;
{
  let here = await ev("globalThis.MalusEffects?.build ?? null", 5000);
  if (here !== E.BUILD) {   // the push changed only the effects: this login still runs the old ones
    info(`this login runs effects ${here ?? "none"}: reloading it`);
    if (await reloadClaude()) { await inPage(install); here = await ev("globalThis.MalusEffects?.build ?? null", 5000); }
  }
  check(here === E.BUILD, `0. this login runs effects ${E.BUILD}`, here);
  let st;
  try { st = await fx("state"); } catch (e) { st = { error: e.message }; }
  if (st?.build !== E.BUILD) { fail(`0. the engine's window runs effects ${E.BUILD} (reload-gm.mjs after the push)`, st); finish(); }
  engineUser = st.user;
  pass(`0. the engine's window (${st.user}) runs effects ${E.BUILD}, Sequencer ${st.sequencer ? "there" : "MISSING"}, Automated Animations ${st.automatedAnimations ? "ON" : "off"}`);
  check(st.on === true, "0. Effects on the map is on", st.on);
  // each screen plays its own copy, and a window that is not seen plays nothing: this login must be seen to count
  try { await cdp((await findGamePage()).page, "Page.bringToFront"); } catch (e) { info(`0. could not bring this login to the front (${e.message})`); }
  const seen = await ev("document.visibilityState", 5000).catch((e) => e.message);
  check(seen === "visible", "0. this hidden login's page is seen (a window that is not seen plays nothing)", seen);
  info(`0. the engine's window is ${JSON.stringify(st.page ?? null)} (seen or not, every other screen keeps its own time)`);
  const dsn = await ev(`!!game.modules.get("dice-so-nice")?.active`, 5000);
  info(`0. Dice So Nice is ${dsn ? "on: a card with real dice waits for them to land (this test sets every die, so none are thrown)" : "off"}`);
}
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const CT = await inPage((pc) => window.__ft.hub().tokens.find((t) => t.actorId === pc.id)?.id ?? null, setup.pc);
const BT = setup.foe.token;
info(`the caster: ${setup.foe.name} beside ${setup.pc.token}, on ${setup.hub}`);

// ---------- in the page: the Bandit's magic, rolled with set dice ----------
function installMagic() {
  const mt = (window.__mt = window.__mt ?? {});
  const hub = () => window.__ft.hub();
  const bandit = (foe) => fromUuidSync(foe.uuid);
  const asTarget = (id) => { const d = hub().tokens.get(id); return d ? (d.object ?? { actor: d.actor, document: d, id: d.id, name: d.name }) : null; };
  // kind: "cast" | "channel" | "prayer"; the item by id on the Bandit; the dice set to roll
  mt.roll = async ({ foe, item, kind = "cast", roll, targets = [], rollMode = "publicroll", modifier = 60 }) => {
    const B = bandit(foe), it = B.items.get(item);
    if (!it) return { error: `the Bandit has no item ${item}` };
    const go = kind === "channel" ? B.setupChannell : kind === "prayer" ? B.setupPrayer : B.setupCast;
    const t = await go.call(B, it, { skipDialog: true, targets: targets.map(asTarget).filter(Boolean), fields: { difficulty: "average", modifier, rollMode } });
    t.preData.roll = roll;
    await t.roll();
    const m = t.message ?? game.messages.get(t.context?.messageId);
    const r = t.result ?? {};
    return { id: m?.id ?? null, facts: m ? MalusEffects.facts(m) : null, rollClass: t.preData?.rollClass ?? t.constructor?.name, roll: r.roll, target: r.target,
      SL: r.SL, outcome: r.castOutcome ?? r.outcome ?? null, minor: !!r.minormis, major: !!r.majormis, catastrophic: !!r.catastrophicmis, wrath: !!r.wrath,
      blind: !!m?.blind, whisper: (m?.whisper ?? []).length };
  };
  mt.hide = async (id, hidden) => { await hub().tokens.get(id)?.update({ hidden }); await window.__ft.sleep(400); return !!hub().tokens.get(id)?.hidden; };
  // the flames this screen shows (a GM's screen keeps a hidden copy of one played for others: see hideNotMine)
  const ours = (prefix) => (Sequencer.EffectManager.getEffects({ sceneId: hub().id }) ?? []).filter((e) => String(e?.data?.name ?? "").startsWith(prefix));
  mt.flamesHere = (prefix) => ours(prefix).filter((e) => e.visible !== false).map((e) => String(e.data.name));
  mt.flamesHereAll = (prefix) => ours(prefix).map((e) => ({ name: String(e.data.name), users: e.data.users ?? null, visible: e.visible, alpha: Math.round(100 * Number(e.alpha ?? 1)) / 100 }));
  return true;
}
await inPage(installMagic);
const cast = (o) => inPage((a) => window.__mt.roll(a), { foe: setup.foe, targets: [CT], ...o }, 40000);
const hide = (id, on) => inPage(({ id, on }) => window.__mt.hide(id, on), { id, on });

// the Core pack's magic in the Bandit's hands (its token's own items: the reset takes it away)
const NEEDED = ["fire", "heavens", "metal", "beasts", "life", "light", "death", "shadow", "petty", "hedgecraft", "witchcraft", ""];
const WANTED = [...NEEDED, "daemonology", "necromancy", "undivided", "nurgle", "slaanesh", "tzeentch"];   // the rest: Dhar, when Core has them
const armed = await inPage(async ({ foe, wanted }) => {
  const B = fromUuidSync(foe.uuid);
  const packs = game.packs.filter((p) => p.documentName === "Item" && (p.metadata?.packageName ?? p.metadata?.package) === "wfrp4e-core");
  if (!packs.length) return { error: "no wfrp4e-core Item pack" };
  const all = [];
  for (const p of packs) for (const e of await p.getIndex({ fields: ["type", "system.lore.value", "system.cn.value", "system.target.aoe"] })) all.push({ pack: p.collection, ...e });
  const easiest = (list) => list.sort((a, b) => (Number(!!a.system?.target?.aoe) - Number(!!b.system?.target?.aoe))
    || (Number(a.system?.cn?.value ?? 0) - Number(b.system?.cn?.value ?? 0)) || a.name.localeCompare(b.name))[0] ?? null;
  const make = async (e) => { const d = (await game.packs.get(e.pack).getDocument(e._id)).toObject(); delete d._id; const [m] = await B.createEmbeddedDocuments("Item", [d]); return m; };
  const out = { spells: {}, missing: [] };
  for (const lore of wanted) {
    const e = easiest(all.filter((x) => x.type === "spell" && String(x.system?.lore?.value ?? "") === lore));
    if (!e) { out.missing.push(lore || "(Arcane)"); continue; }
    const m = await make(e);
    out.spells[lore] = { id: m.id, name: m.name, cn: Number(m.system?.cn?.value ?? 0) };
  }
  // a second fire spell (or cantrip) for the channelling, so the one cast elsewhere keeps no channelled SL
  const ce = easiest(all.filter((x) => x.type === "spell" && String(x.system?.lore?.value ?? "") === "fire"))
    ?? easiest(all.filter((x) => x.type === "spell" && String(x.system?.lore?.value ?? "") === "petty"));
  if (ce) { const m = await make(ce); out.channel = { id: m.id, name: m.name }; }
  const pe = easiest(all.filter((x) => x.type === "prayer"));
  if (pe) { const m = await make(pe); out.prayer = { id: m.id, name: m.name, god: m.system?.god?.value ?? null, talents: (B.itemTypes?.talent ?? []).map((t) => ({ name: t.name })) }; }
  const te = all.find((x) => x.type === "talent" && /^arcane magic\b/i.test(x.name));
  out.talent = te ? { pack: te.pack, id: te._id, name: te.name } : null;
  out.lores = Object.keys(game.wfrp4e?.config?.magicLores ?? {});
  return out;
}, { foe: setup.foe, wanted: WANTED }, 120000);
if (armed.error) { fail("set-up: the Core pack's magic", armed.error); await backToStart(prevScene, { keep: KEEP }); finish(); }
info(`the Bandit's magic: ${Object.entries(armed.spells).map(([l, s]) => `${l || "Arcane"}: ${s.name} (CN ${s.cn})`).join("; ")}; prayer ${armed.prayer?.name ?? "none"}; talent ${armed.talent?.name ?? "none"}`);
if (armed.missing.length) info(`no Core spell found for: ${armed.missing.join(", ")}`);
for (const lore of NEEDED) check(!!armed.spells[lore], `set-up: Core has ${lore ? `a ${lore}` : "an Arcane (no lore)"} spell for the Bandit`, armed.missing);

// ---------- what played ----------
const shownOf = (plan) => (plan ?? []).filter((x) => x.part !== "sound"), partsOf = (p) => shownOf(p?.plan).map((x) => x.part);
// the kinds of sound a card's plan carries, and what its own facts say it should (#174 Build 2; "Fight sounds" is off for the run)
const kindsOf = (plan) => (plan ?? []).filter((x) => x.part === "sound").map((x) => x.kind);
const soundsFor = (f) => kindsOf(addMagicSounds(E.planMagic(f), { ...f, lore: E.loreKey(f.lore ?? "") }, DATA.TIMING, () => 0));
// the plays for one card (its message id), once they stop coming
async function playsFor(key, ms = 10000) {
  const end = Date.now() + ms;
  let got = [];
  while (Date.now() < end) {
    await sleep(600);
    got = (await fx("state")).plays.filter((p) => p.key === key);
    if (got.length) { await sleep(1200); return (await fx("state")).plays.filter((p) => p.key === key); }
  }
  return got;
}
// what the hidden login's Sequencer made since watch() (the effects reach every screen from the engine's window)
const watch = () => ev("window.__fxm.watch()", 5000);
const seenHere = () => ev("window.__fxm.seen()", 5000).catch(() => []);
const madeHere = (seen, file) => seen.some((f) => f === file || f.startsWith(`${file}.`));
// until every file has been made here (a piece after a long one starts seconds later), or 8 s
async function reached(files, ms = 8000) {
  const end = Date.now() + ms;
  let seen = [];
  while (Date.now() < end) { seen = await seenHere(); if (files.every((f) => madeHere(seen, f))) break; await sleep(400); }
  return seen;
}
async function expectMagic(label, r, { parts = [], not = [], files = {}, skipped = null, filter = undefined } = {}) {
  if (r?.error || !r?.id) return fail(`${label}: the card was rolled`, r);
  const list = await playsFor(r.id);
  if (skipped) {
    check(list.length === 1 && new RegExp(skipped, "i").test(list[0]?.skipped ?? ""), `${label}: nothing played (${skipped})`, list.map((p) => ({ skipped: p.skipped, parts: partsOf(p) })));
    return list[0];
  }
  if (!parts.length) { check(!list.length, `${label}: nothing played, not even a record`, list); return null; }
  check(list.length === 1, `${label}: exactly one sequence for the card`, list.map((p) => ({ parts: partsOf(p), skipped: p.skipped })));
  const p = list[0];
  if (!p) return null;
  check(!p.skipped && p.plan?.length, `${label}: it played`, p.skipped ?? p);
  check(!p.error, `${label}: Sequencer played it with no error`, p.error);
  const got = partsOf(p);
  for (const h of parts) check(got.includes(h), `${label}: has the ${h}`, got);
  for (const n of not) check(!got.includes(n), `${label}: no ${n}`, got);
  const sounds = p.plan.filter((x) => x.part === "sound");
  check(sounds.length > 0 && JSON.stringify(kindsOf(p.plan)) === JSON.stringify(soundsFor(r.facts)) && sounds.every((x) => !!srcOf(x.sound)), `${label}: its sound is the ${soundsFor(r.facts).join(" and the ")}`, sounds);
  for (const [part, file] of Object.entries(files)) {
    const piece = p.plan.find((x) => x.part === part);
    check(piece?.file === file, `${label}: the ${part} is ${file}`, piece?.file);
  }
  if (filter !== undefined) {
    const c = p.plan.find((x) => x.part === "circle");
    check(JSON.stringify(c?.filter ?? null) === JSON.stringify(filter), `${label}: the circle's filter is ${filter ? JSON.stringify(filter) : "none"}`, c?.filter ?? null);
  }
  const seen = await reached(p.plan.filter((y) => y.file).map((y) => y.file));
  for (const x of p.plan.filter((y) => y.file)) check(madeHere(seen, x.file), `${label}: the ${x.part} reached another screen (this hidden login)`, seen);
  const mine = await ev(`(globalThis.MalusEffects?.shown ?? []).filter((x) => x.key === ${JSON.stringify(p.key)})`, 5000).catch((e) => e.message);
  check(Array.isArray(mine) && mine.length === 1 && mine[0].played && !mine[0].error, `${label}: this hidden login played its own copy, once (each screen keeps its own time)`, mine);
  info(`${label}: ${got.join(", ")}; sounds: ${sounds.map((x) => `${x.kind} ${x.sound}`).join(", ")} (${p.startMs} ms from the card to sending it, ${p.users} user(s)${p.secret ? ", for those who may read the card" : ""}; the engine's window: ${p.here ?? "?"}${p.pushed ? `, ${p.pushed} sent the old way` : ""})`);
  return p;
}
// one case of the test: a throw ends that case alone
async function step(label, fn) {
  try { await fn(); } catch (e) { fail(`${label} ran to its end`, String(e?.message ?? e).split("\n").slice(0, 4).join(" | ")); }
}
const until = async (fn, ms = 8000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await sleep(400); } return v; };
const flames = async () => (await fx("state")).flames ?? [];
const FLAME = E.flameName(BT);

// ---------- 8a, 8b: a successful cast per lore ----------
async function lores() {
  for (const lore of WANTED.filter((l) => l !== "")) {
    const sp = armed.spells[lore];
    if (!sp) continue;
    await step(`8a ${lore}`, async () => {
      await watch();
      const r = await cast({ item: sp.id, roll: 5 });
      if (r.outcome !== "success") return fail(`8a. ${lore}: the set dice gave a successful cast of ${sp.name}`, r);
      const key = E.loreKey(lore), L = DATA.LORES[key], want = E.planMagic(r.facts), look = [...new Set(want.map((p) => p.part))].filter((p) => !["circle", "cast", "crackle", "blast"].includes(p));
      const files = L.circle ? { circle: L.circle } : { cast: L.cast };
      check(look.length > 0, `8a. ${lore}: ${sp.name} has a look of its own beside the circle`, r.facts);
      const mis = r.facts?.miscast ?? "", big = mis && mis !== "minor";   // a witchcraft cast's own miscast
      await expectMagic(`8a. ${sp.name} (${lore}, ${L.wind})`, r, {
        parts: [L.circle ? "circle" : "cast", ...look, ...(mis ? ["crackle"] : []), ...(big ? ["blast"] : [])],
        not: [L.circle ? "cast" : "circle", ...(mis ? [] : ["crackle"]), ...(big ? [] : ["blast"])],
        files, filter: L.circle ? (want.find((p) => p.part === "circle")?.filter ?? null) : undefined });
      if (lore === "witchcraft") check(!!mis, "8a. the witchcraft cast miscast, as the system has it, and crackled", r.facts);
    });
  }
  await step("8b", async () => {
    const sp = armed.spells[""];
    if (!sp) return fail("8b. an Arcane spell (no lore of its own) to cast", armed.missing);
    await watch();
    const plain = await cast({ item: sp.id, roll: 5 });
    if (plain.outcome !== "success") return fail(`8b. the set dice gave a successful cast of ${sp.name}`, plain);
    await expectMagic(`8b. ${sp.name} (Arcane, no Arcane Magic talent)`, plain, { parts: E.planMagic(plain.facts).map((p) => p.part), not: ["circle"], files: { cast: DATA.LORES[DATA.ARCANE_DEFAULT].cast } });
    if (!armed.talent) return fail("8b. the Core pack has the Arcane Magic talent", armed.talent);
    // WFRP4e keeps a talent's specification in its name (the talent has no field for it): "Arcane Magic (Fire)"
    const tal = await inPage(async ({ foe, t }) => {
      const B = fromUuidSync(foe.uuid), d = (await game.packs.get(t.pack).getDocument(t.id)).toObject();
      delete d._id;
      const was = d.name;
      d.name = "Arcane Magic (Fire)";
      const [m] = await B.createEmbeddedDocuments("Item", [d]);
      return { name: m.name, was };
    }, { foe: setup.foe, t: armed.talent });
    info(`8b. the Bandit now has ${tal.name} (the Core pack's talent, named ${tal.was} there)`);
    check(tal.name === "Arcane Magic (Fire)", "8b. the talent keeps the lore in its name", tal);
    await watch();
    const fire = await cast({ item: sp.id, roll: 5 });
    await expectMagic(`8b. ${sp.name} (Arcane, by a caster of the Lore of Fire)`, fire, { parts: E.planMagic({ ...fire.facts, lore: "fire" }).map((p) => p.part), not: ["cast"], files: { circle: DATA.LORES.fire.circle } });
  });
}

// ---------- 8l: the hand-picked looks, one for each thing a look can do (#180) ----------
const SAMPLE = ["T'Essla's Arc", "Comet of Casandora", "Firewall", "Steal Life", "Curse of Rust", "Banishment", "Sleep"];   // flies and the next piece later; falls; a wide picture; flies back; a tint; round the caster; a cantrip
async function picked() {
  const got = await inPage(async ({ foe, names }) => {
    const B = fromUuidSync(foe.uuid), plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), out = {};
    for (const p of game.packs.filter((p) => p.documentName === "Item")) for (const e of await p.getIndex({ fields: ["type"] })) {
      const n = names.find((x) => plain(x) === plain(e.name));
      if (!n || out[n] || e.type !== "spell") continue;
      const d = (await p.getDocument(e._id)).toObject(); delete d._id;
      const [m] = await B.createEmbeddedDocuments("Item", [d]);
      out[n] = { id: m.id, cn: Number(m.system?.cn?.value ?? 0), pack: p.collection };
    }
    return out;
  }, { foe: setup.foe, names: SAMPLE }, 120000);
  for (const name of SAMPLE) await step(`8l ${name}`, async () => {
    if (!got[name]) return info(`8l. ${name} is in no pack that is on: not tried`);
    const go = async () => { await watch(); return cast({ item: got[name].id, roll: 1, modifier: 60 + 10 * got[name].cn }); };
    let r;
    if (SHOTS) r = await drawn(`look-${name.replace(/\W+/g, "-")}`, [BT, CT], go, []); else r = await go();
    if (r.outcome !== "success") return fail(`8l. the set dice gave a successful cast of ${name}`, r);
    const want = E.planMagic(r.facts);
    const p = await expectMagic(`8l. ${name}`, r, { parts: [...new Set(want.map((x) => x.part))] });
    if (!p) return;
    check(JSON.stringify(shownOf(p.plan)) === JSON.stringify(want), `8l. ${name}: the engine's window planned the look worked out here`, { engine: p.plan, here: want });
    // what Sequencer keeps of each piece on this screen, beside what was asked: read, and said in the report
    info(`8l. ${name}, as Sequencer made it here: ${JSON.stringify(await inPage(() => (window.__fxm.made ?? []).map(({ e }) => { const d = e?.data ?? {}; return { file: String(d.file ?? "").split("/").pop(), delay: d.delay ?? null, rate: d.playbackRate ?? null, tint: d.tint ?? null, size: d.size ?? null, scaleIn: d.scaleIn ?? null, filters: d.filters ?? null, below: d.sortLayer ?? null, ms: d.duration ?? null }; })))}`);
  });
}

// ---------- 8c: miscasts ----------
async function miscasts() {
  const sp = armed.spells.fire ?? armed.spells.petty;
  await step("8c minor", async () => {
    await watch();
    const r = await cast({ item: sp.id, roll: 99, modifier: 0 });   // 96 or more always fails; a double is a fumble
    if (!r.minor || r.outcome === "success") return fail("8c. the set dice gave a fumbled cast with a minor miscast", r);
    await expectMagic(`8c. a fumbled ${sp.name}: a minor miscast`, r, { parts: ["crackle"], not: ["circle", "cast", "hit", "blast"], files: { crackle: MISCASTS.crackle.file } });
  });
  await step("8c fail", async () => {
    const r = await cast({ item: sp.id, roll: 97, modifier: 0 });   // 97: no double, so no fumble
    if (r.outcome === "success" || r.minor || r.major) return fail("8c. the set dice gave a failed cast with no miscast", r);
    await expectMagic(`8c. a failed ${sp.name} with no miscast`, r, {});
  });
  await step("8c major", async () => {
    const w = armed.spells.witchcraft;
    if (!w) return fail("8c. a witchcraft spell for the major miscast", armed.missing);
    await watch();
    const r = await cast({ item: w.id, roll: 99, modifier: 0 });   // the fumble and witchcraft's own: two, a major one
    if (!r.major && !r.catastrophic) return fail("8c. the set dice gave a fumbled witchcraft cast with a major miscast", r);
    await expectMagic(`8c. a fumbled ${w.name}: a major miscast`, r, { parts: ["crackle", "blast"], not: ["circle", "hit"], files: { crackle: MISCASTS.crackle.file, blast: MISCASTS.blast.file } });
  });
  await step("8c channel", async () => {
    if (!armed.channel) return fail("8c. a spell for the channelling", armed);
    await watch();
    const r = await cast({ item: armed.channel.id, kind: "channel", roll: 99, modifier: 0, targets: [] });
    if (r.error || !(r.minor || r.major || r.catastrophic)) return fail("8c. the set dice gave a fumbled channelling with a miscast", r);
    await expectMagic(`8c. a fumbled channelling (${r.major || r.catastrophic ? "major" : "minor"}, ${r.rollClass})`, r,
      { parts: ["crackle", ...(r.major || r.catastrophic ? ["blast"] : [])], not: ["circle", "hit", ...(r.major || r.catastrophic ? [] : ["blast"])] });
  });
}

// ---------- 8d: prayers ----------
async function prayers() {
  const pr = armed.prayer;
  if (!pr) return fail("8d. the Core pack has a prayer for the Bandit", armed);
  const sin = (n) => inPage(async ({ foe, n }) => { await fromUuidSync(foe.uuid).update({ "system.status.sin.value": n }); return true; }, { foe: setup.foe, n });
  await step("8d heard", async () => {
    await sin(0);
    await watch();
    const r = await cast({ item: pr.id, kind: "prayer", roll: 5 });
    if (r.outcome !== "success" || r.wrath) return fail(`8d. the set dice gave ${pr.name} heard, with no Wrath`, r);
    // as magicPlan does: the card's own word, else the prayer's in the Bandit's hands; then the Bless or Invoke talents
    const named = godOf(r.facts?.prayer ?? pr.god, pr.talents), god = GODS[named];
    info(`8d. the god of ${pr.name}, as the effects read it: ${named || "none (the plain gold light)"} (the card says ${JSON.stringify(r.facts?.prayer ?? null)}, the prayer ${JSON.stringify(pr.god)})`);
    await expectMagic(`8d. ${pr.name} heard`, r, { parts: ["light", "hit"], not: ["wrath"], files: { light: god ? god.light[0].file : DATA.PRAYER.light, hit: god ? god.hit[0].file : DATA.PRAYER.hit } });
  });
  await step("8d wrath", async () => {
    await watch();
    const r = await cast({ item: pr.id, kind: "prayer", roll: 99, modifier: 0 });
    if (r.outcome === "success" || !r.wrath) return fail(`8d. the set dice gave ${pr.name} refused, with the Wrath of the Gods`, r);
    await expectMagic(`8d. ${pr.name} fumbled: the Wrath of the Gods`, r, { parts: ["wrath"], not: ["light", "hit"], files: { wrath: DATA.PRAYER.wrath } });
  });
  await step("8d both", async () => {
    await sin(5);
    try {
      await watch();
      const r = await cast({ item: pr.id, kind: "prayer", roll: 3 });   // its units (3) at most the Sin (5): Wrath, though heard
      if (r.outcome !== "success" || !r.wrath) return fail(`8d. the set dice gave ${pr.name} heard by a sinner, with the Wrath`, r);
      await expectMagic(`8d. ${pr.name} heard by a sinner`, r, { parts: ["light", "hit", "wrath"] });
    } finally { await sin(0); }
  });
}

// ---------- 8e: hidden and secret ----------
async function hidden() {
  const sp = armed.spells.fire ?? armed.spells.petty;
  await step("8e caster", async () => {
    await hide(BT, true);
    try { await expectMagic("8e. a hidden caster", await cast({ item: sp.id, roll: 5 }), { skipped: "nothing to show" }); }
    finally { await hide(BT, false); }
  });
  await step("8e target", async () => {
    await hide(CT, true);
    try {
      await watch();
      await expectMagic("8e. a hidden target", await cast({ item: sp.id, roll: 5 }), { parts: [sp === armed.spells.fire ? "circle" : "cast"], not: ["hit", "shot", "area"] });
    } finally { await hide(CT, false); }
  });
  await step("8e blind", async () => {
    await watch();
    const r = await cast({ item: sp.id, roll: 5, rollMode: "blindroll" });
    check(r.blind, "8e. the card was rolled blind", r);
    const p = await expectMagic("8e. a blind roll", r, { parts: [sp === armed.spells.fire ? "circle" : "cast"] });
    const gms = await ev("game.users.filter((u) => u.isGM).length", 5000);
    check(p?.secret === true && p.users <= gms, `8e. a blind roll shows to the GMs alone (${p?.users} user(s), ${gms} GM user(s))`, p);
  });
}

// ---------- 8f: the DM's named effects ----------
const named = (args) => ev(`MalusEffects.named(${JSON.stringify(args)})`, 20000);
async function namedEffects() {
  for (const name of Object.keys(DATA.NAMED)) {
    await step(`8f ${name}`, async () => {
      await watch();
      const said = String(await named({ name, at: setup.pc.token }));
      check(said.startsWith(`${name} at ${setup.pc.token}: shown to`), `8f. ${name} at the copy answers what it showed`, said);
      const seen = await reached([DATA.NAMED[name].file]);
      check(madeHere(seen, DATA.NAMED[name].file), `8f. ${name} (${DATA.NAMED[name].file}) reached another screen`, seen);
      await sleep(800);
      const rec = (await fx("state")).plays.filter((p) => p.key === `named:${name}`).at(-1);
      check(rec && !rec.error && !rec.skipped, `8f. ${name}: Sequencer played it with no error`, rec);
      const mine = await ev(`(globalThis.MalusEffects?.shown ?? []).filter((x) => x.key === "named:${name}").at(-1) ?? null`, 5000).catch((e) => e.message);
      check(mine?.played === true && !mine.error, `8f. ${name}: this hidden login played its own copy, with no error`, mine);
    });
  }
  await step("8f spot", async () => {
    await watch();
    const said = String(await named({ name: "smoke", at: "4,6" }));
    check(said.startsWith("smoke at 4, 6 yards: shown to"), "8f. smoke at a spot in yards", said);
    await sleep(1200);
    const where = await inPage(() => {
      const e = window.__fxm.made.at(-1)?.e, s = e?.data?.source;
      const p = s && typeof s === "object" && Number.isFinite(Number(s.x)) ? s : e?.position;
      return p ? { x: Math.round(Number(p.x)), y: Math.round(Number(p.y)), from: p === s ? "data.source" : "position" } : null;
    });
    const want = await inPage(() => { const d = canvas.dimensions, per = d.size / (canvas.scene.grid.distance || 2); return { x: Math.round(d.sceneX + 4 * per), y: Math.round(d.sceneY + 6 * per) }; });
    check(where && Math.hypot(where.x - want.x, where.y - want.y) <= 5, "8f. the smoke is at 4, 6 yards from the map's top-left", { drawn: where, want });
  });
  await step("8f line", async () => {
    await watch();
    const said = String(await named({ name: "lightning", at: FOE, to: setup.pc.token }));
    check(said.startsWith(`lightning from ${FOE} to ${setup.pc.token}: shown to`), "8f. lightning from the Bandit to the copy", said);
    const seen = await reached([DATA.NAMED.lightning.line]);
    check(madeHere(seen, DATA.NAMED.lightning.line), `8f. the bolt (${DATA.NAMED.lightning.line}) reached another screen`, seen);
  });
  await step("8f macro", async () => {
    await watch();
    const said = String(await inPage(async (at) => String(await game.macros.getName("DM Tools").execute({ args: { action: "effect", name: "glow", at } })), setup.pc.token, 30000));
    check(said.startsWith(`glow at ${setup.pc.token}: shown to`), "8f. the DM Tools macro's effect action (deploy.ps1 loads the macro)", said);
  });
  await step("8f refusals", async () => {
    await hide(BT, true);
    try {
      await watch();
      const said = String(await named({ name: "fire", at: FOE }));
      check(/^Refused: .*hidden/.test(said), "8f. a hidden token is refused", said);
      const line = String(await named({ name: "lightning", at: setup.pc.token, to: FOE }));
      check(/^Refused: .*hidden/.test(line), "8f. a line towards a hidden token is refused", line);
      await sleep(1000);
      check(!(await seenHere()).length, "8f. and nothing was drawn for them", await seenHere());
    } finally { await hide(BT, false); }
    const unknown = String(await named({ name: "rainbow", at: setup.pc.token }));
    check(/^no effect called "rainbow"\. Effects: /.test(unknown) && Object.keys(DATA.NAMED).every((n) => unknown.includes(n)), "8f. an unknown name answers with the list", unknown);
    check(/^effect needs at/.test(String(await named({ name: "smoke" }))), "8f. no place is refused", await named({ name: "smoke" }));
    check(/^no token "Nobody Here"/.test(String(await named({ name: "smoke", at: "Nobody Here" }))), "8f. a token not on the map is refused", await named({ name: "smoke", at: "Nobody Here" }));
  });
}

// ---------- 8g, 8h: Ablaze and the switch ----------
const ablaze = (on) => inPage(async ({ foe, on }) => {
  const B = fromUuidSync(foe.uuid);
  if (on && !B.hasCondition("ablaze")) await B.addCondition("ablaze");
  if (!on && B.hasCondition("ablaze")) await B.removeCondition("ablaze");
  await window.__ft.sleep(300);
  return !!B.hasCondition("ablaze");
}, { foe: setup.foe, on });
const burns = (want, ms = 8000) => until(async () => (await flames()).includes(FLAME) === want, ms);
async function ablazeChecks() {
  await step("8g", async () => {
    check(await ablaze(true), "8g. the Bandit is Ablaze", false);
    check(await burns(true), "8g. a flame burns on it", await flames());
    await sleep(1500);
    check((await flames()).filter((n) => n === FLAME).length === 1, "8g. one flame, not two (each change of the token syncs again)", await flames());
    check((await inPage((p) => window.__mt.flamesHere(p), DATA.ABLAZE.prefix)).includes(FLAME), "8g. the flame is on another screen too (this hidden login)", await inPage((p) => window.__mt.flamesHere(p), DATA.ABLAZE.prefix));
    await hide(BT, true);
    check(await burns(false), "8g. hidden: the flame goes", await flames());
    await hide(BT, false);
    check(await burns(true), "8g. seen again: the flame is back", await flames());
    info(`8g. how Sequencer keeps it on the token: ${JSON.stringify(await inPage((id) => { const f = window.__ft.hub().tokens.get(id)?.flags?.sequencer?.effects; return Array.isArray(f) ? { pairs: f.length, first: Array.isArray(f[0]) ? ["id", Object.keys(f[0][1] ?? {}).slice(0, 6)] : typeof f[0] } : f ? { type: typeof f, keys: Object.keys(f).length } : null; }, BT))}`);
  });
  await step("8g mine", async () => {
    if (engineUser === "Claude") return info("8g. this login is the engine's window too: its own switch is not tried (open the Gamemaster window for it)");
    const here = () => inPage((p) => window.__mt.flamesHere(p), DATA.ABLAZE.prefix);
    await ev(`game.settings.set("malus-narrator", "effectsMine", false)`, 15000);
    try {
      const gone = await until(async () => !(await here()).includes(FLAME), 10000);
      check(gone, "8g. this login's own switch off: the burning flame leaves its screen", await here());
      info(`8g. the flames on this login's map, switch off: ${JSON.stringify(await inPage((p) => window.__mt.flamesHereAll(p), DATA.ABLAZE.prefix))}; the engine's last sync ${JSON.stringify((await fx("state")).ablaze)}`);
      check((await flames()).filter((n) => n === FLAME).length === 1, "8g. and burns on for the others, once", await flames());
    } finally { await ev(`game.settings.set("malus-narrator", "effectsMine", true)`, 15000); }
    check(await until(async () => (await here()).includes(FLAME), 10000), "8g. its switch on again: the flame is back on its screen", await here());
  });
  await step("8h", async () => {
    await ev(`${SETTING}false)`, 15000);
    try {
      check(await burns(false), "8h. Effects on the map off: the flame goes", await flames());
      const sp = armed.spells.fire ?? armed.spells.petty;
      await expectMagic("8h. a cast with Effects on the map off", await cast({ item: sp.id, roll: 5 }), { skipped: "Effects on the map is off" });
      const said = String(await named({ name: "smoke", at: setup.pc.token }));
      check(/^Refused: effects on the map are switched off/.test(said), "8h. a named effect is refused", said);
    } finally { await ev(`${SETTING}true)`, 15000); }
    check(await burns(true), "8h. on again: the flame is back", await flames());
  });
  if (SHOTS) await step("8i flame", () => drawn("flame", [BT, CT], async () => { await ablaze(false); await burns(false); await ablaze(true); }, [DATA.ABLAZE.file]));
  await step("8g out", async () => {
    check(!(await ablaze(false)), "8g. the Condition is taken off", true);
    check(await burns(false), "8g. the Condition gone: the flame goes", await flames());
  });
}

// ---------- 8m: areas at their true size (#178 Build 3) ----------
// How long this screen shows a piece, from when it is made until Sequencer ends it, ms
const lasts = (o) => inPage(async ({ file, rate, ms, skip }) => {
  const t = window.__ft.hub().tokens.contents[0], got = { made: null, over: null };
  const mine = (e) => e?.data?.name === "malus-test-lasts";
  const a = Hooks.on("createSequencerEffect", (e) => { if (mine(e)) got.made = performance.now(); }), b = Hooks.on("endedSequencerEffect", (e) => { if (mine(e)) got.over = performance.now(); });
  try {
    const e = new Sequence({ moduleName: "malus-narrator" }).effect().file(file).atLocation({ x: t.x, y: t.y }).size(200).name("malus-test-lasts").forUsers([game.user.id]).playbackRate(rate).duration(Math.round(ms * rate) + skip);
    if (skip) e.startTime(skip);
    e.play();
    for (let i = 0; i < 100 && got.over === null; i++) await window.__ft.sleep(100);
  } finally { Hooks.off("createSequencerEffect", a); Hooks.off("endedSequencerEffect", b); }
  return got.over === null ? null : Math.round(got.over - got.made);
}, o, 30000);
// The width and height on the map (px) of each effect made here since watch(), at its largest, for ms
const sizes = (ms) => inPage(async (ms) => {
  const out = {}, end = performance.now() + ms;
  while (performance.now() < end) {
    for (const { e } of window.__fxm.made) {
      if (!e || e.destroyed || !e.parent) continue;
      const b = window.__fxm.rect(e.sprite ?? e), z = canvas.stage.scale.x, k = String(e.data?.file ?? "?");
      if (b && b.w > (out[k]?.[0] ?? 0) * z) out[k] = [Math.round(b.w / z), Math.round(b.h / z)];
    }
    await window.__ft.sleep(80);
  }
  return out;
}, ms, ms + 20000);
async function areas() {
  for (const [what, o] of [["as it is", { rate: 1, ms: 2000, skip: 0 }], ["twice as fast", { rate: 2, ms: 2000, skip: 0 }], ["twice as fast and from 1.5 s into the clip", { rate: 2, ms: 1500, skip: 1500 }]]) {
    const n = await lasts({ file: "jb2a.darkness.black", ...o });
    check(n !== null && Math.abs(n - o.ms) < 450, `8m. a piece played ${what} shows for the ${o.ms} ms it is given: ${n} ms`, "build() in effects.js gives Sequencer ms x rate + skip: if this fails, that line is wrong");
  }
  const spot = await inPage(({ b, c }) => { const h = window.__ft.hub(), g = h.grid.size, m = (id) => { const t = h.tokens.get(id); return { x: t.x + (t.width * g) / 2, y: t.y + (t.height * g) / 2 }; }, B = m(b), C = m(c); return { sceneId: h.id, to: { x: B.x + (C.x >= B.x ? 3 : -3) * g, y: B.y } }; }, { b: BT, c: CT });
  const blow = (o) => ({ sceneId: spot.sceneId, from: BT, targets: [CT], item: "a test", ...o });
  for (const [label, o] of [["Breath (Fire)", { kind: "breath", type: "Fire", to: spot.to, r: 3 }], ["Breath (Corrosion)", { kind: "breath", type: "Corrosion", to: spot.to, r: 3 }], ["Vomit", { kind: "vomit", to: spot.to, r: 2 }],
    ["Ghostly Howl", { kind: "howl", r: 10 }], ["Whirlwind", { kind: "whirlwind" }], ["Corrosive Blood", { kind: "blood", r: 2 }], ["Spread", { kind: "spread" }]]) await step(`8m ${label}`, async () => {
    await watch();
    const look = sizes(3500), p = await fx("blow", blow(o)), got = await look;
    check(!p?.skipped && !p?.error && p?.plan?.length > 0, `8m. ${label}: the engine's window played it`, p?.skipped ?? p?.error ?? p);
    if (!p?.plan?.length) return;
    const files = p.plan.filter((x) => x.file), seen = await reached(files.map((x) => x.file));
    check(files.every((x) => madeHere(seen, x.file)), `8m. ${label}: all of it reached another screen (this hidden login)`, seen);
    for (const x of files.filter((x) => x.px)) {
      const [w, h] = Object.entries(got).find(([f]) => f === x.file || f.startsWith(`${x.file}.`))?.[1] ?? [0, 0];
      const same = files.filter((y) => y.file === x.file).sort((a, b) => b.px[0] - a.px[0])[0];
      check(Math.abs(w - same.px[0]) <= 0.04 * same.px[0] + 4 && Math.abs(h - same.px[1]) <= 0.04 * same.px[1] + 4, `8m. ${label}: ${x.file.split(".").slice(1, 4).join(".")} is ${same.px.join(" by ")} px on the map, as planned`, [w, h]);
    }
  });
  await hide(BT, true);
  const none = await fx("blow", blow({ kind: "howl", r: 10 }));
  await hide(BT, false);
  check(/nothing to show/.test(none?.skipped ?? ""), `8m. a hidden creature's Howl shows nothing`, none);
}

// ---------- 8i: what the hidden login's map shows ----------
const DRAWN = 300;   // CSS pixels, as test-effects.mjs: a circle, a mark or a flame fills thousands; a stray few are noise
async function drawn(label, ids, fire, files) {
  const page = (await findGamePage()).page;
  try { await cdp(page, "Page.bringToFront"); } catch (e) { info(`8i. ${label}: could not bring the hidden login to the front (${e.message})`); }
  await inPage(installMeasure);
  await inPage(async (ids) => {   // the hidden login looks at the two, close up
    const ts = ids.map((id) => window.__ft.hub().tokens.get(id)).filter(Boolean);
    const x = ts.reduce((s, t) => s + t.x + (t.width * canvas.grid.size) / 2, 0) / ts.length, y = ts.reduce((s, t) => s + t.y + (t.height * canvas.grid.size) / 2, 0) / ts.length;
    await canvas.animatePan({ x, y, scale: 1.5, duration: 0 });
    return true;
  }, ids);
  await inPage(screenFor, { on: true, css: SHOT_CSS, list: SHOT_CSS_LIST });
  await watch();
  let counted = null, r;
  try {
    const count = inPage((o) => window.__fxm.sample(o), { ms: 3000, every: 110, deep: true, ids, wait: 20000 }, 60000);
    r = await fire();
    const last = Math.max(0, ...(r?.facts ? E.planMagic(r.facts) : []).map((x) => Number(x.delay) || 0));   // when a look's last piece starts
    await sleep(Math.max(900, last + 500));
    try {
      const shot = await cdp(page, "Page.captureScreenshot", { format: "png" });
      const file = path.join(os.tmpdir(), `malus-magic-${label}.png`);
      fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
      info(`8i. ${label}: a screenshot for a person: ${file}`);
    } catch (e) { info(`8i. ${label}: no screenshot (${e.message})`); }
    counted = await count.catch((e) => ({ error: e.message }));
  } finally { await inPage(screenFor, { on: false }).catch(() => {}); }
  const eng = await fx("state").catch(() => null);
  info(`8i. ${label}: made on this screen at (ms after the first): ${(counted?.made ?? []).map((x) => `${x.file.split(".").slice(-3).join(".")} ${x.at}`).join(", ") || "none"}; this page ${counted?.visibility ?? "?"}; the engine's window ${JSON.stringify(eng?.page ?? null)}`);
  for (const file of files) {
    const f = (counted?.files ?? []).filter((x) => x.file === file || x.file.startsWith(`${file}.`)).sort((a, b) => b.best - a.best)[0];
    const n = f?.best ?? 0;
    const why = !f ? (counted?.error ?? "Sequencer made no such effect on this screen") : f.tokensOff >= DRAWN ? `${f.tokensOff} px with the tokens hidden: the tokens are drawn over it` : f.visionOff >= DRAWN ? `${f.visionOff} px with the vision mask off: the vision mask hides it` : `nothing either way (${JSON.stringify(f.media ?? null)})`;
    check(n >= DRAWN, `8i. ${label}: ${file} is drawn on the map: ${n} px`, n >= DRAWN ? undefined : why);
    if (f && n >= DRAWN) info(`8i. ${label}: ${f.file} ${n} px at its best (${f.at} ms, in ${JSON.stringify(f.box)}), ${f.tokensOff} px with the tokens hidden`);
  }
  return r;
}
async function pictures() {
  const sp = armed.spells.fire;
  if (sp) await step("8i circle", () => drawn("fire-circle", [BT, CT], () => cast({ item: sp.id, roll: 5 }), [DATA.LORES.fire.circle]));
  // Hysh and Ulgu are the pack's blue and dark purple circles with the colour taken out: the screenshots say whether
  // they read white and grey (the PC step looks at them and says so in its report)
  for (const lore of ["light", "shadow"]) {
    const ls = armed.spells[lore];
    if (ls) await step(`8i ${lore}`, () => drawn(`${lore}-circle`, [BT, CT], () => cast({ item: ls.id, roll: 5 }), [DATA.LORES[lore].circle]));
  }
  await step("8i named", () => drawn("named-smoke", [BT, CT], () => named({ name: "smoke", at: setup.pc.token }), [DATA.NAMED.smoke.file]));
}

// ---------- 8j: a flame left behind, and the engine's window reloaded ----------
async function leftBehind() {
  const orphan = E.flameName(CT);   // the copy is not Ablaze
  check(await ablaze(true) && (await burns(true)), "8j. the Bandit is Ablaze again, with its flame", await flames());
  const made = await inPage(async ({ file, name, id }) => {
    await new Sequence({ moduleName: "malus-narrator" }).effect().file(file).attachTo(canvas.tokens.get(id)).persist().name(name).play();
    await window.__ft.sleep(1500);
    return true;
  }, { file: DATA.ABLAZE.file, name: orphan, id: CT });
  check(made && (await until(async () => (await flames()).includes(orphan), 6000)), "8j. a flame on a token that is not Ablaze (as a crash leaves one) is on the map", await flames());
  if (!RELOAD) {
    const ch = await fx("ablaze");
    check((ch?.end ?? []).includes(orphan) && !(await flames()).includes(orphan), "8j. the load's clean-up ends it (--no-reload)", ch);
    return;
  }
  info(`8j. reloading the engine's window (${engineUser})`);
  let back;
  if (engineUser === "Claude") { back = (await reloadClaude()) ? 0 : 1; if (!back) { await inPage(install); await inPage(installMagic); } }
  else {
    const { main } = await import(pathToFileURL(path.join(HERE, "..", "reload-gm", "reload-lib.mjs")).href);
    back = await main(["--why", "the effects test checks that no flame is left burning after a reload"]);
  }
  if (back !== 0) return fail("8j. the engine's window came back after its reload", back);
  const gone = await until(async () => { try { return !(await flames()).includes(orphan); } catch { return false; } }, 45000);   // the window is the table 25 to 30 s after its page begins (#135)
  check(gone, "8j. after the reload no flame is left on a token that is not Ablaze", await flames().catch((e) => e.message));
  await sleep(4000);   // the load's syncs, and Sequencer putting its kept effects back
  check((await flames()).filter((n) => n === FLAME).length === 1, "8j. the burning Bandit has one flame after the reload, not two", await flames());
  const mapHere = await inPage((p) => window.__mt.flamesHere(p), DATA.ABLAZE.prefix);
  check(!mapHere.includes(orphan) && mapHere.filter((n) => n === FLAME).length === 1, "8j. and on this hidden login's map: no flame left behind, the Bandit's once", mapHere);
}

let consoleWatch = null;
try {
  await fx("reset");
  await inPage(installMeasure);
  consoleWatch = watchConsole((await findGamePage()).page);
  for (const [name, part] of Object.entries(PARTS)) if (only ? only.includes(name) : name !== "pictures" || SHOTS) await part();
} catch (e) { fail("the magic test ran to its end", e?.message ?? String(e)); }
finally {
  await ev(`${SETTING}true)`, 15000).catch(() => info("WARNING: set Effects on the map back on by hand (Malus Narrator settings)"));
  await ev(`game.settings.set("malus-narrator", "effectsMine", true)`, 15000).catch(() => {});
  await hide(BT, false).catch(() => {});
  await hide(CT, false).catch(() => {});
  await ablaze(false).catch(() => {});
  // the copy's flame from 8j, if the reload did not take it (the sandbox reset leaves the copy's token)
  await inPage(async (name) => { try { await Sequencer.EffectManager.endEffects({ name, sceneId: window.__ft.hub().id }); } catch {} return true; }, E.flameName(CT)).catch(() => {});
}
if (consoleWatch) {
  const seen = consoleWatch.stop();
  const ours = seen.filter((e) => OURS.test(e));
  check(!ours.length, "8k. no console error or warning from the effects on another screen (the hidden login) through the test", [...new Set(ours)].slice(0, 10));
  const rest = [...new Set(seen.filter((e) => !OURS.test(e) && !e.startsWith("warning: ")))];
  if (rest.length) info(`other console errors on the hidden login during the test (not the effects'): ${rest.slice(0, 8).join(" | ")}`);
}
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
