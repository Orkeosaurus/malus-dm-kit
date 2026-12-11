// Malus Narrator: the look engine (token art for known characters, Build 1, 2026-11-20).
// Brief: project-files/briefs/token-art-known.md in the repo. Dustin, 2026-11-20: "characters should have their
// token icon updated the second they are not strangers anymore".
//
// One rule for what an NPC token shows: its name and its picture (its "look"). A STRANGER wears a description
// ("Hooded man") and a plain picture for what the eye can tell; a KNOWN person wears the name the party knows them
// by and a picture of their own. The same code answers for the Scene Maker's cast and meet, for the background
// sync (looks.js), for the sweep and for the picture in "People you've met", so they never disagree.
//
// No question marks (Dustin, 2026-11-21: "dont do question marks. just use token images"): no NPC token ever wears a
// silhouette (the list's blank: the WFRP4e and Core question-mark pictures, Foundry's mystery man). A hidden face wears
// one of the list's masked pictures. A person nobody has carded (a hireling, a lone stranger, a crowd, a nameless foe)
// who wears a silhouette gets a plain token picture for their label, species and sex (plainLook, planScene's "plain"
// rows); their name is left as it is. Beasts and monsters are never given a person's picture; one in a silhouette
// wears its kind's picture from the list (kinds, named like) when there is one (2026-12-11).
//
// Pure: no Foundry call in this file. Tested with plain node (tools/test/looks.test.mjs).
//
// What the engine is given:
//   a token: {id, name, img, displayName, isPC, actorId, actorName, actorLink, actorType, protoImg, species, sex, flag}
//     plain: the sync gave it a plain or named look (flags.world.malusPlain): plainWas, what it wore before; plainNamed,
//     the named person it was dressed as a stranger for (Build 2)
//     flag = flags.world.malusLook on the token (the tie), see FLAG below; protoImg = the actor's own token picture
//   a card (from the bridge's /looks): {slug, name, aliases, met, seen_as, seen_token, token, actor}
//   the picture list (dm-kit/foundry/token-pictures.json): {unknown, generic: [regex], blank: [regex], pictures:
//     [{key, token, portrait?, trades, species, sex?, plain?, masked?}]}; blank: pictures of nobody (a silhouette),
//     which no NPC token ever wears; unknown: the word ("unknown") that means a hidden face; masked: the face is hidden
//     (hooded, masked, hat pulled low); named (Build 2): [{actor, module, token?, seen_as?, like?}], every named individual of
//     an owned module's actor packs (token: the picture their actor wears; seen_as: what the eye can tell, else
//     "Stranger"; like: a picture of their kind for a creature, else theirs is kept)
//
// Named book people (Build 2, 2026-11-26): a token of a named individual of an owned module (namedOf: the actor's name
// and the picture it wears match the list's named) that is tied to no card wears a stranger's look by the same sync
// (planScene's "named" rows, the old name and picture kept in flags.world.malusPlain), and the DM is told (looks.js
// reports the row; the bridge says it once). meet {known: true} shows them as themselves; a card ties them as usual.
//
// The tie (flags.world.malusLook on a token):
//   card      the card's slug this token stands for ("" or missing: none)
//   as        the stranger description given at cast ("Hooded man"); picture: the stranger picture given at cast;
//             face: "hidden" (hooded, masked, in the dark: a masked picture, never a question mark)
//   known     true: meet said the party knows them (or known on sight); false: meet was taken back
//   name      the name given to meet; shown: the picture given to meet; seen: {name, token} the card when meet ran
//             (whichever changed last wins: a meet after the card, or the card after the meet)
//   disguise  {as, face, picture}: a known person is a stranger again on this token until meet
//   was       {name, img, displayName}: the token before the engine first changed it (the sweep can put it back)
//   auto      tied by the sync (own actor or name); sweep: tied by the sweep; untied: the DM said it is nobody's
//
// Campaign-neutral: no person, place or picture of any book is named in this file.
export const HOVER = 30;                 // CONST.TOKEN_DISPLAY_MODES.HOVER: everyone sees the name on pointing at it
export const FLAG = "malusLook";

const lc = (s) => String(s ?? "").trim().toLowerCase();
const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'");
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// a small stable hash: the same seed gives the same pick in every window and every run
export function hash(s) {
  let h = 5381;
  const t = String(s ?? "");
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h;
}

