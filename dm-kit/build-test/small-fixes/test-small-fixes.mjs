// The four small roadmap fixes (thread "Finish the four small roadmap fixes", 2026-11-27): one PC step for all of them.
//   #53 a PC's Critical Wound test names who rolls it      (malus-narrator/fight.js)
//   #37 sandbox copies follow their real PC's owners       (malus-narrator/copy-owners.js)
//       the hub inn keeps its daylight                     (carried by the "Fix Lambert going blind again" thread's
//                                                          daylit() in scene-maker.js, a88e69e: every map but an
//                                                          underground one, darkness max 0.9; checked here again)
//       a hireling's template trappings: a probe only      (dm-helper.js hire; the fix waits for what it shows)
//   #38 music that fits Build 2: untagged, tag, wrong, kept, the Check Malus line (score.js, soundscape.js, health.js)
//   #76 closed accounts listable for good, finished clocks out of the after-session list (dm-helper.js)
//
// Run from the clone's top folder with no player in the game, after the sync, the deploy check and
//   node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale
// then:
//   node dm-kit/build-test/small-fixes/test-small-fixes.mjs            every part
//   node dm-kit/build-test/small-fixes/test-small-fixes.mjs crit owners daylight trappings music records   (any of them)
// The music part's "wrong" check needs sound unlocked in the Gamemaster window (one click there); without it that
// check is reported as SKIP. It reloads the hidden Claude login's page first, so that page runs the files on disk.
//
// What it changes, all in the sandbox or put back: the sandbox copy of the PC played from the GM window (a Critical
// Wound put on it, then "Restore <PC>" makes it match its real sheet again); one copy's ownership (put back by the
// code under test); the real PC's default ownership for a few seconds (put back); the hub's daylight switched off and
// back on by the Scene Maker; one probe actor "zz Trappings probe" (flag world.sandbox, deleted after); one fake tag
// line "zzMalusTst1" and the wrong mark on one track in the DM Helper config (both taken out after); one account and
// two offstage clocks in the sandbox's DM Helper, named "zz small fixes" (removed after). Back up the world first.
// Prints PASS / FAIL / INFO / SKIP lines; exit 0 when nothing failed, else 1.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok, what, got) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `: ${JSON.stringify(got)}`}`); if (!ok) fails++; };
const info = (what, x) => console.log(`INFO ${what}${x === undefined ? "" : `: ${typeof x === "string" ? x : JSON.stringify(x, null, 1)}`}`);
const ALL = ["crit", "owners", "daylight", "trappings", "music", "records"];
const want = process.argv.slice(2).filter((x) => ALL.includes(x));
const PARTS = want.length ? want : ALL;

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
      const r = await ev("(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, ss: !!globalThis.MalusSoundscape }))()", 5000);
      if (r && r.origin !== was && r.ready && r.ss) { await sleep(3000); return true; }
    } catch { /* still loading */ }
  }
  return false;
}

const players = await ev("game.users.filter((u) => u.active && !u.isGM).map((u) => u.name)", 5000);
if (players?.length) { console.log(`FAIL a player is logged in (${players.join(", ")}): run it again once they leave`); process.exit(1); }
check(await reloadClaude(), "0. the hidden Claude login's page reloaded and is back in the world");
const RUN = `const run = (name, args) => game.macros.getName(name).execute({ args, ...args });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const copies = () => game.actors.filter((x) => x.getFlag("world", "tutorialCopy"));
  const realOf = (c) => game.actors.get(c.getFlag("world", "tutorialOf"));`;

