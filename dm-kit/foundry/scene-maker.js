// Scene Maker (2026-11-18). Puts a place on the table in seconds during play: a fitting ready map,
// copied under the place's name, lit for the hour, the party's tokens at the way in, and foes from the
// owned bestiaries placed hidden. Brief: project files briefs/dm-map-maker.md.
//
// GENERIC (Dustin's rule): no campaign, plot or place from any book lives in this file. The maps are
// described in map-catalogue.json (what is on each map, never what happens there); places made in play
// live in Foundry as scenes in the "Places" folder, flagged world.sceneMaker.
//
// Run through foundry-mcp:  execute-macro {macroId: "Scene Maker", args: {action: ..., ...}}
// The "Scene Maker" macro is only a loader for Data/worlds/<world>/dm-helper/scene-maker.js.
// Edit THIS file (Malus DM\foundry\scene-maker.js, the repo's dm-kit/foundry/scene-maker.js), then run
// tools\deploy.ps1 in the repo clone to load it there. Never edit the copy. No Foundry reload needed.
//
// actions
//   find      {want, indoor?, kind?, limit?}              best catalogue maps for a description
//   open      {place, map?, floor?, way_in?, at?, time?, season?, weather?, mood?, darkness?,
//              without?, bring?, party?, go?, card?, boat?, current?}     make (or reuse) a place and put the party there.
//             boat: "<a barge's or patrol boat's sheet, or its own name>" makes the map her deck, her marker at the tiller;
//             a ship of the sea by her own sheet's name too, for a boarding (sailing #132 Build 3);
//             current: "south" is the way a river runs there (river boats #131 Build 3, the module's boat.js)
//   cast      {place?, who: [{name, pack?, count?, role?, at?, of?, hidden?, side?, together?, label?, as?, card?, picture?, face?, known?, on?, crew?, team?, facing?, career?, spells?}]}
//             foes or folk from the bestiaries, each token placed by the placement engine (placement.js, token placement
//             2026-11-26): role (placement-roles.json: innkeeper behind the bar, horse in a stall or the pen, guard by the
//             door...) or at (a spot, a room, an area, {near: "<token>"}, {near: "<token>", yards: 8, side?: "east"} (that far off, in their sight,
//             nothing between), {door: "<door or way in>"}, "out of sight" with
//             of: "<room>", or [x, y] yards); at wins over role. Never on a wall, furniture, another token or off the map;
//             the answer says where in words and when that is not what was asked. Neutral and friendly groups spread. A carded person (card: "<slug>", or a name or label that is a
//             card's name or alias) is made in the look the party believes: the stranger's description (as;
//             label means the same) and plain picture, or their own name and picture once met (token art for
//             known characters, 2026-11-20; the look engine is the Malus Narrator module's looks-engine.js). A skycraft
//             with crew: "<name>" or [...] gets them aboard, the first with Sail (Skycraft) at its controls (mounts #111
//             Build 3, the module's sky.js); a player's own bought craft is cast by its name, where it waits. A cart,
//             a wagon, a coach, a handcart, a litter (#131, the module's vehicle.js) the same way, with team: "4 Draught Horse"
//             in harness in front; the first of the crew with Drive takes the reins, a litter's crew its handles; a coracle, a row boat or a skiff goes on the
//             nearest water, the first of its crew with Row or Sail at her oars or tiller. A ship of the sea (ship-token.js) lies
//             about her place at her true length, facing: "east" (north without it), and turns the way she is dragged. A cast
//             Gyrocopter gets its Steam Gun, a Gyrobomber its Clattergun, when its sheet has no weapon (#118). A caster nobody
//             has a sheet for ("Necromancer", "Daemonologist", "Witch", "Spellcaster (Fire)") is made on demand: career: 1 to 4
//             adds that level of Core's Witch career, spells: [...] Arcane ones by name (summoning #176)
//   summon    {op?: owned | sheet | spots, sceneId, creature, sheet?, n, at | points, side, lend, flags}   the module's own (summon.js,
//             #176): places what a spell calls up; see "summon" below
//   meet      {who, name?, picture?, card?, place?, known?, op?: sweep | untie, dry?, undo?}   the party now knows
//             this token's person: their name and picture, on every map; known: false takes a mistake back
//   disguise  {who, as, face?, picture?}                  a known person is a stranger again on that token
//   faces     {want?, who?}                               the fitting pictures from the picture list, by key
//   reveal    {place?, who, hidden?}                      show or hide tokens by name prefix or id
//   places    {older?}                                    places made so far (a tidy-up list; deletes nothing)
//   catalogue {op: show | scan | list, id?}               the map catalogue
//   where     {place?}                                    ways in, rooms, areas and spots with what is free; each token's
//                                                         place in words; what stands in a wrong place
//   move      {place?, who, to?, role?, way?, open?, key?, force?, line?, by?}   NPC tokens only (never a player's): walks the route round walls,
//                                                         closed doors and furniture to to (anything cast's at takes) or a
//                                                         role's place; no route: moves nothing and says why; force: puts it there
//   spot      {place?, name, at, kind?, cap?} | {op: "forget", name}   names a spot in play for later at
//   check     {place?, fix?, all?}                        tokens on walls, furniture, each other, off the map; props across
//                                                         walls or under tokens. fix: true moves the Scene Maker's own NPCs,
//                                                         fix: ["<name>"] one it did not place; a player's token is only listed
//   journey   {op: show | where | set | halt | bring | pin | arrive | maps | map | correct, map?, who?, at?, to?, why?, name?, note?, visited?, go?,
//              region?, grade?, replace?, place?}   (map, correct: the party's own map and what it gets wrong, #188)
//             the travel maps (region travel, 2026-11-20): every owned region map tied to one world sheet, each PC's
//             own token that its player drags, places the party knows as pins. The work is done by the Malus Narrator
//             module's travel.js (globalThis.MalusTravel); a stand-alone region map (no fit) opens as before.
//   town      {place, map?, op?: open | move | pin | where, at?, to?, name?, note?, go?}   a town map, the same way
//   dress     {place?, props: [{kind, at?, count?, rot?, lit?}], op?: add | douse | light}  props on any place; never across a
//             wall or under a token (moved to free ground, said so); a wall piece (notice board, sign) hangs flat on a wall
//   make      {place, kind, by?, purpose?, folk?, rooms?, only?, size?, state?, age?, where?, now?, features?, land?, season?, lit?, go?}   a place
//             drawn from scratch by scene-maker-dungeon.js with the looks in scene-maker-themes.json; allowed in play.
//             Underground kinds: cave, tunnel, dungeon, crypt, sewer, mine. Outdoor kinds: village, farm, camp,
//             clearing, road, riverbank, ruin, plains, hills, pass, mountainside, wastes (daylight by the hour; the
//             land and season set ground, roofs and snow; the last five have levels: cliffs as walls, slopes walked)
//   light     {who, source, low?, aimed?, shut?, minutes?, as?} | {who, source: "none"} | {who, refill: true, from?} |
//             {who, down: true} | {who, pick: true} | {op: "list"}   a carried light that burns down on the game clock
//             (lights that burn down, 2026-11-23, brief briefs/lights-burn.md): only what the sheet holds is lit for a
//             PC; the work is the Malus Narrator module's lights.js (globalThis.MalusLights)
//   theme     {land?}                                     the land new places are made in (kislev, reikland...)
//   build     {place, kind: room | yard, rooms?, w?, h?, buildings?, ground?, props?}   a piece-built map, made
//             ahead of time or in a break (refused while players are on unless in_break: true); never mid-play
//   rebuild   {scene?, party?: "start", keep?, undo?, full?}   put ANY map back as it started (2026-11-18); allowed
//             in play. keep: true saves the map as it is now as its start (scenes: [names] keeps several);
//             undo: true swaps back to the map as it was before the last rebuild; op: "list" says how each scene
//             of the space would be rebuilt. open, make, build, journey and town keep a new map's start by
//             themselves. See "rebuild" below.
//   spot-sounds {place?}                                  gives a place the sounds of its fires, wells and water where they
//             stand, if it has none yet (background sounds #174, Build 3): make, build, dress and rebuild do it by
//             themselves; the sandbox reset asks for it
//   squares   {dry?, undo?, scene?, also?, skip?}          every place map in the world onto squares in one pass, after a
//             world backup (square grid build, 2026-11-30, spec #83): dry lists, undo puts the old grid and token places back
//
// It has NO delete action, on purpose: nothing is deleted without Dustin's OK (the bridge can ask). The one
// exception is rebuild, which Dustin asked for: it remakes a map under the same id and first saves the map as
// it was to scene-starts/<id>.before.json, so undo brings it all back.
// Never moves a PC token that is already on a scene (rebuild with party: "start" only, when the players
// asked to start the map over), never changes an actor's stat block, never
// picks or changes the number of foes: the DM gives the number.

const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "").trim().toLowerCase();
if (!game.user.isGM) return "GM only";
// The test sandbox (2026-11-19, brief project-files/briefs/test-sandbox.md): every call works in ONE space.
// space = args.space ("sandbox" | "campaign"), else the active scene's (flags.world.tutorial = a sandbox scene).
// In the sandbox: places go in "Sandbox places", cast in "Sandbox cast", the Journey map is the sandbox's own,
// the party is the "(Tutorial)" copies, and every scene made is flagged world.tutorial, so the panel stays on the
// sandbox conversation there. A call never finds or touches the other space's scenes.
const SPACE = ["sandbox", "campaign"].includes(String(a.space ?? "").toLowerCase()) ? String(a.space).toLowerCase()
  : (game.scenes.active?.getFlag?.("world", "tutorial") ? "sandbox" : "campaign");
const SANDBOX = SPACE === "sandbox";
const inSpace = s => !!s && !!s.getFlag?.("world", "tutorial") === SANDBOX;
const marked = data => (SANDBOX ? foundry.utils.mergeObject(data, { flags: { world: { tutorial: true } } }, { inplace: false }) : data);
const isSandboxActor = x => !!(x?.getFlag?.("world", "sandbox") || x?.getFlag?.("world", "tutorialNPC") || x?.getFlag?.("world", "tutorialCopy"));

const lc = s => String(s ?? "").trim().toLowerCase();
const HOVER = CONST.TOKEN_DISPLAY_MODES?.HOVER ?? 30;
const BASE = `worlds/${game.world.id}/dm-helper`;
const FLAG = "sceneMaker";
// A door's sound (background sounds #174): one of Foundry's own, by the kind of place. Foundry then plays it itself when
// the door opens, closes or is found locked. None when this Foundry has no sound of that name.
const DOOR_SOUNDS = { default: "woodBasic", cave: "woodCreaky", mine: "woodCreaky", camp: "woodCreaky", farm: "woodCreaky", ruin: "woodCreaky",
  tunnel: "woodHeavy", dungeon: "woodHeavy", crypt: "stoneBasic", sewer: "metal" };
function doorSound(kind) {
  const k = DOOR_SOUNDS[String(kind ?? "").toLowerCase()] ?? DOOR_SOUNDS.default;
  return globalThis.CONFIG?.Wall?.doorSounds?.[k] ? { doorSound: k } : {};
}
// the kind of a place the Scene Maker made or built, from its flag ("made:crypt", "built:room") | null
const kindOfPlace = (scene) => /^made:(.+)$/.exec(String(scene?.getFlag?.("world", FLAG)?.map ?? ""))?.[1] ?? null;
const PLACES = SANDBOX ? "Sandbox places" : "Places";
const CAST = SANDBOX ? "Sandbox cast" : "Places: cast";
const BESTIARIES = ["wfrp4e-core.actors", "wfrp4e-eis.actors", "wfrp4e-middenheim.actors", "wfrp4e-tribes.actors",
  "wfrp4e-dwarfs.actors", "wfrp4e-wom.actors", "wfrp4e-up-in-arms.actors", "wfrp4e-soc.actors"];
const WINTER = ["ulriczeit", "vorhexen", "nachexen", "jahrdrung"];
const STOP = new Set(["a", "an", "the", "of", "in", "on", "at", "with", "and", "or", "by", "to", "some", "small", "big", "map", "place"]);
// A pack's map may keep a tile's anchor at its top-left corner (Foundry's own move of old tiles to v14 does). The Isometric
// Perspective module, on in this world, sets every drawn tile's anchor to the middle, on flat maps too, so such a tile
// was drawn half its size up and left. A copy's tiles are given by their middle, which is right with the module or
// without it (seen on the live canvas, 2027-01-02).
function tilesByMiddle(tiles) {
  for (const t of tiles ?? []) {
    const ax = Number(t.texture?.anchorX ?? 0.5), ay = Number(t.texture?.anchorY ?? 0.5);
    if (ax === 0.5 && ay === 0.5) continue;
    const dx = (0.5 - ax) * Number(t.width ?? 0), dy = (0.5 - ay) * Number(t.height ?? 0), r = Number(t.rotation ?? 0) * Math.PI / 180;   // it turns about its anchor
    t.x = Math.round(Number(t.x) + dx * Math.cos(r) - dy * Math.sin(r));
    t.y = Math.round(Number(t.y) + dx * Math.sin(r) + dy * Math.cos(r));
    Object.assign(t.texture, { anchorX: 0.5, anchorY: 0.5 });
  }
}
const MAKER_SIGN = /racooze-sign/i;          // the map maker's sign tile: hidden on a copy (the art itself is never changed)
// every place above ground gets Foundry's global light while the scene's darkness is at most this, so it reaches
// night (0.85 outdoors, 0.6 indoors): by the book a PC without Night Vision still sees by moon, stars or light through
// the shutters, only worse (Core p. 141 Night Vision needs "at least a faint source of light (such as starlight,
// moonlight...)" and sees clearly 20 yards; darkness costs -20 in close combat, -30 shooting, p. 161: the DM's, in
// words). The map shows it dimmer as the darkness rises. Only total darkness (1: underground, a lightless cellar) is
// lit by carried and set lights alone. Dustin's house ruling 2026-11-27 ("even if its night a player should be able to
// see somewhat", then yes to: without Night Vision you see as far as the land allows by moon or stars, but dimly).
const DAYLIGHT_MAX = 0.9;

// ---------- catalogue ----------
async function catalogue() {
  const r = await fetch(`${BASE}/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`map-catalogue.json not found in ${BASE}`);
  return (await r.json()).maps ?? [];
}
const entryById = (cat, id) => cat.find(e => lc(e.id) === lc(id)) ?? cat.find(e => lc(e.title) === lc(id)) ?? null;

async function sourceScene(src) {
  if (!src) return null;
  if (src.pack) {
    const pack = game.packs.get(src.pack);
    if (!pack) return null;
    return await pack.getDocument(src.id);
  }
  if (src.img && src.grid) return await pictureScene(src);
  return game.scenes.get(src.id) ?? game.scenes.getName(src.name ?? "") ?? null;
}
// a battle map that is a picture alone (map-catalogue.json source {img, width, height, grid: a square's pixels, lines: true where the
// picture has no squares drawn on it}; Limithron's free ships, 2026-12-27): what a pack's scene would bring, its walls from the marks
// (placement.js wallsOf) | null: no such file
async function pictureScene(src) {
  const there = await fetch(foundry.utils.getRoute(src.img), { method: "HEAD" }).then(r => r.ok, () => false);
  if (!there) return null;
  const rec = (await catalogue()).find(e => e.source?.img === src.img), P = await placementEngine();
  const NONE = CONST.WALL_SENSE_TYPES?.NONE ?? 0, SEE = CONST.WALL_SENSE_TYPES?.NORMAL ?? 20, MOVE = CONST.WALL_MOVEMENT_TYPES?.NORMAL ?? 20, OPEN = CONST.WALL_DOOR_STATES?.OPEN ?? 1;
  const walls = P.wallsOf(rec?.marks).map(w => ({ c: w.c, move: w.feet ? MOVE : NONE, sight: w.eyes ? SEE : NONE, light: w.eyes ? SEE : NONE, sound: w.eyes ? SEE : NONE,
    ...(w.door ? { door: 1, ds: w.open ? OPEN : 0, ...doorSound() } : {}), ...(w.name ? { flags: { world: { dmHelperName: w.name } } } : {}) }));
  return { uuid: src.img, img: src.img, toObject: () => ({ width: src.width, height: src.height, padding: 0, backgroundColor: "#000000", background: { src: src.img },
    grid: { ...squareGrid({ size: src.grid, units: "yd" }, { built: true }), ...(src.lines ? {} : { alpha: 0 }) }, walls, lights: [], tiles: [], fog: {} }) };
}

// The ambience mood of a place made with make when the DM passes none: soundscape-moods.json "made" (who holds
// it now, then who made it, then its kind), worked out by the Malus Narrator module. None: no sound, as before.
async function madeMood(make) {
  if (!make) return null;
  try { return await (await import("/modules/malus-narrator/soundscape.js")).madeMood(make); } catch (e) { return null; }
}

// ---------- time, season ----------
const CAL = globalThis.CALENDARIA?.api ?? null;
function clock() {
  let hour = 12, month = "";
  try { const d = CAL.timestampToDate(game.time.worldTime); hour = Number(d.hour); month = lc(CAL.formatDate(d)); }
  catch (e) { hour = Math.floor(((game.time.worldTime % 86400) + 86400) % 86400 / 3600); }
  return { hour, month };
}
function partOfDay(h) {
  if (h >= 22 || h < 5) return "night";
  if (h < 7) return "dawn";
  if (h >= 19) return "dusk";
  return "day";
}
function isWinter(month) { return WINTER.some(m => month.includes(m)); }

// ---------- folders ----------
async function folder(name, type) {
  return game.folders.find(f => f.type === type && f.name === name && !f.folder)
    ?? await Folder.create({ name, type, color: "#5b4a2f" });
}

// ---------- geometry (scene pixels; walls from the document, so no canvas is needed) ----------
function dims(scene) { return scene.dimensions ?? scene.getDimensions(); }
function blockers(scene) {
  const NONE = CONST.WALL_MOVEMENT_TYPES?.NONE ?? 0, OPEN = CONST.WALL_DOOR_STATES?.OPEN ?? 1;
  return scene.walls.filter(w => w.move !== NONE && !(w.door && w.ds === OPEN)).map(w => w.c);
}
function cross(p, q, c) {
  const [x1, y1, x2, y2] = c;
  const d = (q.x - p.x) * (y2 - y1) - (q.y - p.y) * (x2 - x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((x1 - p.x) * (y2 - y1) - (y1 - p.y) * (x2 - x1)) / d;
  const u = ((x1 - p.x) * (q.y - p.y) - (y1 - p.y) * (q.x - p.x)) / d;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}
function segDist(p, c) {
  const [x1, y1, x2, y2] = c, dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
  let t = L ? ((p.x - x1) * dx + (p.y - y1) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy));
}
// x,y of a point given in the catalogue (map-image pixels) or by the DM (yards from the map's top-left)
function fromImage(scene, [x, y]) { const d = dims(scene); return { x: d.sceneX + Number(x), y: d.sceneY + Number(y) }; }
function fromYards(scene, [x, y]) {
  const d = dims(scene), per = d.size / (scene.grid.distance || 2);
  return { x: d.sceneX + Number(x) * per, y: d.sceneY + Number(y) * per };
}
function edgePoint(scene, side) {
  const d = dims(scene), m = d.size * 1.5;
  const cx = d.sceneX + d.sceneWidth / 2, cy = d.sceneY + d.sceneHeight / 2;
  return {
    north: { x: cx, y: d.sceneY + m }, south: { x: cx, y: d.sceneY + d.sceneHeight - m },
    west: { x: d.sceneX + m, y: cy }, east: { x: d.sceneX + d.sceneWidth - m, y: cy }, centre: { x: cx, y: cy }, center: { x: cx, y: cy }
  }[lc(side)] ?? null;
}
// free spots around an anchor, nearest first, each clear of walls and other tokens, and reachable
// from the anchor without crossing a wall (a closed door counts as a wall)
function spots(scene, anchor, n, sizeSq = 1, taken = []) {
  const d = dims(scene), gs = d.size, walls = blockers(scene);
  const others = scene.tokens.map(t => ({ x: t.x + t.width * gs / 2, y: t.y + t.height * gs / 2 })).concat(taken);
  const step = gs * sizeSq * 1.05, out = [];
  const clear = p => p.x > d.sceneX + gs * 0.5 && p.x < d.sceneX + d.sceneWidth - gs * 0.5
    && p.y > d.sceneY + gs * 0.5 && p.y < d.sceneY + d.sceneHeight - gs * 0.5
    && walls.every(c => segDist(p, c) > gs * sizeSq * 0.45)
    && others.concat(out).every(o => Math.hypot(o.x - p.x, o.y - p.y) > gs * sizeSq * 0.9);
  const cand = [anchor];
  for (let r = 1; r <= 10; r++) {
    const k = Math.max(6, Math.round(2 * Math.PI * r));
    for (let i = 0; i < k; i++) {
      const th = (i / k) * 2 * Math.PI + (r % 2 ? 0 : Math.PI / k);
      cand.push({ x: anchor.x + Math.cos(th) * r * step, y: anchor.y + Math.sin(th) * r * step });
    }
  }
  for (const reach of [true, false]) {
    for (const p of cand) {
      if (out.length >= n) break;
      if (!clear(p)) continue;
      if (reach && walls.some(c => cross(anchor, p, c))) continue;
      out.push(p);
    }
    if (out.length >= n) break;
  }
  return out;
}
// the way in when the catalogue names none: the door nearest the map's edge (on its outer side),
// else the middle of the edge with the most room
function autoWayIn(scene, prefer) {
  const d = dims(scene), gs = d.size;
  if (prefer) { const e = edgePoint(scene, prefer); if (e) return { name: `${lc(prefer)} edge`, p: e }; }
  const toEdge = p => Math.min(p.x - d.sceneX, d.sceneX + d.sceneWidth - p.x, p.y - d.sceneY, d.sceneY + d.sceneHeight - p.y);
  const doors = scene.walls.filter(w => w.door && w.door !== (CONST.WALL_DOOR_TYPES?.SECRET ?? 2));
  if (doors.length) {
    const best = doors.map(w => {
      const [x1, y1, x2, y2] = w.c, mid = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
      let nx = -(y2 - y1), ny = x2 - x1; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
      const a1 = { x: mid.x + nx * gs * 1.2, y: mid.y + ny * gs * 1.2 }, a2 = { x: mid.x - nx * gs * 1.2, y: mid.y - ny * gs * 1.2 };
      const out = toEdge(a1) < toEdge(a2) ? a1 : a2;
      return { w, out, e: toEdge(mid) };
    }).sort((p, q) => p.e - q.e)[0];
    if (best && best.e < Math.max(d.sceneWidth, d.sceneHeight) * 0.35) return { name: "the door nearest the outside", p: best.out };
  }
  const sides = ["south", "west", "east", "north"].map(s => ({ s, p: edgePoint(scene, s) }));
  const roomy = sides.map(x => ({ ...x, n: spots(scene, x.p, 6).length })).sort((p, q) => q.n - p.n)[0];
  return { name: `${roomy.s} edge`, p: roomy.p };
}
function namedPoint(scene, rec, at) {
  if (at == null) return null;
  if (Array.isArray(at)) return { name: `${at[0]}, ${at[1]} yards`, p: fromYards(scene, at) };
  if (typeof at === "object" && at.near) {
    const t = scene.tokens.find(t => lc(t.name) === lc(at.near)) ?? scene.tokens.find(t => lc(t.name).startsWith(lc(at.near)));
    if (t) return { name: `near ${t.name}`, p: { x: t.x + t.width * dims(scene).size / 2, y: t.y + t.height * dims(scene).size / 2 } };
    at = at.near;
  }
  const s = lc(at);
  const all = [...(rec?.ways_in ?? []), ...(rec?.spots ?? [])];
  const hit = all.find(w => lc(w.name) === s) ?? all.find(w => lc(w.name).includes(s));
  if (hit) return { name: hit.name, p: fromImage(scene, hit.at) };
  const e = edgePoint(scene, s.replace(/ edge$/, ""));
  if (e) return { name: /^cent(re|er)$/.test(s) ? "centre" : s.endsWith("edge") ? s : `${s} edge`, p: e };
  return null;
}

// ---------- the party ----------
function party() {
  const real = game.users.filter(u => !u.isGM && u.character).map(u => u.character)
    .filter(x => !x.getFlag?.("world", "tutorialCopy") && !/\(tutorial\)/i.test(x.name));
  if (!SANDBOX) return real;
  // the guided tutorial (issue #101): while a play copy exists, the party is the characters claimed (the Gamemaster
  // window's too); party.js reads the same flags
  const plays = game.actors.filter(x => x.getFlag?.("world", "tutorialPlay"));
  if (plays.length) return plays.filter(x => !!game.users.get(x.getFlag("world", "tutorialClaim")));
  // in the sandbox, each player's PC is its "(Tutorial)" copy
  return real.map(pc => game.actors.find(x => x.getFlag?.("world", "tutorialCopy") && x.getFlag("world", "tutorialOf") === pc.id)).filter(Boolean);
}
function actorNamed(n) {
  return game.actors.find(x => lc(x.name) === lc(n)) ?? null;
}

// ---------- tokens ----------
async function placeTokens(scene, actor, points, extra = {}) {
  const gs = dims(scene).size, made = [];
  for (const p of points) {
    const td = await actor.getTokenDocument({}, { parent: scene });
    const o = td.toObject();
    const ex = { ...(extra.each?.(made.length) ?? {}), ...(extra.all ?? {}) };
    for (const k of ["flags", "texture", "delta"]) if (ex[k]) ex[k] = foundry.utils.mergeObject(o[k] ?? {}, ex[k], { inplace: false });   // merged, not replaced
    Object.assign(o, ex);
    o.x = Math.round(p.x - (o.width ?? 1) * gs / 2);
    o.y = Math.round(p.y - (o.height ?? 1) * gs / 2);
    o.flags = foundry.utils.mergeObject(o.flags ?? {}, { world: { [FLAG]: { placed: Date.now() } } });
    if (!o.level && levelOf(scene)) o.level = levelOf(scene);
    made.push(o);
  }
  return made.length ? await scene.createEmbeddedDocuments("Token", made) : [];
}

// ---------- placement: the engine that says where a token or a prop may go (token placement Build 1, 2026-11-26;
// brief briefs/token-placement.md, spec #2) ----------
// placement.js beside this file is pure (no Foundry): it is handed the scene as plain data (walls with their door
// names, prop tiles, tokens, the map's marks) and answers with points and words. Its roles are placement-roles.json.
async function placementEngine() {
  if (globalThis.MalusPlacement?.loadedAt && Date.now() - globalThis.MalusPlacement.loadedAt < 60e3) return globalThis.MalusPlacement;
  const r = await fetch(`${BASE}/placement.js?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`placement.js not found in ${BASE}`);
  new Function(await r.text())();          // sets globalThis.MalusPlacement
  globalThis.MalusPlacement.loadedAt = Date.now();
  return globalThis.MalusPlacement;
}
async function placementRoles() {
  const r = await fetch(`${BASE}/placement-roles.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`placement-roles.json not found in ${BASE}`);
  return await r.json();
}
// ---------- squares (square grid build, 2026-11-30; brief project-files/briefs/square-grid.md, spec #83) ----------
// A map tokens stand and fight on has a square grid, 2 yards a square; journey and town maps (isMapScene) and the GM
// screen have none. Every place-map path asks squareGrid for its grid, so the rule lives here once.
const SQUARE = CONST.GRID_TYPES?.SQUARE ?? 1;
const isSquare = scene => Number(scene?.grid?.type) === SQUARE;
// a place map's grid: square, 2 yards, in yards, keeping its pixel size (and a ready map its maker's line look);
// built: true gives a map the DM builds thin, faint dark lines (Dustin's answer 4)
function squareGrid(grid = {}, { built = false } = {}) {
  const units = lc(grid.units);
  const out = { ...grid, type: SQUARE, units: "yd", distance: units === "yd" || units === "yds" || units === "yards" ? (Number(grid.distance) || 2) : 2 };
  if (built) Object.assign(out, { color: "#000000", alpha: 0.2, thickness: 1, style: "solidLines" });
  return out;
}
// the yards of a walked path as Foundry's ruler counts them on squares (diagonals by core.gridDiagonals); a gridless
// map keeps the straight measure it was given
function pathYards(scene, path, fallback) {
  if (isSquare(scene) && typeof scene.grid?.measurePath === "function" && path?.length > 1) {
    try { const d = Number(scene.grid.measurePath(path.map(p => ({ x: p.x, y: p.y }))).distance); if (Number.isFinite(d)) return Math.round(d * 10) / 10; } catch (e) {}
  }
  return fallback;
}
// the middle of a token where the world has it (_source), not where this window draws it: a covered Gamemaster window
// plays a walk late, and x, y and the size stay one move behind (#84; npc.js placeOf reads the same). A plain object
// (a token just taken off, a plan) has no _source and is read as given.
const tokenMid = (scene, t) => {
  const gs = dims(scene).size, k = (key) => { const v = Number(t._source?.[key]); return Number.isFinite(v) ? v : t[key]; };
  return { x: k("x") + k("width") * gs / 2, y: k("y") + k("height") * gs / 2 };
};
// ---------- two tokens never share a square (token stacking, 2026-12-13; brief briefs/token-stacking.md, spec #106) ----------
// where a token stands for the engine: the end of its walk while one is still playing (Foundry's own movement record)
function standMid(scene, t) {
  const gs = dims(scene).size;
  try {
    const m = t.movement, last = m?.state === "pending" ? (m.pending?.waypoints?.at?.(-1) ?? m.destination ?? null) : null;
    if (last && Number.isFinite(Number(last.x)) && Number.isFinite(Number(last.y))) return { x: Number(last.x) + t.width * gs / 2, y: Number(last.y) + t.height * gs / 2 };
  } catch (e) {}
  // the saved place, not the drawn one: in a window that is not on screen a walk is never played, and the document's
  // own x and y stay where it began (PC step, 2026-12-13)
  const sx = Number(t._source?.x ?? t.x), sy = Number(t._source?.y ?? t.y);
  return Number.isFinite(sx) && Number.isFinite(sy) ? { x: sx + t.width * gs / 2, y: sy + t.height * gs / 2 } : tokenMid(scene, t);
}
// a dead foe's body (the Dead condition, or defeated on a tracker; never a player's token), a cart, coach or boat (an
// actor of type vehicle), the mount a rider's token is on (the WFRP4e system keeps its token id in the rider's flag),
// a token in the air and the skycraft someone is aboard
function shareMarks(scene, t) {
  const out = {};
  try {
    if (!isPlayerToken(t)) {
      const a = t.actor;
      const dead = !!(a?.hasCondition?.("dead") || a?.statuses?.has?.("dead"));
      const down = [...(game.combats ?? [])].some(c => [...(c.combatants ?? [])].some(cb => cb.tokenId === t.id && cb.defeated && (cb.sceneId ?? c.scene?.id ?? scene.id) === scene.id));
      if (dead || down) out.body = true;
    }
    if (game.actors.get(t.actorId)?.type === "vehicle") out.vehicle = true;
    // a rider's mount, as WFRP4e 10.1.2 keeps it: on the rider's actor (system.status.mount), a token of this scene
    // or the mount's actor id; a token flag is read too (stack.js mountOf is the same rule)
    const has = id => (id && id !== t.id && scene.tokens.get(id) ? id : null);
    const sm = t.actor?.system?.status?.mount;
    const m = has(t.flags?.wfrp4e?.mount) ?? (!sm?.mounted ? null : sm.isToken ? (sm.tokenData?.scene === scene.id ? has(sm.tokenData?.token) : null)
      : (sm.id ? scene.tokens.find(o => o.id !== t.id && o.actorId === sm.id)?.id ?? null : null));
    if (m) out.rides = m;
    // skycraft (mounts #111 Build 3): a token in the air shares with those on the ground; people aboard one craft share;
    // an animal in harness or someone at a vehicle's handles stands where the vehicle has them (#131)
    if ((Number(t._source?.elevation ?? t.elevation) || 0) > 0) out.up = true;
    if (t.flags?.world?.malusAboard?.craft) out.aboard = t.flags.world.malusAboard.craft;
    if (t.flags?.world?.malusTeam) out.fixed = true;
  } catch (e) {}
  return out;
}
// Clears the stacks on a battle map: each NPC the engine's plan moves is put on its square (no walk, option
// malusStack so nothing reads it as the NPC acting); a player's token is never moved. o: {arrived, showing, keep}
// (placement.js unstack). -> the plan, or {skip: why} on a map with no fights on it (a travel or town map, the GM screen)
async function unstackScene(scene, o = {}) {
  const none = { moved: [], pcs: [], hidden: [], stuck: [] };
  if (!scene) return { ...none, skip: "no scene" };
  if (isMapScene(scene) || isGmScreen(scene) || scene.getFlag?.("world", "travel")) return { ...none, skip: "not a battle map" };
  const cat = await catalogue(), eng = await placer(scene, recOf(cat, scene));
  const plan = eng.unstack({ arrived: [].concat(o.arrived ?? []).map(String), showing: [].concat(o.showing ?? []).map(String), keep: o.keep ?? {} });
  const gs = dims(scene).size;
  for (const m of plan.moved) {
    const t = scene.tokens.get(m.id);
    if (t) await putToken(scene, t, Math.round(m.to.x - t.width * gs / 2), Math.round(m.to.y - t.height * gs / 2), { malusStack: true });
  }
  return plan;
}
const unstackWords = plan => [
  ...plan.moved.map(m => `${m.name} was on ${m.on}'s square and ${m.how}, ${m.words}.`),
  ...plan.stuck.map(m => `${m.name} is still on ${m.on}'s square (${m.why}).`),
  ...plan.pcs.map(x => `${x.a.name} and ${x.b.name} (players' tokens) are on one square: not moved.`),
  ...plan.hidden.map(x => `${x.pc.name} stands on the square where ${x.npc.name} is hidden: not moved.`)].join(" ");
// the marks of a place: a ready map's in the catalogue, a made place's in its record, a built place's in its flag
const marksOf = (scene, rec) => rec?.marks ?? scene.getFlag("world", FLAG)?.marks ?? null;
// the scene as the engine's plain data
function placementMap(scene, rec, lib, P) {
  const d = dims(scene), gs = d.size;
  const NOMOVE = CONST.WALL_MOVEMENT_TYPES?.NONE ?? 0, NOSIGHT = CONST.WALL_SENSE_TYPES?.NONE ?? 0;
  const walls = scene.walls.map(w => ({ id: w.id, c: [...w.c], move: w.move !== NOMOVE, sight: w.sight !== NOSIGHT, door: w.door ? 1 : 0, ds: w.ds ?? 0,
    name: w.flags?.world?.dmHelperName ?? null, group: w.flags?.world?.[FLAG]?.group ?? null }));
  const props = [];
  for (const t of scene.tiles) {
    const f = t.flags?.world?.[FLAG]; if (!f?.prop) continue;
    const pc = lib?.pieces?.[f.prop] ?? {};
    const cx = TILE_XY_IS_CENTRE ? t.x : t.x + t.width / 2, cy = TILE_XY_IS_CENTRE ? t.y : t.y + t.height / 2;
    props.push({ id: t.id, kind: f.prop, name: f.prop.replace(/-/g, " "), poly: P.boxPoly(cx, cy, t.width, t.height, t.rotation ?? 0),
      walk: !!pc.walk, spot: pc.spot ?? null, mount: pc.mount ?? null, group: f.group ?? null });
  }
  // a token that went out (NPC movement, #24: hidden at the way it left by, flag malusState.gone) stands nowhere.
  // Token stacking (#106): a token that is walking holds the square its walk ends on; a dead foe's body, a vehicle
  // and a rider's mount are marked for the engine's "may these two share" rule.
  const tokens = scene.tokens.filter(t => !t.flags?.world?.malusState?.gone).map(t => ({ id: t.id, name: t.name, ...standMid(scene, t), w: t.width * gs, h: t.height * gs,
    pc: isPlayerToken(t), mine: !!t.flags?.world?.[FLAG]?.placed, hidden: !!t.hidden, ...shareMarks(scene, t) }));
  const marks = marksOf(scene, rec);
  const mk = marks ? P.fromMarks(marks, { x: d.sceneX, y: d.sceneY }, 1) : { rooms: [], areas: [], solids: [], spots: [] };
  const named = new Set(mk.spots.map(x => lc(x.name)));
  const spots = [...mk.spots, ...(rec?.spots ?? []).filter(x => !named.has(lc(x.name))).map(x => ({ name: x.name, at: fromImage(scene, x.at), kind: x.kind ?? null }))];
  return { bounds: { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }, size: gs, yards: scene.grid.distance || 2,
    walls, props, tokens, rooms: mk.rooms, areas: mk.areas, solids: mk.solids, spots,
    ways: (rec?.ways_in ?? []).map(w => ({ name: w.name, at: fromImage(scene, w.at) })), marked: !!marks && marks.furniture !== false,
    // on squares every token lands where Foundry snaps it; Foundry's lines cross at the canvas corner
    grid: isSquare(scene) ? { square: true, x: 0, y: 0 } : null };
}
// spots named in play (spot {name, at}): kept on the scene in yards from the map's top-left
const playedSpots = scene => scene.getFlag("world", FLAG)?.named ?? [];
async function placer(scene, rec, o = {}) {
  const P = await placementEngine(), lib = await propLibrary().catch(() => null);
  const map = placementMap(scene, rec, lib, P);
  if (o.afloat) {                                             // for a boat, water is free ground, and a place she can be told to
    const wet = map.solids.filter(x => globalThis.MalusBoat?.engine?.waterIn([x]).length);
    map.solids = map.solids.filter(x => !wet.includes(x));
    map.areas = [...map.areas, ...wet.map(x => ({ name: x.name, poly: x.poly }))];
  }
  if (o.square) map.grid = { square: true, x: 0, y: 0 };      // the squares pass, before the scene itself is square
  const eng = P.prepare(map);
  eng.setPlayed(playedSpots(scene).map(x => ({ ...x, at: fromYards(scene, x.at) })));
  return eng;
}
// The Scene Maker's own moves are code's, never the DM's hand on a PC (Rule Zero slips, #110): the table GM window's
// guard on PC tokens (malus-narrator/hands.js) lets this token's moves through for the next 10 seconds (a walk is one
// move: Foundry asks the guard once, as it starts).
const allowMove = t => { try { globalThis.MalusHands?.allow?.(t?.id, 10000); } catch (e) {} };
// The mount token a mounted NPC rides on this scene (mounts #111): the rider's actor link (WFRP4e 10.1.2
// system.status.mount) says mounted, and its token flag wfrp4e.mount, or the link's token, or the mount actor's token here.
function mountedOn(scene, t) {
  try {
    const m = t?.actor?.system?.status?.mount;
    if (!m?.mounted) return null;
    const id = t.flags?.wfrp4e?.mount ?? (m.isToken ? (m.tokenData?.scene === scene.id ? m.tokenData.token : null) : scene.tokens.find(o => o.id !== t.id && o.actorId === m.id)?.id);
    const s = id ? scene.tokens.get(id) : null;
    return s && s.id !== t.id ? s : null;
  } catch (e) { return null; }
}
// ---------- the sheet a cast is made from ----------
// 1. already imported, 2. any other world NPC/creature not owned by a player, 3. the bestiaries -> {actor} | {error}
// the Dwarfs pack stores its craft at 0 Wounds, which reads as a wreck (#129): made whole on a new sheet, and on one
// whose tokens are not linked, since play never touches that sheet (each token has its own Wounds)
const wholeCraft = async (x) => { if (x?.type === "vehicle") await globalThis.MalusSky?.whole?.(x); };
// on: the map she is cast on by her own name alone, for a boat that may be at sea
async function castActor(name, packId = null, { on = null } = {}) {
  const castFolder = await folder(CAST, "Actor");
  // a river boat goes by the Death on the Reik Companion's name for it too: "Row Boat" is the sheet "Rowboat" (#131 Build 3)
  const sheet = lc(globalThis.MalusVehicle?.engine?.craftNamed?.(name)?.sheet ?? name);
  const hull = globalThis.MalusShips?.hullFor?.(name) ?? null;   // an orc's, a Skaven's or an undead ship: no book of ours has her sheet, she takes the nearest hull's (ship-token.js)
  // a boat on a voyage is one boat with one sheet: cast by her name she is herself, so what the map does to her goes back to sea with her,
  // and any other of her kind gets another sheet, or it would show her Wounds (sailing #132 Build 3)
  const atSea = x => !!x.flags?.world?.malusVoyage, hers = on && game.actors.find(x => atSea(x) && [lc(name), sheet].includes(lc(x.name)) && isSandboxActor(x) === !!SANDBOX), here = !!hers && on.tokens.some(t => t.actorLink && t.actorId === hers.id);
  if (hers && !here) { await globalThis.MalusVehicle?.redress?.(hers); return { actor: hers, linked: true }; }
  let actor = game.actors.find(x => x.folder?.id === castFolder.id && !atSea(x) && [lc(name), sheet].includes(lc(x.name)));
  // another world NPC by that name; in the sandbox only a sandbox actor (a campaign NPC is never put on a sandbox map)
  // (a player's own skycraft, cart or coach, bought at the market, is put where it waits: mounts #111 Build 3, #131)
  if (!actor) actor = game.actors.find(x => !atSea(x) && lc(x.name) === lc(name) && x.type !== "character" && (!x.hasPlayerOwner || !!x.flags?.world?.malusSky?.owner || !!x.flags?.world?.malusVehicle?.owner) && (!SANDBOX || isSandboxActor(x)));
  if (actor) { await globalThis.MalusVehicle?.redress?.(actor); if (!actor.prototypeToken?.actorLink) await wholeCraft(actor); return { actor }; }
  const order = packId ? [packId, ...BESTIARIES.filter(p => p !== packId)] : BESTIARIES;
  let hit = null; const near = [];
  for (const pid of order) {
    const pack = game.packs.get(pid); if (!pack) continue;
    const idx = await pack.getIndex();
    const e = idx.find(e => lc(e.name) === lc(name)) ?? idx.find(e => lc(e.name) === lc(hull ?? sheet));
    if (e) { hit = { pack, e }; break; }
    for (const x of idx) if (lc(x.name).includes(lc(name)) && near.length < 8) near.push(`${x.name} (${pack.metadata.label})`);
  }
  if (!hit && here) return { error: `"${name}" is on this map already, and she is one boat. Nothing placed.` };
  if (!hit) return { error: `"${name}": not found, nothing placed.` + (near.length ? ` Did you mean: ${near.join("; ")}?` : "") };
  const doc = await hit.pack.getDocument(hit.e._id);
  const data = game.actors.fromCompendium(doc);
  if (hull) { data.name = name; data.prototypeToken = { ...(data.prototypeToken ?? {}), name }; }
  globalThis.MalusVehicle?.dress?.(data);   // a cart, a wagon, a coach: its picture, its squares, its one role, before the sheet is made (#131)
  data.folder = castFolder.id;
  data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { [FLAG]: { source: doc.uuid }, ...(SANDBOX ? { sandbox: true } : {}) } });
  actor = await Actor.create(data, { skipSpecialisationChoice: true });
  await wholeCraft(actor);
  return actor ? { actor } : { error: `"${name}": import failed.` };
}

