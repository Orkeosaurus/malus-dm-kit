// Malus Narrator: the options note, the spend reminders (2026-11-18, Dustin's Q9; rewritten for issue #99 Builds 1
// and 2, brief project-files/briefs/spend-reminders.md, his four "recc" of 2026-12-04).
// At each moment a point could change what is happening to a player's character, that player alone sees a short
// private note made by code: what the character holds and what each spend would do here, in the book's words
// (options-engine.js words it). It costs no DM turn and no model call, never advises, never spends by itself and
// never offers a Dark Deal. Fate and Resilience are told, never a button: "Tell the DM".
// The moments, each in the window of the PC's own player (myPC below; a PC whose player is away gets nothing):
//   1 an ordinary failed test (wfrp4e:rollTest, a short note; none for a defence the fight engine holds: moment 2)
//   2 a hit held on the PC (fight.js's hit offer, the "malusHitHeld" hook; the note follows a reroll)
//   3 a Condition lands or grows (the effect's create or update), 4 a Critical Wound item lands
//   5 a failed Fear, Terror or other Psychology test (read from the test), 6 the PC would die (fight.js's Death result,
//     the dead status), 7 the DM's "> Do: options <PC>[, deadly]" (do.js -> MalusOptions.mark), 8 the session's first
//     fight (one line: Fortune's third use), 9 the PC's shot misfired and waits for their Fortune (fight.js, #119),
//     10 the PC's throw of a Blast weapon missed and waits for their Fortune before it scatters (fight.js, #120),
//     11 the PC's melee hit opens a Furious Assault (fight-furious.js, #179): it costs no point but an Advantage or the
//     Move; its button makes the extra attack, at their own target, by the system's own dialog
// Moments for one PC inside 2 seconds make one note; a Condition that grows while its note is fresh changes that note.
// The buttons (world switch "Spend buttons on the options note"): Fortune's Reroll and +1 SL call the system's own
// right-click actions (test.useFortune); "Spend 1 Resolve: drop one <Condition>" takes the point and one level by the
// system's own call, Prone gives 1 Wound back, the table sees one line (flag world.malusSpend: the chat forward skips
// it) and the DM's next prompt carries the fact (DMHelperWatch.say on the table GM's window). A button reads the sheet
// when drawn and again when pressed, and works only for the note's own login.
// Build 2: Resolve's two timed uses are buttons too, where rounds are counted for the PC (an encounter runs for them,
// or they stand on the players' map, where the round counter opens): "Spend 1 Resolve: immune to Psychology until the
// end of next round" (a failed Psychology test, a Broken) and "... ignore Critical Wound penalties until the start of
// next round" (a Critical Wound with a penalty: an effect, or a modifier in words). The click takes the point and puts the Resolve mark on the PC (resolve-mark.js,
// which ends it at the right round); the table sees one line and the DM's next prompt carries the fact; an owed Fear or
// Terror test of theirs is dropped from the list in the table GM's window. Elsewhere the line stays "Tell the DM".
// Each login picks "My reminders": All reminders, Only when it matters, Off. Test: tools/test/options.test.mjs.
import { isPC, isPlayCopy, isTutorialCopy, claimUserOf, gmPC, playersOf, inGame } from "./party.js";
import { isSandboxActor } from "./space.js";
import { compose, heldFacts, levelOf, buttonsOf, stillPossible, resolveSpent, markedAnswer, timedSpent, MERGE_MS, LEVELS } from "./options-engine.js";
import { BOOK_CONDITIONS } from "./round-end-engine.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { press, onPress } from "./table.js";   // a press reaches the table's window (#135)
import * as M from "./resolve-mark.js";
import { spendShut } from "./late-spend.js";          // is a roll's spend too late, or its roll at nobody yet (#169, #170)
import { isUnseen } from "./tests.js";                // an unseen roll (#90 Build 2): the player never learns of it

const MOD = "malus-narrator";
const CHANNEL = "module.malus-narrator";
const GROW_MS = 90000;              // a Condition note this fresh is changed, not sent again
const FIGHT_KEY = "malus-options-first-fight";
const SESSION_MS = 8 * 3600 * 1000; // "once a session": once in 8 hours on this login
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const setting = (k, d) => { try { return game.settings.get(MOD, k); } catch { return d; } };
const first = (a) => String(a?.name ?? "").split(/\s+/)[0] || a?.name || "?";
let fightMod = null;                // fight.js, loaded late (it imports this file)

