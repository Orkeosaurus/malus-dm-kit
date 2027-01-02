// Malus Narrator: the table hand's hands in Foundry (2026-11-21, brief project-files/briefs/haiku-small-jobs.md, #34).
// The bridge's table hand (panel\table_hand.py: a fresh Haiku call with no tools, public table text only) names the
// score's mood after each DM reply and notices when the party is told the name of someone on the map. The bridge
// cannot run a macro, so on the table GM's client only this file:
//   - takes the chores waiting (GET /chores?wait=25&who=<this page>: the bridge holds the request until a chore
//     comes, and hand.js asks again at once, so the table GM's window gets a chore the moment it comes even when the
//     browser keeps it in the background, where its timers may run once a minute; #35 PC step, 2026-11-22; a
//     reloaded page's old ask takes nothing) and runs each through the same macro entry the DM uses:
//     YouTube Music {action: "score", cue | foe | end, by: "hand"} (score.js keeps the helper's rules) and
//     Scene Maker {action: "meet", who, name} (the token-art engine, looks.js); then posts each answer back
//     (POST /chores-done). A chore the bridge held for more than a minute never comes: late music is worse than none;
//   - every 5 s (and after each answer to GET /chores, should the browser slow the 5 s timer), and soon after a token
//     changes, tells the bridge who is on the players' map by the name the players can read (no hidden token, no
//     player's token) and what the score plays (POST /hand-state).
// The gatekeeper (2026-11-21, brief project-files/briefs/haiku-gatekeeper.md, #35; panel\gate.py) adds two chores:
//   - post: an answer from the how-to sheet, posted in the chat for everyone from "Table help" (a small out-of-character
//     line, flagged world.malusDM with kind "help", so the chat forward never sends it back to the DM);
//   - request: one entry of dm-kit/hand/requests.json (music next, louder, quieter, want, fit, stop; sheet purse,
//     wounds, fortune), run here and confirmed in one "Table help" line. Music only for the table's own logins (GM
//     logins and the players of the PC played from the GM window, checked again here; or an id in hand-config.json),
//     a sheet read only for the asker's own character. An answer that starts "failed:" posts nothing: the bridge
//     hands the line to the DM. Nothing here moves, speaks, rolls or decides for a character or changes a sheet.
// /hand-state also says who plays which PC and which logins are the table's own (users), and whose turn it is.
// In a fight it carries the tracker too (fight: round, whose turn, a player's or not, who comes next; turn-check.js,
// #141): the bridge puts it on the DM's prompt. A turn that changes is sent within a second, and before anything code
// tells the DM (MalusHand.flush).
// Do lines (2026-11-25, brief project-files/briefs/do-lines.md, #56; panel\do_lines.py) add two chores:
//   - do: the DM's "> Do:" lines of one piece of a reply, run in order by do.js; the answer is their results as a JSON
//     list ("ok", "ok: <fact>", "failed: <why>", "refused: <why>"). A do chore lives 5 minutes at the bridge;
//   - state: the DM Helper's status (space: "sandbox" for the sandbox), handed to the DM at set moments.
// Players see only the "Table help" lines. Campaign-neutral: no scene, actor or plot name in this file.
import { setTimeout, clearTimeout, setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, onStart, busy as holds } from "./table.js";   // which window acts as the table (#135)
import { sceneSpace, modeOfSpace } from "./space.js";
import { pcOf, ownSeat, sandboxPCOf, isPC, isLent } from "./party.js";
import { skips } from "./group-turn.js";   // a spell's creatures act on one turn (#176)
import { runLines } from "./do.js";
import { isFight } from "./rounds-engine.js";   // the round counter (#75 Build 2) is no fight
import { playersAt } from "./hands.js";
import { factsOf, report } from "./turn-check.js";
import { rows as darkRows } from "./dark-voice.js";   // the PCs something may whisper to (#187)
export const BUILD = "table hand 2027-01-02, the reply whose fight lines are played #234, who something may whisper to #187, what an Oops! costs on the tracker line #199, a summoned group's one turn #176, the tracker with its state, and who has acted #141 #173";   // the PC test reads it: a window not reloaded since the push has none
const BRIDGE = "http://127.0.0.1:30777";
const PAGE = Math.random().toString(36).slice(2, 10);   // this page load, for the bridge's held ask (Chores.take who)
const READABLE = new Set([30, 50]);     // CONST.TOKEN_DISPLAY_MODES HOVER and ALWAYS: players can read the name
const lc = (s) => String(s ?? "").trim().toLowerCase();

