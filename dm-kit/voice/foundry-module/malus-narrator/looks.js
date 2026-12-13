// Malus Narrator: token looks (token art for known characters, Build 1, 2026-11-20).
// Brief: project-files/briefs/token-art-known.md in the repo. Dustin, 2026-11-20: "characters should have their
// token icon updated the second they are not strangers anymore".
//
// Every NPC token tied to an NPC card (flags.world.malusLook, see looks-engine.js) shows what the party believes:
// a stranger's description and plain picture, or a known person's name and picture. The rule is the engine
// (looks-engine.js); this file is its hands in Foundry:
//   - the sync, on the TABLE GM's client only (the same test as people.js): every 3 seconds, on a new token and on
//     a new map, it dresses every tied token whose look differs from the engine's answer. One batched update a
//     scene, no animation, nothing written when nothing differs. Campaign cards on campaign scenes, sandbox cards
//     on sandbox scenes (space.js). So a card that changes (a new name, met: true, a new token:) reaches every
//     map within about 5 seconds.
//   - globalThis.MalusLooks, for the Scene Maker (cast, open, meet, disguise, faces, where, the sweep) and people.js.
//   - a report of the tied tokens to the bridge (/looks-report), for the safety-net line in the DM's next prompt.
// The cards come from the bridge (GET /looks?mode=campaign|tutorial); bridge not running: tied tokens are left alone.
// No question marks (Dustin, 2026-11-21: "dont do question marks. just use token images"): every person on a map who
// wears a silhouette and is tied to no card (a hireling, a lone stranger, a crowd, a nameless foe) gets a plain token
// picture from the list by the same sync, bridge or not (the engine's "plain" rows; the old picture is kept in
// flags.world.malusPlain). A linked actor (a hireling) gets it on its own prototype token too, so it looks the same on
// every map. cast and the DM Helper's hire give the picture at once (castPlain, plainFor).
// Named book people (Build 2, 2026-11-26): a token of a named individual of an owned module (token-pictures.json named)
// tied to no card wears a stranger's name and picture, by the same sync and at cast (castPlain), and the safety net tells
// the DM once; meet {who, known: true} shows them as themselves, and a card ties them as usual.
// Until the sweep has run in a space (meet {op: "sweep"}), only tokens that cast or meet tied are dressed; after it,
// a token of a card's own actor or named as a card ties by itself (helper journal flag malusLooksLive).
// Players' own tokens are never read or changed. Nothing is deleted.
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import * as E from "./looks-engine.js";
import { sceneSpace, modeOfSpace, helperJournalName } from "./space.js";

const BRIDGE = "http://127.0.0.1:30777";
const FLAG = E.FLAG;
const LIVE = "malusLooksLive";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const listUrl = () => `worlds/${game.world.id}/dm-helper/token-pictures.json`;
const cardDir = (space) => (space === "sandbox" ? "sandbox\\npcs\\" : "npcs\\");
const slugify = (s) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "someone";
const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "");

const S = { list: null, listAt: 0, cards: { campaign: null, tutorial: null }, rev: {}, cardsAt: {}, shown: { campaign: {}, tutorial: {} }, worn: { campaign: {}, tutorial: {} },
  reported: {}, reportedAt: {} };

// ---------- loading ----------
async function loadList(force = false) {
  if (S.list && !force && Date.now() - S.listAt < 60e3) return S.list;
  try {
    const r = await fetch(`${listUrl()}?t=${Date.now()}`, { cache: "no-store" });
    if (r.ok) { S.list = await r.json(); S.listAt = Date.now(); }
  } catch (e) { /* keep the last one */ }
  return S.list;
}
const L = () => E.index(S.list ?? { pictures: [] });
async function loadCards(mode, force = false) {
  if (!force && S.cards[mode] && Date.now() - (S.cardsAt[mode] ?? 0) < 2000) return S.cards[mode];
  try {
    const r = await fetch(`${BRIDGE}/looks?mode=${mode}`, { cache: "no-store" });
    if (!r.ok) return S.cards[mode];
    const d = await r.json();
    S.cards[mode] = new Map((d.cards ?? []).map((c) => [c.slug, c]));
    S.rev[mode] = d.rev; S.cardsAt[mode] = Date.now();
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | looks: cards", e);   // TypeError = bridge not running
    S.cards[mode] = null;
  }
  return S.cards[mode];
}
const modeOf = (space) => modeOfSpace(space);
// the maps of a space; a scene in the Build bin is no one's map any more
const spaceScenes = (space) => game.scenes.filter((s) => sceneSpace(s) === space && !s.getFlag?.("world", "buildBin"));
export const isLive = (space) => !!game.journal.getName(helperJournalName(space))?.getFlag("world", LIVE);
export async function setLive(space, on) {
  const j = game.journal.getName(helperJournalName(space));
  if (!j) return false;
  if (on) await j.setFlag("world", LIVE, { at: Date.now() }); else await j.unsetFlag("world", LIVE);
  return true;
}

