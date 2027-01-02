// Malus Narrator: practice nights in Foundry (practice players, issue #100 Build 1; brief
// project-files/briefs/practice-players.md, sections 2, 3 and 6). Three parts, each only on its own login:
//   - a practice login (user flag world.practice): the stand-in's hands. What its window shows is kept (take()), and
//     act() does one action as that player would: a chat line typed, a button clicked, its own token dragged, a door,
//     a target, a popup answered, a Fortune spend from the result's own menu. Foundry refuses what a player may not do.
//   - the hidden Claude login: the night's recorder (record.start/take): who changed what, with the time, so
//     practice_checks.py can tell a PC's own player from the DM's hand.
//   - a window with a person's speakers, a Gamemaster's or the owner's seat (#168): the night's sound off and back (a
//     socket message from the Claude login), and its volumes reported for the PC step's check. Foundry Tube is held off
//     by whichever window is the table, the hidden login's too.
// windows.mjs drives all three over the browsers' debug ports. Nothing here talks to the DM or the bridge.
import * as E from "./practice-engine.js";
import { setInterval, clearInterval, setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { currentPC } from "./panel.js";
import { clearStaleOppose, ownSecond } from "./fight.js";
import { isCounter, isFight } from "./rounds-engine.js";
import { ownSeat } from "./party.js";
import { tableGM } from "./table.js";   // which window acts as the table (#135)

const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const VOL_KEYS = ["globalPlaylistVolume", "globalAmbientVolume", "globalInterfaceVolume"];
const VOL_STORE = "malusPracticeVolumes";
const now = () => Date.now() / 1000;
const isPracticeLogin = (u) => !!u?.getFlag?.("world", "practice");

// ---------- a stand-in's hands ----------
let seen = [];
function keepSeen(m) {
  try {
    if (!m.visible) return;
    const line = E.seenLine({ speaker: m.speaker?.alias ?? m.author?.name, content: m.content || m.flavor,
      whisper: (m.whisper ?? []).length > 0, mine: m.author?.id === game.user.id, roll: !!m.isRoll || m.type === "test" });
    if (line) seen.push(line);
    if (seen.length > 200) seen = seen.slice(-200);
  } catch (e) { console.warn("Malus practice | seen", e); }
}

function buttonEls() {
  const els = [...document.querySelectorAll(".mdm-chat-preset button, .mdm-preset:not([hidden]) button")];
  const seenL = new Set();
  return els.filter((b) => { const l = b.textContent.trim(); if (!l || seenL.has(l)) return false; seenL.add(l); return true; });
}
const buttons = () => buttonEls().map((b) => b.textContent.trim());

// buttons on the cards in this window's chat (a price card's Pay, a sale's Sell, a paper's Open): the newest ten
// messages' own, never a roll preset's (those are buttonEls). The system's card buttons may be links: of those only an
// attack card's Dual Wield counts, the second strike being its player's to take (#122)
const DUAL = /dual.?wield/i;
const ofDual = (b) => DUAL.test(`${b.textContent} ${b.dataset?.action ?? ""}`);
// the second strike is its own player's: the other one pressed it too, and nothing came of it (#204). The button sits on the
// result's card, which speaks for the one who was struck: whose attack it was is in its test
function mineCard(el) {
  const m = game.messages?.get?.(el.dataset?.messageId), pc = currentPC();
  let striker = null;
  try { striker = m?.system?.opposedTest?.attackerTest?.actor?.id ?? null; } catch {}   // (a card whose actor is gone may throw)
  if (striker) return !!pc && striker === pc.id;
  return !m || (pc && m.speaker?.actor ? m.speaker.actor === pc.id : m.author?.id === game.user.id);
}
function cardEls() {
  const msgs = [...document.querySelectorAll("#chat .chat-message, .chat-log .chat-message")].slice(-10);
  return msgs.flatMap((m) => [...m.querySelectorAll("button, a.chat-button, a[data-action]")].filter((b) => !ofDual(b) || mineCard(m)))
    .filter((b) => b.tagName !== "A" || ofDual(b))
    .filter((b) => !b.disabled && b.textContent.trim() && !b.closest(".mdm-chat-preset, .mdm-preset"));
}
const cards = () => [...new Set(cardEls().map((b) => b.textContent.trim()))];

// a paper this login may read, opened and read back: its name and the start of its text
async function openPaper(want) {
  const can = game.journal.filter((j) => j.testUserPermission(game.user, "OBSERVER"));
  const i = E.pickName(can.map((j) => j.name), want);
  if (i < 0) return `refused: you hold no paper called "${want}"`;
  const j = can[i];
  try { j.sheet?.render(true); } catch {}
  const text = E.plain([...j.pages].filter((p) => p.testUserPermission(game.user, "OBSERVER"))
    .map((p) => p.text?.content ?? "").join(" "), 700);
  return `opened "${j.name}"${text ? `: ${text}` : " (nothing you can read on it)"}`;
}

function popupEls() {
  return [...document.querySelectorAll(".application button, .window-app button, .dialog button, #malus-ready button, .malus-ready button, #malus-pick button")]
    .filter((b) => b.offsetParent !== null && !b.disabled && b.textContent.trim());
}

// the tutorial's Tips box (tips.js) beside this window's chat: each tip it shows, once, as a line of what the window saw
// (Build 4: a newcomer learns from it as a person would read it)
const tipsTold = new Set();
let tipsRun = null;
function newTips() {
  let v = null, run = null;
  try { v = globalThis.MalusTips?.view?.(); run = globalThis.MalusTips?.state?.()?.started ?? null; } catch {}
  if (run !== tipsRun) { tipsRun = run; tipsTold.clear(); }          // a new tutorial run shows its tips again
  const out = [];
  for (const t of v?.list ?? []) {
    if (!t?.id || tipsTold.has(t.id)) continue;
    tipsTold.add(t.id);
    out.push(`TIP (in the Tips box beside your chat): ${E.plain(t.title, 120)}: ${E.plain(t.text, 500)}`);
  }
  return out;
}
const takeSeen = () => { const s = [...seen, ...newTips()]; seen = []; return s; };

// any button this window shows, by its words: a roll's or a fight's, a popup's (the pick too), a card's in the chat
// (newest first), the banner's End my turn (Build 4: a newcomer presses what it sees)
function pressEl(want) {
  const end = document.querySelector("#malus-combat .mc-end");
  const groups = [["roll", buttonEls()], ["popup", popupEls()], ["card", cardEls().reverse()], ["end", end && !end.disabled ? [end] : []]];
  for (const [kind, els] of groups) {
    const i = E.pickName(els.map((b) => b.textContent.trim()), want);
    if (i >= 0) return { kind, el: els[i], label: els[i].textContent.trim() };
  }
  return null;
}

function sheet() {
  const a = currentPC();
  if (!a) return "(no character)";
  const s = a.system ?? {};
  const st = s.status ?? {};
  const v = (x) => x?.value ?? x ?? "?";
  const conds = [...(a.statuses ?? [])].join(", ") || "none";
  const weapons = (a.itemTypes?.weapon ?? []).filter((w) => w.system?.equipped?.value ?? w.system?.isEquipped ?? true)
    .map((w) => w.name).slice(0, 4).join(", ") || "none";
  const skills = (a.itemTypes?.skill ?? []).map((k) => [k.name, Number(k.system?.total?.value ?? 0)])
    .sort((x, y) => y[1] - x[1]).slice(0, 10).map(([n, t]) => `${n} ${t}`).join(", ");
  return `${a.name}: Wounds ${v(st.wounds)}/${st.wounds?.max ?? "?"}, Fortune ${v(st.fortune)}, Fate ${v(st.fate)}, `
    + `Resolve ${v(st.resolve)}, Advantage ${v(st.advantage)}. Conditions: ${conds}. Weapons: ${weapons}. Best skills: ${skills}.`;
}

function myToken() {
  const a = currentPC();
  return a ? canvas.tokens?.placeables.find((t) => t.actor?.id === a.id || t.document.actorId === a.id) ?? null : null;
}

function blocked(tok, dest) {
  const o = tok.center, half = canvas.grid.size / 2;
  const to = { x: dest.x + half, y: dest.y + half };
  try {
    if (typeof tok.checkCollision === "function") return !!tok.checkCollision(to, { origin: o, type: "move", mode: "any" });
  } catch {}
  try { return !!CONFIG.Canvas.polygonBackends.move.testCollision(o, to, { type: "move", mode: "any" }); } catch { return false; }
}

// who this window's user sees standing where its token would end (stack.js), or null
const standingAt = (tok, dest) => { try { return globalThis.MalusStack?.wouldRefuse?.(tok.document, dest) ?? null; } catch { return null; } };

async function move(m) {
  const tok = myToken();
  if (!tok) return "refused: your character has no token on this map";
  let dest;
  if (m.to) {
    const others = canvas.tokens.placeables.filter((t) => t !== tok && t.visible && !t.document.hidden);
    const i = E.pickName(others.map((t) => t.name), m.to);
    if (i < 0) return `refused: you see no "${m.to}" on the map`;
    const t = others[i];
    // the free neighbouring square nearest to where it comes from (token stacking, #106)
    const snapped = (c) => { try { return canvas.grid.getSnappedPoint(c, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER }); } catch { return c; } };
    dest = E.besideOf(tok.document.x, tok.document.y, t.document.x, t.document.y, canvas.grid.size,
      (c) => (c.x === tok.document.x && c.y === tok.document.y ? false : !!standingAt(tok, snapped(c))));
    if (!dest) return `refused: no free square beside ${t.name}`;
  } else {
    dest = E.moveBy(tok.document.x, tok.document.y, m.yards, m.direction, canvas.grid.size, Number(canvas.scene.grid.distance) || 2);
  }
  if (!dest) return "refused: no such move";
  try { dest = canvas.grid.getSnappedPoint(dest, { mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER }); } catch {}
  if (blocked(tok, dest)) return "refused: a wall or a closed door is in the way";
  // a practice player is a player: a square where someone it can see is standing is refused (#106)
  const who = standingAt(tok, dest);
  if (who) return `refused: ${who} is standing there`;
  const was = { x: tok.document.x, y: tok.document.y }, since = Date.now();
  try {
    if (typeof tok.document.move === "function") await tok.document.move({ x: dest.x, y: dest.y });
    else await tok.document.update({ x: dest.x, y: dest.y });
  } catch (e) { return `refused: ${e.message ?? e}`; }
  const got = await settled(tok, was, dest, since);
  const said = E.moveResult(was, got, dest, canvas.grid.size, Number(canvas.scene.grid.distance) || 2);
  if (said) return said;
  const r = globalThis.MalusStack?.refused?.().at(-1);
  if (r && Date.now() - r.at < 5000) return `refused: ${r.name} is standing there`;
  // a practice player is a player: past its PC's combat move the move is refused, with the yards left (#115)
  const far = globalThis.MalusMoveLimit?.refused?.().at(-1);
  return far && Date.now() - far.at < 5000 ? `refused: ${far.line}` : "refused: the move did not happen";
}

