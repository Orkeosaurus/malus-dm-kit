// Malus Narrator: the look engine (token art for known characters, Build 1, 2026-11-20).
// Brief: project-files/briefs/token-art-known.md in the repo. Dustin, 2026-11-20: "characters should have their
// token icon updated the second they are not strangers anymore".
//
// One rule for what an NPC token shows: its name and its picture (its "look"). A STRANGER wears a description
// ("Hooded man") and a plain picture for what the eye can tell; a KNOWN person wears the name the party knows them
// by and a picture of their own. The same code answers for the Scene Maker's cast and meet, for the background
// sync (looks.js), for the sweep and for the picture in "People you've met", so they never disagree.
//
// Pure: no Foundry call in this file. Tested with plain node (tools/test/looks.test.mjs).
//
// What the engine is given:
//   a token: {id, name, img, displayName, isPC, actorId, actorName, actorLink, protoImg, species, sex, flag}
//     flag = flags.world.malusLook on the token (the tie), see FLAG below; protoImg = the actor's own token picture
//   a card (from the bridge's /looks): {slug, name, aliases, met, seen_as, seen_token, token, actor}
//   the picture list (dm-kit/foundry/token-pictures.json): {unknown, generic: [regex], blank: [regex], pictures:
//     [{key, token, portrait?, trades, species, sex?, plain?}]}; blank: pictures of nobody (a silhouette), which
//     a stranger never wears unless the face is hidden
//
// The tie (flags.world.malusLook on a token):
//   card      the card's slug this token stands for ("" or missing: none)
//   as        the stranger description given at cast ("Hooded man"); picture: the stranger picture given at cast;
//             face: "hidden" (the Core "unknown" picture)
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
  const pictures = (list.pictures ?? []).filter((e) => e && e.key && e.token).map((e) => ({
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
  const blank = (list.blank ?? ["(^|/)unknown\\.(png|webp|svg)$", "mystery-man"]).map((g) => { try { return new RegExp(g, "i"); } catch { return null; } }).filter(Boolean);
  const L = { pictures, byKey, byPath, generic, blank, unknown: lc(list.unknown ?? "unknown"), raw: list };
  compiled.set(list, L);
  return L;
}

// a key from the list ("pedlar") or a file path (a woodcut); null when it is neither
export function resolve(L, v) {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  const e = L.byKey.get(lc(s));
  if (e) return { key: e.key, token: e.token, portrait: e.portrait || e.token };
  if (/[\\/]/.test(s) && /\.(webp|png|jpe?g|gif|svg|avif)$/i.test(s)) return { key: null, token: s, portrait: s };
  return null;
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
  const usable = L.pictures.filter((e) => !e.hidden && lc(e.key) !== L.unknown);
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
  if (!r && (face === "hidden" || lc(v) === "unknown" || lc(v) === L.unknown)) r = resolve(L, L.unknown);
  // the actor's own picture when it is a generic one, but never a silhouette: that is only for a hidden face (Q1)
  const blankProto = tok.protoImg && (L.blank.some((x) => x.test(String(tok.protoImg))) || lc(L.byPath.get(tok.protoImg)?.key) === L.unknown);
  if (!r && tok.protoImg && generic && !blankProto) r = { key: L.byPath.get(tok.protoImg)?.key ?? null, token: tok.protoImg };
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
  const name = String((flagName ? f.name : (card?.name || f.name || tok.name)) ?? "").trim();
  const cardFresh = !!card?.token && (!f.seen || lc(card.token) !== lc(f.seen.token ?? ""));
  const order = cardFresh ? [card.token, f.shown] : [f.shown, card?.token];
  let r = null, how = null;
  const bad = [];
  for (const v of order) {
    if (!v) continue;
    r = resolve(L, v);
    if (r) { how = "given"; break; }
    bad.push(String(v));
  }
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
// shun: the players' own pictures from every map, kept off NPCs (those on this map are added)
export function planScene(tokens, cards, L, { auto = false, aliases = false, shun: also = null } = {}) {
  const byCard = cards instanceof Map ? cards : new Map(Object.entries(cards ?? {}));
  const count = new Map();
  for (const t of tokens) if (!t.isPC && t.actorId) count.set(t.actorId, (count.get(t.actorId) ?? 0) + 1);
  const rows = [], ambiguous = [];
  for (const t of tokens) {
    if (t.isPC) continue;
    const tie = tieFor(t, byCard, { auto, aliases, actorCount: count.get(t.actorId) ?? 1 });
    if (!tie) continue;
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
    if ((change.name || change.img || change.displayName != null) && !f.was) flag.was = { name: t.name, img: t.img ?? null, displayName: t.displayName ?? null };
    if (Object.keys(flag).length) change.flag = flag;
    return { id: t.id, slug: r.tie.slug, how: r.tie.how, look, change: Object.keys(change).length ? change : null };
  });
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
  const show = (e) => `${e.key} (${[e.trades.slice(0, 4).join(", "), e.species.join("/"), e.sex].filter(Boolean).join("; ")}${e.plain ? "; plain" : ""})`;
  return { trade, list: fit.slice(0, limit).map(show), keys: fit.map((e) => e.key) };
}

// a short state for the DM's eyes: "stranger; card rolf-brandt"
export function stateLine(look, slug) {
  if (!look) return "";
  return `${look.state}${slug ? `; card ${slug}` : "; no card"}`;
}
