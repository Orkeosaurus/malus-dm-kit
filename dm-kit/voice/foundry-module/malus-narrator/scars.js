// Malus Narrator: scars that show (issue #181; brief project-files/briefs/scars-that-show.md). When a Critical Wound takes
// a part that can be seen, or a mutation is out in the open, the character owes a new picture. The rules, the record and
// the words are the pure half, scars-engine.js (tools/test/scars-engine.test.mjs); this file is its hands in Foundry
// (tools/test/scars.test.mjs, and the PC step, dm-kit/build-test/scars/test-scars.mjs):
//   1 The table's window keeps the record on the character (flag world.malusScars) as injuries and mutations come, go or
//     are shown and hidden (the two buttons on the mutation's card: fallen.js). It reads the sheet's items, so whatever
//     put a wound on or took it off (the system's own Critical, the DM, an undo) is seen the same way. Player
//     characters only; anyone else has a record once wear() gave them a picture by hand.
//   2 The pictures are drawn outside the game. MalusScars, in a Gamemaster login's window, is the tool a PC step runs
//     (docs/agents/scar-pictures.md; never the DM's): list(), prompt(who, {side, aid}), wear(who, portrait, token),
//     undo(who). wear puts the pictures on the sheet, its prototype token and every token of theirs on every map, and
//     keeps the old ones. When the wound goes, the kept picture that fits comes back by itself.
//   3 Until the picture is there nothing changes on the token: the player has one line on their own screen ("Lost: left eye").
// looks.js never touches a player character's token; an NPC's is its to dress, so there only a token that wears the
// sheet's own picture follows. Campaign-neutral: no scene, actor or plot name in this file.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart } from "./table.js";   // which window acts as the table (#135)
import * as E from "./scars-engine.js";
import { isPC, isFallen, isTutorialCopy } from "./party.js";
import { isSandboxActor, modeOfSpace, activeSpace } from "./space.js";
import { myPC } from "./options.js";

export const BUILD = "scars that show 2027-01-01";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const firstWord = (s) => lc(s).split(/\s+/)[0];
const clone = (o) => JSON.parse(JSON.stringify(o));
const flag = (d, k) => d?.getFlag?.("world", k) ?? null;
const spaceOf = (a) => (isSandboxActor(a) ? "sandbox" : "campaign");
const count = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const warn = (what, e) => console.warn(`Malus scars | ${what}`, e);

// ---------- what is read ----------
export function stateOf(actor) {
  const f = flag(actor, E.FLAG);
  return Array.isArray(f?.scars) && Array.isArray(f?.looks) ? clone(f) : null;
}
const mutationOf = (i) => flag(i, "mutation") ?? (i.type === "mutation" ? i.system?.mutationType?.value ?? null : null);
const cameAt = new Map();                // a wound's id -> when this window saw it come: Foundry need not date what lies on a sheet
const scarsOn = (actor) => E.scarsOf([...actor.items].map((i) => ({ id: i.id, name: i.name, type: i.type, key: i.system?.location?.key, where: i.system?.location?.value,
  made: cameAt.get(i.id) ?? (Number(i._stats?.createdTime) || null), mutation: mutationOf(i), shows: flag(i, E.SHOWS) })));
const protoPicture = (actor) => actor.prototypeToken?.texture?.src ?? actor.img ?? null;
const tokensOf = (actor) => [...game.scenes].flatMap((s) => [...s.tokens].filter((t) => t.actorId === actor.id));
// what is worn before the first change: the sheet's two pictures, and a player character's tokens that have one of their own
function wornNow(actor) {
  const token = protoPicture(actor);
  return { img: actor.img ?? null, token, tokens: !isPC(actor) ? [] : tokensOf(actor).map((t) => ({ id: t.id, img: t.texture?.src })).filter((x) => x.img && x.img !== token) };
}
// whose record code keeps: a player character's, and anyone's who was given a picture by hand. A sheet that was deleted and
// made again under its id (the sandbox's reset) is not the one a wound was waiting on
const kept = (actor) => !!actor && game.actors.get(actor.id) === actor && !isFallen(actor) && !flag(actor, "buildBin") && (isPC(actor) || !!stateOf(actor));

