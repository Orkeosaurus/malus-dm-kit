// Issue #49 (thread "Fix the Blood Rot roll error", 2026-11-27): a disease whose incubation is "Instant" takes hold at
// once instead of failing the system's incubation roll (malus-narrator/disease-start.js).
//
// Run from the clone's top folder with no player in the game, after the sync, the deploy check and
//   node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale
// then:
//   node dm-kit/build-test/disease-start/test-disease-start.mjs
// It reloads the hidden Claude login's page first, so that page runs the files on disk, and works there.
//
// What it changes, all in the sandbox and put back: the sandbox copy of the PC played from the GM window (or the
// first copy) gets the real Up in Arms "Internal Bleeding" Critical Wound by the fight engine's putCrit (as in the
// #32 PC step that found the bug), then Pneumonia, Scurvy, Sea Sickness and Minor Infection straight from their packs;
// at the end "Sandbox setup" reset makes the copy match its real sheet again. The duration rolls and one note are
// whispered to the GMs in the chat log. It backs the world up first (tools/world-cli/pc.mjs backupWorld).
// Prints PASS / FAIL / INFO lines; exit 0 when nothing failed, else 1.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok, what, got) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `: ${JSON.stringify(got)}`}`); if (!ok) fails++; };
const info = (what, x) => console.log(`INFO ${what}${x === undefined ? "" : `: ${typeof x === "string" ? x : JSON.stringify(x)}`}`);

let { page, why } = await findGamePage();
if (!page) { console.log(`FAIL ${why}`); process.exit(1); }
const ev = (code, ms = 60000) => evaluate(page, code, ms);