// ---------- the picture list ----------
const compiled = new WeakMap();
export function index(list) {
  if (!list) list = { pictures: [] };
  if (compiled.has(list)) return compiled.get(list);
  const blank = (list.blank ?? ["(^|/)unknown\\.(png|webp|svg)$", "mystery-man"]).map((g) => { try { return new RegExp(g, "i"); } catch { return null; } }).filter(Boolean);
  // a silhouette is never a picture anyone wears, even if a list still names one
  const pictures = (list.pictures ?? []).filter((e) => e && e.key && e.token && !blank.some((r) => r.test(String(e.token)))).map((e) => ({
    ...e, key: String(e.key), trades: (e.trades ?? []).map(fold).filter(Boolean),
    species: [].concat(e.species ?? []).map(normSpecies).filter(Boolean), sex: normSex(e.sex),
  }));
  const byKey = new Map(), byPath = new Map();
  for (const e of pictures) {
    byKey.set(lc(e.key), e);
    byPath.set(e.token, e);
    if (e.portrait) byPath.set(e.portrait, e);
  }
  const generic = (list.generic ?? []).map((g) => { try { return new RegExp(g, "i"); } catch { return null; } }).filter(Boolean);
  // named individuals by folded actor name; token: a glob ("thugs*.webp") made a regex
  const named = new Map();
  for (const e of list.named ?? []) {
    if (!e?.actor) continue;
    const k = fold(e.actor);
    const re = e.token ? new RegExp(`^${String(e.token).split("*").map(reEsc).join(".*")}$`, "i") : null;
    if (!named.has(k)) named.set(k, []);
    named.get(k).push({ ...e, re });
  }
  // a picture of each kind of creature (the named list's like pictures: "orc", "skaven"), for a creature that must not
  // wear a person's picture and has none of its own
  const kinds = new Map();
  for (const e of list.named ?? []) if (e?.like && e.seen_as && !kinds.has(fold(e.seen_as))) kinds.set(fold(e.seen_as), String(e.like));
  for (const [k, v] of Object.entries(list.kinds ?? {})) kinds.set(fold(k), String(v));
  const L = { pictures, byKey, byPath, generic, blank, named, kinds, unknown: lc(list.unknown ?? "unknown"), raw: list };
  compiled.set(list, L);
  return L;
}

// a key from the list ("pedlar") or a file path (a woodcut); null when it is neither, or a silhouette
export function resolve(L, v) {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  const e = L.byKey.get(lc(s));
  if (e) return { key: e.key, token: e.token, portrait: e.portrait || e.token };
  if (/[\\/]/.test(s) && /\.(webp|png|jpe?g|gif|svg|avif)$/i.test(s) && !isBlank(L, s)) return { key: null, token: s, portrait: s };
  return null;
}
// a silhouette: the question-mark pictures and Foundry's mystery man (the list's blank)
export function isBlank(L, img) {
  return !!img && L.blank.some((r) => r.test(String(img)));
}
// a picture that says nothing about who someone is: one of the list's, a Foundry default, or none
export function isGeneric(L, img) {
  if (!img) return true;
  const p = String(img);
  return L.byPath.has(p) || L.generic.some((r) => r.test(p));
}
export function portraitOf(L, img) {
  const e = img ? L.byPath.get(String(img)) : null;
  return e ? (e.portrait || e.token) : img ?? null;
}

// ---------- species, sex, words ----------
export function normSpecies(v) {
  const s = fold(v);
  if (!s) return null;
  if (/elf|eonir|asur|elves/.test(s)) return "elf";
  if (/dwar/.test(s)) return "dwarf";
  if (/halfl|hobbit|mootl/.test(s)) return "halfling";
  if (/gnome/.test(s)) return "gnome";
  if (/ogre/.test(s)) return "ogre";
  if (/human|man|reik|imperial/.test(s)) return "human";
  return s;
}
export function normSex(v) {
  const s = fold(v);
  if (!s) return null;
  if (/^(f|w)|female|woman/.test(s)) return "female";
  if (/^m|male/.test(s)) return "male";
  return null;
}
const SEX_WORDS = {
  female: ["woman", "women", "lass", "girl", "lady", "wife", "widow", "mother", "daughter", "sister", "maid", "maiden", "crone",
    "matron", "dame", "goodwife", "mistress", "hag", "nun", "priestess", "innkeeper's wife", "fishwife", "her", "she"],
  male: ["man", "men", "lad", "boy", "fellow", "gentleman", "husband", "father", "son", "brother", "sir", "old man", "monk", "priest",
    "his", "he", "chap", "lord"],
};
// the sex the words tell ("hooded woman"), or null
export function sexOfWords(text) {
  const t = fold(text);
  if (!t) return null;
  const has = (w) => new RegExp(`(^|[^a-z'])${reEsc(w)}($|[^a-z])`).test(t);
  const f = SEX_WORDS.female.some(has), m = SEX_WORDS.male.some(has);
  return f && !m ? "female" : m && !f ? "male" : null;
}
function tradeScore(text, trades) {
  let n = 0;
  for (const tr of trades) if (new RegExp(`(^|[^a-z])${reEsc(tr)}(e?s)?($|[^a-z])`).test(text)) n++;
  return n;
}