// Is this actor the PC played on this login? Never the Claude login; the Gamemaster window only for the PC played from
// it, and only while that PC's player is not on their own login.
export function myPC(actor) {
  const u = game.user;
  if (!actor || u.name === "Claude" || actor.type !== "character" || !isPC(actor)) return false;
  if (isPlayCopy(actor)) return claimUserOf(actor)?.id === u.id;
  if (!u.isGM) return actor.testUserPermission(u, "OWNER");
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) : actor;
  return !!base && base.id === gmPC()?.id && !playersOf(base).some((p) => p.active);
}
const level = () => levelOf({ level: setting("optionsLevel", ""), oldMute: setting("optionsNoteMute", false) });
const on = () => !!setting("optionsNote", true) && level() !== "off";
// what the PC holds, and for Resolve's timed uses (Build 2): whether rounds are counted where they stand, which use runs
// now, and Immunity to Psychology on the sheet
const poolsOf = (a) => { const s = a?.system?.status ?? {}; return { fortune: +(s.fortune?.value ?? 0), resolve: +(s.resolve?.value ?? 0), resilience: +(s.resilience?.value ?? 0), fate: +(s.fate?.value ?? 0),
  timed: M.timedHere(a), marks: M.running(a), immune: M.immuneByTrait(a) }; };
const condKey = (e) => [...(e?.statuses ?? [])].find((s) => BOOK_CONDITIONS.includes(s)) ?? null;
const condLevel = (e) => Math.max(1, Number(e?.conditionValue ?? e?.flags?.wfrp4e?.value ?? 1) || 1);
const condName = (key) => { try { return game.i18n.localize(game.wfrp4e.config.conditions[key]); } catch { return key[0].toUpperCase() + key.slice(1); } };
function sheetOf(a) {
  const conditions = {};
  for (const e of a?.effects ?? []) { const k = condKey(e); if (k) conditions[k] = (conditions[k] ?? 0) + condLevel(e); }
  return { ...poolsOf(a), conditions, crits: M.critsOf(a).length, furious: furiousPays(a) };
}
const furiousPays = (a) => { try { return fightMod?.furiousPays?.(a) ?? []; } catch { return []; } };   // what may pay for a Furious Assault now (#179)

// ---------------------------------------------------------------- a failed test, as the note needs it
// a test card whose actor is gone throws inside the system's getter (PC step 12-06: 910 such cards in the world)
function testIn(m) { try { return m?.system?.test ?? null; } catch { return null; } }
const testOf = (id) => testIn(game.messages.get(id));
function testFacts(test, messageId) {
  const r = test?.result ?? {};
  const used = test?.fortuneUsed ?? {}, open = !spendShut(game.messages.get(messageId));   // too late, or at nobody yet (late-spend.js)
  return { messageId, roll: Number(r.roll), target: Number(r.target), sl: Number(r.SL), what: test?.item?.name ?? test?.skill?.name ?? test?.characteristicKey ?? "",
    canReroll: open && !test?.e5 && !!test?.failed && !used.reroll, canAddSL: open && !test?.e5 && !used.SL };
}
function failedOf(test) { const r = test?.result ?? {}; return !!test?.failed || r.outcome === "failure"; }
// the PC's newest failed test still in the chat (the DM's > Do: options), or null
function lastFailed(actor) {
  const ms = [...game.messages].slice(-200).reverse();
  for (const m of ms) {
    if (m.speaker?.actor && m.speaker.actor !== actor.id) continue;   // another speaker's card: not read at all
    try {
      const t = testIn(m);
      if (t?.actor?.uuid === actor.uuid && failedOf(t)) return testFacts(t, m.id);
    } catch {}   // a card the system can no longer rebuild
  }
  return null;
}
const PSYCH = /\b(fear|terror|animosity|hatred|frenzy|prejudice)\b/i;
function psychOf(test) {
  if (test?.context?.terror) return "Terror";
  const title = String(test?.context?.title ?? test?.data?.title ?? test?.preData?.title ?? "");
  const m = PSYCH.exec(title);
  return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : null;
}

