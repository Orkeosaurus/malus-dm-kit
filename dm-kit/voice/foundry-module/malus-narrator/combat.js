// Malus combat: a turn banner for everyone at the table, and the DM's hands on Foundry's combat.
//
// 1. Every client: while a combat is running, a banner across the top of the screen shows the
//    round and the initiative order, with whoever's turn it is lit up. Each new turn flashes a
//    big "<name>'s turn" card (gold "Your turn" for the player whose character it is), and the
//    narrator voice says it (clips in Data\malus-combat, made by foundry\build-combat-voice.py).
//    Players can switch the voice off under Configure Settings > Malus Narrator.
// 2. The table's window (table.js; the hidden login when no Gamemaster window is in, #168): watches the DM's replies (the panel bridge on this PC) for lines like
//      > Combat: start Bandit, Mutant        > Combat: next        > Combat: end
//    and runs them on Foundry's combat tracker: adds the tokens (the PCs on the scene who are in the game join),
//    rolls initiative by the WFRP4e system rule, starts it, moves turns. After "start" (and
//    "add") it tells the DM the initiative order, so the DM knows who acts first.
// The round counter outside a fight (rounds.js, issue #75 Build 2) is an encounter too, but no fight: no banner, no turn
// card, no voice for it. "> Combat: start" on a scene whose counter is open takes that encounter over: the flag comes off,
// the named tokens join, initiative is rolled for everyone on it, the round count carries on. The other "> Combat:" lines
// do nothing on a counter: "> Do: round" lines move it.
const BRIDGE = "http://127.0.0.1:30777";
const VOICE = "malus-combat/";
import { bannerCount, touchesAdvantage } from "./advantage-engine.js";   // each fighter's Advantage on the banner (#86)
import { leftWords } from "./stack-engine.js";   // a fight's start names two tokens still on one square (#106)
import { setTimeout, setInterval, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, bookmark, busy, repliesPath, newReplies } from "./table.js";   // the window that acts as the table, and what it hands on (#135)
import { isPC as isPartyPC, isLent, summonOf, pcOf, tutorialCopyOf, gmPCPlayerOnline, inGame, claimUserOf, isPlayCopy } from "./party.js";
import { skips } from "./group-turn.js";   // a spell's creatures act on one turn (#176)
import { isCounter, isFight, SCOPE } from "./rounds-engine.js";
import { holdFor, isHeld, endMyTurn, playersAt } from "./hands.js";   // a PC's turn ends only on its player's word (#110)
import { aloneWords } from "./blows-engine.js";
import { createWatch, factsOf } from "./turn-check.js";   // the turn a reply gives the table is the tracker's (#141)
import { modeOfSpace, sceneSpace } from "./space.js";
// Turn clips: turn-<first name>.mp3 for each PC (foundry\build-combat-voice.py <first names> makes them);
// a PC without one gets the card only. Who is a PC comes from Foundry (party.js).
const LINE = /^\s*>\s*Combat\s*:\s*(.*)$/gim;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// The player of the PC played from the GM window is on their own player login on this PC (party.js):
// the GM window keeps running the table but stays quiet, so the voice is heard once.
const gmWindowQuiet = () => game.user.isGM && game.user.name !== "Claude" && gmPCPlayerOnline();

// The tracker goes past whoever is marked defeated, as code reckons the order (fight-rules.js nextIndex, turn-check.js report):
// Foundry's own "Skip Defeated" does it, in one step. With it off the DM was told to play a goblin who lay at 0 Wounds (#173).
export async function skipFallen({ settings = game.settings, key = globalThis.Combat?.CONFIG_SETTING ?? "combatTrackerConfig" } = {}) {
  try {
    const was = settings.get("core", key);
    if (!was || was.skipDefeated === true) return false;
    await settings.set("core", key, { ...(was.toObject?.() ?? was), skipDefeated: true });
    console.log("Malus combat | the tracker passes the defeated from now on");
    return true;
  } catch (e) { console.warn("Malus combat | the tracker's Skip Defeated", e); return false; }
}

// ---------------------------------------------------------------- what everyone sees
function current() {
  const c = game.combats?.find((x) => x.active && isFight(x)) ?? game.combats?.find((x) => isFight(x) && x.scene?.id === canvas?.scene?.id);
  return c ?? null;
}

const shown = (cb) => !!game.user?.isGM || (cb.visible !== false && !cb.hidden && !cb.token?.hidden);
const nameOf = (cb) => (shown(cb) ? cb.name : "Someone unseen");
const imgOf = (cb) => (shown(cb) ? (cb.token?.texture?.src || cb.img || cb.actor?.img) : "icons/svg/mystery-man.svg");

