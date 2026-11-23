// Malus Narrator: who plays whom, read from Foundry (2026-11-17).
// No character or player names live in the code, so the party can change without touching it.
//   - A PC is a "character" actor owned by at least one player (non-GM) login, or the PC played
//     from the GM login (below). Its players are its non-GM owners.
//   - A player's PC is their assigned character (User Configuration), else a character they own.
//   - The PC played from the GM login: the world setting Configure Settings > Malus Narrator >
//     "PC played from the GM login" (a character's name), else the GM user's assigned character.
//   - Sandbox copies ("<PC> (Tutorial)"; the test sandbox took over the tutorial, 2026-11-19) are
//     flagged world.tutorialCopy and point at their PC with world.tutorialOf.
// To change the party: give each player login its character (ownership + assigned character)
// and, if someone plays from the GM window, set that one setting. Nothing else.
const MOD = "malus-narrator";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const firstWord = (s) => lc(s).split(/\s+/)[0];

export const isTutorialCopy = (a) => !!a?.getFlag?.("world", "tutorialCopy");
const chars = (tutorial = false) => game.actors.filter((a) => a.type === "character" && isTutorialCopy(a) === tutorial);
// the GM login people play from (never the hidden "Claude" login)
export const gmUser = () => game.users.find((u) => u.isGM && u.name !== "Claude" && u.active)
  ?? game.users.find((u) => u.isGM && u.name !== "Claude") ?? null;

export function registerPartySettings() {
  game.settings.register(MOD, "gmPlays", {
    name: "PC played from the GM login",
    hint: "The name of the character someone plays from the Gamemaster window, if anyone does (their whispers, handouts, rolls and 'Your turn' cards then reach that window when their own player login is off). Leave empty if nobody does.",
    scope: "world", config: true, type: String, default: "",
  });
}

export function playersOf(actor) {
  if (!actor) return [];
  return game.users.filter((u) => !u.isGM && actor.testUserPermission(u, "OWNER"));
}

export function gmPC() {
  let name = "";
  try { name = String(game.settings.get(MOD, "gmPlays") ?? "").trim(); } catch {}
  if (name) {
    const list = chars();
    const a = game.actors.get(name) ?? list.find((x) => lc(x.name) === lc(name)) ?? list.find((x) => firstWord(x.name) === firstWord(name));
    if (a) return a;
  }
  const c = gmUser()?.character;
  return c && !isTutorialCopy(c) ? c : null;
}

export function isPC(actor) {
  if (actor?.type !== "character") return false;
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  return playersOf(actor).length > 0 || base.id === gmPC()?.id;
}

// A PC is in the game when a player of theirs is logged in, or it is the PC played from the Gamemaster window and that
// window is in. An away player's PC takes no part (procedures/whos-at-the-table.md): it joins no fight by itself.
export function inGame(actor) {
  if (actor?.type !== "character") return false;
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  if ([...playersOf(actor), ...playersOf(base)].some((u) => u.active)) return true;
  return base.id === gmPC()?.id && game.users.some((u) => u.isGM && u.name !== "Claude" && u.active);
}

// the campaign PC a user plays (null for the Claude login or a player with no character)
export function pcOf(user) {
  if (!user || user.name === "Claude") return null;
  const c = user.character;
  if (c && !isTutorialCopy(c)) return c;
  if (user.isGM) return gmPC();
  return chars().find((a) => a.testUserPermission(user, "OWNER")) ?? null;
}

export function tutorialCopyOf(pc) {
  if (!pc) return null;
  return chars(true).find((a) => a.getFlag("world", "tutorialOf") === pc.id) ?? chars(true).find((a) => firstWord(a.name) === firstWord(pc.name)) ?? null;
}

// The PC played from the GM window has its player on their own player login right now: the GM
// window then keeps running the table but stays quiet, so the voice is heard once.
export function gmPCPlayerOnline() {
  const p = gmPC();
  return !!p && playersOf(p).some((u) => u.active);
}

// Who a name the DM wrote means: a PC's name or first name, or a player's login name.
// player: that PC's player login (may be offline or missing). user: the login it should reach
// now: the player, or for the PC played from the GM window while its player login is off, the
// GM login (viaGM).
export function resolve(name) {
  const n = String(name ?? "").trim();
  const list = chars();
  let pc = list.find((a) => lc(a.name) === lc(n)) ?? list.find((a) => firstWord(a.name) === firstWord(n) && isPC(a))
    ?? list.find((a) => firstWord(a.name) === firstWord(n));
  let player = null;
  if (pc) {
    const ps = playersOf(pc);
    player = game.users.find((u) => !u.isGM && u.character?.id === pc.id) ?? ps.find((u) => u.active) ?? ps[0] ?? null;
  } else {
    player = game.users.find((u) => !u.isGM && (lc(u.name) === lc(n) || firstWord(u.name) === firstWord(n))) ?? null;
    pc = pcOf(player);
  }
  const viaGM = !!pc && pc.id === gmPC()?.id && !player?.active && !!gmUser();
  const user = viaGM ? gmUser() : player;
  const pcName = pc ? pc.name.split(/\s+/)[0] : n;
  const label = player ? `${player.name} (${pcName})` : viaGM ? `${pcName} (on the GM login)` : pcName;
  return { name: n, pc, pcName, player, user, viaGM, label };
}

// first name of the PC a user plays, for labels like "<player> (<PC>)"
export const pcNameOf = (user) => pcOf(user)?.name?.split(/\s+/)[0] ?? user?.name ?? "someone";
// the same, for a login that owns only a sandbox copy too (a player's arrival, issue #25 Build 3)
export const playsNameOf = (user) => (pcOf(user) ?? (user && !user.isGM
  ? chars(true).find((a) => a.testUserPermission(user, "OWNER")) : null))?.name?.split(/\s+/)[0] ?? user?.name ?? "someone";