// ---------- pure parts (tools/test/hand.test.mjs) ----------
export const CHORE_WAIT = 25;          // s the bridge may hold GET /chores (table_hand.CHORE_WAIT_MAX)
// How long to wait before asking for chores again, after r: {n, waited, ms} (an answer), {busy}, {error}, or null (not
// the table GM's window). At once after a held request; never a hot loop on a bridge that answers at once.
export function pollDelay(r) {
  if (!r || r.error) return 5000;
  if (r.busy) return 2000;
  if (r.n > 0) return 0;
  return r.waited && r.ms >= 1000 ? 0 : 2000;
}
// The scene most of the players are looking at, else the active one.
export function playersScene(users, scenes) {
  const n = {};
  for (const u of users ?? []) if (u.active && !u.isGM && u.viewedScene) n[u.viewedScene] = (n[u.viewedScene] ?? 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  return (best && scenes.get(best)) || scenes.active || null;
}
// The NPC tokens the players can see and read the name of: [{id, name}].
export function visibleNPCs(scene, isPlayerToken) {
  const out = [];
  for (const t of scene?.tokens ?? []) {
    if (t.hidden || isPlayerToken(t) || !READABLE.has(Number(t.displayName)) || !String(t.name ?? "").trim()) continue;
    out.push({ id: t.id, name: String(t.name).trim() });
  }
  return out;
}
// The token a meet chore means: its id if that token still has the name the helper saw, else the one token of
// that name; null when there is none or more than one.
export function tokenFor(scene, args, isPlayerToken) {
  const list = visibleNPCs(scene, isPlayerToken);
  const byId = list.find((t) => t.id === args?.id && lc(t.name) === lc(args?.who));
  if (byId) return byId;
  const named = list.filter((t) => lc(t.name) === lc(args?.who));
  return named.length === 1 ? named[0] : null;
}
// One chore. env: {scene, isPlayerToken, macro(name) -> {execute}, soundscape?: {handle}}. Returns the answer in words.
export async function runChore(ch, env) {
  const a = ch?.args ?? {};
  const space = ch?.mode === "tutorial" ? "sandbox" : "campaign";
  if (ch?.kind === "score") {
    const args = { action: "score", ...(a.cue ? { cue: a.cue } : a.foe ? { foe: a.foe } : a.end ? { end: true } : {}), by: "hand" };
    if (Object.keys(args).length < 3) return "skipped: the chore names no music";
    const m = env.macro("YouTube Music");
    if (m) return String((await m.execute({ args, ...args })) ?? "");
    if (env.soundscape?.handle) { const { action, ...rest } = args; return String((await env.soundscape.handle({ op: action, ...rest })) ?? ""); }
    return "skipped: no YouTube Music macro and no soundscape in this window";
  }
  if (ch?.kind === "meet") {
    const scene = env.scene;
    if (!scene || sceneSpace(scene) !== space) return "skipped: the players' map is not in this chore's space now";
    const t = tokenFor(scene, a, env.isPlayerToken);
    if (!t) return `skipped: no single readable NPC token "${a.who}" on "${scene.name}"`;
    if (lc(t.name) === lc(a.name)) return `skipped: "${t.name}" already shows that name`;
    const m = env.macro("Scene Maker");
    if (!m) return "skipped: no Scene Maker macro";
    const args = { action: "meet", who: t.id, name: String(a.name ?? "").trim(), space };
    return String((await m.execute({ args, ...args })) ?? "");
  }
  if (ch?.kind === "post") {
    const text = String(a.text ?? "").trim();
    if (!text) return "failed: nothing to post";
    await env.post(helpMessage(text, a.to, a.whisper));   // whisper: user ids (the roll desk's unasked roll: that player)
    return "posted";
  }
  if (ch?.kind === "request") return runRequest(ch, env);
  if (ch?.kind === "do") {
    const res = JSON.stringify(await runLines(Array.isArray(a.lines) ? a.lines : [], { ...env, mode: ch.mode }));
    // the reply's moves and NPC states are done: an "> Attack:" or "> Combat:" of the same reply may go (npc.js ran, #24)
    if (a.seq !== undefined && a.seq !== null) { try { globalThis.MalusNPC?.markRan?.(a.seq); } catch {} }
    return res;
  }
  if (ch?.kind === "state") {
    const m = env.macro("DM Helper");
    if (!m) return "failed: no DM Helper macro";
    const args = { action: "status", ...(space === "sandbox" ? { space } : {}) };
    return String((await m.execute({ args, ...args })) ?? "");
  }
  return `skipped: no such chore "${ch?.kind}"`;
}

// ---------- the gatekeeper's requests (requests.json) ----------
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const helpCard = (text, to) => `<div class="malus-help">${to ? `<span class="mh-to">${esc(to)}:</span> ` : ""}${esc(text)}</div>`;
const OOC = 1;                       // CONST.CHAT_MESSAGE_STYLES.OOC in Foundry 12 to 14
export const helpMessage = (text, to, whisper) => ({ speaker: { alias: "Table help" }, content: helpCard(text, to), style: OOC,
  flags: { world: { malusDM: true, kind: "help" } },
  ...(Array.isArray(whisper) && whisper.filter(Boolean).length ? { whisper: whisper.filter(Boolean).map(String) } : {}) });
export const VOLUME_MAX = 60, VOLUME_MIN = 10, VOLUME_STEP = 10;   // the narrator must stay clear of the music

// What the Rule Zero check knows a character by besides its name ("the dwarf", "the student"; #127): off the sheet.
export function speciesAndCareer(actor) {
  const careers = [...(actor?.items ?? [])].filter((i) => i.type === "career");
  return { species: actor?.system?.details?.species?.value || null,
    career: (careers.find((i) => i.system?.current?.value) ?? careers.at(-1))?.name ?? null };
}

// The logins hand.js tells the bridge about: {id, name, pc, owner, active, gm, species, career}. owner: a GM login, or the
// owner's seat (own(user): party.js ownSeat). playedBy(user): the character whose sheet they play from here (the sandbox's
// copy, or a guided tutorial's claimed one).
export function userList(users, pcFor, own, playedBy = pcFor) {
  // active: logged in now; gm: a GM login (gather.py: the players' lines the DM may wait for; issue #57)
  return [...(users ?? [])].map((u) => ({ id: u.id, name: u.name, pc: pcFor(u)?.name ?? null, owner: !!u.isGM || !!own?.(u),
    active: !!u.active, gm: !!u.isGM, ...speciesAndCareer(playedBy(u)) }));
}

const nowPlaying = (r) => /now "([^"]+)"/.exec(r)?.[1] ?? /^layer 1: (.+)$/.exec(r)?.[1] ?? null;
const first = (name) => String(name ?? "").replace(/\s*\(Tutorial\)\s*$/, "").split(/\s+/)[0];

