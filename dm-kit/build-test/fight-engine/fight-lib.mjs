// Shared by test-fight.mjs and play-fight.mjs (fights by code, issue #32) and ../fight-desk/test-desk.mjs (the fight
// desk, issue #33): the hidden Claude login, the page helpers (Wounds counted at every change, the attack card's
// state), the table check, the sandbox fight's set-up (the hub, one sandbox copy a player owns, a Core "Human" cast
// as "Test Bandit", both on the combat tracker unless the DM is to start the fight) and the player's side (player()).
// Run the scripts from the clone's top folder (tools/claude-login.mjs is found from there).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { state, post } from "../fresh-conversation/lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const F = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "fight.js")).href);
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

export const FOE = "Test Bandit";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
export const pass = (what) => console.log(`PASS ${what}`);
export const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
export const info = (what) => console.log(`INFO ${what}`);
export const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
export const finish = () => { console.log(fails ? `${fails} check(s) FAILED` : "all checks passed"); process.exit(fails ? 1 : 0); };

let found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
export const ev = (expr, ms = 60000) => evaluate(found.page, expr, ms);
export const inPage = (fn, arg = null, ms = 90000) => ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);

// ---------- in the Claude login's page ----------
export function install() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const W = (a) => Number(a?.system?.status?.wounds?.value ?? 0);
  const ft = (window.__ft = window.__ft ?? {});
  Object.assign(ft, {
    sleep, W,
    adv: (a) => Number(a?.system?.status?.advantage?.value ?? 0),
    counts: ft.counts ?? new Map(), last: ft.last ?? new Map(),
    hub: () => game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub"),
    // every change of Wounds on the tracked actors, however the update came (a token's actor is synthetic)
    track(uuids) { ft.counts = new Map(uuids.map((u) => [u, 0])); ft.last = new Map(uuids.map((u) => [u, W(fromUuidSync(u))])); },
    seeWounds() { for (const [u, n] of ft.counts) { const v = W(fromUuidSync(u)); if (v !== ft.last.get(u)) { ft.counts.set(u, n + 1); ft.last.set(u, v); } } },
    snap(uuid) {
      const a = fromUuidSync(uuid);
      return { uuid, name: a?.token?.name ?? a?.name, wounds: W(a), max: Number(a?.system?.status?.wounds?.max ?? 0), adv: ft.adv(a),
        fortune: Number(a?.system?.status?.fortune?.value ?? 0), crits: (a?.itemTypes?.critical ?? []).length,
        prone: !!a?.hasCondition?.("prone"), dead: !!a?.hasCondition?.("dead"), changes: ft.counts.get(uuid) ?? 0 };
    },
    // a token put on a spot (its top-left corner), walls or not, with no walk: Foundry 14 runs a plain change of x and
    // y as a move that walls stop (2026-12-14, the Engaged build's third PC step: the Bandit never left the yard), so
    // it is moved as the Scene Maker's putToken does, and a plain update is only the fall-back
    async place(t, x, y) {
      const hub = t.parent, now = () => hub.tokens.get(t.id), there = () => { const n = now(); return !!n && Math.hypot(n.x - x, n.y - y) <= 2; };
      if (typeof now().move === "function") {
        try { await now().move([{ x, y }], { method: "api", autoRotate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true }, animate: false }); } catch {}
      }
      if (!there()) { try { await now().update({ x, y }, { animate: false, teleport: true }); } catch {} }
      if (!there()) await now().update({ x, y }, { animate: false });
      await sleep(300);
      return there();
    },
    handlerFor(aid) {
      const h = game.messages.find((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid);
      if (!h) return null;
      const results = game.messages.filter((m) => m.type === "opposed" && m.system?.handlerId === h.id);
      const r = results.at(-1);
      return { id: h.id, state: h.getFlag("malus-narrator", "fight")?.state ?? null, results: results.length, result: r?.id ?? null,
        confirmation: String(r?.system?.opposedTestData?.opposeResult?.confirmation ?? ""),
        damage: r?.system?.opposedTestData?.opposeResult?.damage?.value ?? null,
        winner: r?.system?.opposedTestData?.opposeResult?.winner ?? null };
    },
  });
  if (!window.__ftHooked) {
    window.__ftHooked = true;
    for (const h of ["updateActor", "updateActorDelta", "updateToken"]) Hooks.on(h, () => { try { window.__ft.seeWounds(); } catch {} });
  }
  return true;
}
export const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, self: game.user?.name, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), gms: game.users.filter((u) => u.active && u.isGM).map((u) => u.name),
  build: globalThis.MalusFight?.build ?? null, here: globalThis.MalusFight?.tableGM?.() ?? null, running: globalThis.MalusFight?.running?.() ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