// ---------- #53: the Critical Wound line names who rolls it ----------
if (PARTS.includes("crit")) {
  const r = await ev(`(async () => {
    ${RUN}
    const F = await import("/modules/malus-narrator/fight.js");
    const P = await import("/modules/malus-narrator/party.js");
    const hit = { attacker: "Bandit", defender: "X", weapon: "Sword", atk: { roll: 30, target: 45, sl: 1 }, winner: "attacker",
      hit: { loc: "right arm", damage: 9, wounds: 4, before: 12, after: 8 }, advantage: {}, round: 1 };
    const line = F.resultLine({ ...hit, crits: [{ on: "X", loc: "right arm", roll: 70, name: "Dislocated Shoulder", wounds: "2", text: "", waits: "the Gamemaster window", rolls: "Someone" }] });
    // a real one: the copy of the PC played from the GM window (or the first copy), a Critical Wound with its own test
    const gm = P.gmPC();
    const copy = copies().find((c) => gm && c.getFlag("world", "tutorialOf") === gm.id) ?? copies()[0];
    if (!copy) return { build: F.BUILD, line, error: "no sandbox copy" };
    let item = null;
    for (const pack of game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e/.test(p.collection))) {
      const idx = await pack.getIndex({ fields: ["type"] });
      const e = idx.find((x) => x.type === "critical" && /dislocated shoulder/i.test(x.name)) ?? null;
      if (e) { item = await pack.getDocument(e._id); break; }
    }
    if (!item) return { build: F.BUILD, line, error: "no Dislocated Shoulder critical in the packs" };
    const data = item.toObject(); delete data._id;
    const put = await F.putCrit(copy, data, { wait: 5000, take: 2000 });
    // close the test window it opened here, unrolled
    for (const app of foundry.applications?.instances?.values?.() ?? []) if (app?.actor?.id === copy.id && typeof app.close === "function") { try { await app.close(); } catch {} }
    await sleep(1000);
    const restore = String(await run("Sandbox setup", { action: "reset", only: realOf(copy)?.name ?? copy.name }));
    return { build: F.BUILD, line, copy: copy.name, players: P.playersOf(copy).map((u) => u.name), put, restore };
  })()`, 120000);
  check(/crit test names its roller/.test(r?.build ?? ""), "#53 the fight engine on disk is this build", r?.build);
  check(/Its own test waits for Someone in the Gamemaster window: theirs to roll, never yours\./.test(r?.line ?? "") && !/not yours to roll/.test(r?.line ?? ""), "#53 the line names who rolls it and never says 'not yours to roll'", r?.line);
  if (r?.error) check(false, "#53 a real Critical Wound on a sandbox copy", r.error);
  else {
    info(`#53 a real Dislocated Shoulder on ${r.copy} (players: ${r.players.join(", ") || "none"})`, r.put);
    check(r.put?.landed === true || (r.put?.waits && r.put?.rolls && r.players.includes(r.put.rolls)), "#53 a test held in the Gamemaster window names the copy's player", r.put);
    check(/matches the real sheet again/.test(r.restore), "#53 the copy is restored to its real sheet after", r.restore);
  }
}

// ---------- #37 gap 1: a copy follows its real PC's owners ----------
if (PARTS.includes("owners")) {
  const r = await ev(`(async () => {
    ${RUN}
    const sweep = globalThis.MalusCopyOwners?.sweepOwners;
    if (!sweep) return { error: "copy-owners.js is not loaded in this page" };
    const copy = copies().find((c) => { const real = realOf(c); return real && game.users.some((u) => !u.isGM && real.ownership?.[u.id] === 3); });
    if (!copy) return { error: "no copy whose real PC has a player owner" };
    const real = realOf(copy), uid = game.users.find((u) => !u.isGM && real.ownership?.[u.id] === 3).id, uname = game.users.get(uid).name;
    // 1. the sweep at load: take the owner off the copy, sweep, it is back
    await copy.update({ ["ownership." + uid]: 0 });
    const off = copy.ownership[uid];
    const n = await sweep();
    const swept = copy.ownership[uid];
    // 2. the hook: off again, then the real PC's ownership changes (its default, for a few seconds): the table GM window follows
    await copy.update({ ["ownership." + uid]: 0 });
    const d0 = real.ownership.default ?? 0, d1 = d0 === 0 ? 1 : 0;
    await real.update({ "ownership.default": d1 });
    let followed = false;
    for (let i = 0; i < 20 && !followed; i++) { await sleep(500); followed = copy.ownership[uid] === 3 && copy.ownership.default === d1; }
    await real.update({ "ownership.default": d0 });
    let back = false;
    for (let i = 0; i < 20 && !back; i++) { await sleep(500); back = (copy.ownership.default ?? 0) === d0; }
    if (!back) await copy.update({ "ownership.default": d0 });
    const tableGM = game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? "the Claude login";
    return { copy: copy.name, real: real.name, user: uname, off, n, swept, followed, back, tableGM, now: copy.ownership[uid] };
  })()`, 60000);
  if (r?.error) check(false, "#37 owners", r.error);
  else {
    check(r.off === 0 && r.n >= 1 && r.swept === 3, `#37 the load sweep gives ${r.copy} its real PC's owner ${r.user} back`, r);
    check(r.followed, `#37 a change to ${r.real}'s ownership reaches its copy by itself (in ${r.tableGM}'s window)`, r);
    check(r.back && r.now === 3, "#37 the real PC's default ownership is put back, and the copy with it", r);
  }
}

