// Malus Narrator: Do lines, the DM's small changes made by code (2026-11-25, brief project-files/briefs/do-lines.md,
// Build 1, issue #56). The DM writes "> Do: <form> ..." in a reply; the bridge cuts the line out before anything is
// shown, spoken or kept (panel\do_lines.py checks its shape and the registry dm-kit\hand\do.json), and sends the
// lines of one piece of the reply as one chore of kind "do". hand.js runs it here, on the table GM's window (else the
// Claude login), line by line in order, and answers one result per line:
//   "ok", "ok: <an id or a fact the DM needs>", "failed: <why>" or "refused: <why>".
// The forms:
//   condition {token, condition, value, off}   the WFRP4e system's own addCondition / removeCondition on the actor
//   hide | show {token}                          the Scene Maker's reveal (numbering and token looks stay there)
//   door {door, state}                           the wall's door state, by the DM Helper's door label or the wall id
//   light {light, on}                            a map light's hidden (a light someone carries is the Scene Maker's)
//   sheet {actor, field, value | by}             one update of system.status.<field>.value
//   xp {actor, amount, reason, award?}           the total and the log entry in one update (never the total alone: a
//                                                reason box would open in the Gamemaster's window and hang); award:
//                                                a row Dustin approved on the XP card (#97), marked for awards.js
//   macro {macro, action, args}                  the same macro entry the DM's execute-macro uses, with space added
//   npc | move {text}                            the DM's "> NPC:" and "> Move:" lines (issue #24): npc.js's runLine
//                                                (MalusNPC) reads and does them; a move walks by the Scene Maker's move
//   ping {target, pull}                          Foundry's own map ping (canvas.ping, as a long click) on a token, a
//                                                door or a light of the players' map, seen by everyone on that map;
//                                                pull also slides their view there. Never a hidden token or a closed
//                                                secret door; one ping a chore (Dustin 2026-11-26, his four "recc")
//   round {op: start | add | next | end, why?, token?, n?}   the round counter outside a fight (issue #75 Build 2):
//                                                rounds.js (MalusRounds) runs it in the active GM's window
//   engaged {a, b?, off?}                        the DM's ruling on who is Engaged (issue #85): engaged.js writes the
//                                                pair into the fight's record, or takes A's pairs (or one pair) out,
//                                                and answers who is Engaged with whom afterwards
//   luck {who, how: reroll|sl|act}               nemesis Fortune (#98 B2): a leader spends one of his Fortune points on his latest
//                                                test or to choose when he acts (nemesis.js luck); {pass: true} is code's own, it
//                                                lets a held hit land when the reply had no luck line
//   owed {op: drop, actor, test?}                the test engine (issue #90): an owed test that no longer applies is taken off,
//                                               or a player's cast not yet applied, by its spell's name (magic-pc.js, #93)
//                                                the list (tests.js MalusTests.line); the answer says what was dropped
//   extended {op: drop, actor, name?}            an Extended Test the DM ends (#90 Build 2): the sheet's item of that name
//                                                goes (tests.js MalusTests.extendedLine); no name: the only one there is
//   fear {op: start | hold | free, kind, rating, source, on?, difficulty, modifier}
//                                                Psychology (issue #91): a Fear or a Terror started by the DM outside a
//                                                fight, or a creature's held back or let go (psych.js MalusPsych.line)
//   options {actor, deadly}                      the spend reminders (issue #99): that PC's player is shown the full
//                                                options note for the PC's last failed test (options.js MalusOptions.mark;
//                                                deadly adds Fate); the answer says what was shown, or nothing is held
//   mutate {actor, other?, kind?, choice?}       fallen to Chaos (#82): that PC's player gets the mutation card (fallen.js
//                                                MalusFallen.line); the roll and the choice are the player's alone
//                                                a fallen PC's NPC sheet with kind: its own later mutation, the
//                                                book's table rolled hidden, no card (Build 2)
//   fall {actor}                                 the handover of a PC who fell (MalusFallen.fall): refused unless its own
//                                                player took the mutation that breaks a limit and the sheet still does
//   influence {on, why?}                         Malignant Influence on the players' map (magic #93): magic.js sets or clears
//                                                its flag, and code ticks the system's box on every cast and channel there
//   casting | praying {kind, who | here, off?, tens?, sl?, lore?, none?, for?, why?}   a standing modifier (magic #93
//                                                Build 2a): on a character's sheet as an effect, or on the players' map,
//                                                counted in every cast, channel (casting) or prayer (praying) there
//   interrupt {who, why}, vent {who}             held power (#93 Build 2a): the Hard Cool Test to keep it; let go (a PC
//                                                only on their player's word)
//   dispel {who, on}                             whether code dispels the spells cast at that NPC (#93 Build 2b,
//                                                magic-dispel.js); a PC refused (their player picks)
//   area {op: end | move, who, spell?, to?, dispelled?}   a spell's area that stands on the players' map (#178,
//                                                area.js): ended, or moved by its caster's will (a PC's: their player's click)
//   breath {who, type}                           what sort of Breath a player's spell is: fire, cold ... (#178 Build 2)
//   whirlwind {who}                              which of those Engaged opposes a player's Whirlwind of Death (#178 Build 2,
//                                                fight-whirl.js)
//   summon {op: end | animal | done | order | bodies | rites | raise | longer | send, who, spell?, creature?, order?, n?, bones?,
//                                                at?, dispelled?}   what a spell called up (#176, summon.js)
//   disease {actor, disease, op, skill?, difficulty?, by?}   an illness (issue #94 Build 2): op add puts the owned compendium's
//                                                disease item on the sheet, test gives the resist test first (a PC's owed, a
//                                                fail adds it), days changes what is left, cured ends it (sick.js diseaseLine)
//   corruption {strength, skill, who, source}    Corruption (issue #92): each PC named (everyone: each PC's token on the
//                                                players' map) gets the system's own Corruption test in their player's
//                                                window, owed until rolled (corruption.js MalusCorruption.line); NPCs refused
//   drink {who, what, strength} | {who, op: sober}   a drink, on the player's word (drunk mode #182, drunk.js
//                                                MalusDrunk.line): each one named (a token on the players' map, else a sheet)
//                                                owes a Consume Alcohol Test in their player's window, an NPC's is rolled;
//                                                sober: what is left of it comes off, a mistake put right
//   grudge {op: meet, actor, culprit, difficulty} | {op: tonight} | {op: legacy, actor, heir}   a dwarf's Book of Grudges
//                                                (grudges.js MalusGrudges.line): the Cool Test on meeting a culprit, owed in
//                                                the player's window; "Tonight's Grudges" opened for each keeper; the XP a
//                                                dead dwarf leaves worked out (nothing given: the DM writes the xp line)
//   coin {actors, bp, reason}                    coin a PC earned onto the sheet (issue #95, shop.js MalusShop.coin): the
//                                                system's own credit, a whisper to that player; every named actor must be a
//                                                PC of the line's space first, or nothing is added. Never a minus (the
//                                                bridge refuses it): coin leaves a sheet only by its player's own Pay
//   mount {rider, mount} | dismount {rider}      an NPC rider and its mount (mounts #111): mount.js (MalusMount.line) links
//                                                them, seats the rider on the mount's corner (the pair then moves as one)
//                                                or sets it down beside; a PC is refused (Rule Zero), and so is a
//                                                player's animal as the NPC's mount; a skycraft for the mount puts the NPC
//                                                aboard it (sky.js, mounts #111 Build 3), dismount from a landed one
//   falls {token, yards | all}                   how far a flier that can no longer fly drops (#214, flight-fall.js): the
//                                                pair comes down; only the ground hurts, and a PC's harm waits for their player
//   rails {token}   a Mining Carriage a Critical took off its rails is back on them (#214 Build 2, sky.js)
//   steed {pc, creature, name?, war?, how} | {pc, undo}   a mount won in the story made a PC's own (#214, mount-steed.js),
//                                                from a creature on the map or an owned sheet; undo bins the newest
//   hitch {animal, vehicle} | unhitch {animal}   the DM's own animal into a cart's, wagon's or coach's harness, or out of
//                                                it (driven vehicles #131, vehicle.js MalusVehicle.line); hitch
//                                                refuses a player's animal (Rule Zero: its player hitches it by the
//                                                panel), unhitch lets any out (a harness cut in a fight)
//   inhand {vehicle}                             "in hand <vehicle>": a runaway cart, wagon or coach under control again by
//                                                the DM's own test (#131 Build 2, vehicle-wreck.js line)
//   crash {vehicle}                              "crash <vehicle>": a runaway strikes something the map does not show, or its
//                                                Rounds ran out with no fight on: Damaged at a walk, a Crash if faster.
//                                                An airship or a War Balloon in the air: lost height brought her against
//                                                the ground, everyone aboard Dexterity or overboard (#148 Build 2, air-fight.js)
//   advantage {token, by | value}                a fighter's Advantage, by the system's own setAdvantage (issue #86): +N or
//                                                -N changes it, a number sets it; only in a fight on the players' map
//                                                and only for a token in it; the answer is the fact "<name> has N"
//   fate {actor, how: another day | missed | undo, spent?}   a Fate point spent to live, by the option its player chose
//                                                (issue #138, fate.js MalusFate.line): another day takes the PC off the
//                                                tracker and out of the encounter; undo takes a mistake back
//   yards {token, sprint | by | again}           a PC's movement in a fight (issue #115, move-limit.js): a sprint's Run + SL
//                                                yards more this Round, N yards a ruling gives, or the count started
//                                                again; refused for an NPC and outside a fight; the answer is a fact
// Refused here, where Foundry must be asked (the bridge refuses the rest before a line comes): a player's token (and
// its sandbox copy) is never hidden or shown by a line (a Condition a rule gives a PC is fine); a line touches only its own space (a
// sandbox line the sandbox's scenes and copies, a campaign line never them); nothing while the players' map is in the
// other space. No form moves a token (but mount and dismount seat an NPC on its mount or beside it, hitch puts an animal in its place in the team, falls lowers a flier, and steed puts a PC's new mount beside them), deletes anything or touches Wounds, a characteristic, a skill, an item or a
// stat block. Campaign-neutral: no scene, actor or plot name in this file.
import { sceneSpace, isSandboxActor } from "./space.js";
import { isFight } from "./rounds-engine.js";
import { advantageAfter } from "./advantage-engine.js";
import { OWED_NONE } from "./tests-engine.js";