// reload the hidden login's page and wait for the world in it (a test whose own build changed calls it too)
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
export async function reloadClaude() {
  let was = null;
  try { was = await ev("performance.timeOrigin", 5000); } catch {}
  // the module's files fetched past the browser's cache first: BUILD speaks for fight.js alone, and a plain reload can keep
  // an old copy of a part (fight-*.js)
  const urls = fs.readdirSync(MODULE).filter((n) => /\.(m?js|json|css)$/.test(n)).map((n) => `modules/malus-narrator/${n}`);
  try { await ev(`Promise.allSettled(${JSON.stringify(urls)}.map((u) => fetch(u, { cache: "reload" }))).then((r) => r.length)`, 30000); } catch {}
  try { await ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      // ready, and in as a Gamemaster window that may act as the table: the narrator says so once every part has loaded (#135)
      const r = await evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in && !!globalThis.MalusFight && !!globalThis.MalusMagic && !!globalThis.MalusTests }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      found = p;
      await sleep(6000);
      return true;
    } catch {}
  }
  return false;
}

// A PC test is silent (Dustin's rule): "Fight sounds" (#174) is switched off for the run, and back on when this script ends
// (an exit handler can wait for nothing but another program). A switch that was off stays off. A script that is killed leaves
// it off: `test-fight-sounds.mjs --switch on` is a PC step's last command. ready() does this; a test without ready() calls it.
const SWITCH = path.join(HERE, "..", "background-sounds", "test-fight-sounds.mjs");
let hushed = false;
export async function hushFights() {
  const was = await ev(`game.settings.settings.has("malus-narrator.fightSounds") && !game.users.some((u) => u.active && !u.isGM) ? game.settings.get("malus-narrator", "fightSounds") : null`, 15000).catch(() => null);
  if (was !== true || hushed) return;
  hushed = true;
  process.on("exit", () => { if (spawnSync(process.execPath, [SWITCH, "--switch", "on"], { stdio: "inherit", timeout: 30000, windowsHide: true }).status !== 0) process.exitCode = 1; });
  await ev(`game.settings.set("malus-narrator", "fightSounds", false).then(() => true)`, 15000);
  info('"Fight sounds" is off for this run, and goes back on at its end');
}