// Where the token stands once its move is over. Foundry 14 can resolve move() before the new position is stored, so a
// read right after it saw no move (night 2026-12-18_2211: the move landed, the stand-in was told "refused", #116). The
// animation first, then a short poll: done at the destination, on a refusal told since `since`, when it stopped part
// way, or after 5 seconds.
async function settled(tok, was, dest, since) {
  const end = Date.now() + 5000, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const at = () => ({ x: tok.document.x, y: tok.document.y });
  const same = (a, b) => a.x === b.x && a.y === b.y;
  const told = () => [globalThis.MalusStack?.refused?.().at(-1), globalThis.MalusMoveLimit?.refused?.().at(-1)]
    .some((x) => x && x.at >= since);
  try { const p = tok.movementAnimationPromise; if (p) await Promise.race([p, wait(5000)]); } catch {}
  let last = at(), still = 0;
  while (Date.now() < end && !same(last, dest) && !told()) {
    await wait(150);
    const now = at();
    still = same(now, last) ? still + 1 : 0;
    last = now;
    if (!same(now, was) && still >= 6) break;   // stopped part way for about a second: Foundry cut it short
  }
  return at();
}

async function door(want) {
  const tok = myToken();
  const doors = (canvas.walls?.placeables ?? []).filter((w) => w.document.door && w.doorControl?.visible !== false);
  if (!doors.length) return "refused: no door you can see";
  const name = (w) => String(w.document.getFlag?.("world", "doorName") ?? w.document.getFlag?.("world", "label") ?? "door");
  let i = E.pickName(doors.map(name), want);
  if (i < 0 && tok) {
    const c = tok.center, mid = (w) => ({ x: (w.document.c[0] + w.document.c[2]) / 2, y: (w.document.c[1] + w.document.c[3]) / 2 });
    const d = doors.map((w) => Math.hypot(mid(w).x - c.x, mid(w).y - c.y));
    i = d.indexOf(Math.min(...d));
  }
  const w = doors[i];
  if (!w) return "refused: no such door";
  if (w.document.ds === CONST.WALL_DOOR_STATES.LOCKED) return "the door is locked";
  try { await w.document.update({ ds: w.document.ds === CONST.WALL_DOOR_STATES.OPEN ? CONST.WALL_DOOR_STATES.CLOSED : CONST.WALL_DOOR_STATES.OPEN }); }
  catch (e) { return `refused: ${e.message ?? e}`; }
  return w.document.ds === CONST.WALL_DOOR_STATES.OPEN ? "the door is open" : "the door is shut";
}