// ---------- #37 gap 2: the hub inn's daylight ----------
if (PARTS.includes("daylight")) {
  const r = await ev(`(async () => {
    ${RUN}
    const cat = await (await fetch("worlds/" + game.world.id + "/dm-helper/map-catalogue.json?t=" + Date.now(), { cache: "no-store" })).json();
    const entry = (cat.maps ?? cat.entries ?? (Array.isArray(cat) ? cat : Object.values(cat).find(Array.isArray)) ?? []).find((m) => m.id === "seven-rays-inn");
    // The sandbox's own hub, never a binned copy of a test scene that came from the same map.
    const live = game.scenes.filter((s) => !s.getFlag("world", "buildBin"));
    const hub = live.find((s) => s.getFlag("world", "sandboxFixed") === "hub")
      ?? live.find((s) => s.getFlag("world", "tutorial") && s.getFlag("world", "sceneMaker")?.map === "seven-rays-inn");
    if (!hub) return { entry, error: "no sandbox scene from seven-rays-inn" };
    const was = { enabled: hub.environment.globalLight.enabled, max: hub.environment.globalLight.darkness.max, dark: hub.environment.darknessLevel };
    await hub.update({ "environment.globalLight.enabled": false });
    const off = hub.environment.globalLight.enabled;
    const place = hub.getFlag("world", "sceneMaker")?.place ?? hub.name;
    const said = String(await run("Scene Maker", { action: "open", place, go: false, space: "sandbox", time: "day" }));
    const now = { enabled: hub.environment.globalLight.enabled, max: hub.environment.globalLight.darkness.max };
    await hub.update({ "environment.darknessLevel": was.dark });
    return { underground: !!entry?.underground, hub: hub.name, was, off, said: said.split("\\n")[0], now };
  })()`, 60000);
  if (r?.error) check(false, "#37 daylight", r);
  else {
    check(r.underground === false, "#37 the deployed catalogue does not mark seven-rays-inn underground (so it gets daylight)", r);
    info(`#37 ${r.hub} before the check`, r.was);
    info("#37 what the Scene Maker said", r.said);
    check(r.off === false && r.now.enabled === true && r.now.max === 0.9, "#37 reopening the hub gives it daylight again (darkness max 0.9, Dustin's night sight ruling)", r);
  }
}