// ---------- a spell's creatures and a caster's sheet (summoning #176, brief project-files/briefs/summoning.md) ----------
// which of these names has a sheet: in the cast folder, among the world's NPCs, or in an owned bestiary -> [the sheets' own names]
async function ownedSheets(names) {
  const cast = game.folders.find(f => f.type === "Actor" && f.name === CAST)?.id ?? null, out = [];
  const packs = [];
  for (const pid of BESTIARIES) { const pack = game.packs.get(pid); if (pack) packs.push(await pack.getIndex()); }
  for (const n of names) {
    const here = game.actors.find(x => lc(x.name) === lc(n) && x.type !== "character" && !x.hasPlayerOwner && (x.folder?.id === cast || !SANDBOX || isSandboxActor(x)));
    const e = here ?? packs.map(idx => idx.find(x => lc(x.name) === lc(n))).find(Boolean);
    if (e && !out.includes(e.name)) out.push(e.name);
  }
  return out;
}
// an item of the owned packs by its name and type, as data | null
async function ownedItem(type, name) {
  const packs = [...game.packs].filter(p => p.documentName === "Item" && /^wfrp4e/.test(p.metadata?.packageName ?? p.collection ?? ""))
    .sort((x, y) => (y.collection === "wfrp4e-core.items") - (x.collection === "wfrp4e-core.items"));
  for (const pack of packs) {
    const e = (await pack.getIndex()).find(x => x.type === type && lc(x.name) === lc(name));
    if (e) { const d = (await pack.getDocument(e._id)).toObject(); delete d._id; return d; }
  }
  return null;
}
// a trait put on a sheet's data: "Size", "Large" changes the one it has, and one it has switched off (the owned Giant Rat's
// Swarm) is switched on; off: on the sheet but switched off (the module turns it on when the spell says so).
// -> "" | what could not be found
async function giveTrait(data, name, spec = "", off = false, type = "trait") {
  const had = data.items.find(i => i.type === type && lc(i.name) === lc(name));
  const d = had ?? await ownedItem(type, name);
  if (!d) return name;
  d.system ??= {};
  if (spec !== "") foundry.utils.setProperty(d, "system.specification.value", isNaN(spec) ? spec : Number(spec));
  const waits = off && (!had || !!had.system.disabled);                    // one it has already, by day too, stays on
  if (waits) d.flags = foundry.utils.mergeObject(d.flags ?? {}, { world: { [FLAG]: { dark: true } } });
  if (waits || d.system.disabled) d.system.disabled = waits;
  if (!had) data.items.push(d);
  return "";
}
// A sheet as a spell changes it ("adding the Swarm Trait"): a copy of the owned one with the traits put on and taken off, one
// for all casts, in the cast folder. want: {name, traits: [[name, bracket]], lacks: [names], dark: [[name, bracket]], talents: [names]}
async function changedSheet(base, want) {
  const key = [base.name, want.name, ...(want.talents ?? [])].join("|"), castFolder = await folder(CAST, "Actor");
  const had = game.actors.find(x => x.folder?.id === castFolder.id && x.flags?.world?.[FLAG]?.changed === key);
  if (had) {                                                               // made by an older build, a trait of it may be off yet
    const asleep = [...(had.items ?? [])].filter(i => i.type === "trait" && i.system?.disabled && (want.traits ?? []).some(([n]) => lc(n) === lc(i.name))).map(i => ({ _id: i.id ?? i._id, "system.disabled": false }));
    if (asleep.length) await had.updateEmbeddedDocuments("Item", asleep);
    return { actor: had };
  }
  const data = base.toObject(), missing = [];
  delete data._id; delete data.folder; delete data.sort; delete data._stats;
  data.name = want.name;
  data.prototypeToken = { ...(data.prototypeToken ?? {}), name: want.name, actorLink: false };
  data.ownership = { default: 0 };
  data.items = (data.items ?? []).filter(i => !(i.type === "trait" && (want.lacks ?? []).some(l => lc(i.name) === lc(l))));
  for (const [n, spec] of want.traits ?? []) { const m = await giveTrait(data, n, spec); if (m) missing.push(m); }
  for (const n of want.talents ?? []) { const m = await giveTrait(data, n, "", false, "talent"); if (m) missing.push(m); }
  for (const [n, spec] of want.dark ?? []) { const m = await giveTrait(data, n, spec, true); if (m) missing.push(m); }
  data.folder = castFolder.id;
  data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { [FLAG]: { changed: key, source: base.flags?.world?.[FLAG]?.source ?? base.uuid }, ...(SANDBOX ? { sandbox: true } : {}) } });
  const actor = await Actor.create(data, { skipSpecialisationChoice: true });
  return actor ? { actor, missing } : { error: `"${want.name}": the sheet could not be made` };
}
// A spellcaster nobody has a sheet for (Dustin, 2026-12-30: "yes when a necromancer is called for"): Core's Human with the
// Spellcaster trait of that Lore and the Lore's own spells, memorised (Core pp. 310-311). spells: Arcane spells of that Lore
// by name; career: 1 to 4 adds that level of Core's Witch career (p. 108) and those under it, the system's own way.
const loreAsked = n => globalThis.MalusSummon?.engine?.casterLore?.(n) ?? null;
// such a sheet's own name: the plain one is "Necromancer", another build of it says what it has
const casterName = (n, { career = 0, spells = [] } = {}) => { const w = [career ? `career ${career}` : "", ...[].concat(spells ?? [])].filter(Boolean); return w.length ? `${n} (${w.join(", ")})` : n; };
const until = async (ok, ms = 4000) => { for (const t0 = Date.now(); !ok() && Date.now() - t0 < ms;) await new Promise(r => setTimeout(r, 100)); return ok(); };
async function casterSheet(name, { career = 0, spells = [] } = {}) {
  const lore = loreAsked(name), level = Math.max(0, Math.min(4, Math.trunc(Number(career) || 0))), Title = lore.replace(/^./, c => c.toUpperCase());
  const lores = game.wfrp4e?.config?.magicLores ?? {}, wind = game.wfrp4e?.config?.magicWind?.[lore] ?? "Dhar";
  if (Object.keys(lores).length && !(lore in lores)) return { error: `"${name}": no Lore "${lore}" here (${Object.keys(lores).join(", ")}). Nothing placed.` };
  const base = await castActor("Human");
  if (base.error) return base;
  const data = base.actor.toObject(), notes = [], castFolder = await folder(CAST, "Actor");
  delete data._id; delete data.folder; delete data.sort; delete data._stats;
  data.name = casterName(name, { career, spells });
  data.prototypeToken = { ...(data.prototypeToken ?? {}), name, actorLink: false };
  data.ownership = { default: 0 };
  data.folder = castFolder.id;
  const m = await giveTrait(data, "Spellcaster", Title);
  if (m) return { error: `"${name}": the Spellcaster trait is in none of the owned packs. Nothing placed.` };
  // the Lore's own spells, and the Arcane ones asked for, each once
  const own = [], arcane = [], docs = [];
  for (const pack of [...game.packs].filter(p => p.documentName === "Item" && /^wfrp4e/.test(p.metadata?.packageName ?? p.collection ?? ""))) {
    for (const e of await pack.getIndex({ fields: ["system.lore.value", "system.ritual.value"] })) if (e.type === "spell") docs.push({ pack, e });
  }
  docs.sort((x, y) => (y.pack.collection === "wfrp4e-core.items") - (x.pack.collection === "wfrp4e-core.items"));
  const loreIn = e => [e.system?.lore?.value ?? ""].flat().map(lc);
  const add = async (hit, list) => {
    const d = (await hit.pack.getDocument(hit.e._id)).toObject(); delete d._id;
    if (data.items.some(i => i.type === "spell" && lc(i.name) === lc(d.name))) return;
    foundry.utils.setProperty(d, "system.memorized.value", true);
    if (list === arcane) foundry.utils.setProperty(d, "system.lore.value", lore);
    data.items.push(d); list.push(d);
  };
  for (const hit of docs) if (loreIn(hit.e).includes(lore) && !hit.e.system?.ritual?.value) await add(hit, own);
  const missed = [];
  for (const s of [].concat(spells ?? [])) { const hit = docs.find(x => lc(x.e.name) === lc(s)); if (hit) await add(hit, arcane); else missed.push(s); }
  data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { [FLAG]: { source: base.actor.flags?.world?.[FLAG]?.source ?? base.actor.uuid, caster: lore, career: level }, ...(SANDBOX ? { sandbox: true } : {}) } });
  const actor = await Actor.create(data, { skipSpecialisationChoice: true });
  if (!actor) return { error: `"${name}": the sheet could not be made. Nothing placed.` };
  const added = [];
  for (let n = 1; n <= level; n++) {
    let step = null;
    for (const pack of [...game.packs].filter(p => p.collection === "wfrp4e-core.items")) {
      const e = (await pack.getIndex({ fields: ["system.careergroup.value", "system.level.value"] })).find(x => x.type === "career" && lc(x.system?.careergroup?.value) === "witch" && Number(x.system?.level?.value) === n);
      if (e) { step = (await pack.getDocument(e._id)).toObject(); delete step._id; }
    }
    if (!step) { notes.push(`level ${n} of the Witch career is not in the Core items`); break; }
    foundry.utils.setProperty(step, "system.current.value", true);
    foundry.utils.setProperty(step, "system.complete.value", true);
    // its Arcane Magic is the Lore asked for, its Channelling that Lore's wind
    step.system.talents = (step.system.talents ?? []).map(t => /^arcane magic\b/i.test(t) ? `Arcane Magic (${Title})` : t);
    step.system.skills = (step.system.skills ?? []).map(t => /^channelling\b/i.test(t) ? `Channelling (${wind})` : t);
    const chars = Object.keys(step.system.characteristics ?? {}).filter(k => step.system.characteristics[k]);
    const [item] = await actor.createEmbeddedDocuments("Item", [step], { skipSpecialisationChoice: true });
    // a creature's sheet takes a career in by itself (the system's own onCreate); an NPC's is told to, past its question
    if (actor.type !== "creature") await actor.system.advance?.(item);
    const done = await until(() => chars.every(k => Number(actor.system.characteristics?.[k]?.advances ?? 0) >= 5 * n));
    if (!done) notes.push(`${step.name} went on the sheet, but its advances did not all come: look at the sheet`);
    added.push(step.name);
  }
  const skill = re => actor.items.find(i => i.type === "skill" && re.test(i.name) && Number(i.system?.advances?.value ?? 0) > 0)?.system?.total?.value ?? null;
  const tongue = skill(/^language \(magick\)/i), channel = skill(/^channelling/i), int = Number(actor.system.characteristics?.int?.value ?? 0), wp = Number(actor.system.characteristics?.wp?.value ?? 0);
  const best = Math.floor((tongue ?? int) / 10), cn = d => Number(d.system?.cn?.value ?? 0);
  const far = [...own, ...arcane].filter(d => cn(d) > best).map(d => `${d.name} (CN ${cn(d)})`);
  notes.unshift(`${actor.name} [sheet made]: Core's Human, Spellcaster (${Title})${added.length ? `, ${added.join(", ")} (the Witch career, Core p. 108)` : ""}. Spells, memorised: ${own.map(d => d.name).join(", ") || "none owned for that Lore"}${arcane.length ? `; Arcane: ${arcane.map(d => d.name).join(", ")}` : ""}.` +
    ` Language (Magick) ${tongue ?? `none, so Int ${int}`}, Channelling ${channel ?? `none, so WP ${wp}`}: a cast reaches CN ${best} at most${far.length ? `, so short of a Critical Casting it channels first for ${far.join(", ")}` : ", all it knows"}.${level ? "" : " career: 1 to 4 gives it a real caster's skills."}`);
  if (missed.length) notes.push(`no owned spell ${missed.map(x => `"${x}"`).join(", ")}`);
  return { actor, notes };
}

// ---------- a river (driven vehicles #131, Build 3: the module's boat.js) ----------
// Where the water of a map is, and which way it runs, kept on the scene for the boats: the marks a ready map calls river, lake,
// water... (map-catalogue.json, solid), and the DM's current: "south". -> "" | what was wrong
async function keepWater(scene, rec, current) {
  const E = globalThis.MalusBoat?.engine, flag = scene.getFlag("world", FLAG) ?? {}, marks = marksOf(scene, rec), upd = {};
  if (!E) return current == null ? "" : "current: the Malus Narrator module is not loaded in this window (F5)";
  if (flag.water === undefined && marks) {
    const P = await placementEngine(), d = dims(scene);
    upd[`flags.world.${FLAG}.water`] = E.waterIn(P.fromMarks(marks, { x: d.sceneX, y: d.sceneY }, 1).solids);
  }
  const way = current == null ? null : E.currentOf(current);
  if (current != null && (way || /^(?:none|still|no)\b/.test(lc(current)))) upd[`flags.world.${FLAG}.current`] = way;
  if (Object.keys(upd).length) await scene.update(upd);
  return current == null || `flags.world.${FLAG}.current` in upd ? "" : `current: "${current}" is no way the river runs (north, south-east... or none)`;
}
// open {boat}: this map is the deck of that boat, whose marker goes to the tiller, before anyone is placed
async function moorBoat(scene, rec, name) {
  const boats = globalThis.MalusBoat, spec = globalThis.MalusVehicle?.engine?.craftNamed?.(name) ?? null;
  if (!boats?.moor) return "boat: the Malus Narrator module is not loaded in this window (F5), so she has no marker";
  if (spec && !spec.deck) return boats.engine.B.notDeck(name);
  // a ship of the sea, or a river barge that is out at sea, by her own sheet: a boarding (#132)
  const hers = globalThis.MalusSail?.boat?.(spec?.sheet ?? name, SPACE) ?? null, ship = hers && (!spec || hers.flags?.world?.malusVoyage) ? hers : null;
  const got = ship ? { actor: ship } : await castActor(name);
  if (got.error) return `boat: ${got.error}`;
  const at = (marksOf(scene, rec)?.spots ?? []).find(s => s.kind === "tiller" || /\btiller\b/i.test(s.name ?? "")), p = at ? fromImage(scene, at.at) : namedPoint(scene, rec, "centre").p, gs = dims(scene).size, sq = n => isSquare(scene) ? Math.floor(n / gs) * gs : Math.round(n - gs / 2);
  const r = await boats.moor(scene.id, got.actor, { x: sq(p.x), y: sq(p.y) }, { tiller: !!at });
  return r.error ?? r.line;
}