// ---------------------------------------------------------------- the note
const pending = new Map();          // actor uuid -> {moments, timer}
const keyed = new Map();
const quietUntil = new Map();       // actor uuid -> until when a Condition it gains is the system's answer to a spend            // "hit:<handler>" | "cond:<actor>" -> {id, at, moments}
function moment(actor, m) {
  if (!on() || !myPC(actor)) return;
  if (m.kind === "condition" && Date.now() < (quietUntil.get(actor.uuid) ?? 0)) return;   // what the system adds after a spend
  if (m.kind === "hit") return writeKeyed(actor, `hit:${m.handlerId}`, [m], { until: m.until });
  if (m.kind === "misfire" || m.kind === "scatter") return writeKeyed(actor, `${m.kind}:${m.messageId}`, [m], { until: m.until });   // its button closes as it lands
  if (m.kind === "furious") return writeKeyed(actor, `furious:${m.turn}`, [m]);   // still open after the next attack: the same note
  const p = pending.get(actor.uuid) ?? { moments: [] };
  p.moments.push(m);
  clearTimeout(p.timer);
  p.timer = setTimeout(() => { pending.delete(actor.uuid); flush(actor, p.moments).catch((e) => console.warn("Malus DM | options note", e)); }, MERGE_MS);
  pending.set(actor.uuid, p);
}
async function flush(actor, moments) {
  const conds = moments.every((m) => m.kind === "condition");
  const k = keyed.get(`cond:${actor.uuid}`);
  if (conds && k && Date.now() - k.at < GROW_MS && game.messages.get(k.id)) {
    // a Condition that grows while its note is fresh: that note's words change, no second note
    const merged = [...k.moments.filter((x) => x.kind === "condition"), ...moments];
    const byKey = new Map();
    for (const m of merged) for (const c of m.conditions) byKey.set(c.key, c);
    return writeKeyed(actor, `cond:${actor.uuid}`, [{ kind: "condition", pc: first(actor), conditions: [...byKey.values()] }, ...k.moments.filter((x) => x.kind !== "condition")]);
  }
  const id = await write(actor, moments);
  if (id && moments.some((m) => m.kind === "condition")) keyed.set(`cond:${actor.uuid}`, { id, at: Date.now(), moments });
}
// a note that may be changed later: a held hit's (by its handler, as it is offered again) or a fresh Condition note's
async function writeKeyed(actor, key, moments, extra = {}) {
  const k = keyed.get(key);
  const fresh = k && (key.startsWith("hit:") || Date.now() - k.at < GROW_MS);
  const msg = fresh ? game.messages.get(k.id) ?? null : null;
  const id = await write(actor, moments, extra, msg);
  if (id) keyed.set(key, { id, at: msg ? k.at : Date.now(), moments });
}

function html(note, buttonsOn) {
  let n = 0;
  const btn = (b) => `<button type="button" class="malus-spend" data-malus-spend="${n++}">${esc(b.label)}</button>`;
  const lineHtml = (l) => {
    if (!buttonsOn || !l.buttons?.length) return esc(l.text.replace(/\[(Reroll|\+1 SL)\]/g, "$1"));
    if (!note.full) {   // the short note: the buttons stand where its words name them
      const bs = [...l.buttons];
      return esc(l.text).replace(/\[(Reroll|\+1 SL)\]/g, (_, w) => { const b = bs.find((x) => (w === "Reroll") === (x.action === "reroll")); if (!b) return esc(w); bs.splice(bs.indexOf(b), 1); return btn(b); });
    }
    return `${esc(l.text)}<br>${l.buttons.map(btn).join(" ")}`;
  };
  const tail = buttonsOn ? "" : `<p style="opacity:.7">Fortune is spent by right-clicking the roll in chat. Tell the DM for the others.</p>`;
  if (!note.full) return `<div class="malus-options"><p>${lineHtml(note.lines[0])}</p>${tail}</div>`;
  return `<div class="malus-options"><p><b>${esc(note.head)}</b></p><ul>${note.lines.map((l) => `<li>${lineHtml(l)}</li>`).join("")}</ul>` +
    `<p><i>${esc(note.end)}</i></p>${tail}</div>`;
}