// ---------- #37 gap 3: a hireling's template trappings (a probe: what hire gives) ----------
if (PARTS.includes("trappings")) {
  const r = await ev(`(async () => {
    ${RUN}
    const PROFILE_PACK = "wfrp4e-up-in-arms.actors";
    const TPL = ["4s01nHFKVKTEZd3B", "h3yuJDWnixliXeBG", "7QrsbofccMOE1YsF", "scVTPVyDDbli4WZL", "4Cd7Dknee2WjReOo", "2hJ2a5YjbwZWWYrd"];
    const pack = game.packs.get(PROFILE_PACK);
    if (!pack) return { error: "no Up in Arms actors pack" };
    const idx = await pack.getIndex();
    const prof = idx.find((e) => /porter/i.test(e.name)) ?? idx.contents?.[0] ?? [...idx][0];
    const tpls = [];
    for (const id of TPL) { const it = await warhammer.utility.findItemId(id); if (it) tpls.push(it); }
    const describe = (it) => {
      const sys = it.toObject().system ?? {};
      const lists = Object.fromEntries(Object.entries(sys).filter(([, v]) => v && typeof v === "object").map(([k, v]) => [k, JSON.stringify(v).slice(0, 400)]));
      const scripts = Array.from(it.effects ?? []).flatMap((e) => Array.from(e.system?.scriptData ?? []).map((s) => ({ effect: e.name, trigger: s.trigger, label: s.label })));
      return { name: it.name, type: it.type, keys: Object.keys(sys), lists, scripts };
    };
    const obj = (await pack.getDocument(prof._id)).toObject();
    delete obj._id;
    obj.name = "zz Trappings probe";
    obj.folder = (game.folders.find((f) => f.type === "Actor" && f.name === "Sandbox") ?? null)?.id ?? null;
    foundry.utils.setProperty(obj, "flags.world.sandbox", true);
    const dialogs = [];
    const seen = (app) => { const t = String(app?.title ?? app?.options?.window?.title ?? app?.constructor?.name ?? ""); dialogs.push(t); };
    Hooks.on("renderApplicationV2", seen); Hooks.on("renderDialog", seen);
    const actor = await Actor.create(obj);
    const before = actor.items.map((i) => i.name);
    const tpl = tpls[0];
    const MT = globalThis.MalusTemplates;
    if (!MT?.applyTemplate) { await actor.delete(); return { error: "no MalusTemplates on this login (the narrator module on disk is older?)" }; }
    const IDlg = warhammer?.apps?.ItemDialog, CDec = warhammer?.apps?.ChoiceDecision;
    const originals = [IDlg?.create, CDec?.awaitSubmit];
    let res = null;
    if (tpl) res = await MT.applyTemplate(actor, tpl.toObject());
    await sleep(1500);
    Hooks.off("renderApplicationV2", seen); Hooks.off("renderDialog", seen);
    const after = actor.items.map((i) => ({ name: i.name, type: i.type, fromTemplate: i.getFlag("wfrp4e", "fromTemplate") ?? null }));
    const restored = !!IDlg && !!CDec && IDlg.create === originals[0] && CDec.awaitSubmit === originals[1];
    // a choice the code does not answer: what the system's trappings decision calls, for the cloud thread
    let decision = null;
    if (res?.waiting) { const t = actor.items.find((i) => i.type === "template"); decision = String(t?.system?.trappings?.promptDecision ?? "").slice(0, 1500); }
    const openDialogs = [...(foundry.applications?.instances?.values?.() ?? [])].filter((a) => /dialog|choice/i.test(a?.constructor?.name ?? "") && !/Foundry MCP/i.test(String(a?.title ?? ""))).map((a) => a.constructor.name + ": " + (a.title ?? ""));
    for (const app of foundry.applications?.instances?.values?.() ?? []) if (app?.actor?.id === actor.id || /choice|item ?dialog/i.test(String(app?.title ?? app?.constructor?.name ?? ""))) { try { await app.close(); } catch {} }
    const gone = actor.getFlag("world", "sandbox") && actor.name === "zz Trappings probe" ? (await actor.delete(), true) : false;
    return { profile: prof.name, template: tpl ? describe(tpl) : null, templates: tpls.map((t) => t.name), res, note: MT.templateNote(res), dialogs, before, after,
      newItems: after.filter((i) => !before.includes(i.name)), restored, decision, openDialogs, gone };
  })()`, 120000);
  if (r?.error) check(false, "#37 trappings", r.error);
  else {
    info("#37 trappings: the six template items", r.templates);
    info(`#37 trappings: ${r.profile} + "${r.template?.name}"; the hire line would say`, r.note);
    info("#37 trappings: dialogs that rendered (the code answers ItemDialog before it shows; any here is one it did not)", r.dialogs);
    info("#37 trappings: items that came", r.newItems);
    const made = (r.newItems ?? []).filter((i) => i.fromTemplate);
    const gear = made.filter((i) => !["skill", "talent", "trait", "template"].includes(i.type));
    check(r.res && !r.res.waiting && made.length > 0, "#37 the template applies in full by code: its skills and talents come", r.res);
    check(gear.length > 0, "#37 the template's trappings come with it", { gear, picks: r.res?.picks });
    check(r.restored, "#37 ItemDialog and ChoiceDecision are given back after the apply", r.restored);
    check(!r.openDialogs.length, "#37 no dialog is left open on the login", r.openDialogs);
    if (r.decision) info("#37 trappings: the system's promptDecision, for the cloud thread", r.decision);
    check(r.gone, "#37 the probe actor is deleted after", r.gone);
  }
}

