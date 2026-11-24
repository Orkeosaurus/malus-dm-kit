// Malus effects you can see, Build 1: fights (2026-11-23, issue #50, brief project-files/briefs/effects-you-can-see.md).
// A fight on the map looks like a fight: every attack shows a swing or a shot, a blow that lands an impact, a blow that
// takes Wounds a little blood, a Critical Wound more blood and a shake of the screen. A miss looks like a miss. Every
// effect is a ready-made JB2A animation played by Sequencer; this file only picks which one and when (the table is
// effects-data.js). No sound, no new art, no wait in the fight, and it costs the DM nothing.
//
// When: once per attack, when the fight engine (fight.js) has settled it for good (its "malusFightSettled" hook), on
// the table GM's client where the engine runs. Nothing is shown at the roll, so a Fortune reroll never turns a hit on
// screen into a miss. With the engine off nothing is settled, so nothing plays. A "> Damage:" line shows blood only.
// Who sees it: walls and darkness hide an effect as they hide a token (never xray, screen space or above the
// lighting); nothing is drawn at a hidden token, and nothing at all when the one attacked is hidden. Each player has
// two switches of their own ("Show effects on my screen", "Shake my screen ..."): each window writes them to a flag on
// its own user, and the table GM's window reads them for Sequencer's forUsers().
// Pure parts are exported and tested in tools/test/effects.test.mjs. Campaign-neutral: no campaign, PC or player name.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { DATA, databaseNames } from "./effects-data.js";
import { itemFacts } from "./fight.js";   // the item as the fight's hook carries it, for the preloader

const MOD = "malus-narrator";
const CHANNEL = "module.malus-narrator";
export const BUILD = "effects 2026-11-23, over the tokens";   // the probe prints it: a window not reloaded since the push shows the old one

// ====================================================================== pure parts
// "Notched Hand-Axe" -> "notched hand axe"; marks off letters (Zweihänder -> zweihander)
export const words = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, " ").trim();
// a word or words, whole, in a name (a plural "s" counts)
export function hasWords(name, phrase) {
  const n = ` ${words(name)} `, p = words(phrase);
  return !!p && (n.includes(` ${p} `) || n.includes(` ${p}s `) || n.includes(` ${p}es `));
}

// The animation for a weapon or trait: { anim, file, shot, onTarget, gun, explode, by } or { anim: null, none: true }
// when nothing is swung or shot. item: { name, type: "weapon" | "trait", group, ranged } (the hook's item).
export function pickAttack(item, data = DATA) {
  const use = item?.ranged ? "ranged" : "melee";
  const take = (rule, by) => {
    if (rule?.none) return { anim: null, none: true, by };
    const key = rule?.[use];
    if (!key || !data.ANIMS[key]) return null;
    const a = data.ANIMS[key];
    return { anim: key, file: a.file, shot: !!a.shot, onTarget: !!a.onTarget, gun: !!a.gun, explode: !!a.explode, by };
  };
  const byWords = (rules, by) => {
    for (const r of rules) if (r.words.some((w) => hasWords(item?.name, w))) { const got = take(r, by); if (got) return got; }
    return null;
  };
  if (item?.type === "trait") return byWords(data.TRAIT_WORDS, "trait") ?? byWords(data.NAME_WORDS, "name") ?? take(data.TRAIT_DEFAULT, "default");
  return byWords(data.NAME_WORDS, "name") ?? take(data.GROUPS[String(item?.group ?? "").toLowerCase()], "group")
    ?? take(data.WEAPON_DEFAULT, "default");
}

