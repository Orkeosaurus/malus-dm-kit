// Malus effects you can see, Build 1: fights (2026-11-23, issue #50, brief project-files/briefs/effects-you-can-see.md).
// A fight on the map looks like a fight: every attack shows a swing or a shot, a blow that lands an impact, a blow that
// takes Wounds a little blood, a Critical Wound more blood and a shake of the screen. A miss looks like a miss. Every
// effect is a ready-made JB2A animation played by Sequencer; this file only picks which one and when (the table is
// effects-data.js). No new art, no wait in the fight, and it costs the DM nothing. Its sounds (#174 Build 2, 2026-12-31) are
// effects-sounds.js's: pieces of the same plan, played here by every screen at the pictures' own moment.
//
// When: once per attack, when the fight engine (fight.js) has settled it for good (its "malusFightSettled" hook), on
// the table GM's client where the engine runs. Nothing is shown at the roll, so a Fortune reroll never turns a hit on
// screen into a miss. With the engine off nothing is settled, so nothing plays. A "> Damage:" line shows blood only.
// Who sees it: walls and darkness hide an effect as they hide a token (never xray, screen space or above the
// lighting); nothing is drawn at a hidden token, and nothing at all when the one attacked is hidden. Each player has
// switches of their own ("Show effects on my screen", "Shake my screen ...", "Play fight sounds ..."): each window writes them to a flag on
// its own user, and the table GM's window reads them to say whom an effect is for. Since 2026-11-27 the table GM's
// window sends each effect to every screen and each plays its own copy, in its own time (see showHere).
//
// Build 2 (2026-11-27): magic, Ablaze and the DM's named effects. A spell cast shows a circle under the caster in the
// colour of its Wind for about three seconds, then the spell's own look (spell-looks.js, #180: a missile that flies, a
// ward, a curse, an area; the well-known spells each their own); a prayer heard its god's light, the Wrath of the Gods a
// lightning strike; a miscast crackles at the caster in its Wind's colour, a major one blows up too. They play when the cast or
// prayer card is posted (once its dice have landed), on the table GM's client, read from the card's own data; a card
// whispered or rolled blind shows only to those who may read it. A token with the Ablaze Condition carries a small
// flame for as long as it burns (one persistent, named Sequencer effect per token: never on a hidden token, ended
// when the Condition goes, when the token is hidden or gone, and at load for any left behind). The DM calls about ten
// more by name (DM Tools {action: "effect", name, at, to?}): pictures only, never at a hidden token.
//
// #178 Build 3 (2026-12-31): areas. A cast that lands on an area shows its burst at the area's true width when area.js says it
// lands ("malusAreaLands"), a creature's or a gun's area when the fight says so ("malusAreaBlow"), and every ring that stands
// on the map has a faint loop inside it, kept by each window for itself. What they look like: area-looks.js.
// Pure parts are exported and tested in tools/test/effects.test.mjs. Campaign-neutral: no campaign, PC or player name.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)
import { gmReaders } from "./gm-lines.js";   // who sees what only the Gamemaster sees (#168)
import { DATA, databaseNames } from "./effects-data.js";
import { AFTER, FADE, GODS, MISCASTS, areaSize, colourOf, dressed, godOf, onSelf, plain, spellLook } from "./spell-looks.js";   // what each spell and prayer looks like (#180)
import { LOOP_PRE, hasOwnArea, landingLook, loopFor, loopLore, planBlow, planLanding } from "./area-looks.js";   // an area at its true size (#178 Build 3)
import { areasOn } from "./area-lasting.js";   // the rings on a map, as every window can read them
import { centreOf, gridSize, itemFacts, normName, perYard, tokenNamed } from "./fight.js";   // the item as the fight's hook carries it (the preloader); a token by name; the map's measures
import { FILES as SOUNDS, addBlowSound, addFightSounds, addMagicSounds, loadSound, startSound } from "./effects-sounds.js";   // what a fight and a spell sound like (#174)
import { ownSeat } from "./party.js";
import { registerDrunkSetting } from "./drunk-view.js";   // "Sway and slur when my character is drunk" (#182), shown under the shake

const MOD = "malus-narrator";
const CHANNEL = "module.malus-narrator";
export const BUILD = "effects 2026-12-31d, a Spread gun's shot and a Whirlwind of Death heard once (#178 B2), fight and spell sounds (#174 Build 2), areas at their true width with a loop in each ring that stands, a sped-up piece lasts as long as it should (#178 B3), white and grey looks lose all their colour (#180), a flame a crash left ends at the load again, a look for each spell and god (#180), a rerolled cast keeps its targets (#93 B2a), a scattered throw lands where code put it (#120), magic, each screen plays its own copy";   // the probe prints it: a window not reloaded since the push shows the old one

// ====================================================================== pure parts
// "Notched Hand-Axe" -> "notched hand axe"; marks off letters (Zweihänder -> zweihander)
export const words = plain;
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
//     fumble, down, landed: {x, y} | null (where a missed throw scattered to, #120), area: true for each one a creature's or a
//     gun's area is on (#178): the breath or the spray was shown once for all of them (planBlow), so only what it does to this one }
// A piece names tokens by role ("attacker", "defender", or {near: role} for a spot beside one), never by id, or a spot
// on the map as {point: {x, y}}:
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
  const pick = info.area ? { anim: null, none: true, by: "area" } : pickAttack(info.item, data);
  const ranged = !!info.item.ranged;
  if (pick.gun) out.push({ part: "flash", file: P.flash.file, at: "attacker", towards: "defender" },
    { part: "smoke", file: P.smoke.file, at: "attacker", towards: "defender" }, { part: "shake", kind: "gun", at: "attacker" });
  // a missed throw that scattered (#120) comes down where code landed it (info.landed, px on the scene)
  const landed = !hit && info.landed && Number.isFinite(Number(info.landed.x)) && Number.isFinite(Number(info.landed.y))
    ? { point: { x: Number(info.landed.x), y: Number(info.landed.y) } } : null;
  if (pick.file && pick.onTarget) out.push({ part: "onTarget", file: pick.file, at: "defender", missed: !hit, wait: T.onTarget });
  else if (pick.file) {
    const wide = !hit && pick.explode;   // a missed bomb lands beside the target (or where it scattered to) and goes off there
    out.push({ part: ranged || pick.shot ? "shot" : "swing", file: pick.file, from: "attacker", to: landed ?? (wide ? { near: "defender" } : "defender"),
      missed: !hit && !wide && !landed, wait: ranged || pick.shot ? T.shot : T.swing });
  }
  if (hit) {
    out.push(pick.explode ? { part: "explosion", file: P.explosion.file, at: "defender" } : { part: "impact", file: P.impact.file, at: "defender" });
    if (crit("defender")) critAt("defender");
    else if (Number(info.wounds) > 0) out.push({ part: "blood", file: P.blood.file, at: "defender", away: "attacker" });
  } else {
    if (pick.explode) out.push({ part: "explosion", file: P.explosion.file, at: landed ?? { near: "defender" } });
    if (info.defence === "melee") out.push({ part: "spark", file: P.spark.file, at: "defender" });   // a parry, a shield
  }
  if (crit("attacker")) critAt("attacker");   // the defender's double (Core p. 160)
  return visible(out, seen);
}
// drop every piece at, from or towards a token that cannot be seen; a splash only loses its direction. A spot on the map
// ({point}: where a missed throw landed) is no token: walls and darkness hide what plays there.
function visible(plan, seen) {
  const role = (r) => (typeof r === "string" ? r : r?.near);
  const ok = (r) => r === undefined || !!r?.point || (r?.mid ? r.mid.some(seen) : seen(role(r)));
  return plan.filter((p) => ["at", "from", "to", "towards"].every((k) => ok(p[k])))
    .map((p) => (p.away && !seen(p.away) ? (({ away, ...rest }) => rest)(p) : p));
}