// write (or change) one note; -> its message id, or null when there is nothing to say
async function write(actor, moments, extra = {}, msg = null) {
  const note = compose(moments.map((m) => ({ pc: first(actor), ...m })), poolsOf(actor), level());
  if (!note) return null;
  const buttonsOn = !!setting("optionsButtons", true);
  const flag = { optionsNote: { actorUuid: actor.uuid, userId: game.user.id, buttons: buttonsOn ? buttonsOf(note) : [], spent: [], until: extra.until ?? null } };
  const content = html(note, buttonsOn);
  if (msg) { await msg.update({ content, [`flags.${MOD}`]: flag }); return msg.id; }
  const m = await ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Your options" }, content, flags: { [MOD]: flag } });
  if (flag.optionsNote.until) setTimeout(() => { try { ui.chat?.updateMessage?.(m); } catch {} }, Math.max(0, flag.optionsNote.until - Date.now()) + 600);
  return m?.id ?? null;
}

// ---------------------------------------------------------------- the buttons
function possible(f, i, b) {
  if (!f || f.userId !== game.user.id || (f.spent ?? []).includes(i)) return false;
  if (f.until && Date.now() > f.until) return false;     // a held hit has landed: a reroll now changes nothing
  if (b?.messageId && spendShut(game.messages.get(b.messageId))) return false;   // the roll's hit landed, its turn has passed, or it is at nobody yet
  const a = fromUuidSync(f.actorUuid);
  if (!a || !myPC(a)) return false;
  return stillPossible(b, sheetOf(a), b.messageId ? testOf(b.messageId) : null);
}
function onRender(msg, el) {
  const f = msg?.flags?.[MOD]?.optionsNote;
  if (!f?.buttons?.length || !el?.querySelectorAll) return;
  for (const node of el.querySelectorAll("button[data-malus-spend]")) {
    const i = Number(node.dataset.malusSpend), b = f.buttons[i];
    if (!possible(f, i, b)) {
      const early = b?.messageId && spendShut(game.messages.get(b.messageId)) === "nobody";
      node.disabled = true; node.title = early ? "This attack is at nobody yet: point at the foe and press T first" : "No longer available"; node.style.opacity = ".5";
      continue;
    }
    node.addEventListener("click", (ev) => { ev.preventDefault(); node.disabled = true; spend(msg, i).catch((e) => console.warn("Malus DM | spend", e)); });
  }
}
// A roll's spends close (and one kept as an attack after all opens them) with the tracker and with the marks on its card,
// a Furious Assault's ways to pay with the Turn, the Advantage and the Move: this login's fresh notes are drawn again, so
// their buttons say so
const shutSeen = new Map();         // note id -> what its buttons stood at when last drawn
function redrawShut() {
  for (const m of [...(game.messages ?? [])].slice(-100)) {
    const f = m.flags?.[MOD]?.optionsNote;
    if (f?.userId !== game.user.id) continue;
    const bs = (f.buttons ?? []).filter((b) => b.messageId || b.action === "furious");
    if (!bs.length) continue;
    const pays = bs.some((b) => b.action === "furious") ? furiousPays(fromUuidSync(f.actorUuid)) : [];
    const now = bs.map((b) => (b.messageId ? spendShut(game.messages.get(b.messageId)) ?? "" : pays.includes(b.pay) ? "" : "gone")).join();
    if (now === (shutSeen.get(m.id) ?? bs.map(() => "").join())) continue;
    shutSeen.set(m.id, now);
    try { ui.chat?.updateMessage?.(m); } catch {}
  }
}
async function spend(msg, i) {
  const f = msg.flags?.[MOD]?.optionsNote, b = f?.buttons?.[i];
  if (!possible(f, i, b)) { ui.notifications?.info("That is no longer available."); try { ui.chat?.updateMessage?.(msg); } catch {} return; }
  const actor = fromUuidSync(f.actorUuid);
  if (b.action === "furious") {   // an attack, no spend: one that comes to nothing (no target, the dialog closed) stays theirs to make
    const { why } = await fightMod.furiousAttack(actor, b.pay);
    if (why) ui.notifications?.warn(why);
    try { ui.chat?.updateMessage?.(msg); } catch {}
    return;
  }
  await msg.setFlag(MOD, "optionsNote", { ...f, spent: [...(f.spent ?? []), i] });   // a second click does nothing
  if (b.action === "reroll" || b.action === "addsl") return testOf(b.messageId)?.useFortune(b.action === "reroll" ? "reroll" : "addSL");
  if (b.action === "resolve-psych" || b.action === "resolve-crit") return spendTimed(actor, b.action.replace(/^resolve-/, ""));
  if (b.action !== "resolve") return;
  quietUntil.set(actor.uuid, Date.now() + 3000);   // Fatigued after the last Stunned, say: the system's, no new note
  const eff = actor.hasCondition?.(b.condition);
  if (!eff) return;
  const resolveLeft = Number(actor.system.status.resolve.value) - 1;
  await actor.update({ "system.status.resolve.value": resolveLeft });
  await actor.removeCondition(b.condition, 1);       // the system's own call: what it adds when the last one goes stays
  if (b.condition === "prone") {
    const w = actor.system.status.wounds;
    if (Number(w.value) < Number(w.max)) await actor.update({ "system.status.wounds.value": Math.min(Number(w.max), Number(w.value) + 1) });
  }
  const left = sheetOf(actor).conditions[b.condition] ?? 0;
  await announce(actor, resolveSpent({ pc: first(actor), condition: { key: b.condition, name: b.name }, left, resolveLeft }));
}
// after a spend: the table's one line, and the DM's fact by the table GM's window ({table, dm} words; more: the fact's
// other parts)
async function announce(actor, words, more = {}) {
  await ChatMessage.create({ speaker: { alias: actor.name }, content: `<p><i>${esc(words.table)}</i></p>`,
    style: CONST.CHAT_MESSAGE_STYLES?.OOC ?? 1, flags: { world: { malusSpend: true } } });
  const fact = { line: words.dm, mode: isSandboxActor(actor) ? "tutorial" : "campaign", ...more };
  press("optionsFact", fact, { what: "your spend" });
}
function sayToDM({ line, mode }) { try { globalThis.DMHelperWatch?.say?.(line, mode); } catch (e) { console.warn("Malus DM | spend fact", e); } }
// Build 2: a timed Resolve use. use: "psych" | "crit". The point first, then the mark (resolve-mark.js switches off what
// the spend ignores and ends it at the right round), then the table's line and the DM's fact. What Psychology owes and
// plays is psych.js's (MalusPsych): its owed tests, dropped in the table GM's window, and the traits the DM plays.
const psych = (fn, a, none) => { try { return globalThis.MalusPsych?.[fn]?.(a) ?? none; } catch { return none; } };
async function spendTimed(actor, use) {
  const resolveLeft = Number(actor.system.status.resolve.value) - 1;
  await actor.update({ "system.status.resolve.value": resolveLeft });
  let made;
  try { made = await M.make(actor, use); }
  catch (e) {     // nothing switched off and no mark: the point goes back
    await actor.update({ "system.status.resolve.value": resolveLeft + 1 });
    ui.notifications?.warn(`The Resolve spend did not go through (${String(e?.message ?? e).slice(0, 80)}). Tell the DM.`);
    return;
  }
  const owed = use === "psych" ? psych("owedOf", actor, []) : [];
  const words = timedSpent({ pc: first(actor), use, until: made.until, resolveLeft, fears: made.fears, traits: use === "psych" ? psych("playedByDM", actor, []) : [],
    dropped: owed.map((e) => `${e.test?.name ?? "test"} for ${e.why ?? "Psychology"}`), crits: { off: made.off, held: made.held, words: made.words } });
  await announce(actor, words, owed.length ? { dropPsych: actor.uuid } : {});
}
// the table GM's window: the fact to the DM, and an owed Fear or Terror test of an immune PC taken off the list
function onFact(fact) {
  sayToDM(fact);
  if (!fact.dropPsych) return;
  const a = fromUuidSync(fact.dropPsych);
  if (a) Promise.resolve(psych("dropOwedOf", a, null)).catch((e) => console.warn("Malus DM | owed drop", e));
}

