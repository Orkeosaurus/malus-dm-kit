// Malus Narrator: the table hand's hands in Foundry (2026-11-21, brief project-files/briefs/haiku-small-jobs.md, #34).
// The bridge's table hand (panel\table_hand.py: a fresh Haiku call with no tools, public table text only) names the
// score's mood after each DM reply and notices when the party is told the name of someone on the map. The bridge
// cannot run a macro, so on the table GM's client only this file:
//   - every 2 s takes the chores waiting (GET /chores) and runs each through the same macro entry the DM uses:
//     YouTube Music {action: "score", cue | foe | end, by: "hand"} (score.js keeps the helper's rules) and
//     Scene Maker {action: "meet", who, name} (the token-art engine, looks.js); then posts each answer back
//     (POST /chores-done). A chore the bridge held for more than a minute never comes: late music is worse than none;
//   - every 5 s, and soon after a token changes, tells the bridge who is on the players' map by the name the players
//     can read (no hidden token, no player's token) and what the score plays (POST /hand-state).
// Players never see any of this. Campaign-neutral: no scene, actor or plot name in this file.
import { sceneSpace, modeOfSpace } from "./space.js";
const BRIDGE = "http://127.0.0.1:30777";
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
const READABLE = new Set([30, 50]);     // CONST.TOKEN_DISPLAY_MODES HOVER and ALWAYS: players can read the name
const lc = (s) => String(s ?? "").trim().toLowerCase();

// ---------- pure parts (tools/test/hand.test.mjs) ----------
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
  return `skipped: no such chore "${ch?.kind}"`;
}

// ---------- on the table GM's client ----------
function isPlayerToken(t) {
  const f = globalThis.MalusLooks?.isPlayerToken;
  if (f) return f(t);
  const x = t?.actorId ? game.actors.get(t.actorId) : null;
  return !!x && (x.type === "character" || x.hasPlayerOwner);
}
async function scoreNow() {
  try {
    const SC = (await import("./soundscape.js")).score?.();
    const c = SC?.S?.cur;
    return { cue: c?.cue ?? null, level: c?.level ?? null, by: c?.by ?? null, hold: SC?.S?.hold ?? null };
  } catch { return {}; }
}
const post = (path, body) => fetch(BRIDGE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

let stateSent = 0, stateTimer = null;
async function sendState() {
  stateTimer = null;
  if (!game.user.isGM || !tableGM()) return;
  const scene = playersScene(game.users, game.scenes);
  if (!scene) return;
  try {
    await post("/hand-state", { mode: modeOfSpace(sceneSpace(scene)), scene: scene.name,
      tokens: visibleNPCs(scene, isPlayerToken), score: await scoreNow() });
    stateSent = Date.now();
  } catch { /* bridge not running: next time */ }
}
const stateSoon = () => { if (!stateTimer) stateTimer = setTimeout(sendState, 800); };

let busy = false;
async function chores() {
  if (busy || !game.user.isGM || !tableGM()) return;
  busy = true;
  try {
    const r = await fetch(BRIDGE + "/chores", { cache: "no-store" });
    const list = r.ok ? (await r.json()).chores ?? [] : [];
    if (list.length) {
      const env = { scene: playersScene(game.users, game.scenes), isPlayerToken, macro: (n) => game.macros.getName(n),
        soundscape: globalThis.MalusSoundscape };
      const results = [];
      for (const ch of list) {
        let answer;
        try { answer = await runChore(ch, env); } catch (e) { answer = `error: ${e?.message ?? e}`; }
        results.push({ id: ch.id, answer });
        console.log(`Malus DM | table hand: ${ch.kind} ${JSON.stringify(ch.args)} -> ${String(answer).split("\n")[0]}`);
      }
      await post("/chores-done", { results });
      stateSoon();                                              // a name changed, or the music: tell the bridge
    }
  } catch (e) {
    if (!(e instanceof TypeError)) console.warn("Malus DM | table hand", e);   // TypeError = bridge not running
  }
  busy = false;
}

export function initHand() {
  if (globalThis.MalusHand) return;
  globalThis.MalusHand = { run: () => chores(), state: () => sendState(), runChore, visibleNPCs, playersScene };
  if (!game.user.isGM) return;
  for (const h of ["createToken", "updateToken", "deleteToken", "canvasReady"]) Hooks.on(h, () => { if (tableGM()) stateSoon(); });
  Hooks.on("updateUser", (u, changes) => { if ("viewedScene" in (changes ?? {}) && tableGM()) stateSoon(); });
  setInterval(chores, 2000);
  setInterval(() => { if (Date.now() - stateSent > 5000) sendState(); }, 5000);
  console.log("Malus DM | table hand ready");
}