// A fighter's Advantage as the banner shows it (#86): above 0, for a fighter this window may see, while the chips are on.
const advChips = () => { try { return game.settings.get("malus-narrator", "advantageChips") !== false; } catch { return true; } };
export const advOfTurn = (cb) => (advChips() ? bannerCount(cb?.actor?.system?.status?.advantage?.value, shown(cb)) : null);

function isMine(cb) {
  if (!cb?.actor) return false;
  if (isPlayCopy(cb.actor)) return claimUserOf(cb.actor)?.id === game.user.id;   // the tutorial: the claim says whose (#101)
  if (!game.user.isGM) return cb.actor.isOwner;
  // a PC played from the GM window (party.js), or the GM's assigned character, and its tutorial copy
  const mine = pcOf(game.user);
  return game.user.name !== "Claude" && !!mine && (cb.actor.id === mine.id || cb.actor.id === tutorialCopyOf(mine)?.id);
}

function bar() {
  let el = document.getElementById("malus-combat");
  if (!el) {
    el = document.createElement("div");
    el.id = "malus-combat";
    document.body.appendChild(el);
  }
  return el;
}

// A PC's turn ends on its player's word (#110): the player sees End my turn on the banner on their PC's turn (never the
// hidden Claude login; the Gamemaster window only for the PC played from it, as isMine says)
const endButton = (now) => (now && isMine(now) && game.user.name !== "Claude"
  ? `<button type="button" class="mc-end" title="Your turn is done: the fight moves on">End my turn</button>` : "");
function wireEnd(el) {
  const b = el.querySelector(".mc-end");
  if (b) b.onclick = (ev) => { ev.preventDefault(); const r = endMyTurn(); if (r !== "asked") ui.notifications?.info?.(r.replace(/^refused: /, "")); else b.disabled = true; };
}

function drawBanner() {
  const c = current();
  const el = bar();
  if (!c || !c.turns?.length) { el.hidden = true; el.innerHTML = ""; return; }
  const now = c.combatant;
  const turns = c.turns.filter((t) => shown(t) || t === now);
  el.hidden = false;
  el.classList.toggle("mc-mine", isMine(now));
  el.innerHTML = `
    <div class="mc-head"><span class="mc-swords">⚔</span> Combat<span class="mc-round">Round ${c.round || 1}</span></div>
    <div class="mc-now">${now ? `<b>${esc(nameOf(now))}</b>${isMine(now) ? " · your turn" : "'s turn"}` : ""}</div>${endButton(now)}
    <ol class="mc-order">${foldTurns(turns, now).map(({ t, n, names, adv }) => `
      <li class="${t === now ? "mc-cur" : ""}${t.isDefeated ? " mc-down" : ""}" title="${esc(names.join(", "))}${n === 1 && t.initiative != null && shown(t) ? " · Initiative " + Math.floor(t.initiative) : ""}${adv ? ` · Advantage ${adv}${n > 1 ? " each" : ""}` : ""}">
        <img src="${esc(imgOf(t))}" alt="">${n > 1 ? `<b class="mc-n">×${n}</b>` : ""}${adv ? `<b class="mc-adv">${adv}</b>` : ""}<span>${esc(nameOf(t).split(/\s+/)[0])}</span></li>`).join("")}</ol>`;
  wireEnd(el);
}

// Fighters of one kind side by side in the order (five Snotlings) share one face with a count, so a big fight does not
// fill the top of the map (Dustin, 2026-12-11: "the fight tracker is too crowded"). The one whose turn it is stands alone.
export function foldTurns(turns, now) {
  const out = [];
  for (const t of turns) {
    const adv = advOfTurn(t);                         // fighters fold only while they hold the same Advantage (#86)
    const key = `${nameOf(t).split(/\s+/)[0]}|${imgOf(t)}|${!!t.isDefeated}|${adv ?? 0}`;
    const last = out[out.length - 1];
    if (last && t !== now && last.t !== now && last.key === key) { last.n++; last.names.push(nameOf(t)); continue; }
    out.push({ t, key, n: 1, names: [nameOf(t)], adv });
  }
  return out;
}

// the big card in the middle of the screen when the turn changes
function flash(title, sub, mine = false) {
  document.getElementById("malus-combat-flash")?.remove();
  const f = document.createElement("div");
  f.id = "malus-combat-flash";
  if (mine) f.classList.add("mc-mine");
  f.innerHTML = `<div class="mc-f-title">${esc(title)}</div>${sub ? `<div class="mc-f-sub">${esc(sub)}</div>` : ""}`;
  document.body.appendChild(f);
  setTimeout(() => f.classList.add("mc-out"), 2600);
  setTimeout(() => f.remove(), 3300);
}