async function runRequest(ch, env) {
  const a = ch?.args ?? {};
  const say = async (line) => { await env.post?.(helpMessage(line, a.who)); return line; };
  const req = String(a.request ?? "");
  // who may ask comes with the chore (requests.json "who", checked by the bridge too); an older bridge sends none
  const owners = a.may ? a.may === "owners" : req.startsWith("music ");
  if (owners) {
    const user = env.user?.(a.user_id);
    if (a.owner !== "config" && !(user && env.owner?.(user))) return `failed: only the table's own login may ask for "${req}"`;
  }
  if (req.startsWith("music ")) {
    const m = env.macro?.("YouTube Music");
    if (!m) return "failed: no YouTube Music macro";
    const run = async (args) => String((await m.execute({ args, ...args })) ?? "");
    const bad = (r) => /^(GM only|Foundry Tube|FAILED|the Malus Narrator module)/i.test(r);
    if (req === "music next") {
      let r = await run({ action: "score", next: true });
      if (/no score music is playing/i.test(r)) r = await run({ action: "next", layer: 1 });
      if (bad(r)) return `failed: ${r}`;
      const t = nowPlaying(r);
      return say(t && t !== "nothing" ? `Skipped. Now playing "${t}".` : "Skipped, but nothing is queued after it.");
    }
    if (req === "music louder" || req === "music quieter") {
      const cur = Number(env.volume?.() ?? 30);
      const v = req === "music louder" ? Math.min(VOLUME_MAX, cur + VOLUME_STEP) : Math.max(VOLUME_MIN, Math.min(cur, VOLUME_MAX + VOLUME_STEP) - VOLUME_STEP);
      if (req === "music louder" && v <= cur) return say(`The music is as loud as Table help sets it (${VOLUME_MAX}).`);
      if (req === "music quieter" && v >= cur) return say(`The music is as quiet as Table help sets it (${VOLUME_MIN}).`);
      const r = await run({ action: "volume", value: v, layer: 1 });
      if (bad(r)) return `failed: ${r}`;
      return say(`Music ${req === "music louder" ? "louder" : "quieter"} (volume ${v}).`);
    }
    if (req === "music want") {
      const kind = String(a.arg ?? "").trim();
      if (!kind) return "failed: no kind of music named";
      const r = await run({ action: "score", want: kind });
      if (bad(r) || /^sound is locked/i.test(r)) return `failed: ${r}`;
      if (/^nothing in the music library fits/i.test(r)) return say(`No music in the library fits "${kind}".`);
      const t = nowPlaying(r);
      return say(`Now playing "${t ?? kind}" (${kind}).`);
    }
    if (req === "music fit") {
      // the score back on, and the music for where the table is now: a fight's, else this scene's own (score.js fit)
      const r = await run({ action: "score", fit: true });
      if (bad(r) || /^sound is locked/i.test(r)) return `failed: ${r}`;
      const t = nowPlaying(r);
      return say(t ? `The music follows the scene again: "${t}".` : "The music follows the scene again.");
    }
    if (req === "music stop") {
      const r = await run({ action: "stop", layer: 1 });
      if (bad(r)) return `failed: ${r}`;
      return say("Music stopped.");
    }
  }
  if (req.startsWith("sheet ")) {
    const actor = env.actorFor?.(a.user_id, ch?.mode);
    if (!actor) return "failed: the asker plays no character here";
    const st = actor.system?.status ?? {};
    const who = first(actor.name);
    if (req === "sheet wounds") return say(`${who} has ${st.wounds?.value ?? "?"} of ${st.wounds?.max ?? "?"} Wounds.`);
    if (req === "sheet fortune") return say(`${who} has ${st.fortune?.value ?? 0} Fortune and ${st.fate?.value ?? 0} Fate.`);
    if (req === "sheet purse") {
      const coins = [...(actor.items ?? [])].filter((i) => i.type === "money" && Number(i.system?.quantity?.value) > 0)
        .map((i) => `${Number(i.system.quantity.value)} ${i.name}`);
      return say(coins.length ? `${who} carries ${coins.join(", ")}.` : `${who} carries no money.`);
    }
  }
  return `failed: no such request "${req}"`;
}