// ---------- the pick ----------
// Best match of the words to the pictures' trades, then species and sex; never the picture the person wears as
// a stranger when another fits; not one already worn on the map (avoid) when another fits; ties by the seed
// (the card's slug), so the same person gets the same pick everywhere without it being stored.
export function rank(L, { text = "", species = null, sex = null, plainOnly = false } = {}) {
  const sp = normSpecies(species), sx = normSex(sex) ?? sexOfWords(text);
  const usable = L.pictures.filter((e) => !e.hidden);
  const fits = (e) => (!sp || !e.species.length || e.species.includes(sp)) && (!sx || !e.sex || e.sex === sx);
  let pool = usable.filter(fits);
  if (!pool.length) pool = usable.filter((e) => !sp || !e.species.length || e.species.includes(sp));
  if (!pool.length) pool = usable;
  const t = fold(text);
  const scored = pool.map((e) => ({ e, s: plainOnly ? 0 : tradeScore(t, e.trades) }));
  const best = Math.max(0, ...scored.map((x) => x.s));
  let fit = best > 0 ? scored.filter((x) => x.s === best).map((x) => x.e) : [];
  const trade = fit.length > 0;
  if (!fit.length) fit = pool.filter((e) => e.plain);
  if (!fit.length) fit = usable.filter((e) => e.plain && (!sp || !e.species.length || e.species.includes(sp)));
  if (!fit.length) fit = pool;
  return { fit: [...fit].sort((p, q) => p.key.localeCompare(q.key)), trade, best };
}
export function pick(L, { text = "", species = null, sex = null, seed = "", avoid = null, not = null, plainOnly = false, shun = null } = {}) {
  let { fit } = rank(L, { text, species, sex, plainOnly });
  if (!fit.length) return null;
  // a player's own picture: never on an NPC while any other picture fits (a plain one of their kind instead)
  if (shun?.size) {
    const ok = (e) => !shun.has(e.token);
    let f2 = fit.filter(ok);
    if (!f2.length) f2 = rank(L, { species, sex, plainOnly: true }).fit.filter(ok);
    if (f2.length) fit = f2;
  }
  const notIt = (e) => !not || (e.key !== not && e.token !== not);
  const a1 = fit.filter((e) => notIt(e) && !avoid?.has?.(e.token));
  const a2 = fit.filter(notIt);
  let from = a1.length ? a1 : a2;
  // the only fitting picture is the one they wore as a stranger: a plain one of their own instead, so the look changes
  if (!from.length && not && !plainOnly) {
    const plain = rank(L, { species, sex, plainOnly: true }).fit.filter(notIt);
    from = plain.filter((e) => !avoid?.has?.(e.token));
    if (!from.length) from = plain;
  }
  if (!from.length) from = fit;
  return from[hash(seed) % from.length];
}

// a hidden face (hooded, masked, in the dark): one of the masked pictures that fits species and sex, else a plain one
export function maskedPick(L, { species = null, sex = null, seed = "", shun = null } = {}) {
  const sp = normSpecies(species), sx = normSex(sex);
  let pool = L.pictures.filter((e) => e.masked && !e.hidden && (!sp || !e.species.length || e.species.includes(sp)));
  const bySex = pool.filter((e) => !sx || !e.sex || e.sex === sx);
  if (bySex.length) pool = bySex;
  if (shun?.size) { const ok = pool.filter((e) => !shun.has(e.token)); if (ok.length) pool = ok; }
  if (!pool.length) return pick(L, { species, sex, seed, plainOnly: true, shun });
  pool = [...pool].sort((p, q) => p.key.localeCompare(q.key));
  return pool[hash(seed) % pool.length];
}