// narrator voice: one clip after another, on this client only
let voiceChain = Promise.resolve();
function say(...clips) {
  let on = true;
  try { on = game.settings.get("malus-narrator", "combatVoice"); } catch {}
  if (!on || gmWindowQuiet()) return;
  const Helper = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  for (const clip of clips.filter(Boolean)) {
    voiceChain = voiceChain.then(async () => {
      if (!(await clipExists(clip))) return;   // e.g. a new PC with no turn clip yet: the card still shows
      try {
        const s = await Helper.play({ src: VOICE + clip + ".mp3", volume: 0.9, autoplay: true, loop: false }, false);
        await new Promise((r) => {
          let done = false; const end = () => { if (!done) { done = true; r(); } };
          try { s?.addEventListener?.("end", end, { once: true }); } catch {}
          setTimeout(end, Math.max(1500, ((s?.duration || 2) * 1000) + 150));
        });
      } catch { /* clip missing: the card still shows */ }
    });
  }
}

const clipCache = new Map();
const clipExists = (clip) => {
  if (!clipCache.has(clip)) clipCache.set(clip, fetch(VOICE + clip + ".mp3", { method: "HEAD", cache: "no-store" }).then((r) => r.ok).catch(() => false));
  return clipCache.get(clip);
};

const ROUND_WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
let lastKey = null, lastCombat = null, announceTimer = null;
const turnKey = (c) => `${c.id}:${c.round}:${c.combatant?.id ?? c.turn}`;   // by who it is: an Oops! can change the order in place (#199)

function announce() {
  const c = current();
  if (!c) {
    if (lastCombat) { flash("The fight is over"); say("end"); }
    lastKey = lastCombat = null;
    return;
  }
  const now = c.combatant;
  const key = turnKey(c);
  if (key === lastKey) return;
  const fresh = lastCombat !== c.id;
  const newRound = !fresh && lastKey && Number(lastKey.split(":")[1]) !== c.round;
  lastKey = key; lastCombat = c.id;
  if (!now) return;
  const mine = isMine(now);
  const who = nameOf(now);
  flash(mine ? "Your turn" : `${who}'s turn`, fresh ? `The fight begins · Round ${c.round || 1}` : newRound ? `Round ${c.round}` : (mine ? who : ""), mine);
  const first = who.split(/\s+/)[0].toLowerCase();
  const turnClip = shown(now) && isPartyPC(now.actor) ? `turn-${first.replace(/[^a-z0-9-]/g, "")}` : "turn-enemy";
  say(fresh ? "start" : null, newRound && c.round <= 12 ? `round-${c.round}` : null, turnClip);
}

function refresh() {
  try { drawBanner(); } catch (e) { console.error("Malus combat | banner", e); }
  clearTimeout(announceTimer);
  // several turns can pass in one DM reply: only announce where it settles
  announceTimer = setTimeout(() => { try { announce(); } catch (e) { console.error("Malus combat | announce", e); } }, 500);
}

// ---------------------------------------------------------------- the DM's commands (the table's window)
// how far the table has come in each mode's replies: the next table's window goes on from there, so a line is played once
const place = { campaign: bookmark("combat lines campaign"), tutorial: bookmark("combat lines tutorial") };