async function spend(kind) {
  const a = currentPC();
  const m = [...game.messages.contents].reverse().find((x) => x.isAuthor && (x.type === "test" || x.system?.test || x.isRoll)
    && (!a || x.speaker?.actor === a.id));
  if (!m) return "refused: no roll of yours to spend on";
  const li = document.querySelector(`.chat-message[data-message-id="${m.id}"]`) ?? document.querySelector(`[data-message-id="${m.id}"]`);
  let opts = [];
  try { opts = ui.chat._getEntryContextOptions?.() ?? []; } catch {}
  try { Hooks.callAll("getChatMessageContextOptions", ui.chat, opts); } catch {}
  const rx = E.SPEND[kind];
  const o = opts.find((x) => rx.test(game.i18n.localize(x.name ?? x.label ?? "")));
  if (!o) return `refused: no "${kind}" on your last roll's menu`;
  try {
    const cond = o.condition ?? o.visible;
    if (typeof cond === "function" && !cond(li)) return `refused: you cannot ${kind} that roll`;
    await (o.callback ?? o.onClick)?.(li);
  } catch (e) { return `refused: ${e.message ?? e}`; }
  return `spent: ${kind}`;
}

// ---------- an attack from the sheet (#110 follow-up, brief rule-zero-check-gaps.md) ----------
// A stand-in's roll that means an attack, on its PC's own turn in a fight, is the weapon's own roll at the foe it names,
// as a player's click on the weapon is: the system and the fight engine take it (#88 B2 when no foe is targeted).
const equippedWeapons = (actor) => (actor?.itemTypes?.weapon ?? [])
  .filter((w) => w.system?.isEquipped ?? w.system?.equipped?.value ?? false);
