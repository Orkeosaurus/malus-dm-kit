// Malus Narrator: health report for the pre-session check (2026-11-18).
// On the table GM's client only, every 20 seconds: what the check (panel\check_malus.py) can't see
// from outside Foundry. Versions, active modules, macros, whether the DM Helper's script loads,
// pause and sound lock, who is logged in, the last narrator clip played here, the last scene
// music failure, how this window's clock keeps time while it is covered (clock.js, #52), the world timeline (#30)
// its last NPC walks (#24) and which module files it runs (code).
// Posted to the bridge (POST /health-report); the check reads it at GET /health.
// It reads only; it never changes anything in the world.
const BRIDGE = "http://127.0.0.1:30777";
export const HEALTH_BUILD = "health 2026-12-05";
const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
import { setTimeout, setInterval, clockReport } from "./clock.js";   // timers that keep time in a covered window (#52)
import { spaceHealth } from "./space.js";

let scriptOk = null, scriptChecked = 0;
async function helperScript() {
  if (Date.now() - scriptChecked < 5 * 60e3 && scriptOk !== null) return scriptOk;
  try {
    const r = await fetch(`worlds/${game.world.id}/dm-helper/dm-helper.js?t=${Date.now()}`, { method: "HEAD", cache: "no-store" });
    scriptOk = r.ok;
  } catch { scriptOk = false; }
  scriptChecked = Date.now();
  return scriptOk;
}

// Game state for the check's Players row (2026-11-18): the players' scene and whether it has a map,
// and how many open accounts in the DM Helper fall due within 3 days. Reads only.
function tableState() {
  try {
    const viewed = game.users.filter((u) => u.active && !u.isGM && u.viewedScene).map((u) => game.scenes.get(u.viewedScene)).filter(Boolean);
    const scene = viewed[0] ?? game.scenes.active ?? null;
    const j = game.journal.getName("DM Helper");
    const tf = j?.getFlag("world", "dmHelperTime"), acc = j?.getFlag("world", "dmHelperAccounts");
    const now = tf?.S ? Math.floor((game.time.worldTime - (tf.off ?? 0)) / tf.S) : null;
    const due = now === null ? null : (acc?.list ?? []).filter((e) => e.state !== "closed" && Number.isFinite(e.due) && e.due <= now + 3).length;
    return { scene: scene?.name ?? null, map: !!scene?.background?.src, accountsDue: due };
  } catch { return null; }
}

export async function healthBlock() {
  const owners = (a) => game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER"));
  const pcOf = (u) => u.character?.name ?? (u.isGM ? null
    : game.actors.find((a) => a.type === "character" && !a.getFlag?.("world", "tutorialCopy") && !a.getFlag?.("world", "fallen") && a.testUserPermission(u, "OWNER"))?.name ?? null);
  const ss = globalThis.MalusSoundscape?.state?.();
  return {
    foundry: game.version,
    system: { id: game.system.id, version: game.system.version },
    world: game.world.id,
    modules: Object.fromEntries(game.modules.filter((m) => m.active).map((m) => [m.id, { version: m.version }])),
    macros: game.macros.map((m) => m.name),
    dmHelperScript: await helperScript(),
    paused: game.paused,
    audioLocked: !!game.audio?.locked,
    users: game.users.filter((u) => u.name !== "Claude").map((u) => ({ name: u.name, gm: u.isGM, active: u.active, pc: pcOf(u) })),
    pcsNoPlayer: game.actors.filter((a) => a.type === "character" && !a.getFlag?.("world", "tutorialCopy") && !a.getFlag?.("world", "fallen") && !owners(a).length).map((a) => a.name),
    lastClip: globalThis.MalusNarrator?.lastPlayed ?? null,
    sounds: (() => { try { return globalThis.MalusVoice?.sounds?.() ?? null; } catch { return null; } })(),   // each login's sound (chat-story.js)
    soundscape: ss ? { failure: ss.failure, playing: ss.layer2?.playing ? ss.layer2.title : null, tags: ss.tags ?? null } : null,
    table: tableState(),
    space: (() => { try { return spaceHealth(); } catch { return null; } })(),   // the sandbox's date parking (space.js)
    world: await (async () => { try { return (await globalThis.MalusWorld?.health?.()) ?? null; } catch { return null; } })(),   // the world timeline (world.js, #30)
    ranges: (() => { try { return globalThis.MalusRanges?.health?.() ?? null; } catch { return null; } })(),   // weapon ranges (ranges.js, #81)
    clock: (() => { try { return clockReport(); } catch { return null; } })(),   // this window's clock in a covered window (#52)
    // encounters on no scene (#75): Check Malus names them; our own code always makes one on a scene
    encounters: (() => { try { return { sceneless: game.combats.filter((c) => !c.scene).map((c) => ({ id: c.id, combatants: c.combatants.size, started: !!c.started })) }; } catch { return null; } })(),
    // the last NPC walks on this window (#24 Build 2): whether Foundry's move() walked each one, and why not (npc.js)
    npcWalks: (() => { try { return globalThis.MalusNPC?.walks?.() ?? null; } catch { return null; } })(),
    // the routines' last walks and the Scene Maker's answer to each (routines.js): a follow that never walked again
    routineWalks: (() => { try { return globalThis.MalusRoutines?.walks?.() ?? null; } catch { return null; } })(),
    routineBusy: (() => { try { return globalThis.MalusRoutines?.busyNow?.() ?? null; } catch { return null; } })(),   // walks under way now
    // which files this window runs (a PC test compares them with the files on disk: a browser can keep old ones)
    code: { health: HEALTH_BUILD, npc: globalThis.MalusNPC?.BUILD ?? null, routines: globalThis.MalusRoutines?.BUILD ?? null,
      page: globalThis.MalusReload?.page ?? null, loadedAt: globalThis.MalusReload?.loadedAt ?? null },
    reportedBy: game.user.name,
  };
}

async function report() {
  if (!game.user.isGM || !tableGM()) return;
  try {
    await fetch(BRIDGE + "/health-report", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ health: await healthBlock() }) });
  } catch { /* bridge not running */ }
}

export function initHealth() {
  setInterval(report, 20000);
  setTimeout(report, 3000);
  // a clip just played or the game was paused: tell the check at once rather than within 20 s
  let last = null;
  setInterval(() => { const id = globalThis.MalusNarrator?.lastPlayed; if (id && id !== last) { last = id; report(); } }, 1000);
  Hooks.on("pauseGame", () => report());
  // the window was minimized, covered or brought back: say so at once (the PC test of #52 waits on it)
  globalThis.document?.addEventListener?.("visibilitychange", () => report());
  console.log("Malus DM | health ready");
}