// Who sees effects and who has the shake: every user but those whose own switches say no (their window writes them to
// flags["malus-narrator"].effects = {off, noShake, noSound}; a user with no flag yet has them all on). sounds: who hears them,
// never one who sees no effects.
export function audience(users) {
  const all = [...(users ?? [])].filter(Boolean);
  const pref = (u) => u?.flags?.[MOD]?.effects ?? {};
  return { effects: all.filter((u) => !pref(u).off).map((u) => u.id), shake: all.filter((u) => !pref(u).off && !pref(u).noShake).map((u) => u.id),
    sounds: all.filter((u) => !pref(u).off && !pref(u).noSound).map((u) => u.id) };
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
// either way. null when neither token is on the canvas (then Sequencer's own choice stands). pick: Math.min for the lowest.
export function drawnHeight(tokens = {}, pick = Math.max) {
  const hs = Object.values(tokens ?? {}).filter((t) => t && (t.mesh || t.document)).map((t) => Number(t.mesh?.elevation ?? t.document?.elevation ?? 0)).filter(Number.isFinite);
  return hs.length ? pick(...hs) : null;
}

// The plan as one Sequencer sequence. deps: { Sequence, tokens: {<role>: a canvas Token or a spot {x, y}} (attacker
// and defender; caster and "target:<n>"; at and to), users (ids that show effects), shakeUsers (ids that allow the
// shake), data, random, grid (px a spot's effect is sized by) }. Each piece at the tokens' drawn height (above).
// Never xray, screen space or above the lighting: walls and darkness hide an effect as they hide a token. A piece whose
// token is not on the canvas is left out. Build 2's pieces may carry: below (under the tokens), ms (how long), fadeOut,
// filter (Sequencer's ColorMatrix), persist with name (stays on the token it is attached to until ended by name),
// scale (in place of the table's), spin (any way round). A spell's (#180): at {mid: [roles]} (the middle of those tokens,
// sized by the grid), delay (starts this many ms after the sequence does), rate (played faster), tint, fall (comes down
// from above for this many ms), wide (a picture that is not square keeps its shape). An area's (#178, area-looks.js): px
// [width, height] on the map, turn (degrees clockwise, as the map is seen), opacity, fadeIn, skip (ms of the clip's own start
// left out), temporary (kept by this window alone, never in the world).
// ms is how long it is seen. Sequencer 4.3.0 counts duration in the clip's own time and divides it by the rate (its
// _calculateDuration), so it is given ms times the rate: without that a piece played twice as fast is gone in half its time.
// A sound piece (effects-sounds.js) is given to hear(p) when the sequence comes to it, so it keeps the pictures' time; with
// no hear it is left out. (A function section of Sequencer's own: its delay is hear's to keep.)
// The colour settings as Sequencer must be given them: it applies them in the order they are written, and PIXI 7.4.3 gets the
// second one wrong unless the first treats red, green and blue alike. So brightness goes first; hue and saturate together
// would still go wrong (effects-video.test.mjs works every look's sum out as PIXI does).
export const filterFor = ({ brightness, ...rest }) => (brightness === undefined ? rest : { brightness, ...rest });
const FALL_FROM = 4;   // what comes down from above starts this many times its size
export function build(plan, { Sequence, tokens = {}, users = [], shakeUsers = [], data = DATA, random = Math.random, grid = 100, hear = null } = {}) {
  const seq = new Sequence({ moduleName: MOD, softFail: true });
  const spots = {};
  const lift = drawnHeight(tokens), low = drawnHeight(tokens, Math.min);
  const isToken = (o) => !!o?.center;
  const where = (ref) => {
    if (typeof ref === "string") return tokens[ref] ?? null;
    if (ref?.near) return tokens[ref.near] ? (spots[ref.near] ??= beside(tokens[ref.near], random)) : null;
    if (ref?.point) return { x: Number(ref.point.x), y: Number(ref.point.y) };
    if (ref?.mid) {
      const on = ref.mid.map((r) => tokens[r]?.center).filter(Boolean), mean = (k) => Math.round(on.reduce((n, c) => n + c[k], 0) / on.length);
      return on.length ? { x: mean("x"), y: mean("y") } : null;
    }
    return null;
  };
  const sizeOf = (ref) => tokens[typeof ref === "string" ? ref : ref?.near];
  // What lies under the tokens lies under all of them: at the height of the one it is on, or of the lowest there (a caster in the
  // air puts no cloud over the people on the ground); z: how high the area itself is
  const heightFor = (p) => {
    if (!p.below || low === null) return lift;
    const on = sizeOf(p.at);
    return (on ? drawnHeight({ on }) : null) ?? Math.min(low, p.z ?? low);
  };
  for (const p of plan ?? []) {
    if (["at", "from", "to", "towards"].some((k) => p[k] !== undefined && !where(p[k]))) continue;
    if (p.part === "shake") {
      if (shakeUsers.length) seq.canvasPan().shake(data.SHAKE[p.kind] ?? data.SHAKE.crit).forUsers(shakeUsers);
      continue;
    }
    if (p.part === "sound") { if (hear) seq.thenDo(() => { hear(p); }); continue; }
    const e = seq.effect().file(p.file).forUsers(users);
    const high = heightFor(p);
    if (high !== null) e.elevation(high, { absolute: true });
    if (p.from) {
      e.atLocation(where(p.from)).stretchTo(where(p.to));
    } else {
      const at = where(p.at);
      if (p.persist && isToken(at)) e.attachTo(at).persist().name(p.name);
      else if (p.persist) e.atLocation(at).persist().name(p.name);
      else e.atLocation(at);
      if (p.temporary) e.temporary();
      const scale = p.scale ?? (data.PIECES[p.part] ?? data.PIECES.impact).scale ?? 1;
      const ref = sizeOf(p.at);
      if (p.px) e.size({ width: p.px[0], height: p.px[1] });
      else if (typeof p.at === "string" && isToken(at)) e.scaleToObject(scale);
      else {
        const wide = Math.round(Number(isToken(ref) ? (ref.w ?? ref.width ?? grid) : grid) * scale);
        e.size(p.wide ? { width: wide, height: "auto" } : wide);
      }
    }
    if (p.delay) e.delay(p.delay);
    if (p.rate) e.playbackRate(p.rate);
    if (p.tint) e.tint(p.tint);
    if (p.fall) e.scaleIn(FALL_FROM, p.fall, { ease: "easeInQuad" });
    if (p.below) e.belowTokens();
    if (p.skip) e.startTime(p.skip);
    if (p.ms) e.duration(Math.round(p.ms * (p.rate ?? 1)) + (p.skip ?? 0));
    if (p.opacity !== undefined) e.opacity(p.opacity);
    if (p.fadeIn) e.fadeIn(p.fadeIn);
    if (p.fadeOut) e.fadeOut(p.fadeOut);
    if (p.filter) e.filter("ColorMatrix", filterFor(p.filter));
    if (p.missed) e.missed();
    if (p.turn) e.rotate(-p.turn);   // Sequencer turns the other way round
    if (p.towards) e.rotateTowards(where(p.towards));
    else if (p.part === "blood" && p.away && tokens[p.away]) e.rotateTowards(behind(where(p.at), tokens[p.away]));
    else if (p.spin || ["blood", "crit", "impact", "spark"].includes(p.part)) e.randomRotation();
    if (p.wait) e.waitUntilFinished(p.wait);
  }
  return seq;
}

// ====================================================================== Build 2: pure parts
// The magic on a WFRP4e 10.1.2 test card (chat message type "test", its data in system.testData), as plain facts, or
// null when the card is not a cast, a channelling or a prayer:
//   { key, kind: "cast" | "channel" | "prayer", sceneId, caster: {tokenId}, actorId, itemId, lore (a cast's
//     spell.system.lore.value, "" for an Arcane spell; null for a prayer, or a card with no spell data on it, when
//     playMagic reads the caster's own item), cast (the spell took effect), miscast:
//     "" | "minor" | "major" | "catastrophic" (one an ingredient took is none), prayed (the prayer was heard), wrath,
//     spell (spellFacts; null when the card carries no spell), prayer (the god or gods a prayer names; null likewise),
//     targets: [{tokenId, sceneId}] }
// A cast or prayer test sets its targets aside (context._targets) so that no opposed test starts; they are read there.
// A speaker with no token (a roll from the sheet of a linked actor) carries the actor, found on the map by playMagic.
const KINDS = { CastTest: "cast", WomCastTest: "cast", ChannelTest: "channel", PrayerTest: "prayer" };
// What the look of a spell hangs on, from its item (data or document), or null: spell-looks.js reads it
export function spellFacts(item) {
  const s = item?.system;
  if (!item?.name || !s) return null;
  const avoid = (e) => (e?.system?.transferData ?? e?.transferData)?.avoidTest?.value;
  return { name: String(item.name), cn: Number(s.cn?.value) || 0, range: String(s.range?.value ?? ""), target: String(s.target?.value ?? ""),
    area: !!s.target?.aoe, missile: !!s.magicMissile?.value, resisted: [...(item.effects ?? [])].some((e) => !["", "none"].includes(String(avoid(e) ?? ""))) };
}
const isMiracle = (item) => String(item?.system?.type?.value ?? "") === "miracle";   // else a blessing
export function magicFacts(m) {
  if (m?.type !== "test") return null;
  const d = m.system?.testData;
  const kind = KINDS[String(d?.preData?.rollClass ?? "")];
  if (!kind) return null;
  const r = d.result ?? {}, c = d.context ?? {}, sp = c.speaker ?? {};
  const item = d.preData?.itemData ?? (typeof d.preData?.item === "object" ? d.preData.item : null);
  const miscast = kind === "prayer" ? "" : r.catastrophicmis ? "catastrophic" : r.majormis ? "major" : r.minormis ? "minor" : "";
  return {
    key: m.id ?? null, kind, sceneId: sp.scene ?? null, caster: { tokenId: sp.token ?? null }, actorId: sp.actor ?? null,
    itemId: typeof d.preData?.item === "string" ? d.preData.item : item?._id ?? null,
    lore: kind === "prayer" || !item ? null : String(item.system?.lore?.value ?? ""),
    spell: kind === "prayer" ? null : spellFacts(item), prayer: kind === "prayer" && item ? String(item.system?.god?.value ?? "") : null,
    cast: kind === "cast" && r.castOutcome === "success", miscast,
    prayed: kind === "prayer" && r.outcome === "success", wrath: kind === "prayer" && !!r.wrath,
    miracle: kind === "prayer" && isMiracle(item),
    targets: [...(c._targets ?? c.targets ?? [])].filter((t) => t?.token).map((t) => ({ tokenId: t.token, sceneId: t.scene ?? null })),
  };
}

// A reroll or a +1 SL rolls a cast or a prayer again and the system loses its targets on the way (its list, already set
// aside, is set aside empty: 10.1.2). They are kept on a player's card (magic-pc.js's flag), else on the card it rerolls.
// get: a message by its id. -> as magicFacts' targets
export function targetsBefore(m, get = () => null) {
  for (let x = m, i = 0; x && i < 6; i++, x = get(x.system?.testData?.context?.previousMessage)) {
    const p = x.flags?.[MOD]?.pcMagic;
    const kept = p?.targets?.length ? p.targets.map((t) => ({ tokenId: t.id, sceneId: p.sceneId ?? null })) : magicFacts(x)?.targets ?? [];
    if (kept.length) return kept;
  }
  return [];
}

// A lore as the system names it (or a talent's words) -> a key of the table: one of its own, "dark" for any other
// lore (Dhar), the plain cast when there is none at all
export function loreKey(value, data = DATA) {
  const w = words(value);
  if (!w) return data.ARCANE_DEFAULT;
  const bare = (k) => k.replace(/s$/, "");
  const hit = Object.keys(data.LORES).find((k) => k !== data.LORE_DEFAULT && (k === w || bare(k) === bare(w) || data.LORES[k].also?.includes(w)));
  return hit ?? data.LORE_DEFAULT;
}
// An Arcane spell has no lore of its own: the caster's "Arcane Magic" (or "Chaos Magic") talent says which, in the brackets of its name.
// WFRP4e keeps a talent's specification in its name ("Arcane Magic (Fire)"); its talents have no field for it (PC step,
// 2026-11-27). The brackets may name the lore ("Fire", "Lore of Fire", "Shadows") or its Wind ("Aqshy", from the
// table's wind names). A table key, or the words for a lore the table has not (necromancy; loreKey reads them); "" with no
// such talent, or only the talent's own placeholder ("Any", "Arcane Lore").
const NO_LORE = new Set(["", "arcane", "arcane lore", "lore"]);   // and anything that starts "any" ("Any", "Any Arcane Lore")
export function arcaneLore(talents, data = DATA) {
  const winds = Object.fromEntries(Object.entries(data.LORES).map(([k, L]) => [words(/^([^,]+), the /.exec(L.wind ?? "")?.[1]), k]).filter(([w]) => w));
  for (const t of talents ?? []) {
    const name = String(t?.name ?? "");
    if (!/^\s*(?:arcane|chaos) magic\b/i.test(name)) continue;
    const inside = words(/\(([^)]*)\)/.exec(name)?.[1] ?? "").replace(/^(?:the )?lore of (?:the )?/, "");
    if (NO_LORE.has(inside) || /^any\b/.test(inside)) continue;
    if (winds[inside]) return winds[inside];
    const k = loreKey(inside, data);
    return k === data.LORE_DEFAULT ? inside : k;
  }
  return "";
}