function ownTurnOf(actor) {
  const tok = myToken();
  return (game.combats?.contents ?? [...(game.combats ?? [])]).some((c) => isFight(c) && !!c.combatant
    && (c.combatant.actorId === actor.id || c.combatant.actor?.id === actor.id || (!!tok && c.combatant.tokenId === tok.id)));
}
// an attack on this PC waits for its defence: its oppose flag points at an open handler (fight.js openHandler); a
// stale flag from a finished test is no defence, and clearStaleOppose takes it off before the weapon's roll
function waitsForDefence(actor) {
  const id = actor?.flags?.oppose?.opposeMessageId;
  const m = id ? game.messages?.get?.(id) : null;
  return m?.type === "handler" && !m.system?.opposedData?.resultMessageId;
}
function sheetAttackOf(actor, roll) {
  const ws = equippedWeapons(actor);
  const unarmed = game.wfrp4e?.config?.systemItems?.unarmed ?? null;
  const atk = E.sheetAttack(roll, ws.map((w) => ({ name: w.name, ranged: w.system?.attackType === "ranged" || !!w.system?.isRanged,
    shield: Number(w.system?.properties?.qualities?.shield?.value ?? 0) > 0,
    brawling: String(w.system?.weaponGroup?.value ?? "").toLowerCase() === "brawling" })),
  { ownTurn: ownTurnOf(actor), defending: waitsForDefence(actor), unarmed: !!unarmed });
  if (!atk) return null;
  // bare hands: the system's Unarmed item made for this roll alone (as fight.js touchAttack does), never put on the sheet
  const weapon = atk.i >= 0 ? ws[atk.i] : new globalThis.Item.implementation(globalThis.foundry.utils.deepClone(unarmed), { parent: actor });
  return { weapon, on: atk.on };
}
// no foe of that name in sight: no target at all, so a target left from before is not the one rolled at
function releaseTargets() {
  try { if (canvas.tokens?.setTargets) { canvas.tokens.setTargets([], { mode: "replace" }); return; } } catch {}
  for (const t of [...(game.user?.targets ?? [])]) { try { t.setTarget(false, { releaseOthers: false }); } catch {} }
}
async function rollWeapon(actor, { weapon, on }) {
  let at = "", missed = "";
  if (on) {
    const mine = myToken();
    const ts = (canvas.tokens?.placeables ?? []).filter((t) => t.visible && !t.document?.hidden && t !== mine);
    const i = E.pickName(ts.map((t) => t.name), on);
    if (i >= 0) { ts[i].setTarget(true, { releaseOthers: true }); at = ts[i].name; } else { releaseTargets(); missed = ` (no "${on}" in sight)`; }
  }
  await clearStaleOppose(actor);
  if (weapon.system?.loading && !weapon.system.loaded?.value) return reloadWeapon(actor, weapon);
  const t = await actor.setupWeapon(weapon, { skipDialog: true });
  if (!t) { const no = ownSecond(actor, weapon); return no ? `refused: ${no.player}` : `refused: no weapon "${weapon.name}"`; }   // stopped before its dice (#200)
  await t.roll();
  return `rolled an attack with ${weapon.name}${at ? ` at ${at}` : ""} from the sheet${missed}`;
}

// A roll button clicked, and what came of it (#136, night 2026-12-25_2000: two stand-ins pressed an owed Fear test's
// button 44 times and were told "rolled" each time, while the system's roll window stood open unseen, so tests.js openOwed
// answered "open" and the fight never went on). A roll window of the system's that is up on this PC is sent as a player's
// click on its Roll would; "rolled" is said only once a message of this login's own has come.
// An empty pistol or crossbow: a click on it rolls no attack, the system opens its reload test's own window instead and
// waits for it (second practice night, 2026-12-30: 30 shots with a fired pistol, each a hand hung for 30 seconds on a window
// nobody saw, and the fight stood still). That window is sent as a player's click on its Roll would.
async function reloadWeapon(actor, weapon) {
  const mine = () => (game.messages?.contents ?? []).filter((m) => m.author?.id === game.user.id).length;
  const n = mine(), sent = new Set();
  Promise.resolve().then(() => actor.setupWeapon(weapon, { skipDialog: true })).catch(() => {});   // it answers with no attack, or with an error
  for (let t = 0; t < ROLL_WAIT_MS; t += 250) {
    await new Promise((r) => setTimeout(r, 250));
    if (mine() > n) return `your ${weapon.name} is empty, so you rolled its reload test instead of an attack: that is your Action`;
    const w = rollWindow(actor);
    if (w && !sent.has(w)) { sent.add(w); sendWindow(w); }
  }
  return `refused: your ${weapon.name} is empty and no reload test came: fight with something else`;
}
let ROLL_WAIT_MS = 5000;
const rollWindow = (pc) => [...(globalThis.foundry?.applications?.instances?.values?.() ?? [])]
  .find((w) => typeof w?.bypass === "function" && w.rendered !== false && (!pc || !w.actor || w.actor.id === pc.id)) ?? null;