// ---------- #38: music that fits Build 2 ----------
if (PARTS.includes("music")) {
  const yt = (args) => ev(`(async () => { ${RUN} return String(await run("YouTube Music", ${JSON.stringify({ action: "score", ...args })})); })()`, 90000);
  const cfg = (code) => ev(`(async () => { const j = game.journal.getName("DM Helper"); const c = foundry.utils.deepClone(j.getFlag("world", "dmHelperConfig") ?? {}); ${code} })()`, 20000);
  const keptBefore = await cfg("return Object.keys(c.score?.tags ?? {});");
  info("#38 tag lines kept in play before the test", keptBefore);
  const un = await yt({ untagged: true });
  info("#38 untagged and unconfirmed tracks (for Dustin)", un);
  check(/with no tags|has tags/.test(un), "#38 untagged lists the live playlist's tracks with no tags", un.split("\n")[0]);
  const st = await ev(`(async () => String(await game.macros.getName("DM Helper").execute({ args: { action: "status" }, action: "status" })))()`, 60000);
  const n = Number(un.match(/^(\d+) tracks? in/)?.[1] ?? 0);
  check(n === 0 ? !/have no tags|has no tags/.test(st) : new RegExp(`${n} tracks? in ".+" ha(s|ve) no tags`).test(st), "#38 the status line names the untagged tracks", st.split("\n").find((l) => /Soundscape/.test(l)));
  const t = await yt({ tag: "zzMalusTst1", cues: ["peace"], voice: "none", weight: "soft" });
  check(/^tagged "zzMalusTst1" \(none, soft\): it plays by itself for peace/.test(t), "#38 tag makes a line", t);
  const k = await yt({ kept: true });
  check(/zzMalusTst1/.test(k) && /"peace"/.test(k), "#38 kept prints what play has tagged", k.split("\n")[0]);
  const harsh = await yt({ tag: "zzMalusTst1", cues: ["battle"], voice: "harsh", weight: "heavy" });
  check(/plays only when asked \(peace, battle\)|plays only when asked \(battle, peace\)|plays only when asked \(battle\)/.test(harsh), "#38 harsh vocals go to asked", harsh);
  // wrong: needs a playing cue, so sound unlocked in the Gamemaster window
  const lv = JSON.parse(await ev(`(async () => String(await (await import("/modules/malus-narrator/soundscape.js")).request({ op: "levels" }, 15000)))()`, 20000));
  let marked = null;
  if (lv?.locked) console.log("SKIP #38 wrong: sound is locked in the Gamemaster window (one click there, then run: ... test-small-fixes.mjs music)");
  else {
    const held = lv?.score?.hold;
    if (held) await yt({ hold: false });
    const s1 = await yt({ cue: "peace" });
    await sleep(4000);
    const before = await ev(`(() => { const t = game.settings.get("foundry-tube", "tabsState")?.[0] ?? {}; return t.playlist?.[t.currentIndex] ?? null; })()`, 5000);
    const w = await yt({ wrong: true });
    await sleep(3000);
    const now = await ev(`(() => { const t = game.settings.get("foundry-tube", "tabsState")?.[0] ?? {}; return t.playlist?.[t.currentIndex] ?? null; })()`, 5000);
    check(/is off the "peace" music for good/.test(w) && now?.id && now.id !== before?.id, "#38 wrong takes the track off the cue and skips on", { s1, w, before: before?.title, now: now?.title });
    marked = await cfg(`return Object.entries(c.score?.tags ?? {}).find(([k, t]) => (t.wrong ?? []).includes("peace"))?.[0] ?? null;`);
    check(!!marked, "#38 the wrong mark is kept in the DM Helper config (a journal flag: a reload keeps it)", marked);
    await yt({ end: true });
    if (held === "dustin") await yt({ hold: true });
  }
  // Check Malus: the health block carries the counts (the bridge's /health, when Start Malus runs it)
  try {
    const h = await (await fetch("http://127.0.0.1:30777/health", { signal: AbortSignal.timeout(4000) })).json();
    const tags = (h?.health ?? h)?.soundscape?.tags ?? h?.health?.health?.soundscape?.tags ?? null;
    check(!!tags && Number.isFinite(tags.untagged), "#38 the health report carries the tag counts for Check Malus", tags ?? h);
  } catch (e) { console.log(`SKIP #38 the health report: the bridge isn't answering (${e.message}); the Python tests cover the line`); }
  // put back: the fake line, and the test's own wrong mark (lines kept before the test stay)
  const cleaned = await cfg(`
    for (const k of Object.keys(c.score?.tags ?? {})) if (k === "zzMalusTst1" || (k === ${JSON.stringify(marked)} && !${JSON.stringify(keptBefore)}.includes(k))) delete c.score.tags[k];
    if (${JSON.stringify(marked)} && ${JSON.stringify(keptBefore)}.includes(${JSON.stringify(marked)})) { const t = c.score.tags[${JSON.stringify(marked)}]; t.wrong = (t.wrong ?? []).filter((x) => x !== "peace"); }
    await j.unsetFlag("world", "dmHelperConfig"); await j.setFlag("world", "dmHelperConfig", c);
    return Object.keys(c.score?.tags ?? {});`);
  check(JSON.stringify(cleaned) === JSON.stringify(keptBefore), "#38 the test's own tag lines are taken out again", { cleaned, keptBefore });
}