// The lore a cast takes its look from: the spell's own; for an Arcane spell, a channelling, or a ritual of "Any Lore" or of several,
// the caster's (a ritual of "Any Dark Lore" on a caster with none: Dhar)
export function castLore(value, talents, data = DATA) {
  const w = words(value);
  if (w && !/^any\b/.test(w) && !String(value).includes(",")) return value;
  return arcaneLore(talents, data) || (/\bdark\b/.test(w) ? data.LORE_DEFAULT : "");
}

// The pieces a spell, a channelling or a prayer plays, from magicFacts (with hidden added, as the canvas has it now, and
// god, the prayer's as godOf found it). Roles: "caster" and "target:<n>". A hidden caster (or none on the map) shows
// nothing at all; a hidden target loses only its own mark. Nothing here shakes the screen (Dustin, 2026-11-23: only a
// Critical Wound and a gunshot). Each piece starts delay ms after the cast's effects do.
//   { part: "circle" | "cast", file, at: "caster", ... }        a spell cast: under the caster (a cantrip's plain cast over)
//   { part: "shot", file, from: "caster", to: "target:<n>" }    what flies (back: from the target to the caster)
//   { part: "hit", file, at: "target:<n>" }                     on each target; on the caster { part: "own" }
//   { part: "area", file, at: { mid: [roles] } }                once, in the middle of the targets
//   { part: "crackle" | "blast", file, at: "caster" }           a miscast; a major one blows up too
//   { part: "light" | "wrath", file, at: "caster" }             a prayer heard; the Wrath of the Gods
// f.lands: code lands it on an area in a moment (#178, area.js): the card shows only what is at the caster, and the rest comes
// where and when it lands, at its true width (planLanding). A cast that is dispelled first, or never clicked, shows no more.
export function planMagic(f, data = DATA) {
  const who = (role) => (role === "caster" ? f?.caster : String(role).startsWith("target:") ? f?.targets?.[Number(role.slice(7))] : null);
  const seen = (role) => !!who(role)?.tokenId && !who(role).hidden;
  if (!f || !seen("caster")) return [];
  const T = data.TIMING, out = [], targets = (f.targets ?? []).map((_, i) => `target:${i}`);
  const lore = f.kind === "prayer" ? null : loreKey(f.lore, data);
  // a look's pieces (spell-looks.js) as the plan has them; first: when they start; late: all of them this much later; size: the Casting Number's
  // round: an area lies round the caster; self: a spell on oneself, whoever is targeted; as: the part a piece on the caster is
  const add = (pieces, { size = 1, first = AFTER, late = 0, round = false, self = false, as = "own" } = {}) => {
    for (const x of pieces) {
      const all = dressed(x, lore, data.FILTERS, { first, late });
      const scale = Math.round((x.scale ?? 1) * size * 1000) / 1000, on = x.on ?? "target";
      const mine = () => out.push({ part: as, at: "caster", ...all, scale });
      if (on === "shot") for (const t of targets.filter((y) => who(y)?.tokenId !== f.caster.tokenId)) out.push({ part: "shot", ...(x.back ? { from: t, to: "caster" } : { from: "caster", to: t }), ...all });
      else if (on === "area") {
        const mid = round ? ["caster"] : targets.filter(seen);
        if (mid.length) out.push({ part: "area", at: { mid }, ...all, scale: Math.round((x.scale ?? 1) * areaSize(size) * 1000) / 1000 });
      } else if (on === "caster" || (on === "own" && (self || !targets.length))) mine();
      else for (const t of targets) out.push({ part: "hit", at: t, ...all, scale });
    }
  };
  if (f.kind === "cast" && f.cast) {
    const l = data.LORES[lore], look = spellLook(lore, f.spell), filter = l.filter ? data.FILTERS[l.filter] : colourOf({ hue: l.hue }, lore, data.FILTERS);
    const part = l.circle ? "circle" : "cast";
    out.push({ part, file: l.circle ?? l.cast, at: "caster", ...(l.circle || l.below ? { below: true } : {}), ...(l.circle || l.long ? { ms: T.circleMs, fadeOut: T.circleFade } : {}), ...(l.circle ? { rate: T.circleRate } : {}),
      ...(filter ? { filter } : {}), scale: Math.round(data.PIECES[part].scale * look.size * 1000) / 1000 });
    const mine = f.lands ? look.pieces.filter((x) => x.on === "caster" && !hasOwnArea(f.spell?.name)) : look.pieces;
    add(mine, { size: look.size, round: plain(f.spell?.range) === "you", self: onSelf(f.spell) });
  }
  if ((f.kind === "cast" || f.kind === "channel") && f.miscast)
    for (const part of f.miscast === "minor" ? ["crackle"] : ["crackle", "blast"]) add([MISCASTS[part]], { first: 0, late: f.cast ? T.miscast : 0, as: part });
  if (f.kind === "prayer") {
    const god = GODS[f.god];
    if (f.prayed && god) { add(god.light, { as: "light" }); if (!f.lands) add(god.hit); }
    else if (f.prayed) { out.push({ part: "light", file: data.PRAYER.light, at: "caster", ms: T.prayerMs, fadeOut: FADE }); if (!f.lands) for (const at of targets) out.push({ part: "hit", file: data.PRAYER.hit, at, delay: AFTER }); }
    if (f.wrath) out.push({ part: "wrath", file: data.PRAYER.wrath, at: "caster", ...(f.prayed ? { delay: T.wrath } : {}) });
  }
  return visible(out, seen);
}

// Who may see a card's effect: null for everyone (a public card); a blind roll's only the GMs; a whispered one's (a
// private or self roll) those it is whispered to and the GMs
export function viewers(m, users) {
  const gms = gmReaders("effects", users);
  if (m?.blind) return gms;
  const w = [...(m?.whisper ?? [])].map((x) => x?.id ?? x).filter(Boolean);
  return w.length ? [...new Set([...gms, ...w])] : null;
}

// Ablaze: the flame on a token is the Sequencer effect named for it; what to start and what to end, from the scene's
// tokens ({id, hidden, burning}) and the names of the effects running there (others' effects are left alone)
export const flameName = (tokenId, data = DATA) => `${data.ABLAZE.prefix}${tokenId}`;
export function ablazeChanges(tokens, running, { on = true, data = DATA } = {}) {
  const pre = data.ABLAZE.prefix;
  const want = new Set(on ? (tokens ?? []).filter((t) => t?.id && t.burning && !t.hidden).map((t) => flameName(t.id, data)) : []);
  const have = new Set((running ?? []).map(String).filter((n) => n.startsWith(pre)));
  return { start: [...want].filter((n) => !have.has(n)).map((n) => n.slice(pre.length)), end: [...have].filter((n) => !want.has(n)) };
}

// A named effect the DM calls: { name, entry, plan } or { error: "unknown", list } or { error: "where" }. Roles: "at"
// and "to" (a token or a spot). With to, an effect with a line of its own plays from at to to (lightning: a bolt);
// any other is turned towards to.
export function planNamed({ name, at, to } = {}, data = DATA) {
  const key = words(name);
  const entry = data.NAMED[key];
  if (!entry) return { error: "unknown", list: Object.keys(data.NAMED) };
  if (at == null || at === "") return { error: "where" };
  const aimed = to != null && to !== "";
  const piece = aimed && entry.line ? { part: "named", file: entry.line, from: "at", to: "to" }
    : { part: "named", file: entry.file, at: "at", scale: entry.scale, ...(aimed ? { towards: "to" } : {}), ...(entry.spin ? { spin: true } : {}) };
  return { name: key, entry, plan: [piece] };
}
// A Terror's start on its creature (Psychology, #91): a ring under the token, a mark over it. No shake, no sound here.
export function planTerror(data = DATA) {
  const T = data.TERROR;
  return [
    { part: "terror", file: T.under, at: "at", scale: T.underScale, below: true, ms: T.ms, fadeOut: T.fadeOut },
    { part: "terror", file: T.over, at: "at", scale: T.overScale, ms: T.ms, fadeOut: T.fadeOut },
  ];
}
// A spot the DM gives, in yards from the map's top-left as the DM Helper's cast takes it: [x, y], "x,y" or {x, y};
// null for anything else (a token's name)
export function spotOf(at) {
  let v = null;
  if (Array.isArray(at)) v = at;
  else if (at && typeof at === "object") v = [at.x, at.y];
  else if (typeof at === "string" && /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/.test(at)) v = at.split(",");
  if (!v || v.length !== 2) return null;
  const [x, y] = v.map((n) => (n === "" || n == null ? NaN : Number(n)));
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}
// yards from the map's top-left -> canvas px (the scene's dimensions: sceneX, sceneY, size per grid square, distance
// in yards per square; Malus maps are 2 yards per 100 px)
export const yardsToCanvas = (yd, d) => {
  const per = Number(d?.size ?? 100) / Number(d?.distance || 2);
  return { x: Math.round(Number(d?.sceneX ?? 0) + yd.x * per), y: Math.round(Number(d?.sceneY ?? 0) + yd.y * per) };
};