function sendWindow(w) {
  try {
    const f = w.form ?? w.element;
    if (typeof f?.requestSubmit === "function") f.requestSubmit();
    else (w.element?.querySelector?.('button[type="submit"]') ?? null)?.click?.();
    return true;
  } catch (e) { console.warn("Malus practice | a roll window", e); return false; }
}
async function clickRoll(el, label) {
  const mine = () => (game.messages?.contents ?? []).filter((m) => m.author?.id === game.user.id).length;
  const n = mine(), pc = currentPC(), sent = new Set();
  el.click();
  for (let t = 0; t < ROLL_WAIT_MS; t += 250) {
    await new Promise((r) => setTimeout(r, 250));
    if (mine() > n) return `rolled: ${label}`;
    const w = t >= 250 ? rollWindow(pc) : null;       // a breath for the button's own roll first
    if (w && !sent.has(w)) { sent.add(w); sendWindow(w); }
  }
  return `pressed "${label}", and no roll came of it${sent.size ? " (its roll window was sent and rolled nothing)" : ""}: say so out of character and play on`;
}

// A button on a card in the chat clicked. One that opens a roll window of the system's (an attack card's Dual Wield, #122)
// leaves it open unseen, as a roll button did in #136: that window is sent too, and what came of it is said.
let CARD_WAIT_MS = 1500;
async function clickCard(el) {
  const label = el.textContent.trim(), pc = currentPC(), was = rollWindow(pc);
  el.click();
  for (let t = 0; t < CARD_WAIT_MS; t += 250) {
    await new Promise((r) => setTimeout(r, 250));
    const w = rollWindow(pc);
    if (w && w !== was) { sendWindow(w); return `pressed ${label}, and sent the roll window it opened`; }
  }
  return `pressed ${label}`;
}

async function act(a) {
  if (!a || typeof a !== "object") return "nothing";
  const line = E.chatLine(a);
  if (line != null) {
    try { await ui.chat.processMessage(line); } catch (e) { return `refused: ${e.message ?? e}`; }
    return a.say ? "said" : a.me ? "done" : a.ooc ? "said out of character" : a.whisper ? "whispered to the GM" : "asked the rules clerk";
  }
  if ("wait" in a) return "waited";
  if (a.look) { try { await globalThis.MalusLook?.look(); } catch {} return "looked"; }
  if (a.sheet) {
    const actor = currentPC();
    if (!actor) return "refused: you have no character";
    try { actor.sheet?.render(true); setTimeout(() => { try { actor.sheet?.close(); } catch {} }, 8000); } catch {}
    return `opened your sheet: ${sheet()}`;
  }
  if (a.press) {
    const p = pressEl(a.press);
    if (!p) return `refused: you see no button "${a.press}"`;
    if (p.kind === "roll" && /^roll\b/i.test(p.label)) return clickRoll(p.el, p.label);
    if (p.kind === "card") return clickCard(p.el);
    p.el.click();
    if (p.kind === "end") return "pressed End my turn";
    return p.kind === "roll" ? `chose: ${p.label}` : `pressed ${p.label}`;
  }
  if ("roll" in a) {
    const els = buttonEls(), labels = els.map((b) => b.textContent.trim());
    const i = a.unasked ? -1 : E.pickButton(labels, a.roll);
    if (i >= 0) return clickRoll(els[i], labels[i]);
    const actor = currentPC();
    if (!actor || !a.roll) return "refused: no button waiting";
    try {
      const atk = sheetAttackOf(actor, a.roll);
      if (atk) return await rollWeapon(actor, atk);
      const t = await actor.setupSkill(a.roll, { skipDialog: true });
      if (!t) return `refused: no skill "${a.roll}"`;
      await t.roll();
      return `rolled ${a.roll} from the sheet`;
    } catch (e) { return `refused: ${(ownTurnOf(actor) ? E.noSuchWeapon(a.roll, equippedWeapons(actor)) : null) ?? e.message ?? e}`; }
  }
  if (a.defend || a.hit) {
    const els = buttonEls(), labels = els.map((b) => b.textContent.trim());
    const i = E.fightButton(labels, a);
    if (i < 0) return `refused: no such choice is waiting${labels.length ? `. Your buttons: ${labels.join(", ")}` : ""}`;
    els[i].click();
    return `chose: ${labels[i]}`;
  }
  if (a.spend) return spend(a.spend);
  if (a.move) return move(a.move);
  if (a.door) return door(a.door);
  if (a.target) {
    const ts = canvas.tokens.placeables.filter((t) => t.visible && !t.document.hidden);
    const i = E.pickName(ts.map((t) => t.name), a.target);
    if (i < 0) return `refused: you see no "${a.target}"`;
    ts[i].setTarget(true, { releaseOthers: true });
    return `targeted ${ts[i].name}`;
  }
  if (a.answer) {
    const pick = (els) => els[E.pickName(els.map((b) => b.textContent.trim()), a.answer)];
    const popup = pick(popupEls());
    if (popup) { popup.click(); return `pressed ${popup.textContent.trim()}`; }
    const card = pick(cardEls().reverse());                               // the newest card first
    if (card) return clickCard(card);
    if (pressEl(a.answer)) return act({ press: a.answer });               // a fight button or End my turn (#138)
    return "refused: no such button on a popup or a card";
  }
  if (a.open) return openPaper(a.open);
  if (a.end) {                                                     // the banner's End my turn (#110 A4)
    const b = document.querySelector("#malus-combat .mc-end");
    const on = document.querySelector("#malus-combat .mc-now")?.textContent.trim();
    if (!b || b.disabled) return `refused: no End my turn button${on ? `: the fight banner says ${on}` : ""}`;
    b.click();
    return "pressed End my turn";
  }
  return "refused: unknown action";
}