// ---------- writing it ----------
// Everything that writes one character waits for the one before it: a wound and an undo in the same second never cross.
const queues = new Map();
function inLine(actor, job) {
  const run = (queues.get(actor.id) ?? Promise.resolve()).then(job);
  const done = run.catch(() => {}).finally(() => { if (queues.get(actor.id) === done) queues.delete(actor.id); });
  queues.set(actor.id, done);
  return run;
}
// The tokens of a character wear these pictures. known: every token picture of theirs so far. A player character's tokens
// all follow; an NPC's only when it wears one of those (looks.js may have it in a stranger's picture).
async function dressTokens(actor, pictureFor, known, all) {
  const bad = [];
  let n = 0;
  for (const scene of game.scenes) {
    const ups = [];
    for (const t of scene.tokens) {
      if (t.actorId !== actor.id || !(all || known.has(t.texture?.src))) continue;
      const src = pictureFor(t.id), up = { _id: t.id }, shown = flag(t, "malusLook")?.shown;
      if (src && t.texture?.src !== src) up["texture.src"] = src;
      if (src && shown && shown !== src && known.has(shown)) up["flags.world.malusLook.shown"] = src;
      if (Object.keys(up).length > 1) ups.push(up);
    }
    if (!ups.length) continue;
    try { await scene.updateEmbeddedDocuments("Token", ups, { animate: false }); n += ups.length; }
    catch (e) { bad.push(`"${scene.name}": ${e?.message ?? e}`); }
  }
  return { n, bad };
}
// The record, and with it the pictures when another look is worn now. -> {n: tokens changed, bad: what did not take}
async function put(actor, next, { dress = false } = {}) {
  const was = stateOf(actor), l = E.look(next), up = { [`flags.world.${E.FLAG}`]: next };
  if (!l || !(dress || (was?.worn ?? 0) !== next.worn)) { await actor.update(up); return { n: 0, bad: [] }; }
  const known = new Set([...E.pictures(was), ...E.pictures(next), protoPicture(actor)].filter(Boolean));
  await actor.update({ ...up, img: l.img, "prototypeToken.texture.src": l.token });
  const out = await dressTokens(actor, (id) => E.tokenPicture(next, id), known, isPC(actor));
  // Foundry can answer an update without a word and change nothing: what stands there is what counts
  if (actor.img !== l.img) out.bad.push(`the sheet's portrait is still ${actor.img}`);
  if (protoPicture(actor) !== l.token) out.bad.push(`the sheet's token picture is still ${protoPicture(actor)}`);
  if (out.bad.length) warn(`${actor.name}'s pictures`, out.bad);
  return out;
}
// The record after the sheet changed (the table's window, by itself; the tool, before it answers).
async function settle(actor) {
  if (!kept(actor)) return null;
  const st = stateOf(actor), next = E.settle(st, scarsOn(actor), { t: Date.now() });
  if (!next || JSON.stringify(next) === JSON.stringify(st)) return null;
  return put(actor, next);
}
export const sync = (actor) => inLine(actor, () => settle(actor));

const waiting = new Map();
function later(actor) {
  clearTimeout(waiting.get(actor.id));
  waiting.set(actor.id, setTimeout(() => { waiting.delete(actor.id); sync(actor).catch((e) => warn(actor.name, e)); }, globalThis.MalusScars.settleMs));
}