async function bridge(path, body) {
  const r = await fetch(BRIDGE + path, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return r.json();
}

const tellDM = async (mode, text) => {
  await globalThis.MalusHand?.flush?.();   // the bridge knows whose turn it is before the DM's prompt is made (#141)
  return bridge("/say", { text, kind: "roll", mode }).catch((e) => console.error("Malus combat | tell DM", e));
};

let playing = 0;                      // looks whose replies' lines are being run
busy("the DM's Combat lines", () => playing > 0);   // the table does not change hands in the middle of one
const turnWatch = createWatch();      // the turn each reply gives the table (#141)
export async function pollDM() {
  if (!tableGM()) return;
  for (const mode of ["campaign", "tutorial"]) {
    let st;
    const from = place[mode].get();
    try { st = await bridge(repliesPath("combat", mode, from)); } catch { return; }   // bridge not running
    // the table passed on, or an earlier look read the same replies, while the bridge answered: they are played there
    if (!tableGM() || place[mode].get() !== from) return;
    place[mode].set(st.count);
    const replies = newReplies(st, from);
    for (const entry of replies) turnWatch.heard(mode, entry);
    playing++;
    try { await playReplies(mode, replies); } finally { playing--; }
    if (tableGM()) checkTurn(mode, !!st.busy);
  }
}
async function playReplies(mode, history) {
  for (const entry of history) {
    if (entry.role !== "dm") continue;
    if (Array.isArray(entry.orders) && entry.orders.length) continue;   // fight.js plays that reply's lines in order (#88)
    const cmds = [...String(entry.text).matchAll(LINE)].map((m) => m[1].trim()).filter(Boolean);
    // the same reply's "> Move:" and "> NPC:" lines run first (npc.js, issue #24): the bridge marks such a reply doSeq
    if (cmds.length && entry.doSeq != null) { try { await globalThis.MalusNPC?.ran?.(entry.doSeq, 60000); } catch {} }
    if (cmds.length) await runAll(mode, cmds);
  }
}

// a turn or a round the last reply gave the table that the tracker does not show: the DM is told, on a turn of its own (#141)
function checkTurn(mode, busy) {
  const scene = playScene(), here = !!scene && modeOfSpace(sceneSpace(scene)) === mode;
  const c = here ? combatOn(scene) : null;
  const note = turnWatch.look(mode, { busy, playing: playing > 0 || !!globalThis.MalusFight?.playing?.(),
    fight: isFight(c) ? factsOf(c, { isPC: (a) => isPartyPC(a) || isLent(a), playersAt, skips, acted: (id) => !!globalThis.MalusFight?.hasActed?.(c, id) }) : null });
  if (note) tellDM(mode, note);
}

async function runAll(mode, cmds) {
  const notes = [];
  for (let k = 0; k < cmds.length; k++) {
    const cmd = cmds[k];
    let n = null;
    try { n = await run(cmd); if (n) notes.push(n); }
    catch (e) { console.error("Malus combat |", cmd, e); notes.push(`"> Combat: ${cmd}" failed in Foundry (${e?.message ?? e}).`); }
    // a PC's turn held (#110): the reply's later Combat lines wait for the player's word too
    if (isHeld(n) && k < cmds.length - 1) {
      notes.push(`These lines after it were not played and are dropped (write them again once the turn is over): ${cmds.slice(k + 1).map((x) => `> Combat: ${x}`).join(" | ")}`);
      break;
    }
  }
  // turn sheets go last, below everything the table may read (private.js cuts from their head on)
  const SHEETS = "\n[Turn sheets, from the DM Helper.";
  const plain = notes.map((n) => (n.includes(SHEETS) ? n.slice(0, n.indexOf(SHEETS)) : n));
  const sheets = notes.filter((n) => n.includes(SHEETS)).map((n) => n.slice(n.indexOf(SHEETS)));
  if (notes.length) await tellDM(mode, plain.join(" ") + (sheets.length ? sheets.at(-1) : ""));
}

// the scene the players are looking at
const playScene = () => game.scenes.active ?? canvas.scene;
const words = (s) => s.split(/\s*,\s*|\s+and\s+/i).map((w) => w.replace(/^the\s+/i, "").replace(/\s*x\s*\d+$/i, "").trim()).filter(Boolean);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
const spare = (t) => /^\[\d\+\s*players?\]/i.test(t.name);   // solo-tuned spares stay out unless revealed
const isPC = (t) => t.actor?.type === "character" && t.actor?.hasPlayerOwner;

// every token on the scene that a name means: "Bandit" takes Bandit, Bandit 2, Bandit Leader...
function tokensFor(scene, name) {
  const n = norm(name);
  const all = scene.tokens.filter((t) => t.actor && !spare(t));
  const exact = all.filter((t) => norm(t.name) === n);
  if (exact.length) return exact;
  const starts = all.filter((t) => norm(t.name).startsWith(n) || norm(t.name).startsWith(n.replace(/s$/, "")));
  if (starts.length) return starts;
  return all.filter((t) => norm(t.name).includes(n.replace(/s$/, "")));
}

// ... and everybody a name brings into a fight: "Goblin" is "Goblin" and "Goblin 2" too, for a second one of a kind gets the number;
// the one left out was told as fighting (#203). A name with its number means that one alone.
export function joining(scene, name) {
  const found = tokensFor(scene, name), n = norm(name);
  if (found.length !== 1 || norm(found[0].name) !== n || /\d$/.test(n) || isPC(found[0])) return found;
  return [...found, ...scene.tokens.filter((t) => t.actor && !spare(t) && new RegExp(`^${n} \\d+$`).test(norm(t.name)))];
}

function combatOn(scene) {
  return game.combats.find((c) => c.scene?.id === scene.id && c.started) ?? game.combats.find((c) => c.scene?.id === scene.id);
}

const order = (c) => c.turns.map((t, i) => `${i + 1}. ${t.name}${t.initiative != null ? ` (${Math.floor(t.initiative)})` : ""}`).join(", ");

// The PCs on the scene join by themselves, but only those in the game (party.js inGame): an away player's PC takes no
// part (procedures/whos-at-the-table.md; #50's PC step, 2026-11-23: two away PCs' copies joined, one of them first).
// A name the DM gives always joins. away: the PCs left out, for the start message.
export async function addTokens(c, scene, names, all) {
  const want = new Map(), out = new Set();
  const missing = [], away = [];
  // Die Another Day (#138, fate.js): out of this encounter, whoever else is added and even by name
  const isOut = (t) => { try { return !!globalThis.MalusNPC?.isOut?.(t); } catch { return false; } };
  // a ridden mount takes no line of its own: it acts on its rider's turn (mounts #111 Build 2, mount-fight.js)
  const riddenOf = (t) => { try { return globalThis.MalusMount?.riddenMount?.(t) ?? null; } catch { return null; } };
  const absent = (t) => isPC(t) && !inGame(t.actor);
  for (const t of scene.tokens) if (isPC(t) && !t.hidden && !isOut(t)) (absent(t) ? away.push(t) : want.set(t.id, t));
  if (all) for (const t of scene.tokens) if (t.actor && !t.hidden && !spare(t) && !absent(t) && !isOut(t)) want.set(t.id, t);
  for (const n of names) {
    const found = joining(scene, n);
    if (!found.length) missing.push(n);
    for (const t of found) isOut(t) ? out.add(t.name) : want.set(t.id, t);
  }
  const have = new Set(c.combatants.map((cb) => cb.tokenId));
  const mounts = [];
  for (const t of [...want.values()]) { const r = riddenOf(t); if (r) { mounts.push(r); want.delete(t.id); } }
  // nor do a cart, wagon or coach and the animals in its harness: they move on its driver's turn (#131, vehicle-wreck.js)
  const noLine = (t) => { try { return !!globalThis.MalusVehicle?.wreck?.noLine?.(t); } catch { return false; } };
  const rigs = [...want.values()].filter(noLine);
  for (const t of rigs) want.delete(t.id);
  const add = [...want.values()].filter((t) => !have.has(t.id))
    .map((t) => ({ tokenId: t.id, sceneId: scene.id, actorId: t.actorId, hidden: t.hidden }));
  const made = add.length ? await c.createEmbeddedDocuments("Combatant", add) : [];
  return { made, missing, mounts, rigs, out: [...out], away: away.filter((t) => !want.has(t.id) && !have.has(t.id)).map((t) => t.name) };
}
// what psych.js started at a fight's start or for a joiner (#91): "" when it is not loaded or nothing starts
async function psychPart(c, scene, made) {
  try { return String((await globalThis.MalusPsych?.fightStart?.(c, scene, made)) ?? ""); }
  catch (e) { console.warn("Malus combat | Fear and Terror", e); return ""; }
}
export const mountsText = (mounts) => { try { return String(globalThis.MalusMount?.startPart?.(mounts ?? []) ?? ""); } catch { return ""; } };
export const rigsText = (rigs) => (!rigs?.length ? ""
  : ` ${rigs.length === 1 ? "No line of its own, it moves on its driver's turn" : "No line of their own, they move on the driver's turn"}: ${rigs.map((t) => t.name).join(", ")}.`);
export const outText = (out) => (!out?.length ? "" : out.map((n) => ` ${n} was not added: out of this encounter by Die Another Day (Core p. 170). If their player never chose it: "> Do: fate ${n}, undo".`).join(""));
export const awayText = (away) => (away.length
  ? ` Not in the fight, no player of theirs in the game: ${away.join(", ")} ("> Combat: add Name" when their player comes in).` : "");

// NPCs come into a fight with their pistols and crossbows loaded (decision card 2026-11-23): a weapon with the Reload
// flaw and nothing in it is loaded as its NPC joins. A new NPC's weapon comes empty in Foundry, and the system starts a
// reload test on every weapon a shot empties (its _onUpdate), so a reload left from an earlier fight is no reason to
// stay empty; loading it ends that test. After a shot the engine reloads by the rules (fight.js reload). Answers how
// many it loaded.
export async function readyArms(actors) {
  let n = 0;
  for (const a of actors) {
    if (!a || (a.type === "character" && a.hasPlayerOwner)) continue;
    for (const w of a.itemTypes?.weapon ?? []) {
      if (!w.system?.loading || w.system?.loaded?.value) continue;
      try { await w.update({ "system.loaded.value": true, "system.loaded.amt": w.system.loaded?.max || 1 }); n++; }
      catch (e) { console.warn("Malus combat | load", w.name, e); }
    }
  }
  return n;
}
// the order as an Oops! of last Round leaves it, before anyone is told whose turn it is (fight-oops.js, #199)
const orderSet = async (c) => { try { await globalThis.MalusFight?.orderSet?.(c); } catch (e) { console.warn("Malus combat | the order", e); } };
const actorsOf = (made) => made.map((cb) => cb.actor ?? cb.token?.actor ?? null);

// A spell's creatures come into the fight (summon-fight.js, #176): Initiative rolled once for them all (or taken from those of
// theirs that stand on the tracker already), and whoever's turn it is keeps it. first: they came as the last Round ended, so
// one who goes before everybody goes now, if nobody has acted in this Round yet.
// -> {made, passed: their Initiative has gone by this Round, psych: what their Fear and Terror started}
export async function joinGroup(c, scene, tokens, { like = null, first = false } = {}) {
  const up = c.combatant?.id ?? null, have = new Set([...c.combatants].map((cb) => cb.tokenId));
  const fresh = first && [...(c.turns ?? [])].slice(0, c.turn ?? 0).every((cb) => (cb.isDefeated ?? cb.defeated) || summonOf(cb)) && ![...(c.turns ?? [])].some((cb) => globalThis.MalusFight?.hasActed?.(c, cb.tokenId));
  const add = tokens.filter((t) => t?.actor && !have.has(t.id)).map((t) => ({ tokenId: t.id, sceneId: scene.id, actorId: t.actorId, hidden: t.hidden }));
  const made = add.length ? await c.createEmbeddedDocuments("Combatant", add) : [];
  if (!made.length) return { made, passed: false, psych: "" };
  await readyArms(actorsOf(made));
  let at = like;
  if (at == null) { await rollFor(c, [made[0].id]); at = c.combatants.get(made[0].id)?.initiative ?? null; }
  const rest = made.filter((cb) => (c.combatants.get(cb.id)?.initiative ?? null) !== at);
  if (at != null && rest.length) await c.updateEmbeddedDocuments("Combatant", rest.map((cb) => ({ _id: cb.id, initiative: at })), { turnEvents: false });
  const ours = c.turns.findIndex((t) => made.some((cb) => cb.id === t.id)), was = up ? c.turns.findIndex((t) => t.id === up) : -1;
  const i = fresh && ours >= 0 && ours < was ? ours : was;
  if (i >= 0 && c.turn !== i) await c.update({ turn: i }, { turnEvents: false });
  return { made, passed: ours >= 0 && ours < i, psych: await psychPart(c, scene, made) };
}

async function rollFor(c, ids) {
  if (!ids.length) return;
  await c.rollInitiative(ids, { updateTurn: false, messageOptions: { rollMode: CONST.DICE_ROLL_MODES?.PRIVATE ?? "gmroll" } });
}

// The turn sheets (npc.js, issue #24 section 6) for the foes' turns before the next PC's: yours alone, never read out
export function sheetText(c, npc = globalThis.MalusNPC) {
  let sheets = [];
  try { sheets = npc?.sheetsFor?.(c) ?? []; } catch (e) { console.warn("Malus combat | turn sheets", e); }
  return sheets.length ? `\n[Turn sheets, from the DM Helper. Yours alone: never read out or shown.]\n${sheets.join("\n")}` : "";
}

// a fight no player character is in (#226): the DM is told at its start that it waits for nobody
function aloneText(c) { try { return aloneWords(globalThis.MalusNPC?.alone?.(c)); } catch (e) { console.warn("Malus combat | no player character", e); return ""; } }

// one "> Combat:" line run here, its note returned and not sent (the round counter's PC step, build-test/round-end/
// test-counter.mjs, runs "start" and "end" in the hidden login this way)
export const combatLine = (cmd) => run(cmd);
async function run(cmd) {
  const [verb, ...rest] = cmd.split(/\s+/);
  const arg = rest.join(" ").replace(/^[:\-]\s*/, "");
  const v = verb.toLowerCase();
  const scene = playScene();
  if (!scene) return "There is no active scene, so no combat was started.";
  let c = combatOn(scene);

  if (v === "start" || v === "begin") {
    const fresh = !c, counter = isCounter(c);
    // stacks left from before are cleared first (token stacking, #106): an NPC steps aside, two PCs are told; the
    // start message names what could not be cleared
    let stacks = "";
    try { stacks = leftWords(await globalThis.MalusStack?.look?.(scene, { why: "a fight's start" })); } catch (e) { console.warn("Malus combat | stacks", e); }
    await skipFallen();
    if (!c) c = await Combat.implementation.create({ scene: scene.id, active: true });
    // the round counter becomes the fight: the flag off first, so the banner, the engine and the music take it as one
    if (counter) await c.update({ [`flags.${SCOPE}.counter`]: null });
    const all = !arg || /^(all|everyone|everybody)$/i.test(arg);
    const { made, missing, away, mounts, rigs, out } = await addTokens(c, scene, all ? [] : words(arg), all);
    await readyArms(actorsOf(counter ? [...c.combatants] : made));   // the counter's NPCs come into the fight loaded too
    await rollFor(c, c.combatants.filter((cb) => cb.initiative == null).map((cb) => cb.id));
    if (!c.started) { await c.update({ turn: 0 }); await c.startCombat(); }
    else {
      if (counter) await c.update({ turn: 0 });   // the first in the order acts; the round number carries on
      if (!c.active) await c.activate();
    }
    if (!c.combatants.size) return "Combat could not start: no tokens on the scene matched.";
    const miss = missing.length ? ` No token on the scene matched: ${missing.join(", ")} (place it first, then use "> Combat: add Name").` : "";
    const head = fresh ? "Combat started" : counter ? `Combat started on the round counter's encounter (${made.length} joined; its round count carries on)`
      : `Combat was already running; ${made.length} joined`;
    // Fear and Terror (#91): code starts what the creatures here cause, the warning to the table first
    const psych = await psychPart(c, scene, fresh || counter ? null : made);
    return `${head}, round ${c.round}. Initiative order: ${order(c)}. It is ${c.combatant?.name}'s turn.${miss}${stacks}${awayText(away)}${outText(out)}${mountsText(mounts)}${rigsText(rigs)}${psych}${aloneText(c)}${sheetText(c)}`;
  }
  if (!c) return `"> Combat: ${cmd}" did nothing: no combat is running on ${scene.name}. Use "> Combat: start ..." first.`;
  if (isCounter(c)) {
    return `"> Combat: ${cmd}" did nothing: no fight runs on ${scene.name}, only the round counter ("> Do: round next" moves it, ` +
      `"> Do: round end" ends it; "> Combat: start ..." makes it a fight).`;
  }

  switch (v) {
    case "next": {
      // a PC's turn is left only on its player's word (#110): the first such turn stops it, and says so
      let n = Math.min(Math.max(parseInt(arg) || 1, 1), 20);
      const gone = globalThis.MalusFate?.passedOn?.(c);   // a PC out of the encounter on their own turn (#138): it has passed on already
      if (gone && !--n) return `It is ${c.combatant?.name ?? c.combatant?.actor?.name}'s turn: ${gone}'s ended as they left the encounter, so nobody was passed over.${sheetText(c)}`;
      for (let i = 0; i < n; i++) {
        const held = await holdFor(c, cmd.trim(), i);
        if (held) return held;
        await c.nextTurn();
        await orderSet(c);
      }
      return null;
    }
    case "previous": case "back": await c.previousTurn(); return null;
    case "round": { const held = await holdFor(c, cmd.trim()); if (held) return held; await c.nextRound(); await orderSet(c); return null; }
    case "turn": {
      const t = tokensFor(scene, arg)[0];
      const i = c.turns.findIndex((cb) => cb.tokenId === t?.id);
      if (i < 0) return `"> Combat: turn ${arg}": nobody of that name is in the combat.`;
      if (i !== c.turn) { const held = await holdFor(c, cmd.trim()); if (held) return held; }
      await c.update({ turn: i });
      return null;
    }
    case "add": case "join": {
      const { made, missing, mounts, rigs, out } = await addTokens(c, scene, words(arg), false);
      await readyArms(actorsOf(made));
      await rollFor(c, made.map((cb) => cb.id));
      const miss = missing.length ? ` No token on the scene matched: ${missing.join(", ")}.` : "";
      const psych = made.length ? await psychPart(c, scene, made) : "";   // a joiner's Fear or Terror, and what it now faces
      const ridden = mountsText(mounts) + rigsText(rigs) + outText(out);
      return made.length || miss || ridden ? `Added to the combat: ${made.map((cb) => cb.name).join(", ") || "nobody"}. Initiative order now: ${order(c)}.${miss}${ridden}${psych}` : null;
    }
    case "remove": case "flee": case "fled": case "drop": {
      const ids = words(arg).flatMap((n) => tokensFor(scene, n)).map((t) => c.combatants.find((cb) => cb.tokenId === t.id)?.id).filter(Boolean);
      if (ids.length) await c.deleteEmbeddedDocuments("Combatant", ids);
      return null;
    }
    case "defeated": case "down": case "dead": {
      for (const t of words(arg).flatMap((n) => tokensFor(scene, n))) {
        const cb = c.combatants.find((x) => x.tokenId === t.id);
        if (cb) await cb.update({ defeated: true });
      }
      return null;
    }
    case "end": case "over": case "stop":
      await c.delete();
      return null;
    default:
      return `"> Combat: ${cmd}" wasn't understood. Use start, next, add, remove, defeated, turn or end.`;
  }
}

// ---------------------------------------------------------------- wiring
const CSS = `
  #malus-combat{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:65;display:flex;align-items:center;gap:12px;
    max-width:calc(100vw - 640px);min-width:360px;padding:5px 12px;background:linear-gradient(#2a1612f2,#170d0bf2);color:#f2e8d0;
    border:2px solid #8e3b2c;border-radius:10px;box-shadow:0 3px 14px #000a;font-family:Signika,sans-serif;pointer-events:auto}
  #malus-combat[hidden]{display:none}
  #malus-combat.mc-mine{border-color:#e0b252;box-shadow:0 0 18px #e0b25288,0 3px 14px #000a}
  #malus-combat .mc-head{font-weight:bold;letter-spacing:1px;text-transform:uppercase;font-size:13px;color:#f0b8a0;white-space:nowrap}
  #malus-combat .mc-swords{color:#e05a3a}
  #malus-combat .mc-round{margin-left:8px;padding:1px 7px;background:#5a2318;border-radius:8px;color:#ffd9c4;font-size:12px}
  #malus-combat .mc-now{font-size:15px;white-space:nowrap}
  #malus-combat.mc-mine .mc-now{color:#ffd77a}
  #malus-combat .mc-order{display:flex;gap:6px;list-style:none;margin:0;padding:0;overflow:hidden}
  #malus-combat .mc-order li{position:relative;display:flex;flex-direction:column;align-items:center;width:40px;opacity:.6;font-size:10px;line-height:1.1}
  #malus-combat .mc-order li .mc-n{position:absolute;top:-2px;right:0;padding:0 3px;background:#5a2318;border-radius:6px;color:#ffd9c4;font-size:10px}
  #malus-combat .mc-order li .mc-adv{position:absolute;top:-3px;left:1px;min-width:13px;height:13px;padding:0 1px;box-sizing:border-box;background:#6666ff;border:1px solid #e8d28a;border-radius:7px;color:#fff;font-size:9px;font-weight:bold;line-height:11px;text-align:center}
  #malus-combat .mc-order li img{width:30px;height:30px;border:1px solid #6a4a3a;border-radius:50%;object-fit:cover;background:#000}
  #malus-combat .mc-order li span{max-width:40px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #malus-combat .mc-order li.mc-cur{opacity:1;font-weight:bold;color:#ffd77a}
  #malus-combat .mc-end{flex:none;width:auto;height:26px;margin:0;padding:0 10px;line-height:22px;font-size:13px;white-space:nowrap;
    background:#5a2318;color:#ffd77a;border:1px solid #e0b252;border-radius:6px;cursor:pointer}
  #malus-combat .mc-end:hover{background:#7a3020}
  #malus-combat .mc-end.mc-asked{animation:mcAsk 1.2s ease-in-out 3;box-shadow:0 0 10px #e0b252}
  @keyframes mcAsk{50%{background:#8e3b2c}}
  #malus-combat .mc-order li.mc-cur img{border:2px solid #ffd77a;box-shadow:0 0 8px #ffd77a}
  #malus-combat .mc-order li.mc-down{opacity:.3;text-decoration:line-through}
  #malus-combat-flash{position:fixed;top:28%;left:50%;transform:translate(-50%,-50%) scale(.9);z-index:80;pointer-events:none;text-align:center;
    padding:18px 48px;background:radial-gradient(#2a1410f0,#120806e8);border:3px solid #8e3b2c;border-radius:14px;color:#f8e9d4;
    box-shadow:0 0 40px #000c;animation:mcIn .35s ease-out forwards;transition:opacity .6s,transform .6s}
  #malus-combat-flash.mc-mine{border-color:#e0b252;box-shadow:0 0 50px #e0b25299}
  #malus-combat-flash .mc-f-title{font-family:"Modesto Condensed",Signika,serif;font-size:46px;font-weight:bold;letter-spacing:2px;text-shadow:0 2px 6px #000}
  #malus-combat-flash.mc-mine .mc-f-title{color:#ffd77a}
  #malus-combat-flash .mc-f-sub{font-size:17px;color:#e8b8a0;margin-top:2px}
  #malus-combat-flash.mc-out{opacity:0;transform:translate(-50%,-60%) scale(.95)}
  @keyframes mcIn{from{opacity:0;transform:translate(-50%,-50%) scale(.7)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`;

Hooks.once("init", () => {
  game.settings.register("malus-narrator", "combatVoice", {
    name: "Narrator announces combat turns",
    hint: "When a combat turn changes, the narrator says whose turn it is (on this computer).",
    scope: "client", config: true, type: Boolean, default: true,
  });
});

Hooks.once("ready", () => {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const c = current();
  if (c) { lastKey = turnKey(c); lastCombat = c.id; }   // no fanfare on reload
  drawBanner();
  for (const h of ["createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant", "canvasReady"]) {
    Hooks.on(h, refresh);
  }
  // the banner's Advantage counts follow the sheets and the chips' switch (#86)
  Hooks.on("updateActor", (a, ch) => { if (touchesAdvantage(ch) && current()) refresh(); });
  Hooks.on("updateActorDelta", (d, ch) => { if (touchesAdvantage(ch) && current()) refresh(); });
  Hooks.on("updateToken", (t, ch) => { if (ch?.delta && touchesAdvantage(ch.delta) && current()) refresh(); });
  Hooks.on("updateSetting", (st) => { if (st?.key === "malus-narrator.advantageChips") refresh(); });
  Hooks.on("malusAdvantageChips", () => refresh());
  setInterval(() => pollDM().catch((e) => console.error("Malus combat | poll", e)), 2000);
  globalThis.MalusCombat = { line: run, join: joinGroup };   // one "> Combat:" line, for the run fight.js plays in order (#88); a spell's creatures (#176)
  console.log("Malus combat | ready");
});