// The pieces an attack's settled result plays, in order, from the hook's info (fight.js settledInfo):
//   { handlerId, messageId, sceneId, attacker: {tokenId, hidden}, defender: {tokenId, hidden},
//     item: {name, type, group, ranged} | null, winner, defence: "" | "melee" | "dodge" | "other", wounds, crits: [{on}],
//     fumble, down }
// A piece names tokens by role ("attacker", "defender", or {near: role} for a spot beside one), never by id:
//   { part: "swing" | "shot", file, from, to, missed, wait }   swung or shot from one to the other (Sequencer stretchTo)
//   { part: "onTarget", file, at, missed, wait }               a bite or claws, on the one bitten
//   { part: "flash" | "smoke", file, at, towards }             at the shooter, turned to the target
//   { part: "impact" | "spark" | "crit" | "explosion", file, at }
//   { part: "blood", file, at, away? }                         thrown off away from the attacker when they can be seen
//   { part: "shake", kind: "gun" | "crit", at }                the screen shakes (its own Sequencer section)
// Nothing is drawn at, from or towards a hidden token (or one with no token), and nothing at all when the one attacked
// is hidden. A fumble and a defender put down add nothing (the bloodsplat at 0 Wounds is Monk's Bloodsplats').
export function planFor(info, data = DATA) {
  const seen = (role) => !!info?.[role]?.tokenId && !info[role].hidden;
  if (!seen("defender")) return [];
  const P = data.PIECES, T = data.TIMING;
  const hit = info.winner === "attacker";
  const crit = (on) => (info.crits ?? []).some((c) => c?.on === on);
  const out = [];
  const critAt = (role) => out.push({ part: "crit", file: P.crit.file, at: role }, { part: "shake", kind: "crit", at: role });
  if (!info.item) {   // harm that is not an attack: blood only
    if (crit("defender")) critAt("defender");
    else if (Number(info.wounds) > 0) out.push({ part: "blood", file: P.blood.file, at: "defender" });
    return visible(out, seen);
  }
  const pick = pickAttack(info.item, data);
  const ranged = !!info.item.ranged;
  if (pick.gun) out.push({ part: "flash", file: P.flash.file, at: "attacker", towards: "defender" },
    { part: "smoke", file: P.smoke.file, at: "attacker", towards: "defender" }, { part: "shake", kind: "gun", at: "attacker" });
  if (pick.file && pick.onTarget) out.push({ part: "onTarget", file: pick.file, at: "defender", missed: !hit, wait: T.onTarget });
  else if (pick.file) {
    const wide = !hit && pick.explode;   // a missed bomb lands beside the target and goes off there
    out.push({ part: ranged || pick.shot ? "shot" : "swing", file: pick.file, from: "attacker", to: wide ? { near: "defender" } : "defender",
      missed: !hit && !wide, wait: ranged || pick.shot ? T.shot : T.swing });
  }
  if (hit) {
    out.push(pick.explode ? { part: "explosion", file: P.explosion.file, at: "defender" } : { part: "impact", file: P.impact.file, at: "defender" });
    if (crit("defender")) critAt("defender");
    else if (Number(info.wounds) > 0) out.push({ part: "blood", file: P.blood.file, at: "defender", away: "attacker" });
  } else {
    if (pick.explode) out.push({ part: "explosion", file: P.explosion.file, at: { near: "defender" } });
    if (info.defence === "melee") out.push({ part: "spark", file: P.spark.file, at: "defender" });   // a parry, a shield
  }
  if (crit("attacker")) critAt("attacker");   // the defender's double (Core p. 160)
  return visible(out, seen);
}
// drop every piece at, from or towards a token that cannot be seen; a splash only loses its direction
function visible(plan, seen) {
  const role = (r) => (typeof r === "string" ? r : r?.near);
  const ok = (r) => r === undefined || seen(role(r));
  return plan.filter((p) => ["at", "from", "to", "towards"].every((k) => ok(p[k])))
    .map((p) => (p.away && !seen(p.away) ? (({ away, ...rest }) => rest)(p) : p));
}

// Who sees effects and who has the shake: every user but those whose own switches say no (their window writes them to
// flags["malus-narrator"].effects = {off, noShake}; a user with no flag yet has both on).
export function audience(users) {
  const all = [...(users ?? [])].filter(Boolean);
  const pref = (u) => u?.flags?.[MOD]?.effects ?? {};
  return { effects: all.filter((u) => !pref(u).off).map((u) => u.id), shake: all.filter((u) => !pref(u).off && !pref(u).noShake).map((u) => u.id) };
}