// ---------------------------------------------------------------- moments from other windows
// a moment for a PC's player (fight.js's Death result, the DM's > Do: options): every window hears it, the PC's own
// player's window writes the note
export function tellPlayer(m) {
  try { game.socket.emit(CHANNEL, { optionsMoment: m }); } catch {}
  onMoment(m);
}
async function onMoment(m) {
  const a = m?.actorUuid ? fromUuidSync(m.actorUuid) : null;
  if (!a || !myPC(a)) return;
  if (m.kind === "marked") return moment(a, { kind: "marked", deadly: !!m.deadly, test: lastFailed(a) });
  if (m.kind === "misfire" || m.kind === "scatter") {   // fight.js (#119, #120): the shot is read in this window, the copy a button spends
    const t = testOf(m.messageId);
    return moment(a, { ...m, test: t ? testFacts(t, m.messageId) : null, seconds: Math.max(0, Math.round((Number(m.until) - Date.now()) / 1000)) });
  }
  moment(a, m);
}
// the DM's > Do: options <PC>[, deadly] (do.js, on the table GM's window): -> the line's answer
function mark(actor, { deadly = false } = {}) {
  if (!actor || actor.type !== "character" || !isPC(actor)) return `failed: ${actor?.name ?? "that"} is no player's character`;
  if (!inGame(actor)) return `failed: ${actor.name}'s player is not in the game: nothing was shown, and nothing is spent for them`;
  if (!setting("optionsNote", true)) return "failed: the options note is switched off in this world (Malus Narrator settings)";
  const t = lastFailed(actor);
  tellPlayer({ actorUuid: actor.uuid, kind: "marked", deadly });
  return markedAnswer({ pc: first(actor), pools: poolsOf(actor), deadly, hasTest: !!t && (t.canReroll || t.canAddSL) });
}