// ---------- on the table GM's client ----------
function isPlayerToken(t) {
  const f = globalThis.MalusLooks?.isPlayerToken;
  if (f) return f(t);
  const x = t?.actorId ? game.actors.get(t.actorId) : null;
  return !!x && !x.getFlag?.("world", "fallen") && (x.type === "character" || x.hasPlayerOwner);
}
async function scoreNow() {
  try {
    const SC = (await import("./soundscape.js")).score?.();
    const c = SC?.S?.cur;
    return { cue: c?.cue ?? null, level: c?.level ?? null, by: c?.by ?? null, hold: SC?.S?.hold ?? null };
  } catch { return {}; }
}
const post = (path, body, more) => fetch(BRIDGE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), ...more });

// One report at a time, in order: a later one never lands before an older one. done(): what is on its way is there, or
// `wait` ms are over (a bridge that hangs holds up no line to the DM).
export function inOrder(send, wait = 1500) {
  let last = null;
  return {
    run() {
      const mine = Promise.resolve(last).then(send).finally(() => { if (last === mine) last = null; });
      return (last = mine);
    },
    done: () => last && Promise.race([last, new Promise((r) => setTimeout(r, wait))]),
  };
}
let stateSent = 0, stateTimer = null;
const reports = inOrder(reportState);
function sendState() {
  if (stateTimer) clearTimeout(stateTimer);
  stateTimer = null;
  return reports.run();
}
async function reportState() {
  if (!game.user.isGM || !tableGM()) return;
  const scene = playersScene(game.users, game.scenes);
  if (!scene) return;
  try {
    const c = isFight(game.combat) ? game.combat.combatant : null;
    const on = game.combats?.find?.((x) => x.scene?.id === scene.id && x.started && isFight(x));   // the fight on the players' map
    await post("/hand-state", { mode: modeOfSpace(sceneSpace(scene)), scene: scene.name,
      tokens: visibleNPCs(scene, isPlayerToken), score: await scoreNow(),
      users: userList(game.users, (u) => pcOf(u), ownSeat,
        modeOfSpace(sceneSpace(scene)) === "tutorial" ? (u) => sandboxPCOf(u) : undefined), turn: c && !c.hidden ? first(c.name) : null,
      fight: on ? report(factsOf(on, { isPC: (a) => isPC(a) || isLent(a), playersAt, skips, acted: (id) => !!globalThis.MalusFight?.hasActed?.(on, id) })) : null,
      played: globalThis.MalusFight?.played?.(modeOfSpace(sceneSpace(scene))) ?? null,   // the reply the DM's fight lines are played up to (#234)
      dark: darkRows(modeOfSpace(sceneSpace(scene))) }, { signal: AbortSignal.timeout(10000) });
    stateSent = Date.now();
  } catch { /* bridge not running: next time */ }
}
const stateSoon = () => { if (!stateTimer) stateTimer = setTimeout(sendState, 800); };
const flush = async () => { if (stateTimer) sendState(); await reports.done(); };   // a change not sent yet, or on its way, is there first
const stateStale = () => Date.now() - stateSent > 5000;