// ====================================================================== Foundry glue
const G = () => globalThis.game;
// the table GM's window, else the hidden Claude login when that is the only GM in (where fight.js's engine runs)
const isTableGM = () => tableGM();
const setting = (k, d) => { try { return G().settings.get(MOD, k); } catch { return d; } };
export const effectsOn = () => setting("fightEffects", true) !== false;
const clock = () => globalThis.performance?.now?.() ?? Date.now();
const noSequencer = (Seq) => typeof Seq !== "function" || G()?.modules?.get?.("sequencer")?.active === false;

export function registerEffectSettings() {
  const settings = G().settings;
  settings.register(MOD, "fightEffects", {   // the key Build 1 gave it; since Build 2 it is every effect's switch
    name: "Effects on the map",
    hint: "Swings, shots, hits and blood when code settles an attack; spells, prayers and miscasts; a flame on a token that is Ablaze; the DM's named effects (Sequencer and the free JB2A pack). Off: none of them play. Keep Automated Animations off while this is on, or an attack can show twice.",
    scope: "world", config: true, type: Boolean, default: true, onChange: () => { ablazeSoon(); loopsSoon(); },
  });
  settings.register(MOD, "effectsMine", {
    name: "Show effects on my screen",
    hint: "Effects on the map on this login. Off: you see none (the others still do).",
    scope: "client", config: true, type: Boolean, default: true, onChange: () => { writeSwitches(); loopsSoon(); },
  });
  settings.register(MOD, "effectsShake", {
    name: "Shake my screen on a Critical Wound and a gunshot",
    hint: "Off: the effects still play, but your view never shakes.",
    scope: "client", config: true, type: Boolean, default: true, onChange: () => writeSwitches(),
  });
  registerDrunkSetting();
  settings.register(MOD, "fightSounds", {
    name: "Fight sounds",
    hint: "The sound of every swing, shot, hit, parry, spell and prayer, with its effect on the map (the files of the WFRP4e - Sounds pack), on each player's own Environment slider. Off: silent for everyone; the pictures still play.",
    scope: "world", config: true, type: Boolean, default: true,
  });
  settings.register(MOD, "fightSoundsMine", {
    name: "Play fight sounds on my screen",
    hint: "The sounds that come with the effects on the map, on this login. Off: you hear none (the others still do).",
    scope: "client", config: true, type: Boolean, default: true, onChange: () => writeSwitches(),
  });
}
export const soundsOn = () => setting("fightSounds", true) !== false;

// This window's switches, on its own user, where the table GM's window can read them (a client setting is this
// window's alone). Written only when they changed.
export async function writeSwitches() {
  const u = G()?.user;
  if (!u) return false;
  const want = { off: setting("effectsMine", true) === false, noShake: setting("effectsShake", true) === false, noSound: setting("fightSoundsMine", true) === false };
  const has = u.flags?.[MOD]?.effects;
  if (has && !!has.off === want.off && !!has.noShake === want.noShake && !!has.noSound === want.noSound) return false;
  try { await u.setFlag(MOD, "effects", want); return true; } catch (e) { console.warn("Malus effects | couldn't save my switches", e); return false; }
}

const S = { build: BUILD, plays: [], last: null, shown: [] };
const record = (r) => { S.plays = [...S.plays, r].slice(-40); if (r.plan?.length && !r.skipped) S.last = r; return r; };