// ---------- 0. the table: the Malus world, no player in, this login and the engine on this build ----------
export async function ready() {
  let s = await ev(STATE);
  if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
  if (s.players.length) { console.log(`FAIL players are in the game (${s.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
  if (s.build !== F.BUILD) {
    info(`this login runs fights build ${s.build ?? "none"}: reloading it`);
    if (!(await reloadClaude())) { console.log("FAIL the Claude login did not come back after a reload"); process.exit(1); }
    s = await ev(STATE);
  }
  check(s.build === F.BUILD, `0. this login runs fights by code ${F.BUILD}`, s.build);
  await inPage(install);
  await hushFights();
  let st;
  try { st = await ev(`MalusFight.ask("state")`, 30000); } catch (e) { st = { error: e.message }; }
  if (!st?.build) { fail("0. the engine answers (a Gamemaster window open since before the push needs F5)", st); finish(); }
  check(st.build === F.BUILD, `0. the engine runs ${F.BUILD}, in the window of ${st.user}`, st.build);
  return { s, st, prevScene: s.active };


}

// the campaign's PCs as they are now (check 6: compared after the sandbox reset)
export const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy"))
  .map((a) => ({ id: a.id, name: a.name, wounds: a.system?.status?.wounds?.value, adv: a.system?.status?.advantage?.value, items: a.items.size })));

// ---------- the fight's set-up (sandbox only) ----------
// tracker false: the two tokens side by side and no fight on the tracker (the DM's "> Combat: start" makes it). The
// PCs in the game on a scene join a "> Combat: start" (combat.js), so the other player-owned tokens on the hub (the other
// sandbox copies, their players away) are hidden for it and listed in the hub's flag world.fightTestHid; backToStart
// shows them again. (#33's first PC step, 2026-11-23: an away player's copy joined, and the desk rightly handed back.)
// species: a copy of that species first, when one of the armed copies is ("dwarf": ../grudges).
export const setupFight = ({ tracker = true, species = null } = {}) => inPage(async ({ FOE, tracker, species }) => {
  const ft = window.__ft, hub = ft.hub();
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  // the round counter (#75 Build 2) opens nothing by itself in this window while the test runs: a Bleeding Bandit left
  // when its fight ends would open one on the hub, and the next run would find it there. backToStart lets it go.
  if (globalThis.MalusRounds) MalusRounds.hold = true;
  if (game.scenes.active?.id !== hub.id) {
    await hub.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await ft.sleep(250);
    await ft.sleep(1500);
  }
  // a sandbox copy that a player owns (so the engine treats it as a PC: its player defends), with a melee weapon in hand
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner);
  const armed = copies.filter((a) => (a.itemTypes?.weapon ?? []).some((w) => w.system?.isMelee && w.system?.isEquipped));
  const C = (species && armed.find((a) => String(a.system?.details?.species?.value ?? "").toLowerCase().includes(species))) || (armed[0] ?? null);
  if (!C) return { error: `no sandbox copy owned by a player with a melee weapon in hand (copies: ${copies.map((a) => a.name).join(", ") || "none"})` };
  let ct = hub.tokens.find((t) => t.actorId === C.id);
  if (!ct) {
    const td = await C.getTokenDocument({ x: Math.round(hub.width / 2) - 100, y: Math.round(hub.height / 2), hidden: false }, { parent: hub });
    [ct] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
  }
  let ft2 = hub.tokens.find((t) => t.name === FOE);
  if (!ft2) {
    // cast hidden, so the Scene Maker puts it straight down: one cast seen by a PC walks in from a way in (NPC
    // movement, #24), and a token still walking does not stay where an update puts it (2026-12-14, the Engaged
    // build's PC step: the Bandit ended 37 yards from the copy)
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: FOE, at: "centre", hidden: true, side: "hostile" }] } }));
    for (let i = 0; i < 20 && !(ft2 = hub.tokens.find((t) => t.name === FOE)); i++) await ft.sleep(250);
    if (!ft2) return { error: `the Scene Maker put no "${FOE}" on ${hub.name}: ${said}` };
  }
  // the token right next to the copy's (melee reach: a free neighbouring square of the copy's, no wall between), its
  // stat block as it is
  {
    const s = hub.grid?.size ?? 100, px = Math.round(ct.x / s) * s, py = Math.round(ct.y / s) * s;
    const taken = (x, y) => hub.tokens.some((o) => o.id !== ft2.id && o.x < x + s && o.x + (o.width ?? 1) * s > x && o.y < y + s && o.y + (o.height ?? 1) * s > y);
    const beside = () => { const a = hub.tokens.get(ct.id), b = hub.tokens.get(ft2.id); return globalThis.MalusNPC?.inReach ? MalusNPC.inReach(a, b) : Math.hypot(a.x - b.x, a.y - b.y) <= s * 1.5; };
    let ok = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = px + dx * s, y = py + dy * s;
      if (taken(x, y)) continue;
      await ft.place(ft2, x, y);
      await ft.sleep(1000);
      if ((ok = beside())) break;
    }
    await hub.tokens.get(ft2.id).update({ hidden: false });
    await ft.sleep(800);
    if (!ok && !beside()) return { error: `no free square beside ${ct.name} for the ${FOE} (it stands at ${hub.tokens.get(ft2.id).x}, ${hub.tokens.get(ft2.id).y}; the copy at ${ct.x}, ${ct.y})` };
    ft2 = hub.tokens.get(ft2.id);
  }
  const w = C.itemTypes.weapon.find((x) => x.system?.isMelee && x.system?.isEquipped);
  let hid = [];
  if (!tracker) {
    // and 30 yards off, where they come back from (#33's seventh run: a fumble's Oops! "might hit" a hidden copy two
    // yards away, and the desk handed back)
    const away = hub.tokens.filter((t) => t.id !== ct.id && !t.hidden && t.actor?.type === "character" && t.actor?.hasPlayerOwner);
    const off = ct.x > hub.width / 2 ? -1500 : 1500;
    const spots = Object.fromEntries(away.map((t) => [t.id, { x: t.x, y: t.y }]));
    if (away.length) await hub.updateEmbeddedDocuments("Token", away.map((t) => ({ _id: t.id, hidden: true,
      x: Math.max(0, Math.min(hub.width - 100, t.x + off)) })));
    const was = hub.getFlag("world", "fightTestHid") ?? [];
    await hub.setFlag("world", "fightTestHid", [...new Set([...was, ...away.map((t) => t.id)])]);
    await hub.setFlag("world", "fightTestWas", { ...spots, ...(hub.getFlag("world", "fightTestWas") ?? {}) });
    hid = away.map((t) => t.name);
  }
  // the fight on the tracker: the two of them. Only this test's own earlier fight is taken off (a --keep run),
  // never one of the table's
  // (an empty encounter nobody started is no fight: Foundry shows one linked to no scene on every scene's tracker, and
  // the DM's "> Combat: start" takes it; #33's second PC step found one)
  const others = game.combats.filter((c) => c.scene?.id === hub.id && !c.getFlag("world", "fightTest") && (c.started || c.combatants.size));
  const idle = game.combats.filter((c) => c.scene?.id === hub.id && !c.started && !c.combatants.size).map((c) => c.id);
  if (others.some((c) => c.getFlag("malus-narrator", "counter"))) return { error: `the round counter is open on ${hub.name}: "> Do: round end" there first, then run this again` };
  if (others.length) return { error: `a fight is already on the tracker on ${hub.name}: end it there first, then run this again` };
  for (const c of game.combats.filter((c) => c.scene?.id === hub.id && c.getFlag("world", "fightTest"))) await c.delete();
  if (tracker) {
    const combat = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
    await combat.createEmbeddedDocuments("Combatant", [{ tokenId: ct.id, sceneId: hub.id, actorId: C.id }, { tokenId: ft2.id, sceneId: hub.id, actorId: ft2.actorId }]);
    await combat.rollAll();
    await combat.startCombat();
  }
  const player = game.users.find((u) => !u.isGM && C.testUserPermission(u, "OWNER"))?.name ?? null;
  return { hub: hub.name, pc: { id: C.id, uuid: C.uuid, name: C.name, token: ct.name, weapon: w.id, weaponName: w.name, player },
    foe: { uuid: ft2.actor.uuid, token: ft2.id, name: ft2.name }, hid, idle };
}, { FOE, tracker, species });

// ---------- the player's side: one sandbox copy's player (play-fight.mjs, ../fight-desk/test-desk.mjs) ----------
// It reads the DM's "> Test for <PC>: Attack on <token>" offers and rolls them the way the panel's gold button does,
// defends with Dodge from the sheet when an attack card is on the PC and takes the hit at once (the "take it now"
// button), says what the PC does, and waits for the DM's next reply.
const DIFF = { "very easy": "veasy", easy: "easy", average: "average", challenging: "challenging", difficult: "difficult", hard: "hard", "very hard": "vhard" };
export function player(setup, mode = "tutorial") {
  const PC = setup.pc.token.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
  // "> Test for <PC>: Attack on <token>, Hard (-20), +10 reason, free" -> { on, difficulty, modifier, free, charge }
  function pcAttackOffer(text) {
    for (const raw of String(text ?? "").split("\n")) {
      const m = raw.trim().replace(/\*+/g, "").match(/^>\s*Test(?:\s+for\s+([^:]+?))?\s*:\s*(.+)$/i);
      if (!m || (m[1] && !new RegExp(`\\b${PC}\\b`, "i").test(m[1]))) continue;
      const [head, ...parts] = m[2].split(/\s*[,;]\s*(?![^()]*\))/);
      const at = F.attackTarget(head);
      if (!at.on || !/attack|melee|weapon|sword|axe|hammer|hand weapon/i.test(at.name)) continue;
      const o = { on: at.on, difficulty: "challenging", modifier: 0, free: false, charge: false, line: raw.trim() };
      for (let p of parts) {
        p = p.replace(/[−–]/g, "-").trim();
        const fp = F.fightPart(p);
        if (fp) { Object.assign(o, fp); continue; }
        const d = Object.keys(DIFF).sort((a, b) => b.length - a.length).find((k) => p.toLowerCase().startsWith(k));
        const mm = p.match(/^([+-]\s*\d+)\b(?!\s*S[LB]\b)/i);
        if (d) o.difficulty = DIFF[d];
        else if (mm) o.modifier += Number(mm[1].replace(/\s/g, ""));
      }
      return o;
    }
    return null;
  }
  const attacksOnPC = (text) => String(text ?? "").split("\n").map((l) => F.parseAttackLine(l)).filter((a) => a && new RegExp(`^${PC}\\b`, "i").test(a.target));

  async function rollAttack(o) {
    return inPage(async ({ pc, o }) => {
      const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
      const prep = await MalusFight.prepare(C, w, o.on, { button: true, free: o.free, charge: o.charge });
      if (prep.why) return { error: prep.why };
      const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets,
        fields: { difficulty: o.difficulty, modifier: o.modifier + (prep.modifier ?? 0), rollMode: "publicroll" } });
      await t.roll();
      return { aid: t.message?.id ?? t.context?.messageId, roll: t.result?.roll, target: t.result?.target, sl: t.result?.SL };
    }, { pc: setup.pc, o });
  }
  // the PC's player defends: Dodge from the sheet once the attack card is on them; then takes the hit at once. A
  // Gamemaster window in the background runs the attack line up to a minute late (#52), so it waits 150 s for the
  // card (#33's fifth run: 30 s missed every first attack, and the DM sent it again)
  async function defend() {
    const d = await inPage(async ({ pc }) => {
      const C = game.actors.get(pc.id);
      let hid = null;
      for (let i = 0; i < 300; i++) {
        hid = C.flags?.oppose?.opposeMessageId;
        const h = hid ? game.messages.get(hid) : null;
        if (h?.type === "handler" && !h.system?.opposedData?.resultMessageId) break;
        hid = null;
        await window.__ft.sleep(500);
      }
      if (!hid) return { none: true };
      const t = await C.setupSkill("Dodge", { skipDialog: true });
      await t.roll();
      return { hid, roll: t.result?.roll, target: t.result?.target, sl: t.result?.SL };
    }, { pc: setup.pc }, 180000);
    if (d.none) return d;
    for (let i = 0; i < 90; i++) {
      await sleep(1000);
      const h = await inPage((hid) => { const m = game.messages.get(hid); return { state: m?.getFlag("malus-narrator", "fight")?.state ?? null }; }, d.hid);
      if (h.state === "pending") { await sleep(1500); await ev(`MalusFight.choose(${JSON.stringify(d.hid)}, "take")`); break; }
      if (h.state === "applied" || h.state === "miss") break;
    }
    return d;
  }

  // the next DM reply after history entry `since` (a turn the engine's line started, or one we asked for)
  async function nextReply(since, ms = 6 * 60000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await sleep(2500);
      let st;
      try { st = await state(mode, since); } catch { continue; }
      const dm = st.history.filter((e) => e.role === "dm");
      if (dm.length && !st.busy) return { text: dm.map((e) => e.text).join("\n\n"), count: st.count, entries: st.history };
    }
    return null;
  }
  const say = async (text) => {
    const since = (await state(mode)).count;
    await post("/say", { mode, kind: "player", text: `[As ${PC}${setup.pc.player ? `, played by ${setup.pc.player}` : ""}] ${text}` });
    return since;
  };
  return { PC, pcAttackOffer, attacksOnPC, rollAttack, defend, nextReply, say };
}

// A block of free squares on the hub, cols x rows, for a test's own fighters (2026-12-14, the Engaged build's first PC
// step: on the squared hub a spot picked by pixels fell on taken squares and across walls, so the cast tokens were
// stepped aside by the stacking watcher and were not in reach of each other). No token stands in it or within a
// square of it, and no wall touches it. -> {x, y, gs, c, r} (the px of its top-left square's corner) or {error}
export const freeBlock = (cols, rows) => inPage(({ cols, rows }) => {
  const hub = window.__ft.hub(), gs = hub.grid?.size ?? 100, sr = hub.dimensions?.sceneRect ?? { x: 0, y: 0, width: hub.width, height: hub.height };
  const toks = hub.tokens.map((t) => ({ x: t.x, y: t.y, w: (t.width ?? 1) * gs, h: (t.height ?? 1) * gs }));
  const walls = hub.walls.map((w) => w.c);
  const cross = ([ax, ay, bx, by], [cx, cy, dx, dy]) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
  const inside = (px, py, x, y, w, h) => px >= x && px <= x + w && py >= y && py <= y + h;
  const wallIn = (c, x, y, w, h) => inside(c[0], c[1], x, y, w, h) || inside(c[2], c[3], x, y, w, h)
    || [[x, y, x + w, y], [x + w, y, x + w, y + h], [x, y + h, x + w, y + h], [x, y, x, y + h]].some((e) => cross(c, e));
  const c0 = Math.ceil(sr.x / gs), r0 = Math.ceil(sr.y / gs), c1 = Math.floor((sr.x + sr.width) / gs) - cols, r1 = Math.floor((sr.y + sr.height) / gs) - rows;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const x = c * gs, y = r * gs, w = cols * gs, h = rows * gs;
    if (toks.some((t) => t.x < x + w + gs && t.x + t.w > x - gs && t.y < y + h + gs && t.y + t.h > y - gs)) continue;
    if (walls.some((k) => wallIn(k, x, y, w, h))) continue;
    return { x, y, gs, c, r };
  }
  return { error: `no ${cols} by ${rows} block of free squares without a wall on ${hub.name}` };
}, { cols, rows });

// A test fighter trained for a ranged weapon (#118): an NPC's "> Attack:" with a ranged weapon it has no Ranged
// (Specialisation) for is refused (Core p. 297; fight.js rangedSkill), so a test that puts a Core Bow, Pistol or bomb in a
// Core "Human"'s or "Goblin"'s hands gives it the skill too. uuid: the actor's (a token's own actor too); group: the
// weapon's group ("bow", "blackpowder", "explosives", "engineering", ...). The Core items pack's own skill, else its
// "Ranged ( )" named for it, else a plain one with every number. -> {name, advances, total} or {error} (a total that is no number)
export const RANGED_SPEC = { blackpowder: "Blackpowder", bow: "Bow", crossbow: "Crossbow", engineering: "Engineering",
  entangling: "Entangling", explosives: "Explosives", sling: "Sling", throwing: "Throwing" };
export const giveRangedSkill = (uuid, group, advances = 10) => inPage(async ({ uuid, group, advances, SPEC }) => {
  const a = fromUuidSync(uuid);
  if (!a) return { error: `no actor ${uuid}` };
  const spec = SPEC[String(group ?? "").toLowerCase()];
  if (!spec) return { error: `no Ranged Specialisation for the group "${group}"` };
  const name = `Ranged (${spec})`;
  let s = a.itemTypes.skill.find((i) => i.name.toLowerCase() === name.toLowerCase());
  if (!s) {
    const pack = game.packs.get("wfrp4e-core.items"), idx = pack ? [...await pack.getIndex({ fields: ["type"] })] : [];
    const e = idx.find((i) => i.type === "skill" && i.name === name) ?? idx.find((i) => i.type === "skill" && /^Ranged\s*\(\s*\)$/.test(i.name));
    const d = e ? (await pack.getDocument(e._id)).toObject()
      : { name, type: "skill", system: { characteristic: { value: "bs" }, advanced: { value: "adv" }, grouped: { value: "isSpec" },
        advances: { value: 0, costModifier: 0, force: false }, modifier: { value: 0 } } };   // every number: one left out totals NaN (#120's PC run 1)
    delete d._id;
    d.name = name;
    foundry.utils.setProperty(d, "system.advances.value", advances);
    [s] = await a.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true });
  } else if (Number(s.system?.advances?.value ?? 0) !== advances) await s.update({ "system.advances.value": advances });
  await new Promise((r) => setTimeout(r, 300));
  s = a.itemTypes.skill.find((i) => i.name.toLowerCase() === name.toLowerCase()) ?? s;
  const total = Number(s?.system?.total?.value);
  if (!Number.isFinite(total)) return { error: `${name} totals ${s?.system?.total?.value}` };
  return { name: s.name, advances: s.system?.advances?.value ?? null, total };
}, { uuid, group, advances, SPEC: RANGED_SPEC });

// the tokens setupFight hid for a fight the DM starts, shown again where they stood (the sandbox reset leaves the
// copies' tokens be)
export const showHidden = () => inPage(async () => {
  const hub = window.__ft.hub(), ids = hub?.getFlag("world", "fightTestHid") ?? [], spots = hub?.getFlag("world", "fightTestWas") ?? {};
  const back = ids.filter((id) => hub.tokens.get(id)?.hidden);
  if (back.length) await hub.updateEmbeddedDocuments("Token", back.map((id) => ({ _id: id, hidden: false, ...(spots[id] ?? {}) })));
  if (hub && ids.length) await hub.unsetFlag("world", "fightTestHid");
  if (hub && Object.keys(spots).length) await hub.unsetFlag("world", "fightTestWas");
  return back.map((id) => hub.tokens.get(id)?.name ?? id);
});

// back to the start: the sandbox reset (it takes the Bandit and the fight away), the hidden copies shown again and the
// scene the table was on
export async function backToStart(prevScene, { keep = false } = {}) {
  // hits still held for a player are ended first, so the reset's deleted tokens never give the sandbox DM a line (#103)
  try { const n = await ev(`MalusFight.ask("dropHolds")`, 15000); if (n) info(`held hits dropped before the reset: ${n}`); }
  catch (e) { info(`held hits not dropped (an engine from before #103?): ${e?.message ?? e}`); }
  const shown = await showHidden();
  if (shown.length) info(`shown again on the hub: ${shown.join(", ")}`);
  if (!keep) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000);
    info(`sandbox reset: ${rs.split("\n").slice(0, 4).join(" | ")}`);
    const left = await inPage((FOE) => window.__ft.hub()?.tokens.filter((t) => t.name === FOE).length ?? 0, FOE);
    check(left === 0, `6. the reset took the ${FOE} away`, left);
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await window.__ft.sleep(250); }, prevScene.id);
    info(`the table is back on ${prevScene.name}`);
  }
  await inPage(() => { if (globalThis.MalusRounds) MalusRounds.hold = false; return true; });
}