// Puts a token at x, y (its top-left) without walking. In v14.370 a plain update({x, y}) is cut at
// the first wall like move() (NPC movement's probe, 2026-11-26), so it goes by move() with walls
// ignored, and by a plain update only where move() is missing or did not get there.
async function putToken(scene, t, x, y, opt = {}) {
  allowMove(t);
  if (typeof t.move === "function") {
    try { await t.move([{ x, y, ...(isSquare(scene) ? { snapped: true } : {}) }], { method: "api", autoRotate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true }, animate: false, ...opt }); } catch (e) {}
    const now = scene.tokens.get(t.id);
    if (now && Math.hypot(now.x - x, now.y - y) <= 2) return;
  }
  const now = scene.tokens.get(t.id) ?? t;
  await now.update({ x, y }, { animate: false, ...opt });
}
// a token walks a route (TokenDocument#move, Foundry v13+); a move Foundry stops short is finished by putToken
// NPC movement Build 2 (#24): a walk of this token still playing on this window is waited for first (3 s at most; a
// covered window plays it slowly), and each walk is noted (MalusNPC.noteWalk, posted in the health report) with what
// move() answered and the state of the token's movement, so a walk that was finished by a plain move says why.
async function walkToken(scene, t, path, opt = {}) {
  allowMove(t);
  const gs = dims(scene).size, w = t.width * gs, h = t.height * gs;
  const wps = path.slice(1).map(p => ({ x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2) }));
  const end = wps[wps.length - 1];
  // a walk that ends on a square says so, and Foundry measures it in squares (one cut short in a crowd may not)
  if (isSquare(scene) && end && Math.abs(end.x / gs - Math.round(end.x / gs)) < 0.01 && Math.abs(end.y / gs - Math.round(end.y / gs)) < 0.01) end.snapped = true;
  let walked = false, said = null, err = null, waited = 0;
  try {
    const prev = t.object?.movementAnimationPromise;
    if (prev) { const t0 = Date.now(); await Promise.race([prev, new Promise(r => setTimeout(r, 3000))]); waited = Date.now() - t0; }
  } catch (e) {}
  if (typeof t.move === "function") {
    try { said = await t.move(wps, { method: "api", autoRotate: false, showRuler: false, ...opt }); walked = said !== false; }
    catch (e) { walked = false; err = e.message; }
  }
  const mv = (() => { try { const m = scene.tokens.get(t.id)?.movement; return m ? { state: m.state ?? null, constrained: m.constrained ?? null } : null; } catch (e) { return null; } })();
  // move() answers at once and the token's document gets to the end only as the walk plays (the PC step,
  // 2026-11-26: read at once, every walk looked stopped and was finished by a jump). So the walk is waited for, at
  // its pace when one is given (NPC movement, #24): the position is read until it is there, for the walk's time and
  // 2.5 s more at most
  const at = () => { const n = scene.tokens.get(t.id); return n && Math.hypot(n.x - end.x, n.y - end.y) <= 2; };
  if (walked) {
    const sp = Number(opt.animation?.movementSpeed);
    let px = 0;
    for (let i = 1; i < path.length; i++) px += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    const ms = sp > 0 ? Math.min(8000, px / gs / sp * 1000) : 0;
    const until = Date.now() + ms + 2500;
    while (!at() && Date.now() < until) await new Promise(r => setTimeout(r, 100));
  }
  const now = scene.tokens.get(t.id), there = at();
  const pxLen = path.reduce((n, p, i) => i ? n + Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y) : 0, 0);
  try {
    globalThis.MalusNPC?.noteWalk?.({ token: t.name, scene: scene.name, by: opt.malusNpc ?? null, yards: pathYards(scene, path, Math.round(pxLen / gs * (scene.grid?.distance || 2) * 10) / 10),
      moveSaid: said === false ? false : said === true ? true : said == null ? null : typeof said, error: err, movement: mv, waited,
      drawn: !!t.object, there, finished: now && !there ? "plain move" : null });
  } catch (e) {}
  if (now && !there) { await putToken(scene, now, end.x, end.y, opt); return walked ? "walked (finished by a plain move)" : "moved"; }
  return walked ? "walked" : "moved";
}
// The way a token leaves by or comes in by (NPC movement, #24, 2026-11-26): the way named, else the nearest by route
// of the map's ways in, else of its four edges (as where lists them: an indoor map's edge can be inside a room).
// -> {at: {x, y, words}, rt, name} | {error}
function wayFor(eng, rec, from, size, { way = null, ignore, pcs, opt = {} } = {}, roles = {}) {
  const ways = (rec?.ways_in ?? []).map(w => w.name);
  const names = way != null ? [way] : ways.length ? ways : ["the north edge", "the south edge", "the east edge", "the west edge"];
  let best = null, why = null;
  for (const n of names) {
    const r = eng.place({ at: n, n: 1, size, ignore, pcs }, roles);
    if (r.error || !r.points.length) { why = why ?? r.error ?? `no free ground by ${n}`; continue; }
    const rt = eng.route(from, r.points[0], size, opt);
    if (!rt.ok) { why = why ?? rt.why; continue; }
    if (!best || rt.yards < best.rt.yards) best = { at: r.points[0], rt, name: String(n) };
  }
  return best ?? { error: why ?? "no way out" };
}
// A token at `from` (a way in) walks to `spot` at a walk, opening the unlocked doors on its way. -> null, or why it
// was put on its spot instead
async function walkInto(scene, eng, t, spot, opt = {}) {
  const gs = dims(scene).size, rt0 = eng.route(tokenMid(scene, t), spot, t.width, { throughClosed: true });
  const rt = rt0.ok ? { ...rt0, yards: pathYards(scene, rt0.path, rt0.yards) } : rt0;
  if (!rt.ok) {
    await putToken(scene, t, Math.round(spot.x - t.width * gs / 2), Math.round(spot.y - t.height * gs / 2), opt);
    eng.moveToken(t.id, spot);
    return `put on its spot: no way in (${rt.why})`;
  }
  const OPEN = CONST.WALL_DOOR_STATES?.OPEN ?? 1;
  const shut = rt.doors.filter(x => x.ds !== OPEN).map(x => scene.walls.get(x.id)).filter(Boolean);
  if (shut.length) await scene.updateEmbeddedDocuments("Wall", shut.map(w => ({ _id: w.id, ds: OPEN })), opt);
  const speed = globalThis.MalusNPC?.rules?.paceSpeed?.("walk", rt.yards, scene.grid?.distance || 2);
  await walkToken(scene, t, rt.path, speed ? { ...opt, animation: { movementSpeed: speed } } : opt);
  eng.moveToken(t.id, spot);
  return null;
}
// The last point back along a walk's path where its token may stand (a free square on squares), reached by a route no
// longer than the walk was. -> {path, doors, yards} | null
function lastFreeOnPath(eng, path, from, t, ignore, ropt, yards, scene) {
  const gs = dims(scene).size, step = gs / 2, mover = eng.tokens().find(x => x.id === t.id) ?? null, seen = new Set();
  for (let i = path.length - 1; i > 0; i--) {
    const a = path[i], b = path[i - 1], L = Math.hypot(a.x - b.x, a.y - b.y), n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k <= n; k++) {
      const p = eng.snap({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }, t.width), key = `${Math.round(p.x)},${Math.round(p.y)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (Math.hypot(p.x - from.x, p.y - from.y) < 2) return null;          // back where it started
      if (eng.free(p, t.width, { ignore, mover }).length) continue;
      const r2 = eng.route(from, p, t.width, ropt);
      if (!r2.ok) continue;
      const y2 = pathYards(scene, r2.path, r2.yards);
      if (y2 > yards + 0.05) continue;
      return { path: r2.path, doors: r2.doors, yards: y2 };
    }
  }
  return null;
}
const findingLine = (eng, f) => `${f.name}${f.pc ? " (a player's token)" : f.prop ? " (prop)" : ""}: ${f.why.join(", ")} (${eng.describe(f.at)})`;

// ---------- helpers that other macros own ----------
async function dmTools(args) {
  const m = game.macros.getName("DM Tools");
  if (!m) return "DM Tools macro missing";
  try { return await m.execute({ args, ...args }); } catch (e) { return `DM Tools: ${e.message}`; }
}
async function dmHelper(args) {
  const m = game.macros.getName("DM Helper");
  if (!m) return "DM Helper macro missing";
  args = { space: SPACE, ...args };              // the helper works in the same space as this call
  try { return await m.execute({ args, ...args }); } catch (e) { return `DM Helper: ${e.message}`; }
}

function placeScene(name) {
  if (!name) return null;
  const mine = game.scenes.filter(s => s.getFlag("world", FLAG)?.place && inSpace(s));
  return mine.find(s => lc(s.name) === lc(name)) ?? null;
}
function playersScene() {
  const n = {};
  for (const u of game.users) if (u.active && !u.isGM && u.viewedScene && inSpace(game.scenes.get(u.viewedScene))) n[u.viewedScene] = (n[u.viewedScene] ?? 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  return [game.scenes.get(best), game.scenes.active].find(inSpace) ?? null;
}
function sceneFor(name) {
  if (!name) return playersScene();
  const s = placeScene(name) ?? game.scenes.find(s => lc(s.name) === lc(name) && inSpace(s)) ?? game.scenes.get(name) ?? null;
  return inSpace(s) ? s : null;               // the other space's scenes are never touched from here
}
// A floor of a ready map (floors[]) is another picture, so it is its own record for placing (token placement Build 2,
// 2026-11-27): its own marks, ways in, spots and shift. The floor whose source is the map's own picture is the map;
// another floor has only what it carries itself: the ground floor's furniture, ways in and spots are not on it.
function floorView(rec, floor) {
  const f = floor && Array.isArray(rec?.floors) ? rec.floors.find(x => lc(x.name) === lc(floor)) : null;
  if (!f || (f.source && rec.source && f.source.pack === rec.source.pack && f.source.id === rec.source.id)) return rec;
  // a floor below ground (a cellar) is dark at every hour like an underground map (tutorial #101, 2026-12-05)
  return { ...rec, floor: f.name, marks: f.marks ?? null, shift: f.shift ?? null, ways_in: f.ways_in ?? [], spots: f.spots ?? [],
    underground: f.underground ?? rec.underground };
}
// A night, winter or other picture (variants) that is not the map's own picture carries its own marks and ways in, the
// same way; one with no marks is the same picture in other light and is placed by the map's.
function pictureView(rec, src) {
  if (!rec?.variants || !src) return rec;
  const id = typeof src === "string" ? src.split(".").pop() : src.id;
  const v = Object.values(rec.variants).flatMap(o => Object.values(o ?? {})).find(x => x?.marks && x.id === id &&
    (typeof src === "string" ? src.includes(x.pack) : x.pack === src.pack));
  return v ? { ...rec, marks: v.marks, shift: v.shift ?? null, ways_in: v.ways_in ?? [], spots: v.spots ?? [] } : rec;
}
const recOf = (cat, scene) => {
  const f = scene?.getFlag("world", FLAG), e = entryById(cat, f?.map ?? "");
  return e ? pictureView(floorView(e, f?.floor), f?.source) : (f?.rec ?? null);
};

// Daylight and faint light (Foundry's global light up to DAYLIGHT_MAX darkness) on every ready map but an underground
// one: by day a building is lit by its windows, by night moon, stars and cracks in the shutters still show the room,
// dimly. Underground (crypt, sewers, a made cave) is darkness 1 at every hour: only carried and set lights. Lambert, a
// human, saw nothing in the sandbox inn twice (2026-11-20, 11-27) while the dwarf and the elf saw by their Night
// Vision: indoor maps used to get no global light at all, and outdoor ones lost it at dusk.
function daylit(rec) { return !!rec && !rec.underground; }

function darknessFor(rec, part, wantIndoor) {
  if (rec?.underground) return 1;            // underground: dark at every hour; only carried and set lights
  const indoor = wantIndoor ?? rec?.indoor ?? false;
  if (indoor) return { night: 0.6, dusk: 0.35, dawn: 0.35, day: 0 }[part];
  return { night: 0.85, dusk: 0.5, dawn: 0.45, day: 0 }[part];
}

// v14 scenes hold levels; new tiles, drawings, notes, lights, walls and tokens go on the scene's first one
function levelOf(scene) {
  try { return scene.initialLevel?.id ?? scene.levels?.contents?.[0]?.id ?? scene.levels?.[0]?.id ?? null; } catch (e) { return null; }
}
const L = (scene, o) => { const l = levelOf(scene); return l ? { ...o, level: l } : o; };

// ---------- maps the party travels on: journeys (region maps) and towns (Build 2) ----------
// A copy of the owned region or town map without the module's pins and hidden GM drawings, no
// darkness and no token vision (players see the whole map), one party marker (a tile: no actor,
// no dialog, nobody owns it) and pins only for places the party knows. Each pin opens a one-line
// page of the player-visible journal "Places you've been". The names printed by the module's own
// pins are kept as a private list for the DM (the gazetteer), so "move to Bögenhafen" works
// without showing the party anything it does not know.
const MAPS = SANDBOX ? "Sandbox" : "Journeys and towns";
const JOURNAL = SANDBOX ? "Places you've been (Sandbox)" : "Places you've been";
const PIN_ICON = "systems/wfrp4e/icons/buildings/point_of_interest.png";
const MARKER_ICONS = ["icons/environment/people/group.webp", "icons/svg/target.svg", "icons/svg/mystery-man.svg"];
const TILE_XY_IS_CENTRE = true;   // v14: a Tile's x/y is its centre (checked again in the Build 2 Foundry test)
const fold = s => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mflag = scene => scene?.getFlag("world", FLAG) ?? {};
const isMapScene = scene => { const f = mflag(scene); return !!(f.journey || f.town); };
// the GM screen's two pictures (gm-screen.js flags the players' side): never squared
const isGmScreen = scene => { try { return !!scene?.getFlag?.("world", "gmScreen") || /^GM Screen\b/i.test(String(scene?.name ?? "")); } catch (e) { return false; } };

async function markerIcon() {
  for (const src of MARKER_ICONS) {
    try { if ((await fetch(src, { method: "HEAD" })).ok) return src; } catch (e) { /* next */ }
  }
  return MARKER_ICONS.at(-1);
}
// the names on the module's own pins and labels, resolved from its journals: for the DM only
async function gazetteer(doc) {
  const out = [], cache = {};
  const pkg = doc.pack ? game.packs.get(doc.pack)?.metadata?.packageName : null;
  const jpacks = pkg ? game.packs.filter(p => p.documentName === "JournalEntry" && p.metadata?.packageName === pkg) : [];
  async function entry(id) {
    if (id in cache) return cache[id];
    let e = doc.pack ? null : (game.journal?.get(id) ?? null);
    for (const p of jpacks) {
      if (e) break;
      const idx = await p.getIndex();
      if (idx.get?.(id) ?? idx.find?.(x => x._id === id)) e = await p.getDocument(id);
    }
    return (cache[id] = e);
  }
  for (const n of doc.notes ?? []) {
    let name = String(n.text ?? "").trim();
    if (!name && n.entryId) {
      try { const e = await entry(n.entryId); name = (n.pageId ? e?.pages?.get(n.pageId)?.name : null) ?? e?.name ?? ""; } catch (e) { name = ""; }
    }
    if (name) out.push({ name, x: Math.round(n.x), y: Math.round(n.y) });
  }
  for (const d of doc.drawings ?? []) {
    const name = String(d.text ?? "").trim();
    if (name) out.push({ name, x: Math.round(d.x + (d.shape?.width ?? 0) / 2), y: Math.round(d.y + (d.shape?.height ?? 0) / 2), area: true });
  }
  return out;
}
async function makeMapScene(rec, name, extra) {
  const doc = await sourceScene(rec.source);
  if (!doc) return null;
  const data = doc.toObject();
  delete data._id;
  tilesByMiddle(data.tiles);
  data.name = name;
  data.folder = (await folder(MAPS, "Scene")).id;
  data.active = false;
  data.navigation = true;
  data.grid = { ...(data.grid ?? {}), type: CONST.GRID_TYPES.GRIDLESS };   // keeps the module's distance and units (miles)
  data.tokenVision = false;
  if (data.fog) data.fog.exploration = false;
  data.environment = { ...(data.environment ?? {}), darknessLevel: 0 };
  data.notes = [];                                                  // no module pins (no spoilers)
  data.tokens = [];
  data.drawings = (data.drawings ?? []).filter(d => !d.hidden);    // hidden drawings are GM aids
  const gaz = await gazetteer(doc);
  data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { [FLAG]: {
    place: name, map: rec.id, kind: rec.kind, source: doc.uuid, made: Date.now(), scaleOk: rec.scale === "source",
    gazetteer: gaz, pins: [], ...extra } } });
  return await Scene.create(marked(data));
}
function scaleOf(scene) {
  if (!mflag(scene).scaleOk) return null;
  return { per: (Number(scene.grid.distance) || 1) / (Number(scene.grid.size) || dims(scene).size), units: lc(scene.grid.units) || "mi" };
}
function distance(scene, pts) {
  const s = scaleOf(scene); if (!s) return null;
  let v = 0; for (let i = 1; i < pts.length; i++) v += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return { v: v * s.per, units: s.units };
}
function say(dv) {
  if (!dv) return null;
  if (/^mi/.test(dv.units)) return dv.v < 1 ? "under a mile" : `about ${Math.round(dv.v)} mile${Math.round(dv.v) === 1 ? "" : "s"}`;
  return `about ${Math.round(dv.v)} ${dv.units === "yd" ? "yards" : dv.units}`;
}
function compass(p, q) {   // direction from p to q (y grows southward)
  const a = (Math.atan2(-(q.y - p.y), q.x - p.x) * 180 / Math.PI + 360) % 360;
  return ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"][Math.round(a / 45) % 8];
}
function pickName(list, s) {
  const f = fold(s).replace(/^the /, "");
  const nm = x => fold(x.name).replace(/^the /, "");
  for (const test of [x => nm(x) === f, x => nm(x).startsWith(f), x => nm(x).includes(f)]) {
    const hits = list.filter(test);
    const names = [...new Set(hits.map(x => x.name))];
    if (names.length === 1) return { hit: hits[0], more: hits.length - 1 };
    if (names.length > 1) return { choices: names.slice(0, 8) };
  }
  return {};
}
// a point on a journey or town map: a pin, a name from the gazetteer, "here" (the marker), an edge,
// [x, y] per cent across and down, or {between: [A, B], part: 0.5}
function mapPoint(scene, at) {
  const f = mflag(scene), d = dims(scene);
  if (at == null || at === "") return { error: "no place given" };
  if (Array.isArray(at)) return { name: `${at[0]}% across, ${at[1]}% down`, p: { x: d.sceneX + d.sceneWidth * Number(at[0]) / 100, y: d.sceneY + d.sceneHeight * Number(at[1]) / 100 } };
  if (typeof at === "object" && at.between) {
    const [A, B] = at.between.map(x => mapPoint(scene, x));
    if (A.error || B.error) return { error: A.error ?? B.error };
    const k = Math.max(0, Math.min(1, Number(at.part ?? 0.5)));
    return { name: `${Math.round(k * 100)}% of the way from ${A.name} to ${B.name}`, p: { x: A.p.x + (B.p.x - A.p.x) * k, y: A.p.y + (B.p.y - A.p.y) * k } };
  }
  const s = lc(at);
  if (["here", "party", "marker"].includes(s)) return f.at ? { name: "where the party is", p: f.at } : { error: "the party marker is not on this map yet" };
  const pins = (f.pins ?? []).map(x => ({ ...x, known: true }));
  for (const list of [pins, f.gazetteer ?? []]) {
    const r = pickName(list, at);
    if (r.hit) return { name: r.hit.name, p: { x: r.hit.x, y: r.hit.y }, known: !!r.hit.known, more: r.more };
    if (r.choices) return { error: `"${at}" could be: ${r.choices.join("; ")}` };
  }
  const e = edgePoint(scene, s.replace(/ edge$/, ""));
  if (e) return { name: `the ${s.replace(/ edge$/, "")} edge`, p: e };
  return { error: `no place called "${at}" on this map. Give a pin, a name printed on the map, an edge, or [x, y] per cent across and down` };
}
function nearest(scene, p, n = 4) {
  const f = mflag(scene);
  const all = [...(f.pins ?? []).map(x => ({ ...x, known: true })), ...(f.gazetteer ?? []).filter(g => !(f.pins ?? []).some(x => fold(x.name) === fold(g.name)))];
  return all.map(x => ({ ...x, dpx: Math.hypot(x.x - p.x, x.y - p.y) })).sort((a, b) => a.dpx - b.dpx).slice(0, n)
    .map(x => {
      const dv = distance(scene, [p, x]);
      const close = x.dpx < dims(scene).size * 1.5;
      return `${x.name}${x.known ? "" : " (not pinned)"}: ${close ? "here" : `${say(dv) ?? "some way"} ${compass(p, x)}`}`;
    });
}
async function setMarker(scene, p) {
  const f = mflag(scene), d = dims(scene);
  const size = Math.max(60, Math.round(Math.min(d.sceneWidth, d.sceneHeight) * 0.02));
  const xy = TILE_XY_IS_CENTRE ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: Math.round(p.x - size / 2), y: Math.round(p.y - size / 2) };
  const tile = f.marker ? scene.tiles?.get(f.marker) : null;
  const upd = { [`flags.world.${FLAG}.at`]: { x: Math.round(p.x), y: Math.round(p.y) } };
  if (tile) await scene.updateEmbeddedDocuments("Tile", [{ _id: tile.id, ...xy }]);
  else {
    const [t] = await scene.createEmbeddedDocuments("Tile", [L(scene, { ...xy, width: size, height: size, texture: { src: await markerIcon() },
      hidden: false, locked: true, elevation: 1, sort: Math.max(0, ...scene.tiles.map(t => Number(t.sort) || 0)) + 1,
      flags: { world: { [FLAG]: { marker: true } } } })]);
    upd[`flags.world.${FLAG}.marker`] = t?.id ?? null;
  }
  await scene.update(upd);
}
async function placesJournal() {
  let j = game.journal.find(x => x.getFlag?.("world", FLAG)?.journal && !!x.getFlag("world", "sandbox") === SANDBOX) ?? game.journal.getName(JOURNAL);
  if (!j) j = await JournalEntry.create({ name: JOURNAL, ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
    ...(SANDBOX ? { folder: (await folder("Sandbox", "JournalEntry")).id } : {}),
    flags: { world: { [FLAG]: { journal: true }, ...(SANDBOX ? { sandbox: true } : {}) } } });
  return j;
}
async function addPin(scene, name, at, note, icon) {
  const pt = mapPoint(scene, at ?? name);
  if (pt.error) return pt.error;
  const j = await placesJournal();
  let page = j.pages.find(p => fold(p.name) === fold(name));
  const text = { content: note ? `<p>${esc(note)}</p>` : "" };
  if (!page) [page] = await j.createEmbeddedDocuments("JournalEntryPage", [{ name, type: "text", text }]);
  else if (note) await page.update({ text });
  const f = mflag(scene), d = dims(scene), pins = f.pins ?? [];
  const isz = Math.max(32, Math.round(Math.min(d.sceneWidth, d.sceneHeight) * 0.012)), fs = Math.max(24, Math.round(isz * 0.7));
  const x = Math.round(pt.p.x), y = Math.round(pt.p.y);
  const tag = { world: { [FLAG]: { pin: name } } };
  // the note opens the page (players see it when map notes are switched on); the label is always shown
  const noteData = L(scene, { entryId: j.id, pageId: page.id, x, y, texture: { src: icon ?? PIN_ICON }, iconSize: isz, text: "", global: true, flags: tag });
  const w = Math.round(Math.max(4, name.length) * fs * 0.62 + fs), h = Math.round(fs * 1.5);
  // a readable banner in the map-kit style (MAP-CONVENTIONS): dark fill, gold edge, light text
  const labelData = L(scene, { x: Math.round(x - w / 2), y: Math.round(y + isz / 2 + 4), shape: { type: "r", width: w, height: h }, text: name, fontSize: fs,
    fontFamily: "Signika", textColor: "#f3e6c4", textAlpha: 1, fillType: CONST.DRAWING_FILL_TYPES?.SOLID ?? 1, fillColor: "#140d08", fillAlpha: 0.78,
    strokeWidth: Math.max(2, Math.round(fs / 12)), strokeColor: "#c9a86a", strokeAlpha: 0.9, elevation: 11, hidden: false, locked: true, flags: tag });
  const old = pins.find(p => fold(p.name) === fold(name));
  let noteId = old?.note, labelId = old?.label;
  if (noteId && scene.notes.get(noteId)) await scene.updateEmbeddedDocuments("Note", [{ _id: noteId, ...noteData }]);
  else [{ id: noteId } = {}] = await scene.createEmbeddedDocuments("Note", [noteData]);
  if (labelId && scene.drawings.get(labelId)) { const { flags, ...style } = labelData; await scene.updateEmbeddedDocuments("Drawing", [{ _id: labelId, ...style }]); }
  else [{ id: labelId } = {}] = await scene.createEmbeddedDocuments("Drawing", [labelData]);
  const rec = { name, x, y, note: noteId, label: labelId, page: page.id };
  await scene.update({ [`flags.world.${FLAG}.pins`]: [...pins.filter(p => p !== old), rec] });
  return `${old ? "Moved pin" : "Pinned"} "${name}" at ${pt.name}${note ? ` ("${note}")` : ""}. Players can open its page in "${JOURNAL}".`;
}
async function travelOp(scene, rec, op, a) {
  const f = mflag(scene);
  if (op === "move") {
    if (a.to == null) return "move needs to: a pin, a name on the map, an edge, [x, y] per cent, or {between: [A, B], part}";
    const to = mapPoint(scene, a.to);
    if (to.error) return to.error;
    const via = [];
    for (const v of [].concat(a.via ?? [])) { const r = mapPoint(scene, v); if (r.error) return r.error; via.push(r); }
    const from = f.at ? { name: nearestName(scene, f.at), p: f.at } : null;
    await setMarker(scene, to.p);
    const log = [...(f.log ?? []), { to: to.name, x: Math.round(to.p.x), y: Math.round(to.p.y), when: game.time.worldTime }].slice(-40);
    await scene.update({ [`flags.world.${FLAG}.log`]: log, [`flags.world.${FLAG}.lastOpened`]: Date.now() });
    const dv = from ? distance(scene, [from.p, ...via.map(v => v.p), to.p]) : null;
    return `Party marker moved to ${to.name}${to.known === false ? " (not pinned yet: pin it once the party knows the name)" : ""}` +
      (from ? ` from ${from.name}` + (via.length ? ` by way of ${via.map(v => v.name).join(", ")}` : "") +
        `: ${say(dv) ?? "distance unknown (this map has no scale)"}${dv ? " in straight lines on this map; roads and rivers wind, so a real route is longer" : ""}.` : ".");
  }
  if (op === "pin") {
    if (!a.name) return "pin needs name (and at, unless the name is printed on the map)";
    return await addPin(scene, String(a.name).trim(), a.at ?? null, a.note ?? null, a.icon ?? null);
  }
  if (op === "where") {
    const sc = scaleOf(scene), d = dims(scene);
    const size = sc ? `${Math.round(d.sceneWidth * sc.per)} × ${Math.round(d.sceneHeight * sc.per)} ${sc.units === "mi" ? "miles" : sc.units}` : "no scale";
    return `"${scene.name}" (${rec?.id ?? f.map}, ${size}).` +
      `\nParty marker: ${f.at ? `${nearestName(scene, f.at)}. Nearest: ${nearest(scene, f.at).join("; ")}` : "not placed (move {to})"}` +
      `\nPins the party knows: ${(f.pins ?? []).map(p => p.name).join(", ") || "none"}` +
      `\n"Not pinned" names are printed on the module's map for the DM: the party may not know them.`;
  }
  return null;
}
// A book town's own map tied to the travel maps (region travel Build 2, R2-3): each PC in that town has their own token
// at their spot there, and their player drags it; the DM's hand is set, for where the story put them. Pins are the
// town's own (addPin). The same map opened under another place's name stays a plain town map (travelOp).
async function townTied(rec, op, a, T) {
  if (op === "move") return `Players drag their own tokens on ${rec.title}'s map (Dustin, 2026-11-20). Your hand, only where the story has put them: town {op: "set", place: "${rec.title}", who, at?, why}.`;
  if (op === "set") return await T.townSet(SPACE, { map: rec.id, who: a.who ?? "party", at: a.at ?? null, why: a.why });
  const before = await T.sceneForMap(rec.id, SPACE);
  const scene = before ?? await T.sceneForMap(rec.id, SPACE, { make: true });
  if (!scene) return `The map ${rec.id} could not be loaded (pack ${rec.source?.pack} missing?).`;
  const made = !before;
  if (made) await keepQuiet(scene, "made by town");
  await T.sync(scene);
  if (op === "pin") {
    if (!a.name) return "pin needs name (and at, unless the name is printed on the map)";
    return await addPin(scene, String(a.name).trim(), a.at ?? null, a.note ?? null, a.icon ?? null);
  }
  if (op === "where") return `"${scene.name}" (${rec.id}): ${rec.says ?? ""}\n${T.describeTown(scene)}` +
    `\nPins the party knows here: ${(mflag(scene).pins ?? []).map(p => p.name).join(", ") || "none"}. "Not pinned" names are printed on the module's map for the DM: the party may not know them.`;
  if (op !== "open" && op !== "show") return `town ops on ${rec.title}'s own map: open {place, go?} | set {place, who?, at?, why} | pin {place, name, at?, note?} | where {place}`;
  await scene.update({ [`flags.world.${FLAG}.lastOpened`]: Date.now() });
  if (a.go === false) return `${made ? "Prepared" : "Already prepared"}: "${scene.name}" (scene ${scene.id}). Not shown yet.\n${T.describeTown(scene)}`;
  if (a.card !== false) await dmTools({ action: "card", title: scene.name, text: a.subtitle ?? "", seconds: 4 });
  await scene.activate();
  const notes = [];
  const mood = (a.mood === null || a.mood === false) ? null : (a.mood ?? (made ? rec.mood : mflag(scene).mood));
  if (mood) notes.push(`sound: ${String(await dmHelper({ action: "soundscape", op: "set", mood, scene: scene.id })).split("\n")[0]}`);
  let v = null;
  try { v = await T.arrive(SPACE, { place: rec.title }); } catch (e) { /* travel maps not loaded */ }
  return [`${made ? "Made and opened" : "Opened"} "${scene.name}" (scene ${scene.id}): ${rec.says}`, T.describeTown(scene),
    "Players can open it on their own screen with /map or the panel's Map button.", v ? `travel maps: ${v}` : "",
    notes.length ? `Notes: ${notes.join("; ")}` : ""].filter(Boolean).join("\n");
}
function nearestName(scene, p) {
  const f = mflag(scene);
  const all = [...(f.pins ?? []), ...(f.gazetteer ?? [])];
  if (!all.length) return "the marked spot";
  const best = all.map(x => ({ x, dpx: Math.hypot(x.x - p.x, x.y - p.y) })).sort((a, b) => a.dpx - b.dpx)[0];
  if (best.dpx < dims(scene).size * 1.5) return best.x.name;
  const dv = distance(scene, [best.x, p]);
  return `${say(dv) ?? "some way"} ${compass(best.x, p)} of ${best.x.name}`;
}
async function showMap(scene, rec, a, made) {
  const notes = [];
  if (a.at != null) {
    const r = mapPoint(scene, a.at);
    if (r.error) notes.push(r.error); else await setMarker(scene, r.p);
  }
  await scene.update({ [`flags.world.${FLAG}.lastOpened`]: Date.now() });
  const f = mflag(scene);
  if (a.go === false) return `${made ? "Prepared" : "Already prepared"}: "${scene.name}" (scene ${scene.id}). Not shown yet.`;
  if (a.card === true || (a.card !== false && f.town)) await dmTools({ action: "card", title: scene.name, text: a.subtitle ?? "", seconds: 4 });
  await scene.activate();
  const mood = (a.mood === null || a.mood === false) ? null : (a.mood ?? (made ? rec?.mood : f.mood));   // mood: null = no sound
  if (mood) notes.push(`sound: ${String(await dmHelper({ action: "soundscape", op: "set", mood, scene: scene.id })).split("\n")[0]}`);
  const sc = scaleOf(scene);
  return [`${made ? "Made and opened" : "Opened"} "${scene.name}" (scene ${scene.id})${rec ? `: ${rec.says}` : ""}`,
    `Party marker: ${f.at ? nearestName(scene, f.at) : "not placed yet (move {to})"}. ${sc ? "Distances in " + (sc.units === "mi" ? "miles" : sc.units) + " by this map's scale." : "No scale: no distances."}`,
    `Pins the party knows: ${(f.pins ?? []).map(p => p.name).join(", ") || "none yet"}. ${(f.gazetteer ?? []).length} names printed on the module's map are known to the DM only (where, move).`,
    notes.length ? `Notes: ${notes.join("; ")}` : ""].filter(Boolean).join("\n");
}

// ---------- sounds at a spot on the map (background sounds #174, Build 3) ----------
// A fire, a well, a mill's wheel and a river sound from where they stand, as Foundry's own AmbientSounds. What sounds,
// how loud and how far is "spots" in sound-beds.json; where, and each sound's settings, is the Malus Narrator module's
// spots-engine.js; whether a window hears one now (the switch, a fire that is out) is its spots.js. Travel and town maps
// get none (his answer 7, 2026-12-30). A failure here never stops what called it.
// the water of a place the engine made, in scene pixels
const waterOf = (scene, made) => {
  const d = dims(scene), k = made.k ?? 1, at = ([x, y]) => [x * k + d.sceneX, y * k + d.sceneY];
  return { river: made.river?.pts.map(at) ?? null, wheels: (made.buildings ?? []).filter(b => b.wheel).map(b => at(b.wheel.c)) };
};
// what a whole place holds that could sound: the marks of a made place, our own tiles and lights, its water
async function soundingPlace(scene, water) {
  const f = mflag(scene), d = dims(scene), lib = await propLibrary(), bySrc = new Map(Object.entries(lib.pieces).map(([k, p]) => [p.src, k]));
  const unmarked = f.make && f.rec?.marks?.furniture === false;      // made before marks: a fire of the remake counts only where a light of the map's own stands
  const again = f.make && ((f.river && !water) || unmarked) ? await madeAgain(scene) : null;
  if (again) water ??= waterOf(scene, again.made);
  const lit = s => scene.lights.some(l => l.flags?.world?.[FLAG]?.made && Math.hypot(l.x - s.box[0] - d.sceneX, l.y - s.box[1] - d.sceneY) < d.size / 2);
  const solid = unmarked ? (again ? madeMarks(again.D, again.made).solid.filter(s => s?.box && lit(s)) : []) : f.make ? f.rec?.marks?.solid ?? [] : [];
  return { ...water, rect: [d.sceneX, d.sceneY, d.sceneX + d.sceneWidth, d.sceneY + d.sceneHeight], lights: scene.lights,
    solid: solid.filter(s => s?.box).map(s => ({ name: s.name, box: [s.box[0] + d.sceneX, s.box[1] + d.sceneY] })),
    tiles: scene.tiles.map(t => { const g = t.flags?.world?.[FLAG]; return { prop: g?.prop ?? (g?.made ? bySrc.get(t.texture?.src) : null), x: t.x, y: t.y }; }) };
}
// place: only these pieces (dress); else the whole scene, each spot that has no sound yet. -> how many were made, null
// when they could not be looked at (the module's code or the data is not here)
async function spotSounds(scene, { place = null, water = null } = {}) {
  if (isMapScene(scene)) return 0;
  const SP = globalThis.MalusSpots?.engine;
  if (!SP) return null;
  try {
    const data = await (await fetch(`${BASE}/sound-beds.json?t=${Date.now()}`, { cache: "no-store" })).json(), size = dims(scene).size, f = mflag(scene);
    const spots = SP.fresh(SP.spotsOf(place ?? await soundingPlace(scene, water), data, { size }), scene.sounds, size);
    const flags = place ? { dressed: true } : f.make ? { made: true } : f.built ? { built: f.built.kind } : {};
    if (spots.length) await scene.createEmbeddedDocuments("AmbientSound", spots.map(s => SP.soundFor(s, data, { size, perYard: yardsPer(scene), flags })));
    return spots.length;
  } catch (e) { console.warn("Scene Maker | spot sounds", e); return null; }
}