// ---------- pure parts (tools/test/do.test.mjs) ----------
export const DOOR_STATES = { closed: 0, open: 1, locked: 2 };   // CONST.WALL_DOOR_STATES (the probe checks them)
// Engaged is the system's marker of the fight's record, kept by code (#85): never set as a Condition
export const ENGAGED_IS_CODES = 'Engaged is not a Condition to give: code keeps it from the fight\'s record (a melee attack this Round or last, still in reach). To rule on it write "> Do: engaged <A> with <B>" or "> Do: not engaged <A>" ("not engaged <A> with <B>" for one pair)';
export const SHEET_FIELDS = ["fortune", "fate", "resolve", "resilience", "corruption", "sin"];
const CHARACTER_ONLY = new Set(["fortune", "fate", "resolve", "resilience"]);
const lc = (s) => String(s ?? "").trim().toLowerCase();
// A name as code compares it: case, bold, quotes, a leading "the" and stray marks ignored.
export const normName = (s) => lc(s).replace(/[*_`"“”']/g, "").replace(/^the\s+/, "").replace(/[^\p{L}\p{N} ]/gu, " ")
  .replace(/\s+/g, " ").trim();
const list = (names, n = 12) => {
  const all = [...new Set(names.filter(Boolean))];
  return all.length ? all.slice(0, n).join(", ") + (all.length > n ? `, and ${all.length - n} more` : "") : "none";
};

// The one thing a name means among `things` ({id, name}): its id, an exact name, else the one name that starts with
// it ("Mina" is Mina Rider, never Mina's Pegasus). {hit} or {error} that lists the candidates.
export function pick(things, name, what, where) {
  const all = [...(things ?? [])].filter(Boolean);
  const byId = all.find((t) => t.id === String(name ?? "").trim());
  if (byId) return { hit: byId };
  const n = normName(name);
  if (!n) return { error: `the line names no ${what}` };
  const exact = all.filter((t) => normName(t.name) === n);
  const hers = (t) => lc(t.name).replace(/\u2019/g, "'").replace(/^the\s+/, "").startsWith(`${n}'s `);
  const hits = exact.length ? exact : all.filter((t) => normName(t.name).startsWith(n) && !hers(t));
  if (hits.length === 1) return { hit: hits[0] };
  if (hits.length > 1) {
    return { error: `${hits.length} ${what}s answer to "${name}"${where}: ${list(hits.map((t) => `${t.name} (${t.id})`))}; ` +
      "name one of them exactly, or give its id" };
  }
  return { error: `no ${what} "${name}"${where}` };
}

// A macro's answer in words -> a result. A failure is an answer that starts as the kit's macros' failures do (read
// from dm-helper.js, scene-maker.js, looks.js, lights.js, dm-tools.js, youtube-music.js and score.js on 2026-11-25);
// the first and the last line are read (a carried light's answer may carry lines before its own).
export const FAILS = [
  /^GM only\b/i, /^FAILED\b/i, /^error\b/i, /^Refused\b/i, /^DM (?:Helper|Tools)(?: macro missing|:| error| file missing)/i,
  /^(?:[\w-]+:\s*)?no\s/i,                       // "no account a9", "No tokens matching", "meet: no NPC token", "reveal: no scene"
  /^[\w-]+:\s*\d+ tokens answer to\b/i,         // "meet: 2 tokens answer to ..."
  /^[^.\n]{0,60}?\bneeds\b/i,                   // "accounts add needs text", "name-door needs name", "light needs the module"
  /^can(?:'|no)t\b/i, /\bmust be (?:one of|a)\b/i, /^[\w-]+ (?:ops|kinds?): /i, /^actions: /i,
  /\b(?:is not|isn't) (?:active|installed|available)\b/i, /\bis still loading\b/i, /^A fight is running on\b/i,
  /\bis already on wages\b/i, /\bhas no (?:profile|Status)\b/i, /\bcould not be (?:made|loaded)\b/i,
  /^the clock is switching\b/i, /^layer \d+ is empty\b/i,
  /\bis a player's token\b/i, /\bnothing changed\b/i,      // "meet: "Miri" is a player's token", "... nothing changed."
];
export function macroResult(answer, action, op, args = {}) {
  const text = String(answer ?? "").trim();
  if (!text) return "ok";
  // ending the score when none plays: what the line wanted already holds
  if (action === "score" && args?.end && /^no score music is playing\b/i.test(text)) return "ok";
  // slow mail (#183): a letter's title is a player's own words, so only the first word is judged; the DM needs the day it comes
  if (action === "mail") return /^(?:Refused|mail ops)\b/i.test(text) ? `failed: ${one(text, 400)}` : `ok: ${one(text, 600)}`;
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const told = (l) => /^No card yet\b/.test(l);             // meet's card line is advice, not a failure
  const bad = [lines[0], lines[lines.length - 1]].find((l) => !told(l) && FAILS.some((re) => re.test(l)));
  if (bad) return `failed: ${one(bad)}`;
  if (op === "add" || op === "employ") {                    // the id the DM may need later (a watch, an entry, a hireling)
    const id = /\b([awch]\d+)\b/.exec(lines[0])?.[1];
    if (id) return `ok: ${action} ${op}ed as ${id}`;
  }
  if (action === "meet") {                                  // what the card must still say (the picture key the token got)
    const card = lines.find((l) => /^(?:Card .* must say:|No card yet\b)/.test(l));
    if (card && !/\(it does\)\.?$/.test(card)) return `ok: ${one(card, 400)}`;
  }
  return "ok";
}
const one = (s, n = 240) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

// A WFRP4e Condition by the name the DM wrote: the system's own list (game.wfrp4e.config.statusEffects).
export function conditionFor(effects, name) {
  const n = normName(name);
  const all = [...(effects ?? [])].filter((e) => e?.id);
  const named = (e) => normName(typeof e.name === "string" && e.name.includes(".") && globalThis.game?.i18n ? game.i18n.localize(e.name) : e.name);
  return all.find((e) => lc(e.id) === n) ?? all.find((e) => named(e) === n) ?? all.find((e) => lc(e.id) === n.replace(/\s+/g, "")) ?? null;
}

// The XP update: the total and a log entry, one update (as the system's own awardExp does).
export function xpUpdate(experience, amount, reason) {
  const e = experience ?? {};
  const total = Number(e.total ?? 0) + Number(amount);
  const spent = Number(e.spent ?? 0);
  const log = [...(Array.isArray(e.log) ? e.log : []), { amount: Number(amount), reason: String(reason), spent, total, type: "total" }];
  return { "system.details.experience.total": total, "system.details.experience.log": log };
}

// Where a ping lands: the middle of a token, a door or a light, in the scene's pixels. things: {kind, id, name, hidden?,
// point} for every token, door and light of the scene (pingTargets).
export function pingTargets(scene, doorLabel) {
  const g = Number(scene?.grid?.size ?? scene?.dimensions?.size ?? 100) || 100;
  const out = [];
  for (const t of scene?.tokens ?? []) {
    const w = Number(t.width ?? 1) * g, h = Number(t.height ?? 1) * g;
    out.push({ kind: "token", id: t.id, name: t.name, hidden: !!t.hidden, point: { x: Number(t.x ?? 0) + w / 2, y: Number(t.y ?? 0) + h / 2 } });
  }
  for (const wl of scene?.walls ?? []) {
    if (!wl.door || !Array.isArray(wl.c)) continue;
    const name = doorLabel?.(wl) ?? wl.getFlag?.("world", "dmHelperName") ?? wl.id;
    // a secret door (door 2) that is not open is wall to the players: pinging it would give it away
    out.push({ kind: "door", id: wl.id, name, hidden: Number(wl.door) === 2 && Number(wl.ds) !== 1,
      point: { x: (wl.c[0] + wl.c[2]) / 2, y: (wl.c[1] + wl.c[3]) / 2 } });
  }
  for (const l of scene?.lights ?? []) out.push({ kind: "light", id: l.id, name: l.id, point: { x: Number(l.x ?? 0), y: Number(l.y ?? 0) } });
  return out;
}

// The ping itself, on this window's canvas (env.ping in hand.js). Foundry shows a user's ping only to those viewing
// the same scene and level as that user (UserCollection's activity handler), so this window must be on the players' map.
export async function canvasPing(scene, point, { pull = false } = {}) {
  const c = globalThis.canvas;
  if (!c?.ready || typeof c.ping !== "function") return "failed: this Gamemaster window has no map drawn (press F5 there)";
  if (c.scene?.id !== scene?.id) return `failed: the table's Gamemaster window is looking at "${c.scene?.name ?? "no map"}", not the players' "${scene?.name}": a ping shows only on the map that window is on`;
  const types = globalThis.CONFIG?.Canvas?.pings?.types ?? {};
  const ok = await c.ping(point, { pull: !!pull, style: pull ? (types.PULL ?? "chevron") : (types.PULSE ?? "pulse") });
  return ok === false ? "failed: that spot is outside the map" : "ok";
}

// ---------- running the lines ----------
// env: {scene: the players' scene, mode: "campaign" | "tutorial", macro(name) -> {execute}, isPlayerToken(token),
//       actors: the world's actors, effects(): the system's Condition list, doorLabel?(wall), scenes?}
export async function runLines(lines, env) {
  const out = [];
  let pinged = false;
  for (const line of lines ?? []) {
    let r;
    try {
      if (line?.form === "ping" && pinged) r = "refused: one ping a reply, so it stays a pointer and not noise";
      else { r = await runLine(line, env); if (line?.form === "ping" && /^ok/.test(String(r))) pinged = true; }
    } catch (e) { r = `failed: ${one(e?.message ?? e)}`; }
    out.push(String(r));
  }
  return out;
}

export async function runLine(line, env) {
  const space = env.mode === "tutorial" ? "sandbox" : "campaign";
  const a = line?.args ?? {};
  const form = line?.form;
  const scene = env.scene ?? null;
  if (scene && sceneSpace(scene) !== space) {
    return `failed: the players are on "${scene.name}", a ${sceneSpace(scene)} scene, and this line is the ${space}'s: nothing was changed`;
  }
  if (["condition", "hide", "show", "door", "light", "npc", "move", "round", "ping", "engaged", "advantage", "yards", "mount", "dismount", "falls", "hitch", "unhitch", "inhand"].includes(form) && !scene) return "failed: no map is up for the players";
  const where = scene ? ` on "${scene.name}"` : "";
  const tokens = () => [...(scene?.tokens ?? [])];
  const tokenNamed = (name, npcOnly) => {
    const f = pick(tokens(), name, "token", where);
    if (f.error) {
      if (/^no token/.test(f.error)) {
        const npcs = tokens().filter((t) => !env.isPlayerToken?.(t)).map((t) => t.name);
        return { error: `${f.error} (NPC tokens: ${list(npcs)})` };
      }
      return f;
    }
    if (npcOnly && env.isPlayerToken?.(f.hit)) return { refused: `"${f.hit.name}" is a player's token: their player moves and hides it (Rule Zero)` };
    return f;
  };
  const actorIn = (name) => {
    const pool = [...(env.actors ?? [])].filter((x) => (space === "sandbox") === !!isSandboxActor(x));
    const f = pick(pool, name, "actor", ` in the ${space}`);
    if (f.error && /^no actor/.test(f.error)) {
      const other = [...(env.actors ?? [])].find((x) => normName(x.name) === normName(name));
      if (other) return { refused: `"${other.name}" is ${space === "sandbox" ? "not a sandbox copy" : "a sandbox copy"}: a ${space} line never touches the ${space === "sandbox" ? "campaign's" : "sandbox's"} actors` };
    }
    return f;
  };

  if (form === "condition") {                               // a PC's token too: a rule may give a PC a Condition
    const f = tokenNamed(a.token, false);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const actor = f.hit.actor;
    if (!actor?.addCondition) return `failed: "${f.hit.name}" has no actor to hold a Condition`;
    const eff = conditionFor(env.effects?.(), a.condition);
    if (eff && lc(eff.id) === "engaged") return `refused: ${ENGAGED_IS_CODES}`;
    if (!eff) return `failed: "${a.condition}" is not a Condition of the system (${list([...(env.effects?.() ?? [])].map((e) => e.id))})`;
    const has = actor.hasCondition?.(eff.id);
    if (a.off) {
      if (!has) return `ok: ${f.hit.name} did not have ${eff.id}`;
      await actor.removeCondition(eff.id, has.isNumberedCondition ? Number(has.conditionValue ?? 1) || 1 : 1);
      return "ok";
    }
    // Surprised comes back as a fact: its line brings the DM guide/fights/surprise.md (pages.py "surprise", issue #124)
    const done = lc(eff.id) === "surprised" ? `ok: ${f.hit.name} is Surprised (Core p. 169)` : "ok";
    if (has && !has.isNumberedCondition) return done;
    const r = await actor.addCondition(eff.id, Math.max(1, Number(a.value ?? 1)));
    if (typeof r === "string") return `failed: ${r}`;          // "No Effect Found", as the system answers
    return done;
  }

  if (form === "hide" || form === "show") {
    const f = tokenNamed(a.token, true);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const hidden = form === "hide";
    if (!!f.hit.hidden === hidden) return "ok";
    const m = env.macro?.("Scene Maker");
    if (!m) return "failed: no Scene Maker macro";
    const args = { action: "reveal", who: [f.hit.id], hidden, place: scene.id, space };
    return macroResult(await m.execute({ args, ...args }), "reveal");
  }

  if (form === "door") {
    const doors = [...(scene.walls ?? [])].filter((w) => w.door);
    const named = doors.map((w) => ({ id: w.id, name: env.doorLabel?.(w) ?? w.getFlag?.("world", "dmHelperName") ?? w.id, w }));
    const f = pick(named, a.door, "door", where);
    if (f.error) return `failed: ${f.error}${/^no door/.test(f.error) ? ` (doors: ${list(named.map((d) => `${d.name} (${d.id})`), 15)})` : ""}`;
    const ds = DOOR_STATES[a.state];
    if (ds === undefined) return `failed: "${a.state}" is not open, closed or locked`;
    if (Number(f.hit.w.ds) === ds) return "ok";
    await f.hit.w.update({ ds });
    return "ok";
  }

  if (form === "light") {
    const l = [...(scene.lights ?? [])].find((x) => x.id === String(a.light ?? "").trim());
    if (!l) {
      const ids = [...(scene.lights ?? [])].map((x) => x.id);
      return `failed: no light "${a.light}"${where} (light ids: ${list(ids, 15)}; a light someone carries is the Scene Maker's light)`;
    }
    const hidden = !a.on;
    if (!!l.hidden === hidden) return "ok";
    await l.update({ hidden });
    return "ok";
  }

  if (form === "sheet") {
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const x = f.hit;
    const field = lc(a.field);
    if (!SHEET_FIELDS.includes(field)) return `refused: a line changes only ${SHEET_FIELDS.join(", ")}`;
    const cur = x.system?.status?.[field];
    if (!cur || (CHARACTER_ONLY.has(field) && x.type !== "character")) return `failed: ${x.name} has no ${field} on the sheet${CHARACTER_ONLY.has(field) ? " (only a character has Fortune, Fate, Resolve and Resilience)" : ""}`;
    const before = Number(cur.value ?? 0);
    const value = Math.max(0, a.by !== undefined ? before + Number(a.by) : Number(a.value));
    if (!Number.isFinite(value)) return "failed: no number";
    if (value === before) return "ok";
    if (field === "fate" && value < before) {
      const why = (env.fate === undefined ? globalThis.MalusFate : env.fate)?.byLine?.(x, scene);
      if (why) return `refused: ${why}`;
    }
    // skipCorruption: the system would roll the test for mutation in this window (a dialog nobody sees); Corruption's
    // code (#92, corruption.js afterSheet) tells the player and opens that test in the player's own window instead
    await x.update({ [`system.status.${field}.value`]: value }, field === "corruption" ? { skipCorruption: true, malusCorruption: true } : {});
    if (field === "sin" && (env.isPC ? env.isPC(x) : x.type === "character")) {   // a god's displeasure is in the open (magic #93 Build 2b)
      const g = env.magic === undefined ? globalThis.MalusMagic : env.magic;
      await g?.sinChanged?.(x, before, value, a.reason ?? "");
    }
    if (field === "corruption") {
      const k = env.corruption === undefined ? globalThis.MalusCorruption : env.corruption;
      if (k?.afterSheet) return String((await k.afterSheet(x, before, value)) ?? "ok");
      const max = Number(x.system?.status?.corruption?.max ?? 0);
      if (max && value > max) return `ok: ${x.name}'s Corruption is ${value}, over the limit of ${max}: a Challenging (+0) Endurance test for mutation now (Core p. 183)`;
    }
    return "ok";
  }

  if (form === "xp") {
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const x = f.hit;
    if (x.type !== "character" || !x.system?.details?.experience) return `failed: ${x.name} has no experience on the sheet (only a character earns XP)`;
    const up = xpUpdate(x.system.details.experience, a.amount, a.reason);
    await x.update(up, a.award ? { malusAward: true } : {});   // an award Dustin approved (#97): not the tripwire's
    const k = env.grudges === undefined ? globalThis.MalusGrudges : env.grudges;   // one for a settled Grudge marks it paid
    try { await k?.xpGiven?.(x, a.reason); } catch (e) { console.warn("Malus do | the Book of Grudges", e); }
    return "ok";
  }

  if (form === "ping") {
    const f = pick(pingTargets(scene, env.doorLabel), a.target, "token, door or light", where);
    if (f.error) {
      if (/^no token/.test(f.error)) {
        const seen = tokens().filter((t) => !t.hidden).map((t) => t.name);
        return `failed: ${f.error} (tokens: ${list(seen)}; or a door's label, or a light's id)`;
      }
      return `failed: ${f.error}`;
    }
    if (f.hit.hidden) return `refused: "${f.hit.name}" is hidden from the players: a ping would give it away`;
    const ping = env.ping === undefined ? canvasPing : env.ping;
    if (!ping) return "failed: no map ping in this window";
    return String((await ping(scene, f.hit.point, { pull: !!a.pull })) ?? "ok");
  }

  if (form === "npc" || form === "move") {
    const npc = env.npc === undefined ? globalThis.MalusNPC : env.npc;
    if (!npc?.runLine) return "failed: the NPC state is not loaded in the table's window (press F5 there)";
    return String((await npc.runLine(form, a, { scene, macro: env.macro })) ?? "failed: no answer");
  }

  if (form === "engaged") {                                 // the DM's ruling on the fight's Engaged record (#85)
    const A = tokenNamed(a.a, false);
    if (A.error) return `failed: ${A.error}`;
    const B = a.b ? tokenNamed(a.b, false) : null;
    if (B?.error) return `failed: ${B.error}`;
    const npc = env.npc === undefined ? globalThis.MalusNPC : env.npc;
    if (!npc?.engagedLine) return "failed: the Engaged status is not loaded in the table's window (press F5 there)";
    return String((await npc.engagedLine({ aId: A.hit.id, bId: B?.hit.id ?? null, off: !!a.off }, { scene })) ?? "failed: no answer");
  }

  if (form === "round") {                                   // a PC's token too: the counter holds the PCs in the game
    let tokenId = null;
    if (a.op === "add") {
      const f = tokenNamed(a.token, false);
      if (f.error) return `failed: ${f.error}`;
      tokenId = f.hit.id;
    }
    const rounds = env.rounds === undefined ? globalThis.MalusRounds : env.rounds;
    if (!rounds?.line) return "failed: the round counter is not loaded in the table's window (press F5 there)";
    return String((await rounds.line({ op: a.op, why: a.why ?? null, n: a.n ?? null, tokenId, sceneId: scene.id })) ?? "failed: no answer");
  }

  if (form === "advantage") {                               // a PC's token too: a point a rule gives a PC is a rule's result
    const f = tokenNamed(a.token, false);
    if (f.error) return `failed: ${f.error}`;
    const combats = [...((env.combats === undefined ? globalThis.game?.combats : env.combats) ?? [])];
    const fight = combats.find((c) => isFight(c) && (c.scene?.id ?? c.sceneId ?? scene.id) === scene.id);
    if (!fight) return `refused: Advantage is only held in a fight, and none is running${where}`;
    if (![...(fight.combatants ?? [])].some((cb) => (cb.tokenId ?? cb.token?.id) === f.hit.id)) return `refused: ${f.hit.name} is not in the fight${where} ("> Combat: add ${f.hit.name}" first)`;
    const actor = f.hit.actor;
    if (typeof actor?.setAdvantage !== "function") return `failed: "${f.hit.name}" has no actor to hold Advantage`;
    const st = () => actor.system?.status?.advantage ?? {};
    const before = Number(st().value ?? 0) || 0;
    const want = advantageAfter(before, a, st().max);
    if (want === null) return "failed: no number";
    if (want !== before) await actor.setAdvantage(want);    // the system's own call: it carries a rule's mark (advantage.js)
    return `ok: ${f.hit.name} has ${Number(st().value ?? want) || 0}`;
  }

  if (form === "fate") {                                    // a Fate point spent to live, by the option its player chose (#138)
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const k = env.fate === undefined ? globalThis.MalusFate : env.fate;
    if (!k?.line) return "failed: Fate by a line is not loaded in the table's window (press F5 there)";
    return String((await k.line(f.hit, a, { scene })) ?? "failed: no answer");
  }

  if (form === "yards") {                                   // a PC's movement in a fight (move-limit.js, #115)
    const f = tokenNamed(a.token, false);
    if (f.error) return `failed: ${f.error}`;
    const k = env.moveLimit === undefined ? globalThis.MalusMoveLimit : env.moveLimit;
    if (!k?.yards) return "failed: the combat move limit is not loaded in the table's window (press F5 there)";
    return String((await k.yards(f.hit, a)) ?? "failed: no answer");
  }

  if (form === "mount" || form === "dismount") {           // the DM's NPC riders (mount.js, #111)
    const k = env.mount === undefined ? globalThis.MalusMount : env.mount;
    if (!k?.line) return "failed: mounts are not loaded in the table's window (press F5 there)";
    return String((await k.line(form, a, { scene, isPlayerToken: env.isPlayerToken, pick })) ?? "failed: no answer");
  }

  if (form === "falls") {                                   // a flier comes down, a PC's with it: the book's fall, no move of the DM's (flight-fall.js, #214)
    const f = tokenNamed(a.token, false);
    if (f.error) return `failed: ${f.error}`;
    const k = env.fall === undefined ? globalThis.MalusSky?.falls : env.fall;
    if (!k) return "failed: flying is not loaded in the table's window (press F5 there)";
    return String((await k(f.hit, a)) ?? "failed: no answer");
  }

  if (form === "rails") {                                   // a derailed mine train lifted back on its rails (sky.js, #214 Build 2)
    const f = tokenNamed(a.token, false);
    if (f.error) return `failed: ${f.error}`;
    const k = env.rails === undefined ? globalThis.MalusSky?.rails : env.rails;
    if (!k) return "failed: vehicles are not loaded in the table's window (press F5 there)";
    return String((await k(f.hit)) ?? "failed: no answer");
  }

  if (form === "steed") {                                   // a mount of a PC's own, won in the story (mount-steed.js, #214)
    const f = actorIn(a.pc);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    if (f.hit.type !== "character" || (env.isPC && !env.isPC(f.hit))) return `refused: ${f.hit.name} is no player's character: an NPC rides what stands on the map ("> Do: mount <NPC> on <mount>")`;
    const k = env.mount === undefined ? globalThis.MalusMount : env.mount;
    if (!k?.steed) return "failed: mounts are not loaded in the table's window (press F5 there)";
    return String((await k.steed(f.hit, a, { scene, isPlayerToken: env.isPlayerToken })) ?? "failed: no answer");
  }

  if (form === "hitch" || form === "unhitch") {           // a team in harness (vehicle.js, #131)
    const k = env.vehicle === undefined ? globalThis.MalusVehicle : env.vehicle;
    if (!k?.line) return "failed: vehicles are not loaded in the table's window (press F5 there)";
    return String((await k.line(form, a, { scene, isPlayerToken: env.isPlayerToken, pick })) ?? "failed: no answer");
  }

  if (form === "crash") {                                  // an airship or a War Balloon in the air, on a map or on a journey with none (air-fight.js, #148 Build 2)
    const air = env.air === undefined ? globalThis.MalusSky?.journey?.fight : env.air;
    const said = air?.crash ? await air.crash(String(a.vehicle ?? ""), { space }) : null;
    if (said) return String(said);
    if (!scene) return "failed: no map is up for the players";
  }
  if (form === "inhand" || form === "crash") {            // the end of a runaway (vehicle-wreck.js, #131 Build 2)
    const k = env.vehicle === undefined ? globalThis.MalusVehicle : env.vehicle;
    if (!k?.wreck?.line) return "failed: vehicles are not loaded in the table's window (press F5 there)";
    return String((await k.wreck.line(form, a, { scene, pick })) ?? "failed: no answer");
  }

  if (form === "luck") {                                    // a nemesis's Fortune (nemesis.js, fight.js; #98 Build 2)
    if (a.pass) { try { globalThis.MalusFight?.luckPass?.(null, env.mode); } catch (e) { return `failed: ${one(e?.message ?? e)}`; } return "ok"; }
    const N = globalThis.MalusNemesis ?? (await import("./nemesis.js")).initNemesis();
    return await N.luck(scene, String(a.who ?? ""), String(a.how ?? ""));
  }
  if (form === "owed") {                                    // an owed test that no longer applies (tests.js, #90)
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const t = env.tests === undefined ? globalThis.MalusTests : env.tests;
    if (!t?.line) return "failed: the test engine is not loaded in the table's window (press F5 there)";
    const said = String((await t.line({ op: a.op, actor: f.hit, test: a.test ?? null })) ?? "failed: no answer");
    // a player's cast still to be applied is owed too (magic-pc.js, #93 Build 2a), and goes only by its name: a bare
    // "owed drop" is about their tests (a Fear that ended), and the cast is still the player's
    const m = env.magic === undefined ? globalThis.MalusMagic : env.magic;
    if (a.op !== "drop" || !m?.dropCasts) return said;
    const none = said.includes(OWED_NONE), full = said.replace(/\.?$/, ".");
    if (!a.test) {
      const theirs = none ? m.owedCasts?.(f.hit) ?? [] : [];
      return theirs.length ? `${full} Cast and not yet applied: ${theirs.join(", ")} (name it on the line to let it go).` : said;
    }
    const casts = await m.dropCasts(f.hit, a.test);
    if (!casts.length) return said;
    const gone = `${casts.join(", ")}: cast and not applied, let go.`;
    return none ? `ok: ${gone}` : `${full} ${gone}`;
  }

  if (form === "extended") {                                // the DM ends an Extended Test (tests.js, #90 Build 2)
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const t = env.tests === undefined ? globalThis.MalusTests : env.tests;
    if (!t?.extendedLine) return "failed: Extended Tests are not loaded in the table's window (press F5 there)";
    return String((await t.extendedLine({ op: a.op, actor: f.hit, name: a.name ?? null })) ?? "failed: no answer");
  }

  if (form === "coin") {                                    // coin a PC earned (shop.js, #95): every name checked first, then one by one
    const names = Array.isArray(a.actors) ? a.actors : [a.actor].filter(Boolean);
    if (!names.length) return "failed: the line names no PC";
    if (!(Number(a.bp) > 0)) return "refused: Coin leaves a sheet by its player's Pay. Use shop bill.";
    const shop = env.shop === undefined ? globalThis.MalusShop : env.shop;
    if (!shop?.coin) return "failed: shopping is not loaded in the table's window (press F5 there)";
    const hits = [];
    for (const n of names) {
      const f = actorIn(n);
      if (f.refused) return `refused: ${f.refused}`;
      if (f.error) return `failed: ${f.error}`;
      if (hits.includes(f.hit)) continue;
      if (f.hit.type !== "character" || (env.isPC && !env.isPC(f.hit))) return `refused: ${f.hit.name} is no player's character: a hireling's or an NPC's coin is not tracked`;
      hits.push(f.hit);
    }
    const out = [];
    for (const x of hits) {
      const r = String((await shop.coin(x, Number(a.bp), a.reason ?? "")) ?? "failed: no answer");
      if (!/^ok/.test(r)) return out.length ? `${r} (already added: ${out.join("; ")})` : r;
      out.push(r.replace(/^ok:\s*/, ""));
    }
    return `ok: ${out.join("; ")}`;
  }

  if (form === "fear") {                                    // a Fear or a Terror started, held or freed by the DM (psych.js, #91)
    const p = env.psych === undefined ? globalThis.MalusPsych : env.psych;
    if (!p?.line) return "failed: Fear and Terror are not loaded in the table's window (press F5 there)";
    if (!scene) return "failed: no map is up for the players";
    return String((await p.line(a, { scene })) ?? "failed: no answer");
  }

  if (form === "sound") {                                   // background sounds (#174): a bed, a named sound, battle, off, resume
    const g = env.beds === undefined ? globalThis.MalusBeds : env.beds;
    if (!g?.line) return "failed: background sounds are not loaded in the table's window (press F5 there)";
    return String((await g.line(a.what)) ?? "failed: no answer");
  }
  if (form === "influence") {                               // Malignant Influence on the players' map (magic.js, #93)
    const g = env.magic === undefined ? globalThis.MalusMagic : env.magic;
    if (!g?.influence) return "failed: magic by code is not loaded in the table's window (press F5 there)";
    if (!scene) return "failed: no map is up for the players";
    return String((await g.influence(!!a.on, a.why ?? "")) ?? "failed: no answer");   // on the map casts are rolled on
  }

  if (form === "area") {                                    // a spell's area on the map (area.js, #178)
    const g = env.magic === undefined ? globalThis.MalusMagic : env.magic;
    if (!g?.area) return "failed: magic by code is not loaded in the table's window (press F5 there)";
    if (!scene) return "failed: no map is up for the players";
    return String((await g.area(a, { scene })) ?? "failed: no answer");
  }

  if (form === "breath") {                                  // what sort of Breath a player's spell is (magic-pc.js, #178)
    const g = env.magic === undefined ? globalThis.MalusMagic : env.magic;
    if (!g?.breathType) return "failed: magic by code is not loaded in the table's window (press F5 there)";
    return String((await g.breathType(a.who, a.type)) ?? "failed: no answer");
  }
  if (form === "whirlwind") {                               // who opposes a player's Whirlwind of Death (fight-whirl.js, #178)
    const g = env.fight === undefined ? globalThis.MalusFight : env.fight;
    if (!g?.whirl) return "failed: fights by code is not loaded in the table's window (press F5 there)";
    return String((await g.whirl(a.who)) ?? "failed: no answer");
  }
  if (form === "summon") {                                  // creatures a spell called up (summon.js, #176)
    const g = env.summon === undefined ? globalThis.MalusSummon : env.summon;
    if (!g?.doSummon) return "failed: summoning by code is not loaded in the table's window (press F5 there)";
    if (!scene) return "failed: no map is up for the players";
    return String((await g.doSummon(a, { scene })) ?? "failed: no answer");
  }

  if (["casting", "praying", "interrupt", "vent", "dispel"].includes(form)) {   // magic-pc.js, magic-dispel.js (#93 Build 2)
    const g = env.magic === undefined ? globalThis.MalusMagic : env.magic;
    const fn = form === "interrupt" ? g?.interrupt : form === "vent" ? g?.vent : form === "dispel" ? g?.dispelSwitch : g?.standing;
    if (!fn) return "failed: magic by code is not loaded in the table's window (press F5 there)";
    if (!scene) return "failed: no map is up for the players";
    if (a.here && (form === "casting" || form === "praying")) return String((await fn(a, { scene, token: null })) ?? "failed: no answer");
    const f = tokenNamed(a.who, false);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    if (form === "interrupt") return String((await fn(f.hit, a.why ?? "")) ?? "failed: no answer");
    if (form === "vent") return String((await fn(f.hit)) ?? "failed: no answer");
    if (form === "dispel") return String((await fn(f.hit, !!a.on)) ?? "failed: no answer");
    return String((await fn(a, { scene, token: f.hit })) ?? "failed: no answer");
  }

  if (form === "options") {
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const o = env.options === undefined ? globalThis.MalusOptions : env.options;
    if (!o?.mark) return "failed: the options note is not loaded in the table's window (press F5 there)";
    return String((await o.mark(f.hit, { deadly: !!a.deadly })) ?? "failed: no answer");
  }

  if (form === "corruption") {                            // exposure tests for PCs, given by code (corruption.js, #92)
    const k = env.corruption === undefined ? globalThis.MalusCorruption : env.corruption;
    if (!k?.line) return "failed: Corruption is not loaded in the table's window (press F5 there)";
    return String((await k.line(a, { scene, space })) ?? "failed: no answer");
  }

  if (form === "grudge") {                                // a dwarf's Book of Grudges (grudges.js): a culprit met, the night's end, a legacy
    const k = env.grudges === undefined ? globalThis.MalusGrudges : env.grudges;
    if (!k?.line) return "failed: the Book of Grudges is not loaded in the table's window (press F5 there)";
    const who = {};
    for (const key of ["actor", "heir"]) {
      if (!a[key]) continue;
      const f = actorIn(a[key]);
      if (f.refused) return `refused: ${f.refused}`;
      if (f.error) return `failed: ${f.error}`;
      if (f.hit.type !== "character") return `failed: ${f.hit.name} is no character`;
      who[key] = f.hit;
    }
    return String((await k.line(a, { ...who, space })) ?? "failed: no answer");
  }

  if (form === "drink") {                                 // a drink and what it does (drunk.js, #182)
    const k = env.drunk === undefined ? globalThis.MalusDrunk : env.drunk;
    if (!k?.line) return "failed: drinking is not loaded in the table's window (press F5 there)";
    const actors = [];
    for (const name of a.who ?? []) {
      let f = tokenNamed(name, false);                    // the one in the room first: an NPC's token may share its sheet
      if (f.hit) f = f.hit.actor ? { hit: f.hit.actor } : { error: `"${f.hit.name}" has no sheet` };
      else if (/^no token/.test(f.error ?? "")) f = actorIn(name);
      if (f.refused) return `refused: ${f.refused}`;
      if (f.error) return `failed: ${f.error}`;
      if (!actors.includes(f.hit)) actors.push(f.hit);
    }
    if (!actors.length) return "failed: the line names nobody";
    return String((await k.line(a, { actors })) ?? "failed: no answer");
  }

  if (form === "disease") {                               // catching, treating and ending an illness (sick.js, #94 Build 2)
    const k = env.sick === undefined ? globalThis.MalusSick : env.sick;
    if (!k?.diseaseLine) return "failed: disease and healing is not loaded in the table's window (press F5 there)";
    return String((await k.diseaseLine(a, { scene, space })) ?? "failed: no answer");
  }

  if (form === "mutate" || form === "fall") {             // fallen to Chaos (#82): the card, and the handover
    const f = actorIn(a.actor);
    if (f.refused) return `refused: ${f.refused}`;
    if (f.error) return `failed: ${f.error}`;
    const fallen = env.fallen === undefined ? globalThis.MalusFallen : env.fallen;
    if (!fallen?.line || !fallen?.fall) return "failed: the mutation card is not loaded in the table's window (press F5 there)";
    if (form === "fall") return String((await fallen.fall(f.hit, { space })) ?? "failed: no answer");
    return String((await fallen.line(f.hit, { other: !!a.other, kind: a.kind ?? null, choice: a.choice ?? null })) ?? "failed: no answer");
  }

  if (form === "macro") {
    const m = env.macro?.(line.macro);
    if (!m) return `failed: no "${line.macro}" macro in this world`;
    const args = { ...a, action: line.action, space: a.space ?? space };
    if (line.macro === "DM Tools" && args.scene && env.scenes) {
      const s = env.scenes.get?.(args.scene) ?? [...env.scenes].find((x) => lc(x.name) === lc(args.scene));
      if (s && sceneSpace(s) !== space) return `refused: "${s.name}" is a ${sceneSpace(s)} scene: a ${space} line never touches it`;
    }
    return macroResult(await m.execute({ args, ...args }), line.action, lc(a.op) || null, args);
  }
  return `failed: no such form "${form}"`;
}