// ---------- the tool (a PC step's) ----------
// who: an actor, an id, a name as it stands, or a first name (then the real character, never a sandbox copy)
function find(who) {
  if (who && typeof who === "object") return who;
  const exact = game.actors.get(who) ?? [...game.actors].find((a) => lc(a.name) === lc(who) && !flag(a, "buildBin"));
  if (exact || lc(who).includes(" ")) return exact ?? null;            // a whole name that is nobody's is never somebody else's
  const near = [...game.actors].filter((a) => firstWord(a.name) === firstWord(who) && !isTutorialCopy(a) && !isFallen(a) && !flag(a, "buildBin") && (a.type === "character" || stateOf(a)));
  return near.length === 1 ? near[0] : null;
}
function refusal(actor, who, { writes = true } = {}) {
  if (!actor) return `failed: nobody is called "${who}" (or more than one is): give the name as it is on the sheet`;
  if (isFallen(actor)) return `refused: ${actor.name} is the kept sheet of someone who fell to Chaos: use the DM's sheet of them`;
  if (!writes) return null;
  if (!game.user?.isGM) return "refused: only a Gamemaster login changes pictures";
  if (!isPC(actor) && actor.prototypeToken?.actorLink === false) return `refused: ${actor.name} is a shared sheet, so its picture is that of everyone cast from it. Give this one a sheet of their own first`;
  return null;
}
async function isThere(src) {
  try { return (await fetch(src, { method: "HEAD", cache: "no-store" })).ok; } catch { return false; }
}
const wordsOf = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const firstSentence = (s) => { const one = s.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? s; return one.length > 160 ? `${one.slice(0, 157)}...` : one; };
function factsOf(actor) {
  const d = actor.system?.details ?? {}, v = (k) => String(d[k]?.value ?? "").trim(), items = [...actor.items];
  const career = items.find((i) => i.type === "career" && i.system?.current?.value), group = career?.system?.careergroup?.value;
  const on = (i) => ["weapon", "armour", "trapping", "container"].includes(i.type) && !!(i.system?.isEquipped ?? i.system?.equipped?.value);
  return { name: actor.name.replace(/\s*\(Tutorial\)$/, ""), species: v("species"), gender: v("gender"), age: v("age"), hair: v("haircolour"), eyes: v("eyecolour"), marks: v("distinguishingmark"),
    career: career ? `${career.name}${group && lc(group) !== lc(career.name) ? ` (${group})` : ""}` : "", gear: items.filter(on).map((i) => i.name),
    beauty: items.some((i) => lc(i.name) === "inhuman beauty"), img: actor.img, token: protoPicture(actor),
    looks: Object.fromEntries(items.filter(mutationOf).map((i) => [i.id, firstSentence(wordsOf(i.system?.description?.value))])) };
}
// The text for the new pictures. side: which one was lost, when the sheet does not say (kept from then on), and part when
// more than one waits for it; aid: an eye patch, a false eye, a hook, in a few words. Only a side writes anything.
export async function prompt(who, { side = null, part = null, aid = "" } = {}) {
  const actor = find(who), no = refusal(actor, who, { writes: !!side });
  if (no) return no;
  if (side && !["left", "right"].includes(side)) return `failed: side is left or right, not "${side}"`;
  return inLine(actor, async () => {
    let st = E.settle(stateOf(actor), scarsOn(actor), { t: Date.now() });
    if (side && st) {
      st = E.setSide(st, side, part);
      if (!st) return `failed: more than one part of ${actor.name}'s waits for a side: say which part this one is`;
      await put(actor, st);
    }
    return E.promptText(factsOf(actor), st, { aid });
  });
}
const report = (actor, out, done) => (out.bad.length
  ? `failed in part: ${actor.name}: ${out.bad.join("; ")} (${count(out.n, "token")} changed). Run it again, or undo`
  : `ok: ${actor.name} ${done}: the sheet, its prototype token and ${count(out.n, "token")} on the maps.${isPC(actor) ? "" : " If they have an NPC card, its own token: line decides what the party sees: change it there too."}`);
export async function wear(who, portrait, token) {
  const actor = find(who), no = refusal(actor, who);
  if (no) return no;
  if (!portrait || !token) return "failed: two pictures are needed, the portrait and the token (the same one twice is fine)";
  for (const src of new Set([portrait, token])) if (!(await isThere(src))) return `failed: there is no picture at ${src}. Nothing was changed`;
  return inLine(actor, async () => {
    await settle(actor);
    // a picture kept for no scar would fit for ever: nothing could take it off by itself
    if (isPC(actor) && !stateOf(actor)?.scars.length) return `refused: nothing on ${actor.name}'s sheet shows (no lost part, no mutation in the open). Nothing was changed`;
    const next = E.wear(stateOf(actor), { img: portrait, token, now: wornNow(actor), t: Date.now() });
    return report(actor, await put(actor, next, { dress: true }), "wears the new pictures");
  });
}
export async function undo(who) {
  const actor = find(who), no = refusal(actor, who);
  if (no) return no;
  return inLine(actor, async () => {
    await settle(actor);
    const next = E.takeOff(stateOf(actor));
    if (!next) return `nothing to undo: ${actor.name} wears their first picture`;
    return report(actor, await put(actor, next, { dress: true }), `wears ${next.worn ? "the picture before it" : "their first picture"} again`);
  });
}
// everyone with a scar or a changed picture, in both spaces
export function list() {
  const rows = [...game.actors].filter(kept).map((a) => ({ a, st: E.settle(stateOf(a), scarsOn(a)) })).filter((x) => x.st);
  if (!rows.length) return "Nobody has a scar that shows.";
  return rows.map(({ a, st }) => {
    const o = E.owed(st), shown = st.scars.filter((s) => !o.includes(s));
    return `${a.name} [${spaceOf(a)}]: ${o.length ? `OWED: ${o.map((s) => `${E.scarWords(s)}${s.cause && s.cause !== "mutation" ? ` (${s.cause})` : ""}`).join(", ")}` : "nothing owed"}` +
      `${shown.length ? `; in the picture: ${shown.map(E.scarWords).join(", ")}` : ""}; wears ${st.worn ? `picture ${st.worn} of ${st.looks.length - 1}` : "the first picture"}.`;
  }).join("\n");
}
// The sandbox's reset (sandbox.js matchReal) makes a copy again from its real sheet under the same id, and its tokens stay:
// they still wear the old copy's picture, and the real character may wear another since. was: wears(the old copy), read
// before it was deleted.
export const wears = (actor) => ({ st: stateOf(actor), token: protoPicture(actor) });
export async function redress(actor, was) {
  const st = stateOf(actor), own = new Map((was.st?.looks?.[0]?.tokens ?? []).map((x) => [x.id, x.img]));
  const picture = (id) => (st?.worn ? E.tokenPicture(st, id) : own.get(id)) ?? protoPicture(actor);
  const out = await dressTokens(actor, picture, new Set([...E.pictures(was.st), was.token]), false);
  return out.bad.length ? `WARNING: ${actor.name}'s tokens not all in their own picture again: ${out.bad.join("; ")}` : "";
}