let busy = false, running = false;   // running: a chore is being done, not only asked for
// One ask for chores (held by the bridge up to `wait` s while none waits), and the run of what came.
// Returns what pollDelay reads.
async function chores(wait) {
  if (!game.user.isGM || !tableGM()) return null;
  if (busy) return { busy: true };
  busy = true;
  const t0 = Date.now();
  let out = { n: 0, ms: 0 };
  try {
    const r = await fetch(`${BRIDGE}/chores?wait=${wait}&who=${PAGE}`, { cache: "no-store" });
    const body = r.ok ? await r.json() : {};
    const list = body.chores ?? [];
    out = { n: list.length, waited: !!body.waited, ms: Date.now() - t0 };
    if (list.length) {
      const env = { scene: playersScene(game.users, game.scenes), isPlayerToken, macro: (n) => game.macros.getName(n),
        soundscape: globalThis.MalusSoundscape, post: (m) => ChatMessage.create(m), user: (id) => game.users.get(id),
        owner: (u) => u.isGM || ownSeat(u),
        volume: () => globalThis.tubeApp?.tabVolumes?.[0] ?? 30,
        actorFor: (id, mode) => { const u = game.users.get(id); return mode === "tutorial" ? sandboxPCOf(u) : pcOf(u); },
        // do lines (do.js)
        actors: game.actors, scenes: game.scenes, effects: () => game.wfrp4e?.config?.statusEffects ?? [],
        doorLabel: globalThis.DMHelperWatch?.doorLabel, isPC };
      const results = [];
      for (const ch of list) {
        let answer;
        running = true;
        try { answer = await runChore(ch, env); } catch (e) { answer = `error: ${e?.message ?? e}`; } finally { running = false; }
        results.push({ id: ch.id, answer });
        console.log(`Malus DM | table hand: ${ch.kind} ${JSON.stringify(ch.args)} -> ${String(answer).split("\n")[0]}`);
      }
      await post("/chores-done", { results });
      stateSoon();                                              // a name changed, or the music: tell the bridge
    }
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | table hand", e);   // TypeError = bridge not running
    out = { error: String(e?.message ?? e) };
  }
  busy = false;
  return out;
}
// Always one ask waiting at the bridge while this is the table GM's window: no timer between a chore and its run.
// (Started once, by initHand.)
async function choreLoop() {
  for (;;) {
    let r = null;
    try { r = await chores(CHORE_WAIT); } catch (e) { r = { error: String(e) }; }
    if (r && !r.error && stateStale()) sendState();
    const ms = pollDelay(r);
    if (ms) await new Promise((res) => setTimeout(res, ms));
  }
}

export function initHand() {
  if (globalThis.MalusHand) return;
  globalThis.MalusHand = { build: BUILD, state: () => sendState(), flush, soon: () => { if (tableGM()) stateSoon(); }, runChore, visibleNPCs, playersScene };
  const css = document.createElement("style");     // "Table help" lines, on every window
  css.textContent = `.malus-help{font-size:12px;font-style:italic;opacity:.85;border-left:2px solid #7a6440;padding-left:6px}.malus-help .mh-to{font-style:normal;font-weight:bold}`;
  document.head.appendChild(css);
  if (!game.user.isGM) return;
  for (const h of ["createToken", "updateToken", "deleteToken", "canvasReady"]) Hooks.on(h, () => { if (tableGM()) stateSoon(); });
  for (const h of ["createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant"]) {
    Hooks.on(h, () => { if (tableGM()) stateSoon(); });                 // whose turn it is (#141)
  }
  Hooks.on("updateUser", (u, changes) => { if ("viewedScene" in (changes ?? {}) && tableGM()) stateSoon(); });
  Hooks.on("userConnected", () => { if (tableGM()) stateSoon(); });   // who is logged in (gather.py's table)
  holds("a chore of the DM's", () => running);
  onStart(() => { choreLoop(); });
  setInterval(() => { if (stateStale()) sendState(); }, 5000);
  console.log("Malus DM | table hand ready");
}