// ---------- people nobody has carded (no question marks, 2026-11-21) ----------
const PEOPLE = new Set(["human", "dwarf", "halfling", "elf"]);
const NOT_PEOPLE = /beast|lizard|skaven|\brat|orc|goblin|greenskin|snotling|ogre|troll|giant|undead|vampire|daemon|demon|mutant|chaos|fimir|zombie|skeleton|ghoul|ghost|wight|wraith|spirit|animal|monster/;
// the species the list has pictures for, when the token is one of those people; null for a beast or a monster
export function personSpecies(tok) {
  const s = fold(tok?.species);
  if (!s || s === "varies") return tok?.actorType === "npc" ? "human" : null;
  if (NOT_PEOPLE.test(s)) return null;
  const n = normSpecies(s);
  return PEOPLE.has(n) ? n : null;
}
// words in a label or actor name that say it is no person (a cultist or a mutant is still a person)
const CREATURE_WORDS = /\b(daemon|demon|daemonette|bloodletter|plaguebearer|nurgling|horror|fury|furies|skaven|clanrat|stormvermin|rat ogre|orc|goblin|hobgoblin|snotling|gnoblar|ogre|troll|giant|undead|vampire|zombie|skeleton|ghoul|ghost|wight|wraith|banshee|beastm[ae]n|gor|ungor|bestigor|minotaur|fimir|dragon|wyvern|griffon|manticore|chimera|wolf|wolves|bear|boar|spider|giant rat|bat|snake|serpent)s?\b/;
// not a person (a beast, a daemon, a monster): its species says so, or its label or actor name names such a kind (a Core
// Human cast as "Daemon"). Never given a person's picture from the list (Dustin, 2026-11-26: daemons wore human tokens).
export function isCreature(tok) {
  if (!tok || tok.isPC) return false;
  if (!personSpecies(tok)) return true;
  const words = fold([String(tok.name ?? "").replace(/\s*\d+$/, ""), tok.flag?.as, tok.actorName].filter(Boolean).join(" "));
  return CREATURE_WORDS.test(words);
}
// a picture of the creature's kind from its words (label, actor name, species), or null
export function kindPicture(L, tok) {
  if (!L?.kinds?.size) return null;
  const words = fold([tok?.flag?.as, String(tok?.name ?? "").replace(/\s*\d+$/, ""), tok?.actorName, tok?.species].filter(Boolean).join(" "));
  let best = null;
  for (const [k, img] of L.kinds) if (new RegExp(`(^|[^a-z])${reEsc(k)}s?($|[^a-z])`).test(words) && (!best || k.length > best[0].length)) best = [k, img];
  return best ? best[1] : null;
}
// what a creature wears when the look engine changes it: its own picture (never a silhouette), else one of its kind
function creatureImg(L, tok, ...also) {
  for (const x of [tok.protoImg, ...also, tok.img]) if (x && !isBlank(L, x) && !L.byPath.has(String(x))) return x;
  return kindPicture(L, tok) ?? tok.img ?? tok.protoImg ?? null;
}
// A person who wears a silhouette and is tied to no card: a plain token picture for the label ("Bandit 2": the outlaw;
// "Market crowd 3": a plain one), species and sex. The name is left as it is. Someone with their own actor (a hireling)
// is seeded by the actor, so they look the same on every map; others by the token, kept off pictures already on the map
// (worn) while another fits. null: not a person, or not wearing a silhouette.
export function plainLook(tok, L, { worn = null, shun = null } = {}) {
  if (!tok || tok.isPC || !isBlank(L, tok.img)) return null;
  const sp = personSpecies(tok);
  // an enemy creature in a silhouette (Dustin, 2026-12-11: "have the dm pick portraits for enemies as well as npcs";
  // book goblins wear the system's question mark): its own actor's picture when it has a real one, else its kind's
  if (!sp) {
    const own = tok.protoImg && !isBlank(L, tok.protoImg) && !L.byPath.has(String(tok.protoImg)) ? tok.protoImg : null;
    const k = own ?? kindPicture(L, tok);
    return k ? { state: "plain", name: tok.name, img: k, key: L.byPath.get(k)?.key ?? null, linked: !!tok.actorLink && !!tok.actorId } : null;
  }
  // a person's actor cast as a creature ("Daemon" on a Core Human): a picture of that kind when the list has one
  if (isCreature(tok)) {
    const k = kindPicture(L, tok);
    return k ? { state: "plain", name: tok.name, img: k, key: L.byPath.get(k)?.key ?? null, linked: !!tok.actorLink && !!tok.actorId } : null;
  }
  const label = String(tok.name ?? "").replace(/\s*\d+$/, "").trim();
  const text = [label, tok.actorName && lc(tok.actorName) !== lc(label) ? tok.actorName : ""].filter(Boolean).join(" ");
  const linked = !!tok.actorLink && !!tok.actorId;
  const e = pick(L, { text, species: sp, sex: normSex(tok.sex) ?? sexOfWords(text), seed: linked ? tok.actorId : (tok.id || label), avoid: linked ? null : worn, shun });
  if (!e) return null;
  return { state: "plain", name: tok.name, img: e.token, key: e.key, linked };
}