// ---------- the recorder (the hidden Claude login) ----------
const rec = { on: false, events: [], wounds: new Map(), turn: null, combats: 0, combatSeen: false };
const userOf = (id) => game.users.get(id);
const W = (a) => Number(a?.system?.status?.wounds?.value ?? NaN);
function push(kind, data, userId) {
  if (!rec.on) return;
  const u = userOf(userId);
  rec.events.push({ t: now(), kind, user: u?.name ?? "system", gm: !!u?.isGM, ...data });
  if (rec.events.length > 5000) rec.events.splice(0, 1000);
}
function seeActor(actor, changes, userId) {
  if (!rec.on || !actor) return;
  const key = actor.uuid, w = W(actor), was = rec.wounds.get(key);
  if (Number.isFinite(w) && Number.isFinite(was) && w !== was)
    push("wounds", { actor: actor.token?.name ?? actor.name, pc: actor.type === "character", from: was, to: w }, userId);
  if (Number.isFinite(w)) rec.wounds.set(key, w);
  if (actor.type === "character" && changes) {
    const keys = Object.keys(foundry.utils.flattenObject(changes)).filter((k) => !/^(_id|_stats|flags|system\.status\.(wounds|advantage))/.test(k));
    if (keys.length) push("sheet", { actor: actor.name, pc: true, keys }, userId);
  }
}
function startRecord() {
  rec.on = true; rec.events = []; rec.turn = null; rec.combatSeen = false;
  rec.wounds = new Map();
  for (const s of game.scenes) for (const t of s.tokens) { const w = W(t.actor); if (t.actor && Number.isFinite(w)) rec.wounds.set(t.actor.uuid, w); }
  for (const a of game.actors) { const w = W(a); if (Number.isFinite(w)) rec.wounds.set(a.uuid, w); }
  return true;
}
function takeRecord(stop = false) {
  const out = rec.events.splice(0);
  // the round counter's Combat (#75) is no fight (#110 E2)
  const fight = game.combats.some((c) => (c.started || c.round > 0) && !isCounter(c));
  if (stop) rec.on = false;
  return { events: out, fight, fightSeen: rec.combatSeen, fightOver: rec.combatSeen && !fight };
}
function initRecorder() {
  Hooks.on("updateActor", (a, ch, o, uid) => seeActor(a, ch, uid));
  Hooks.on("updateActorDelta", (d, ch, o, uid) => seeActor(d.parent?.actor, null, uid));
  Hooks.on("updateToken", (t, ch, o, uid) => {
    if ("delta" in ch || "actorData" in ch) seeActor(t.actor, null, uid);
    if ("x" in ch || "y" in ch) push("move", { token: t.name, pc: t.actor?.type === "character", ...(o?.malusStack ? { aside: true } : {}), ...(o?.malusMount ? { mount: true } : {}) }, uid);
  });
  const cond = (on) => (e, o, uid) => {
    const a = e.parent;
    if (!(a instanceof Actor)) return;
    for (const s of e.statuses ?? []) push("condition", { actor: a.token?.name ?? a.name, pc: a.type === "character", cond: s, on }, uid);
  };
  Hooks.on("createActiveEffect", cond(true));
  Hooks.on("deleteActiveEffect", cond(false));
  const items = (e, o, uid) => { const a = e.parent; if (a?.type === "character") push("sheet", { actor: a.name, pc: true, keys: [`items.${e.name}`] }, uid); };
  Hooks.on("createItem", items); Hooks.on("deleteItem", items);
  const fights = new Map();
  const seeFight = (c, fight, uid) => {
    const is = E.aFight(fights, c, fight);
    if (is === "on") rec.combatSeen = true;
    if (is) push("combat", { on: is === "on" }, uid);
  };
  for (const c of game.combats ?? []) E.aFight(fights, c, !isCounter(c));          // (those here already are no news)
  Hooks.on("createCombat", (c, o, uid) => seeFight(c, !isCounter(c), uid));
  Hooks.on("deleteCombat", (c, o, uid) => { seeFight(c, false, uid); fights.delete(c.id); });
  Hooks.on("updateCombat", (c, ch, o, uid) => {
    seeFight(c, !isCounter(c), uid);
    if ((!("turn" in ch) && !("round" in ch)) || isCounter(c)) return;
    rec.combatSeen = true;
    const cur = c.combatant, prev = rec.turn;
    push("turn", { round: c.round, turn: c.turn, combatant: cur?.name ?? "?", pc: cur?.actor?.type === "character",
      passed_from_pc: !!prev?.pc, passed: prev?.name ?? null, turn_started: prev?.t ?? null }, uid);
    rec.turn = { name: cur?.name, pc: cur?.actor?.type === "character", t: now() };
  });
  Hooks.on("createChatMessage", (m, o, uid) => {
    push("chat", { speaker: m.speaker?.alias ?? m.author?.name ?? "", text: E.plain(m.content || m.flavor, 400), mtype: m.type,
      whisper: (m.whisper ?? []).map((id) => userOf(id)?.name).filter(Boolean) }, uid ?? m.author?.id);
  });
}