// A spot a token's width from a token, at a random angle (where a missed bomb lands)
const beside = (t, random) => {
  const a = random() * 2 * Math.PI, d = Number(t.w ?? t.width ?? 100);
  return { x: Math.round(t.center.x + Math.cos(a) * d), y: Math.round(t.center.y + Math.sin(a) * d) };
};
// A spot behind the defender, straight away from the attacker (the splash is thrown that way)
const behind = (def, atk) => ({ x: Math.round(2 * def.center.x - atk.center.x), y: Math.round(2 * def.center.y - atk.center.y) });

// Over the tokens, never under them: every piece sits at the height the two tokens are drawn at, and Sequencer's own
// layer for effects (800) is above the tokens' (700) at one height. PC step 4 (2026-11-23): every token's art was
// drawn at elevation 1 while its document said 0 (after a Foundry restart it was 0 again; why is not known); Sequencer
// takes the height from the document, and the tokens hid the swing and the impact. Taking the art's own height holds
// either way. null when neither token is on the canvas (then Sequencer's own choice stands).
export function drawnHeight(tokens = {}) {
  const hs = Object.values(tokens ?? {}).filter(Boolean).map((t) => Number(t.mesh?.elevation ?? t.document?.elevation ?? 0)).filter(Number.isFinite);
  return hs.length ? Math.max(...hs) : null;
}

// The plan as one Sequencer sequence. deps: { Sequence, tokens: {attacker, defender} (canvas Tokens), users (ids that
// show effects), shakeUsers (ids that allow the shake), data, random }. Each piece at the tokens' drawn height (above).
// Never xray, screen space or above the lighting: walls and darkness hide an effect as they hide a token. A piece whose
// token is not on the canvas is left out.
export function build(plan, { Sequence, tokens = {}, users = [], shakeUsers = [], data = DATA, random = Math.random } = {}) {
  const seq = new Sequence({ moduleName: MOD, softFail: true });
  const spots = {};
  const lift = drawnHeight(tokens);
  const where = (ref) => {
    if (typeof ref === "string") return tokens[ref] ?? null;
    if (ref?.near) return tokens[ref.near] ? (spots[ref.near] ??= beside(tokens[ref.near], random)) : null;
    return null;
  };
  const sizeOf = (ref) => tokens[typeof ref === "string" ? ref : ref?.near];
  for (const p of plan ?? []) {
    if (["at", "from", "to", "towards"].some((k) => p[k] !== undefined && !where(p[k]))) continue;
    if (p.part === "shake") {
      if (shakeUsers.length) seq.canvasPan().shake(data.SHAKE[p.kind] ?? data.SHAKE.crit).forUsers(shakeUsers);
      continue;
    }
    const e = seq.effect().file(p.file).forUsers(users);
    if (lift !== null) e.elevation(lift, { absolute: true });
    if (p.from) {
      e.atLocation(where(p.from)).stretchTo(where(p.to));
    } else {
      const at = where(p.at);
      e.atLocation(at);
      const scale = (data.PIECES[p.part] ?? data.PIECES.impact).scale ?? 1;
      if (typeof p.at === "string") e.scaleToObject(scale);
      else e.size(Math.round(Number(sizeOf(p.at)?.w ?? 100) * scale));
    }
    if (p.missed) e.missed();
    if (p.towards) e.rotateTowards(where(p.towards));
    else if (p.part === "blood" && p.away && tokens[p.away]) e.rotateTowards(behind(where(p.at), tokens[p.away]));
    else if (["blood", "crit", "impact", "spark"].includes(p.part)) e.randomRotation();
    if (p.wait) e.waitUntilFinished(p.wait);
  }
  return seq;
}

// ====================================================================== Foundry glue
const G = () => globalThis.game;
// the table GM's window, else the hidden Claude login when that is the only GM in (where fight.js's engine runs)
const tableGM = () => G()?.users?.find((u) => u.active && u.isGM && u.name !== "Claude") ?? G()?.users?.activeGM ?? null;
const isTableGM = () => tableGM()?.isSelf ?? false;
const setting = (k, d) => { try { return G().settings.get(MOD, k); } catch { return d; } };
export const effectsOn = () => setting("fightEffects", true) !== false;
const clock = () => globalThis.performance?.now?.() ?? Date.now();