// ---------- named book people (Build 2) ----------
// The list's named entry for this token's actor: its name matches and it wears that person's picture (a world actor
// the DM made with the same name and another picture is not them). null: not a named individual, or a PC.
export function namedOf(L, tok) {
  if (!tok || tok.isPC || !tok.actorName || !L?.named?.size) return null;
  const hits = L.named.get(fold(tok.actorName));
  if (!hits) return null;
  const img = String(tok.protoImg ?? "");
  return hits.find((e) => (e.re ? e.re.test(img) : (!img || isBlank(L, img)))) ?? null;
}
// the name a named person is known by: the actor's name without the book's label ("Arwin (Guard)": "Arwin")
export function namedName(e) {
  return String(e?.actor ?? "").replace(/\s*\([^)]*\)\s*$/, "").trim();
}
// does this token name give the person away? (their name, or one of its words of three letters or more)
export function givesAway(e, name) {
  const t = fold(name);
  if (!t) return true;
  const words = fold(namedName(e)).replace(/[^a-z0-9' -]/g, " ").split(/[\s-]+/).map((w) => w.replace(/^'+|'+$/g, "")).filter((w) => w.length >= 3);
  const stop = new Set(["the", "of", "von", "van", "der", "and", "chief", "king", "queen", "lord", "warlord", "brother", "old", "big", "little"]);
  return words.filter((w) => !stop.has(w)).some((w) => new RegExp(`(^|[^a-z])${reEsc(w)}($|[^a-z])`).test(t));
}
// A named person tied to no card: a stranger's look. The name: the DM's own label when it does not give them away,
// else what the eye can tell (seen_as) or "Stranger". The picture: a person gets one from the list for seen_as (a guard
// in uniform), else a plain one for their species and sex, never their own art; a creature gets a picture of its kind
// (like) or keeps its own (a dragon looks like a dragon). worn/shun as plainLook.
export function namedLook(tok, L, { worn = null, shun = null, entry = null } = {}) {
  const e = entry ?? namedOf(L, tok);
  if (!e) return null;
  const name = givesAway(e, tok.name) ? (e.seen_as || "Stranger") : String(tok.name).trim();
  const sp = personSpecies(tok) ?? (/^(human|dwarf|halfling|elf)$/.test(normSpecies(tok.species) ?? "") ? normSpecies(tok.species) : null);
  let img = tok.img ?? null, key = null;
  if (sp && !e.like) {
    const linked = !!tok.actorLink && !!tok.actorId;
    const text = e.seen_as || "";
    const p = pick(L, { text, species: sp, sex: normSex(tok.sex) ?? sexOfWords(text), seed: linked ? tok.actorId : (tok.id || e.actor), avoid: linked ? null : worn, shun, plainOnly: !text });
    if (p) { img = p.token; key = p.key; }
  } else if (e.like) {
    img = e.like; key = L.byPath.get(e.like)?.key ?? null;
  }
  return { state: "stranger", name, img, key, named: e.actor, displayName: HOVER };
}

// ---------- the look ----------
function base(tok) { return tok?.flag ?? {}; }

// the stranger look: a description and a plain picture, never the person's own art
export function strangerLook(tok, card, L, seed = "", ctxShun = null) {
  const f = base(tok), d = f.disguise || null;
  const generic = isGeneric(L, tok.protoImg);
  const name = (d?.as || f.as || card?.seen_as || (card ? "Stranger" : (generic ? tok.name : "Stranger")) || "Stranger").trim();
  const v = d ? d.picture : (f.picture || card?.seen_token);
  const face = lc(d ? d.face : f.face);
  let r = null;
  const bad = [];
  if (v && lc(v) !== L.unknown && lc(v) !== "unknown") { r = resolve(L, v); if (!r) bad.push(String(v)); }
  // a creature keeps its own picture (or one of its kind): never a person's, masked or plain
  if (!r && isCreature(tok)) { const img = creatureImg(L, tok); r = img ? { key: L.byPath.get(img)?.key ?? null, token: img } : null; }
  if (!r && (face === "hidden" || lc(v) === "unknown" || lc(v) === L.unknown)) {
    // a hidden face: a masked picture, never a question mark (Dustin, 2026-11-21)
    const e = maskedPick(L, { species: tok.species, sex: normSex(tok.sex) ?? sexOfWords(name), seed: seed || tok.id, shun: ctxShun });
    if (e) r = { key: e.key, token: e.token };
  }
  // the actor's own picture when it is a generic one, but never a silhouette
  if (!r && tok.protoImg && generic && !isBlank(L, tok.protoImg)) r = { key: L.byPath.get(tok.protoImg)?.key ?? null, token: tok.protoImg };
  if (!r) {
    const e = pick(L, { species: tok.species, sex: normSex(tok.sex) ?? sexOfWords(name), seed: seed || tok.id, plainOnly: true, shun: ctxShun });
    if (e) r = { key: e.key, token: e.token };
  }
  return { name, img: r?.token ?? tok.img ?? null, key: r?.key ?? null, bad };
}

// what the token shows. ctx.worn: pictures already worn on this map by known people placed before (kept off when
// another picture fits); ctx.shun: the players' own pictures (kept off unless nothing else at all fits)
export function tokenLook(tok, card, L, ctx = {}) {
  if (!tok || tok.isPC) return null;
  const f = base(tok);
  const d = f.disguise || null;
  const known = !d && (card?.met === true || f.known === true);
  // the card's slug, also while the card is not loaded yet (f.card), so the pick is the same in every window
  const seed = card?.slug || f.card || f.name || tok.id || "";
  const stranger = strangerLook(tok, card, L, seed, ctx.shun ?? null);
  if (!known) return { state: "stranger", name: stranger.name, img: stranger.img, key: stranger.key, bad: stranger.bad, displayName: HOVER };
  const flagName = f.name && (!card || (f.seen && lc(card.name) === lc(f.seen.name)));
  // a named book person met with no card and no name given: their own name, not the "Stranger" the sync gave them
  const nm = !card && !f.name ? namedOf(L, tok) : null;
  const name = String((flagName ? f.name : (card?.name || f.name || (nm ? namedName(nm) : tok.name))) ?? "").trim();
  const cardFresh = !!card?.token && (!f.seen || lc(card.token) !== lc(f.seen.token ?? ""));
  const order = cardFresh ? [card.token, f.shown] : [f.shown, card?.token];
  let r = null, how = null;
  const bad = [];
  for (const v of order) {
    if (!v || lc(v) === L.unknown || lc(v) === "unknown") continue;      // "unknown" is a stranger's hidden face, not a known picture
    r = resolve(L, v);
    if (r) { how = "given"; break; }
    bad.push(String(v));
  }
  if (!r && isCreature(tok)) { const img = creatureImg(L, tok, f.was?.img); if (img) { r = { key: L.byPath.get(img)?.key ?? null, token: img }; how = "own"; } }
  if (!r) {
    const own = [tok.protoImg, f.was?.img].find((x) => x && !isGeneric(L, x));
    if (own) { r = { key: null, token: own }; how = "own"; }
  }
  if (!r) {
    const text = [card?.seen_as, f.as].filter(Boolean).join(" ");
    const e = pick(L, { text, species: tok.species, sex: normSex(tok.sex) ?? sexOfWords(text), seed, avoid: ctx.worn, shun: ctx.shun, not: stranger.key ?? stranger.img });
    if (e) { r = { key: e.key, token: e.token }; how = "picked"; }
  }
  return { state: "known", name, img: r?.token ?? tok.img ?? null, key: r?.key ?? null, how, bad, displayName: HOVER, stranger };
}

// ---------- the tie ----------
// Which card a token stands for. flag first; with auto, a token of a card's own actor (linked, or alone on the map)
// or a token named as a card ties by itself. Two cards that fit: nothing is guessed, both are returned.
export function tieFor(tok, cards, { auto = false, aliases = true, actorCount = 1 } = {}) {
  if (!tok || tok.isPC) return null;
  const f = tok.flag;
  if (f?.untied) return null;
  const list = cards instanceof Map ? [...cards.values()] : Object.values(cards ?? {});
  if (f && f.card) return { slug: String(f.card), how: "flag" };
  if (f && (f.known != null || f.as || f.picture || f.face || f.disguise || f.name || f.shown)) return { slug: null, how: "flag" };
  if (!auto) return null;
  const an = lc(tok.actorName);
  if (an && (tok.actorLink || actorCount <= 1)) {
    const byActor = list.filter((c) => (c.actor && lc(c.actor) === an) || lc(c.name) === an);
    if (byActor.length === 1) return { slug: byActor[0].slug, how: "actor" };
    if (byActor.length > 1) return { slug: null, how: "ambiguous", slugs: byActor.map((c) => c.slug) };
  }
  const tn = lc(tok.name);
  if (!tn) return null;
  const byName = list.filter((c) => lc(c.name) === tn);
  if (byName.length === 1) return { slug: byName[0].slug, how: "name" };
  if (byName.length > 1) return { slug: null, how: "ambiguous", slugs: byName.map((c) => c.slug) };
  if (aliases) {
    const byAlias = list.filter((c) => (c.aliases ?? []).some((x) => lc(x) === tn));
    if (byAlias.length === 1) return { slug: byAlias[0].slug, how: "alias" };
    if (byAlias.length > 1) return { slug: null, how: "ambiguous", slugs: byAlias.map((c) => c.slug) };
  }
  return null;
}

// ---------- a whole map ----------
// The plan for one scene: every tied token's look and what must change. Known people with a given or own
// picture are placed first, then the picked ones in slug order, each avoiding what the others (and the PCs) wear.
// Returns [{id, slug, how, look, change}] (change null when the token already shows its look) and the ambiguous.
// Last come the "plain" rows: people tied to no card who wear a silhouette (plainLook), each kept off the pictures
// already on the map while another fits; their change is the picture only (and the old one, change.plain.was).
// shun: the players' own pictures from every map, kept off NPCs (those on this map are added)
// cards null: the cards are not known (the bridge is not running): tied tokens are left as they are, plain rows only.
// Without auto (before the sweep), a token in a silhouette or a plain picture (tok.plain) still ties to its card by own
// actor or name: a card's own person never wears a stranger's plain picture.
export function planScene(tokens, cards, L, { auto = false, aliases = false, shun: also = null } = {}) {
  const noCards = cards == null;
  const byCard = noCards ? new Map() : (cards instanceof Map ? cards : new Map(Object.entries(cards)));
  const count = new Map();
  for (const t of tokens) if (!t.isPC && t.actorId) count.set(t.actorId, (count.get(t.actorId) ?? 0) + 1);
  const rows = [], ambiguous = [], loose = [];
  for (const t of tokens) {
    if (t.isPC) continue;
    let tie = tieFor(t, byCard, { auto: auto && !noCards, aliases, actorCount: count.get(t.actorId) ?? 1 });
    // no question marks (PC step 2026-11-24): a card's own person who wears a silhouette, or the plain picture this sync
    // gave them while the bridge was down or before a sweep, is tied to the card now (own actor or name, as the sweep
    // would), so they wear the card's picture, never a stranger's plain one
    if (!tie && !noCards && !auto && (isBlank(L, t.img) || t.plain || namedOf(L, t))) tie = tieFor(t, byCard, { auto: true, aliases, actorCount: count.get(t.actorId) ?? 1 });
    if (!tie) { loose.push(t); continue; }
    if (noCards) continue;
    if (tie.how === "ambiguous") { ambiguous.push({ id: t.id, name: t.name, slugs: tie.slugs }); continue; }
    rows.push({ t, tie, card: tie.slug ? byCard.get(tie.slug) ?? null : null });
  }
  const shun = new Set([...(also ?? []), ...tokens.filter((t) => t.isPC && t.img).map((t) => t.img)]);
  const worn = new Set();
  const first = rows.map((r) => ({ r, look: tokenLook(r.t, r.card, L, { shun }) }));
  for (const x of first) if (x.look?.state === "known" && x.look.how !== "picked" && x.look.img) worn.add(x.look.img);
  const bySlug = new Map();
  const picked = first.filter((x) => x.look?.state === "known" && x.look.how === "picked")
    .sort((p, q) => String(p.r.tie.slug ?? p.r.t.id).localeCompare(String(q.r.tie.slug ?? q.r.t.id)));
  for (const x of picked) {
    const key = x.r.tie.slug ?? x.r.t.id;
    if (bySlug.has(key)) { x.look = { ...x.look, img: bySlug.get(key).img, key: bySlug.get(key).key }; continue; }
    x.look = tokenLook(x.r.t, x.r.card, L, { worn, shun });
    bySlug.set(key, x.look);
    if (x.look.img) worn.add(x.look.img);
  }
  const out = first.map(({ r, look }) => {
    const t = r.t, f = t.flag ?? {};
    const change = {};
    if (look.name && look.name !== t.name) change.name = look.name;
    if (look.img && look.img !== t.img) change.img = look.img;
    if (Number(t.displayName) !== HOVER) change.displayName = HOVER;
    const flag = {};
    if (r.tie.how !== "flag" && r.tie.slug && f.card !== r.tie.slug) { flag.card = r.tie.slug; flag.auto = true; }
    // the token before any change: what the sync's plain or named look replaced, when it gave one (tok.plainWas)
    const pw = t.plain ? t.plainWas ?? null : null;
    if ((change.name || change.img || change.displayName != null) && !f.was) flag.was = { name: pw?.name ?? t.name, img: pw?.img ?? t.img ?? null, displayName: pw?.displayName ?? t.displayName ?? null };
    if (Object.keys(flag).length) change.flag = flag;
    return { id: t.id, slug: r.tie.slug, how: r.tie.how, look, change: Object.keys(change).length ? change : null };
  });
  // no question marks: what the map wears after the plan above, so a crowd does not all wear one face
  const onMap = new Set(worn);
  for (const x of first) if (x.look?.img) onMap.add(x.look.img);
  for (const t of tokens) if (!t.isPC && t.img && !isBlank(L, t.img)) onMap.add(t.img);
  for (const t of [...loose].sort((p, q) => String(p.id).localeCompare(String(q.id)))) {
    // a named book person tied to no card (Build 2): a stranger's look, once; the row stands while they are untied, so
    // the DM is told (looks.js reports it). Dressed already (tok.plain): left as it is.
    const nm = namedOf(L, t);
    if (nm) {
      if (t.plain && t.plainNamed) { out.push({ id: t.id, slug: null, how: "named", look: { state: "stranger", name: t.name, img: t.img, key: null, named: nm.actor }, change: null }); continue; }
      const look = namedLook(t, L, { worn: onMap, shun, entry: nm });
      if (look.img) onMap.add(look.img);
      const change = { plain: { was: { img: t.img ?? null, name: t.name, displayName: t.displayName ?? null }, named: nm.actor } };
      if (look.name !== t.name) change.name = look.name;
      if (look.img && look.img !== t.img) change.img = look.img;
      if (Number(t.displayName) !== HOVER) change.displayName = HOVER;
      out.push({ id: t.id, slug: null, how: "named", look, actorId: t.actorId ?? null, change });
      continue;
    }
    // a creature this sync once gave a person's plain picture (before 2026-11-26): its kind's picture now, when the list has one
    if (t.plain && !t.plainNamed && L.byPath.has(String(t.img ?? "")) && isCreature(t)) {
      const k = kindPicture(L, t);
      if (k && k !== t.img) out.push({ id: t.id, slug: null, how: "plain", look: { state: "plain", name: t.name, img: k, key: L.byPath.get(k)?.key ?? null }, actorId: t.actorId ?? null, change: { img: k } });
      continue;
    }
    const look = plainLook(t, L, { worn: onMap, shun });
    if (!look) continue;
    onMap.add(look.img);
    out.push({ id: t.id, slug: null, how: "plain", look, actorId: t.actorId ?? null, change: { img: look.img, plain: { was: { img: t.img ?? null } } } });
  }
  return { rows: out, ambiguous };
}

// ---------- the journal picture ----------
// The picture on a person's page in "People you've met": their known picture, the bigger version when the list
// has one. info: {protoImg, species, sex, shown} (shown: the picture a meet gave one of their tokens).
export function cardPicture(card, L, info = {}) {
  if (!card?.met) return null;
  const tok = { id: card.slug, name: card.name, protoImg: info.protoImg ?? null, species: info.species ?? null, sex: info.sex ?? null,
    flag: info.shown ? { known: true, shown: info.shown, seen: { name: card.name, token: info.seenToken ?? card.token ?? "" } } : { known: true } };
  const look = tokenLook(tok, card, L, { shun: info.shun ?? null });
  if (!look?.img) return null;
  return { token: look.img, portrait: portraitOf(L, look.img), key: look.key };
}

// ---------- the faces the DM can choose from ----------
export function faces(L, { want = "", species = null, sex = null, limit = 12 } = {}) {
  const { fit, trade } = rank(L, { text: want, species, sex });
  const show = (e) => `${e.key} (${[e.trades.slice(0, 4).join(", "), e.species.join("/"), e.sex].filter(Boolean).join("; ")}${e.plain ? "; plain" : ""}${e.masked ? "; masked" : ""})`;
  return { trade, list: fit.slice(0, limit).map(show), keys: fit.map((e) => e.key) };
}

// a short state for the DM's eyes: "stranger; card rolf-brandt"
export function stateLine(look, slug) {
  if (!look) return "";
  return `${look.state}${slug ? `; card ${slug}` : "; no card"}`;
}