// ---------------------------------------------------------------- every screen plays its own copy
// The engine (the table GM's window) decides what plays, where and for whom, and sends that to every window; each one
// plays it on its own map for its own user alone (Sequencer's forUsers with that one user, so Sequencer sends nothing
// on). Why (PC step, 2026-11-27): Sequencer times a sequence's pieces with the page's own timers, in the window that
// plays it, and sends each piece to the other screens as it starts. At the table the engine's window is covered or
// minimized (Dustin plays in his Player window), and a covered, silent window runs chained timers about once a minute
// (#52): every piece after the first came seconds or a minute late on every screen. Now each screen keeps its own time.
// A window that is not seen plays nothing: its timers are held back too, and the pieces would all come at once when it
// is looked at again. The Ablaze flames stay the engine's (one kept effect each, which Sequencer itself keeps).
//   msg: { key, sceneId, plan, refs: {<role>: {token: id} | {x, y} | null}, users: [ids], shake: [ids], sounds: [ids], grid, seed }
// The same seed on every screen puts a missed bomb's spot in the same place on all of them.
export function seeded(seed) {
  let a = Number(seed) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const tokenRef = (doc) => (doc?.id ? { token: doc.id } : null);
// Play msg in this window if it is for this user, this window shows its scene and is seen. Answers { going } (the
// sequence's play) or { skipped: why }; kept on MalusEffects.shown for the PC step's test.
export function showHere(msg, { Sequence = globalThis.Sequence } = {}) {
  const me = G()?.user?.id;
  let entry = null;
  const out = (r) => {
    entry = { at: Date.now(), key: msg?.key ?? null, ...(r.skipped ? { skipped: r.skipped } : { played: true, pieces: r.pieces }) };
    S.shown = [...S.shown, entry].slice(-40);
    return r;
  };
  if (!me || !msg?.plan?.length) return out({ skipped: "nothing to show" });
  if (!(msg.users ?? []).includes(me)) return out({ skipped: "not for this user" });
  if (setting("effectsMine", true) === false) return out({ skipped: "this screen's own switch is off" });
  if (noSequencer(Sequence)) return out({ skipped: "Sequencer is not active" });
  if (!canPlay(G().user, createLevel())) return out({ skipped: "Sequencer does not let this user play an effect (the table's window sends it)" });
  const scene = globalThis.canvas?.scene;
  if (!scene || scene.id !== msg.sceneId) return out({ skipped: "this window shows another scene" });
  if (globalThis.document?.visibilityState === "hidden") return out({ skipped: "this window is not seen" });
  const tokens = {};
  for (const [role, r] of Object.entries(msg.refs ?? {})) {
    tokens[role] = r?.token ? scene.tokens?.get?.(r.token)?.object ?? null : Number.isFinite(r?.x) && Number.isFinite(r?.y) ? { x: r.x, y: r.y } : null;
  }
  const shake = (msg.shake ?? []).includes(me) && setting("effectsShake", true) !== false ? [me] : [];
  const sounds = soundsHere(msg, tokens), plan = msg.plan.filter((p) => p.part !== "sound" || sounds.plays.includes(p));
  const seq = build(plan, { Sequence, tokens, users: [me], shakeUsers: shake, random: seeded(msg.seed), grid: Number(msg.grid) || 100, hear: sounds.hear });
  const pieces = seq?.sections ? seq.sections.length - sounds.plays.length : null;
  if (pieces === 0) return out({ skipped: "none of its tokens is on this screen's map" });
  sounds.load();
  const going = seq.play();
  const r = out({ going, pieces });
  entry.sounds = sounds.told;
  Promise.resolve(going).catch((e) => { entry.error = String(e?.message ?? e); });   // for the PC test, on this screen
  return r;
}
// The sounds of msg that this window plays: { plays: the plan's pieces, load() (each file, at once, so it is ready in its
// moment), hear(p) (called as the sequence comes to it), told: [{sound, played?, skipped?}] for the PC test }. None when
// this user or this window has them off, when the browser still holds sound back (a sound is never kept for later), or in
// a Gamemaster window while its own player's window is in and hears them: they sound once, as the narrator's voice does
// (chat-story.js). Magic for the GMs alone is no player's to hear, so the Gamemaster window then plays it.
// The hidden Claude login is silent too. A token this screen cannot see (dark, a wall) makes no sound here, as it shows no picture.
const playerWindowHears = (ids) => { try { return [...G().users].some((u) => u.active && ids.includes(u.id) && ownSeat(u)); } catch { return false; } };
function soundsHere(msg, tokens) {
  const all = (msg.plan ?? []).filter((p) => p.part === "sound" && Object.hasOwn(SOUNDS, p.sound)), u = G().user;
  const why = !(msg.sounds ?? []).includes(u.id) ? "not for this user" : setting("fightSoundsMine", true) === false ? "this screen's own switch is off"
    : G().audio?.locked ? "sound is locked in this window"
    : u.name === "Claude" ? "the hidden login is silent" : u.isGM && playerWindowHears(msg.sounds) ? "this login's player window plays them" : "";
  const seen = (ref) => {
    const t = tokens[typeof ref === "string" ? ref : ref?.near];
    return ref?.point ? true : !!t && t.isVisible !== false;
  };
  const plays = why ? [] : all.filter((p) => seen(p.at)), loaded = new Map();
  const told = all.map((p) => ({ sound: p.sound, ...(why ? { skipped: why } : plays.includes(p) ? {} : { skipped: "its token is not seen here" }) }));
  const hear = (p) => {
    const row = told[all.indexOf(p)];
    setTimeout(async () => {
      try { await startSound(await loaded.get(p), p); row.played = true; } catch (e) { row.skipped = String(e?.message ?? e); }   // silence, never an error
    }, p.delay ?? 0);
  };
  return { plays, told, hear, load: () => { for (const p of plays) { const s = loadSound(p.sound); s.catch(() => {}); loaded.set(p, s); } } };
}
// Whether a user may play an effect on their own screen: Sequencer's "permissions-effect-create" (a role number; a user
// whose role is above it may; 0, its default, lets every player)
export function canPlay(user, level) {
  const n = Number(level);
  return !Number.isFinite(n) || Number(user?.role ?? 0) > n;
}
const createLevel = () => { try { return G().settings.get("sequencer", "permissions-effect-create"); } catch { return 0; } };
// Send msg to every other window and play it here (Foundry's socket does not bring a window's own message back). A user
// Sequencer does not let play an effect gets it the old way, from this window (Sequencer's forUsers; on time only while
// this window is seen). Answers this window's own showHere, with pushed: the users sent the old way.
function show(msg) {
  try { G()?.socket?.emit?.(CHANNEL, { effectsShow: { ...msg, from: G()?.user?.id ?? null } }); } catch (e) { console.warn("Malus effects | couldn't send an effect to the other screens", e); }
  let here;
  try { here = showHere(msg); } catch (e) { here = { skipped: "this window's copy failed", error: e }; }
  const level = createLevel();
  const pushed = (msg.users ?? []).filter((id) => id !== G()?.user?.id && !canPlay(G()?.users?.get?.(id), level));
  if (pushed.length) {
    const scene = globalThis.canvas?.scene, tokens = {};
    for (const [role, r] of Object.entries(msg.refs ?? {})) tokens[role] = r?.token ? scene?.tokens?.get?.(r.token)?.object ?? null : r ?? null;
    try {
      const going = build(msg.plan, { Sequence: globalThis.Sequence, tokens, users: pushed, shakeUsers: (msg.shake ?? []).filter((id) => pushed.includes(id)), random: seeded(msg.seed), grid: Number(msg.grid) || 100 }).play();
      Promise.resolve(going).catch((e) => console.warn("Malus effects | play for users who may not play one", e));
    } catch (e) { console.warn("Malus effects | play for users who may not play one", e); }
  }
  return { ...here, pushed };
}
const newSeed = () => Math.floor(Math.random() * 4294967296);
// the sounds are drawn from a run of their own, so a missed bomb's spot stays where every screen's seed puts it
const soundSeed = (seed) => seeded((seed ^ 0x5f356495) >>> 0);
// who hears them: nobody while the world's switch is off (a test's way to run silent: the plan still names every sound)
const hearers = (who) => (soundsOn() ? who.sounds : []);

// Send one settled attack's effects to every screen, each to play its own copy (show), and play this window's. Answers
// what it did, for MalusEffects.plays: { at, key, plan, users, shakeUsers, startMs, here (this window's copy: "played"
// or why not), pushed?, error? } or { skipped: why }.
export function play(info, { t0 = clock() } = {}) {
  const base = { at: Date.now(), key: info?.handlerId ?? info?.messageId ?? null, sceneId: info?.sceneId ?? null };
  if (!effectsOn()) return record({ ...base, skipped: "Effects on the map is off" });
  const Seq = globalThis.Sequence;
  if (noSequencer(Seq)) return record({ ...base, skipped: "Sequencer is not active" });
  const scene = globalThis.canvas?.scene;
  if (!scene || scene.id !== info?.sceneId) return record({ ...base, skipped: "this window shows another scene" });
  // as the canvas has them now: a token hidden since, or gone, counts as hidden
  const doc = (role) => (info?.[role]?.tokenId ? scene.tokens?.get?.(info[role].tokenId) ?? null : null);
  const a = doc("attacker"), d = doc("defender");
  const now = (role, t) => (info?.[role] ? { ...info[role], tokenId: t ? info[role].tokenId : null, hidden: !!info[role].hidden || !!t?.hidden } : null);
  const facts = { ...info, attacker: now("attacker", a), defender: now("defender", d) }, seed = newSeed();
  const plan = addFightSounds(planFor(facts), facts, { hand: info.item ? pickAttack(info.item) : null, guard: info.guard ? pickAttack({ ...info.guard, ranged: false }) : null, random: soundSeed(seed) });
  if (!plan.length) return record({ ...base, plan, skipped: "nothing to show" });
  const who = audience(G().users);
  if (!who.effects.length) return record({ ...base, plan, skipped: "every user has effects off" });
  const r = record({ ...base, plan, users: who.effects.length, shakeUsers: who.shake.length });
  const broke = (e) => { r.error = String(e?.message ?? e); console.warn("Malus effects | play", e); };
  try {
    const here = show({ key: base.key, sceneId: scene.id, plan, refs: { attacker: tokenRef(a), defender: tokenRef(d) }, users: who.effects, shake: who.shake, sounds: hearers(who), seed });
    r.startMs = Math.round(clock() - t0);
    r.here = here.skipped ?? "played";
    if (here.pushed?.length) r.pushed = here.pushed.length;
    if (here.error) broke(here.error);
    if (here.going) Promise.resolve(here.going).catch(broke);   // a file that will not load, found out later: kept on the record
  } catch (e) { broke(e); }
  return r;
}

// ---------------------------------------------------------------- Build 2: spells and prayers (table GM)
// The caster's token on this scene: the card's own, else (a roll from the sheet) the actor's token, a seen one first
export function casterOn(f, scene) {
  if (!scene || (f?.sceneId && f.sceneId !== scene.id)) return null;
  const all = scene.tokens?.contents ?? [...(scene.tokens?.values?.() ?? [])];
  if (f?.caster?.tokenId) return scene.tokens?.get?.(f.caster.tokenId) ?? null;
  if (!f?.actorId) return null;
  const mine = all.filter((t) => t?.actorId === f.actorId);
  return mine.find((t) => !t.hidden) ?? mine[0] ?? null;
}
// What a card's magic plays on this scene, as the table has it now (who is hidden, whose Wind, whose god): { lore, targets:
// [{t, d: its token}], plan, facts (f as it is now) }. What the card does not carry is read from the caster's own spell or prayer.
function magicPlan(f, scene, c) {
  const tdoc = (t) => ((!t.sceneId || t.sceneId === scene.id) ? scene.tokens?.get?.(t.tokenId) ?? null : null);
  const targets = (f.targets ?? []).map((t) => ({ t, d: tdoc(t) })), talents = c?.actor?.itemTypes?.talent ?? [];
  const mine = (f.kind === "cast" && (f.lore === null || !f.spell)) || (f.kind === "prayer" && f.prayer === null) ? c?.actor?.items?.get?.(f.itemId) : null;
  let lore = f.lore;
  if (f.kind === "cast" && lore === null) lore = String(mine?.system?.lore?.value ?? "");   // no spell data on the card
  if (f.kind !== "prayer") lore = castLore(lore, talents);
  const now = { ...f, lore, spell: f.kind === "cast" ? f.spell ?? spellFacts(mine) : null,
    god: f.kind === "prayer" ? godOf(f.prayer ?? mine?.system?.god?.value, talents) : null, miracle: !!f.miracle || (f.kind === "prayer" && isMiracle(mine)),
    caster: { tokenId: c ? c.id : null, hidden: !!c?.hidden }, targets: targets.map(({ t, d }) => ({ tokenId: d ? t.tokenId : null, hidden: !!d?.hidden })) };
  return { lore, god: now.god, spell: now.spell, targets, plan: planMagic(now), facts: now };
}
// Send one magic card's effects to every screen (as play() does for an attack), for everyone allowed to see the card.
// Answers what it did, for MalusEffects.plays.
export function playMagic(m, f, { t0 = clock() } = {}) {
  const base = { at: Date.now(), key: m?.id ?? f?.key ?? null, kind: "magic", magic: f?.kind ?? null, sceneId: f?.sceneId ?? null };
  if (!f) return record({ ...base, skipped: "not a spell or a prayer" });
  if (!effectsOn()) return record({ ...base, skipped: "Effects on the map is off" });
  const Seq = globalThis.Sequence;
  if (noSequencer(Seq)) return record({ ...base, skipped: "Sequencer is not active" });
  const scene = globalThis.canvas?.scene;
  const c = casterOn(f, scene);
  if (!scene || (f.sceneId && scene.id !== f.sceneId) || (!f.sceneId && !c)) return record({ ...base, skipped: "this window shows another scene" });
  const { lore, targets, plan: seen, facts } = magicPlan(f, scene, c), seed = newSeed();
  const plan = addMagicSounds(seen, { ...facts, lore: f.kind === "prayer" ? null : loreKey(lore) }, DATA.TIMING, soundSeed(seed));
  if (!plan.length) return record({ ...base, lore: f.kind === "cast" ? loreKey(lore) : null, plan, skipped: "nothing to show" });
  const may = viewers(m, G().users);
  const all = audience(G().users), mayRead = (ids) => ids.filter((id) => !may || may.includes(id)), who = mayRead(all.effects);
  if (!who.length) return record({ ...base, plan, skipped: "nobody who may see it shows effects" });
  const r = record({ ...base, lore: f.kind === "cast" ? loreKey(lore) : null, plan, users: who.length, secret: !!may });
  const broke = (e) => { r.error = String(e?.message ?? e); console.warn("Malus effects | magic", e); };
  try {
    const refs = { caster: tokenRef(c) };
    targets.forEach(({ d }, i) => { refs[`target:${i}`] = tokenRef(d); });
    const here = show({ key: base.key, sceneId: scene.id, plan, refs, users: who, shake: [], sounds: mayRead(hearers(all)), seed });
    r.startMs = Math.round(clock() - t0);
    r.here = here.skipped ?? "played";
    if (here.pushed?.length) r.pushed = here.pushed.length;
    if (here.error) broke(here.error);
    if (here.going) Promise.resolve(here.going).catch(broke);
  } catch (e) { broke(e); }
  return r;
}
// When the card's dice have landed (Dice So Nice shows them first; the circle must not tell the result before the
// dice do): at once with no dice or no Dice So Nice, else at its "diceSoNiceRollComplete" for the card, or after max ms
function diceLanded(m, max = 4000) {
  const H = globalThis.Hooks;
  if (!m?.rolls?.length || !G()?.modules?.get?.("dice-so-nice")?.active || !H?.on) return Promise.resolve("now");
  return new Promise((resolve) => {
    let id = null;
    const t = setTimeout(() => { if (id !== null) H.off?.("diceSoNiceRollComplete", id); resolve("timeout"); }, max);
    id = H.on("diceSoNiceRollComplete", (mid) => { if (mid !== m.id) return; clearTimeout(t); H.off?.("diceSoNiceRollComplete", id); resolve("landed"); });
  });
}
// Once per card: when it is posted, or when it is changed in place and only then shows something (a Fortune point's
// +1 SL makes a failed cast a success on the same card; a reroll is a new card). A change has no dice to wait for.
const magicSeen = new Set();
function onMagicCard(m, { changed = false } = {}) {
  if (!isTableGM() || m?.type !== "test" || magicSeen.has(m.id)) return;
  const f = magicFacts(m);
  if (!f || (!f.cast && !f.miscast && !f.prayed && !f.wrath)) return;   // a failed cast or an unheard prayer: nothing
  magicSeen.add(m.id);
  f.lands = landsByCode(m, f);
  if (!f.targets.length) f.targets = targetsBefore(m, (id) => (id ? G()?.messages?.get?.(id) : null));
  const t0 = clock();
  preloadMagic(m, f);
  const began = (changed ? Promise.resolve() : diceLanded(m)).then(() => { playMagic(m, f, { t0 }); return clock(); });
  began.catch((e) => console.warn("Malus effects | magic", e));
  cardOf(m.id, began.catch(() => null));
}

// ---------------------------------------------------------------- #178 Build 3: a cast lands on its area (table GM)
// area.js says when a cast lands ("malusAreaLands", in the table's window): { what, sceneId, cardId, caster (a token's id), item,
// actor, shape, wall, targets: [ids], from (a chain's one before), pairs }; planLanding in area-looks.js says what plays. It never
// starts before its card's own effects have (the dice first), and what one cast does in turn (a chain, an arc) plays in turn.
const cards = new Map();   // a cast's card -> { began: when its effects started (a promise), next: when the next landing may start, line }
// The card's entry. began: a promise of when its effects started, or null to look the entry up: a card whose effects this window
// did not start (or no card) gets one that holds nothing back
function cardOf(id, began = null) {
  if (began === null && cards.has(id)) return cards.get(id);
  const c = { began: Promise.resolve(began), next: 0, line: Promise.resolve() };
  if (id) cards.set(id, c);
  if (cards.size > 40) cards.delete(cards.keys().next().value);
  return c;
}
const TURN = { area: 1500, leap: 850, arcs: 500, pass: 300 };   // ms before the next of the same cast
const CARD_WAIT = 6000;    // a card whose dice never land holds nothing back longer than this
function landsByCode(m, f) {
  if (!f.cast && !f.prayed) return false;
  try { return !!globalThis.MalusMagic?.areas?.lands?.(m.system?.test, casterOn(f, globalThis.canvas?.scene)); } catch { return false; }
}
// Who may see it and for whom it plays, then to every screen, as playMagic does for a card. -> kept on MalusEffects.plays
function playArea(kind, sceneId, planOf, { key = null, card = null, wait = 0, t0 = clock() } = {}) {
  const base = { at: Date.now(), key, kind, sceneId };
  if (!effectsOn()) return record({ ...base, skipped: "Effects on the map is off" });
  if (noSequencer(globalThis.Sequence)) return record({ ...base, skipped: "Sequencer is not active" });
  const scene = globalThis.canvas?.scene;
  if (!scene || scene.id !== sceneId) return record({ ...base, skipped: "this window shows another scene" });
  const { plan: got, refs } = planOf(scene), plan = wait > 0 ? got.map((p) => ({ ...p, delay: Math.round((p.delay ?? 0) + wait) })) : got;
  if (!plan.length) return record({ ...base, plan, skipped: "nothing to show" });
  const may = card ? viewers(card, G().users) : null, all = audience(G().users), mine = (ids) => ids.filter((id) => !may || may.includes(id));
  const who = mine(all.effects);
  if (!who.length) return record({ ...base, plan, skipped: "nobody who may see it shows effects" });
  const r = record({ ...base, plan, users: who.length, secret: !!may });
  const broke = (e) => { r.error = String(e?.message ?? e); console.warn("Malus effects | area", e); };
  try {
    const here = show({ key, sceneId, plan, refs, users: who, shake: mine(all.shake), sounds: mine(hearers(all)), grid: gridSize(scene), seed: newSeed() });
    r.startMs = Math.round(clock() - t0);
    r.here = here.skipped ?? "played";
    if (here.pushed?.length) r.pushed = here.pushed.length;
    if (here.error) broke(here.error);
    if (here.going) Promise.resolve(here.going).catch(broke);
  } catch (e) { broke(e); }
  return r;
}
// a token as the pure parts take it: its middle and its width, px
function standsAt(scene, id) {
  const d = id ? scene.tokens?.get?.(id) ?? null : null;
  return d ? { tokenId: d.id, hidden: !!d.hidden, ...centreOf(d), w: (Number(d.width) || 1) * gridSize(scene) } : { tokenId: null, hidden: false };
}
const landingPlan = (info) => (scene) => {
  const { item, actor } = info, prayer = item?.type === "prayer", talents = actor?.itemTypes?.talent ?? [];
  const on = info.what === "arcs" ? [...new Set((info.pairs ?? []).flat())] : info.targets ?? [];
  const e = { ...info, prayer, lore: prayer ? null : loreKey(castLore(String(item?.system?.lore?.value ?? ""), talents)), spell: spellFacts(item), god: prayer ? godOf(item?.system?.god?.value, talents) : "",
    per: perYard(scene), caster: standsAt(scene, info.caster), from: info.from ? standsAt(scene, info.from) : null, targets: on.map((id) => standsAt(scene, id)),
    pairs: (info.pairs ?? []).map((p) => p.map((id) => on.indexOf(id))) };
  const ref = (id) => (id ? { token: id } : null);
  return { plan: planLanding(e, DATA), refs: { caster: ref(info.caster), from: ref(info.from), ...Object.fromEntries(on.map((id, i) => [`target:${i}`, ref(id)])) } };
};
export function onLands(info) {
  if (!isTableGM() || !info?.sceneId) return null;
  const card = cardOf(info.cardId ?? null), t0 = clock();
  card.line = card.line.then(async () => {
    const began = await Promise.race([card.began, new Promise((r) => setTimeout(() => r(null), CARD_WAIT))]);
    const now = clock(), at = Math.max(now, card.next, began === null ? 0 : began + (info.what === "arcs" ? 2 * AFTER : AFTER));
    const r = playArea("area", info.sceneId, landingPlan(info), { key: info.cardId ?? null, card: info.cardId ? G()?.messages?.get?.(info.cardId) ?? null : null, wait: at - now, t0 });
    r.what = info.what;
    if (!r.skipped) card.next = at + (TURN[info.what] ?? 0);
    return r;
  }).catch((e) => console.warn("Malus effects | area", e));
  return card.line;
}
// A creature's or a gun's area ("malusAreaBlow": the fight's own code, #178 Build 2, sends it): { kind: "breath" | "vomit" | "howl" | "spread" | "whirlwind" |
// "blood", sceneId, from (a token's id), to: {x, y} px, r (yards), type (a Breath's own word), targets: [ids], item (its name),
// weapon (a weapon's facts, itemFacts: its shot or swing is heard, #174) }
export function onBlow(info) {
  if (!isTableGM() || !info?.sceneId) return null;
  const targets = info.targets ?? [];
  return playArea("area blow", info.sceneId, (scene) => ({
    plan: addBlowSound(planBlow({ ...info, per: perYard(scene), from: standsAt(scene, info.from), targets: targets.map((id) => standsAt(scene, id)) }, DATA), info.weapon, { hand: info.weapon ? pickAttack(info.weapon) : null }),
    refs: { from: info.from ? { token: info.from } : null, ...Object.fromEntries(targets.map((id, i) => [`target:${i}`, { token: id }])) } }));
}

// ---------------------------------------------------------------- #178 Build 3: the loop inside a ring that stands (every window)
// A ring is a Region every window can read (area-lasting.js), so each one keeps its own loops, for its own user, and sends
// nothing on: temporary, so Sequencer writes none into the world, and none can be left there. One started is ours until the map
// is drawn again or Sequencer starts afresh (looping); a ring that moved or went, the world's switch and this screen's own switch
// end it. A ring just made waits for its burst (held), however often it is changed meanwhile.
const looping = new Map(), leaving = new Map();   // a loop's name -> when this window started it; ended it (it fades a moment longer)
const held = new Map();   // a new ring's Region id -> no loop before this
let loopScene = null;
const LOOP_SETTLES = 15000, LOOP_FADES = 1500, BURST_FIRST = 2500;
const loopsOn = (scene) => { try { return (globalThis.Sequencer?.EffectManager?.getEffects?.({ sceneId: scene.id }) ?? []).map((e) => String(e?.data?.name ?? e?.name ?? "")).filter((n) => n.startsWith(LOOP_PRE)); } catch { return []; } };
export function syncLoops() {
  const scene = globalThis.canvas?.scene, EM = globalThis.Sequencer?.EffectManager, me = G()?.user;
  if (!scene || !me || !EM || noSequencer(globalThis.Sequence)) return { skipped: "no scene or no Sequencer" };
  if (loopScene !== scene.id) { looping.clear(); loopScene = scene.id; }
  const want = new Map(), out = { start: [], end: [] }, now = Date.now();
  for (const [id, until] of held) if (until <= now) held.delete(id);
  if (held.size) loopsSoon(Math.min(...held.values()) - now);
  if (effectsOn() && setting("effectsMine", true) !== false && canPlay(me, createLevel()))
    for (const { region, rec } of areasOn(scene)) {
      if (held.has(region.id)) continue;
      const p = loopFor(region.id, rec, { per: perYard(scene), lore: loopLore(rec.lore, loreKey), filters: DATA.FILTERS });
      if (p) want.set(p.name, p);
    }
  const live = loopsOn(scene);
  for (const [n, at] of looping) if (!live.includes(n) && Date.now() - at > LOOP_SETTLES) looping.delete(n);   // gone by another hand: again
  for (const name of new Set([...looping.keys(), ...live])) {
    if (want.has(name)) continue;
    looping.delete(name);
    if (Date.now() - (leaving.get(name) ?? 0) < LOOP_FADES) continue;
    leaving.set(name, Date.now()); out.end.push(name);
    try { Promise.resolve(EM.endEffects({ name, sceneId: scene.id }, false)).catch(() => {}); } catch (e) { console.warn("Malus effects | a ring's loop", e); }
  }
  for (const [name, p] of want) {
    if (looping.has(name)) continue;
    if (live.includes(name)) { if (leaving.has(name)) loopsSoon(LOOP_FADES); else looping.set(name, Date.now()); continue; }
    leaving.delete(name);
    looping.set(name, Date.now()); out.start.push(name);
    try { Promise.resolve(build([p], { Sequence: globalThis.Sequence, users: [me.id] }).play()).catch((e) => console.warn("Malus effects | a ring's loop", e)); }
    catch (e) { looping.delete(name); console.warn("Malus effects | a ring's loop", e); }
  }
  S.looped = { at: Date.now(), scene: scene.id, on: [...want.keys()], ...out };
  return out;
}
let loopTimer = null;
function loopsSoon(ms = 100) {
  clearTimeout(loopTimer);
  loopTimer = setTimeout(() => { try { syncLoops(); } catch (e) { console.warn("Malus effects | a ring's loop", e); } }, ms);
}

// ---------------------------------------------------------------- Build 2: Ablaze (table GM)
const burning = (actor) => { try { return !!(actor?.hasCondition?.("ablaze") || actor?.statuses?.has?.("ablaze")); } catch { return false; } };
const flamesOn = (scene) => {
  try { return (globalThis.Sequencer?.EffectManager?.getEffects?.({ sceneId: scene.id }) ?? []).map((e) => String(e?.data?.name ?? e?.name ?? "")).filter((n) => n.startsWith(DATA.ABLAZE.prefix)); }
  catch { return []; }
};
// Sequencer keeps a kept effect and puts it back on the canvas a while after a load: a flame not back yet still
// burns, so a load never lights a second one. Where it keeps them: its own database (a journal entry,
// "sequencerDatabase": flags.sequencer.effects, keyed by the document's uuid with "-" for ".", a list of [id, data]
// pairs; the PC step found nothing on the token itself, 2026-11-27), or the document's own flags (Sequencer before it).
// docs: the scene and its tokens; db: the database's flags.sequencer.effects. The flame names, once each.
export const SEQUENCER_DB = "sequencerDatabase";
export function keptFlames(docs, { db = null, data = DATA } = {}) {
  const pre = data.ABLAZE.prefix, out = new Set();
  const take = (list) => {
    for (const e of Array.isArray(list) ? list : list && typeof list === "object" ? Object.values(list) : []) {
      const n = String((Array.isArray(e) ? e[1] : e)?.name ?? "");
      if (n.startsWith(pre)) out.add(n);
    }
  };
  for (const doc of docs ?? []) {
    take(doc?.flags?.sequencer?.effects);
    const uuid = typeof doc?.uuid === "string" ? doc.uuid : null;
    if (db && uuid) { take(db[uuid.replaceAll(".", "-")]); take(db[uuid]); }
  }
  return [...out];
}
// The kept flames count only until Sequencer says it has put them back ("sequencerEffectManagerReady"), or for 15 s
// after a load or a scene drawn: after that the canvas is the truth (an ended flame may still sit in the database a
// moment, and must not stop a new one)
let keptUntil = Date.now() + 15000;
const sequencerDb = () => { try { return G()?.journal?.getName?.(SEQUENCER_DB)?.flags?.sequencer?.effects ?? null; } catch { return null; } };
const starting = new Map();   // flame name -> when this window started it (Sequencer shows it a moment later)
let flameWho = null;          // the users the burning flames were started for
let lateTries = 0;
const START_WAIT = 4000, STARTING_MS = 15000;
async function shownSoon(scene, name) {
  const end = clock() + START_WAIT;
  while (clock() < end) {
    if (flamesOn(scene).includes(name)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}
// Make the flames on this window's scene what its tokens say: one on each visible token that is Ablaze, none on
// any other, each for the users who show effects. Answers { start: [token ids], end: [effect names] } (or
// { skipped }). One sync at a time: a change while one runs runs it once more after, so two never read the same
// flames and both start one. A flame's play() is never awaited (a kept effect's may settle only when it ends); the
// sync waits until Sequencer shows it, 4 seconds at most, and looks again a little later when it has not.
let syncing = null, syncAgain = false;
export function syncAblaze() {
  if (syncing) { syncAgain = true; return syncing; }
  syncing = (async () => {
    const out = { start: [], end: [] };
    try {
      do {
        syncAgain = false;
        const ch = await syncOnce();
        if (ch.skipped) return ch;
        for (const k of ["start", "end"]) out[k] = [...new Set([...out[k], ...ch[k]])];
      } while (syncAgain);
      return out;
    } finally { syncing = null; }
  })();
  return syncing;
}
async function syncOnce() {
  const scene = globalThis.canvas?.scene, EM = globalThis.Sequencer?.EffectManager, Seq = globalThis.Sequence;
  if (!scene || !EM || typeof Seq !== "function") return { skipped: "no scene or no Sequencer" };
  const all = scene.tokens?.contents ?? [];
  const toks = all.map((t) => ({ id: t.id, hidden: !!t.hidden, burning: burning(t.actor) }));
  const who = audience(G().users).effects, key = who.join(",");
  const live = flamesOn(scene);
  for (const [n, t] of starting) if (live.includes(n) || Date.now() - t > STARTING_MS) starting.delete(n);
  const kept = Date.now() < keptUntil ? keptFlames([scene, ...all], { db: sequencerDb() }) : [];
  const burningNow = [...new Set([...live, ...kept, ...starting.keys()])];
  // a user's own switch changed since the flames were started: each one again, for those who show effects now
  const restart = flameWho !== null && flameWho !== key && burningNow.length > 0;
  const ch = ablazeChanges(toks, restart ? [] : burningNow, { on: effectsOn() });
  if (restart) ch.end = burningNow;
  let late = false;
  for (const name of ch.end) {
    starting.delete(name);
    if (!live.includes(name)) late = true;   // not on the canvas yet: ended once it is
    try { await EM.endEffects({ name, sceneId: scene.id }); } catch (e) { console.warn("Malus effects | Ablaze end", e); }
  }
  for (const id of ch.start) {
    const obj = scene.tokens.get(id)?.object;
    if (!obj || !who.length) continue;
    const name = flameName(id);
    try {
      const going = build([{ part: "flame", file: DATA.ABLAZE.file, at: "token", persist: true, name }], { Sequence: Seq, tokens: { token: obj }, users: who }).play();
      Promise.resolve(going).catch((e) => console.warn("Malus effects | Ablaze", e));
      starting.set(name, Date.now());
      if (!(await shownSoon(scene, name))) late = true;
    } catch (e) { console.warn("Malus effects | Ablaze", e); }
  }
  flameWho = key;
  lateTries = late ? lateTries + 1 : 0;
  if (late && lateTries <= 5) ablazeSoon(3000);
  S.ablaze = { at: Date.now(), scene: scene.id, ...ch, ...(restart ? { restart: true } : {}), ...(late ? { late: true } : {}) };
  return ch;
}
let ablazeTimer = null;
function ablazeSoon(ms = 150) {
  if (!isTableGM()) return;
  clearTimeout(ablazeTimer);
  ablazeTimer = setTimeout(() => { syncAblaze().catch((e) => console.warn("Malus effects | Ablaze", e)); }, ms);
}
const ablazeEffect = (e) => { try { return !!(e?.statuses?.has?.("ablaze") || /\bablaze\b/i.test(String(e?.name ?? ""))); } catch { return false; } };

// A GM's screen shows a faded, grey copy of an effect played for other users (Sequencer's own rule, which a player's
// screen does not have). A GM whose own switch is off is left out of a flame's users like anyone else: hide the copy
// on that screen. Only the flames come here from another window (the rest each screen plays for itself).
export function hideNotMine(e, me = G()?.user) {
  const d = e?.data;
  if (!me?.isGM || d?.moduleName !== MOD || !Array.isArray(d.users) || !d.users.length || d.users.includes(me.id)) return false;
  e.visible = false;
  return true;
}

// ---------------------------------------------------------------- Psychology (#91): a Terror's start (table GM)
// The effect on the creature's token. Every effects rule holds: nothing at a hidden token, each player's own switch,
// walls and darkness hide it, no shake, nothing waits for it. -> what it did, kept on MalusEffects.plays.
export function terrorHere(td) {
  const base = { at: Date.now(), key: `terror:${td?.id ?? ""}`, kind: "terror", sceneId: td?.parent?.id ?? null };
  if (!effectsOn()) return record({ ...base, skipped: "Effects on the map is off" });
  if (noSequencer(globalThis.Sequence)) return record({ ...base, skipped: "Sequencer is not active" });
  if (!td || td.hidden) return record({ ...base, skipped: "the token is hidden" });
  const scene = globalThis.canvas?.scene;
  if (!scene || scene.id !== td.parent?.id) return record({ ...base, skipped: "this window shows another scene" });
  const who = audience(G().users).effects;
  if (!who.length) return record({ ...base, skipped: "every user has effects off" });
  const plan = planTerror();
  const r = record({ ...base, plan, users: who.length });
  try {
    const here = show({ key: base.key, sceneId: scene.id, plan, refs: { at: tokenRef(td) }, users: who, shake: [],
      grid: Number(scene.grid?.size ?? scene.dimensions?.size ?? 100), seed: newSeed() });
    r.here = here.skipped ?? "played";
    if (here.going) Promise.resolve(here.going).catch((e) => { r.error = String(e?.message ?? e); });
  } catch (e) { r.error = String(e?.message ?? e); }
  return r;
}
// The sting: one short sound, once, on top of whatever plays; it touches no playlist. Each window plays its own copy
// through Foundry's own sound (that player's volume), and a player's all-effects switch silences it.
let stingFile;                               // undefined: not looked for yet; null: none of the files is on this PC
async function stingSrc(data = DATA) {
  if (stingFile !== undefined) return stingFile;
  stingFile = null;
  for (const src of data.TERROR.stings) {
    try { const r = await fetch(src, { method: "HEAD" }); if (r.ok) { stingFile = src; break; } } catch {}
  }
  return stingFile;
}
function stingHere(msg) {
  const me = G()?.user?.id;
  const out = (r) => { S.stings = [...(S.stings ?? []), { at: Date.now(), src: msg?.src ?? null, ...r }].slice(-20); return r; };
  if (!me || !(msg?.users ?? []).includes(me)) return out({ skipped: "not for this user" });
  if (setting("effectsMine", true) === false) return out({ skipped: "this screen's own switch is off" });
  if (S.mute) return out({ skipped: "muted for a test" });
  try {
    const H = globalThis.foundry?.audio?.AudioHelper ?? globalThis.AudioHelper;
    H?.play({ src: msg.src, volume: Number(msg.volume) || 0.6, autoplay: true, loop: false, channel: "environment" }, false);
    return out({ played: true });
  } catch (e) { return out({ skipped: "the sound did not play", error: String(e?.message ?? e) }); }
}
export async function stingNow(scene) {
  const base = { at: Date.now(), key: "terror:sting", kind: "sting", sceneId: scene?.id ?? null };
  if (!effectsOn()) return record({ ...base, skipped: "Effects on the map is off" });
  const src = await stingSrc();
  if (!src) return record({ ...base, skipped: "no sting file on this PC" });
  const who = audience(G().users).effects;
  if (!who.length) return record({ ...base, skipped: "every user has effects off" });
  const msg = { src, volume: DATA.TERROR.volume, users: who, from: G()?.user?.id ?? null };
  try { G()?.socket?.emit?.(CHANNEL, { effectsSting: msg }); } catch (e) { console.warn("Malus effects | the sting", e); }
  const here = stingHere(msg);
  return record({ ...base, src, users: who.length, here: here.skipped ?? "played" });
}

// ---------------------------------------------------------------- Build 2: the DM's named effects (table GM)
// One line back: what played where, or why nothing did (the Do lines read "Refused", "no ..." and "FAILED" as failures)
export async function namedHere({ name, at, to } = {}) {
  const got = planNamed({ name, at, to });
  if (got.error === "unknown") return `no effect called "${name ?? ""}". Effects: ${got.list.join(", ")}`;
  if (got.error === "where") return `effect needs at: a token's name, or "x,y" in yards from the map's top-left`;
  if (!effectsOn()) return `Refused: effects on the map are switched off in this world (Malus Narrator setting "Effects on the map")`;
  const Seq = globalThis.Sequence;
  if (noSequencer(Seq)) return "FAILED: Sequencer is not active";
  const scene = globalThis.canvas?.scene, active = G()?.scenes?.active;
  if (!scene) return "FAILED: the table's window shows no scene";
  if (active && active.id !== scene.id) return `Refused: this window shows ${scene.name}, the players are on ${active.name}: nothing played`;
  const place = (ref) => {
    const yd = spotOf(ref);
    if (yd) return { ref: yardsToCanvas(yd, { ...scene.dimensions, distance: scene.grid?.distance ?? scene.dimensions?.distance }), label: `${yd.x}, ${yd.y} yards` };
    const all = scene.tokens?.contents ?? [];
    const t = tokenNamed(all, String(ref));
    const same = all.filter((x) => normName(x.name) === normName(ref)).length;
    if (!t && same > 1) return { why: `no single token "${ref}" on ${scene.name}: ${same} have that name (give the token's own name, or a spot)` };
    if (!t) return { why: `no token "${ref}" on ${scene.name} (a spot is "x,y" in yards from the map's top-left)` };
    if (t.hidden) return { why: `Refused: "${t.name}" is hidden: reveal it first, or give a spot` };
    if (!t.object) return { why: `FAILED: "${t.name}" is not drawn in the table's window` };
    return { ref: tokenRef(t), label: t.name };
  };
  const A = place(at);
  if (A.why) return A.why;
  const B = to != null && to !== "" ? place(to) : null;
  if (B?.why) return B.why;
  const who = audience(G().users).effects;
  const base = { at: Date.now(), key: `named:${got.name}`, kind: "named", sceneId: scene.id, plan: got.plan, users: who.length };
  if (!who.length) { record({ ...base, skipped: "every user has effects off" }); return `${got.name}: every user has effects off, nothing played`; }
  const r = record(base);
  try {
    const here = show({ key: base.key, sceneId: scene.id, plan: got.plan, refs: { at: A.ref, ...(B ? { to: B.ref } : {}) }, users: who, shake: [],
      grid: Number(scene.grid?.size ?? scene.dimensions?.size ?? 100), seed: newSeed() });
    r.here = here.skipped ?? "played";
    if (here.pushed?.length) r.pushed = here.pushed.length;
    if (here.error) r.error = String(here.error?.message ?? here.error);
    if (here.going) Promise.resolve(here.going).catch((e) => { r.error = String(e?.message ?? e); });
  } catch (e) { r.error = String(e?.message ?? e); return `FAILED: ${got.name} did not play (${r.error})`; }
  return `${got.name} ${got.plan[0].from ? "from" : "at"} ${A.label}${B ? `${got.plan[0].from ? " to" : ", turned to"} ${B.label}` : ""}: shown to ${who.length} user${who.length === 1 ? "" : "s"}`;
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
const preload = (actors) => preloadFiles(() => filesFor(actors));
// A spell's animations go to every screen while its dice still roll, so that a missile does not start late
function preloadMagic(m, f) {
  if (!effectsOn()) return;
  preloadFiles(() => {
    const scene = globalThis.canvas?.scene, c = casterOn(f, scene);
    if (!scene || !c) return [];
    const { plan, lore, spell, god } = magicPlan(f, scene, c);
    const look = f.lands ? landingLook(loreKey(lore), spell ?? spellFacts(m.system?.test?.item), { prayer: f.kind === "prayer", god: god ?? "", hit: DATA.PRAYER.hit }) : null;   // what comes when it lands, too
    return [...new Set([...plan, ...(look ? [...look.shots, ...look.areas, ...look.marks] : [])].map((p) => p.file))];
  });
}
function preloadFiles(list) {
  try {
    const fresh = list().filter((f) => !preloaded.has(f));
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
    audience: audience(G().users), plays: S.plays, last: S.last,
    flames: globalThis.canvas?.scene ? flamesOn(globalThis.canvas.scene) : [], ablaze: S.ablaze ?? null,
    loops: globalThis.canvas?.scene ? loopsOn(globalThis.canvas.scene) : [],
    page: { visibility: globalThis.document?.visibilityState ?? null, focus: globalThis.document?.hasFocus?.() ?? null } }),
  reset: () => { S.plays = []; S.last = null; return true; },
  play: (info) => play(info),
  named: (args) => namedHere(args ?? {}),
  ablaze: () => syncAblaze(),     // what the load does, for the PC test (a flame left behind ends)
  blow: (info) => onBlow(info),   // a creature's area with no fight behind it, for the PC test (test-magic.mjs)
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

// every sound file: is it on this PC, and does it decode (the PC test, in the hidden login; nothing is played)
export async function decodeSounds() {
  return Promise.all(Object.keys(SOUNDS).map((sound) => loadSound(sound).then((s) => ({ sound, ok: true, seconds: Math.round(Number(s.duration) * 10) / 10 }), (e) => ({ sound, ok: false, why: String(e?.message ?? e) }))));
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
    if (msg?.effectsSting && G().users?.get?.(msg.effectsSting.from)?.isGM) { try { stingHere(msg.effectsSting); } catch (e) { console.warn("Malus effects | the sting", e); } }
    if (msg?.effectsShow && G().users?.get?.(msg.effectsShow.from)?.isGM) {   // the engine's effect, played on this screen for this user
      try { const r = showHere(msg.effectsShow); if (r.going) Promise.resolve(r.going).catch((e) => console.warn("Malus effects | show", e)); }
      catch (e) { console.warn("Malus effects | show", e); }
    }
    if (msg?.effectsTest) onAsk(msg.effectsTest);
    if (msg?.effectsTestReply?.to === G().user.id) asked.get(msg.effectsTestReply.id)?.(msg.effectsTestReply);
  });
  // Build 2: a spell or prayer card, once its dice have landed; a flame on every token that is Ablaze
  H.on("createChatMessage", (m) => { try { onMagicCard(m); } catch (e) { console.warn("Malus effects | magic", e); } });
  H.on("updateChatMessage", (m) => { try { onMagicCard(m, { changed: true }); } catch (e) { console.warn("Malus effects | magic", e); } });
  // #178 Build 3: a cast lands on its area, a creature's or a gun's area, the loop inside each ring that stands (every window)
  H.on("malusAreaLands", (info) => { try { onLands(info); } catch (e) { console.warn("Malus effects | area", e); } });
  H.on("malusAreaBlow", (info) => { try { onBlow(info); } catch (e) { console.warn("Malus effects | area", e); } });
  for (const ev of ["createRegion", "updateRegion", "deleteRegion"]) H.on(ev, (r) => {
    if (r?.flags?.[MOD]?.area === undefined || r.parent?.id !== globalThis.canvas?.scene?.id) return;
    if (ev === "createRegion") held.set(r.id, Date.now() + BURST_FIRST);
    loopsSoon();
  });
  for (const ev of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) H.on(ev, (e) => { if (ablazeEffect(e)) ablazeSoon(); });
  H.on("updateToken", (t, ch) => { if (ch && ("hidden" in ch || "actorId" in ch)) ablazeSoon(); });
  H.on("updateUser", (u, ch) => { if (ch?.flags?.[MOD]?.effects !== undefined) ablazeSoon(); });   // a player's own switch
  for (const ev of ["createToken", "deleteToken", "deleteCombat"]) H.on(ev, () => ablazeSoon());
  H.on("canvasReady", () => { keptUntil = Date.now() + 15000; ablazeSoon(1500); looping.clear(); loopsSoon(1500); });   // Sequencer puts its kept effects back on the scene as it loads
  H.on("sequencerEffectManagerReady", () => { keptUntil = 0; ablazeSoon(500); looping.clear(); loopsSoon(500); });     // and says when it has; it knows nothing of a loop started before
  for (const ev of ["createSequencerEffect", "updateSequencerEffect"]) H.on(ev, (e) => { try { hideNotMine(e); } catch {} });   // a GM's own switch, on the flames
  keptUntil = Date.now() + 15000;
  loopsSoon(1500);
  onStart(() => ablazeSoon(500));                // so none is left burning after a crash or a reload: once this window is the table (#135)
  onStart(() => { if (isTableGM() && effectsOn() && G().modules?.get?.("autoanimations")?.active)
    console.warn("Malus effects | Automated Animations is on as well as Effects on the map: an attack can show twice. Switch one off."); });
  // for the PC step's test: what played, and the parts; named() is the DM Tools macro's "effect" (any GM's window:
  // it plays from the table GM's, which shows the players' scene)
  globalThis.MalusEffects = Object.assign(S, { play: (i) => play(i), names: () => databaseNames(), plan: planFor, pick: pickAttack,
    files: filesFor, audience: () => audience(G().users), ask, tableGM: isTableGM, on: effectsOn,
    decodeSounds, soundsOn, magic: planMagic, facts: magicFacts, effects: () => Object.keys(DATA.NAMED),
    terror: terrorHere, sting: stingNow, planTerror,
    named: (args) => ask("named", args ?? {}).catch((e) => `FAILED: ${e?.message ?? e}`) });
  console.log("Malus effects | ready");
}