// A player character's token put on a map from an older record (the Scene Maker makes a whole map again, with the party
// where it started): in a picture of theirs that is not the one worn now, it gets the one worn now.
async function dressNew(token) {
  const actor = game.actors.get(token.actorId), st = actor && isPC(actor) ? stateOf(actor) : null, src = token.texture?.src;
  if (!st?.looks.length || !E.pictures(st).has(src) || E.tokenPicture(st, token.id) === src) return;
  await token.update({ "texture.src": E.tokenPicture(st, token.id) }, { animate: false });
}

// ---------- the player's line ----------
const CSS = `#malus-scars{position:fixed;top:62px;left:50%;transform:translateX(-50%);z-index:63;padding:2px 10px;background:#1b1410d0;color:#e8dcc4;
  border:1px solid #6a4a3a;border-radius:8px;font-family:Signika,sans-serif;font-size:12px;white-space:nowrap;pointer-events:none;box-shadow:0 2px 6px #0007}
  #malus-scars[hidden]{display:none}`;
export function myStrip() {
  const space = activeSpace(), mine = [...game.actors].find((a) => a.type === "character" && spaceOf(a) === space && myPC(a));
  return mine ? E.stripText(stateOf(mine)) : null;
}
let drawing = null;
function draw() {
  drawing = null;
  const d = globalThis.document;
  if (!d?.body) return;
  const text = myStrip();
  let el = d.getElementById("malus-scars");
  if (!el) { if (!text) return; el = d.createElement("div"); el.id = "malus-scars"; d.body.appendChild(el); }
  el.hidden = !text;
  el.textContent = text ?? "";
}
const redraw = () => { drawing ??= setTimeout(draw, 300); };

// ---------- start ----------
const bears = (item) => item?.parent?.documentName === "Actor" && (item.type === "injury" || !!mutationOf(item));
export function initScars() {
  if (globalThis.MalusScars) return;
  globalThis.MalusScars = { build: BUILD, list, prompt, wear, undo, sync, stateOf, wears, redress, strip: myStrip,
    settleMs: 800 };                     // a Critical's own script puts its injury on a moment after the wound
  const css = globalThis.document?.createElement?.("style");
  if (css) { css.textContent = CSS; globalThis.document.head.appendChild(css); }
  const itemChanged = (item) => { try { if (bears(item) && tableGM() && kept(item.parent)) later(item.parent); } catch (e) { warn("an item", e); } };
  Hooks.on("createItem", (item) => { if (item?.type === "critical" || item?.type === "injury") cameAt.set(item.id, Date.now()); itemChanged(item); });
  Hooks.on("deleteItem", (item) => { itemChanged(item); cameAt.delete(item?.id); });
  Hooks.on("updateItem", (item, changes) => {
    itemChanged(item);
    try {
      const on = changes?.flags?.world?.[E.SHOWS];
      if (typeof on === "boolean" && bears(item) && tableGM() && isPC(item.parent)) globalThis.DMHelperWatch?.say?.(E.dmShows(item.parent.name, item.name, on), modeOfSpace(spaceOf(item.parent)));
    } catch (e) { warn("a mutation shown", e); }
  });
  const arrived = (tokens) => { if (tableGM()) for (const t of tokens) dressNew(t).catch((e) => warn("a new token", e)); };
  Hooks.on("createToken", (token) => arrived([token]));
  Hooks.on("createScene", (scene) => arrived(scene.tokens ?? []));
  Hooks.on("updateActor", (actor, changes) => { if (changes?.flags?.world && E.FLAG in changes.flags.world) redraw(); });
  for (const h of ["canvasReady", "updateScene", "createActor", "deleteActor", "updateUser", "userConnected"]) Hooks.on(h, redraw);
  onStart(() => { if (tableGM()) for (const a of game.actors) if (kept(a)) later(a); });
  redraw();
  console.log("Malus DM | scars that show ready");
}
