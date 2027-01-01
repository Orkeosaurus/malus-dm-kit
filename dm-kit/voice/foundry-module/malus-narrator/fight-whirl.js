// Fights by code (fight.js), a part: Whirlwind of Death (the Dwarfs book, #178 Build 2): one blow at everyone Engaged with the fighter, one of them the DM picks to oppose it.
// fight.js holds the map of the parts and passes on what other files import.
import { listNames } from "./area-engine.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { harmWords } from "./magic-engine.js";
import { mainHand } from "./fight-area-engine.js";
import { areaBlow, areaOf, markArea } from "./fight-area.js";
import { clearStaleOppose } from "./fight-attack.js";
import { blowAtFallen } from "./fight-finish.js";
import { spellHarm } from "./fight-harm.js";
import { tokenNamed } from "./fight-lines.js";
import { afterSetup } from "./fight-odds.js";
import { MOMENT_MS } from "./fight-rules.js";
import { limitWords } from "./limits-engine.js";   // what the book's -30 and +60 took off a roll (#156)
import { G, MOD, engagedTokens, engineOn, forced, fortuneOf, isOut, isPCActor, isTableGM, modeOf, noteActed, noteOwn, rollerToken, roundAndNext, takeTurn, targetFor, tellDM, want } from "./fight-table.js";
import { refusedLine, whirlLine } from "./fight-words.js";

const TALENT = /^whirlwind of death\b/i, NAME = "Whirlwind of Death";
const hasTalent = (a) => (a?.itemTypes?.talent ?? []).some((t) => TALENT.test(String(t.name ?? "")));
const waits = new Map();        // the fighter's token id -> {id: the roll's message, td, foes: [tokens], timer}: a player's roll waiting for the DM's pick

// a roll of it, as the talent's own button makes one (its script marks the roll)
export const isWhirl = (test) => !!test?.preData?.options?.whirlwind;
// The blow a test is part of -> {first, ids, name} | null: on the test itself (a foe's), else on its message, or on that of
// the roll a Fortune point rolled again (a player's: the DM's pick comes after the roll)
export function whirled(test) {
  if (areaOf(test)?.kind === "whirlwind") return areaOf(test);
  if (!isWhirl(test)) return null;
  let id = test.context?.messageId;
  for (let i = 0; id && i < 4; i++) {
    const m = G().messages.get(id), f = m?.getFlag?.(MOD, "whirl");
    if (f) return f;
    id = i ? m?.system?.test?.context?.previousMessage : test.context?.previousMessage;
  }
  return null;
}

// a player pressed the talent, and its roll was made at nobody (panel.js): the table's window asks the DM who opposes it
export async function onWhirl(msg) {
  if (!isTableGM() || !engineOn() || msg?.type !== "test") return;
  let test = null;
  try { test = msg.system?.test; } catch { return; }
  if (!isWhirl(test) || !isPCActor(test.actor) || whirled(test) || test.context?.targets?.length || test.context?.opposedMessageIds?.length) return;
  const td = rollerToken(test), mode = modeOf(td?.parent);
  if (!td) return;
  stopWait(td.id);              // a Fortune point: the new roll stands in the old one's place
  const foes = engagedTokens(td), f = { who: td.name, roll: test.result, held: limitWords(test) };
  if (!foes.length) return tellDM(mode, whirlLine({ ...f, ...roundAndNext(td.parent, td.id) }));
  const w = { id: msg.id, td, foes, timer: null };
  if (foes.length === 1) return meet(w, foes[0]);
  waits.set(td.id, w);
  noteOwn(td.parent, td.id);     // their Action is made while the DM picks: no second attack meanwhile (#200)
  w.timer = setTimeout(() => { waits.delete(td.id); meet(w, nearest(td, foes)).catch((e) => console.error("Malus fight | Whirlwind", e)); }, MOMENT_MS);
  await msg.setFlag(MOD, "whirlAsked", Date.now());
  return tellDM(mode, whirlLine({ ...f, foes: foes.map((t) => t.name), seconds: MOMENT_MS / 1000, round: roundAndNext(td.parent, td.id).round }));
}
// the DM was asked and has not picked: the table stays in this window (fight.js)
export const whirlWaits = () => waits.size > 0;
// ... for this fighter's own: their turn is not over till it has landed (fight-chain.js strikeToCome)
export const whirlOpen = (tokenId) => waits.has(tokenId);
// the table is cleared for another fight (fight-settle.js letAllGo, #204) -> how many
export function whirlsLetGo(mode) {
  let n = 0;
  for (const [id, w] of [...waits]) if (modeOf(w.td.parent) === mode) { stopWait(id); n++; }
  return n;
}
// a table's window loaded anew in the middle of that: the roll is still there, and asks again
export async function whirlSwept() {
  if (!isTableGM()) return;
  for (const m of [...(G().messages ?? [])].slice(-50)) {
    const asked = Number(m.getFlag?.(MOD, "whirlAsked") ?? 0);
    if (asked && Date.now() - asked < 5 * MOMENT_MS && !m.getFlag(MOD, "whirl")) await onWhirl(m);
  }
}
function stopWait(id) { const w = waits.get(id); if (w) clearTimeout(w.timer); waits.delete(id); return w ?? null; }
const nearest = (td, foes) => { const N = globalThis.MalusNPC, far = (t) => { try { return N.apart(td, t).yards; } catch { return 0; } }; return [...foes].sort((a, b) => far(a) - far(b))[0]; };
// "> Do: whirlwind <foe>" (do.js) -> the DM's answer
export async function whirlPick(name) {
  if (!waits.size) return "refused: no Whirlwind of Death waits for a foe to oppose it";
  for (const w of [...waits.values()].reverse()) {
    const foe = tokenNamed(w.foes, name);
    if (!foe) continue;
    stopWait(w.td.id);
    await meet(w, foe);
    return `ok: ${foe.name} opposes ${w.td.name}'s Whirlwind of Death; what it does comes in its own line`;
  }
  return `refused: ${name} is not one of those it strikes (${listNames([...waits.values()].flatMap((w) => w.foes.map((t) => t.name)))})`;
}
// the roll becomes an attack on the one who opposes it, by the system's own route (as a sheet roll at nobody, fight-attack.js)
async function meet(w, foe) {
  const msg = G().messages.get(w.id), t = msg?.system?.test;
  if (!t || isOut(foe)) return;
  const ids = [foe.id, ...w.foes.filter((x) => x.id !== foe.id).map((x) => x.id)];
  await msg.setFlag(MOD, "whirl", { kind: "whirlwind", name: NAME, first: foe.id, ids });
  areaBlow({ kind: "whirlwind", scene: w.td.parent, from: w.td.id, targets: ids, item: t.item?.name ?? NAME, weapon: t.item });
  t.context.targets = [foe.actor.speakerData(foe)];
  await t.createOpposedMessage(foe);
}