export function registerEffectSettings() {
  const settings = G().settings;
  settings.register(MOD, "fightEffects", {
    name: "Fight effects",
    hint: "Swings, shots, hits and blood shown on the map when code settles an attack (Sequencer and the free JB2A pack). Off: attacks show nothing. Keep Automated Animations off while this is on, or an attack can show twice.",
    scope: "world", config: true, type: Boolean, default: true,
  });
  settings.register(MOD, "effectsMine", {
    name: "Show effects on my screen",
    hint: "Fight effects on this login. Off: you see none (the others still do).",
    scope: "client", config: true, type: Boolean, default: true, onChange: () => writeSwitches(),
  });
  settings.register(MOD, "effectsShake", {
    name: "Shake my screen on a Critical Wound and a gunshot",
    hint: "Off: the effects still play, but your view never shakes.",
    scope: "client", config: true, type: Boolean, default: true, onChange: () => writeSwitches(),
  });
}

// This window's two switches, on its own user, where the table GM's window can read them (a client setting is this
// window's alone). Written only when they changed.
export async function writeSwitches() {
  const u = G()?.user;
  if (!u) return false;
  const want = { off: setting("effectsMine", true) === false, noShake: setting("effectsShake", true) === false };
  const has = u.flags?.[MOD]?.effects;
  if (has && !!has.off === want.off && !!has.noShake === want.noShake) return false;
  try { await u.setFlag(MOD, "effects", want); return true; } catch (e) { console.warn("Malus effects | couldn't save my switches", e); return false; }
}

const S = { build: BUILD, plays: [], last: null };
const record = (r) => { S.plays = [...S.plays, r].slice(-40); if (r.plan?.length && !r.skipped) S.last = r; return r; };

// Play one settled attack's effects in this window (Sequencer sends them to every user it names). Answers what it did,
// for MalusEffects.plays: { at, key, plan, users, shakeUsers, startMs, error? } or { skipped: why }.
export function play(info, { t0 = clock() } = {}) {
  const base = { at: Date.now(), key: info?.handlerId ?? info?.messageId ?? null, sceneId: info?.sceneId ?? null };
  if (!effectsOn()) return record({ ...base, skipped: "Fight effects is off" });
  const Seq = globalThis.Sequence;
  if (typeof Seq !== "function" || G()?.modules?.get?.("sequencer")?.active === false) return record({ ...base, skipped: "Sequencer is not active" });
  const scene = globalThis.canvas?.scene;
  if (!scene || scene.id !== info?.sceneId) return record({ ...base, skipped: "this window shows another scene" });
  // as the canvas has them now: a token hidden since, or gone, counts as hidden
  const doc = (role) => (info?.[role]?.tokenId ? scene.tokens?.get?.(info[role].tokenId) ?? null : null);
  const a = doc("attacker"), d = doc("defender");
  const now = (role, t) => (info?.[role] ? { ...info[role], tokenId: t ? info[role].tokenId : null, hidden: !!info[role].hidden || !!t?.hidden } : null);
  const plan = planFor({ ...info, attacker: now("attacker", a), defender: now("defender", d) });
  if (!plan.length) return record({ ...base, plan, skipped: "nothing to show" });
  const who = audience(G().users);
  if (!who.effects.length) return record({ ...base, plan, skipped: "every user has effects off" });
  const r = record({ ...base, plan, users: who.effects.length, shakeUsers: who.shake.length });
  const broke = (e) => { r.error = String(e?.message ?? e); console.warn("Malus effects | play", e); };
  try {
    const seq = build(plan, { Sequence: Seq, tokens: { attacker: a?.object ?? null, defender: d?.object ?? null }, users: who.effects, shakeUsers: who.shake });
    const going = seq.play();
    r.startMs = Math.round(clock() - t0);
    Promise.resolve(going).catch(broke);   // a file that will not load, found out later: kept on the record
  } catch (e) { broke(e); }
  return r;
}