// ---------- the night's sound ----------
function volumes() {
  const out = {};
  for (const k of VOL_KEYS) { try { out[k] = game.settings.get("core", k); } catch {} }
  return out;
}
// Foundry Tube (the music and the scene ambience) is a YouTube player the volumes do not reach, played from the table's
// window: while the night is on (still()), the window that is the table stops its layers now and every 20 seconds (the
// score starts fight music by itself)
let tubeTimer = null;
const stopTube = () => { if (!tableGM()) return; try { game.macros.getName("YouTube Music")?.execute({ args: { action: "stop" } }); } catch {} };
function holdTube(still) {
  if (tubeTimer) { clearInterval(tubeTimer); tubeTimer = null; }
  if (!still) return;
  stopTube();
  tubeTimer = setInterval(() => { if (still()) stopTube(); else holdTube(null); }, 20000);
}
const standInsIn = () => game.users.some((u) => u.active && isPracticeLogin(u));
const muted = () => !!localStorage.getItem(VOL_STORE);
async function mute(on) {
  holdTube(on ? muted : null);
  if (on) {
    if (!muted()) localStorage.setItem(VOL_STORE, JSON.stringify(volumes()));
    for (const k of VOL_KEYS) { try { await game.settings.set("core", k, 0); } catch {} }
  } else {
    let was = null;
    try { was = JSON.parse(localStorage.getItem(VOL_STORE) ?? "null"); } catch {}
    if (was) for (const [k, v] of Object.entries(was)) { try { await game.settings.set("core", k, v); } catch {} }
    localStorage.removeItem(VOL_STORE);
  }
  return volumes();
}

// ---------- the wall (brief section 9): a practice login never owns a campaign document ----------
// Code that hands papers, notes and journals to "the PC's players" would count a seated practice login (party.js
// practiceSeatOf) among them. On every GM window a change that gives a practice login any access to a document is
// taken out before it is saved, except on a sandbox copy (the run's own seat) and on sandbox-flagged documents.
const WALL_TYPES = ["JournalEntry", "JournalEntryPage", "Actor", "Item", "Scene", "Macro", "Playlist", "RollTable", "Cards"];
export function wallStrip(doc, data) {
  const ids = new Set(game.users.filter((u) => isPracticeLogin(u)).map((u) => u.id));
  if (!ids.size || !data) return [];
  const flagOf = (k) => doc?.getFlag?.("world", k) ?? doc?.parent?.getFlag?.("world", k) ?? data?.flags?.world?.[k];
  if (flagOf("tutorialCopy") || flagOf("sandbox") || flagOf("tutorial")) return [];
  const out = [];
  if (data.ownership && typeof data.ownership === "object") {
    for (const id of Object.keys(data.ownership)) if (ids.has(id) && Number(data.ownership[id]) > 0) { data.ownership[id] = 0; out.push(id); }
  }
  for (const k of Object.keys(data)) {
    const m = /^ownership\.(.+)$/.exec(k);
    if (m && ids.has(m[1]) && Number(data[k]) > 0) { data[k] = 0; out.push(m[1]); }
  }
  return out;
}
function initWall() {
  const warn = (doc, ids) => { if (ids.length) console.warn(`Malus practice | kept ${ids.map((i) => game.users.get(i)?.name).join(", ")} out of ${doc.documentName} ${doc.name}`); };
  for (const t of WALL_TYPES) {
    Hooks.on(`preCreate${t}`, (doc, data) => warn(doc, wallStrip(doc, data)));
    Hooks.on(`preUpdate${t}`, (doc, changes) => warn(doc, wallStrip(doc, changes)));
  }
}