// a player's character: a character sheet or anything a player owns; a fallen PC's kept sheet is nobody's (#82)
const isPCSheet = (x) => !!x && !x.getFlag?.("world", "fallen") && (x.type === "character" || !!x.hasPlayerOwner);
// ---------- what the engine is told about a token ----------
export function isPlayerToken(t) {
  const x = t?.actorId ? game.actors.get(t.actorId) : null;
  return isPCSheet(x);
}
// the pictures the players' own characters wear: never given to an NPC when another fits
export function pcPictures() {
  const out = new Set();
  for (const x of game.actors ?? []) {
    if (!isPCSheet(x)) continue;
    const src = x.prototypeToken?.texture?.src;
    if (src) out.add(src);
  }
  return out;
}
export function info(t) {
  const x = t.actorId ? game.actors.get(t.actorId) : null;
  const sys = (t.actorLink ? x : (t.actor ?? x))?.system ?? x?.system;
  return {
    id: t.id, name: t.name, img: t.texture?.src ?? null, displayName: t.displayName,
    isPC: isPCSheet(x),
    actorId: t.actorId ?? null, actorName: x?.name ?? "", actorLink: !!t.actorLink, actorType: x?.type ?? null,
    protoImg: x?.prototypeToken?.texture?.src ?? null,
    species: sys?.details?.species?.value ?? null, sex: sys?.details?.gender?.value ?? null,
    flag: foundry.utils.deepClone(t.getFlag?.("world", FLAG) ?? t.flags?.world?.[FLAG] ?? null),
    plain: !!(t.getFlag?.("world", "malusPlain") ?? t.flags?.world?.malusPlain),   // a plain picture this sync gave it
    plainWas: (t.getFlag?.("world", "malusPlain") ?? t.flags?.world?.malusPlain)?.was ?? null,
    plainNamed: (t.getFlag?.("world", "malusPlain") ?? t.flags?.world?.malusPlain)?.named ?? null,   // a named book person shown as a stranger (Build 2)
  };
}

// ---------- dressing a scene ----------
function updatesOf(plan) {
  const ups = [];
  for (const r of plan.rows) {
    if (!r.change) continue;
    const u = { _id: r.id };
    if (r.change.name) u.name = r.change.name;
    if (r.change.img) u["texture.src"] = r.change.img;
    if (r.change.displayName != null) u.displayName = r.change.displayName;
    for (const [k, v] of Object.entries(r.change.flag ?? {})) u[`flags.world.${FLAG}.${k}`] = v;
    if (r.change.plain) u["flags.world.malusPlain"] = { ...r.change.plain, at: Date.now() };
    ups.push(u);
  }
  return ups;
}
// a person's own actor (a hireling) that wears a silhouette gets the picture its token was given, on its prototype token
// and as its portrait when that is a silhouette too, so every map shows the same face (no question marks, 2026-11-21)
async function plainActor(actor, img) {
  if (!actor || !img || actor.type === "character" || actor.hasPlayerOwner) return false;
  const up = {};
  if (E.isBlank(L(), actor.prototypeToken?.texture?.src)) up["prototypeToken.texture.src"] = img;
  if (E.isBlank(L(), actor.img)) up.img = E.portraitOf(L(), img);
  if (!Object.keys(up).length) return false;
  up["flags.world.malusPlain"] = { was: { img: actor.img ?? null, token: actor.prototypeToken?.texture?.src ?? null }, at: Date.now() };
  try { await actor.update(up); return true; } catch (e) { console.warn(`Malus DM | looks: actor "${actor.name}" not given its picture`, e); return false; }
}
async function plainActors(plan) {
  for (const r of plan.rows) if (r.how === "plain" && r.change && r.look?.linked && r.actorId) await plainActor(game.actors.get(r.actorId), r.look.img);
}
// plan (and, unless dry, apply) one scene. auto: tie by own actor and name even before the sweep (open does that)
export async function dressScene(scene, { auto = null, aliases = false, dry = false, extra = null } = {}) {
  if (!scene || !game.user.isGM) return { rows: [], ambiguous: [], changed: 0 };
  const space = sceneSpace(scene), mode = modeOf(space);
  await loadList();
  let cards = await loadCards(mode);
  const unseen = (c) => scene.tokens.some((t) => { const s = t.getFlag?.("world", FLAG)?.card; return !!s && !c.has(String(s)); });
  if (cards && unseen(cards)) cards = await loadCards(mode, true);   // a card newer than the 2-second cache
  // no bridge: no cards, so tied tokens are left alone; people in a silhouette still get a plain picture
  const plan = E.planScene(scene.tokens.map(info), cards ?? null, L(), { auto: auto ?? isLive(space), aliases, shun: pcPictures() });
  const ups = updatesOf(plan);
  if (extra) for (const u of ups) Object.assign(u, extra(u));
  if (!dry && ups.length) { await scene.updateEmbeddedDocuments("Token", ups, { animate: false, malusLooks: true }); await plainActors(plan); }
  const plain = plan.rows.filter((r) => r.how === "plain" && r.change).length;
  const named = plan.rows.filter((r) => r.how === "named" && r.change).length;
  return { ...plan, changed: dry ? 0 : ups.length, planned: ups.length, plain, named, ...(cards ? {} : { noBridge: true }) };
}