async function reloadClaude() {
  let was = null;
  try { was = await ev("performance.timeOrigin", 5000); } catch { /* the page goes away */ }
  try { await ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const until = Date.now() + 90000;
  while (Date.now() < until) {
    await sleep(1500);
    const f = await findGamePage();
    if (!f.page) continue;
    page = f.page;
    try {
      const r = await ev("(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, ds: !!globalThis.MalusDiseaseStart }))()", 5000);
      if (r && r.origin !== was && r.ready && r.ds) { await sleep(3000); return true; }
    } catch { /* still loading */ }
  }
  return false;
}

const players = await ev("game.users.filter((u) => u.active && !u.isGM).map((u) => u.name)", 5000);
if (players?.length) { console.log(`FAIL a player is logged in (${players.join(", ")}): run it again once they leave`); process.exit(1); }
try {   // the world backup World CLI's runs take (a live copy), before anything changes
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. world backed up before the test changes anything", bk);
  if (bk?.path) info("backup", `${bk.path} (${bk.files} files)`);
} catch (e) { console.log(`FAIL 0. world backup: ${e.message}`); process.exit(1); }
check(await reloadClaude(), "0. the hidden Claude login's page reloaded and is back in the world");

const r = await ev(`(async () => {
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  const out = {};
  const DS = globalThis.MalusDiseaseStart;
  out.build = DS?.BUILD ?? null;
  out.wrapped = !!DS?.wrapped?.();
  out.system = game.system?.version ?? null;
  const ERR = game.i18n.localize("CHAT.DiseaseRollError");
  const t0 = Date.now();
  const since = () => game.messages.filter((m) => (m.timestamp ?? 0) >= t0);
  const errors = () => since().filter((m) => String(m.content ?? "").includes(ERR)).map((m) => m.speaker?.alias ?? "?");
  const sys = (i) => i ? { incubation: i.system?.incubation?.value ?? null, duration: i.system?.duration?.value ?? null,
    active: i.system?.duration?.active ?? null, symptomsOn: i.effects.filter((e) => e.getFlag("wfrp4e", "symptom")).length,
    onActor: i.parent?.effects ? [...(i.parent.allApplicableEffects?.() ?? [])].filter((e) => e.parent?.id === i.id).length : null } : null;
  const copies = game.actors.filter((x) => x.getFlag("world", "tutorialCopy"));
  const P = await import("/modules/malus-narrator/party.js");
  const gm = P.gmPC();
  const copy = copies.find((c) => gm && c.getFlag("world", "tutorialOf") === gm.id) ?? copies[0];
  if (!copy) return { ...out, error: "no sandbox copy" };
  const real = game.actors.get(copy.getFlag("world", "tutorialOf"));
  out.copy = copy.name;
  out.diseasesBefore = copy.items.filter((i) => i.type === "disease").map((i) => i.name);
  // every disease in the world that is stuck: not active, its incubation a word (made before this fix)
  out.stuckInWorld = game.actors.contents.flatMap((a) => a.items.filter((i) => i.type === "disease" && !i.system?.duration?.active && DS?.isInstant?.(i.system?.incubation?.value)).map((i) => a.name + ": " + i.name));
  const find = async (type, re, prefer) => {
    const packs = game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e/.test(p.collection))
      .sort((a, b) => (b.collection.includes(prefer) ? 1 : 0) - (a.collection.includes(prefer) ? 1 : 0));
    for (const pack of packs) {
      const idx = await pack.getIndex({ fields: ["type"] });
      const e = idx.find((x) => x.type === type && re.test(x.name));
      if (e) { const d = (await pack.getDocument(e._id)).toObject(); delete d._id; return { pack: pack.collection, data: d }; }
    }
    return null;
  };
  const closeWindows = async () => {
    for (const app of foundry.applications?.instances?.values?.() ?? []) if (app?.actor?.id === copy.id && typeof app.close === "function") { try { await app.close(); } catch {} }
  };
  const waitFor = async (name, ok, ms = 10000) => {
    let it = null;
    for (const until = Date.now() + ms; Date.now() < until; ) {
      it = copy.items.find((i) => i.type === "disease" && i.name === name);
      if (it && ok(it)) break;
      await sleep(250);
    }
    await sleep(500);   // the roll's chat message follows its update
    return copy.items.find((i) => i.type === "disease" && i.name === name) ?? null;
  };
  const rolled = (name) => since().filter((m) => m.speaker?.alias === name + " duration" && m.rolls?.length).map((m) => ({ total: m.rolls[0].total, whisper: m.whisper?.length ?? 0, blind: !!m.blind }));

  // 1. the #49 report: the real Internal Bleeding Critical Wound, put on by the fight engine
  const crit = await find("critical", /^internal bleeding/i, "up-in-arms");
  if (!crit) out.crit = { error: "no Internal Bleeding critical in the packs" };
  else {
    const F = await import("/modules/malus-narrator/fight.js");
    const put = await F.putCrit(copy, crit.data, { wait: 8000, take: 2000 });
    const rot = await waitFor("Blood Rot", (i) => i.system?.duration?.active);
    await closeWindows();
    out.crit = { pack: crit.pack, put, rot: sys(rot), rolled: rolled("Blood Rot"), errors: errors() };
  }
  // 2. the other three Instant diseases, and one with dice incubation, straight from their packs
  out.more = {};
  for (const [name, re, prefer] of [["Pneumonia", /^pneumonia/i, "eis"], ["Scurvy", /^scurvy/i, "soc"], ["Sea Sickness", /^sea sickness/i, "soc"], ["Minor Infection", /^minor infection/i, "core"]]) {
    const d = await find("disease", re, prefer);
    if (!d) { out.more[name] = { error: "not in the packs" }; continue; }
    const e0 = errors().length;
    await copy.createEmbeddedDocuments("Item", [d.data]);
    const it = await waitFor(d.data.name, (i) => name === "Minor Infection" ? /^\\d+$/.test(String(i.system?.incubation?.value)) : i.system?.duration?.active);
    out.more[name] = { pack: d.pack, made: d.data.name, before: { incubation: d.data.system?.incubation?.value, duration: d.data.system?.duration?.value },
      now: sys(it), rolled: rolled(d.data.name), errors: errors().length - e0,
      note: since().filter((m) => m.speaker?.alias === d.data.name && /takes hold at once/.test(String(m.content ?? ""))).map((m) => ({ whisper: m.whisper?.length ?? 0, content: String(m.content).slice(0, 160) })) };
  }
  await closeWindows();
  out.allErrors = errors();
  // 3. put the copy back
  const restore = String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset", only: real?.name ?? copy.name }, action: "reset", only: real?.name ?? copy.name }));
  out.restore = restore;
  out.diseasesAfter = game.actors.get(copy.id)?.items.filter((i) => i.type === "disease").map((i) => i.name) ?? null;
  out.realDiseases = real ? real.items.filter((i) => i.type === "disease").map((i) => i.name) : null;
  return out;
})()`, 180000);

info("system version", r?.system);
check(r?.build === "instant diseases take hold at once (#49)", "1. disease-start.js on disk is this build, loaded in the hidden login", r?.build);
check(r?.wrapped === true, "1. the system's disease start is wrapped in the hidden login", r?.wrapped);
if (r?.error) { check(false, "a sandbox copy to test on", r.error); process.exit(1); }
info(`on ${r.copy}; diseases on it before`, r.diseasesBefore);
info("diseases stuck at an Instant incubation anywhere in the world before the test (start on their next counter click)", r.stuckInWorld);

const c = r.crit ?? {};
if (c.error) check(false, "2. the Internal Bleeding Critical Wound", c.error);
else {
  info(`2. Internal Bleeding from ${c.pack}`, c.put);
  check(c.put?.landed === true, "2. the Critical Wound landed on the copy", c.put);
  check(!!c.rot, "2. it gave Blood Rot", c.rot);
  check(c.rot?.active === true, "2. Blood Rot is active at once (Instant incubation, Core p. 186)", c.rot);
  const d = Number(c.rot?.duration);
  check(Number.isInteger(d) && d >= 1 && d <= 10, "2. its duration was rolled, 1d10 days", c.rot);
  check(c.rolled?.length === 1 && c.rolled[0].total === d && c.rolled[0].whisper > 0, "2. one duration roll, whispered to the GMs, matching the counter", c.rolled);
  check(c.errors?.length === 0, "2. no \"Error ocurred when rolling for disease\" message (the #49 report)", c.errors);
  info("2. Blood Rot's symptom effects (on the item, applying to the actor)", { onItem: c.rot?.symptomsOn, applying: c.rot?.onActor });
}
for (const name of ["Pneumonia", "Scurvy"]) {
  const m = r.more?.[name] ?? {};
  if (m.error) { check(false, `3. ${name}`, m.error); continue; }
  info(`3. ${m.made} from ${m.pack}`, m.before);
  check(m.now?.active === true && /^\d+$/.test(String(m.now?.duration)), `3. ${name} is active at once with a rolled duration`, m.now);
  check(m.rolled?.length === 1 && m.errors === 0, `3. ${name}: one duration roll to the GMs, no error message`, { rolled: m.rolled, errors: m.errors });
}
{
  const m = r.more?.["Sea Sickness"] ?? {};
  if (m.error) check(false, "3. Sea Sickness", m.error);
  else {
    info(`3. ${m.made} from ${m.pack}`, m.before);
    check(m.now?.active === true && String(m.now?.duration ?? "") === String(m.before?.duration ?? ""), "3. Sea Sickness is active at once, its duration left as the item has it", m.now);
    check(m.rolled?.length === 0 && m.errors === 0, "3. Sea Sickness: nothing rolled, no error message", { rolled: m.rolled, errors: m.errors });
    check(m.note?.length === 1 && m.note[0].whisper > 0, "3. Sea Sickness: one note whispered to the GMs", m.note);
  }
}
{
  const m = r.more?.["Minor Infection"] ?? {};
  if (m.error) check(false, "4. Minor Infection", m.error);
  else check(m.now?.active === false && /^\d+$/.test(String(m.now?.incubation)) && m.errors === 0, "4. Minor Infection (dice incubation) is still the system's: incubation rolled, not active yet", m.now);
}
check((r.allErrors ?? []).length === 0, "5. no disease roll error in the chat for the whole test", r.allErrors);
check(/matches the real sheet again/.test(r.restore ?? ""), "6. the copy is restored to its real sheet after", r.restore);
check(Array.isArray(r.diseasesAfter) && JSON.stringify(r.diseasesAfter) === JSON.stringify(r.realDiseases ?? []), "6. the copy carries only its real PC's diseases again", { after: r.diseasesAfter, real: r.realDiseases });

console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