// ---------------------------------------------------------------- hooks
const lastLevel = new Map();        // effect uuid -> its level, to tell a Condition that grows
function onEffect(e, grew) {
  const a = e?.parent;
  if (a?.documentName !== "Actor") return;
  if ([...(e.statuses ?? [])].includes("dead")) return moment(a, { kind: "death", why: "marked dead" });
  const k = condKey(e);
  if (!k) return;
  const lv = condLevel(e), before = lastLevel.get(e.uuid) ?? (grew ? lv - 1 : 0);
  lastLevel.set(e.uuid, lv);
  if (lv <= before) return;
  moment(a, { kind: "condition", conditions: [{ key: k, name: condName(k), level: sheetOf(a).conditions[k] ?? lv }] });
}

export function initOptions() {
  game.settings.register(MOD, "optionsNote", {
    name: "Options note under failed rolls",
    hint: "Spend reminders: at a failed roll, a held hit, a Condition, a Critical Wound, a failed Fear and a death, whisper that PC's player what they could spend and what it would do (Fortune, Resolve, Resilience, Fate), and after a melee hit what a Furious Assault costs. Never a Dark Deal.",
    scope: "world", config: true, type: Boolean, default: true,
  });
  game.settings.register(MOD, "optionsButtons", {
    name: "Spend buttons on the options note",
    hint: "Fortune's Reroll and +1 SL, Spend 1 Resolve to drop a Condition, and Furious Assault's extra attack, as buttons on the note (the player's own click). Off leaves the words.",
    scope: "world", config: true, type: Boolean, default: true,
  });
  game.settings.register(MOD, "optionsNoteMute", { name: "Mute my options note", scope: "client", config: false, type: Boolean, default: false });
  game.settings.register(MOD, "optionsLevel", {
    name: "My reminders",
    hint: "The private note on what your character could spend: under every failed roll and at the moments that matter, only at the moments that matter (a held hit, a Condition, a Critical Wound, a failed Fear, a death, a failure the DM marks, a Furious Assault), or off.",
    scope: "client", config: true, type: String, choices: LEVELS, default: "",
  });
  import("./fight.js").then((m) => { fightMod = m; }).catch(() => {});
  M.initMarks();                    // the Resolve mark's hooks (Build 2)
  // the PC step's test (dm-kit/build-test/spend-reminders/): may this login press a note's button, and press it
  const note = (id) => game.messages.get(id);
  globalThis.MalusOptions = { mark, tellPlayer, myPC, level,
    possible: (id, i) => { const f = note(id)?.flags?.[MOD]?.optionsNote; return possible(f, i, f?.buttons?.[i]); },
    press: (id, i) => (note(id) ? spend(note(id), i) : null) };

  Hooks.on("wfrp4e:rollTest", (test) => {
    try {
      const actor = test?.actor;
      if (!actor || !myPC(actor) || !failedOf(test) || isUnseen(test)) return;
      const id = test.context?.messageId ?? test.message?.id;
      const psych = psychOf(test);
      if (psych) return moment(actor, { kind: "psych", what: psych });
      if (fightMod?.engineTakes?.(test)) return;           // a defence the engine holds: moment 2 says it
      if (!id) return setTimeout(() => { const i2 = test.context?.messageId; if (i2) moment(actor, { kind: "fail", test: testFacts(test, i2) }); }, 500);
      moment(actor, { kind: "fail", test: testFacts(test, id) });
    } catch (e) { console.warn("Malus DM | options note", e); }
  });
  Hooks.on("malusHitHeld", (h) => {
    try {
      const a = h?.actor;
      if (!a) return;
      const def = h.def ? { ...h.def } : null;
      if (def) {           // read the defence again here: this window's copy of the roll is the one a button spends
        const t = testOf(def.messageId);
        if (t) Object.assign(def, { failed: !!t.failed, canReroll: !!t.failed && !t.fortuneUsed?.reroll, canAddSL: !t.fortuneUsed?.SL });
      }
      moment(a, { kind: "hit", handlerId: h.handlerId, until: h.until, hit: heldFacts(h, def) });
    } catch (e) { console.warn("Malus DM | options note (hit)", e); }
  });
  Hooks.on("createActiveEffect", (e) => { try { onEffect(e, false); } catch (x) { console.warn("Malus DM | options note (condition)", x); } });
  Hooks.on("updateActiveEffect", (e, ch) => { try { if (foundry.utils.getProperty(ch ?? {}, "system.condition.value") !== undefined || ch?.flags?.wfrp4e?.value !== undefined) onEffect(e, true); } catch (x) { console.warn("Malus DM | options note (condition)", x); } });
  Hooks.on("deleteActiveEffect", (e) => lastLevel.delete(e?.uuid));
  Hooks.on("createItem", (item) => {
    try {
      if (item?.type !== "critical" || item.parent?.documentName !== "Actor") return;
      // a penalty: an effect on the wound (code switches off what only modifies), or a modifier said in words (the DM's)
      const penalty = (item.effects?.size ?? 0) > 0 || !!String(item.system?.modifier?.value ?? "").trim();
      moment(item.parent, { kind: "crit", crit: { name: item.name, loc: item.system?.location?.value ?? "", penalty } });
    } catch (e) { console.warn("Malus DM | options note (crit)", e); }
  });
  Hooks.on("updateCombat", (c, ch) => {
    try {
      if (!c?.started || !("round" in (ch ?? {})) || Number(ch.round) !== 1) return;
      const mine = (c.combatants ?? []).map((x) => x.actor).find((a) => a && myPC(a));
      if (!mine || level() !== "all") return;
      const last = Number(localStorage.getItem(FIGHT_KEY) ?? 0);
      if (Date.now() - last < SESSION_MS) return;
      localStorage.setItem(FIGHT_KEY, String(Date.now()));
      moment(mine, { kind: "fight" });
    } catch (e) { console.warn("Malus DM | options note (fight)", e); }
  });
  const redraw = () => { try { redrawShut(); } catch (e) { console.warn("Malus DM | options buttons", e); } };
  for (const h of ["updateCombat", "deleteCombat", "moveToken"]) Hooks.on(h, redraw);
  Hooks.on("updateActor", (a, ch) => { if (ch?.flags?.[MOD]?.[fightMod?.FURIOUS_FLAG] || ch?.system?.status?.advantage) redraw(); });
  Hooks.on("updateChatMessage", (m, ch) => {
    const f = ch?.flags?.[MOD];
    if (!f || !["turn", "landed", "nobody"].some((k) => k in f)) return;
    redraw();
    if (f.turn?.until) setTimeout(redraw, Math.max(0, f.turn.until - Date.now()) + 600);
  });
  Hooks.on("renderChatMessageHTML", (msg, el) => { try { onRender(msg, el); } catch (e) { console.warn("Malus DM | options buttons", e); } });
  onPress("optionsFact", onFact);
  game.socket.on(CHANNEL, (msg) => {
    if (msg?.optionsMoment) onMoment(msg.optionsMoment).catch?.(() => {});
  });
}