// ---------- the sync (table GM only) ----------
// It runs every 3 seconds, on a new token and on a map loading. A window the browser throttles (minimized and silent,
// as the Gamemaster window is overnight) runs that 3-second timer up to a minute apart, but a socket message still
// wakes it at once: nudge() asks the table GM's sync to run now (the build test does it after each card it writes).
let busy = false, again = false, soon = null;
const CHANNEL = "module.malus-narrator";
export async function tick() {
  if (!game.user?.isGM || !tableGM()) return;
  if (busy) { again = true; return; }                     // a nudge during a run: one more run straight after
  busy = true;
  try {
    await loadList();
    for (const space of ["campaign", "sandbox"]) {
      const mode = modeOf(space);
      const cards = await loadCards(mode, true);           // no bridge: no cards, so tied tokens are left alone
      const live = isLive(space), rows = [], shown = {}, worn = {}, pcs = pcPictures();
      for (const scene of spaceScenes(space)) {
        if (!scene.tokens.size) continue;
        const plan = E.planScene(scene.tokens.map(info), cards ?? null, L(), { auto: live, shun: pcs });
        const ups = updatesOf(plan);
        if (ups.length) {
          try { await scene.updateEmbeddedDocuments("Token", ups, { animate: false, malusLooks: true }); await plainActors(plan); }
          catch (e) { console.warn(`Malus DM | looks: "${scene.name}" not dressed`, e); }
        }
        for (const r of plan.rows) {
          if (r.how === "plain") continue;                 // nobody's card: not for the safety net
          if (r.how === "named") {                         // a named book person with no card (Build 2): the DM is told
            rows.push({ scene: scene.name, scene_id: scene.id, token: r.look.name, id: r.id, slug: null, known: false, meet: false, how: "named", named: r.look.named });
            continue;
          }
          const t = scene.tokens.get(r.id), f = t?.getFlag("world", FLAG) ?? {};
          rows.push({ scene: scene.name, scene_id: scene.id, token: r.look.name, id: r.id, slug: r.slug ?? null,
            known: r.look.state === "known", meet: f.known === true, how: r.how });
          if (r.slug && f.shown) { const at = Number(f.at ?? 0); if (!shown[r.slug] || at > shown[r.slug].at) shown[r.slug] = { shown: f.shown, seenToken: f.seen?.token ?? "", at }; }
          if (r.slug && r.look.state === "known" && r.look.img && !worn[r.slug]) worn[r.slug] = r.look.img;
        }
      }
      if (!cards) continue;
      S.shown[mode] = shown; S.worn[mode] = worn;
      await report(mode, rows);
    }
  } catch (e) {
    console.warn("Malus DM | looks", e);
  }
  busy = false;
  if (again) { again = false; later(50); }
}
function later(ms = 400) { clearTimeout(soon); soon = setTimeout(tick, ms); }
export function nudge() {
  try { game.socket.emit(CHANNEL, { malusLooks: { op: "tick" } }); } catch (e) { /* no socket: this window only */ }
  later(50);
  return true;
}

