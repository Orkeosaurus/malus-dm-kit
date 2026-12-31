// Malus Narrator: who plays whom, read from Foundry (2026-11-17).
// No character or player names live in the code, so the party can change without touching it.
//   - A PC is a "character" actor owned by at least one player (non-GM) login, or the PC played
//     from the GM login (below). Its players are its non-GM owners.
//   - A player's PC is their assigned character (User Configuration), else a character they own.
//   - The PC played from the GM login: the world setting Configure Settings > Malus Narrator >
//     "PC played from the GM login" (a character's name), else the GM user's assigned character.
//   - Sandbox copies ("<PC> (Tutorial)"; the test sandbox took over the tutorial, 2026-11-19) are
//     flagged world.tutorialCopy and point at their PC with world.tutorialOf.
//   - A PC who fell to Chaos (#82): its kept sheet (flag world.fallen) is never a PC (isFallen).
//   - The guided tutorial (issue #101): while it runs, each login plays the ready-made character it
//     claimed: a play copy (world.tutorialPlay, world.tutorialClaim = that login's user id; its
//     master, world.tutorialMaster, is nobody's). The claim, not the sheet's owners, says whose it is,
//     so the Gamemaster window plays one the same way. A tutorial runs while any play copy exists.
//   - The owner's seat (#168): a player login that is one of the table's own (ownSeat). Whoever owns the game may play it
//     from there, with no Gamemaster window open: ownerHere says where the owner's buttons, card and lines are now.
// To change the party: give each player login its character (ownership + assigned character)
// and, if someone plays from the GM window, set that one setting. Nothing else.
import { hostUser } from "./table.js";   // the window a person sits at as Gamemaster (#135)

const MOD = "malus-narrator";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const firstWord = (s) => lc(s).split(/\s+/)[0];

export const isTutorialCopy = (a) => !!a?.getFlag?.("world", "tutorialCopy");
// Fallen to Chaos (#82, fallen.js; Core p. 183): the kept sheet of a PC who fell ("<Name> (before the fall)", flag
// world.fallen) is nobody's PC anywhere: no fight turn, no "PC has no player" warning, no whisper target. The NPC the
// DM plays is a sheet of its own (flag world.fallenFrom).
export const isFallen = (a) => !!a?.getFlag?.("world", "fallen");
// a tutorial master is nobody's character (issue #101): never a PC, never resolved by name; nor is a fallen PC's kept sheet
const chars = (tutorial = false) => game.actors.filter((a) => a.type === "character" && isTutorialCopy(a) === tutorial && !a.getFlag?.("world", "tutorialMaster") && !isFallen(a));

// ---------- summoned creatures (issue #176, summon.js) ----------
// A spell's creature carries the flag malus-narrator.summon on its token: {id (its record), key, hold, caster, lent}. One
// lent to its caster's player has that player as Owner while the spell lasts, and is still no player character: whoever
// asks "is this a PC?" by the owner asks this first. x: a token document, a placed token, a combatant or a sheet.
export const summonOf = (x) => { const t = x?.token ?? x?.document ?? x; return t?.flags?.[MOD]?.summon ?? null; };
export const isLent = (x) => !!summonOf(x)?.lent;

// ---------- the guided tutorial's claims (issue #101) ----------
export const isPlayCopy = (a) => !!a?.getFlag?.("world", "tutorialPlay");
export const playCopies = () => game.actors.filter(isPlayCopy);
export const tutorialRunning = () => game.actors.some(isPlayCopy);
// the login that claimed this play copy (null for an unclaimed one or any other actor)
export const claimUserOf = (a) => (isPlayCopy(a) ? game.users.get(a.getFlag("world", "tutorialClaim")) ?? null : null);
// the play copy a login claimed (null when none)
export const playCopyOf = (user) => (user ? playCopies().find((a) => a.getFlag("world", "tutorialClaim") === user.id) ?? null : null);
// the claimed play copies: the tutorial's party
export const claimedCopies = () => playCopies().filter((a) => !!claimUserOf(a));
// the character a login plays in the sandbox: its claim while a tutorial runs, else its PC's "(Tutorial)" copy
export function sandboxPCOf(user) {
  if (tutorialRunning()) return playCopyOf(user);
  return tutorialCopyOf(pcOf(user));
}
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
  return c && !isTutorialCopy(c) && !isFallen(c) ? c : null;
}

export function isPC(actor) {
  if (actor?.type !== "character" || isFallen(actor)) return false;
  if (isPlayCopy(actor)) return !!claimUserOf(actor);           // the tutorial: claimed is played, by whoever claimed it
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  return playersOf(actor).length > 0 || base.id === gmPC()?.id;
}