// ---------- props and piece-built maps (Build 3) ----------
// Props are Tiles from prop-library.json (Forgotten Adventures free pieces and JB2A fires already on
// the PC), placed in map squares around a point; a lit prop gets a Foundry light, and a prop that
// blocks (cart, barricade, fence, well) gets a wall that stops movement but not sight.
// MAP-CONVENTIONS: a Tile's x/y is its centre in v14; one square = 2 yards; nameplates in one style.
async function propLibrary() {
  const r = await fetch(`${BASE}/prop-library.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`prop-library.json not found in ${BASE}`);
  return await r.json();
}
const yardsPer = scene => ({ yd: 1, yds: 1, yards: 1, ft: 3, feet: 3, m: 0.9144 }[lc(scene.grid.units)] ?? 1);
function rotate(dx, dy, deg) {
  const r = deg * Math.PI / 180;
  return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
}
// one piece at anchor + (dx, dy) squares, the group turned by rot degrees around the anchor; the piece itself
// turns by rot + spin (its own turn must not move it, or a ring of bedrolls collapses onto one spot)
function pieceAt(scene, lib, key, anchor, dx, dy, rot, tag, spin = 0) {
  const pc = lib.pieces[key]; if (!pc) return null;
  const gs = dims(scene).size, [rx, ry] = rotate(dx * gs, dy * gs, rot);
  const p = { x: anchor.x + rx, y: anchor.y + ry }, w = pc.w * gs, h = pc.h * gs;
  const o = { x: Math.round(TILE_XY_IS_CENTRE ? p.x : p.x - w / 2), y: Math.round(TILE_XY_IS_CENTRE ? p.y : p.y - h / 2),
    width: Math.round(w), height: Math.round(h), rotation: (((rot + spin) % 360) + 360) % 360, texture: { src: pc.src }, locked: true, hidden: false,
    flags: { world: { [FLAG]: { prop: key, ...tag } } } };
  if (/\.(webm|mp4)$/i.test(pc.src)) o.video = { loop: true, autoplay: true, volume: 0 };
  return { tile: L(scene, o), p, w, h, pc };
}
function lightFor(scene, lib, kind, p, lit, tag) {
  const l = lib.lights[kind]; if (!l) return null;
  const k = yardsPer(scene);
  return L(scene, { x: Math.round(p.x), y: Math.round(p.y), hidden: !lit, walls: true,
    config: { bright: l.bright * k, dim: l.dim * k, color: l.color, alpha: 0.45, animation: { type: l.animation, speed: 3, intensity: 3 } },
    flags: { world: { [FLAG]: { light: kind, ...tag } } } });
}
// a wall round a turned rectangle (w x h px, centred on p) that stops movement, not sight or sound
function blockWalls(scene, p, w, h, rot, tag) {
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => { const [a, b] = rotate(x, y, rot); return [Math.round(p.x + a), Math.round(p.y + b)]; });
  const NONE = CONST.WALL_SENSE_TYPES?.NONE ?? 0, NORMAL = CONST.WALL_MOVEMENT_TYPES?.NORMAL ?? 20;
  return pts.map((q, i) => L(scene, { c: [...q, ...pts[(i + 1) % 4]], move: NORMAL, sight: NONE, light: NONE, sound: NONE, flags: { world: { [FLAG]: tag } } }));
}
// what a dress item turns into, in squares round its point: [key, dx, dy, turn]
function layout(kind, n, lib, partySize) {
  const pick = (list, i) => list[i % list.length];
  const ring = (key, count, r, face) => Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 360 + 90; const [dx, dy] = rotate(r, 0, a);
    return [key, dx, dy, face ? a + 90 : 0];
  });
  const cluster = keys => Array.from({ length: n }, (_, i) => {
    const r = i === 0 ? 0 : Math.ceil(Math.sqrt(i)) * 0.95, a = i * 137.5;
    const [dx, dy] = rotate(r, 0, a); return [pick(keys, i), dx, dy, (i * 37) % 360];
  });
  const line = keys => Array.from({ length: n }, (_, i) => [pick(keys, i), (i - (n - 1) / 2) * 1.0, 0, 0]);
  switch (kind) {
    case "camp": return [["campfire", 0, 0, 0], ...ring("bedroll", Math.max(1, n || partySize || 3), 2.4, true), ["sack-food", 1.2, -1.2, 0], ["bucket", -1.2, -1.2, 0]];
    case "bedrolls": return Array.from({ length: n }, (_, i) => ["bedroll", (i - (n - 1) / 2) * 1.3, 0, 0]);
    case "crates": return cluster(["crate", "crate-dark", "crate-light"]);
    case "barrels": return cluster(["barrel", "barrel-dark"]);
    case "sacks": return cluster(["sack", "sack-food"]);
    case "supplies": return cluster(["crate", "barrel", "sack-food", "crate-dark", "sack", "barrel-dark"]);
    case "rubble": return cluster(["rubble", "rubble-2", "rubble-3"]);
    case "hay": return cluster(["hay-bale"]).map(([k, x, y]) => [k, x * 2, y * 1.2, 0]);
    case "barricade": return line(["crate", "barrel", "crate-dark", "rubble", "barrel-dark", "crate-light"]);
    case "fence": return Array.from({ length: n }, (_, i) => ["fence", (i - (n - 1) / 2) * 3, 0, 0]);
    case "stall": return Array.from({ length: n }, (_, i) => {
      const x = (i - (n - 1) / 2) * 3.6;
      return [["table-long", x, 0.8, 0], ["crate", x - 1.6, 0.2, 0], ["sack-food", x + 1.6, 0.3, 0], [i % 2 ? "awning-beige" : "awning-red", x, -0.2, 0]];
    }).flat();
    case "tables": return Array.from({ length: n }, (_, i) => {
      const x = (i - (n - 1) / 2) * 4;
      return [["table-round", x, 0, 0], ["bench", x, -1.4, 0], ["bench", x, 1.4, 0], ["candles", x, 0, 0]];
    }).flat();
    default:
      return lib.pieces[kind] ? Array.from({ length: n }, (_, i) => [kind, (i - (n - 1) / 2) * (lib.pieces[kind].w + 0.2), 0, 0]) : null;
  }
}
const DRESS_KINDS = ["camp", "campfire", "bonfire", "brazier", "bedrolls", "cart", "crates", "barrels", "sacks", "supplies", "hay", "well",
  "notice-board", "stall", "tables", "barricade", "fence", "rubble", "trough", "lantern", "candles", "table", "bench", "rug", "weapon-rack", "cell", "stairs"];
const MANY = new Set(["crates", "barrels", "sacks", "supplies", "rubble"]);
// put dress items on a scene; returns lines for the answer
// eng (the placement engine, token placement 2026-11-26): no prop across a wall or under a token, the group moved to the
// nearest free ground and the answer says so; a wall piece (mount: "wall") hangs flat on the nearest wall or is refused
async function dressScene(scene, rec, lib, items, partySize, eng = null) {
  const P = eng ? globalThis.MalusPlacement : null, gs0 = dims(scene).size;
  const NOMOVE = CONST.WALL_MOVEMENT_TYPES?.NONE ?? 0, OPENED = CONST.WALL_DOOR_STATES?.OPEN ?? 1;
  const feetWalls = scene.walls.filter(w => w.move !== NOMOVE && !(w.door && w.ds === OPENED)).map(w => w.c);
  const people = scene.tokens.map(t => ({ ...tokenMid(scene, t), r: t.width * gs0 / 2 }));
  const fits = (list, p, rot) => list.every(([key, dx, dy, turn]) => {
    const pc = lib.pieces[key]; if (!pc) return true;
    const [rx, ry] = rotate(dx * gs0, dy * gs0, rot), q = { x: p.x + rx, y: p.y + ry };
    const poly = P.boxPoly(q.x, q.y, pc.w * gs0 * 0.9, pc.h * gs0 * 0.9, rot + (turn ?? 0));
    if (feetWalls.some(c => P.polyHitsSeg(poly, c))) return false;
    return pc.walk || !people.some(t => P.polyDist(t, poly) < t.r * 0.5);
  });
  const atOf = it => {
    if (!eng) return namedPoint(scene, rec, it.at ?? "centre");
    const r = eng.resolve(it.at ?? "centre");
    if (!r || r.error) return namedPoint(scene, rec, it.at ?? "centre");
    const p = r.spot?.at ?? r.p ?? (r.door ? { x: (r.door.c[0] + r.door.c[2]) / 2, y: (r.door.c[1] + r.door.c[3]) / 2 } : null);
    return p ? { name: r.name, p } : null;
  };
  const tiles = [], lights = [], walls = [], out = [];
  let g = 0, sort = Math.max(0, ...scene.tiles.map(t => Number(t.sort) || 0)) + 1;   // above any floor tiles
  for (const it0 of items) {
    const it = typeof it0 === "string" ? { kind: it0 } : it0;
    const kind = lc(it.kind ?? it.prop);
    const n = Math.max(1, Math.min(20, Number(it.count ?? (kind === "barricade" ? 4 : MANY.has(kind) ? 3 : 1)) || 1));
    const list = layout(kind, kind === "camp" ? Number(it.count ?? 0) : n, lib, partySize);
    if (!list) { out.push(`"${kind}": not in the prop library (${DRESS_KINDS.join(", ")}).`); continue; }
    const at0 = atOf(it);
    if (!at0) { out.push(`"${kind}": no spot called "${typeof it.at === "string" ? it.at : JSON.stringify(it.at)}".`); continue; }
    let at = at0, rot = Number(it.rot ?? it.turn ?? 0);
    const one = list.length === 1 ? lib.pieces[list[0][0]] : null;
    if (eng && one?.mount === "wall") {
      const snap = eng.wallSnap(at0.p, one.w * gs0, one.h * gs0);
      if (snap.error) { out.push(`${kind}: not put up: ${snap.error} (it hangs flat on a wall: give at by a wall)`); continue; }
      at = { name: `flat on the wall, ${eng.describe(snap)}`, p: { x: snap.x, y: snap.y } }; rot = snap.rot;
    } else if (eng && !fits(list, at0.p, rot)) {
      const near = eng.nearestFree(at0.p, 80, 1, { maxSq: 10 }).find(q => fits(list, q, rot));
      if (!near) { out.push(`${kind}: no room for it by ${at0.name} (walls or people in the way); nothing put down`); continue; }
      at = { name: `${eng.describe(near)} (moved ${Math.round(Math.hypot(near.x - at0.p.x, near.y - at0.p.y) / gs0 * (scene.grid.distance || 2))} yards from ${at0.name}: a wall or someone was in the way)`, p: near };
    }
    const lit = it.lit !== false, tag = { group: `${kind}-${Date.now()}-${g++}`, kind };
    let nl = 0;
    for (const [key, dx, dy, turn] of list) {
      const pc = pieceAt(scene, lib, key, at.p, dx, dy, rot, tag, turn);
      if (!pc) continue;
      tiles.push({ ...pc.tile, sort: sort++ });
      if (pc.pc.light) { const l = lightFor(scene, lib, pc.pc.light, pc.p, lit, tag); if (l) { lights.push(l); nl++; } }
      if (pc.pc.block && !["barricade", "fence"].includes(kind)) walls.push(...blockWalls(scene, pc.p, pc.w * 0.9, pc.h * 0.9, rot + turn, tag));
    }
    if (kind === "barricade" || kind === "fence") {
      const gs = dims(scene).size;
      walls.push(...blockWalls(scene, at.p, (kind === "fence" ? n * 3 : n) * gs, gs * 0.8, rot, tag));
    }
    out.push(`${kind}${n > 1 && kind !== "camp" ? ` ×${n}` : ""} at ${at.name}` + (nl ? `, ${nl} light${nl > 1 ? "s" : ""}${lit ? "" : " (out)"}` : ""));
  }
  if (tiles.length) await scene.createEmbeddedDocuments("Tile", tiles);
  if (lights.length) await scene.createEmbeddedDocuments("AmbientLight", lights);
  if (walls.length) await scene.createEmbeddedDocuments("Wall", walls);
  await spotSounds(scene, { place: { tiles: tiles.map(t => ({ prop: t.flags.world[FLAG].prop, x: t.x, y: t.y })), lights } });
  return { out, tiles: tiles.length, lights: lights.length, walls: walls.length };
}

// piece-built maps: one to four joined rooms, or a yard with buildings round it. Not for play time.
const ROOMS = {   // default size in squares (w x d), floor, nameplate
  taproom: { w: 10, d: 7, floor: "wood", name: "Taproom" }, shop: { w: 7, d: 6, floor: "wood-dark", name: "Shop" },
  bedroom: { w: 5, d: 5, floor: "wood", name: "Bedroom" }, cellar: { w: 8, d: 6, floor: "flagstones-dirty", name: "Cellar" },
  shrine: { w: 7, d: 8, floor: "flagstones", name: "Shrine" }, storeroom: { w: 5, d: 5, floor: "wood-dark", name: "Storeroom" }
};
// furniture for a room of w x d squares, as [key, x, y, turn] from the room's inner top-left; the
// front door is the middle of the south wall, doors to other rooms the middle of the side walls
function furnish(kind, w, d) {
  const f = [];
  const add = (k, x, y, t = 0) => { if (x > 0.3 && x < w - 0.3 && y > 0.3 && y < d - 0.3) f.push([k, x, y, t]); };
  const clearOfDoors = (x, y, r = 1.8) => Math.hypot(x - w / 2, y - d) > r + 0.6 && Math.hypot(x, y - d / 2) > r && Math.hypot(x - w, y - d / 2) > r;
  if (kind === "taproom") {
    if (w >= 7) { add("bar", w - 3.2, 2.1); add("barrel", w - 1.1, 1.0); add("barrel-dark", w - 2.1, 1.0); add("shelf-small", w - 4.6, 0.95); }
    add("fireplace", 1.0, 1.6);
    for (let y = 4.3; y <= d - 1.6; y += 3.6) for (let x = 2.6; x <= w - 2; x += 4)
      if (clearOfDoors(x, y, 2.2)) { add("table-round", x, y); add("bench", x, y - 1.35); add("bench", x, y + 1.35); add("candles", x, y); }
  } else if (kind === "shop") {
    add("shelf", 2.0, 0.95); add("shelf-small", w - 1.6, 0.95);
    add("bar", w / 2, 2.4); add("candles", w / 2 + 1.5, 2.4);
    add("crate", 1.0, d - 1.0); add("crate-dark", 1.0, d - 2.0); add("sack-food", w - 1.0, d - 1.0); add("barrel", w - 1.0, d - 2.0);
    add("mat", w / 2, d - 0.8);
  } else if (kind === "bedroom") {
    for (let i = 0; i < Math.max(1, Math.floor((w - 3) / 1.3)); i++) add("bedroll", 1.0 + i * 1.3, 1.6);
    add("cupboard", w - 1.6, 0.95); add("table", w - 1.0, d - 1.6); add("candles", w - 1.0, d - 1.6);
    if (w >= 5 && d >= 5) add("rug", w / 2, d / 2);
  } else if (kind === "cellar") {
    add("stairs", w / 2, d - 2.0); add("wine-rack", 2.2, 0.95); add("wine-rack", 4.4, 0.95);
    for (const y of [1.5, 2.5]) add("barrel", 1.0, y);
    add("barrel-dark", 2.0, 1.9); add("crate", w - 1.0, 1.5); add("crate-dark", w - 1.0, 2.5); add("sack", w - 2.0, 1.5);
    add("lantern", w / 2 + 1.2, d - 1.2);
  } else if (kind === "shrine") {
    add("candles-red", w / 2 - 1.2, 1.0); add("candles", w / 2, 0.9); add("candles-red", w / 2 + 1.2, 1.0); add("rug", w / 2, 2.6);
    for (let y = 4.6; y <= d - 1.8; y += 1.6) { add("bench", w / 2 - 1.7, y); add("bench", w / 2 + 1.7, y); }
  } else if (kind === "storeroom") {
    add("shelf", w / 2, 0.95);
    let i = 0;
    for (let y = 2.0; y <= d - 2; y += 1) for (let x = 1.0; x <= w - 1; x += 1)
      if (clearOfDoors(x, y, 1.6)) add(["crate", "sack", "barrel", "crate-dark", "sack-food"][i++ % 5], x, y);
  }
  return f;
}
function nameplate(rect, side, text) {   // the same style as map-kit.js (MAP-CONVENTIONS): inside, on the door side
  const [x0, y0, x1, y1] = rect, span = Math.min(x1 - x0, y1 - y0);
  const fontSize = Math.max(18, Math.min(28, Math.round(span / 12)));
  const w = Math.min(x1 - x0 - 20, Math.round(text.length * fontSize * 0.55) + 30), h = fontSize + 16;
  const inset = (side === "n" || side === "s") ? h / 2 + 25 : w / 2 + 25;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const [px, py] = { n: [cx, y0 + inset], s: [cx, y1 - inset], w: [x0 + inset, cy], e: [x1 - inset, cy] }[side];
  return { shape: { type: "r", width: w, height: h }, x: Math.round(px - w / 2), y: Math.round(py - h / 2), elevation: 11,
    fillType: CONST.DRAWING_FILL_TYPES?.SOLID ?? 1, fillColor: "#140d08", fillAlpha: 0.72, strokeWidth: 2, strokeColor: "#c9a86a", strokeAlpha: 0.9,
    text, fontSize, fontFamily: "Signika", textColor: "#f3e6c4", textAlpha: 1, locked: true, flags: { world: { malusLabel: true } } };
}
async function buildPlace(a) {
  const name = String(a.place ?? "").trim();
  if (!name) return "build needs place: the name players will see";
  if (placeScene(name) || game.scenes.find(s => lc(s.name) === lc(name))) return `A scene called "${name}" already exists: nothing built (nothing is replaced or deleted).`;
  const on = game.users.filter(u => u.active && !u.isGM).map(u => u.name);
  // "break" is a reserved word: execute-macro turns each arg into a variable, so break: true can never be passed
  if (on.length && a.in_break !== true && a.break !== true) return `Players are on (${on.join(", ")}): piece-built maps are made ahead of time or in a break. If this is a break, add in_break: true. In play, use find and open, or words.`;
  const kind = lc(a.kind ?? "room"), lib = await propLibrary(), T = lib.textures, gs = 100, M = 3;
  const tiles = [], walls = [], lights = [], drawings = [];
  let sort = 0;
  const tile = (src, x, y, w, h, extra = {}) => tiles.push({ texture: { src }, x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h), sort: sort++, locked: true, ...extra });
  // opaque = the share of the texture's height that is not transparent. The FA roof textures are transparent along
  // their bottom (tile 69, slate and moss 45, thatch 2 of 800 px), which left thin seams between roof rows. Each row
  // is stretched so its opaque part fills its row exactly; the clear band falls on the next row (drawn on top) or,
  // for the last row, outside the building, so nothing spills past the walls.
  const fill = (src, x0, y0, x1, y1, cell, extra = {}, opaque = 1) => {
    const nx = Math.max(1, Math.round((x1 - x0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
    const th = h / opaque + 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) tile(src, x0 + i * w + w / 2, y0 + j * h + th / 2, w + 1, th, extra);
  };
  const ROOF_OPAQUE = { "roof-tile": 731 / 800, "roof-slate": 755 / 800, "roof-moss": 755 / 800, "roof-thatch": 798 / 800 };
  const roofKey = k => (T[k] ? k : "roof-tile");
  const DOOR = CONST.WALL_DOOR_TYPES?.DOOR ?? 1;
  const wall = (x0, y0, x1, y1, door = 0) => walls.push({ c: [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)], door, ds: 0, ...(door ? doorSound() : {}) });
  // a wall line with door gaps [from, to] along it: Foundry walls plus FA wall pieces on top
  const wallLine = (x0, y0, x1, y1, gaps = []) => {
    const horiz = y0 === y1, a0 = horiz ? Math.min(x0, x1) : Math.min(y0, y1), a1 = horiz ? Math.max(x0, x1) : Math.max(y0, y1);
    const at = v => horiz ? [v, y0] : [x0, v];
    let cur = a0;
    const seg = (s0, s1) => {
      if (s1 - s0 < 1) return;
      wall(...at(s0), ...at(s1));
      for (let p = s0; p < s1 - 10; p += 300) {
        const len = Math.min(300, s1 - p), src = len > 250 ? T["wall-3"] : T["wall-2"], [mx, my] = at(p + len / 2);
        tile(src, mx, my, Math.min(len > 250 ? 300 : 200, len + 20), 100, { rotation: horiz ? 0 : 90 });
      }
    };
    for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { seg(cur, g0); wall(...at(g0), ...at(g1), DOOR); cur = g1; }
    seg(cur, a1);
  };
  let W, H, layoutFn, built = { kind }, indoor = false;
  const info = [];
  if (kind === "room") {
    let rooms = [].concat(a.rooms ?? [{ kind: a.room ?? "taproom" }]).slice(0, 4).map(r => typeof r === "string" ? { kind: r } : r);
    for (const r of rooms) if (!ROOMS[lc(r.kind)]) return `No room kind "${r.kind}". Kinds: ${Object.keys(ROOMS).join(", ")}.`;
    rooms = rooms.map(r => { const k = lc(r.kind), def = ROOMS[k]; return { kind: k, name: r.name ?? def.name, w: Math.max(4, Math.min(16, Number(r.w ?? def.w))), d: Number(r.d ?? def.d) }; });
    const D = Math.max(4, Math.min(14, Math.max(...rooms.map(r => r.d))));
    W = rooms.reduce((s, r) => s + r.w, 0) + 2 * M; H = D + 2 * M;
    indoor = true; built.rooms = rooms.map(r => r.kind);
    layoutFn = () => {
      fill(T[a.ground === "dirt" ? "flagstones-dirty" : "cobbles"], 0, 0, W * gs, H * gs, 600);
      let x = M; const y0 = M * gs, y1 = (M + D) * gs;
      for (const r of rooms) {
        const x0 = x * gs, x1 = (x + r.w) * gs; r.rect = [x0, y0, x1, y1];
        fill(T[ROOMS[r.kind].floor], x0, y0, x1, y1, 300);
        r.items = furnish(r.kind, r.w, D).map(([k, fx, fy, t]) => [k, x0 + fx * gs, y0 + fy * gs, t]);
        x += r.w;
      }
      const L0 = rooms[0].rect[0], R0 = rooms.at(-1).rect[2], fd = (rooms[0].rect[0] + rooms[0].rect[2]) / 2;
      for (const r of rooms) for (const [k, px, py, t] of r.items) {
        const pc = lib.pieces[k]; if (!pc) continue;
        tile(pc.src, px, py, pc.w * gs, pc.h * gs, { rotation: t, flags: { world: { [FLAG]: { prop: k } } }, ...(/\.webm$/i.test(pc.src) ? { video: { loop: true, autoplay: true, volume: 0 } } : {}) });
        if (pc.light) { const l = lib.lights[pc.light]; lights.push({ x: Math.round(px), y: Math.round(py), walls: true, config: { bright: l.bright, dim: l.dim, color: l.color, alpha: 0.45, animation: { type: l.animation, speed: 3, intensity: 3 } } }); }
      }
      // outer walls with the front door in the middle of the first room's south wall; a door between rooms
      wallLine(L0, y0, R0, y0);
      wallLine(L0, y1, R0, y1, [[fd - 50, fd + 50]]);
      wallLine(L0, y0, L0, y1);
      wallLine(R0, y0, R0, y1);
      for (let i = 1; i < rooms.length; i++) { const xm = rooms[i].rect[0], ym = (y0 + y1) / 2; wallLine(xm, y0, xm, y1, [[ym - 50, ym + 50]]); }
      if (a.labels !== false) rooms.forEach((r, i) => drawings.push(nameplate(r.rect, i === 0 ? "s" : "w", r.name)));
      built.marks = { rooms: rooms.map(r => ({ name: lc(r.name), at: [Math.round((r.rect[0] + r.rect[2]) / 2), Math.round((r.rect[1] + r.rect[3]) / 2)] })), solid: [], areas: [], spots: [] };
      // a roof over the building that fades when a token is inside (MAP-CONVENTIONS)
      const rk = roofKey(`roof-${lc(a.roof ?? "tile")}`);
      if (a.roof !== false) fill(T[rk], L0, y0, R0, y1, 400,
        { elevation: 10, occlusion: { modes: [CONST.OCCLUSION_MODES?.FADE ?? 1], alpha: 0 } }, ROOF_OPAQUE[rk] ?? 1);
      info.push(`${rooms.map(r => `${r.name} (${r.kind}, ${r.w}×${D} squares)`).join(", ")}; front door in the middle of the south wall`);
    };
  } else if (kind === "yard") {
    W = Math.max(12, Math.min(40, Number(a.w ?? 24))); H = Math.max(10, Math.min(30, Number(a.h ?? 16)));
    let bl = a.buildings ?? 4;
    bl = (typeof bl === "number" ? Array.from({ length: Math.max(0, Math.min(8, bl)) }, () => ({})) : [].concat(bl)).map(b => typeof b === "string" ? { name: b } : b);
    const roofs = ["roof-tile", "roof-thatch", "roof-slate", "roof-moss"];
    built.buildings = bl.map(b => b.name ?? null);
    layoutFn = () => {
      fill(T[a.ground === "dirt" ? "flagstones-dirty" : a.ground === "flagstones" ? "flagstones" : "cobbles"], 0, 0, W * gs, H * gs, 600);
      const rows = [[], []];
      bl.forEach((b, i) => rows[i % 2].push(b));
      rows.forEach((row, ri) => {
        if (!row.length) return;
        const room = W - 2 - (row.length - 1);
        let x = 1;
        row.forEach((b, i) => {
          const bw = Math.max(3, Math.min(12, Number(b.w ?? Math.floor(room / row.length)))), bd = Math.max(3, Math.min(8, Number(b.d ?? 4)));
          if (x + bw > W - 1) return;
          const x0 = x * gs, x1 = (x + bw) * gs, y0 = ri === 0 ? 0 : (H - bd) * gs, y1 = ri === 0 ? bd * gs : H * gs;
          const rk = roofKey(b.roof ? `roof-${lc(b.roof)}` : roofs[(i + ri) % roofs.length]);
          fill(T[rk], x0, y0, x1, y1, 400, {}, ROOF_OPAQUE[rk] ?? 1);
          tile(lib.pieces.chimney.src, x1 - 70, ri === 0 ? y0 + 70 : y1 - 70, 80, 80);
          wall(x0, y0, x1, y0); wall(x1, y0, x1, y1); wall(x1, y1, x0, y1); wall(x0, y1, x0, y0);
          drawings.push({ shape: { type: "r", width: x1 - x0, height: y1 - y0 }, x: x0, y: y0, fillType: 0, strokeWidth: 8, strokeColor: "#1a120c", strokeAlpha: 0.95, locked: true });
          if (b.name && a.labels !== false) drawings.push(nameplate([x0, y0, x1, y1], ri === 0 ? "s" : "n", b.name));
          x += bw + 1;
        });
      });
      info.push(`${W}×${H} squares, ${bl.length} building${bl.length === 1 ? "" : "s"} along the north and south sides, open east and west`);
    };
  } else return `build kinds: room (rooms: up to four of ${Object.keys(ROOMS).join(", ")}) or yard (w, h, buildings, ground).`;

  const scene = await Scene.create(marked({ name, folder: (await folder(PLACES, "Scene")).id, width: W * gs, height: H * gs, padding: 0.1,
    backgroundColor: "#2a2118", navigation: true, active: false, tokenVision: true, fog: { exploration: true },
    grid: squareGrid({ size: gs, distance: 2, units: "yd" }, { built: true }), environment: { darknessLevel: 0 },
    flags: { world: { [FLAG]: { place: name, map: `built:${kind}`, built, indoor, made: Date.now() } } } }));
  if (!scene) return "build: the scene could not be made";
  layoutFn();
  if (built.marks) await scene.update({ [`flags.world.${FLAG}.marks`]: built.marks });   // its rooms by name, for the placement engine
  const d = dims(scene);
  const tag = o => L(scene, { ...o, flags: foundry.utils.mergeObject(o.flags ?? {}, { world: { [FLAG]: { built: kind } } }) });
  const off = o => tag({ ...o, x: o.x + d.sceneX, y: o.y + d.sceneY });
  const offW = w => tag({ ...w, c: [w.c[0] + d.sceneX, w.c[1] + d.sceneY, w.c[2] + d.sceneX, w.c[3] + d.sceneY] });
  await scene.createEmbeddedDocuments("Tile", tiles.map(off));
  if (walls.length) await scene.createEmbeddedDocuments("Wall", walls.map(offW));
  if (lights.length) await scene.createEmbeddedDocuments("AmbientLight", lights.map(off));
  if (drawings.length) await scene.createEmbeddedDocuments("Drawing", drawings.map(off));
  let extra = "";
  if (a.props) {
    let eng = null;
    try { eng = await placer(scene, null); } catch (e) { eng = null; }
    const r = await dressScene(scene, null, lib, [].concat(a.props), party().length, eng); extra = `\nProps: ${r.out.join("; ")}`;
  }
  await spotSounds(scene);
  await keepQuiet(scene, "made by build");
  return `Built "${name}" (scene ${scene.id}, not shown): ${info.join("")}. ${tiles.length} pieces, ${walls.length} walls (${walls.filter(w => w.door).length} doors), ${lights.length} lights.` + extra +
    `\nLook at it with get-scene-image before play, then open {place: "${name}"} when the party gets there.`;
}

function words(s) { return lc(s).split(/[^a-z0-9äöüß'-]+/).filter(w => w && !STOP.has(w)); }
// a word in a title or says line must START a word there ("room" is not in "taproom")
const startsWord = (text, stem) => new RegExp(`(^|[^a-z0-9äöüß])${stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);
function score(e, ws) {
  let s = 0;
  const tags = (e.tags ?? []).map(lc), title = lc(e.title), says = lc(e.says);
  for (const w of ws) {
    const stem = w.replace(/(es|s)$/, "");
    if (tags.some(t => t === w || t === stem || t.split(" ").includes(w) || t.split(" ").includes(stem))) s += 3;
    else if (tags.some(t => t.startsWith(stem) && stem.length > 3)) s += 2;
    if (startsWord(title, stem)) s += 2;
    if (startsWord(says, stem)) s += 1;
  }
  return s;
}

// ---------- places made from scratch: make, light, theme (brief: briefs/dm-dungeon-maker.md) ----------
// The engine (layout, walls, doors, picture) lives in scene-maker-dungeon.js beside this file and the
// look of every maker and land in scene-maker-themes.json. This part only loads them, draws the
// picture in this window, uploads it, and makes the scene. The party then arrives through `open`.
const MADE_DIR = `worlds/${game.world.id}/scene-maker/made`;
async function dungeonEngine() {
  if (globalThis.SceneMakerDungeon?.loadedAt && Date.now() - globalThis.SceneMakerDungeon.loadedAt < 60e3) return globalThis.SceneMakerDungeon;
  const r = await fetch(`${BASE}/scene-maker-dungeon.js?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`scene-maker-dungeon.js not found in ${BASE}`);
  new Function(await r.text())();          // sets globalThis.SceneMakerDungeon
  globalThis.SceneMakerDungeon.loadedAt = Date.now();
  return globalThis.SceneMakerDungeon;
}
async function themesFile() {
  const r = await fetch(`${BASE}/scene-maker-themes.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`scene-maker-themes.json not found in ${BASE}`);
  return await r.json();
}
// the ladder of ages (#190), for a place made with an `age` | null when it did not load
async function agesLadder(age) {
  if (age == null || age === "") return null;
  try { return await import("/modules/malus-narrator/ages.js"); } catch (e) { return null; }
}
// for the table of who lives in an old hold now: where the DM says it is and where the party is, as points on the world
// sheet from the travel maps; null for what they do not know
async function onTheSheet(a) {
  const at = async (x) => { try { return (await globalThis.MalusTravel?.resolvePoint?.(SPACE, x))?.w ?? null; } catch (e) { return null; } };
  return { where: a.where ? await at(a.where) : null, party: await at("party") };
}
async function placesFolder() { return await folder(PLACES, "Scene"); }
async function currentLand(themes) {
  const f = await placesFolder();
  return f.getFlag("world", `${FLAG}.land`) ?? themes.defaultLand ?? "reikland";
}
// art on the PC first, else a texture made by code; every texture is loaded before painting
async function loadTextures(D, themes, theme, made) {
  const cache = (globalThis.SceneMakerDungeon.texCache ??= {});
  const names = D.textureNames(theme);
  if (made && D.artNames) names.push(...D.artNames(made));   // the pre-made pieces this place draws (Forgotten Adventures art)
  // fetch every file not yet cached at once, so the first make of a look does not wait on each in turn
  const files = [...new Set(names.flatMap(n => D.textureSource(themes, n)).filter(s => s.file && cache[s.file] === undefined).map(s => s.file))];
  await Promise.all(files.map(async f => {
    try { const img = new Image(); img.crossOrigin = "anonymous"; img.src = foundry.utils.getRoute(f); await img.decode(); cache[f] = img; }
    catch (e) { cache[f] = false; }
  }));
  const got = new Map(), used = [];
  for (const name of names) {
    const key = JSON.stringify(name);
    if (got.has(key)) continue;
    let t = null;
    for (const s of D.textureSource(themes, name)) {
      if (s.file) {
        if (cache[s.file] === false) continue;
        if (!cache[s.file]) {
          try {
            const img = new Image(); img.crossOrigin = "anonymous";
            img.src = foundry.utils.getRoute(s.file); await img.decode();
            cache[s.file] = img;
          } catch (e) { cache[s.file] = false; continue; }
        }
        t = { img: cache[s.file], scale: s.scale ?? 0.5 }; used.push(s.file.split("/").pop()); break;
      }
      if (s.code) { cache[`code:${s.code}`] ??= D.codeTexture(s.code, s.spec, D.hash(s.code)); t = { img: cache[`code:${s.code}`], scale: 1 }; break; }
    }
    got.set(key, t);
  }
  return { tex: name => got.get(JSON.stringify(name)) ?? null, art: used };
}
async function uploadPicture(canvas, fileName) {
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
  for (const dir of [`worlds/${game.world.id}/scene-maker`, MADE_DIR]) { try { await FP.createDirectory("data", dir, {}); } catch (e) { /* exists */ } }
  const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.86 });
  const file = new File([blob], fileName, { type: "image/webp" });
  const r = await FP.upload("data", MADE_DIR, file, {}, { notify: false });
  if (!r || r.status === "error") throw new Error(r?.message ? `upload failed: ${r.message}`
    : "the picture could not be uploaded from this Foundry window. Foundry logins last 24 hours: press F5 in the Gamemaster window, log in again, then make it again");
  return { path: r.path ?? `${MADE_DIR}/${fileName}`, kb: Math.round(blob.size / 1024) };
}
async function setBackground(scene, src) {
  const lv = (() => { try { return scene.initialLevel ?? scene.levels?.contents?.[0] ?? null; } catch (e) { return null; } })();
  if (lv) { await lv.update({ "background.src": src }); return; }
  await scene.update({ "background.src": src });
}
// a made place's marks for the placement engine: written by make. A place made before them gets its rooms when next
// opened, made again from its seed and kept only when the walls come out the same. Its furniture is not taken from the
// remake (the first make's folk, rooms or size are not kept, and they change the furniture, not the walls), so it stays
// "not marked: furniture is not known" (token placement, 2026-11-26).
function madeMarks(D, made) {
  const k = made.k ?? 1, m = D.marksOf(made);
  return { rooms: m.rooms.map(r => ({ ...r, at: r.at.map(v => Math.round(v * k)) })),
    solid: m.solid.map(x => ({ ...x, box: [Math.round(x.box[0] * k), Math.round(x.box[1] * k), Math.round(x.box[2] * k), Math.round(x.box[3] * k), x.box[4]] })), areas: [], spots: [] };
}
// what else shaped a place, kept with its seed since 2026-12-31 so that the same place comes out of it again
const asIs = a => Object.fromEntries(["size", "rooms", "folk", "features", "only", "ways", "lit", "age"].filter(k => a[k] != null).map(k => [k, a[k]]));
async function madeAgain(scene) {   // the place from its seed, as the engine draws it | null when its walls are not these
  const f = mflag(scene), D = await dungeonEngine(), themes = await themesFile(), m = f.make;
  const mine = scene.walls.filter(w => w.flags?.world?.[FLAG]?.made).length, wide = scene.width;
  for (const asked of m.asked ? [m.asked] : [{}, { size: "small" }, { size: "large" }]) {
    const made = D.make(themes, { place: f.place ?? scene.name, kind: m.kind, by: m.by, land: m.land, season: m.season, state: m.state, purpose: m.purpose, now: m.now, seed: m.seed, ...asked }, await agesLadder(asked.age));
    if (!made.error && made.walls.length + made.doors.length === mine && Math.round(made.W * (made.k ?? 1)) === wide) return { D, made };
  }
  return null;
}
async function marksForMade(scene) {
  const f = scene?.getFlag("world", FLAG);
  if (!f?.make || !f.rec || f.rec.marks || f.marksTried) return;
  try {
    const again = await madeAgain(scene);
    if (!again) { await scene.update({ [`flags.world.${FLAG}.marksTried`]: Date.now() }); return; }
    const m = madeMarks(again.D, again.made);
    await scene.update({ [`flags.world.${FLAG}.rec.marks`]: { rooms: m.rooms, solid: [], areas: [], spots: [], furniture: false } });
  } catch (e) { console.warn("Scene Maker | marks for a made place", e); }
}
async function makePlace(a) {
  const name = String(a.place ?? "").trim();
  if (!game.user.can?.("FILES_UPLOAD")) return "make: this Foundry login may not upload files. Press F5 in the Gamemaster window and log in again (logins last 24 hours), then make it again.";
  if (!name) return "make needs place: the name players will see (e.g. \"The burrow under the mill\")";
  if (placeScene(name)) return null;                  // the same name reopens the place as it was left
  if (game.scenes.find(s => lc(s.name) === lc(name))) return `A scene called "${name}" already exists: open {place: "${name}"} uses it as it is.`;
  const t0 = performance.now();
  const D = await dungeonEngine(), themes = await themesFile();
  const req = { ...a, place: name, land: a.land ?? await currentLand(themes) };
  const ages = await agesLadder(a.age);
  if (!ages && a.age != null && a.age !== "") return "make: the Malus Narrator's ages.js did not load, so nothing was made: press F5 in the Gamemaster window, then make it again.";
  if (ages && !a.now) req.sheet = await onTheSheet(a);
  const made = D.make(themes, req, ages);
  if (made.error) return `make: ${made.error}`;
  const { tex, art } = await loadTextures(D, themes, made.theme, made);
  const canvas = D.paint(made, tex);
  const slug = lc(name).normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "place";
  const pic = await uploadPicture(canvas, `${slug}-${made.seed.toString(36)}.webp`);
  const lib = await propLibrary().catch(() => null);
  // the engine works at 100 px a square; big places are drawn smaller (k) so the picture stays light
  const k = made.k ?? 1, sc = ([x, y]) => [Math.round(x * k), Math.round(y * k)];
  const out = !!made.outdoor;   // villages, farms, camps...: daylight by the hour, not dark underground
  const rec = { id: `made:${made.theme.kind}`, says: made.theme.looks, indoor: !out, underground: !out,
    ways_in: [{ name: made.way.name, at: sc(made.way.at) }], spots: made.spots.map(s => ({ name: s.name, at: sc(s.at) })), marks: madeMarks(D, made) };
  const scene = await Scene.create(marked({
    name, folder: (await placesFolder()).id, width: Math.round(made.W * k), height: Math.round(made.H * k), padding: 0, backgroundColor: "#000000",
    background: { src: pic.path }, navigation: true, active: false, tokenVision: true, fog: { exploration: true },
    grid: squareGrid({ size: made.pps ?? D.PX, distance: 2, units: "yd" }, { built: true }),
    environment: out ? { darknessLevel: 0, globalLight: { enabled: true, darkness: { min: 0, max: DAYLIGHT_MAX } } } : { darknessLevel: 1, globalLight: { enabled: false } },
    flags: { world: { [FLAG]: { place: name, map: rec.id, made: Date.now(), indoor: !out, underground: !out, river: !!made.river, rec,
      make: { kind: made.theme.kind, by: made.theme.by, land: made.theme.landName, season: made.theme.season ?? null, snow: made.theme.snow ?? null, state: made.theme.state, purpose: made.theme.purposeName, now: made.theme.squat?.by ?? (made.theme.age ? "nobody" : null), seed: made.seed, asked: asIs(a), picture: pic.path,
        rooms: made.plan.rooms.map(o => ({ name: o.name, use: o.use ?? null, things: o.things ?? [] })) } } } }
  }));
  if (!scene) return "make: the scene could not be made";
  if (!scene.background?.src && !(scene.initialLevel ?? scene.levels?.contents?.[0])?.background?.src) await setBackground(scene, pic.path);
  else { try { await setBackground(scene, pic.path); } catch (e) { /* already set at create */ } }
  const d = dims(scene), off = (x, y) => [x * k + d.sceneX, y * k + d.sceneY];
  const tag = o => L(scene, { ...o, flags: { world: { [FLAG]: { made: true } } } });
  const NORMAL = CONST.WALL_SENSE_TYPES?.NORMAL ?? 20, MOVE = CONST.WALL_MOVEMENT_TYPES?.NORMAL ?? 20;
  // a fence or hedge rail stops feet, not eyes: the engine gives it sight/light/sound 0
  const wall = w => tag({ c: [...off(w.c[0], w.c[1]), ...off(w.c[2], w.c[3])], move: MOVE, sight: w.sight ?? NORMAL, light: w.light ?? NORMAL, sound: w.sound ?? NORMAL,
    ...(w.door ? { door: w.door, ds: w.ds ?? 0, ...doorSound(made.theme.kind), ...(made.theme.doorTexture ? { animation: { type: "swing", texture: made.theme.doorTexture } } : {}) } : {}) });
  await scene.createEmbeddedDocuments("Wall", [...made.walls, ...made.doors].map(wall));
  const lights = [], tiles = [];
  for (const l of made.lights) {
    const [x, y] = off(l.x, l.y);
    const anim = l.config.animation ? { type: l.config.animation.type, speed: 2, intensity: 3 } : undefined;
    lights.push(tag({ x: Math.round(x), y: Math.round(y), walls: true, config: { dim: l.config.dim, bright: l.config.bright, color: l.config.color, alpha: l.config.alpha, ...(anim ? { animation: anim } : {}) } }));
    const pc = (!l.onFire || l.animated) && l.piece && lib?.pieces?.[l.piece];      // a light over a drawn hearth needs no tile; a fire pit drawn cold gets the moving fire
    if (pc) {
      const o = { x: Math.round(TILE_XY_IS_CENTRE ? x : x - pc.w * (made.pps ?? D.PX) / 2), y: Math.round(TILE_XY_IS_CENTRE ? y : y - pc.h * (made.pps ?? D.PX) / 2),
        width: pc.w * (made.pps ?? D.PX), height: pc.h * (made.pps ?? D.PX), texture: { src: pc.src }, locked: true, hidden: false, sort: 10 };
      if (/\.(webm|mp4)$/i.test(pc.src)) o.video = { loop: true, autoplay: true, volume: 0 };
      tiles.push(tag(o));
    }
  }
  if (lights.length) await scene.createEmbeddedDocuments("AmbientLight", lights);
  if (tiles.length) await scene.createEmbeddedDocuments("Tile", tiles);
  // openings to the sky (#78): a pale light each, flagged so the DM's `light` lines and a rebuild know them
  const sky = (made.openings ?? []).map(op => { const [x, y] = off(op.x, op.y);
    return L(scene, { x: Math.round(x), y: Math.round(y), walls: true, config: { ...op.config }, flags: { world: { [FLAG]: { made: true, opening: op.room ?? "way in" } } } }); });
  const skyDocs = sky.length ? await scene.createEmbeddedDocuments("AmbientLight", sky) : [];
  await spotSounds(scene, { water: waterOf(scene, made) });
  made.secs = (performance.now() - t0) / 1000;
  const skyIds = skyDocs.length ? `\nOpening lights: ${skyDocs.map((d, i) => `${made.openings[i].room ?? "way in"} ${d.id}`).join("; ")}.` : "";
  const text = D.describe(made, made.theme, req) + skyIds + `\nPicture ${pic.kb} KB${art.length ? ` (${art.length} pre-made art files)` : " (textures made by code)"}.`;
  return { scene, text };
}
// a carried light, after the player has said what their character carries and lights (lights that burn down,
// 2026-11-23): the burn table, the sheet, the token's light and the clock are the Malus Narrator module's lights.js
async function carriedLight(a) {
  if (!globalThis.MalusLights) { try { (await import("/modules/malus-narrator/lights.js")).initLights(); } catch (e) { /* module not loaded */ } }
  const LT = globalThis.MalusLights;
  if (!LT) return "light needs the Malus Narrator module in this window: reload Foundry (F5) and try again.";
  const scene = sceneFor(a.place);
  if (!scene) return "light: no scene (give place, or open one first)";
  return await LT.light(SPACE, scene, a);
}