// the tied tokens, for the bridge's safety-net line (sent when it changes, else once a minute)
async function report(mode, rows) {
  const key = JSON.stringify(rows.map((r) => [r.id, r.slug, r.known, r.meet, r.token, r.named ?? null]));
  if (S.reported[mode] === key && Date.now() - (S.reportedAt[mode] ?? 0) < 60e3) return;
  try {
    await fetch(`${BRIDGE}/looks-report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode, tokens: rows }) });
    S.reported[mode] = key; S.reportedAt[mode] = Date.now();
  } catch (e) { /* bridge not running */ }
}

// ---------- the journal picture (people.js) ----------
export function journalPicture(mode, name) {
  const cards = S.cards[mode];
  if (!cards || !S.list) return null;
  const card = [...cards.values()].find((c) => c.met && lc(c.name) === lc(name));
  if (!card) return null;
  // the picture their known token wears on a map: the page shows what the players see (PC step, 2026-11-20)
  const worn = S.worn[mode]?.[card.slug];
  if (worn) return E.portraitOf(L(), worn);
  const sandbox = mode === "tutorial";
  const actor = game.actors.find((x) => (lc(x.name) === lc(card.actor || card.name)) && x.type !== "character"
    && !!(x.getFlag?.("world", "sandbox") || x.getFlag?.("world", "tutorialNPC")) === sandbox) ?? null;
  const sh = S.shown[mode]?.[card.slug];
  const p = E.cardPicture(card, L(), { protoImg: actor?.prototypeToken?.texture?.src ?? null, species: actor?.system?.details?.species?.value,
    sex: actor?.system?.details?.gender?.value, shown: sh?.shown ?? null, seenToken: sh?.seenToken, shun: pcPictures() });
  return p?.portrait ?? p?.token ?? null;
}

// ---------- the Scene Maker's hands ----------
function cardByName(cards, n) {
  if (!cards || !n) return null;
  const k = lc(n);
  const hits = [...cards.values()].filter((c) => lc(c.name) === k || (c.aliases ?? []).some((a) => lc(a) === k));
  return hits.length === 1 ? hits[0] : null;
}
const actorInfo = (actor) => ({ protoImg: actor?.prototypeToken?.texture?.src ?? null, actorName: actor?.name ?? "",
  species: actor?.system?.details?.species?.value ?? null, sex: actor?.system?.details?.gender?.value ?? null,
  isPC: isPCSheet(actor) });

// cast: the look a new token is made with, so a player never glimpses a real name. null: not a carded person
// (a crowd, a beast, a nameless foe), made as before. w: {card?, as?, label?, name, picture?, face?, known?}
export async function castLook(space, w, actor) {
  const mode = modeOf(space);
  await loadList();
  const cards = await loadCards(mode, true);           // fresh: a card written a moment ago must be seen (PC step, 2026-11-20)
  const named = [w.label, w.name].map((x) => cardByName(cards, x)).find(Boolean) ?? null;
  const slug = w.card ? String(w.card) : named?.slug ?? null;
  const card = slug ? (cards?.get(slug) ?? { slug, name: "", met: false, placeholder: true }) : null;
  if (!slug && !w.picture && !w.face && w.known == null) return null;
  const ai = actorInfo(actor);
  if (ai.isPC) return null;
  const labelIsName = !!named && [w.label, w.name].some((x) => x && cardByName(cards, x)?.slug === named.slug);
  const as = w.as ?? (w.label && !labelIsName ? w.label : null);
  const flag = { v: 1, card: slug ?? "", as: as ?? null, picture: w.picture ?? null, face: w.face ? lc(w.face) : null,
    known: w.known === true ? true : null, at: Date.now() };
  const look = E.tokenLook({ id: "new", name: as ?? actor?.prototypeToken?.name ?? actor?.name ?? "", img: ai.protoImg, ...ai, flag }, card, L(), { shun: pcPictures() });
  return { flag, name: look.name, img: look.img, state: look.state, slug, noBridge: !cards, bad: look.bad ?? [] };
}

// cast: the pictures new tokens are made with when the person is tied to no card and the actor wears a silhouette (no
// question marks, 2026-11-21): one per name, kept off pictures already on the map while another fits. null: not a
// person (a beast), or the actor wears a real picture. linked: the actor's own token (a hireling), seeded by the actor,
// and its prototype gets the picture too. Returns [{img, key}].
export async function castPlain(scene, actor, names, { linked = false } = {}) {
  await loadList();
  const ai = actorInfo(actor);
  if (!actor || ai.isPC || !names?.length) return null;
  const pcs = pcPictures();
  const worn = new Set((scene?.tokens ?? []).filter((t) => !isPlayerToken(t)).map((t) => t.texture?.src).filter((x) => x && !E.isBlank(L(), x)));
  const out = [];
  // a named book person tied to no card (Build 2): made with a stranger's name and picture, so a player never glimpses
  // the real one; [{img, key, name, named, was}]. Their actor is left as the book made it.
  const nm = E.namedOf(L(), { actorName: ai.actorName, protoImg: ai.protoImg, isPC: false });
  if (nm) {
    for (const n of names) {
      const tok = { id: `${scene?.id ?? ""}:${n}`, name: n, img: ai.protoImg, isPC: false, actorId: actor.id, actorName: ai.actorName,
        actorLink: !!linked, actorType: actor.type ?? null, species: ai.species, sex: ai.sex };
      const look = E.namedLook(tok, L(), { worn, shun: pcs, entry: nm });
      if (look.img) worn.add(look.img);
      out.push({ img: look.img, key: look.key, name: look.name, named: nm.actor, was: { img: ai.protoImg, name: n } });
    }
    return out;
  }
  if (!E.isBlank(L(), ai.protoImg)) return null;
  for (const n of names) {
    const tok = { id: `${scene?.id ?? ""}:${n}`, name: n, img: ai.protoImg, isPC: false, actorId: actor.id, actorName: ai.actorName,
      actorLink: !!linked, actorType: actor.type ?? null, species: ai.species, sex: ai.sex };
    const look = E.plainLook(tok, L(), { worn, shun: pcs });
    if (!look) return null;
    worn.add(look.img);
    out.push({ img: look.img, key: look.key });
  }
  if (linked) await plainActor(actor, out[0].img);
  return out;
}
// the DM Helper's hire: the picture a new hireling's actor is made with when its profile wears a silhouette, for the
// words given (the profile: "Porter", "Scribe"), species and sex; seeded by the name. null: no silhouette, or no list.
// {token, portrait (only when the portrait is a silhouette too), key}
export async function plainFor({ text = "", species = null, sex = null, seed = "", token = null, portrait = null } = {}) {
  await loadList();
  if (!S.list || !E.isBlank(L(), token)) return null;
  const sp = E.personSpecies({ species, actorType: "npc" });
  if (!sp) return null;
  const e = E.pick(L(), { text, species: sp, sex: E.normSex(sex) ?? E.sexOfWords(text), seed: seed || text, shun: pcPictures() });
  if (!e) return null;
  return { token: e.token, portrait: E.isBlank(L(), portrait) ? (e.portrait || e.token) : null, key: e.key };
}

// find tokens by id or exact name: on the scene first, else on every map of the space
function findTokens(space, scene, who) {
  const w = String(who ?? "").trim();
  if (!w) return { error: "give who: the token's name as it reads now, or its id" };
  const byId = (s) => s.tokens.get(w);
  const byName = (s) => s.tokens.filter((t) => lc(t.name) === lc(w) && !isPlayerToken(t));
  if (scene) {
    const t = byId(scene);
    if (t) return { hits: [t] };
    const n = byName(scene);
    if (n.length) return { hits: n };
  }
  for (const s of spaceScenes(space)) { const t = byId(s); if (t) return { hits: [t] }; }
  return { hits: spaceScenes(space).flatMap(byName) };
}
const where = (t) => `"${t.name}" [${t.id}] on "${t.parent?.name}"`;
function samePerson(space, t, slug) {
  const out = [];
  for (const s of spaceScenes(space)) for (const x of s.tokens) {
    if (x.id === t.id || isPlayerToken(x)) continue;
    const f = x.getFlag("world", FLAG);
    if (f?.untied) continue;
    if ((slug && f?.card === slug) || (x.actorLink && t.actorLink && x.actorId === t.actorId)) out.push(x);
  }
  return out;
}
async function writeFlag(t, flag) {
  const up = { _id: t.id };
  for (const [k, v] of Object.entries(flag)) up[`flags.world.${FLAG}.${k}`] = v;
  await t.parent.updateEmbeddedDocuments("Token", [up], { animate: false, malusLooks: true });
}
async function dressAll(scenes) {
  const done = new Map();
  for (const s of scenes) if (s && !done.has(s.id)) done.set(s.id, await dressScene(s, {}));
  return done;
}

// meet {who, name?, picture?, card?, known?}: the party now knows this token's person (known: false takes it back)
export async function meet(space, scene, a = {}) {
  const mode = modeOf(space);
  await loadList(true);
  const cards = await loadCards(mode, true);
  const found = findTokens(space, scene, a.who);
  if (found.error) return found.error;
  if (!found.hits.length) return `meet: no NPC token "${a.who}" on ${scene ? `"${scene.name}" or ` : ""}any map of the ${space}. where {} lists the tokens.`;
  if (found.hits.length > 1) return `meet: ${found.hits.length} tokens answer to "${a.who}", nothing changed. Give who: the id: ${found.hits.map(where).join("; ")}.`;
  const t = found.hits[0];
  if (isPlayerToken(t)) return `meet: "${t.name}" is a player's token; those are never changed.`;
  if (a.picture && !E.resolve(L(), a.picture)) return `meet: no picture "${a.picture}" in the list, nothing changed. faces {want: "<trade>"} lists them; a woodcut is a file path.`;
  const f = foundry.utils.deepClone(t.getFlag("world", FLAG) ?? {});
  const tie = f.card ? { slug: f.card } : E.tieFor(info(t), cards ?? new Map(), { auto: true, aliases: true });
  const slug = a.card ? String(a.card) : (tie?.slug ?? cardByName(cards, a.name)?.slug ?? null);
  const card = slug && cards ? cards.get(slug) ?? null : null;
  const before = info(t), was = E.tokenLook(before, card, L(), {});
  const knownNow = a.known !== false;
  const flag = { v: 1, card: slug ?? "", known: knownNow, disguise: null, untied: null, at: Date.now() };
  if (!f.as && !tie?.slug && was?.state !== "known") flag.as = was?.name ?? t.name;   // an untied stranger keeps its description
  if (a.name) flag.name = String(a.name).trim();
  if (a.picture) flag.shown = String(a.picture).trim();
  if (card) flag.seen = { name: card.name, token: card.token ?? "" };
  const pw = t.getFlag("world", "malusPlain")?.was ?? null;   // what the sync's plain or named look replaced
  if (!f.was) flag.was = { name: pw?.name ?? t.name, img: pw?.img ?? t.texture?.src ?? null, displayName: pw?.displayName ?? t.displayName ?? null };
  await writeFlag(t, flag);
  // the same person on the other maps of the space
  const others = knownNow ? samePerson(space, t, slug) : [];
  for (const x of others) {
    const g = { known: true, card: slug ?? x.getFlag("world", FLAG)?.card ?? "", at: flag.at };
    if (flag.name) g.name = flag.name;
    if (flag.shown) g.shown = flag.shown;
    if (flag.seen) g.seen = flag.seen;
    await writeFlag(x, g);
  }
  await dressAll([t.parent, ...others.map((x) => x.parent)]);
  const now = t.parent.tokens.get(t.id);
  const look = E.tokenLook(info(now), card, L(), {});
  const img = now.texture?.src ?? look.img, key = L().byPath.get(img)?.key ?? null, own = look.how === "own" && img === look.img;
  look.key = key; look.img = img;
  const pic = key ?? (own ? "their own art" : img);
  const elsewhere = others.length ? ` Also on: ${[...new Set(others.map((x) => `"${x.parent.name}"`))].join(", ")}.` : "";
  const noBridge = cards ? "" : " (The bridge is not running: worked from the arguments and the flags only.)";
  if (!knownNow) {
    return `Taken back on "${t.parent.name}": "${before.name}" shows as "${look.name}" again.` +
      (card?.met ? ` The card ${cardDir(space)}${card.slug}.md still says met: true, so the token shows them again until it says met: false.` : "") + noBridge;
  }
  const seenAs = card?.seen_as || flag.as || f.as || (was?.state === "stranger" ? was.name : "");
  const lines = [`met: true`, own ? "token: (leave it blank: their own art)" : `token: ${look.key ?? look.img}`, seenAs ? `seen_as: ${seenAs}` : ""].filter(Boolean);
  const todo = card ? [!card.met ? "met" : "", !own && lc(card.token) !== lc(look.key ?? look.img) ? "token" : "", seenAs && !card.seen_as ? "seen_as" : ""].filter(Boolean) : [];
  const cardLine = card
    ? `Card ${cardDir(space)}${card.slug}.md must say: ${lines.join(", ")}${todo.length ? ` (not yet: ${todo.join(", ")})` : " (it does)"}.`
    : `No card yet${slug ? ` (${slug} is not on file)` : ""}: make ${cardDir(space)}${slug ?? slugify(look.name)}.md with name: ${look.name}, ${lines.join(", ")}, and its "Players know".`;
  return `Known now on "${t.parent.name}": "${before.name}" -> "${look.name}" (picture ${pic}).${elsewhere}\n${cardLine}${noBridge}`;
}

// disguise {who, as, face?, picture?}: a known person is a stranger again on this token until meet
export async function disguise(space, scene, a = {}) {
  if (!a.as) return "disguise needs as: how the party would describe them now (\"Pilgrim\")";
  if (a.picture && !E.resolve(L(), a.picture)) return `disguise: no picture "${a.picture}" in the list. faces lists them.`;
  const found = findTokens(space, scene, a.who);
  if (found.error) return found.error;
  if (!found.hits.length) return `disguise: no NPC token "${a.who}" in the ${space}.`;
  if (found.hits.length > 1) return `disguise: ${found.hits.length} tokens answer to "${a.who}", nothing changed: ${found.hits.map(where).join("; ")}.`;
  const t = found.hits[0];
  if (isPlayerToken(t)) return `disguise: "${t.name}" is a player's token; those are never changed.`;
  const f = t.getFlag("world", FLAG) ?? {};
  const flag = { v: 1, disguise: { as: String(a.as), face: a.face ? lc(a.face) : null, picture: a.picture ?? null }, at: Date.now() };
  if (!f.was) flag.was = { name: t.name, img: t.texture?.src ?? null, displayName: t.displayName ?? null };
  if (!f.card) { const tie = E.tieFor(info(t), (await loadCards(modeOf(space))) ?? new Map(), { auto: true, aliases: true }); if (tie?.slug) flag.card = tie.slug; }
  await writeFlag(t, flag);
  await dressScene(t.parent, {});
  const now = t.parent.tokens.get(t.id);
  return `In disguise on "${t.parent.name}": "${t.name}" now shows as "${now?.name}" until meet {who: "${now?.name}"} (when the party sees through it).`;
}

// faces {want?, who?}: the fitting pictures from the list, by key
export async function faces(space, scene, a = {}) {
  await loadList(true);
  let species = a.species ?? null, sex = a.sex ?? null, want = String(a.want ?? "");
  if (a.who) {
    const found = findTokens(space, scene, a.who);
    const t = found.hits?.length === 1 ? found.hits[0] : null;
    if (t) {
      const i = info(t), f = i.flag ?? {};
      species ??= i.species; sex ??= i.sex;
      if (!want) {
        const card = f.card ? (await loadCards(modeOf(space)))?.get(f.card) : null;
        want = [card?.seen_as, f.as].filter(Boolean).join(" ");
      }
    }
  }
  const r = E.faces(L(), { want, species, sex, limit: Number(a.limit ?? 12) });
  if (!S.list) return "faces: the picture list (dm-helper/token-pictures.json) is missing: run tools\\deploy.ps1.";
  return `${r.trade ? `Fits "${want}"` : want ? `Nothing in the list fits "${want}" by trade; plain ones` : "Plain ones"}${species ? ` (${species}${sex ? `, ${sex}` : ""})` : ""}: ${r.list.join("; ")}.` +
    `\nPut one on a person: meet {who, picture: "<key>"}, and the same key in the card's token:.`;
}

// where: a tied token's state, for the DM's eyes only
export function stateOf(t) {
  if (!t || isPlayerToken(t)) return "";
  const f = t.getFlag?.("world", FLAG);
  if (!f || f.untied) return "";
  const cards = S.cards[modeOf(sceneSpace(t.parent))];
  const card = f.card && cards ? cards.get(f.card) ?? null : null;
  const look = E.tokenLook(info(t), card, L(), {});
  return look ? E.stateLine(look, f.card || null) + (f.disguise ? ", in disguise" : "") : "";
}

// the sweep {dry?, undo?}: every NPC token of the space that is plainly a card's person is tied and dressed, with
// a list of what it tied, what it changed and what it could not decide. Never guesses between two cards. After it,
// the sync ties such tokens by itself. undo: true puts back every token the sweep or the sync changed.
export async function sweep(space, a = {}) {
  const mode = modeOf(space);
  await loadList(true);
  if (!S.list) return "sweep: the picture list (dm-helper/token-pictures.json) is missing: run tools\\deploy.ps1.";
  const cards = await loadCards(mode, true);
  if (!cards) return "sweep: the bridge is not running, so the cards cannot be read. Start Malus, then sweep again.";
  const scenes = spaceScenes(space);
  if (a.undo === true) {
    let n = 0;
    for (const s of scenes) {
      const ups = [];
      for (const t of s.tokens) {
        const f = t.getFlag("world", FLAG);
        if (!f || !(f.sweep || f.auto) || isPlayerToken(t)) continue;
        const u = { _id: t.id, [`flags.world.-=${FLAG}`]: null };
        if (f.was) { u.name = f.was.name; u["texture.src"] = f.was.img; if (f.was.displayName != null) u.displayName = f.was.displayName; }
        ups.push(u);
      }
      if (ups.length) { await s.updateEmbeddedDocuments("Token", ups, { animate: false, malusLooks: true }); n += ups.length; }
    }
    await setLive(space, false);
    return `Sweep undone in the ${space}: ${n} token(s) back as they were before it (names, pictures, name display); ties made by cast or meet stay.`;
  }
  const dry = a.dry === true;
  const tied = [], changed = [], undecided = [], seen = new Set();
  let plainN = 0;
  const namedRows = [];
  for (const s of scenes) {
    if (!s.tokens.size) continue;
    const r = await dressScene(s, { auto: true, aliases: true, dry, extra: (u) => (u[`flags.world.${FLAG}.auto`] ? { [`flags.world.${FLAG}.sweep`]: true } : {}) });
    for (const row of r.rows) {
      if (row.how === "plain") { if (row.change) plainN++; continue; }
      if (row.how === "named") { namedRows.push(`"${row.look.name}" [${row.id}] on "${s.name}" is ${row.look.named}`); continue; }
      const t = s.tokens.get(row.id);
      if (row.slug) seen.add(row.slug);
      if (row.how !== "flag") tied.push(`${row.look.name} on "${s.name}" -> card ${row.slug} (${row.how === "actor" ? "its own actor" : `named "${t?.name}"`})`);
      if (row.change && (row.change.name || row.change.img)) {
        const from = row.change.flag?.was ?? { name: t?.name, img: t?.texture?.src };
        changed.push(`"${dry ? t?.name : from.name}" on "${s.name}": ${row.look.state}${row.change.name ? `, name -> "${row.look.name}"` : ""}${row.change.img ? `, picture -> ${row.look.key ?? (row.look.how === "own" ? "own art" : row.look.img)}` : ""}`);
      }
      if (row.look.bad?.length) undecided.push(`${row.look.name} on "${s.name}": no picture "${row.look.bad.join('", "')}" in the list (a key or a file path)`);
    }
    for (const x of r.ambiguous) undecided.push(`"${x.name}" [${x.id}] on "${s.name}" could be ${x.slugs.join(" or ")}: meet {who: "${x.id}", card: "<slug>"} decides`);
  }
  const lonely = [...cards.values()].filter((c) => c.met && !seen.has(c.slug)).map((c) => c.name);
  if (!dry) await setLive(space, true);
  const head = dry ? `Sweep of the ${space}, a dry run (nothing changed):` : `Sweep of the ${space} done; from now on a card's own actor or a token named as a card ties by itself:`;
  return [head,
    `Tied (${tied.length}): ${tied.join("; ") || "none"}.`,
    `${dry ? "Would change" : "Changed"} (${changed.length}): ${changed.join("; ") || "none"}.`,
    `Could not decide (${undecided.length}): ${undecided.join("; ") || "none"}.`,
    plainN ? `${dry ? "Would give" : "Gave"} ${plainN} uncarded person(s) a plain picture instead of the question mark (names unchanged).` : "",
    namedRows.length ? `Named book people with no card, shown as strangers (${namedRows.length}): ${namedRows.join("; ")}. If the party knows one: meet {who: "<id>", known: true}, and card them.` : "",
    lonely.length ? `Met cards with no token on any map (nothing to change): ${lonely.join(", ")}.` : "",
    dry ? "" : `Old looks are kept on each token: meet {op: "sweep", undo: true} puts them back.`].filter(Boolean).join("\n");
}

// untie: the token is nobody's after all (an auto-tie that was wrong); it gets its old look back
export async function untie(space, scene, a = {}) {
  const found = findTokens(space, scene, a.who);
  if (found.error) return found.error;
  if (found.hits.length !== 1) return `untie: ${found.hits.length ? `${found.hits.length} tokens answer to "${a.who}": ${found.hits.map(where).join("; ")}` : `no NPC token "${a.who}"`}.`;
  const t = found.hits[0], f = t.getFlag("world", FLAG) ?? {};
  const u = { _id: t.id, [`flags.world.-=${FLAG}`]: null };
  if (f.was) { u.name = f.was.name; u["texture.src"] = f.was.img; if (f.was.displayName != null) u.displayName = f.was.displayName; }
  await t.parent.updateEmbeddedDocuments("Token", [u], { animate: false, malusLooks: true });
  await t.parent.updateEmbeddedDocuments("Token", [{ _id: t.id, [`flags.world.${FLAG}`]: { untied: true } }], { animate: false, malusLooks: true });
  return `Untied: "${t.name}" on "${t.parent.name}" is nobody's card now and has its old look back.`;
}

export function initLooks() {
  if (globalThis.MalusLooks) return;
  globalThis.MalusLooks = {
    engine: E, info, isPlayerToken, dressScene, castLook, castPlain, plainFor, meet, disguise, faces, stateOf, sweep, untie, journalPicture,
    isLive, setLive, cards: (mode) => S.cards[mode], list: () => S.list, load: async () => { await loadList(true); await loadCards("campaign", true); await loadCards("tutorial", true); },
    tick, nudge,
  };
  if (!game.user.isGM) return;
  loadList();
  setInterval(tick, 3000);
  setTimeout(tick, 2500);
  Hooks.on("createToken", () => later(400));
  Hooks.on("canvasReady", () => later(200));
  game.socket?.on?.(CHANNEL, (m) => { if (m?.malusLooks?.op === "tick") later(50); });
  console.log("Malus DM | looks ready");
}