// its blow won: the same Damage at the same place on every other one it is at (settle). -> the line's words, one each
export async function whirlwindHits(whirl, { A, scene, first, damage, loc }) {
  const out = [];
  for (const id of whirl.ids.filter((x) => x !== first)) {
    const t = scene?.tokens?.get?.(id);
    if (!t?.actor || isOut(t) || t.actor.hasCondition?.("dead")) continue;
    out.push(`The same blow on ${t.name}: ${harmWords(t.name, await spellHarm(t, damage, { test: A, item: A.item, loc, scene })).join(", ")}.`);
  }
  return out;
}

// "> Attack: <NPC>, whirlwind on <foe>": the foe the DM names opposes it, everyone Engaged with the NPC is struck
export async function npcWhirlwind({ a, at, tt, scene, mode, what }) {
  const refuse = (why) => tellDM(mode, refusedLine(what, why)), actor = at.actor;
  if (!hasTalent(actor)) return refuse(`${at.name} has no ${NAME} Talent.`);
  const item = mainHand(actor.itemTypes?.weapon);
  if (!item) return refuse(`${at.name} has no melee weapon in hand for it.`);
  const by = engagedTokens(at);
  if (!by.some((t) => t.id === tt.id)) return refuse(by.length ? `${tt.name} is not Engaged with ${at.name}, and it strikes those who are: ${listNames(by.map((t) => t.name))}.` : `${at.name} is Engaged with nobody, and it strikes everyone Engaged with it.`);
  if (Number(actor.system?.status?.fortune?.max ?? 0) > 0 && !fortuneOf(actor)) return refuse(`it takes a Fortune point, and ${at.name} has none left.`);
  await takeTurn(scene, at.id);
  if (await blowAtFallen({ what, at, tt, scene, mode, item, ranged: false })) return;
  await clearStaleOppose(actor);
  const ids = [tt.id, ...by.filter((t) => t.id !== tt.id).map((t) => t.id)], mark = { kind: "whirlwind", name: NAME, first: tt.id, ids };
  const fortune = fortuneOf(actor);      // (one whose sheet has no Fortune at all pays with its Action alone)
  if (fortune) await actor.update({ "system.status.fortune.value": fortune - 1 });
  want(at.name, tt.name, {});
  const test = await actor.setupWeapon(item, { skipDialog: true, targets: [targetFor(tt)], appendTitle: ` - ${NAME}`, whirlwind: true, malusArea: mark,
    malusWords: { outnumber: a.outnumber ?? null, vehicle: {} }, ...(a.minus ? { malusMinus: a.minus } : {}), fields: { modifier: a.modifier, rollMode: "publicroll" } });
  if (!test) {
    if (fortune) await actor.update({ "system.status.fortune.value": fortune });      // never made: the point goes back
    return refuse(`the system made no roll for ${at.name}'s ${item.name}.`);
  }
  markArea(test, mark);
  noteActed(scene, at.id);
  forced(test);
  afterSetup(test, { outnumber: a.outnumber ?? null });
  areaBlow({ kind: "whirlwind", scene, from: at.id, targets: ids, item: item.name, weapon: item });
  await test.roll();
  return test;
}