// A PC is in the game when a player of theirs is logged in, or it is the PC played from the Gamemaster window and that
// window is in. An away player's PC takes no part (procedures/whos-at-the-table.md): it joins no fight by itself.
export function inGame(actor) {
  if (actor?.type !== "character" || isFallen(actor)) return false;
  if (isPlayCopy(actor)) return !!claimUserOf(actor)?.active;
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) ?? actor : actor;
  if ([...playersOf(actor), ...playersOf(base)].some((u) => u.active)) return true;
  return base.id === gmPC()?.id && game.users.some((u) => u.isGM && u.name !== "Claude" && u.active);
}

// ---------- practice seats (issue #100) ----------
// A practice login (world.practice, a stand-in at a practice night) sits in for a PC by being given that PC's
// sandbox copy as its assigned character for one run; the driver gives it back after the run.
export const isPracticeUser = (u) => !!u?.getFlag?.("world", "practice");
// the PC a practice login sits in for right now (null when it has no seat)
export function practiceSeatOf(user) {
  const c = isPracticeUser(user) ? user.character : null;
  return c && isTutorialCopy(c) ? game.actors.get(c.getFlag("world", "tutorialOf")) ?? null : null;
}
// the active practice login seated for this PC (null when none)
export const practiceUserOf = (pc) => (pc ? game.users.find((u) => u.active && practiceSeatOf(u)?.id === pc.id) ?? null : null);

// the campaign PC a user plays (null for the Claude login or a player with no character)
export function pcOf(user) {
  if (!user || user.name === "Claude") return null;
  const c = user.character;
  if (c && !isTutorialCopy(c) && !isFallen(c)) return c;
  const seat = practiceSeatOf(user);
  if (seat) return seat;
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

// ---------- the owner's seat (issue #168, brief project-files/briefs/one-window-player.md) ----------
// One of the table's own logins that is a player's: a player of the PC played from the Gamemaster login, or a login listed
// in hand-config.json gate.owners, which the bridge tells every window with GET /state (panel.js). This is the one place
// that works it out (tools/test/owners-seat.test.mjs looks); the bridge's is_owner goes by what hand.js reports of it.
// The seat has no Gamemaster power: what needs one is asked of the table's window (owner.js).
let listed = new Set();
export const ownersAre = (ids) => { listed = new Set((Array.isArray(ids) ? ids : []).map(String)); };
export const ownSeat = (user) => !!user && !user.isGM && (listed.has(user.id) || playersOf(gmPC()).some((u) => u.id === user.id));
// Is this the login the owner's things are at now? A person's Gamemaster login, always; the owner's seat while no such
// window is open (in, or still loading), so that nothing is there twice. Never the hidden login.
export const ownerHere = (user) => !!user && (user.isGM ? user.name !== "Claude" : ownSeat(user) && !hostUser());
// the same, at the owner's seat and no Gamemaster login: what is shown there leaves out what may spoil the story
export const atSeat = (user) => !!user && !user.isGM && ownerHere(user);

// Who a name the DM wrote means: a PC's name or first name, or a player's login name.
// player: that PC's player login (may be offline or missing). user: the login it should reach
// now: the player, or for the PC played from the GM window while its player login is off, the
// GM login (viaGM).
export function resolve(name) {
  const n = String(name ?? "").trim();
  // the tutorial: a claimed character's name reaches the login that claimed it (the Gamemaster window too)
  const plays = claimedCopies();
  const play = plays.find((a) => lc(a.name) === lc(n)) ?? plays.find((a) => firstWord(a.name) === firstWord(n)) ?? null;
  if (play) {
    const u = claimUserOf(play), pcName = play.name.split(/\s+/)[0];
    return { name: n, pc: play, pcName, player: u.isGM ? null : u, user: u, viaGM: u.isGM, label: u.isGM ? `${pcName} (on the GM login)` : `${u.name} (${pcName})` };
  }
  const list = chars();
  let pc = list.find((a) => lc(a.name) === lc(n)) ?? list.find((a) => firstWord(a.name) === firstWord(n) && isPC(a))
    ?? list.find((a) => firstWord(a.name) === firstWord(n));
  let player = null;
  if (pc) {
    const ps = playersOf(pc);
    player = practiceUserOf(pc) ?? game.users.find((u) => !u.isGM && u.character?.id === pc.id) ?? ps.find((u) => u.active) ?? ps[0] ?? null;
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
export const playsNameOf = (user) => ((tutorialRunning() ? playCopyOf(user) : null) ?? pcOf(user) ?? (user && !user.isGM
  ? chars(true).find((a) => a.testUserPermission(user, "OWNER")) : null))?.name?.split(/\s+/)[0] ?? user?.name ?? "someone";