// ---------- #76: closed accounts and finished clocks ----------
if (PARTS.includes("records")) {
  const r = await ev(`(async () => {
    ${RUN}
    const dh = (args) => run("DM Helper", { space: "sandbox", ...args }).then(String);
    const j = game.journal.getName("DM Helper (Sandbox)");
    if (!j) return { error: "no DM Helper (Sandbox) journal" };
    const out = {};
    await dh({ action: "accounts", op: "add", kind: "debt", text: "zz small fixes: owes the smith for horseshoes", who: "zz Smith", amount: "3 SS" });
    const acc = j.getFlag("world", "dmHelperAccounts");
    const e = acc.list.at(-1);
    await dh({ action: "accounts", op: "close", id: e.id, outcome: "paid" });
    const a2 = foundry.utils.deepClone(j.getFlag("world", "dmHelperAccounts"));
    a2.list.find((x) => x.id === e.id).closed -= 100;                 // closed 100 game days ago
    await j.update({ "flags.world.dmHelperAccounts": a2 });
    out.all = await dh({ action: "accounts", op: "list", all: true });
    out.closed = await dh({ action: "accounts", op: "list", closed: true, search: "zz smith" });
    await dh({ action: "accounts", op: "remove", id: e.id });
    const add = (name, steps) => dh({ action: "offstage", op: "add", name, goal: "a test", source: "test", pace: "manual", steps });
    await add("zz small fixes settled", [{ text: "does a thing", trace: "a mark" }]);
    await add("zz small fixes loose", [{ text: "does a thing", trace: "an unfound mark" }]);
    const ids = (j.getFlag("world", "dmHelperClocks") ?? []).filter((c) => /^zz small fixes/.test(c.name)).map((c) => ({ id: c.id, name: c.name }));
    const settled = ids.find((c) => /settled/.test(c.name)).id, loose = ids.find((c) => /loose/.test(c.name)).id;
    await dh({ action: "offstage", op: "advance", id: settled }); await dh({ action: "offstage", op: "found", id: settled, step: 1 });
    await dh({ action: "offstage", op: "advance", id: loose });
    out.list = await dh({ action: "offstage", op: "list" });
    out.full = await dh({ action: "offstage", op: "list", all: true });
    out.settled = settled; out.loose = loose;
    for (const c of ids) await dh({ action: "offstage", op: "remove", id: c.id });
    out.left = (j.getFlag("world", "dmHelperClocks") ?? []).filter((c) => /^zz small fixes/.test(c.name)).length
      + (j.getFlag("world", "dmHelperAccounts")?.list ?? []).filter((x) => /^zz small fixes/.test(x.text)).length;
    return out;
  })()`, 120000);
  if (r?.error) check(false, "#76 records", r.error);
  else {
    check(!/zz small fixes: owes the smith/.test(r.all), "#76 a closed account 100 days old is past all: true, as before", r.all);
    check(/zz small fixes: owes the smith.*paid/.test(r.closed), "#76 closed: true with search finds it", r.closed);
    check(new RegExp(`${r.loose} "zz small fixes loose" \\[FINISHED[^\\]]*\\]\\. Traces not yet found: step 1: an unfound mark`).test(r.list), "#76 a finished clock with an unfound trace is one line", r.list);
    check(!new RegExp(`${r.settled} "zz small fixes settled" \\[`).test(r.list) && /Finished and settled/.test(r.list), "#76 a finished, settled clock is only counted", r.list);
    check(new RegExp(`${r.settled} "zz small fixes settled" \\[FINISHED\\]`).test(r.full), "#76 all: true prints it in full", r.full);
    check(r.left === 0, "#76 the test's account and clocks are removed again", r.left);
  }
}

console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