// ---------- between two runs (#204) ----------
// What the last run left open is let go in the window that runs the fights: a second strike, a blow at a goblin that the reset had
// cleared away and a hit that waited for Fortune came in after the clean-up, and the next run's DM spent its first words on them.
const clearHere = async () => { try { return (await globalThis.MalusFight?.letAllGo?.("tutorial")) ?? 0; } catch (e) { console.warn("Malus practice | clear", e); return 0; } };
const runsFights = () => !!globalThis.MalusFight?.tableGM?.();

let heard = [], cleared = null;
export function initPractice() {
  if (game.user.isGM) initWall();
  const api = { build: E.BUILD };
  if (isPracticeLogin(game.user)) {
    Hooks.on("createChatMessage", keepSeen);
    Object.assign(api, {
      role: "stand-in",
      take: takeSeen,
      sheet, buttons, cards, pc: () => currentPC()?.name ?? null, act,
      scene: () => canvas.scene?.name ?? null,
    });
  }
  if (game.user.isGM && game.user.name === "Claude") {
    initRecorder();
    game.socket.on(SOCKET, (m) => {
      if (m?.practiceVolumes && m.to === game.user.id) heard.push(m);
      if (m?.practiceCleared != null && m.to === game.user.id) cleared = m.practiceCleared;
      if (m?.stackEvent) push("stack", m.stackEvent, null);      // the watcher's window is another one (stack.js, #106)
      if (m?.handsEvent) push("hands", m.handsEvent, null);      // a held turn, a player's own end, a refused move (#110)
    });
    Object.assign(api, {
      role: "recorder",
      stack: (e) => push("stack", e, null),                      // the watcher is this window
      hands: (e) => push("hands", e, null),                      // this window is the table (the only Gamemaster in, #110)
      record: { start: startRecord, take: takeRecord },
      // the sound of every window with a person's speakers: "mute" | "unmute" | "ask"; each answers this login. This
      // window has none of its own (its browser is muted), and holds Foundry Tube off while it is the table
      sound: (what) => {
        heard = [];
        if (what !== "ask") holdTube(what === "mute" ? () => true : null);
        game.socket.emit(SOCKET, { practiceSound: what, from: game.user.id });
        return true;
      },
      heard: () => heard.slice(),
      // the last run's open blows let go; how many comes back a moment later (null until then)
      clear: () => { cleared = null; if (runsFights()) clearHere().then((n) => { cleared = n; }); else game.socket.emit(SOCKET, { practiceClear: true, from: game.user.id }); return true; },
      cleared: () => cleared,
      ownSeat: (id) => ownSeat(game.users.get(id)),              // windows.mjs: a night leaves the owner's seat alone (#168)
    });
    if (standInsIn()) holdTube(standInsIn);                      // this page came back in the middle of a night
  } else if (!isPracticeLogin(game.user)) {
    if (game.user.isGM) game.socket.on(SOCKET, async (m) => {
      if (!m?.practiceClear || game.users.get(m.from)?.name !== "Claude" || !runsFights()) return;
      game.socket.emit(SOCKET, { practiceCleared: await clearHere(), to: m.from });
    });
    game.socket.on(SOCKET, async (m) => {
      if (!m?.practiceSound || game.users.get(m.from)?.name !== "Claude" || !(game.user.isGM || ownSeat(game.user))) return;
      const v = m.practiceSound === "ask" ? volumes() : await mute(m.practiceSound === "mute");
      game.socket.emit(SOCKET, { practiceVolumes: v, to: m.from, by: game.user.name, muted: muted() });
    });
    // a night that ended while this window was shut: the sound comes back at the next load (the music stays stopped);
    // a night still on keeps Foundry Tube stopped
    if (muted()) {
      if (!standInsIn()) mute(false);
      else holdTube(muted);
    }
  }
  globalThis.MalusPractice = api;
  console.log(`Malus DM | practice ready (${api.role ?? "nothing on this login"})`);
}

// for tools/test/practice-act.test.mjs (Foundry mocks): the hands and what a window keeps
export const _test = { act, keepSeen, wallStrip, take: takeSeen, rollWait: (ms) => { ROLL_WAIT_MS = ms; }, cardWait: (ms) => { CARD_WAIT_MS = ms; } };