// ---------- rebuild: put ANY map back as it started (Dustin, 2026-11-18: "he should be able to rebuild ANY map") ----------
// A map's start is a JSON copy of the scene in Data/worlds/<world>/scene-starts/<scene id>.json, kept when the Scene
// Maker makes the map (open, make, build, journey, town), by a builder macro, or by rebuild {scene, keep: true}. With no
// kept start, a scene imported from a compendium is rebuilt from it (keeping its own grid; never a Scene Maker copy,
// which was changed from its pack), and a scene flagged with a builder macro
// (world.builder {macro, rebuilds}; the old tutorial's world.tutorial) can be made again by that macro with full: true.
// A rebuild first saves the map as it is now to <id>.before.json, then deletes the scene and makes it again from the
// start under the same id, so journal links, notes and the DM Helper still find it, and its fog of war starts fresh.
// What stays as it is now: the players' own tokens (party: "start" puts those that were on the start back there),
// the scene's name, folder, flags and owners, a Scene Maker place's light for the hour, and a journey or town map's
// pins and party marker. It never touches an actor's sheet. Refused while a fight runs on the map.
const STARTS = `worlds/${game.world.id}/scene-starts`;
const filePicker = () => foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
async function saveJson(file, obj) {
  const F = filePicker();
  try { await F.createDirectory("data", STARTS, {}); } catch (e) { /* already there */ }
  const r = await F.upload("data", STARTS, new File([JSON.stringify(obj)], file, { type: "application/json" }), {}, { notify: false });
  if (!r?.path) throw new Error(`could not save ${STARTS}/${file}`);
  return r.path;
}
async function loadJson(file) {
  try {
    const r = await fetch(`${STARTS}/${file}?t=${Date.now()}`, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch (e) { return null; }
}
async function keepStart(scene, why) {
  await saveJson(`${scene.id}.json`, { kept: Date.now(), why, name: scene.name, scene: scene.toObject() });
  return `Start kept for "${scene.name}" (${why}): rebuild {scene: "${scene.name}"} puts it back like this.`;
}
async function keepQuiet(scene, why) {   // a failed save never stops open, make, build, journey or town
  try { if (scene) await keepStart(scene, why); } catch (e) { console.warn("Scene Maker | start not kept", e); }
}
const isPlayerToken = t => { const x = game.actors.get(t.actorId); return !!x && !x.getFlag?.("world", "fallen") && (x.type === "character" || x.hasPlayerOwner); };
function builderOf(scene) {
  const b = scene.getFlag("world", "builder");
  if (b?.macro) return { macro: b.macro, rebuilds: b.rebuilds ?? "everything that macro makes" };
  if (scene.getFlag("world", "tutorial") && game.macros.getName("Tutorial setup")) return { macro: "Tutorial setup",
    rebuilds: "the whole tutorial: new practice copies made from the real sheets (XP spent and gear bought in the tutorial are lost), fresh NPCs, both maps and the journal" };
  return null;
}
async function compendiumStart(scene) {
  // a Scene Maker copy was changed from its pack (no module pins or tokens, daylight, tile fixes): only its own kept start
  if (mflag(scene).place) return null;
  const src = scene._stats?.compendiumSource ?? scene.getFlag("core", "sourceId");
  if (!src || !String(src).startsWith("Compendium.")) return null;
  try {
    const doc = await fromUuid(src);
    if (!doc) return null;
    const data = doc.toObject();
    // the scene's own grid, as it stands: square once the squares pass has put it on squares (square grid build; the pass
    // moves its tokens and keeps the undo, a rebuild would not), a journey, town or GM screen picture's none
    data.grid = foundry.utils.deepClone(scene.toObject().grid);
    return { data, from: `the compendium it came from (${src})` };
  } catch (e) { return null; }
}
function findScene(want) {
  if (!want) return { scene: playersScene() };
  const s = sceneFor(String(want));
  if (s) return { scene: s };
  const ok = x => (typeof inSpace === "function" ? inSpace(x) : true);   // the sandbox and the campaign stay apart
  const hits = game.scenes.filter(x => ok(x) && lc(x.name).includes(lc(want)));
  if (hits.length === 1) return { scene: hits[0] };
  if (hits.length > 1) return { error: `"${want}" could be: ${hits.slice(0, 8).map(x => x.name).join("; ")}` };
  return { error: `No scene "${want}" here.` };
}
// the start, with what stays as it is now laid over it
function startWithNow(scene, start, a) {
  const now = scene.toObject(), d = foundry.utils.deepClone(start);
  d._id = scene.id;
  for (const k of ["name", "folder", "sort", "navigation", "navOrder", "navName", "ownership"]) if (k in now) d[k] = foundry.utils.deepClone(now[k]);
  d.flags = foundry.utils.mergeObject(foundry.utils.deepClone(start.flags ?? {}), now.flags ?? {}, { inplace: false });
  if (mflag(scene).place && now.environment) d.environment = foundry.utils.deepClone(now.environment);   // the hour's light stays
  const levels = new Set((d.levels ?? []).map(l => l._id));
  const fixLevel = o => { if (o.level && !levels.has(o.level)) delete o.level; return o; };   // then it goes on the first level
  const lost = [];
  const startTokens = (d.tokens ?? []).filter(t => {
    if (t.actorId && !game.actors.get(t.actorId)) { lost.push(t.name); return false; }   // its actor was deleted since
    return true;
  });
  const players = (now.tokens ?? []).filter(isPlayerToken);
  const back = lc(a.party) === "start";
  const onStart = new Set(startTokens.filter(isPlayerToken).map(t => t.actorId));
  const tokens = back ? [...startTokens, ...players.filter(t => !onStart.has(t.actorId))]
    : [...startTokens.filter(t => !isPlayerToken(t)), ...players];
  const byId = new Map();
  for (const t of tokens) byId.set(t._id, fixLevel(foundry.utils.deepClone(t)));
  d.tokens = [...byId.values()];
  const keepNow = (k, test) => {   // these stay as they are now, not as they were at the start
    const kept = (now[k] ?? []).filter(test).map(o => fixLevel(foundry.utils.deepClone(o))), ids = new Set(kept.map(o => o._id));
    d[k] = [...(d[k] ?? []).filter(o => !test(o) && !ids.has(o._id)), ...kept];
  };
  keepNow("regions", o => o.flags?.world?.dmHelperWatchRegion);   // the DM Helper's watch areas: its watches find them by id
  keepNow("lights", o => o.flags?.world?.malusLight?.down);        // a light set down stays where it lies (lights that burn down)
  if (isMapScene(scene)) {   // what the party knows stays: pins and the party marker
    const pin = o => o.flags?.world?.[FLAG]?.pin, marker = o => o.flags?.world?.[FLAG]?.marker;
    keepNow("notes", pin); keepNow("drawings", pin); keepNow("tiles", marker);
  }
  const startIds = new Set(startTokens.map(t => t._id));
  const gone = (now.tokens ?? []).filter(t => !isPlayerToken(t) && !startIds.has(t._id)).map(t => t.name);
  return { data: d, gone, lost, stayed: back ? players.filter(t => !onStart.has(t.actorId)).map(t => t.name) : players.map(t => t.name),
    sent: back ? startTokens.filter(isPlayerToken).map(t => t.name) : [] };
}
// delete the scene and make it again from data under the same id; the map as it was is saved first
async function remake(scene, data, why) {
  const id = scene.id, before = scene.toObject(), wasActive = scene.active;
  await saveJson(`${id}.before.json`, { kept: Date.now(), why, name: scene.name, scene: before });   // throws first: nothing deleted
  const d = foundry.utils.deepClone(data);
  d._id = id; d.active = false;
  await scene.delete();
  let made = null;
  try {
    made = await Scene.create(d, { keepId: true });
    if (!made) throw new Error("Foundry made no scene");
  } catch (e) {
    let back = null;
    try { back = await Scene.create({ ...before, active: false }, { keepId: true }); if (back && wasActive) await back.activate(); } catch (e2) { /* said below */ }
    throw new Error(`${e.message}; ${back ? "the map was put back as it was" : `the map could not be put back: restore-scene ${STARTS}/${id}.before.json`}`);
  }
  if (wasActive) await made.activate();
  return made;
}
async function keptIds() {   // ids of the scenes with a kept start (null: the folder could not be read)
  try {
    const r = await filePicker().browse("data", STARTS);
    return new Set((r?.files ?? []).map(f => decodeURIComponent(String(f).split("/").pop()))
      .map(f => /^([A-Za-z0-9]{16})\.json$/.exec(f)?.[1]).filter(Boolean));
  } catch (e) { return null; }
}
// every scene of this space and what a rebuild would make it from
async function listStarts() {
  const ids = await keptIds();
  const groups = { kept: [], compendium: [], builder: [], none: [] };
  for (const s of game.scenes.filter(inSpace)) {
    const src = mflag(s).place ? null : (s._stats?.compendiumSource ?? s.getFlag("core", "sourceId"));
    const kept = ids ? ids.has(s.id) : !!(await loadJson(`${s.id}.json`));
    if (kept) groups.kept.push(s.name);
    else if (src && String(src).startsWith("Compendium.")) groups.compendium.push(s.name);
    else if (builderOf(s)) groups.builder.push(`${s.name} (${builderOf(s).macro})`);
    else groups.none.push(`${s.name} [${s.tokens.size} tokens]`);
  }
  const few = (l, n = 12) => l.length > n ? `${l.slice(0, n).join("; ")}; +${l.length - n} more` : l.join("; ");
  return [`Scenes in the ${SPACE}: ${Object.values(groups).reduce((n, l) => n + l.length, 0)}.`,
    `From a kept start (${groups.kept.length}): ${few(groups.kept, 40) || "-"}`,
    `From the compendium they came from (${groups.compendium.length}): ${few(groups.compendium) || "-"}`,
    `Only by their builder macro, full: true after a yes (${groups.builder.length}): ${few(groups.builder) || "-"}`,
    `Cannot be rebuilt yet (${groups.none.length}): ${few(groups.none, 60) || "-"}`,
    groups.none.length ? `When one is as it should start: rebuild {scene: "<name>", keep: true} (or scenes: [names]).` : ""].filter(Boolean).join("\n");
}
async function rebuildMap(a) {
  if (lc(a.op) === "list") return await listStarts();
  const keep = a.keep === true || lc(a.op) === "keep";
  if (keep && Array.isArray(a.scenes ?? a.scene)) {   // keep several at once (seeding the starts of maps not played on yet)
    const out = [];
    for (const n of (a.scenes ?? a.scene)) {
      const { scene, error } = findScene(String(n));
      if (!scene) { out.push(error ?? `No scene "${n}" here.`); continue; }
      try { await keepStart(scene, a.why ?? "kept by the DM"); out.push(`kept: ${scene.name}`); } catch (e) { out.push(`NOT kept: ${scene.name} (${e.message})`); }
    }
    return out.join("\n") || "keep: no scenes given";
  }
  const { scene, error } = findScene(a.scene ?? a.place ?? null);
  if (error) return error;
  if (!scene) return "rebuild: no scene (give scene: its name)";
  if (keep) return await keepStart(scene, a.why ?? "kept by the DM");
  const fight = game.combats.find(c => c.combatants.size && (c.scene?.id === scene.id || c.combatants.some(x => x.sceneId === scene.id)));
  if (fight) return `A fight is running on "${scene.name}". End it first (> Combat: end), then rebuild.`;
  if (a.undo === true) {
    const b = await loadJson(`${scene.id}.before.json`);
    if (!b?.scene) return `Nothing to undo on "${scene.name}".`;
    const made = await remake(scene, b.scene, "before undo");
    return `"${made.name}" is back as it was before the last rebuild (the players' tokens too). undo: true again redoes that rebuild.`;
  }
  const kept = await loadJson(`${scene.id}.json`);
  let start = kept?.scene ?? null, from = kept ? `its start (kept ${new Date(kept.kept).toLocaleString()}, ${kept.why})` : null;
  if (!start) { const c = await compendiumStart(scene); if (c) { start = c.data; from = c.from; } }
  if (!start) {
    const b = builderOf(scene);
    if (b && a.full === true) {
      const m = game.macros.getName(b.macro);
      if (!m) return `The builder macro "${b.macro}" is missing.`;
      const r = await m.execute({ args: {} });
      return `Rebuilt by "${b.macro}" (${b.rebuilds}).` + (typeof r === "string" ? `\n${r}` : "");
    }
    if (b) return `No start is kept for "${scene.name}". Its builder macro "${b.macro}" can make it again, but that rebuilds ${b.rebuilds}. ` +
      `Ask first; with a yes, rebuild {scene: "${scene.name}", full: true}.`;
    return `No start is kept for "${scene.name}" and ${mflag(scene).place ? "it was made before the Scene Maker kept starts" : "it came from no compendium or builder"}, so it cannot be rebuilt. ` +
      `When it is as it should start, rebuild {scene: "${scene.name}", keep: true} keeps that.`;
  }
  const r = startWithNow(scene, start, a);
  const made = await remake(scene, r.data, "before rebuild");
  await spotSounds(made);                      // a start kept before the map had its spot sounds (#174 Build 3)
  const hurt = made.tokens.filter(t => t.actorLink && t.actor && !isPlayerToken(t))
    .map(t => ({ t, w: t.actor.system?.status?.wounds })).filter(x => x.w && Number(x.w.value) < Number(x.w.max))
    .map(x => `${x.t.name} ${x.w.value}/${x.w.max}`);
  return [`Rebuilt "${made.name}" from ${from}${made.active ? "; it is the active scene again" : ""}. Walls, doors, lights and props are as they started; the fog of war starts fresh.`,
    r.sent.length ? `Back at their start: ${r.sent.join(", ")}.` : "",
    r.stayed.length ? `Players' tokens left where they were: ${r.stayed.join(", ")}.` : "",
    r.gone.length ? `Taken off (not on the start): ${r.gone.join(", ")}.` : "",
    r.lost.length ? `Left out (their actors no longer exist): ${r.lost.join(", ")}.` : "",
    hurt.length ? `Linked NPCs keep their sheets: ${hurt.join(", ")} (heal them with wfrp4e-update-actor if the story wants them fresh).` : "",
    `undo: true puts it all back as it was a moment ago.`].filter(Boolean).join("\n");
}

// ---------- squares: maps already in the world onto squares (square grid build, 2026-11-30, brief part B) ----------
// {dry: true} lists what would change and changes nothing; the run sets every place map square (2 yards, its pixel
// size and line look kept) and puts each token on its square, or the nearest free one (by putToken: walls do not stop
// it). Before it changes a scene it keeps the old grid and every token's old place in flags.world.squaresBefore;
// {undo: true} puts them back. {scene} limits it to one scene. A scene the rule is unsure of (units neither yards nor
// miles, no Scene Maker flag, not in a battle map folder) is listed and left alone; {also: [names]} takes it in. Left
// alone too: binned scenes, the catalogue's region and town maps (by their pack scene or picture), a scene set at
// another scale than 2 yards (nothing is rescaled; listed as unsure), and any {skip: [names]} (a book's town map or a
// picture that is no map, PC step 2026-12-03).
// It works on both spaces at once (Dustin's answer 5: all maps in one pass), the sandbox's too, and refreshes the
// sandbox's kept start (flags.world.sandboxStart) so a reset puts its tokens back on squares.
// Code, not a world change file: it needs the placement engine (CLAUDE.md, "Changing the world").
const BEFORE = "squaresBefore";
const folderNames = scene => { const out = []; let f = scene.folder; for (let i = 0; f && i < 6; i++) { out.push(String(f.name ?? "")); f = f.folder; } return out; };
// The catalogue's region and town maps, by the pack scene or the picture they come from: a book's own copy of one
// (the Imperial Zoo's expedition maps, a city map) is no battle map, whatever its grid says (PC step 2026-12-03)
function placeMapSources(cat) {
  const ids = new Set(), imgs = new Set();
  for (const e of cat ?? []) {
    if (e.kind === "battle") continue;
    if (e.source?.pack && e.source?.id) ids.add(`Compendium.${e.source.pack}.Scene.${e.source.id}`);
    if (e.source?.img) imgs.add(String(e.source.img).replace(/^\/+/, ""));
  }
  return { ids, imgs };
}
const sceneSource = scene => String(scene._stats?.compendiumSource ?? scene.getFlag?.("core", "sourceId") ?? "");
const scenePicture = scene => { try { const lv = scene.levels; const src = lv ? (lv.contents ?? [...lv])[0]?.background?.src : scene.background?.src; return String(src ?? scene.background?.src ?? "").replace(/^\/+/, ""); } catch (e) { return String(scene.background?.src ?? "").replace(/^\/+/, ""); } };
const namedIn = (list, scene) => list.some(n => lc(n) === lc(scene.name) || n === scene.id);
function squareKind(scene, { also = [], skip = [], maps = { ids: new Set(), imgs: new Set() } } = {}) {
  const f = mflag(scene), units = lc(scene.grid?.units), dist = Number(scene.grid?.distance);
  if (namedIn(skip, scene)) return { kind: "skip", why: "named in skip" };
  if (scene.getFlag?.("world", "buildBin") || /^\(bin\) /.test(scene.name)) return { kind: "skip", why: "binned" };
  if (isGmScreen(scene)) return { kind: "skip", why: "the GM screen" };
  if (f.journey || f.town || scene.getFlag?.("world", "travel")) return { kind: "skip", why: f.town ? "a town map" : "a journey map" };
  if (/^(mi|mile|miles)$/.test(units)) return { kind: "skip", why: "a map in miles" };
  if (maps.ids.has(sceneSource(scene)) || maps.imgs.has(scenePicture(scene))) return { kind: "skip", why: "a region or town map of the catalogue" };
  if (namedIn(also, scene)) return { kind: "place" };
  // nothing is rescaled (brief, out of scope): a scene set at another scale is the PC step's to look at
  if (/^(yd|yds|yard|yards)$/.test(units)) return dist > 0 && dist !== 2 ? { kind: "unsure", why: `${dist} yards a square: not rescaled` } : { kind: "place" };
  if (f.place || scene.getFlag?.("world", "tutorial") || folderNames(scene).some(n => /fan maps|battle ?maps|places/i.test(n))) return { kind: "place" };
  return { kind: "unsure", why: `its units are "${scene.grid?.units ?? ""}"` };
}
async function squaresPass(a) {
  const dry = a.dry === true, undo = a.undo === true, also = [].concat(a.also ?? []).map(String), skip = [].concat(a.skip ?? []).map(String);
  const only = a.scene ? game.scenes.filter(s => s.id === a.scene || lc(s.name) === lc(a.scene)) : [...game.scenes];
  if (a.scene && !only.length) return `squares: no scene called "${a.scene}"`;
  const lines = [], skipped = {}, unsure = [];
  if (undo) {
    for (const scene of only) {
      const b = scene.getFlag("world", BEFORE); if (!b) continue;
      if (dry) { lines.push(`${scene.name}: would go back to grid type ${b.grid.type}, ${b.tokens.length} token${b.tokens.length === 1 ? "" : "s"} to their old places`); continue; }
      await scene.update({ "grid.type": b.grid.type, "grid.units": b.grid.units, "grid.distance": b.grid.distance });
      for (const o of b.tokens) { const t = scene.tokens.get(o.id); if (t && (t.x !== o.x || t.y !== o.y)) await putToken(scene, t, o.x, o.y); }
      if (b.sandboxStart && scene.getFlag("world", "sandboxStart")) await scene.setFlag("world", "sandboxStart", b.sandboxStart);
      await scene.unsetFlag("world", BEFORE);
      lines.push(`${scene.name}: grid and ${b.tokens.length} token${b.tokens.length === 1 ? "" : "s"} put back`);
    }
    return lines.length ? `${dry ? "Undo would change" : "Undone"}:\n${lines.join("\n")}` : "squares undo: no scene has a squares pass to take back";
  }
  const cat = await catalogue().catch(() => []), maps = placeMapSources(cat);
  for (const scene of only) {
    const k = squareKind(scene, { also, skip, maps });
    if (k.kind === "skip") { (skipped[k.why] ??= []).push(scene.name); continue; }
    if (k.kind === "unsure") { unsure.push(`${scene.name} (${k.why})`); continue; }
    const gs = dims(scene).size, ypp = 2 / gs, grid = scene.grid;
    const wasSquare = isSquare(scene), unitsOk = /^(yd|yds|yard|yards)$/.test(lc(grid.units));
    const eng = await placer(scene, recOf(cat, scene), { square: true });
    // each token to its own square, or the nearest free one; one at a time, so two never share a square
    // the engine starts with no tokens: each is judged against those already on their squares, never against where a
    // token still to be moved stood before
    const moves = [], placed = new Map(eng.tokens().map(x => [x.id, x]));
    for (const id of placed.keys()) eng.removeToken(id);
    const toks = [...scene.tokens].sort((p, q) => (q.width ?? 1) * (q.height ?? 1) - (p.width ?? 1) * (p.height ?? 1));
    for (const t of toks) {
      const c = tokenMid(scene, t), size = t.width ?? 1, tall = t.height ?? size, ignore = new Set([t.id]);
      let to = eng.snap(c, size, tall), note = "";
      // free is judged for square tokens; a cart of 2 by 1 is put on its own squares as Foundry snaps it
      const gone = !!t.flags?.world?.malusState?.gone;
      if (!gone && size === tall && eng.free(to, size, { ignore }).length) {
        const near = eng.nearestFree(to, 1, size, { ignore, maxSq: 4 })[0];
        if (near) to = near; else note = " (no free square near: on its own square)";
      }
      if (placed.has(t.id)) eng.addToken({ ...placed.get(t.id), x: to.x, y: to.y });
      const x = Math.round(to.x - size * gs / 2), y = Math.round(to.y - tall * gs / 2);
      if (Math.abs(x - t.x) > 0.5 || Math.abs(y - t.y) > 0.5) moves.push({ t, x, y, yd: Math.round(Math.hypot(to.x - c.x, to.y - c.y) * ypp * 10) / 10, note });
    }
    const what = [wasSquare ? null : `square, ${gs} px a square`, unitsOk && Number(grid.distance) === 2 ? null : "2 yards a square"].filter(Boolean);
    if (!what.length && !moves.length) { (skipped["already on squares"] ??= []).push(scene.name); continue; }
    const tl = moves.length ? `; ${moves.length} token${moves.length === 1 ? "" : "s"} moved: ${moves.map(m => `${m.t.name} ${m.yd} yd${m.note}`).join(", ")}` : "";
    lines.push(`${scene.name}: ${what.length ? what.join(", ") : "grid kept"}${tl}`);
    if (dry) continue;
    if (!scene.getFlag("world", BEFORE)) {
      const ss = scene.getFlag("world", "sandboxStart");
      await scene.setFlag("world", BEFORE, { at: Date.now(), grid: { type: grid.type, units: grid.units, distance: grid.distance },
        tokens: scene.tokens.map(t => ({ id: t.id, x: t.x, y: t.y })), ...(ss ? { sandboxStart: foundry.utils.deepClone(ss) } : {}) });
    }
    if (what.length) { const g = squareGrid({ type: grid.type, units: grid.units, distance: grid.distance }); await scene.update({ "grid.type": g.type, "grid.units": g.units, "grid.distance": g.distance }); }
    for (const m of moves) await putToken(scene, m.t, m.x, m.y);
    // the sandbox's kept start: its tokens on their squares too, so a reset does not put them back off them
    const ss = scene.getFlag("world", "sandboxStart");
    if (ss?.tokens?.length) {
      const moved = new Map(moves.map(m => [m.t.id, m]));
      const toks2 = ss.tokens.map(o => {
        const m = moved.get(o._id); if (m) return { ...o, x: m.x, y: m.y };
        const w = o.width ?? 1, h = o.height ?? 1, p = eng.snap({ x: o.x + w * gs / 2, y: o.y + h * gs / 2 }, w, h);
        return { ...o, x: Math.round(p.x - w * gs / 2), y: Math.round(p.y - h * gs / 2) };
      });
      await scene.setFlag("world", "sandboxStart", { ...ss, tokens: toks2 });
    }
  }
  const out = [`${dry ? "Squares (dry run, nothing changed)" : "Squares"}: ${lines.length} map${lines.length === 1 ? "" : "s"}${dry ? " would change" : " changed"}`];
  out.push(...lines.map(l => `- ${l}`));
  for (const [why, names] of Object.entries(skipped)) out.push(`Left as they are, ${why}: ${names.length} (${names.slice(0, 12).join(", ")}${names.length > 12 ? ", ..." : ""})`);
  if (unsure.length) out.push(`Not sure, left alone (also: [names] takes one in): ${unsure.join("; ")}`);
  return out.join("\n");
}

switch (act) {
  case "find": {
    const cat = await catalogue();
    const ws = words(a.want ?? a.q ?? "");
    if (!ws.length) return "find needs want: a few words, e.g. \"roadside inn\" or \"forest clearing at night\"";
    const kind = lc(a.kind ?? "battle");
    let list = cat.filter(e => (kind === "any" || e.kind === kind));
    if (a.indoor === true || a.indoor === false) list = list.filter(e => !!e.indoor === a.indoor);
    const ranked = list.map(e => ({ e, s: score(e, ws) })).filter(x => x.s >= 3).sort((p, q) => q.s - p.s).slice(0, Number(a.limit ?? 5));
    if (!ranked.length) return `Nothing in the catalogue fits "${a.want}". Play it in words (with a title card), or prepare a map in a break.`;
    const used = id => game.scenes.filter(s => s.getFlag("world", FLAG)?.map === id).map(s => s.name);
    return ranked.map(({ e }, i) => {
      const extra = [e.indoor ? "indoor" : "outdoor", e.variants?.time?.night ? "night art" : "", e.variants?.season?.winter ? "winter art" : "",
        e.floors ? `floors: ${e.floors.map(f => f.name).join(", ")}` : "", e.camp ? "camp versions" : ""].filter(Boolean).join(", ");
      const u = used(e.id);
      return `${i + 1}. ${e.id}: ${e.title} (${extra}). ${e.says}` + (e.belongs_to ? ` [Published place: ${e.belongs_to}]` : "")
        + (u.length ? ` Already used for: ${u.join(", ")}.` : "");
    }).join("\n");
  }

  case "open": {
    const name = String(a.place ?? "").trim();
    if (!name) return "open needs place: the name players will see (e.g. \"The Red Moon\")";
    const cat = await catalogue();
    const now = clock(), part = lc(a.time ?? partOfDay(now.hour));
    const winter = a.season ? lc(a.season) === "winter" : isWinter(now.month);
    const notes = [];
    let scene = placeScene(name), made = false, rec = recOf(cat, scene);
    if (isMapScene(scene)) return `"${scene.name}" is a ${mflag(scene).town ? "town" : "journey"} map: use ${mflag(scene).town ? "town" : "journey"} {op: "show"${mflag(scene).town ? `, place: "${scene.name}"` : ""}}.`;

    if (!scene && !a.map) {
      // an existing scene of that name (a book scene, a prebuilt map) is used as it is
      scene = game.scenes.find(s => lc(s.name) === lc(name) && inSpace(s)) ?? null;
      if (!scene) return `No place called "${name}" yet${game.scenes.find(s => lc(s.name) === lc(name)) ? ` in the ${SPACE} (a ${SANDBOX ? "campaign" : "sandbox"} scene has that name)` : ""}. Give map: <catalogue id> (use find first), or play it in words.`;
      notes.push("existing scene used as it is");
    }
    if (!scene) {
      rec = entryById(cat, a.map);
      if (!rec) return `No catalogue map "${a.map}". Use find.`;
      if (rec.kind !== "battle") return `${rec.id} is a ${rec.kind} map: use ${rec.kind === "town" ? `town {place: "${name}", map: "${rec.id}"}` : `journey {op: "show", map: "${rec.id}"}`}.`;
      let src = rec.source;
      if (a.floor && rec.floors) {
        const f = rec.floors.find(f => lc(f.name) === lc(a.floor));
        if (!f) return `${rec.id} has floors: ${rec.floors.map(f => f.name).join(", ")}`;
        src = f.source;
        rec = floorView(rec, f.name);          // that floor's ways in, marks and shift (token placement Build 2)
      }
      if (a.camp && rec.camp) {
        const n = String(Math.max(1, Math.min(6, Number(a.camp) || party().length || 1)));
        src = rec.camp[n]?.[winter ? "winter" : "summer"] ?? src; notes.push(`camp for ${n}`);
      } else if (!a.floor) {
        if (winter && rec.variants?.season?.winter) { src = rec.variants.season.winter; notes.push("winter art"); }
        else if (rec.variants?.season?.summer) src = rec.variants.season.summer;
        if (part === "night" && rec.variants?.time?.night) { src = rec.variants.time.night; notes.push("night art"); }
      }
      rec = pictureView(rec, src);           // a night picture that is another picture has its own ways in and marks
      const doc = await sourceScene(src);
      if (!doc) return `The map ${rec.id} could not be loaded (${src.pack ? `pack ${src.pack}` : `its picture ${src.img}`} missing?).`;
      const data = doc.toObject();
      delete data._id;
      data.name = name;
      data.folder = (await folder(PLACES, "Scene")).id;
      data.active = false;
      data.navigation = true;
      data.grid = squareGrid(data.grid ?? {});     // the maker's own squares back: its pixel size and line look kept
      data.tokenVision = true;
      if (data.fog) data.fog.exploration = true;
      data.notes = [];            // no pins carried over from a published map (no spoilers)
      data.tokens = [];
      // a pack scene whose walls sit off its picture: the catalogue's shift [x, y] puts its walls and lights on the art.
      // No ready map needs one: v14 draws the picture at the scene rect of the scene's own grid, which this copy keeps
      // (token placement Build 2, 2026-11-27, took seven-rays-inn's 64 px back out: it came from reckoning with grid 100)
      if (Array.isArray(rec.shift) && (rec.shift[0] || rec.shift[1])) {
        const [hx, hy] = rec.shift.map(Number);
        for (const w of data.walls ?? []) w.c = [w.c[0] + hx, w.c[1] + hy, w.c[2] + hx, w.c[3] + hy];
        for (const l of data.lights ?? []) { l.x += hx; l.y += hy; }
        notes.push(`walls moved ${hx}, ${hy} px onto the picture`);
      }
      tilesByMiddle(data.tiles);
      for (const t of data.tiles ?? []) if (MAKER_SIGN.test(t.texture?.src ?? "")) t.hidden = true;
      if (daylit(rec)) data.environment = foundry.utils.mergeObject(data.environment ?? {},
        { globalLight: { enabled: true, darkness: { min: 0, max: DAYLIGHT_MAX } } }, { inplace: false });
      data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { [FLAG]: {
        place: name, map: rec.id, floor: a.floor ?? null, source: doc.uuid, made: Date.now(), dateMade: now.month || null,
        indoor: !!rec.indoor, underground: !!rec.underground } } });   // a map indoors or underground takes no mount (#111)
      scene = await Scene.create(marked(data));
      if (doc.img) await setBackground(scene, doc.img);   // as makePlace: v14 keeps the picture on the scene's level
      made = true;
    }

    const flag = scene.getFlag("world", FLAG) ?? {};
    const upd = {};
    const dark = a.darkness != null ? Number(a.darkness) : (notes.includes("night art") ? 0.3 : darknessFor(rec, part, a.indoor ?? flag.indoor));
    if (a.darkness != null || flag.place) upd["environment.darknessLevel"] = Math.max(0, Math.min(1, dark));
    if (flag.place && daylit(rec)) {   // daylight on every place above ground (also those made before this rule)
      upd["environment.globalLight.enabled"] = true;
      upd["environment.globalLight.darkness.max"] = DAYLIGHT_MAX;
    }
    if (flag.place) upd[`flags.world.${FLAG}.lastOpened`] = Date.now();
    // whether somebody lives here and would clean up after a fight, read off the catalogue's words for the map (#189)
    try {
      const ME = globalThis.MalusMarks?.engine;
      const peopled = ME && flag.place ? ME.settingOf({ tags: rec?.tags ?? [], indoor: flag.indoor ?? rec?.indoor, underground: flag.underground ?? rec?.underground, make: flag.make ?? null, town: !!flag.town }) === "peopled" : null;
      if (peopled !== null && flag.peopled !== peopled) upd[`flags.world.${FLAG}.peopled`] = peopled;
    } catch (e) { /* the module is not loaded in this window */ }
    // a map opened before mounts (#111) learns whether it is indoors or underground: no mount goes there
    if (flag.place && rec && flag.indoor === undefined) { upd[`flags.world.${FLAG}.indoor`] = !!rec.indoor; upd[`flags.world.${FLAG}.underground`] = !!rec.underground; }
    if (a.mood) upd[`flags.world.${FLAG}.mood`] = String(a.mood);
    if (Object.keys(upd).length) await scene.update(upd);
    if (made) await keepQuiet(scene, "made by open");   // its start, before anyone is placed
    const amiss = await keepWater(scene, rec, a.current);
    if (amiss) notes.push(amiss);
    if (a.boat) notes.push(await moorBoat(scene, rec, String(a.boat)));

    const go = a.go !== false;
    if (!go) {
      return `${made ? "Prepared" : "Already prepared"}: "${scene.name}" (scene ${scene.id}) from ${rec?.id ?? "an existing scene"}` +
        (notes.length ? ` (${notes.join(", ")})` : "") + `. Not shown yet: open {place: "${scene.name}"} when the party gets there.`;
    }

    // the party: everyone's own PC (plus bring, minus without), together at the way in.
    // "bring", not "with": execute-macro turns each arg into a variable, and with is a reserved word (2026-11-19)
    let who = party();
    const without = [].concat(a.without ?? []).map(lc);
    who = who.filter(x => !without.includes(lc(x.name)));
    for (const n of [].concat(a.bring ?? [])) { const x = actorNamed(n); if (x && !who.includes(x)) who.push(x); else if (!x) notes.push(`no actor "${n}"`); }
    const here = new Set(scene.tokens.map(t => t.actorId));
    const arriving = (a.party === false) ? [] : who.filter(x => !here.has(x.id));
    let way = namedPoint(scene, rec, a.at ?? null);
    if (!way && a.way_in) way = namedPoint(scene, rec, a.way_in);
    if (!way && rec?.ways_in?.length) way = { name: rec.ways_in[0].name, p: fromImage(scene, rec.ways_in[0].at) };
    if (!way) way = autoWayIn(scene, a.way_in);
    // the party lands on free ground at the way in, never on furniture (token placement, 2026-11-26)
    await marksForMade(scene);
    let pts;
    try { pts = (await placer(scene, recOf(cat, scene))).nearestFree(way.p, arriving.length, 1, { maxSq: 12, loose: true }); }
    catch (e) { pts = spots(scene, way.p, arriving.length); }
    const placed = [], missed = [];
    for (let i = 0; i < arriving.length; i++) {
      if (!pts[i]) { missed.push(arriving[i].name); continue; }
      const [t] = await placeTokens(scene, arriving[i], [pts[i]], { all: { hidden: false } });
      if (t) placed.push(arriving[i].name);
    }

    // anyone on the map the party hasn't met wears the stranger look from the moment it opens (R2-1, 2026-11-20)
    if (!made && globalThis.MalusLooks) { try { const r = await globalThis.MalusLooks.dressScene(scene, { auto: true }); if (r.changed) notes.push(`${r.changed} token look(s) set to what the party knows`); } catch (e) { notes.push(`looks: ${e.message}`); } }
    // what an earlier fight left here has aged since, before anyone sees the map again (battlefields that remember, #189)
    let left = "";
    if (!made) { try { left = String(await globalThis.MalusMarks?.returned?.(scene) ?? ""); } catch (e) { notes.push(`marks: ${e.message}`); } }
    if (a.card !== false) await dmTools({ action: "card", title: scene.name, text: a.subtitle ?? "", seconds: 4 });
    await scene.activate();
    if (rec && !rec.indoor && a.weather) notes.push(`weather: ${await dmTools({ action: "fx", scene: scene.name, preset: a.weather })}`);
    // mood: null = no sound; a place made with make gets one from who holds it, who made it and its kind (2026-11-19)
    const mood = (a.mood === null || a.mood === false) ? null : (a.mood ?? flag.mood ?? (made ? rec?.mood : null) ?? await madeMood(flag.make));
    if (mood) {
      const r = await dmHelper({ action: "soundscape", op: "set", mood, scene: scene.id });
      notes.push(`sound: ${String(r).split("\n")[0]}`);
    }
    // someone brought along who causes Fear or Terror (Psychology, #91): the same fact cast's answer carries
    try {
      for (const n of [].concat(a.bring ?? [])) {
        const x = actorNamed(n), t = x ? scene.tokens.find(k => k.actor?.id === x.id) : null;
        const f = t ? globalThis.MalusPsych?.causesOf?.(t) : "";
        if (f) notes.push(`${t.name}: ${f}`);
      }
    } catch (e) { /* the module is not loaded in this window */ }
    const doors = scene.walls.filter(w => w.door).length, lights = scene.lights.size;
    const ways = (rec?.ways_in ?? []).map(w => w.name), sp = (rec?.spots ?? []).map(w => w.name);
    // the party has arrived at a place: it is marked visited on the travel maps (region travel, 2026-11-20)
    try { const v = await globalThis.MalusTravel?.arrive?.(SPACE, { place: name }); if (v) notes.push(`travel maps: ${v}`); } catch (e) { /* travel maps not loaded */ }
    return [
      `${made ? "Made and opened" : "Opened"} "${scene.name}" (scene ${scene.id})${rec ? ` from ${rec.id}: ${rec.says}` : ""}`,
      `Party at ${way.name}: ${placed.join(", ") || "nobody new"}${here.size && who.some(x => here.has(x.id)) ? `; already here: ${who.filter(x => here.has(x.id)).map(x => x.name).join(", ")}` : ""}` +
        (missed.length ? `; NO ROOM for ${missed.join(", ")} (place them by hand)` : ""),
      `${part}${winter ? ", winter" : ""}; darkness ${scene.environment?.darknessLevel ?? "?"}; ${doors} doors, ${lights} lights, ${scene.walls.size ? "walls" : "open (no walls: everyone sees everything)"}.`,
      (ways.length || sp.length) ? `Ways in: ${ways.join(", ") || "-"}. Spots: ${sp.join(", ") || "-"}.` : "Spots by name: north, south, east, west edge, centre, or [x, y] yards from the top-left.",
      left,
      notes.length ? `Notes: ${notes.join("; ")}` : ""
    ].filter(Boolean).join("\n");
  }

  case "cast": {
    const scene = sceneFor(a.place);
    if (!scene) return "cast: no scene (give place, or open one first)";
    const cat = await catalogue(), rec = recOf(cat, scene);
    // one craft cast with a crew beside it (cast {who: "Gyrocopter", crew: "Dwarf Engineer"}): the crew is that craft's
    const list = [].concat(a.who ?? []).map(w => typeof w === "string" ? { name: w } : w)
      .map((w, _, all) => all.length === 1 ? { ...w, crew: w.crew ?? a.crew, team: w.team ?? a.team } : w);
    if (!list.length) return "cast needs who: [{name, count?, role?, at?, of?, hidden?, side?, together?, on?, crew?, team?}]";
    const out = [], taken = [];
    let tiedHere = 0, dressed = "";
    // every token is placed by the placement engine (token placement, 2026-11-26); without it, the old free-spot search
    let eng = null, roles = null;
    try { eng = await placer(scene, rec); roles = await placementRoles(); } catch (e) { eng = null; dressed = `placement engine not loaded (${e.message}): placed by the old free-spot search`; }
    // arriving and coming back (NPC movement, #24, section 7): a token the players would see appear walks in from a
    // way in; it goes straight on its spot when the players' map is fresh (under a minute) or not theirs, when no PC
    // could see the spot, when it is cast hidden, or with appears: true (a spell, a daemon)
    const NPC = globalThis.MalusNPC, dmOpt = { malusNpc: "dm" };
    // a named person who left a map comes back (NPC movement Build 2, Q8): where they were last, and off the "Away" list
    const lastKnown = async (tokens, card) => {
      if (typeof NPC?.cameBack !== "function") return "";
      for (const t of tokens) { try { const k = await NPC.cameBack(t, { card: card ?? null }); if (k) return ` ${k}`; } catch (e) {} }
      return "";
    };
    const pcEyes = eng ? eng.tokens().filter(t => t.pc && !t.hidden) : [];
    const seen = p => pcEyes.some(pc => eng.clearSight(pc, p));
    const walksIn = (w, ps) => !!eng && w.hidden === false && w.appears !== true && a.go !== false && playersScene()?.id === scene.id &&
      !NPC?.freshScene?.(scene) && ps.some(seen);
    // a boat (#131 Build 3) looks for its place with the water free to it; one with a deck to walk is a map, never a token here
    const craftOf = n => { const own = actorNamed(n); return globalThis.MalusVehicle?.engine?.craftNamed?.(n) ?? (own ? globalThis.MalusVehicle?.specOf?.(own) : null) ?? null; };
    const hullOf = n => globalThis.MalusShips?.shipOf?.(n) ?? null;   // a ship of the sea: a token as long as she is (ship-token.js)
    const byLand = eng, afloat = eng && list.some(w => craftOf(w.name)?.water || hullOf(w.name)) ? await placer(scene, rec, { afloat: true }) : null;
    if (afloat) await keepWater(scene, rec, null);
    for (const w of list) {
      const boat = craftOf(w.name)?.water ? craftOf(w.name) : null;
      if (boat?.deck) { out.push(globalThis.MalusBoat?.engine?.B.deckOnly(w.name) ?? `"${w.name}": a map of her own. Nothing placed.`); continue; }
      eng = (boat || hullOf(w.name)) && afloat ? afloat : byLand;
      let count = Math.max(1, Math.min(30, Number(w.count ?? 1)));
      if (eng && w.at != null) {                 // a place that does not exist: nothing is imported or placed
        const r0 = eng.resolve(w.at, w);
        if (r0?.error) { out.push(`"${w.name}": ${r0.error}. Nothing placed.`); continue; }
      }
      // a name that went out on this map comes back as the same token (Wounds, Conditions and look kept): its label or
      // as when given, else its name, numbered ones too ("Bandit" brings back "Bandit 2"); count new ones for the rest
      const keys = [w.label, w.as].filter(Boolean).length ? [w.label, w.as].filter(Boolean) : [w.name];
      const named = t => keys.some(n => lc(t.name) === lc(n) || new RegExp(`^${lc(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\d+$`).test(lc(t.name)));
      const goneList = eng && NPC?.isGone ? scene.tokens.filter(t => NPC.isGone(t) && named(t)).slice(0, count) : [];
      for (const gone of goneList) {
        const r = eng.place({ at: w.at ?? null, role: w.role ?? null, n: 1, size: gone.width, ignore: new Set([gone.id]), pcs: eng.tokens().filter(t => t.pc), of: w.of ?? null }, roles);
        if (r.error || !r.points.length) { out.push(`${gone.name}: ${r.error ?? "no free ground there"}. Not brought back.`); continue; }
        const spot = r.points[0], gs = dims(scene).size, box = { w: gone.width * gs, h: gone.height * gs };
        const land = !!globalThis.MalusVehicle?.isDriven?.(gone);   // it does not walk in: its whole length needs its room
        let how;
        if (!land && walksIn(w, [spot])) {
          let by = "the way it left", miss = "";
          if (w.from != null) {
            const way = wayFor(eng, rec, tokenMid(scene, gone), gone.width, { way: w.from, ignore: new Set([gone.id]), pcs: [], opt: { throughClosed: true } }, roles);
            if (way.error) miss = ` (not by ${w.from}: ${way.error})`;
            else { await putToken(scene, gone, Math.round(way.at.x - box.w / 2), Math.round(way.at.y - box.h / 2), dmOpt); by = String(w.from); }
          }
          eng.addToken({ id: gone.id, name: gone.name, ...tokenMid(scene, scene.tokens.get(gone.id) ?? gone), ...box, mine: true });
          await NPC.bringBack(gone, { by: "dm", hidden: false });
          const why = await walkInto(scene, eng, scene.tokens.get(gone.id) ?? gone, spot, dmOpt);
          how = why ? `came back: ${why}` : `came back in by ${by} and walked to ${spot.words}${miss}`;
        } else {
          await putToken(scene, gone, Math.round(spot.x - box.w / 2), Math.round(spot.y - box.h / 2), dmOpt);
          eng.addToken({ id: gone.id, name: gone.name, x: spot.x, y: spot.y, ...box, mine: true });
          await NPC.bringBack(gone, { by: "dm", hidden: w.hidden !== false });
          how = `came back, at ${spot.words}${w.hidden !== false ? ", hidden" : ""}`;
          if (land) { await globalThis.MalusVehicle.back(scene.id, gone.id, { hidden: w.hidden !== false }); how += " with its team and everyone on it"; }
        }
        if (w.doing || w.next || w.when) { try { await NPC.setState(scene, gone.name, { doing: w.doing, next: w.next, when: w.when }, { by: "dm", tokens: [gone] }); } catch (e) {} }
        out.push(`${gone.name} [${gone.id}] ${how} (the same token).${await lastKnown([scene.tokens.get(gone.id) ?? gone], w.card)}`);
      }
      count -= goneList.length;
      if (count <= 0) continue;
      // a spellcaster nobody has a sheet for is made on demand, never ahead (#176)
      const wants = loreAsked(w.name) ? { career: Number(w.career ?? a.career) || 0, spells: [].concat(w.spells ?? a.spells ?? []) } : null;
      let got = await castActor(wants ? casterName(w.name, wants) : w.name, w.pack, { on: count === 1 && !w.as && !w.label ? scene : null });
      if (wants && got.error) got = await casterSheet(w.name, wants);
      if (got.notes) out.push(...got.notes);
      if (got.error) { out.push(got.error); continue; }
      const actor = got.actor;
      // a mounted NPC (mounts #111 Build 2): on: "<mount>" makes the mount under each rider and seats them
      let steed = null;
      if (w.on) {
        if (!globalThis.MalusMount?.pair) { out.push(`"${w.name}" on ${w.on}: the Malus Narrator module is not loaded in this window (F5), so nobody can be seated. Nothing placed.`); continue; }
        const g2 = await castActor(String(w.on), w.onPack ?? null);
        if (g2.error) { out.push(`${g2.error} (the mount of "${w.name}"; nothing placed)`); continue; }
        steed = g2.actor;
        if (steed.hasPlayerOwner) { out.push(`"${w.on}" is a player's animal: an NPC never rides it. Nothing placed.`); continue; }
      }
      const land = !!globalThis.MalusVehicle?.specOf?.(actor);   // a cart, a wagon, a coach, a small boat (#131)
      const own = Math.max(1, Number(actor.prototypeToken?.width ?? 1), land ? Number(actor.prototypeToken?.height ?? 1) : 1);
      const size = Math.max(own, steed ? Math.max(1, Number(steed.prototypeToken?.width ?? 1)) : 1);   // a pair needs its mount's ground
      let pts, pt = null, placedAt = null, berth = null;
      const hull = steed ? null : globalThis.MalusShips?.specOf?.(actor) ?? null;
      if (hull) {                                  // her whole length about the place she is told to, whatever is on it: the DM looks
        const d = dims(scene), r = w.at == null ? null : eng ? eng.resolve(w.at, w) : namedPoint(scene, rec, w.at);
        berth = globalThis.MalusShips.berth(hull, r?.p ?? r?.spot?.at ?? namedPoint(scene, rec, "centre").p, { S: d.size, bounds: { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }, facing: w.facing, name: w.name });
        if (berth.error) { out.push(`${berth.error}.`); continue; }
        count = 1;
        const there = `${r?.name ?? "the centre of the map"}, bow to the ${{ n: "north", e: "east", s: "south", w: "west" }[berth.face]}, ${hull.yards} yards long${hull.hull ? ` (no book of yours has a sheet for her: she has the ${hull.hull}'s)` : ""}`;
        pts = [{ x: berth.x + berth.w / 2, y: berth.y + berth.h / 2, words: there }];
        pt = { name: there };
      } else if (eng) {
        const r = eng.place({ at: w.at ?? null, role: w.role ?? null, n: count, size, side: w.side ?? "hostile", together: w.together, of: w.of ?? null,
          pcs: eng.tokens().filter(t => t.pc) }, roles);
        if (r.error) { out.push(`"${w.name}": ${r.error}. Nothing placed.`); continue; }
        pts = r.points; placedAt = r;
      } else {
        pt = namedPoint(scene, rec, w.at ?? null) ?? namedPoint(scene, rec, "centre");
        pts = spots(scene, pt.p, count, size, taken);
        taken.push(...pts);
      }
      // a carded person is made in the look the party believes, so no player glimpses a real name (looks.js)
      let look = null;
      try { look = await globalThis.MalusLooks?.castLook?.(SPACE, w, actor) ?? null; } catch (e) { look = null; }
      if (!globalThis.MalusLooks && (w.card || w.picture || w.face || w.known != null)) dressed = "the Malus Narrator module is not loaded in this window (F5): no looks";
      const base = look?.name ?? w.as ?? w.label ?? actor.prototypeToken?.name ?? actor.name;
      const existing = scene.tokens.filter(t => lc(t.name).startsWith(lc(base))).length;
      const numbered = count > 1 || existing > 0;
      const linked = (!!got.linked || !!actor.prototypeToken?.actorLink) && count === 1;
      const disp = { hostile: -1, neutral: 0, friendly: 1, secret: -2 }[lc(w.side ?? "hostile")] ?? -1;
      const nameOf = i => numbered ? `${base} ${existing + i + 1}` : base;
      // no question marks (Dustin, 2026-11-21): a person tied to no card whose actor wears a silhouette (a hireling, a
      // lone stranger, a crowd, a nameless foe) is made with a plain token picture for its label, one each (looks.js)
      let plain = null;
      if (!look) { try { plain = await globalThis.MalusLooks?.castPlain?.(scene, actor, pts.map((p, i) => nameOf(i)), { linked }) ?? null; } catch (e) { plain = null; } }
      // walking in: made at the way in (one point each), walked to their places after
      let inWay = null, at0 = pts;
      if (eng && !steed && !land && !hull && walksIn(w, pts)) {   // a mounted pair, or a vehicle with its team, is put on its spot
        const way = wayFor(eng, rec, pts[0], size, { way: w.from ?? null, ignore: new Set(), pcs: [], opt: { throughClosed: true } }, roles);
        const ein = way.error ? null : eng.place({ at: way.name, n: pts.length, size, pcs: [] }, roles);
        if (ein && !ein.error && ein.points.length === pts.length) { inWay = way.name; at0 = ein.points; }
        else dressed = [dressed, `${w.name}: no way in to walk from (${way.error ?? ein?.error ?? "no room there"}), put on the spot`].filter(Boolean).join("; ");
      }
      const made = await placeTokens(scene, actor, at0, {
        all: { hidden: w.hidden !== false, disposition: disp, actorLink: linked, displayName: HOVER,   // everyone sees an NPC's name on pointing (2026-11-20)
          ...(look?.img ? { texture: { src: look.img } } : {}) },
        each: i => {
          const n = nameOf(i);
          if (look) return { name: n, flags: { world: { malusLook: { ...look.flag, ...(look.state === "stranger" ? { as: n } : {}) } } } };
          const p = plain?.[i];
          // a named book person with no card (token art Build 2): made with a stranger's name too, the real one kept in the flag
          if (p?.named) return { name: p.name ?? n, texture: { src: p.img }, displayName: HOVER, flags: { world: { malusPlain: { was: p.was, named: p.named, at: Date.now() } } } };
          return p ? { name: n, texture: { src: p.img }, flags: { world: { malusPlain: { was: { img: actor.prototypeToken?.texture?.src ?? null }, at: Date.now() } } } } : { name: n };
        }
      });
      if (berth && made[0]) await globalThis.MalusShips.lay(made[0], berth, dims(scene).size);
      if (look) tiedHere++;
      // Foundry may hand the new tokens back in another order (PC step 2026-11-26: the answer named the wrong seat
      // for some patrons): each token goes with the point made under its own name
      const names = pts.map((p, i) => nameOf(i));
      const ptOf = (t, i) => pts[names.indexOf(t.name)] ?? pts[i];
      made.sort((x, y) => (names.indexOf(x.name) - names.indexOf(y.name)));
      const startOf = (t, i) => at0[names.indexOf(t.name)] ?? at0[i];
      if (eng) made.forEach((t, i) => { const q = startOf(t, i); eng.addToken({ id: t.id, name: t.name, x: q.x, y: q.y, w: t.width * dims(scene).size, h: t.height * dims(scene).size, mine: true }); });
      // the mounts: one under each rider, same side and hidden state, then seated by the mount code (mount.js pair)
      let mountedWords = "";
      // a skycraft's own weapon (#118): the Dwarfs pack's Gyrocopter sheet has none, the book says "most are equipped
      // with a Steam Gun" (a Gyrobomber a Clattergun): the sky code puts it on the sheet from the Dwarfs items pack
      if (actor.type === "vehicle" && made.length && globalThis.MalusSky?.arm) {
        const armed = [];
        for (const t of made) {
          try { const r = await globalThis.MalusSky.arm(scene.id, t.id); if (r?.line) armed.push(r.line); }
          catch (e) { armed.push(`${t.name}: not armed (${e.message})`); }
        }
        if (armed.length) mountedWords += ` ${armed.join(" ")}`;
      }
      if (steed && made.length) {
        const sBase = steed.prototypeToken?.name ?? steed.name;
        const sHave = scene.tokens.filter(t => lc(t.name).startsWith(lc(sBase))).length;
        const sName = i => (made.length > 1 || sHave > 0) ? `${sBase} ${sHave + i + 1}` : sBase;
        const beasts = await placeTokens(scene, steed, made.map((t, i) => ptOf(t, i)), {
          all: { hidden: w.hidden !== false, disposition: disp, actorLink: !!steed.prototypeToken?.actorLink && made.length === 1, displayName: HOVER },
          each: i => ({ name: sName(i) })
        });
        const sNames = made.map((t, i) => sName(i));
        beasts.sort((x, y) => sNames.indexOf(x.name) - sNames.indexOf(y.name));
        const said = [];
        for (let i = 0; i < made.length; i++) {
          const b = beasts[i];
          if (!b) { said.push(`${made[i].name}: no mount made`); continue; }
          if (eng) { const q = ptOf(made[i], i); eng.addToken({ id: b.id, name: b.name, x: q.x, y: q.y, w: b.width * dims(scene).size, h: b.height * dims(scene).size, mine: true }); }
          try {
            const r = await globalThis.MalusMount.pair(scene.id, made[i].id, b.id);
            said.push(r?.line ?? `${made[i].name} NOT seated on ${b.name} [${b.id}]: ${r?.error ?? "no answer"}`);
          } catch (e) { said.push(`${made[i].name} NOT seated on ${b.name} [${b.id}]: ${e.message}`); }
        }
        mountedWords += ` Mounted: ${said.join("; ")}`;
      }
      // a mine train's carts (#214 Build 2): carts: 2 hooks them on each Mining Carriage made (+100 carried, -1 Move each; sky.js)
      if (w.carts != null && made.length) {
        const said = [];
        for (const t of made) {
          try { said.push((await globalThis.MalusSky?.carts?.(scene.id, t.id, w.carts)) || `${t.name}: its carts were not hooked on (the Malus Narrator module is not loaded in this window)`); }
          catch (e) { said.push(`${t.name}: its carts were not hooked on (${e.message})`); }
        }
        mountedWords += ` Carts: ${said.join(" ")}`;
      }
      // a vehicle's team (#131): team: "4 Draught Horse" makes the animals and puts them in harness; it is turned to where its
      // whole length has room (with no team too), before anyone gets on it
      if (land && made.length) {
        const said = [];
        for (const [i, t] of made.entries()) {
          const ids = [];
          for (const b of w.team ? globalThis.MalusVehicle.engine.teamWords(w.team) : []) {
            const g = await castActor(b.name, null);
            if (g.error) { said.push(g.error); continue; }
            if (g.actor.type !== "creature" || g.actor.hasPlayerOwner) { said.push(`"${b.name}" is ${g.actor.hasPlayerOwner ? "a player's: only its player hitches it (Rule Zero)" : "no animal"}`); continue; }
            const bBase = g.actor.prototypeToken?.name ?? g.actor.name, have = scene.tokens.filter(x => lc(x.name).startsWith(lc(bBase))).length;
            const bName = k => (b.n > 1 || have ? `${bBase} ${have + k + 1}` : bBase);
            const got2 = await placeTokens(scene, g.actor, Array.from({ length: b.n }, () => ptOf(t, i)), {
              all: { hidden: w.hidden !== false, disposition: disp, actorLink: false, displayName: HOVER }, each: k => ({ name: bName(k) }) });
            ids.push(...got2.map(x => x.id));
          }
          try { const r = await globalThis.MalusVehicle.team(scene.id, t.id, ids); if (r?.line || r?.error) said.push(r.line || r.error); }
          catch (e) { said.push(`${t.name}: its team is not in harness (${e.message})`); }
          if (eng) eng.moveToken(t.id, tokenMid(scene, scene.tokens.get(t.id) ?? t));
          if (eng) for (const id of ids) { const x = scene.tokens.get(id); if (x) eng.addToken({ id, name: x.name, ...tokenMid(scene, x), w: x.width * dims(scene).size, h: x.height * dims(scene).size, mine: true }); }
        }
        if (said.length) mountedWords += ` Team: ${said.join(" ")}`;
      } else if (w.team) mountedWords += ` Team: ${w.name} takes no team.`;
      // a craft's crew (mounts #111 Build 3): crew: "<name>" or ["<pilot>", "<name>", ...] made on each craft and put
      // aboard in that order by aboard.js (the first who can steer it takes the controls); NPCs only
      if (w.crew && made.length) {
        const said = [];
        if (!globalThis.MalusAboard?.crew) said.push("the Malus Narrator module is not loaded in this window (F5): nobody put aboard");
        else for (const [i, t] of made.entries()) {
          const ids = [];
          for (const cn of [].concat(w.crew).map(String).filter(x => x.trim())) {
            const g = await castActor(cn, null);
            if (g.error) { said.push(g.error); continue; }
            if (g.actor.type === "character" || g.actor.hasPlayerOwner) { said.push(`"${cn}" is a player's character: only their player boards (Rule Zero)`); continue; }
            const cBase = g.actor.prototypeToken?.name ?? g.actor.name;
            const have = scene.tokens.filter(x => lc(x.name).startsWith(lc(cBase))).length;
            const [ct] = await placeTokens(scene, g.actor, [ptOf(t, i)], {
              all: { hidden: w.hidden !== false, disposition: disp, actorLink: false, displayName: HOVER },
              each: () => ({ name: have ? `${cBase} ${have + 1}` : cBase })
            });
            if (ct) ids.push(ct.id);
          }
          try {
            const r = await globalThis.MalusAboard.crew(scene.id, t.id, ids);
            said.push(r?.line ?? `${t.name}: nobody put aboard (${r?.error ?? "no answer"})`);
          } catch (e) { said.push(`${t.name}: nobody put aboard (${e.message})`); }
        }
        mountedWords += ` Crew: ${said.join("; ")}`;
      }
      let walked = "";
      if (inWay) {
        const whys = (await Promise.all(made.map((t, i) => walkInto(scene, eng, scene.tokens.get(t.id) ?? t, ptOf(t, i), dmOpt)))).filter(Boolean);
        walked = ` (came in by ${inWay} and walked to ${made.length > 1 ? "their places" : "the spot"}${whys.length ? `; ${whys[0]}` : ""})`;
      }
      if (NPC?.setState && (w.doing || w.next || w.when) && made.length) {
        try { await NPC.setState(scene, made.length > 1 ? base : made[0].name, { doing: w.doing, next: w.next, when: w.when }, { by: "dm", tokens: made.map(t => scene.tokens.get(t.id) ?? t) }); } catch (e) {}
      }
      const known = await lastKnown(made.map(t => scene.tokens.get(t.id) ?? t), look?.slug ?? w.card);
      // what it causes, worked out as a start works it out (Psychology, #91): "Causes Terror 3 (trait)"
      let causes = "";
      // an ambush was told of goblins who stood behind the pen, out of everybody's sight (second practice night, #203)
      const blind = pcEyes.length && !w.role && !/^(out of sight|unseen|hidden)$/i.test(String(w.at ?? "")) ? pts.filter(p => !seen(p)).length : 0;
      const sight = !blind ? "" : ` OUT OF SIGHT: ${blind === pts.length ? "no" : `${blind} of them with no`} clear line from any player's character there (a wall or a shut door between).`;
      try { const f = made.length ? globalThis.MalusPsych?.causesOf?.(scene.tokens.get(made[0].id) ?? made[0]) : ""; if (f) causes = ` ${f}.`; } catch (e) {}
      out.push((eng ? `${made.length}× ${actor.name}${w.hidden !== false ? ", hidden" : ""}: ` + made.map((t, i) => `${t.name} [${t.id}] ${ptOf(t, i)?.words ?? ""}`).join("; ") +
          (placedAt?.note ? ` (${placedAt.note})` : "") + walked + sight
        : `${made.length}× ${actor.name} at ${pt.name}${w.hidden !== false ? ", hidden" : ""}: ` + made.map(t => `${t.name} [${t.id}]`).join(", ")) +
        (made.length < count ? ` (only room for ${made.length})` : "") +
        (look ? ` (${look.state}${look.slug ? `; card ${look.slug}` : ""}${look.noBridge ? "; bridge not running: from the arguments only" : ""}${look.bad?.length ? `; no picture "${look.bad.join('", "')}"` : ""})` : "") +
        (plain?.[0]?.named ? ` (${plain[0].named} is a named person of a book with no NPC card: shown as "${plain[0].name}" with a stranger's picture. If the party knows them: meet {who: "<id>", known: true}; card them when they meet)`
          : plain?.length ? ` (picture${plain.length > 1 ? "s" : ""}: ${[...new Set(plain.slice(0, made.length).map(p => p.key ?? p.img))].join(", ")})` : "") + known + causes + mountedWords);
    }
    // then the engine dresses the map once: a known person's pick avoids what the others on it wear
    if (tiedHere && globalThis.MalusLooks) { try { await globalThis.MalusLooks.dressScene(scene, {}); } catch (e) { dressed = `looks not applied: ${e.message}`; } }
    return `On "${scene.name}":\n` + out.join("\n") + (dressed ? `\nNote: ${dressed}` : "");
  }

  case "reveal": {
    const scene = sceneFor(a.place);
    if (!scene) return "reveal: no scene";
    const ids = [].concat(a.who ?? []).map(String);
    if (!ids.length) return "reveal needs who: a token name prefix (\"Bandit\") or ids";
    const hits = scene.tokens.filter(t => ids.includes(t.id) || ids.some(n => lc(t.name).startsWith(lc(n))))
      .filter(t => !t.actor?.hasPlayerOwner && !t.flags?.world?.malusState?.gone);   // one that went out comes back by cast
    if (!hits.length) return `No tokens matching ${ids.join(", ")} on "${scene.name}".`;
    // a mounted NPC's mount shows and hides with its rider (mounts #111 Build 2)
    for (const t of [...hits]) { const m = mountedOn(scene, t); if (m && !m.actor?.hasPlayerOwner && !hits.some(h => h.id === m.id)) hits.push(m); }
    const hidden = a.hidden === true;
    // one shown while someone stands on its square steps to the nearest free square first, then shows (#106)
    let stepped = "", looked = false;
    if (!hidden) {
      try {
        const plan = await unstackScene(scene, { showing: hits.filter(t => t.hidden).map(t => t.id) });
        if (plan.moved.length || plan.stuck.length) stepped = ` ${unstackWords({ ...plan, pcs: [], hidden: [] })}`;
        try { globalThis.MalusStack?.told?.(scene, plan, "shown"); } catch (e) {}
        looked = true;
      } catch (e) { console.warn("Malus Scene Maker | reveal: stacks not looked at", e); }
    }
    await scene.updateEmbeddedDocuments("Token", hits.map(t => ({ _id: t.id, hidden })), looked ? { malusStack: true } : {});   // not looked at: the watcher (stack.js) is the net
    return `${hidden ? "Hidden" : "Revealed"} on "${scene.name}": ${hits.map(t => t.name).join(", ")}${stepped}`;
  }

  case "move": {
    // NPC tokens only, to anything cast's at takes; the token walks the route round walls, closed doors and furniture
    // (token placement, 2026-11-26). How far a foe may move in a Round, the pace and the doors on the way are the NPC
    // movement build's (#24, npc.js), which calls this with line: true (the answer starts "ok" when it moved; anything
    // else is why not), by (who moved it: the moves and door changes carry the option malusNpc: by), way (a door or spot
    // to go by), open: true (closed doors on the way are opened, in path order), key (locked ones too: unlocked and
    // opened) and shut: true (closed again behind the walker). lands: true (a flier that comes down where it ends, sky.js
    // #214): it ends on ground nobody stands on, not over somebody.
    const scene = sceneFor(a.place);
    if (!scene) return "move: no scene";
    const want = [].concat(a.who ?? []).map(String);
    if (!want.length || (a.to == null && !a.role)) return "move needs who (a token's name or id, or several) and to (a spot, a room, an area, {near}, {door}, \"out of sight\" or [x, y] yards); force: true puts it there without walking";
    let hits = scene.tokens.filter(t => want.includes(t.id) || want.some(n => lc(t.name) === lc(n)));
    if (!hits.length) hits = scene.tokens.filter(t => want.some(n => lc(t.name).startsWith(lc(n))));
    if (!hits.length) return `No token called ${want.join(", ")} on "${scene.name}".`;
    const cat = await catalogue(), rec = recOf(cat, scene);
    const rowed = hits.some(t => globalThis.MalusVehicle?.isBoat?.(t));   // a boat's way is over water (#131 Build 3)
    const eng = await placer(scene, rec, { afloat: rowed }), roles = await placementRoles().catch(() => ({}));
    const pcs = eng.tokens().filter(t => t.pc), lines = [], done = [];
    const opt = a.by ? { malusNpc: String(a.by) } : {};
    const ropt = { throughClosed: a.open === true || !!a.key, key: !!a.key };
    // the NPC movement build (#24, npc.js) holds a fight's limits, the pace, a charge and leaving a foe; "out" puts
    // the token away at the end. Without the module loaded the whole route is walked, as before.
    // quiet (NPC movement Build 2, a "> Move:" line): a move that did what it said answers "ok" with only the facts the
    // DM must know (a rule's change such as Advantage, a spot the map lacked), never the walk itself
    const NPC = globalThis.MalusNPC, out = lc(a.to) === "out", waits = [], facts = [];
    for (const t of hits) {
      const land = globalThis.MalusVehicle, parts = land?.partsOf?.(t) ?? [];   // a cart, a wagon, a coach (#131): all that goes with it
      if (isPlayerToken(t) && !land?.npcDrives?.(t)) { lines.push(`${t.name}: players move their own tokens. Not moved.`); continue; }
      const pcOn = scene.tokens.find(o => o.id !== t.id && isPlayerToken(o) && mountedOn(scene, o)?.id === t.id);   // mounts #111
      if (pcOn) { lines.push(`${t.name} carries ${pcOn.name}: a PC's mount moves only with its player's hand (Rule Zero). Not moved.`); continue; }
      if (a.by !== "routine" && t.flags?.["malus-narrator"]?.summon?.lent) { lines.push(`${t.name} was called up by a player's spell: only that player moves it. Not moved.`); continue; }   // #176 (its walk after its caster aside)
      if (NPC?.isGone?.(t)) { lines.push(`${t.name} has gone out: cast it to bring it back. Not moved.`); continue; }
      // a mounted NPC (mounts #111): the pair walks as its mount, by the mount's size (a horse does not squeeze through
      // a one-square door); the table's window carries the rider along (malus-narrator/mount.js)
      if (hits.some(o => o.id !== t.id && mountedOn(scene, o)?.id === t.id)) continue;   // its rider's walk takes it
      const steed = mountedOn(scene, t), w = steed ?? t;
      const from = tokenMid(scene, w), gs = dims(scene).size, ignore = new Set([t.id, w.id, ...parts]);
      // a flier off the ground outdoors (or sent there with "fly") goes straight, over walls and roofs (#214, sky.js over)
      const flown = !!globalThis.MalusSky?.over?.(w, { fly: a.fly === true });
      const me = eng.tokens().find(x => x.id === w.id) ?? null, mover = me && a.lands === true ? { ...me, up: false } : me;
      const go = flown ? { ...eng, route: (p, q) => ({ ok: true, path: [p, q], yards: Math.round(Math.hypot(q.x - p.x, q.y - p.y) / gs * (scene.grid?.distance || 2) * 10) / 10, doors: [] }) } : eng;
      let r, rtOut = null;
      if (out) {
        const wo = wayFor(go, rec, from, w.width, { way: a.way ?? null, ignore, pcs, opt: ropt }, roles);
        if (wo.error) { lines.push(`${t.name} stays where it is: ${wo.error}.`); continue; }
        r = { points: [{ ...wo.at, words: wo.name }] }; rtOut = wo.rt;
      } else r = eng.place({ at: a.to ?? null, role: a.role ?? null, n: 1, size: w.width, ignore, pcs, of: a.of ?? null, mover }, roles);
      if (r.error || !r.points.length) { lines.push(`${t.name}: ${r.error ?? "no free ground there"}. Not moved.`); continue; }
      const to = r.points[0];
      if (a.force === true) {
        await putToken(scene, w, Math.round(to.x - w.width * gs / 2), Math.round(to.y - w.height * gs / 2), opt);
        eng.moveToken(w.id, to);
        if (steed) eng.moveToken(t.id, to);
        if (out) {
          try { if (typeof NPC?.putAway !== "function") throw new Error("the Malus Narrator module is not loaded in this window"); await NPC.putAway(t, { by: a.by ?? "dm", way: to.words }); if (steed) await NPC.putAway(steed, { by: a.by ?? "dm", way: to.words }); }
          catch (e) { lines.push(`${t.name} put at ${to.words} (force) but not put away (${e.message}).`); continue; }
        }
        // the state the line set (then <doing>), and a hireling the DM put somewhere waits there (Build 2)
        let after = "";
        if (!out && typeof NPC?.afterMove === "function") { try { after = await NPC.afterMove(t, {}, a); } catch (e) { after = `(its state was not set: ${e.message})`; } }
        done.push(`${t.name} put at ${to.words} (force: no walking)${out ? ", and went out (hidden, off the tracker)" : ""}.${r.note ? ` ${r.note}.` : ""}${after ? ` ${after}` : ""}`);
        facts.push(...[r.note ? `${t.name}: ${r.note}` : "", after].filter(Boolean));
        continue;
      }
      // by a way: to the door or spot first, then on
      let rt;
      if (rtOut) rt = rtOut;
      else if (a.way != null) {
        const wv = eng.resolve(a.way);
        const wp = wv?.door ? { x: (wv.door.c[0] + wv.door.c[2]) / 2, y: (wv.door.c[1] + wv.door.c[3]) / 2 } : (wv?.spot?.at ?? wv?.p ?? null);
        if (!wp) { lines.push(`${t.name} stays where it is: ${wv?.error ?? `no way called "${a.way}"`}.`); continue; }
        const r1 = go.route(from, wp, w.width, ropt), r2 = r1.ok ? go.route(wp, to, w.width, ropt) : r1;
        rt = r1.ok && r2.ok ? { ok: true, path: [...r1.path, ...r2.path.slice(1)], yards: Math.round((r1.yards + r2.yards) * 10) / 10,
          doors: [...r1.doors, ...r2.doors.filter(d => !r1.doors.some(x => x.id === d.id))] } : (r1.ok ? r2 : r1);
      } else rt = go.route(from, to, w.width, ropt);
      // on squares the yards are the ruler's (a diagonal step every second time costs two squares)
      if (rt.ok) rt = { ...rt, yards: pathYards(scene, rt.path, rt.yards) };
      if (!rt.ok) {
        lines.push(`${t.name} stays where it is: ${rt.why}.` + (a.line ? "" : rt.door ? ` Open it first (dm-helper door), or move with force: true.` : ` force: true puts it there anyway.`));
        continue;
      }
      // a fight's limits (Core p. 165): refused moves stay put, a move past Run is cut there with only its doors
      let plan = null;
      if (typeof NPC?.planMove === "function") {
        try { plan = NPC.planMove(t, rt, a); } catch (e) { plan = null; console.warn("Malus Scene Maker | planMove", e); }
        if (plan && !plan.ok) { lines.push(`${t.name} stays where it is: ${plan.why}.`); continue; }
      }
      let path = plan?.path ?? rt.path, doors = plan?.doors ?? rt.doors, yards = plan?.yards ?? rt.yards, short = Number(plan?.short) || 0;
      // a walk cut short on squares stops on a free square within its allowance, by the ruler's count, nearest the goal
      if (short > 0 && isSquare(scene) && !plan?.whole) {   // (whole: the vehicle code found where all of it has room)
        let best = null;
        for (const c of eng.nearestFree(path[path.length - 1], 24, w.width, { ignore, maxSq: 6 })) {
          const r2 = go.route(from, c, w.width, ropt); if (!r2.ok) continue;
          const y2 = pathYards(scene, r2.path, r2.yards); if (y2 > yards + 0.05) continue;
          const d2 = Math.hypot(c.x - to.x, c.y - to.y);
          if (!best || d2 < best.d2) best = { r2, y2, d2 };
        }
        if (best) { short = Math.round((short + yards - best.y2) * 10) / 10; path = best.r2.path; doors = best.r2.doors; yards = best.y2; }
      }
      // a walk cut short never ends on a taken square (#106): with no free square inside the allowance, or on a map
      // with no squares, it ends at the last free point back along its own path; with none the token stays
      if (short > 0 && !plan?.whole && eng.free(path[path.length - 1], w.width, { ignore, mover }).length) {
        const back = lastFreeOnPath(go, path, from, w, ignore, ropt, yards, scene);
        if (!back) { lines.push(`${t.name} stays where it is: no free ground on its way.`); continue; }
        short = Math.round((short + yards - back.yards) * 10) / 10; path = back.path; doors = back.doors; yards = back.yards;
      }
      const end = path[path.length - 1];
      // with open or key, the closed doors on the way are opened first (a locked one only with key), in path order;
      // shut: true closes them again behind the walker
      const OPEN = CONST.WALL_DOOR_STATES?.OPEN ?? 1, SHUT = CONST.WALL_DOOR_STATES?.CLOSED ?? 0;
      const opened = doors.filter(x => x.ds !== OPEN).map(x => scene.walls.get(x.id)).filter(Boolean);
      if (opened.length) await scene.updateEmbeddedDocuments("Wall", opened.map(w => ({ _id: w.id, ds: OPEN })), opt);
      // each token's walk and what follows it run together with the others' (a group walks at once); the answer
      // waits for them all. The engine takes the end now, so the next token's route sees it there.
      eng.moveToken(w.id, end);
      if (steed) eng.moveToken(t.id, end);
      waits.push((async () => {
        const how = await walkToken(scene, w, path, { ...opt, ...(plan?.speed ? { animation: { movementSpeed: plan.speed } } : {}), ...(flown ? { constrainOptions: { ignoreWalls: true, ignoreCost: true } } : {}) });
        if (opened.length && a.shut === true) await scene.updateEmbeddedDocuments("Wall", opened.map(w => ({ _id: w.id, ds: SHUT })), opt);
        let after = "";
        if (plan) { try { after = await NPC.afterMove(t, plan, a); } catch (e) { after = `(the fight's tally was not kept: ${e.message})`; } }
        const thru = `${doors.length ? `, through ${doors.map(x => x.name).join(", ")}` : ""}` +
          `${opened.length ? ` (opened ${opened.length === 1 ? "it" : "them"}${a.shut === true ? " and shut them behind" : ""})` : ""}`;
        const tail = `${after ? ` ${after}` : ""}${plan?.notes?.length && !short ? ` (${plan.notes.join("; ")})` : ""}`;
        if (short > 0) {
          lines.push(`${t.name} ${how} ${yards} yards toward ${to.words}${thru} and stopped ${short} yards short, ${eng.describe(end)}: ${plan.notes.join("; ")}.` +
            (out ? " It is still on the map." : "") + tail);
          return;
        }
        if (out) {
          const why = typeof NPC?.putAway !== "function" ? "the Malus Narrator module is not loaded in this window" : null;
          try { if (why) throw new Error(why); await NPC.putAway(t, { by: a.by ?? "dm", way: to.words }); if (steed) await NPC.putAway(steed, { by: a.by ?? "dm", way: to.words }); }
          catch (e) { lines.push(`${t.name} walked ${yards} yards to ${to.words} but was not put away (${e.message}).`); return; }
        }
        done.push(`${t.name} ${how} ${yards} yards to ${to.words}${thru}${out ? ", and went out (hidden, off the tracker)" : ""}.${r.note ? ` ${r.note}.` : ""}${tail}`);
        facts.push(...[r.note ? `${t.name}: ${r.note}` : "", after].filter(Boolean));
      })());
    }
    await Promise.all(waits);
    if (a.line && a.quiet && !lines.length) return facts.length ? `ok: ${facts.map(f => String(f).trim().replace(/([^.])$/, "$1.")).join(" ")}` : "ok";
    if (a.line) return lines.length ? lines.join(" ") + (done.length ? ` (moved: ${done.join(" ")})` : "") : `ok: ${done.join(" ")}`;
    return `On "${scene.name}":\n${[...done, ...lines].join("\n")}`;
  }

  case "spot": {
    // a spot named in play, for later at (R2-4): kept on the scene in yards
    const scene = sceneFor(a.place);
    if (!scene) return "spot: no scene";
    const name = String(a.name ?? "").trim();
    const list = playedSpots(scene).slice();
    if (lc(a.op) === "forget") {
      const keep = list.filter(x => lc(x.name) !== lc(name));
      if (keep.length === list.length) return `No spot called "${name}" was named on "${scene.name}".`;
      await scene.update({ [`flags.world.${FLAG}.named`]: keep });
      return `Forgot the spot "${name}" on "${scene.name}".`;
    }
    if (!name || a.at == null) return "spot needs name and at ({near: \"<token>\"}, another spot, [x, y] yards, or {spot, offset: [x, y] yards}); op: \"forget\" with name takes one back";
    const cat = await catalogue(), rec = recOf(cat, scene), eng = await placer(scene, rec);
    const target = a.at?.spot != null ? eng.resolve(a.at.spot) : eng.resolve(a.at);
    if (!target || target.error) return `spot: ${target?.error ?? "at not understood"}`;
    let p = target.spot?.at ?? target.p ?? (target.door ? { x: (target.door.c[0] + target.door.c[2]) / 2, y: (target.door.c[1] + target.door.c[3]) / 2 } : null);
    if (!p) return `spot: "${JSON.stringify(a.at)}" is not one point`;
    const d = dims(scene), per = (scene.grid.distance || 2) / d.size;
    const off = Array.isArray(a.at?.offset) ? a.at.offset.map(Number) : [0, 0];
    const yards = [Math.round(((p.x - d.sceneX) * per + off[0]) * 10) / 10, Math.round(((p.y - d.sceneY) * per + off[1]) * 10) / 10];
    const entry = { name, at: yards, ...(a.kind ? { kind: lc(a.kind) } : {}), ...(a.cap ? { cap: Number(a.cap) } : {}) };
    await scene.update({ [`flags.world.${FLAG}.named`]: [...list.filter(x => lc(x.name) !== lc(name)), entry] });
    eng.setPlayed([...list.filter(x => lc(x.name) !== lc(name)), entry].map(x => ({ ...x, at: fromYards(scene, x.at) })));
    return `Spot "${name}" named on "${scene.name}" at ${yards.join(", ")} yards (${eng.describe(fromYards(scene, yards))}). cast and move take it as at.`;
  }

  case "point": {
    // one point for a place of the map in any of its words, read only: where an area spell is put (area.js, #178)
    const scene = a.sceneId ? game.scenes.get(a.sceneId) : sceneFor(a.place);
    if (!scene) return JSON.stringify({ error: "no scene" });
    if (a.at == null || a.at === "") return JSON.stringify({ error: "point needs at" });
    const eng = await placer(scene, recOf(await catalogue(), scene)), t = eng.resolve(a.at), p = eng.pointOf(t);
    return JSON.stringify(p ? { x: Math.round(p.x), y: Math.round(p.y), name: t.name ?? String(a.at) } : { error: t?.error ?? `no place "${a.at}" on this map` });
  }

  case "summon": {
    // the creatures a spell calls up (the module's summon.js, #176): the sheet by the one import path, the nearest free squares
    // from the middle out, unlinked tokens with their own Wounds, lent to their player when they have one. JSON out.
    //   {op: "owned", names}: which of these have a sheet; {op: "spots", at, n, size, ignore}: the nearest free squares alone, for some that
    //   come along to a new map. {sceneId, creature, sheet?, n, at: {x, y} | points: [{x, y, name?, key?, exact?}],
    //   ignore: [token ids], side, lend: [user ids], flags} -> {tokens: [{id, name, x, y}], name, short} | {error}
    if (lc(a.op) === "owned") return JSON.stringify({ names: await ownedSheets([].concat(a.names ?? [])) });
    const scene = game.scenes.get(a.sceneId);
    if (!scene) return JSON.stringify({ error: "no such scene" });
    if (lc(a.op) === "spots") {
      const eng = await placer(scene, recOf(await catalogue(), scene));
      return JSON.stringify({ points: eng.nearestFree(a.at, Math.max(1, Math.min(60, Math.trunc(Number(a.n) || 1))), Math.max(1, Number(a.size) || 1), { maxSq: 24, ignore: new Set([].concat(a.ignore ?? [])) }).map(p => ({ x: p.x, y: p.y })) });
    }
    const got = await castActor(String(a.creature ?? ""));
    if (got.error) return JSON.stringify({ error: got.error.replace(/: not found, nothing placed\./, " has no owned sheet.") });
    const changed = a.sheet ? await changedSheet(got.actor, a.sheet) : got;
    if (changed.error) return JSON.stringify({ error: changed.error });
    const actor = changed.actor, gs = dims(scene).size, size = Math.max(1, Number(actor.prototypeToken?.width ?? 1));
    if (lc(a.op) === "sheet") return JSON.stringify({ actorId: actor.id, name: actor.name, missing: changed.missing ?? [] });
    const eng = await placer(scene, recOf(await catalogue(), scene)), ignore = new Set([].concat(a.ignore ?? []));
    const n = Math.max(1, Math.min(60, Math.trunc(Number(a.n) || 1)));
    const stoodOn = p => scene.tokens.some(t => !ignore.has(t.id) && !t.hidden && Math.abs(t.x + (t.width ?? 1) * gs / 2 - p.x) < (size + (t.width ?? 1)) * gs / 2 - 1 && Math.abs(t.y + (t.height ?? 1) * gs / 2 - p.y) < (size + (t.height ?? 1)) * gs / 2 - 1);
    let pts = [];
    if (Array.isArray(a.points)) {
      for (const p of a.points.slice(0, 60)) {
        // a body rises exactly where its own token lay (exact), unless somebody stands there; the rest on the nearest free square
        const q = p.exact && !stoodOn(p) && !pts.some(o => Math.abs(o.x - p.x) < gs * size - 1 && Math.abs(o.y - p.y) < gs * size - 1) ? { x: p.x, y: p.y } : eng.nearestFree(p, 1, size, { maxSq: 12, ignore, taken: pts })[0];
        if (q) pts.push({ ...q, as: p.name ?? null, key: p.key ?? null });
      }
    } else pts = eng.nearestFree(a.at, n, size, { maxSq: 24, ignore });
    if (!pts.length) return JSON.stringify({ error: "no free square there", name: actor.name });
    const own = a.sheet?.name ?? actor.prototypeToken?.name ?? actor.name, base = String(a.label ?? own);
    const existing = scene.tokens.filter(t => lc(t.name).startsWith(lc(base))).length, numbered = pts.length > 1 || existing > 0;
    const names = pts.map((p, i) => p.as ?? (numbered ? `${base} ${existing + i + 1}` : base));
    let plain = null;
    try { plain = await globalThis.MalusLooks?.castPlain?.(scene, actor, names, { linked: false }) ?? null; } catch (e) { plain = null; }
    const lend = [].concat(a.lend ?? []).filter(id => game.users.get(id));
    const made = await placeTokens(scene, actor, pts, {
      all: { hidden: false, disposition: Number(a.side ?? -1), actorLink: false, displayName: HOVER,
        ...(lend.length ? { delta: { ownership: { default: 0, ...Object.fromEntries(lend.map(id => [id, 3])) } } } : {}) },
      each: i => ({ name: names[i], ...(plain?.[i]?.img ? { texture: { src: plain[i].img } } : {}),
        flags: { ...(a.flags ?? {}), ...(plain?.[i]?.img ? { world: { malusPlain: { was: { img: actor.prototypeToken?.texture?.src ?? null }, at: Date.now() } } } : {}) } }) });
    // a trait the spell put on may have raised their Wounds (a Swarm has five times as many): they come with all of them
    await Promise.all(made.map(t => { const w = t.actor?.system?.status?.wounds; return w?.max > 0 && w.value !== w.max ? t.actor.update({ "system.status.wounds.value": w.max }) : null; }));
    const at = t => { const i = names.indexOf(t.name); return pts[i] ?? { x: t.x + t.width * gs / 2, y: t.y + t.height * gs / 2 }; };
    return JSON.stringify({ name: own, actorId: actor.id, missing: changed.missing ?? [], short: Math.max(0, (Array.isArray(a.points) ? a.points.length : n) - made.length),
      tokens: made.map(t => ({ id: t.id, name: t.name, x: Math.round(at(t).x), y: Math.round(at(t).y), key: at(t).key ?? null })) });
  }

  case "check": {
    // every token on a wall, on furniture, on another token, off the map or walled in, and every prop across a wall
    // or under a token (token placement, 2026-11-26). fix moves only NPC tokens; a player's token is only listed.
    const cat = await catalogue();
    if (a.all === true) {
      const lines = [];
      for (const sc of game.scenes.filter(x => inSpace(x) && x.tokens.size && !isMapScene(x))) {
        try {
          const e = await placer(sc, recOf(cat, sc)), f = e.findings();
          lines.push(`${sc.name}: ${f.length ? f.map(x => findingLine(e, x)).join("; ") : "clean"}${e.marked ? "" : " (not marked)"}`);
        } catch (err) { lines.push(`${sc.name}: not checked (${err.message})`); }
      }
      return `Every ${SPACE} scene with tokens (nothing moved):\n${lines.join("\n") || "none"}`;
    }
    const scene = sceneFor(a.place);
    if (!scene) return "check: no scene";
    const eng = await placer(scene, recOf(cat, scene));
    const found = eng.findings();
    const head = `"${scene.name}"${eng.marked ? "" : " (this map is not marked: furniture is not known)"}`;
    if (!found.length) return `${head}: nothing in a wrong place.`;
    const lines = found.map(f => findingLine(eng, f));
    if (!a.fix) return `${head}: ${found.length} in a wrong place:\n${lines.join("\n")}\ncheck {fix: true} moves the Scene Maker's own NPC tokens; fix: ["<name>"] moves one it did not place.`;
    const res = eng.fix({ names: Array.isArray(a.fix) ? a.fix.map(String) : (typeof a.fix === "string" ? [a.fix] : undefined) });
    const gs = dims(scene).size;
    for (const m of res.moved) { const t = scene.tokens.get(m.id); if (t) await putToken(scene, t, Math.round(m.to.x - t.width * gs / 2), Math.round(m.to.y - t.height * gs / 2)); }
    const props = found.filter(f => f.prop);
    return `${head}:\n` + [
      res.moved.length ? `Moved: ${res.moved.map(m => `${m.name} (${m.why.join(", ")}) to ${m.words}`).join("; ")}.` : "Nothing moved.",
      res.left.length ? `Left as they are: ${res.left.map(x => `${x.name} (${x.why.join(", ")}): ${x.reason}`).join("; ")}.` : "",
      props.length ? `Props: ${props.map(f => findingLine(eng, f)).join("; ")} (dress puts a new one right; an old one is moved by hand or rebuild).` : ""
    ].filter(Boolean).join("\n");
  }

  case "where": {
    const scene = sceneFor(a.place);
    if (!scene) return "where: no scene";
    const cat = await catalogue(), rec = recOf(cat, scene);
    const d = dims(scene), per = (scene.grid.distance || 2) / d.size;
    const yd = p => `[${Math.round((p.x - d.sceneX) * per)}, ${Math.round((p.y - d.sceneY) * per)}]`;
    // a tied token says what the party believes of it: "Hooded man (stranger; card rolf-brandt)". The DM's eyes only.
    const look = t => { try { const s = globalThis.MalusLooks?.stateOf?.(t); return s ? ` (${s})` : ""; } catch (e) { return ""; } };
    // walls only, as the In view block: a token no PC could see says so (issue #25, the fourth PC step, 2026-11-21)
    const eyes = globalThis.DMHelperWatch, mid = t => ({ x: t.x + t.width * d.size / 2, y: t.y + t.height * d.size / 2 });
    const pcs = typeof eyes?.isPC === "function" && typeof eyes?.clearSight === "function"
      ? scene.tokens.filter(t => eyes.isPC(t.actor)).map(mid) : [];
    const unseen = t => !t.hidden && pcs.length > 0 && !eyes.isPC(t.actor) && !pcs.some(p => eyes.clearSight(scene, p, mid(t)));
    // where each token stands in words, what each spot has free, and what is in a wrong place (token placement, 2026-11-26)
    let eng = null;
    try { eng = await placer(scene, rec); } catch (e) { eng = null; }
    // tokens that went out (NPC movement, #24) are left out and counted in one line
    const isGone = t => !!t.flags?.world?.malusState?.gone, goneOnes = scene.tokens.filter(isGone);
    const toks = scene.tokens.filter(t => !isGone(t)).map(t => `${t.name}${look(t)}${t.hidden ? " (hidden)" : unseen(t) ? " (out of every PC's sight)" : ""}: ${eng ? `${eng.describe(mid(t))} ` : ""}${yd(mid(t))}`);
    const spotList = eng ? eng.spots().map(sp => `${sp.name} ${yd(sp.at)}${sp.kind ? ` (${sp.kind}; ${Math.max(0, eng.capacity(sp) - eng.occupants(sp))} of ${eng.capacity(sp)} free)` : ""}`)
      : (rec?.spots ?? []).map(w => `${w.name} ${yd(fromImage(scene, w.at))}`);
    const rooms = eng ? eng.rooms().filter(r => r.named).map(r => r.name) : [];
    const areas = (marksOf(scene, rec)?.areas ?? []).map(x => x.name).filter((x, i, l) => l.indexOf(x) === i);
    const found = eng ? eng.findings() : [];
    return `"${scene.name}": ${Math.round(d.sceneWidth * per)} × ${Math.round(d.sceneHeight * per)} yards` + (rec ? ` (${rec.id}: ${rec.says})` : "") +
      `\nWays in: ${(rec?.ways_in ?? []).map(w => `${w.name} ${yd(fromImage(scene, w.at))}`).join(", ") || "edges (north, south, east, west)"}` +
      (rooms.length ? `\nRooms: ${rooms.join(", ")}` : "") + (areas.length ? `\nAreas: ${areas.join(", ")}` : "") +
      `\nSpots: ${spotList.join(", ") || "-"}` +
      (eng?.doors().some(x => x.named) ? `\nNamed doors: ${eng.doors().filter(x => x.named).map(x => `${x.name} (${["closed", "open", "locked"][x.ds] ?? "?"})`).join(", ")}` : "") +
      `\nTokens (yards from top-left): ${toks.join("; ") || "none"}` +
      (goneOnes.length ? `\nGone out (hidden, kept; cast brings one back): ${goneOnes.length} (${goneOnes.map(t => t.name).join(", ")})` : "") +
      (eng && !eng.marked ? "\nThis map is not marked: furniture is not known." : "") +
      (found.length ? `\nIn a wrong place (check {fix: true} moves the Scene Maker's own): ${found.map(f => findingLine(eng, f)).join("; ")}` : "");
  }

  case "places": {
    const mine = game.scenes.filter(s => s.getFlag("world", FLAG)?.place && inSpace(s));
    if (!mine.length) return "No places made yet.";
    const day = 86400e3, older = a.older != null ? Number(a.older) : null;
    const rows = mine.map(s => {
      const f = s.getFlag("world", FLAG), last = f.lastOpened ?? f.made;
      return { s, f, last, age: Math.floor((Date.now() - last) / day) };
    }).filter(r => older == null || r.age >= older).sort((p, q) => q.last - p.last);
    return (older != null ? `Places unused for ${older}+ real days (a list for Dustin; nothing is deleted):\n` : "") +
      rows.map(r => `${r.s.name} (${r.f.map}${r.f.floor ? `, ${r.f.floor}` : ""}): ${r.s.tokens.size} tokens, last opened ${r.age} days ago${r.s.active ? ", ACTIVE" : ""}`).join("\n");
  }

  case "catalogue": {
    const cat = await catalogue(), op = lc(a.op ?? "list");
    if (op === "show") {
      const e = entryById(cat, a.id);
      return e ? JSON.stringify(e, null, 1) : `No catalogue entry "${a.id}".`;
    }
    if (op === "scan") {
      const known = new Set(cat.flatMap(e => [e.source, ...Object.values(e.variants ?? {}).flatMap(v => Object.values(v)),
        ...(e.floors ?? []).map(f => f.source), ...Object.values(e.camp ?? {}).flatMap(v => Object.values(v))]).map(s => `${s.pack}.${s.id}`));
      const lines = [];
      for (const pack of game.packs.filter(p => p.documentName === "Scene")) {
        const idx = await pack.getIndex();
        const n = idx.filter(e => !known.has(`${pack.collection}.${e._id}`));
        if (n.length) lines.push(`${pack.collection} (${pack.metadata.label}): ${n.length} not in the catalogue, e.g. ${n.slice(0, 4).map(e => e.name).join("; ")}`);
      }
      const world = game.scenes.filter(s => !s.getFlag("world", FLAG)?.place && !s.getFlag("core", "sourceId")?.includes("Compendium"));
      return (lines.join("\n") || "Every scene pack is catalogued.") + `\nWorld scenes (opened by exact name with open {place}): ${world.length}.`;
    }
    const by = k => cat.filter(e => e.kind === k).map(e => e.id).join(", ");
    return `Battle maps (${cat.filter(e => e.kind === "battle").length}): ${by("battle")}\nRegion maps: ${by("region")}\nTown maps: ${by("town")}`;
  }

  case "journey": {
    const op = lc(a.op ?? "show");
    const cat = await catalogue();
    const regions = cat.filter(e => e.kind === "region");
    const T = globalThis.MalusTravel;
    // a stand-alone region map (no fit to the world sheet, e.g. an example barony) opens as before: no tokens, pins only
    const alone = a.map ? regions.find(e => (lc(e.id) === lc(a.map) || lc(e.title) === lc(a.map)) && !e.fit) : null;
    if (!T && !alone) return "The travel maps need the Malus Narrator module in this window: reload Foundry (F5) and try again.";
    if (alone) {
      const journeys = game.scenes.filter(s => mflag(s).journey && inSpace(s) && mflag(s).map === alone.id);
      let scene = journeys[0] ?? null, made = false;
      if (!scene) {
        scene = await makeMapScene(alone, `Journey: ${alone.title}${SANDBOX ? " (Sandbox)" : ""}`, { journey: true });
        if (!scene) return `The map ${alone.id} could not be loaded (pack ${alone.source.pack} missing?).`;
        made = true;
        await keepQuiet(scene, "made by journey");
      }
      if (op === "show") return (await showMap(scene, alone, { ...a, at: null }, made)) + "\nA stand-alone map (tied to no other): no tokens; pins only.";
      if (op === "pin" || op === "where") return await travelOp(scene, alone, op, a);
      return `${alone.id} is a stand-alone map: only show, pin and where work on it.`;
    }
    if (op === "move") return "Players drag their own tokens on the travel maps (Dustin, 2026-11-20). Your hand, only for these: " +
      "set {who, at, why} (where the story has put them), halt {who?, at} (a stop on the way), bring {who, to} (a PC whose player said they go along).";
    if (op === "maps") {
      const ch = await T.loadChain();
      return "Travel maps, widest first: " + [...ch.maps].filter(m => m.kind !== "town").sort((p, q) => (q.kind === "overview") - (p.kind === "overview") || q.span - p.span)
        .map(m => `${m.id} (${m.title}${m.kind === "cut" ? ", a cut of the world sheet" : m.kind === "overview" ? ", the whole world sheet" : ""}${ch.mpp ? `, about ${Math.round(m.span)} miles across` : ""})`).join("; ") +
        (regions.filter(e => !e.fit).length ? `\nStand-alone (tied to no other): ${regions.filter(e => !e.fit).map(e => e.id).join(", ")}.` : "") +
        (ch.errors?.length ? `\nProblems: ${ch.errors.join("; ")}` : "");
    }
    if (op === "where") return await T.where(SPACE);
    if (op === "set") return await T.set(SPACE, { who: a.who ?? "party", at: a.at, why: a.why, map: a.map ?? null });
    if (op === "halt") return await T.halt(SPACE, { who: a.who ?? null, at: a.at });
    if (op === "bring") return await T.bring(SPACE, { who: a.who ?? null, to: a.to ?? "party" });
    if (op === "pin") return await T.pin(SPACE, { name: a.name, at: a.at ?? null, note: a.note ?? null, visited: a.visited === true, map: a.map ?? null });
    if (op === "route") return await T.route(SPACE, { who: a.who ?? null, via: a.via ?? [] });
    if (op === "trail") return await T.trail(SPACE, { clear: a.clear === true, show: a.show === true });
    if (op === "arrive") return (await T.arrive(SPACE, { place: a.place ?? a.name ?? null, note: a.note ?? null })) ??
      "Nothing marked: where the party is isn't set, or no place name is printed here (give place).";
    // the party's own map and what it gets wrong (bad maps #188; malus-narrator/party-map.js)
    if (op === "map" || op === "correct") {
      const PM = globalThis.MalusPartyMap;
      if (!PM) return "The party's map needs the Malus Narrator module in this window: reload Foundry (F5) and try again.";
      return op === "map" ? await PM.setMap(SPACE, { region: a.region ?? null, grade: a.grade ?? null, replace: a.replace === true }) : await PM.correct(SPACE, { place: a.place ?? a.name ?? null });
    }
    if (op !== "show") return "journey ops: show {map?, go?} | where | set {who, at, why, map?} | halt {who?, at} | bring {who, to} | route {who?, via: [towns]} | trail {clear?, show?} | pin {name, at?, note?, visited?, map?} | arrive {place?, note?} | maps | map {region?, grade?, replace?} | correct {place}";
    const r = await T.show(SPACE, { map: a.map ?? null });
    if (r.error === "unset") return `Where the PCs are in the world isn't set yet. Put them where the story has them first: ` +
      `journey {op: "set", who: "party", at: "<a place on the maps>", why: "..."}; or open a map by name: journey {op: "show", map: "${regions.find(e => e.fit)?.id ?? "<id>"}"}.`;
    if (r.error) return r.error;
    const scene = r.scene;
    if (r.made) await keepQuiet(scene, "made by journey");
    await scene.update({ [`flags.world.${FLAG}.lastOpened`]: Date.now() });
    const rec = entryById(cat, r.map.id);
    const says = rec?.says ?? (r.map.kind === "overview" ? "the whole world sheet (a fan map: it shows where places are, nothing more)" : "a cut of the world sheet (a fan map: it shows where places are, nothing more)");
    if (a.go === false) {
      const wrong0 = await globalThis.MalusPartyMap?.describe?.(scene).catch(() => "") ?? "";    // the party's own map (#188)
      return `${r.made ? "Prepared" : "Already prepared"}: "${scene.name}" (scene ${scene.id}). Not shown yet.\n${T.describeScene(scene)}${wrong0 ? `\n${wrong0}` : ""}`;
    }
    if (a.card === true) await dmTools({ action: "card", title: a.title ?? r.map.title, text: a.subtitle ?? "", seconds: 4 });
    await scene.activate();
    const notes = [];
    const mood = (a.mood === null || a.mood === false) ? null : (a.mood ?? (r.made ? rec?.mood : null));
    if (mood) notes.push(`sound: ${String(await dmHelper({ action: "soundscape", op: "set", mood, scene: scene.id })).split("\n")[0]}`);
    const wrong = await globalThis.MalusPartyMap?.describe?.(scene, { tell: true }).catch(() => "") ?? "";    // the party's own map (#188)
    return [`${r.made ? "Made and opened" : "Opened"} "${scene.name}" (scene ${scene.id}): ${says}`, T.describeScene(scene), wrong,
      "Players can open it on their own screen with /map or the panel's Map button.", notes.length ? `Notes: ${notes.join("; ")}` : ""].filter(Boolean).join("\n");
  }

  case "town": {
    const op = lc(a.op ?? "open");
    const name = String(a.place ?? "").trim();
    const cat = await catalogue();
    if (op === "maps") return "Town maps: " + cat.filter(e => e.kind === "town").map(e => `${e.id} (${e.title})`).join("; ") +
      ". A town with no map of its own: open a ready street or market map (find {want: \"town street\"}).";
    if (!name) return "town needs place: the town's name";
    // a book town's own map tied to the travel maps (its catalogue fit has at): the PCs' tokens, dragged by their players
    // (region travel Build 2, R2-3). The same map under another place's name stays as before: pins and the marker only.
    const tiedRec = entryById(cat, a.map ?? name);
    const T = globalThis.MalusTravel;
    if (T && tiedRec?.kind === "town" && Array.isArray(tiedRec.fit?.at)
      && [tiedRec.id, tiedRec.title, ...(tiedRec.aliases ?? [])].some(x => fold(x) === fold(name))) return await townTied(tiedRec, op, a, T);
    let scene = game.scenes.find(s => mflag(s).town && lc(s.name) === lc(name) && inSpace(s)) ?? null, made = false;
    let rec = scene ? recOf(cat, scene) : null;
    if (!scene) {
      rec = entryById(cat, a.map ?? name);
      if (!rec) return `No town map for "${name}". Town maps: ${cat.filter(e => e.kind === "town").map(e => e.id).join(", ")}. Otherwise open a ready street map under the town's name (find, open) or play it in words.`;
      if (rec.kind === "battle") return `${rec.id} is a battle map: use open {place: "${name}", map: "${rec.id}"}.`;
      if (rec.kind === "region") return `${rec.id} is a region map: use journey {op: "show", map: "${rec.id}"}.`;
      scene = await makeMapScene(rec, name, { town: true });
      if (!scene) return `The map ${rec.id} could not be loaded (pack ${rec.source.pack} missing?).`;
      made = true;
      await keepQuiet(scene, "made by town");
    }
    if (op === "open" || op === "show") {
      const shown = await showMap(scene, rec, a, made);
      if (a.go === false) return shown;
      let v = null;
      try { v = await globalThis.MalusTravel?.arrive?.(SPACE, { place: rec?.title ?? name }); } catch (e) { /* travel maps not loaded */ }
      return v ? `${shown}\ntravel maps: ${v}` : shown;
    }
    return (await travelOp(scene, rec, op, a)) ?? "town ops: open {place, map?, at?, go?} | move {place, to} | pin {place, name, at?, note?} | where {place}";
  }

  case "dress": {
    const scene = sceneFor(a.place);
    if (!scene) return "dress: no scene (give place, or open one first)";
    if (isMapScene(scene)) return `"${scene.name}" is a journey or town map: dress is for places.`;
    const op = lc(a.op ?? "add");
    if (op === "douse" || op === "light") {
      const want = a.kind ? lc(a.kind) : null;
      const ls = scene.lights.filter(l => { const f = l.flags?.world?.[FLAG]; return f?.light && (!want || f.kind === want || f.light === want); });
      if (!ls.length) return `No Scene Maker lights${want ? ` for "${want}"` : ""} on "${scene.name}".`;
      await scene.updateEmbeddedDocuments("AmbientLight", ls.map(l => ({ _id: l.id, hidden: op === "douse" })));
      return `${op === "douse" ? "Put out" : "Lit"} ${ls.length} light${ls.length > 1 ? "s" : ""} on "${scene.name}".`;
    }
    const items = [].concat(a.props ?? (a.kind ? [{ kind: a.kind, at: a.at, count: a.count, rot: a.rot, lit: a.lit }] : []));
    if (!items.length) return `dress needs props: [{kind, at?, count?, rot?, lit?}]. Kinds: ${DRESS_KINDS.join(", ")}.`;
    const cat = await catalogue(), lib = await propLibrary();
    let eng = null;
    try { eng = await placer(scene, recOf(cat, scene)); } catch (e) { eng = null; }
    const r = await dressScene(scene, recOf(cat, scene), lib, items, party().length, eng);
    return `On "${scene.name}": ${r.out.join("; ")}. ${r.tiles} pieces, ${r.lights} lights, ${r.walls ? `${r.walls} movement walls` : "no walls"}.`;
  }

  case "make": {
    const name = String(a.place ?? "").trim();
    let text;
    if (name && placeScene(name)) text = `"${placeScene(name).name}" already exists: reopened as it was left (make with a new name for a new place).`;
    else {
      const r = await makePlace(a);
      if (typeof r === "string") return r;
      await keepQuiet(r.scene, "made by make");   // before open places the party
      text = r.text;
    }
    if (a.go === false) return `${text}\nNot shown yet: open {place: "${name}"} when the party gets there.`;
    const opened = await game.macros.getName("Scene Maker").execute({ args: { ...a, action: "open", place: name } });
    return `${text}\n${opened}`;
  }

  case "light": return await carriedLight(a);

  // ---------- token looks (token art for known characters, 2026-11-20): the work is the Malus Narrator module's looks.js ----------
  case "meet":
  case "disguise":
  case "faces": {
    const LK = globalThis.MalusLooks;
    if (!LK) return `${act} needs the Malus Narrator module in this window: reload Foundry (F5) and try again.`;
    const scene = a.place ? sceneFor(a.place) : playersScene();
    if (a.place && !scene) return `${act}: no scene "${a.place}" in the ${SPACE}.`;
    if (act === "faces") return await LK.faces(SPACE, scene, a);
    if (act === "disguise") return await LK.disguise(SPACE, scene, a);
    const op = lc(a.op);
    if (op === "sweep") return await LK.sweep(SPACE, a);
    if (op === "untie") return await LK.untie(SPACE, scene, a);
    if (!a.who) return "meet needs who: the token's name as it reads now (\"Hooded man\"), or its id. " +
      "Then name?, picture? (a key from faces), card? (the card's file name). known: false takes a mistaken meet back. op: \"sweep\" (dry?, undo?) for every map.";
    return await LK.meet(SPACE, scene, a);
  }

  case "door-sounds": {
    // every door that has no sound yet gets one (background sounds #174): on one scene, or with all: true on every scene.
    // Nothing else on a wall changes, and a door that has a sound keeps it. dry: true only counts.
    const list = a.all ? [...game.scenes] : [a.scene ? game.scenes.get(a.scene) ?? game.scenes.getName(a.scene) : game.scenes.active].filter(Boolean);
    if (!list.length) return "door-sounds: no such scene";
    const out = [];
    let n = 0;
    for (const sc of list) {
      const sound = doorSound(kindOfPlace(sc)).doorSound;
      const doors = sc.walls.filter(w => w.door && !w.doorSound);
      if (!doors.length || !sound) continue;
      if (!a.dry) await sc.updateEmbeddedDocuments("Wall", doors.map(w => ({ _id: w.id, doorSound: sound })));
      n += doors.length;
      out.push(`${sc.name}: ${doors.length} (${sound})`);
    }
    if (!Object.keys(globalThis.CONFIG?.Wall?.doorSounds ?? {}).length) return "door-sounds: this Foundry lists no door sounds (CONFIG.Wall.doorSounds)";
    return `door-sounds: ${n} door${n === 1 ? "" : "s"} ${a.dry ? "would get" : "got"} a sound on ${out.length} scene${out.length === 1 ? "" : "s"}${out.length ? `: ${out.join("; ")}` : ""}.`;
  }

  case "spot-sounds": {
    const scene = sceneFor(a.place);
    if (!scene) return "spot-sounds: no such scene";
    const made = await spotSounds(scene);
    if (made == null) return `spot-sounds: not looked at on "${scene.name}": the Malus Narrator's new code or sound-beds.json is not in this window (press F5)`;
    return `spot-sounds: ${made} made on "${scene.name}", ${scene.sounds.filter(s => s.flags?.world?.[FLAG]?.spot).length} there now.`;
  }

  case "theme": {
    const themes = await themesFile();
    const lands = Object.keys(themes.lands ?? {});
    if (!a.land) return `Land now: ${await currentLand(themes)}. Lands: ${lands.join(", ")}.`;
    const land = lc(a.land);
    if (!themes.lands?.[land]) return `No land "${a.land}". Lands: ${lands.join(", ")}.`;
    await (await placesFolder()).setFlag("world", `${FLAG}.land`, land);
    return `Land set to ${land}: every new place uses it until it is changed.`;
  }

  case "build": return await buildPlace(a);

  case "squares": return await squaresPass(a);

  case "unstack": {
    // two tokens never share a square (#106): the narrator module's watcher (stack.js) calls this when a token ends
    // on a taken square by any route, and for its look over a whole map. json: true answers with the plan as JSON.
    const scene = sceneFor(a.place);
    if (!scene) return a.json ? JSON.stringify({ error: "no scene" }) : "unstack: no scene";
    const plan = await unstackScene(scene, a);
    if (a.json) return JSON.stringify({ scene: scene.name, ...plan });
    return plan.skip ? `"${scene.name}": ${plan.skip}, nothing looked at.` : `"${scene.name}": ${unstackWords(plan) || "no two tokens share a square."}`;
  }

  case "marks": {
    // what a fight left on a map and how it ages (battlefields that remember, #189): the module's marks.js keeps the
    // record, ages it when the place is looked at again and words the DM's line; here, the map's side of it.
    //   {op: "lay", sceneId, tiles: [{x, y (its middle, px), width, height, src, tint?, alpha, rotation, mark}]} -> {ids} (for code)
    //   {op?: list | keep | age | clear | clean | door | place, place?, why?, at?, people?}: the DM's word
    const MK = globalThis.MalusMarks;
    if (lc(a.op) === "lay") {
      const sc = game.scenes.get(a.sceneId);
      if (!sc) return JSON.stringify({ error: "no such scene" });
      // above a built map's floor Tiles (build lays its floor as Tiles), under everything that stands above the ground
      const base = Math.max(0, ...sc.tiles.filter(t => !(Number(t.elevation) > 0) && !t.flags?.["malus-narrator"]?.mark).map(t => Number(t.sort) || 0)) + 1;
      const made = await sc.createEmbeddedDocuments("Tile", [].concat(a.tiles ?? []).map((t, i) => L(sc, {
        x: Math.round(TILE_XY_IS_CENTRE ? t.x : t.x - t.width / 2), y: Math.round(TILE_XY_IS_CENTRE ? t.y : t.y - t.height / 2), width: t.width, height: t.height,
        rotation: Number(t.rotation) || 0, alpha: Number(t.alpha ?? 1), texture: { src: t.src, ...(t.tint ? { tint: t.tint } : {}) }, locked: true, hidden: false, sort: base + i,
        flags: { "malus-narrator": { mark: t.mark ?? true } } })));
      return JSON.stringify({ ids: made.map(t => t.id) });
    }
    if (!MK?.action) return "marks: not loaded (the Malus Narrator module's marks.js). Reload the window (F5) after a deploy.";
    const { scene, error } = findScene(a.place ?? a.scene ?? null);
    if (error) return error;
    if (!scene) return "marks: no map is up (give place: its name)";
    const more = {};
    if (lc(a.op) === "door") {
      if (a.at == null) return 'marks {op: "door"} needs at: the door\'s label, a spot, {near: "<token>"} or [x, y] yards.';
      const mid = w => ({ x: (w.c[0] + w.c[2]) / 2, y: (w.c[1] + w.c[3]) / 2 }), doors = scene.walls.filter(w => w.door);
      const label = w => lc(w.flags?.world?.dmHelperName), want = typeof a.at === "string" ? lc(a.at) : null;
      let door = want ? doors.find(w => w.id === a.at || label(w) === want) ?? doors.find(w => label(w) && label(w).includes(want)) : null, name = door ? (door.flags?.world?.dmHelperName ?? "the door") : null;
      if (!door) {
        const way = namedPoint(scene, recOf(await catalogue(), scene), a.at);
        if (!way) return `No door, spot or token "${typeof a.at === "string" ? a.at : JSON.stringify(a.at)}" on "${scene.name}". where {} lists them.`;
        const reach = dims(scene).size * 3, by = doors.map(w => ({ w, d: Math.hypot(mid(w).x - way.p.x, mid(w).y - way.p.y) })).sort((x, y) => x.d - y.d)[0];
        door = by && by.d <= reach ? by.w : null;
        more.point = door ? mid(door) : way.p; name = way.name;
      } else more.point = mid(door);
      more.name = name;
      // a broken door no longer shuts: it stands open and unlocked (a secret door is left as it is)
      if (door && door.door === 1 && door.ds !== 1) { try { await door.update({ ds: 1 }); more.opened = true; } catch (e) { /* the mark is still laid */ } }
    }
    return String(await MK.action({ op: a.op ?? "list", why: a.why, people: a.people, sceneId: scene.id, ...more }));
  }

  case "rebuild": {
    const out = await rebuildMap(a);
    // a travel map rebuilt keeps its PCs' tokens, pins and legs: they live in the travel state (region travel, 2026-11-20)
    const T = globalThis.MalusTravel, { scene } = findScene(a.scene ?? a.place ?? null);
    if (T && scene && T.isTravel(scene) && lc(a.op) !== "list" && a.keep !== true) { try { await T.sync(scene); } catch (e) { /* the rebuild still stands */ } }
    // the people put back wear what the party knows of them again (token looks, 2026-11-20; the sync would within seconds)
    if (scene && globalThis.MalusLooks && lc(a.op) !== "list" && a.keep !== true) { try { await globalThis.MalusLooks.dressScene(scene, {}); } catch (e) { /* the sync does it */ } }
    // someone put back on a square a player's token now stands on steps aside (#106)
    if (scene && /^Rebuilt /.test(String(out)) && a.undo !== true) {
      try {
        const plan = globalThis.MalusStack?.look ? await globalThis.MalusStack.look(scene, { why: "a map rebuild" }) : await unstackScene(scene);
        const words = plan && !plan.skip ? unstackWords(plan) : "";
        if (words) return `${out}\n${words}`;
      } catch (e) { console.warn("Malus Scene Maker | rebuild: stacks not looked at", e); }
    }
    return out;
  }

  default:
    return "actions: find {want, indoor?} | open {place, map?, floor?, way_in?, at?, time?, season?, weather?, mood?, without?, bring?, go?, camp?} | " +
      "cast {place?, who: [{name, count?, role?, at?, of?, hidden?, side?, together?, pack?, label?, as?, card?, picture?, face?: hidden, known?}]} | reveal {who, hidden?, place?} | where {place?} | " +
      "move {place?, who, to?, role?, force?} (NPCs only) | spot {place?, name, at, kind?, cap?} | spot {op: forget, name} | point {at, sceneId?} (one place as px, for code) | check {place?, fix?: true | [names], all?} | " +
      "meet {who, name?, picture?, card?, place?, known?} | meet {op: sweep, dry?, undo?} | meet {op: untie, who} | disguise {who, as, face?, picture?} | faces {want?, who?} | " +
      "places {older?} | catalogue {op: list|show|scan, id?} | journey {op: show|where|set|halt|bring|pin|arrive|maps, map?, who?, at?, to?, why?, name?, note?, visited?} | " +
      "town {place, map?, op?: open|move|pin|where, at?, to?, name?, note?} | dress {place?, props: [{kind, at?, count?, rot?, lit?}], op?: add|douse|light} | " +
      "build {place, kind: room|yard, rooms?, w?, h?, buildings?, ground?, props?} (ahead of time or in a break only) | " +
      "make {place, kind: cave|tunnel|dungeon|crypt|sewer|mine|village|farm|camp|clearing|road|riverbank|ruin|plains|hills|pass|mountainside|wastes, by?, purpose?, folk?, rooms?: [name | {name, use?, off?, side?, size?, locked?, secret?}], only?, size?, state?, age?: decades|centuries|millennia|<years>, where?: <a range or a place>, now?: <maker>|nobody, features?: [collapse | no collapse], land?, season?: summer|winter, lit?, go?} | " +
      "light {who, source: candle|lantern|storm lantern|torch|davrich lamp|spell|none, low?, aimed?, shut?, minutes?, as?} | light {who, refill: true, from?} | light {who, down: true} | light {who, pick: true} | light {op: list} | theme {land?} | " +
      "unstack {place?, arrived?, showing?, keep?, json?} (clears two tokens on one square: an NPC steps aside, never a PC) | rebuild {scene?, party?: start, keep?, scenes?, undo?, full?, op?: list} | marks {op?: list | keep | age | clear | clean | door | place, place?, why?, at?, people?} (what a fight left on a map) | squares {dry?, undo?, scene?, also?, skip?} (the PC step's, once, after a world backup: not for play)";
}