// What a fighter's weapons in hand and attack traits will play, for the preloader
export function filesFor(actors, data = DATA) {
  const P = data.PIECES;
  const out = new Set([P.impact.file, P.blood.file, P.crit.file, P.spark.file]);
  for (const a of actors ?? []) {
    const items = [...(a?.itemTypes?.weapon ?? []).filter((w) => w.system?.isEquipped), ...(a?.itemTypes?.trait ?? []).filter((t) => t.system?.rollable?.damage)];
    for (const i of items) {
      const p = pickAttack(itemFacts(i), data);
      if (p.file) out.add(p.file);
      if (p.gun) { out.add(P.flash.file); out.add(P.smoke.file); }
      if (p.explode) out.add(P.explosion.file);
    }
  }
  return [...out];
}
const preloaded = new Set();
function preload(actors) {
  try {
    const fresh = filesFor(actors).filter((f) => !preloaded.has(f));
    if (!fresh.length || !globalThis.Sequencer?.Preloader?.preloadForClients) return;
    for (const f of fresh) preloaded.add(f);
    Promise.resolve(globalThis.Sequencer.Preloader.preloadForClients(fresh, false)).catch((e) => console.warn("Malus effects | preload", e));
  } catch (e) { console.warn("Malus effects | preload", e); }
}

// ---------------------------------------------------------------- the PC step's test (dm-kit/build-test/effects)
// It runs in the hidden Claude login and asks the window where the engine runs, over the socket (a GM's asking only).
const RUNS = {
  state: () => ({ build: BUILD, user: G().user.name, on: effectsOn(), sequencer: typeof globalThis.Sequence === "function",
    automatedAnimations: !!G().modules?.get?.("autoanimations")?.active, scene: globalThis.canvas?.scene?.id ?? null,
    audience: audience(G().users), plays: S.plays, last: S.last }),
  reset: () => { S.plays = []; S.last = null; return true; },
  play: (info) => play(info),
};
const asked = new Map();
async function ask(run, args) {
  if (isTableGM()) return RUNS[run](args);
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { asked.delete(id); reject(new Error("the engine's window did not answer (is it reloaded since the push?)")); }, 15000);
    asked.set(id, (r) => { clearTimeout(t); asked.delete(id); r.error ? reject(new Error(r.error)) : resolve(r.value); });
    G().socket.emit(CHANNEL, { effectsTest: { id, run, args, from: G().user.id } });
  });
}
async function onAsk(q) {
  if (!isTableGM() || !G().users.get(q?.from)?.isGM || !RUNS[q.run]) return;
  let reply;
  try { reply = { value: await RUNS[q.run](q.args) }; } catch (e) { reply = { error: String(e?.message ?? e) }; }
  G().socket.emit(CHANNEL, { effectsTestReply: { id: q.id, to: q.from, ...reply } });
}

// ---------------------------------------------------------------- wiring
export function initEffects() {
  const H = globalThis.Hooks;
  writeSwitches();
  // once per settled attack, in the engine's window; nothing in the fight waits for it
  H.on("malusFightSettled", (info) => {
    if (!isTableGM()) return;
    const t0 = clock();
    setTimeout(() => { try { play(info, { t0 }); } catch (e) { console.warn("Malus effects |", e); } }, 0);
  });
  // the files a fight's weapons will play, loaded on every screen as the fight starts and as someone joins it
  H.on("updateCombat", (c, ch) => { if (isTableGM() && effectsOn() && c?.started && ("round" in (ch ?? {}))) preload((c.combatants ?? []).map((x) => x.actor)); });
  H.on("createCombatant", (cb) => { if (isTableGM() && effectsOn() && cb?.combat?.started) preload([cb.actor]); });
  G().socket.on(CHANNEL, (msg) => {
    if (msg?.effectsTest) onAsk(msg.effectsTest);
    if (msg?.effectsTestReply?.to === G().user.id) asked.get(msg.effectsTestReply.id)?.(msg.effectsTestReply);
  });
  if (isTableGM() && effectsOn() && G().modules?.get?.("autoanimations")?.active)
    console.warn("Malus effects | Automated Animations is on as well as Fight effects: an attack can show twice. Switch one off.");
  // for the PC step's test: what played, and the parts
  globalThis.MalusEffects = Object.assign(S, { play: (i) => play(i), names: () => databaseNames(), plan: planFor, pick: pickAttack,
    files: filesFor, audience: () => audience(G().users), ask, tableGM: isTableGM, on: effectsOn });
  console.log("Malus effects | ready");
}
