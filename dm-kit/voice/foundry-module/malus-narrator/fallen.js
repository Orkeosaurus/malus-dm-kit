// Malus Narrator: a PC who falls to Chaos becomes the DM's NPC (fallen to Chaos #82 Build 1; brief
// project-files/briefs/fallen-to-chaos.md). The pure half is fallen-engine.js (tools/test/fallen.test.mjs); this is the
// Foundry glue, proved in the PC step (dm-kit/build-test/fallen/test-fall.mjs).
//   1 The counts: mutations of the body against Toughness Bonus, of the mind against Willpower Bonus (Core p. 183),
//     in the DM Helper's due and status (dueText) and its mutations action (list).
//   2 Fair warning: after every mutation a PC takes, that player is whispered how many more the character can bear,
//     and the DM is told the same (the table GM's window does both).
//   3 The mutation card: a chat card that is the PC's player's from start to end. "Roll the mutation" rolls body or
//     mind for the species, then the table the system's settings name; then "I Deny You!" (one Resilience, for good,
//     Core p. 171) or "Take it". No GM login and no DM line can press it (the one exception: the PC step's test
//     switch, for a sandbox copy only). The card's state is the flag world.mutationCard on the PC, written by the
//     pressing player's own window; every window draws the card from it, so it survives a reload.
//     How it starts: the system's own "mutate" test failed in a window (wfrp4e:rollTest), or "> Do: mutate <PC>[, other]
//     [, body | mind][, choice <name>]" (do.js -> line).
//   4 The handover: "> Do: fall <PC>" (do.js -> fall), on the table GM's window. Refused unless the PC is flagged falling
//     by its own player's press and a recount still breaks a limit. Makes the NPC sheet in the Actors folder "Fallen",
//     keeps the old sheet there too ("<Name> (before the fall)", no player's), points its tokens and combatants at the
//     NPC sheet in place, and lists what hangs on the character. undo() puts it back (a mistake only; Dustin's word).
//   5 A player with no character who now owns one: the sheet becomes their assigned character and the DM is told.
//   6 Build 2, the hook: the "no clock" reminder and the clock's tie (clockTie, hasPC: the DM Helper's offstage add
//     with fallen: and lastWaitsFor:), the fallen's own later mutation ("> Do: mutate <the fallen>, body | mind": the
//     book's table rolled hidden, on the NPC sheet, no card and no limit), and a hireling taken over by a player with
//     no character (takeover / untake; Core p. 309).
// Nothing here acts for a PC: code only rolls when its player presses, and only hands over after its player took it.
// Campaign-neutral: no scene, actor, player or plot name in this file.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM } from "./table.js";   // which window acts as the table (#135)
import * as E from "./fallen-engine.js";
import { isPC, isFallen, playersOf, isTutorialCopy, gmPC, gmUser, pcOf, sandboxPCOf } from "./party.js";
import { sceneSpace, isSandboxActor, modeOfSpace, helperJournalName } from "./space.js";
import { myPC } from "./options.js";
import { SHOWS } from "./scars-engine.js";   // "it shows" / "I hide it" on a mutation of the body (#181, scars.js)

const MOD = "malus-narrator";
const BRIDGE = "http://127.0.0.1:30777";
const MACHINE = { [MOD]: { machine: true } };   // a post no person typed: never forwarded to the DM as table chat
const CARD = "mutationCard", FALLING = "falling", FALLEN = "fallen";
const OPEN = ["roll", "kind", "name", "choice"];
const lc = (s) => String(s ?? "").trim().toLowerCase();
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = { test: false, busy: new Set() };

const cardOf = (actor) => actor?.getFlag?.("world", CARD) ?? null;
const fallingOf = (actor) => actor?.getFlag?.("world", FALLING) ?? null;
const spaceOf = (actor) => (isSandboxActor(actor) ? "sandbox" : "campaign");
const modeOf = (actor) => modeOfSpace(spaceOf(actor));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const wpbOf = (actor) => num(actor?.system?.characteristics?.wp?.bonus);
const status = (actor, k) => num(actor?.system?.status?.[k]?.value);

// ---------------------------------------------------------------- who may press
// The PC's own player (options.js myPC: the Gamemaster window only for the PC played from it), or, with the PC step's
// test switch on in this window, a GM login for a sandbox-flagged copy only. Never a real PC.
const testPress = (actor) => !!S.test && !!game.user?.isGM && isTutorialCopy(actor) && !isFallen(actor);
export const mayPress = (actor) => !!actor && !isFallen(actor) && (myPC(actor) || testPress(actor));
// was a falling mark made by the character's own player (or the test switch, on a sandbox copy)?
function ownPress(actor, mark) {
  if (!mark?.by) return false;
  const u = game.users.get(mark.by);
  if (!u) return false;
  if (mark.test) return isTutorialCopy(actor) && u.isGM;
  if (!u.isGM) return playersOf(actor).some((p) => p.id === u.id) || actor.getFlag?.("world", "tutorialClaim") === u.id;
  if (u.name === "Claude") return false;
  if (actor.getFlag?.("world", "tutorialClaim") === u.id) return true;
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) : actor;
  return !!base && base.id === gmPC()?.id;
}

// ---------------------------------------------------------------- telling people
function sayDM(line, mode, urgent = false) {
  try {
    const W = globalThis.DMHelperWatch;
    if (urgent && W?.tell) return W.tell(line, mode, "falling");
    return W?.say?.(line, mode);
  } catch (e) { console.warn("Malus fallen | to the DM", e); }
  return null;
}
// also Corruption's private line (corruption.js, #92): the same players, the same way
// o: {html: more of the note, in the module's own mark-up (buttons); flags: the note's own} (drunk.js, #182)
export async function whisperPlayers(actor, text, alias = "Mutations", { html = "", flags = {} } = {}) {
  const to = [...playersOf(actor).map((u) => u.id)];
  const base = isTutorialCopy(actor) ? game.actors.get(actor.getFlag("world", "tutorialOf")) : actor;
  if (base && base.id === gmPC()?.id && !playersOf(base).some((p) => p.active) && gmUser()) to.push(gmUser().id);
  const claim = actor.getFlag?.("world", "tutorialClaim");
  if (claim) to.push(claim);
  const ids = [...new Set(to)];
  if (!ids.length) return false;
  try { await ChatMessage.create({ content: `<p>${esc(text)}</p>${html}`, speaker: { alias }, whisper: ids, flags: { [MOD]: { ...MACHINE[MOD], ...flags } } }); return true; }
  catch (e) { console.warn("Malus fallen | whisper", e); return false; }
}
const say = async (content, alias) => { try { await ChatMessage.create({ content, speaker: { alias }, flags: MACHINE }); } catch (e) { console.warn("Malus fallen | chat", e); } };

// ---------------------------------------------------------------- the card: opening it
async function postCard(actor, state) {
  const content = E.cardHtml(state, { name: actor.name, resilience: status(actor, "resilience") });
  const m = await ChatMessage.create({ content, speaker: { alias: `Mutation: ${E.firstName(actor.name)}` },
    flags: { [MOD]: { machine: true, mutationCard: { actor: actor.id, card: state.id } } } });
  return m?.id ?? null;
}
// Open the card for a PC (or change the open one). o: {cause: "corruption" | "other", forced: physical | mental | null,
// took: Corruption the system already took, choice: the item the DM names for a "GM's Choice", test}. -> a Do-line answer.
export async function open(actor, o = {}) {
  if (!actor) return "failed: no such character";
  if (isFallen(actor) || actor.type !== "character" || !isPC(actor)) {
    return `refused: ${actor.name} is not a player's character: the mutation card is a PC's (a fallen one's later mutation: "> Do: mutate <its name>, body" or ", mind")`;
  }
  const cur = cardOf(actor), forced = o.forced ?? null;
  if (cur && OPEN.includes(cur.stage)) {
    if (o.choice) return name(actor, cur, o.choice);
    if (forced && ["roll", "kind"].includes(cur.stage)) {
      await actor.setFlag("world", CARD, { ...cur, forced, stage: "roll" });
      return `ok: ${actor.name}'s card now rolls a mutation of the ${E.KIND_WORD[forced]}; its player presses Roll`;
    }
    return `ok: ${actor.name}'s mutation card is already up (${cur.stage === "choice" ? `rolled ${cur.result?.name ?? "a mutation"}: the player chooses` : "waiting for its player's roll"}): wait for the player`;
  }
  if (o.choice) return `failed: no roll of ${actor.name}'s waits for a GM's choice`;
  const cause = o.cause === "other" ? "other" : "corruption";
  const took = cause === "corruption" ? Math.max(0, num(o.took)) : 0;
  const state = { id: foundry.utils.randomID(), stage: "roll", cause, forced, took, owe: cause === "corruption" && !took,
    at: Date.now(), by: game.user.id, ...(o.test ? { test: true } : {}), ...(o.quiet ? { quiet: true } : {}) };
  // v14 drops a flag update that tries to merge into an old object of another shape: clear the last card first
  if (cur) await actor.unsetFlag("world", CARD);
  await actor.setFlag("world", CARD, state);
  const msg = await postCard(actor, state);
  return `ok: ${actor.name}'s player has the mutation card${msg ? "" : " (the chat card could not be posted: the flag is set)"}. State the cost in one > line and wait: only the player rolls and chooses`;
}
// the DM's name for a "GM's Choice" result: a Mutation or Creature Trait by its exact name, from the world or a pack
async function findNamed(nm) {
  const want = lc(nm), ok = (t) => t === "mutation" || t === "trait";
  const w = game.items.find((i) => ok(i.type) && lc(i.name) === want);
  if (w) return w;
  for (const p of game.packs) {
    if (p.documentName !== "Item") continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["type"] }); } catch { continue; }
    const hit = idx.find((e) => ok(e.type) && lc(e.name) === want);
    if (hit) return await fromUuid(hit.uuid ?? `Compendium.${p.collection}.${hit._id}`);
  }
  return null;
}
async function name(actor, cur, nm) {
  if (cur.stage !== "name") return `failed: ${actor.name}'s card is not waiting for a GM's choice (it is at "${cur.stage}")`;
  const item = await findNamed(nm);
  if (!item) return `failed: no Mutation or Creature Trait called "${nm}" in the world or its compendia (the exact name, from an owned book)`;
  const kind = cur.split?.kind ?? E.BODY, before = E.countsOf(actor);
  await actor.setFlag("world", CARD, { ...cur, stage: "choice", before, falls: E.wouldFall(before, kind),
    result: { ...(cur.result ?? {}), name: item.name, uuid: item.uuid, does: doesOf(item), trait: item.type !== "mutation", gm: cur.result?.name ?? null } });
  return `ok: ${actor.name}'s card shows ${item.name}; the player chooses`;
}
function doesOf(item) {
  const mod = String(item?.system?.modifier?.value ?? "").trim();
  const text = String(item?.system?.description?.value ?? "").replace(/<[^>]+>/g, " ").replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/\s+/g, " ").trim();
  return [mod, text.length > 360 ? `${text.slice(0, 359)}…` : text].filter(Boolean).join(". ");
}

// ---------------------------------------------------------------- the card: the player's presses
async function rollOpen(formula, flavor, actor) {
  const r = await new Roll(formula).evaluate();
  try { await r.toMessage({ flavor, speaker: { alias: `Mutation: ${E.firstName(actor.name)}` }, flags: MACHINE }, { rollMode: "publicroll" }); }
  catch (e) { console.warn("Malus fallen | roll message", e); }
  return r;
}
async function pressRoll(actor, s) {
  const species = actor.system?.details?.species?.value ?? "";
  const pre = E.splitKind(species, 1, s.forced);
  if (pre.error) { await actor.setFlag("world", CARD, { ...s, stage: "kind", note: pre.error }); return `ok: ${pre.error}`; }
  let split = pre;
  if (pre.rolls) {
    const r = await rollOpen("1d100", "Body or mind (Core p. 183)", actor);
    split = E.splitKind(species, r.total, null);
  }
  const key = E.TABLE_KEY[split.kind];
  const table = game.wfrp4e?.tables?.findTable?.(key);
  if (!table?.roll) return `failed: no "${key}" roll table in this world (the system's Table Settings name it)`;
  const draw = await table.roll();
  try { await draw.roll.toMessage({ flavor: table.name, speaker: { alias: `Mutation: ${E.firstName(actor.name)}` }, flags: MACHINE }, { rollMode: "publicroll" }); }
  catch (e) { console.warn("Malus fallen | table roll message", e); }
  const res = draw.results?.[0] ?? null, o = res?.toObject?.() ?? res ?? {};
  // only documentUuid: on a text row v14's old documentCollection / documentId read throws (the PC step, 2026-12-13)
  const uuid = o.documentUuid ?? res?.documentUuid ?? null;
  let item = null;
  try { item = uuid ? await fromUuid(uuid) : null; } catch { item = null; }
  let raw = "";
  try { raw = o.name ?? o.text ?? o.description ?? res?.name ?? ""; } catch { raw = o.name ?? o.description ?? ""; }
  const text = String(raw ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const base = { ...s, split: { roll: pre.rolls ? split.words.match(/rolled (\d+)/)?.[1] ?? null : null, kind: split.kind, words: split.words } };
  const result = { roll: draw.roll?.total ?? null, table: table.name };
  if (item && (item.type === "mutation" || item.type === "trait")) {
    const before = E.countsOf(actor);
    await actor.setFlag("world", CARD, { ...base, stage: "choice", before, falls: E.wouldFall(before, split.kind),
      result: { ...result, name: item.name, uuid: item.uuid, does: doesOf(item), trait: item.type !== "mutation" } });
    return `ok: rolled ${item.name}`;
  }
  await actor.setFlag("world", CARD, { ...base, stage: "name", result: { ...result, name: text || "the GM's choice" } });
  return `ok: rolled "${text}": the DM names it`;
}
async function pressDeny(actor, s) {
  const res = status(actor, "resilience");
  if (res < 1) return "refused: no Resilience left to refuse it";
  const up = { "system.status.resilience.value": res - 1, [`flags.world.${CARD}`]: { ...s, stage: "denied", by: game.user.id } };
  if (num(s.took) > 0) up["system.status.corruption.value"] = status(actor, "corruption") + num(s.took);   // no Corruption is lost (Core p. 171)
  await actor.update(up, { skipCorruption: true });
  return `ok: ${actor.name} refused ${s.result?.name ?? "the mutation"} for one Resilience`;
}
// Making an item runs its effects' creation scripts, and some open a dialog: fine for a player at their own window,
// a hang on a window nobody watches. A test press takes those scripts out (as the sandbox's reset does).
const CREATE_TRIGGERS = ["immediate", "onCreate", "addItems"];
function quiet(obj) {
  for (const e of obj.effects ?? []) {
    const sd = e?.system?.scriptData;
    if (Array.isArray(sd)) e.system.scriptData = sd.filter((sc) => !CREATE_TRIGGERS.includes(sc.trigger));
  }
  return obj;
}
async function pressTake(actor, s) {
  let item = null;
  try { item = s.result?.uuid ? await fromUuid(s.result.uuid) : null; } catch { item = null; }
  if (!item) return `failed: ${s.result?.name ?? "the rolled mutation"} could not be found again`;
  const kind = s.split?.kind ?? E.BODY, wpb = wpbOf(actor);            // Willpower Bonus before the mutation changes it
  const obj = item.toObject();
  delete obj._id;
  obj.flags = { ...(obj.flags ?? {}), world: { ...(obj.flags?.world ?? {}), mutation: kind, mutationCard: s.id } };
  if (s.test) quiet(obj);
  const made = await actor.createEmbeddedDocuments("Item", [obj], s.test ? { skipSpecialisationChoice: true } : {});
  if (!made?.length) return "failed: the mutation did not go on the sheet";
  await sleep(150);                                                    // the sheet's Bonuses with the new mutation's own change
  const c = E.countsOf(actor), fell = c.any;
  const up = { [`flags.world.${CARD}`]: { ...s, stage: "taken", counts: c, fell, by: game.user.id, item: made[0].id } };
  if (s.owe && wpb > 0) up["system.status.corruption.value"] = Math.max(0, status(actor, "corruption") - wpb);
  if (fell) up[`flags.world.${FALLING}`] = { at: Date.now(), by: game.user.id, card: s.id, kind, body: c.body, mind: c.mind, tb: c.tb, wpb: c.wpb, ...(s.test ? { test: true } : {}) };
  await actor.update(up, { skipCorruption: true });
  return `ok: ${actor.name} took ${item.name}${fell ? " and is falling to Chaos" : ""}`;
}
// One press of the card, in the pressing player's own window. act: "roll" | "deny" | "take".
export async function press(actor, act) {
  if (!actor) return "failed: no such character";
  if (!mayPress(actor)) return `refused: only ${E.firstName(actor.name)}'s own player presses this card`;
  const s0 = cardOf(actor);
  if (!s0 || !OPEN.includes(s0.stage)) return "failed: no mutation card is open";
  // a press through the test switch is marked as one, whoever opened the card: its falling mark is then a test's
  const s = !myPC(actor) && testPress(actor) ? { ...s0, test: true } : s0;
  if (S.busy.has(actor.id)) return "failed: the last press is still running";
  S.busy.add(actor.id);
  try {
    if (act === "roll" && s.stage === "roll") return await pressRoll(actor, s);
    if (act === "deny" && s.stage === "choice") return await pressDeny(actor, s);
    if (act === "take" && s.stage === "choice") return await pressTake(actor, s);
    return `failed: the card is at "${s.stage}": nothing to ${act}`;
  } catch (e) {
    console.error("Malus fallen | press", e);
    return `failed: ${e?.message ?? e}`;
  } finally { S.busy.delete(actor.id); }
}

// "It shows" / "I hide it" (#181): the player's own word on a mutation of the body, changed as often as they like, on an old
// card too. It is kept on the mutation's item; scars.js reads it there. key: the card that put it on, or, for one that came
// without a card, its item (the buttons then stand under the player's private warning).
const ofBody = (i) => (i.getFlag?.("world", "mutation") ?? (i.type === "mutation" ? i.system?.mutationType?.value : null)) === E.BODY;
const mutationBy = (actor, key) => actor?.items?.find((i) => ofBody(i) && (i.id === key || i.getFlag("world", "mutationCard") === key)) ?? null;
export async function show(actor, key, on) {
  if (!mayPress(actor)) return `refused: only ${E.firstName(actor?.name) || "the character"}'s own player says whether it shows`;
  const item = mutationBy(actor, key);
  if (!item) return "failed: that mutation is not on the sheet any more";
  await item.update({ [`flags.world.${SHOWS}`]: !!on });
  return `ok: ${item.name} ${on ? "shows" : "is hidden"}`;
}
function drawShows(msg, el, root, actor, key) {
  const item = mayPress(actor) ? mutationBy(actor, key) : null;
  root.querySelector(".mm-shows")?.parentElement.remove();
  if (!item) return;
  const box = document.createElement("div");
  box.className = "malus-mutation";
  box.innerHTML = E.showsHtml(item.name, item.getFlag("world", SHOWS) ?? null);
  for (const b of box.querySelectorAll("button[data-malus-shows]")) b.addEventListener("click", async (ev) => {
    ev.preventDefault();
    b.disabled = true;
    const r = await show(actor, key, b.dataset.malusShows === "yes").catch((e) => `failed: ${e?.message ?? e}`);
    if (!/^ok/.test(r)) { ui.notifications?.warn(r.replace(/^\w+: /, "")); b.disabled = false; } else draw(msg, el);
  });
  root.append(box);
}

// ---------------------------------------------------------------- the card: drawing it, on every window
function draw(msg, el) {
  const f = msg?.flags?.[MOD]?.mutationCard, bare = msg?.flags?.[MOD]?.mutationShows;
  if (!f && !bare) return;
  const root = el?.querySelector?.(".message-content") ?? el;
  if (!root) return;
  const actor = game.actors.get((f ?? bare).actor);
  if (f) drawCard(f, root, actor, cardOf(actor));
  drawShows(msg, el, root, actor, f ? f.card : bare.item);
}
function drawCard(f, root, actor, s) {
  if (!actor || !s || s.id !== f.card) { root.innerHTML = `<div class="malus-mutation"><p><i>This mutation card is closed.</i></p></div>`; return; }
  const view = { ...s, result: s.result ? { ...s.result, link: s.result.uuid
    ? `<a class="content-link" draggable="true" data-link data-uuid="${esc(s.result.uuid)}">${esc(s.result.name)}</a>` : null } : null };
  root.innerHTML = E.cardHtml(view, { name: actor.name, resilience: status(actor, "resilience") });
  const can = mayPress(actor);
  for (const b of root.querySelectorAll("button[data-malus-mutation]")) {
    if (!can) { b.disabled = true; b.title = `Only ${E.firstName(actor.name)}'s own player presses this.`; continue; }
    b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      b.disabled = true;
      const r = await press(actor, b.dataset.malusMutation);
      if (!/^ok/.test(String(r))) { ui.notifications?.warn(String(r).replace(/^\w+: /, "")); b.disabled = false; }
    });
  }
}
function redraw(actor) {
  const list = game.messages?.contents ?? [];
  for (const m of list.slice(-60)) if ((m.flags?.[MOD]?.mutationCard ?? m.flags?.[MOD]?.mutationShows)?.actor === actor.id) { try { ui.chat?.updateMessage?.(m); } catch {} }
}

// ---------------------------------------------------------------- what the table GM's window does when a card moves
const told = new Map();      // actor id -> "<card id>:<stage>" last told to the DM
function onCard(actor) {
  const s = cardOf(actor);
  if (!s) return;
  const key = `${s.id}:${s.stage}:${s.forced ?? ""}:${s.result?.name ?? ""}`;
  if (told.get(actor.id) === key) return;
  told.set(actor.id, key);
  if (s.stage === "passed" || s.quiet) return;      // the Sandbox check's rehearsal tells nobody
  const c = s.stage === "taken" ? s.counts ?? E.countsOf(actor) : null;
  const line = E.dmLine(actor.name, s, c);
  if (line) sayDM(line, modeOf(actor), s.stage === "taken" && !!s.fell);
}
// the fair warning after every mutation a PC takes, whatever put it on the sheet
function onMutation(item) {
  const actor = item?.parent;
  if (!actor || actor.documentName !== "Actor" || isFallen(actor) || !isPC(actor)) return;
  const flagged = item.getFlag?.("world", "mutation");
  if (item.type !== "mutation" && !flagged) return;
  if (cardOf(actor)?.quiet) return;                  // the Sandbox check's rehearsal: no whisper, no line
  setTimeout(async () => {
    try {
      const c = E.countsOf(actor);
      const bare = !item.getFlag?.("world", "mutationCard") && ofBody(item);   // no card to ask "does it show?" on (#181)
      await whisperPlayers(actor, E.warnLine(actor.name, c, { you: true }), "Mutations", bare ? { flags: { mutationShows: { actor: actor.id, item: item.id } } } : {});
      // a mutation the card put on is told to the DM with the card's own line; any other is told here
      if (!item.getFlag?.("world", "mutationCard")) sayDM(`[Mutation, from the DM Helper.] ${actor.name} gained ${item.name} (not by the card). ${E.warnLine(actor.name, c)}`, modeOf(actor));
    } catch (e) { console.warn("Malus fallen | warning", e); }
  }, 600);
}

// ---------------------------------------------------------------- the system's own mutate test (Core p. 183)
function onRollTest(test) {
  try {
    if (!test?.options?.mutate) return;
    const actor = test.actor;
    if (!actor || actor.type !== "character" || isFallen(actor) || !isPC(actor)) return;
    const cur = cardOf(actor);
    if (test.failed ?? (test.result?.outcome === "failure")) {
      if (cur && OPEN.includes(cur.stage)) {                           // a reroll that failed again: the card stands,
        // and the system took Willpower Bonus again: remembered, so a denial or a later pass gives all of it back
        if (cur.cause === "corruption") actor.setFlag("world", CARD, { ...cur, took: num(cur.took) + wpbOf(actor) }).catch((e) => console.warn("Malus fallen | reroll", e));
        return;
      }
      open(actor, { cause: "corruption", took: wpbOf(actor) }).catch((e) => console.warn("Malus fallen | card", e));
    } else if (cur && OPEN.includes(cur.stage) && cur.cause === "corruption") {
      // a Fortune reroll of the test passed: the mutation is held off, and what the system took comes back
      const up = { [`flags.world.${CARD}`]: { ...cur, stage: "passed" } };
      if (num(cur.took) > 0) up["system.status.corruption.value"] = status(actor, "corruption") + num(cur.took);
      actor.update(up, { skipCorruption: true }).catch((e) => console.warn("Malus fallen | reroll", e));
    }
  } catch (e) { console.warn("Malus fallen | mutate test", e); }
}

// ---------------------------------------------------------------- the handover (the table GM's window)
async function fallenFolder(sandbox) {
  const nm = sandbox ? E.SANDBOX_FOLDER : E.FOLDER;
  const f = game.folders.find((x) => x.type === "Actor" && x.name === nm && !x.folder);
  if (f) return f;
  return Folder.create({ name: nm, type: "Actor", color: "#4a1f1f", flags: { world: sandbox ? { sandbox: true, fallenFolder: true } : { fallenFolder: true } } });
}
const spaceScenes = (space) => game.scenes.filter((s) => sceneSpace(s) === space && !s.getFlag?.("world", "buildBin"));
function hangData(actor, space) {
  const j = game.journal.getName(helperJournalName(space));
  let papers = [];
  try {
    papers = game.journal.filter((x) => x.getFlag?.("world", "handout") && !x.getFlag("world", "handout").gone).map((x) => {
      const h = x.getFlag("world", "handout") ?? {};
      return { name: x.name, holders: [].concat(h.holder ?? []).map(String) };
    });
  } catch { papers = []; }
  return { ledger: j?.getFlag("world", "dmHelperLedger") ?? [], accounts: j?.getFlag("world", "dmHelperAccounts")?.list ?? [],
    watches: j?.getFlag("world", "dmHelperWatches") ?? [], papers, light: !!actor.getFlag?.("world", "malusLight") };
}
export function refusal(actor, space) {
  if (!actor) return "no such actor";
  if (space && spaceOf(actor) !== space) return `${actor.name} is not in the ${space}: a ${space} line never touches the other space's actors`;
  const mark = fallingOf(actor);
  return E.fallRefusal({ name: actor.name, type: actor.type, fallen: isFallen(actor), isPC: isPC(actor), falling: mark,
    // the mark counts only while the mutation its card put on is still on the sheet (a sheet put right since is no fall)
    byPlayer: ownPress(actor, mark) && actor.items.some((i) => i.getFlag?.("world", "mutationCard") === mark.card), counts: E.countsOf(actor) });
}
// "> Do: fall <PC>": the moment the character stops being its player's. -> a Do-line answer with every step.
export async function fall(actor, { space = null } = {}) {
  const why = refusal(actor, space);
  if (why) return `refused: ${why}`;
  if (S.busy.has(`fall:${actor.id}`)) return "failed: this handover is already running";
  S.busy.add(`fall:${actor.id}`);
  try { return await handOver(actor); } finally { S.busy.delete(`fall:${actor.id}`); }
}
async function handOver(actor) {
  const sandbox = spaceOf(actor) === "sandbox", sp = spaceOf(actor), steps = [];
  const obj = actor.toObject(), was = E.sheetFacts(actor);
  const folder = await fallenFolder(sandbox);
  // 1 the NPC sheet
  const npc = await Actor.create(E.npcData(obj, { folder: folder.id, sandbox, from: actor.id, at: Date.now() }), { skipItems: true, skipSpecialisationChoice: true });
  if (!npc) return "failed: the NPC sheet could not be made: nothing was changed";
  await sleep(200);
  const diff = E.compare(was, E.sheetFacts(npc));
  // the answer is cut at 600 letters on its way to the DM (do_lines.py): what the DM must act on goes first (warn),
  // what only records the handover last (steps)
  const warn = [];
  if (diff.length) warn.push(`DIFFERENCES between the NPC sheet and the old sheet: ${diff.join("; ")}`);
  steps.push(`NPC sheet "${npc.name}" (${npc.id}) in "${folder.name}"${diff.length ? "" : ", matching the old sheet"} (Fate, Fortune, Resilience, Resolve not carried)`);
  // 2 the old sheet
  const assigned = game.users.filter((u) => u.character?.id === actor.id).map((u) => u.id);
  let gmPlays = null;
  try {
    const v = String(game.settings.get(MOD, "gmPlays") ?? "").trim();
    if (v && (v === actor.id || lc(v) === lc(actor.name) || lc(E.firstName(v)) === lc(E.firstName(actor.name))) && !sandbox) gmPlays = v;
  } catch {}
  const tokens = [], combatants = [];
  for (const sc of spaceScenes(sp)) for (const t of sc.tokens) if (t.actorId === actor.id) tokens.push({ scene: sc.id, id: t.id, link: !!t.actorLink, name: t.name, img: t.texture?.src ?? null, look: t.getFlag?.("world", "malusLook") ?? null });
  for (const c of game.combats) for (const cb of c.combatants) if (cb.actorId === actor.id) combatants.push({ combat: c.id, id: cb.id });
  const record = { at: Date.now(), npc: npc.id, name: actor.name, folder: actor.folder?.id ?? null, ownership: { ...(obj.ownership ?? {}) },
    players: playersOf(actor).map((u) => u.id), assigned, gmPlays, tokens, combatants };
  const hang = E.hangs({ id: actor.id, name: actor.name }, hangData(actor, sp));
  await actor.update(E.keptPatch(obj, { folder: folder.id, users: game.users.map((u) => ({ id: u.id, isGM: u.isGM })), record }));
  for (const id of assigned) { try { await game.users.get(id)?.update({ character: null }); } catch (e) { console.warn("Malus fallen | assigned character", e); } }
  if (gmPlays) { try { await game.settings.set(MOD, "gmPlays", ""); } catch (e) { console.warn("Malus fallen | gmPlays", e); } }
  steps.push(`old sheet kept as "${actor.name}" in the same folder, no player's${assigned.length ? `, no longer ${assigned.map((id) => game.users.get(id)?.name).join(" and ")}'s assigned character` : ""}${gmPlays ? ', "PC played from the GM login" cleared' : ""}`);
  // 3 tokens and fight
  const bySc = new Map();
  // everyone knows this face: the token keeps its name and picture (looks.js would show an NPC nobody has met as a
  // "Stranger" with a plain picture; the PC step of 2026-12-13 saw exactly that)
  const look = (t) => ({ known: true, name: t.name || npc.name, ...(t.img ? { shown: t.img } : {}), fallen: true });
  for (const t of tokens) bySc.set(t.scene, [...(bySc.get(t.scene) ?? []), { _id: t.id, actorId: npc.id, actorLink: true, "flags.world.malusLook": look(t) }]);
  for (const [sid, ups] of bySc) { try { await game.scenes.get(sid).updateEmbeddedDocuments("Token", ups); } catch (e) { warn.push(`WARNING: tokens on "${game.scenes.get(sid)?.name}" not changed: ${e.message}`); } }
  const byC = new Map();
  for (const c of combatants) byC.set(c.combat, [...(byC.get(c.combat) ?? []), { _id: c.id, actorId: npc.id }]);
  for (const [cid, ups] of byC) { try { await game.combats.get(cid).updateEmbeddedDocuments("Combatant", ups); } catch (e) { warn.push(`WARNING: the fight's order not changed: ${e.message}`); } }
  steps.push(`${tokens.length} token${tokens.length === 1 ? "" : "s"} now the NPC's, in place${combatants.length ? `; in the fight it keeps its place in the order and its next turn is an NPC's` : ""}`);
  // 4 what hangs on the character
  const head = [`${npc.name} has fallen to Chaos (Core p. 183) and is your NPC from now. Write its card in this reply or the next ([card] with actor: ${npc.name}, source: "fallen PC, <date>, Core p. 183"; guide/corruption/fall.md)`,
    hang.length ? `Hanging on the character, yours to settle (its goods and handouts go with it): ${hang.join("; ")}` : "Nothing else hangs on the character"];
  return `ok: ${[...head, ...warn, ...steps].join(". ")}.`;
}

// a token going back to the player's sheet: its link, name and picture as recorded (the fall's look mark comes off after)
function undoToken(t, actor, was) {
  const up = { _id: t.id, actorId: actor.id, actorLink: was?.link ?? true };
  if (was?.name) up.name = was.name;
  if (was?.img) up["texture.src"] = was.img;
  return up;
}
// Put a fall back (a mistake only, on Dustin's out-of-character word; a sandbox reset). remove: delete the NPC sheet
// instead of binning it, only for a sandbox-flagged one. -> words.
export async function undo(actor, { remove = false } = {}) {
  const rec = actor?.getFlag?.("world", FALLEN);
  if (!rec) return `${actor?.name ?? "That actor"} has not fallen: nothing to undo`;
  const out = [], npc = game.actors.get(rec.npc) ?? null;
  // the sheet first, a step at a time, and looked at before anything else is touched (the PC step of 2026-12-13: one
  // update with the name, the owners and the mark's removal together answered without a word and changed nothing)
  const patch = E.undoPatch(rec), errs = [];
  if (patch.folder && !game.folders.get(patch.folder)) patch.folder = null;
  const step = async (what, fn) => { try { await fn(); } catch (e) { errs.push(`${what}: ${e?.message ?? e}`); } };
  await step("name, folder, owners", () => actor.update(patch, { malusFallenUndo: true }));   // the owners coming back are no new character (onNewOwner)
  await step("the fallen mark", () => actor.unsetFlag("world", FALLEN));
  if (actor.getFlag("world", FALLEN)) await step("the fallen mark, second way", () => actor.update({ [`flags.world.-=${FALLEN}`]: null }, { malusFallenUndo: true }));
  if (actor.name !== rec.name) await step("the name, second way", () => actor.update({ name: rec.name }, { malusFallenUndo: true, diff: false }));
  const stayed = [];
  if (actor.name !== rec.name) stayed.push(`the name is still "${actor.name}"`);
  if (actor.getFlag("world", FALLEN)) stayed.push("the fallen mark is still on the sheet");
  if (stayed.length) return `failed: the undo did not take on the sheet (${stayed.join("; ")}${errs.length ? `; ${errs.join("; ")}` : "; Foundry gave no error"}): tokens and the NPC sheet were left as they are`;
  const bySc = new Map(), byC = new Map();
  for (const sc of game.scenes) for (const t of sc.tokens) if (npc && t.actorId === npc.id) bySc.set(sc.id, [...(bySc.get(sc.id) ?? []), undoToken(t, actor, (rec.tokens ?? []).find((x) => x.id === t.id))]);
  for (const c of game.combats) for (const cb of c.combatants) if (npc && cb.actorId === npc.id) byC.set(c.id, [...(byC.get(c.id) ?? []), { _id: cb.id, actorId: actor.id }]);
  let n = 0;
  let back = 0;
  for (const [sid, ups] of bySc) {
    const sc = game.scenes.get(sid);
    for (const u of ups) globalThis.MalusHands?.allow?.(u._id);   // the player's token put back is code's (#110)
    await sc.updateEmbeddedDocuments("Token", ups); n += ups.length;
    // the fallen had walked out (NPC movement put its token away): the player's token stands on the map again
    for (const u of ups) {
      const td = sc.tokens.get(u._id);
      if (td?.getFlag?.("world", "malusLook")?.fallen) { try { await td.unsetFlag("world", "malusLook"); } catch (e) { console.warn("Malus fallen | undo, look mark", e); } }
      if (!td?.getFlag?.("world", "malusState")?.gone) continue;
      try {
        if (globalThis.MalusNPC?.bringBack) await globalThis.MalusNPC.bringBack(td, { by: "fallen undo" });
        else await td.update({ hidden: false, "flags.world.malusState.gone": false });
        back++;
      } catch (e) { console.warn("Malus fallen | undo, token back", e); }
    }
  }
  for (const [cid, ups] of byC) await game.combats.get(cid).updateEmbeddedDocuments("Combatant", ups);
  for (const id of rec.assigned ?? []) { const u = game.users.get(id); if (u && !u.character) { try { await u.update({ character: actor.id }); } catch {} } }
  if (rec.gmPlays) { try { await game.settings.set(MOD, "gmPlays", rec.gmPlays); } catch {} }
  out.push(`${actor.name} is its player's again: name, folder, owners${(rec.assigned ?? []).length ? ", assigned character" : ""} back, ${n} token${n === 1 ? "" : "s"} pointed back${back ? `, ${back} that had walked out standing on the map again` : ""}`);
  // what a sandbox test put on the copy comes off with it
  const t = actor.getFlag?.("world", "fallenRehearsal");
  if (t && isTutorialCopy(actor)) {
    const ids = (t.items ?? []).filter((id) => actor.items.get(id));
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
    await actor.update({ "system.status.resilience.value": num(t.resilience), "system.status.corruption.value": num(t.corruption),
      "flags.world.-=fallenRehearsal": null, [`flags.world.-=${FALLING}`]: null, [`flags.world.-=${CARD}`]: null }, { skipCorruption: true });
    out.push(`the test's ${ids.length} mutation${ids.length === 1 ? "" : "s"} taken off the copy`);
  }
  if (npc) {
    if (remove && npc.getFlag("world", "sandbox")) { await npc.delete(); out.push("the sandbox NPC sheet removed"); }
    else { await bin(npc); out.push(`the NPC sheet is in the Build bin ("(bin) ${rec.name ? E.firstName(rec.name) : npc.name}...")`); }
  } else out.push("its NPC sheet was already gone");
  return `Undone: ${out.join("; ")}.`;
}
// to the Build bin, as World CLI and the sandbox bin (sandbox.js binPatch): renamed, GM only, its world flags kept in the flag
async function bin(d, by = "fallen undo") {
  const all = game.folders.filter((f) => f.type === "Actor" && f.name === "Build bin");
  const folder = (all.find((f) => f.getFlag?.("world", "buildBin")) ?? all[0]
    ?? await Folder.create({ name: "Build bin", type: "Actor", color: "#5a3a1a", flags: { world: { buildBin: true } } })).id;
  const world = { ...(d.flags?.world ?? {}) };
  delete world.buildBin;
  const own = { ...(d.ownership ?? {}) };
  const flag = { name: d.name, folder: d.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10), world, ownership: own };
  const p = { name: `(bin) ${d.name}`, folder, "flags.world.buildBin": flag,
    ownership: Object.fromEntries([["default", 0], ...Object.keys(own).filter((k) => k !== "default").map((k) => [k, 0])]) };
  for (const k of Object.keys(world)) p[`flags.world.-=${k}`] = null;
  await d.update(p);
}

// ---------------------------------------------------------------- lists and reminders (the DM Helper asks)
const inSpace = (a, space) => spaceOf(a) === space;
export const fallenNpcs = (space) => game.actors.filter((a) => a.type !== "character" && a.getFlag?.("world", "fallenFrom") && !a.getFlag?.("world", "buildBin") && inSpace(a, space));
export const keptSheets = (space) => game.actors.filter((a) => isFallen(a) && inSpace(a, space));
// "Mutations: body 2 of 4, mind 1 of 4" for a PC with one mutation or more (the DM Helper's due and status), "" otherwise
export function dueText(actor) {
  if (!actor || isFallen(actor)) return "";
  const c = E.countsOf(actor);
  if (!c.has && !fallingOf(actor)) return "";
  const f = fallingOf(actor) && actor.type === "character" ? `; FALLING: its player took the mutation that breaks the limit: "> Do: fall ${actor.name}" after the last moment` : "";
  return E.countsLine(c) + f;
}
// the mutations action: every PC of the space, also those with none
export function list(space, pcs = null) {
  const all = pcs ?? game.actors.filter((a) => a.type === "character" && isPC(a) && inSpace(a, space));
  const lines = all.map((a) => {
    const c = E.countsOf(a), s = cardOf(a);
    const card = s && OPEN.includes(s.stage) ? `; mutation card open (${s.stage})` : "";
    return `- ${a.name}: ${E.countsLine(c).replace(/^Mutations: /, "")}; can bear ${c.bodyLeft} more of the body, ${c.mindLeft} more of the mind${fallingOf(a) ? "; FALLING" : ""}${card}`;
  });
  const gone = fallenNpcs(space).map((n) => `- ${n.name} (fallen, the DM's NPC): ${E.countsLine(E.countsOf(n)).replace(/^Mutations: /, "")}`);
  return [`Mutations against the limits (body against Toughness Bonus, mind against Willpower Bonus; more than the Bonus is the fall, Core p. 183):`,
    ...(lines.length ? lines : ["- no PCs here"]), ...gone].join("\n");
}
let cards = { at: 0, mode: null, list: null };
async function cardList(mode) {
  if (cards.mode === mode && Date.now() - cards.at < 4000) return cards.list;
  let l = null;
  try {
    const r = await fetch(`${BRIDGE}/looks?mode=${mode}`, { cache: "no-store" });
    if (r.ok) l = (await r.json()).cards ?? [];
  } catch { l = null; }                                                  // bridge not running: nothing is said
  cards = { at: Date.now(), mode, list: l };
  return l;
}
const isDead = (a) => !!a?.statuses?.has?.("dead") || !!a?.hasCondition?.("dead");
// "Fallen: <Name> has no card", until a card names the NPC sheet or it is dead (the "no clock" reminder is Build 2's)
const clocksOf = (space) => game.journal.getName(helperJournalName(space))?.getFlag("world", "dmHelperClocks") ?? [];
const isCaught = (n) => !!n?.getFlag?.("world", "fallenCaught");
export async function reminders(space) {
  const npcs = fallenNpcs(space);
  if (!npcs.length) return [];
  return E.reminders(npcs.map((n) => ({ name: n.name, id: n.id, dead: isDead(n), caught: isCaught(n) })), await cardList(modeOfSpace(space)), clocksOf(space));
}
// ---------------------------------------------------------------- the clock's tie (Build 2; the DM Helper's offstage)
const findFallenNpc = (who, space) => {
  const w = lc(who), all = fallenNpcs(space);
  return all.find((n) => n.id === who || lc(n.name) === w) ?? all.find((n) => lc(E.firstName(n.name)) === lc(E.firstName(who))) ?? null;
};
const findUser = (login) => game.users.find((u) => u.name !== "Claude" && lc(u.name) === lc(login)) ?? null;
// does this login own a PC in this space right now? (the held last step of a fallen's clock asks)
export function hasPC(login, space) {
  const u = findUser(login);
  if (!u) return false;
  const own = (a) => a.type === "character" && !isFallen(a) && !a.getFlag?.("world", "buildBin") && !a.getFlag?.("world", "tutorialMaster");
  if (space === "sandbox") {
    const c = sandboxPCOf(u);
    if (c && own(c)) return true;
    return game.actors.some((a) => own(a) && a.getFlag?.("world", "sandbox") && a.testUserPermission(u, "OWNER") && !u.isGM);
  }
  const pc = pcOf(u);
  if (pc && own(pc) && !isSandboxActor(pc)) return true;
  // (pcOf may have met a sandbox sheet of theirs first: any campaign character they own counts)
  return !u.isGM && game.actors.some((a) => own(a) && !isSandboxActor(a) && a.testUserPermission(u, "OWNER"));
}
// offstage add with fallen: "<NPC name>": the fallen it is tied to and the login its last step waits for (the old
// character's player, unless the line names one). -> {name, id, waitsFor} | {error}
export function clockTie(who, space, waitsFor = null) {
  const npc = findFallenNpc(String(who ?? ""), space);
  if (!npc) return { error: `no fallen called "${who}" in the ${space} (${fallenNpcs(space).map((n) => n.name).join(", ") || "nobody has fallen"})` };
  if (isDead(npc)) return { error: `${npc.name} is dead: no clock (set its card to status: dead)` };
  let login = null;
  if (waitsFor) {
    const u = findUser(waitsFor);
    if (!u) return { error: `no login called "${waitsFor}" (lastWaitsFor is the old character's player)` };
    login = u.name;
  } else {
    const rec = game.actors.get(npc.getFlag("world", "fallenFrom"))?.getFlag?.("world", FALLEN) ?? {};
    const u = (rec.players ?? []).map((id) => game.users.get(id)).find(Boolean) ?? (rec.gmPlays ? gmUser() : null);
    login = u?.name ?? null;
  }
  return { name: npc.name, id: npc.id, waitsFor: login };
}
export function fallenList(space) {
  const kept = keptSheets(space);
  if (!kept.length) return `Nobody has fallen to Chaos in the ${space}.`;
  return `Fallen to Chaos in the ${space} (${kept.length}):\n` + kept.map((a) => {
    const r = a.getFlag("world", FALLEN), npc = game.actors.get(r.npc);
    const clock = npc ? clocksOf(space).find((c) => E.clockIsOf(c, npc)) : null;
    const hook = !npc ? "" : isDead(npc) ? "; dead" : isCaught(npc) ? "; caught" : clock ? `; clock ${clock.id}${clock.finished ? " (finished)" : ""}` : "; no clock";
    return `- ${r.name}: ${npc ? `the DM's NPC "${npc.name}" (${npc.id})` : "its NPC sheet is gone"}; the kept sheet is "${a.name}"; fell ${new Date(r.at).toISOString().slice(0, 10)}${hook}`;
  }).join("\n");
}
const findKept = (who, space) => {
  const w = lc(who), kept = keptSheets(space);
  return kept.find((a) => a.id === who || lc(a.getFlag("world", FALLEN)?.name) === w || lc(a.name) === w)
    ?? kept.find((a) => lc(E.firstName(a.getFlag("world", FALLEN)?.name)) === lc(E.firstName(who))) ?? null;
};
// the DM Helper's fallen action: list | undo {who} | test {who} (the sandbox only: the Sandbox check's rehearsal)
export async function action(a = {}, space = "campaign") {
  const op = lc(a.op ?? "list");
  if (op === "list") return fallenList(space);
  if (op === "undo") {
    const x = findKept(a.who ?? a.name ?? "", space);
    if (!x) return `fallen undo: nobody called "${a.who ?? a.name ?? ""}" has fallen in the ${space} (fallen {op: "list"})`;
    return undo(x, { remove: space === "sandbox" });
  }
  if (op === "test") return testFall(a.who ?? a.name ?? "", space);
  if (op === "caught") {
    const n = findFallenNpc(a.who ?? a.name ?? "", space);
    if (!n) return `fallen caught: no fallen called "${a.who ?? a.name ?? ""}" in the ${space} (fallen {op: "list"})`;
    const free = a.free === true || lc(a.free) === "true";
    if (free) await n.unsetFlag("world", "fallenCaught"); else await n.setFlag("world", "fallenCaught", true);
    return free ? `${n.name} is loose again: it needs a clock (offstage add with fallen: "${n.name}").` : `${n.name} is marked caught: no clock is asked for (it got away after all: fallen {op: "caught", who, free: true}).`;
  }
  if (op === "takeover") return (await takeover(a, space)).text;
  if (op === "untake") {
    const w = lc(a.who ?? a.name ?? "");
    const c = game.actors.find((x) => x.type === "character" && x.getFlag?.("world", "takenOver") && !x.getFlag("world", "buildBin") && inSpace(x, space) && (x.id === (a.who ?? "") || lc(x.name) === w || lc(E.firstName(x.name)) === lc(E.firstName(w))));
    if (!c) return `fallen untake: no taken-over hireling called "${a.who ?? a.name ?? ""}" in the ${space}`;
    return untake(c, { remove: space === "sandbox" });
  }
  return "fallen ops: list | undo {who} | caught {who, free?} | takeover {hireling, player, extraFate, extraResilience} | untake {who}";
}

// ---------------------------------------------------------------- the fallen's own mutation (Build 2; decision 12)
// "> Do: mutate <the fallen>, body | mind[, choice <name>]": only when a clock step says it changes. The book's table
// is rolled here and shown nowhere (the clock is hidden from every player, Dustin included); the result goes on the NPC
// sheet. No card, no Resilience, no limit: it is already lost.
async function mutateFallen(npc, { kind = null, choice = null } = {}) {
  const isNpc = npc?.type !== "character" && !!npc?.getFlag?.("world", "fallenFrom") && !npc.getFlag("world", "buildBin");
  const pending = npc?.getFlag?.("world", "fallenChoice")?.kind ?? null;
  const why = E.fallenMutateRefusal({ name: npc?.name, fallenNpc: isNpc, kind, choice, pending });
  if (why) return `refused: ${why}`;
  let item = null, how = "";
  if (choice) {
    item = await findNamed(choice);
    if (!item) return `failed: no Mutation or Creature Trait called "${choice}" in the world or its compendia (the exact name, from an owned book)`;
    how = `the GM's choice on the ${E.TABLE_NAME[kind]}`;
  } else {
    const key = E.TABLE_KEY[kind], table = game.wfrp4e?.tables?.findTable?.(key);
    if (!table?.roll) return `failed: no "${key}" roll table in this world (the system's Table Settings name it)`;
    const draw = await table.roll();
    const res = draw.results?.[0] ?? null, o = res?.toObject?.() ?? res ?? {};
    const uuid = o.documentUuid ?? res?.documentUuid ?? null;      // only documentUuid (v14; see pressRoll)
    try { item = uuid ? await fromUuid(uuid) : null; } catch { item = null; }
    how = `rolled ${draw.roll?.total ?? "?"} on the ${E.TABLE_NAME[kind]}, hidden`;
    if (!item || (item.type !== "mutation" && item.type !== "trait")) {
      let raw = "";
      try { raw = o.name ?? o.text ?? o.description ?? res?.name ?? ""; } catch { raw = ""; }
      await npc.setFlag("world", "fallenChoice", { kind, at: Date.now() });
      return `ok: ${npc.name} ${how}: "${String(raw).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "the GM's choice"}". Nothing is on the sheet yet: name a Mutation or Creature Trait ` +
        `from an owned book with "> Do: mutate ${npc.name}, ${E.KIND_WORD[kind]}, choice <its name>"`;
    }
  }
  const obj = quiet(item.toObject());            // no creation script: a dialog in a window nobody watches would hang, or show
  delete obj._id;
  obj.flags = { ...(obj.flags ?? {}), world: { ...(obj.flags?.world ?? {}), mutation: kind, fallenLater: true } };
  const made = await npc.createEmbeddedDocuments("Item", [obj], { skipSpecialisationChoice: true });
  if (!made?.length) return "failed: the mutation did not go on the sheet";
  if (pending) { try { await npc.unsetFlag("world", "fallenChoice"); } catch (e) { console.warn("Malus fallen | choice mark", e); } }
  await sleep(150);
  const c = E.countsOf(npc), does = doesOf(item);
  return `ok: ${npc.name} ${how}: ${item.name} is on its sheet (no card, no limit: it is already lost; players see nothing). ` +
    `Now body ${c.body}, mind ${c.mind}. Its creation scripts were not run: apply by hand anything its text asks you to choose or roll. ${does ? `It does: ${does.slice(0, 220)}` : ""}`.trim();
}

// ---------------------------------------------------------------- a hireling taken over (Build 2; decision 6, Core p. 309)
// fallen {op: "takeover", hireling, player, extraFate, extraResilience}: on Dustin's or the player's out-of-character
// word. The hireling's NPC sheet becomes a character sheet owned by that player, by the same copy-and-compare as the
// handover; its tokens point at the new sheet in place; the NPC sheet goes to the Build bin (nothing is deleted).
// -> {ok, text, name, npc: the old sheet's id} (the DM Helper closes the wage line when ok)
const employedLine = (npc, space) => (game.journal.getName(helperJournalName(space))?.getFlag("world", "dmHelperLedger") ?? [])
  .find((h) => h?.status === "employed" && (h.actorId === npc.id || lc(h.name) === lc(npc.name))) ?? null;
export async function takeover(a = {}, space = "campaign") {
  const asked = String(a.hireling ?? a.who ?? "").trim(), askedPlayer = String(a.player ?? "").trim();
  const pool = game.actors.filter((x) => !x.getFlag?.("world", "buildBin") && inSpace(x, space) && !isFallen(x));
  const npc = pool.find((x) => x.id === asked || lc(x.name) === lc(asked)) ?? pool.find((x) => x.type !== "character" && asked && lc(E.firstName(x.name)) === lc(E.firstName(asked))) ?? null;
  const user = askedPlayer ? findUser(askedPlayer) : null;
  const why = E.takeoverRefusal({ asked, askedPlayer, found: !!npc, name: npc?.name, type: npc?.type, fallen: !!npc?.getFlag?.("world", "fallenFrom"),
    player: user?.name ?? null, hasPC: user ? hasPC(user.name, space) : false, employed: npc ? !!employedLine(npc, space) : false });
  if (why) return { ok: false, text: `Refused: ${why}.` };
  if (user.isGM && space === "sandbox") return { ok: false, text: "Refused: in the sandbox a hireling is taken over by a player login, not the Gamemaster's." };
  // an unlinked token carries the hireling's own Wounds and Conditions: the sheet is read through it
  const tokens = [];
  for (const sc of spaceScenes(space)) for (const t of sc.tokens) if (t.actorId === npc.id) tokens.push(t);
  const loose = tokens.filter((t) => !t.actorLink);
  if (loose.length > 1) return { ok: false, text: `Refused: ${npc.name} has ${loose.length} unlinked tokens (each its own Wounds): leave one on the maps, then run it again.` };
  const srcActor = loose[0]?.actor ?? npc;
  const pts = E.takeoverPoints(srcActor.system?.details?.species?.value ?? "", a);
  if (pts.error) return { ok: false, text: `Refused: ${pts.error}.` };
  if (pts.ask) return { ok: false, text: `Not done yet. ${pts.ask}.` };
  if (S.busy.has(`take:${npc.id}`)) return { ok: false, text: "failed: this takeover is already running" };
  S.busy.add(`take:${npc.id}`);
  try {
    const sandbox = space === "sandbox", was = E.sheetFacts(srcActor), steps = [], warn = [];
    const folder = game.actors.find((x) => x.type === "character" && isPC(x) && inSpace(x, space))?.folder?.id ?? null;
    const record = { at: Date.now(), from: npc.id, user: user.id, tokens: tokens.map((t) => ({ scene: t.parent.id, id: t.id, link: !!t.actorLink })), assigned: false, gmPlays: false };
    const data = E.pcData(srcActor.toObject(), { folder, owner: user.isGM ? null : user.id, sandbox, from: npc.id, at: record.at, fate: pts.fate, resilience: pts.resilience });
    data.flags.world.takenOver = record;
    const pc = await Actor.create(data, { skipItems: true, skipSpecialisationChoice: true });
    if (!pc) return { ok: false, text: "failed: the character sheet could not be made: nothing was changed" };
    await sleep(200);
    const diff = E.compare(was, E.sheetFacts(pc));
    if (diff.length) warn.push(`DIFFERENCES between the character sheet and the hireling's: ${diff.join("; ")}`);
    steps.push(`character sheet "${pc.name}" (${pc.id})${diff.length ? "" : ", matching the hireling's sheet"}, ${user.name}'s; ${pts.words}; Fortune and Resolve the same; its XP starts at 0`);
    const bySc = new Map();
    for (const t of tokens) bySc.set(t.parent.id, [...(bySc.get(t.parent.id) ?? []), { _id: t.id, actorId: pc.id, actorLink: true }]);
    for (const [sid, ups] of bySc) { try { await game.scenes.get(sid).updateEmbeddedDocuments("Token", ups); } catch (e) { warn.push(`WARNING: tokens on "${game.scenes.get(sid)?.name}" not changed: ${e.message}`); } }
    const byC = new Map();
    for (const c of game.combats) for (const cb of c.combatants) if (cb.actorId === npc.id) byC.set(c.id, [...(byC.get(c.id) ?? []), { _id: cb.id, actorId: pc.id }]);
    for (const [cid, ups] of byC) { try { await game.combats.get(cid).updateEmbeddedDocuments("Combatant", ups); } catch (e) { warn.push(`WARNING: the fight's order not changed: ${e.message}`); } }
    // a PC's token walks no NPC routine: what NPC movement kept on it (a routine, "waits here") comes off (Rule Zero)
    for (const t of tokens) { try { if (t.getFlag("world", "malusState")) await t.unsetFlag("world", "malusState"); } catch (e) { warn.push(`WARNING: ${t.name}'s NPC routine could not be cleared: ${e.message}`); } }
    steps.push(`${tokens.length} token${tokens.length === 1 ? "" : "s"} now the character's, in place`);
    if (!sandbox) {                                     // a sandbox run never changes a login's real assigned character
      if (user.isGM) { try { if (!String(game.settings.get(MOD, "gmPlays") ?? "").trim()) { await game.settings.set(MOD, "gmPlays", pc.name); record.gmPlays = true; } } catch (e) { console.warn("Malus fallen | gmPlays", e); } }
      else if (!user.character || isFallen(user.character)) { try { await user.update({ character: pc.id }); record.assigned = true; } catch (e) { console.warn("Malus fallen | assigned character", e); } }
      if (record.assigned || record.gmPlays) { await pc.setFlag("world", "takenOver", record); steps.push(record.assigned ? `${user.name}'s assigned character` : '"PC played from the GM login" set'); }
    }
    await bin(npc, "hireling takeover");
    steps.push("the hireling's NPC sheet is in the Build bin (nothing deleted)");
    const head = `${pc.name} is ${user.name}'s character now (a hireling taken over, Core p. 309). Its Motivation and Ambitions are the player's to write; bring it in the way the player chooses`;
    return { ok: true, name: pc.name, npc: npc.id, text: `Taken over: ${[head, ...warn, ...steps].join(". ")}.` };
  } finally { S.busy.delete(`take:${npc.id}`); }
}
// out of the Build bin, as it was (the record bin() kept), a step at a time and looked at (the v14 lesson of the undo)
async function unbin(d) {
  const b = d?.getFlag?.("world", "buildBin");
  if (!b) return false;
  await d.update({ name: b.name, folder: b.folder && game.folders.get(b.folder) ? b.folder : null });
  await d.update({ ownership: { default: 0, ...(b.ownership ?? {}) } });
  for (const [k, v] of Object.entries(b.world ?? {})) await d.setFlag("world", k, v);
  await d.unsetFlag("world", "buildBin");
  return d.name === b.name && !d.getFlag("world", "buildBin");
}
// A takeover put back (a mistake only; a sandbox reset): the hireling's NPC sheet out of the bin, its tokens pointed
// back, the character sheet binned (remove: deleted, only a sandbox-flagged one). The wage line is not reopened.
export async function untake(pc, { remove = false } = {}) {
  const rec = pc?.getFlag?.("world", "takenOver");
  if (!rec?.from) return `${pc?.name ?? "That actor"} is not a taken-over hireling: nothing to undo`;
  const npc = game.actors.get(rec.from) ?? null, out = [];
  if (!npc) return `failed: ${pc.name}'s hireling sheet is gone from the Build bin: nothing was changed`;
  if (npc.getFlag("world", "buildBin") && !(await unbin(npc))) return `failed: ${pc.name}'s hireling sheet did not come out of the Build bin: nothing else was changed`;
  let n = 0;
  for (const sc of game.scenes) {
    const ups = sc.tokens.filter((t) => t.actorId === pc.id).map((t) => ({ _id: t.id, actorId: npc.id, actorLink: (rec.tokens ?? []).find((x) => x.id === t.id)?.link ?? !!npc.prototypeToken?.actorLink }));
    if (!ups.length) continue;
    for (const u of ups) globalThis.MalusHands?.allow?.(u._id);
    await sc.updateEmbeddedDocuments("Token", ups); n += ups.length;
  }
  for (const c of game.combats) {
    const ups = c.combatants.filter((cb) => cb.actorId === pc.id).map((cb) => ({ _id: cb.id, actorId: npc.id }));
    if (ups.length) await c.updateEmbeddedDocuments("Combatant", ups);
  }
  const u = game.users.get(rec.user);
  if (rec.assigned && u?.character?.id === pc.id) { try { await u.update({ character: null }); } catch {} }
  if (rec.gmPlays) { try { await game.settings.set(MOD, "gmPlays", ""); } catch {} }
  out.push(`${npc.name} is an NPC hireling again, ${n} token${n === 1 ? "" : "s"} pointed back`);
  if (remove && pc.getFlag("world", "sandbox")) { await pc.delete(); out.push("the sandbox character sheet removed"); }
  else { await bin(pc, "takeover undone"); out.push("the character sheet is in the Build bin"); }
  out.push('its wage line stays closed (wages {op: "employ"} again if the party still pays them)');
  return `Undone: ${out.join("; ")}.`;
}

// ---------------------------------------------------------------- the sandbox's rehearsal (the test switch)
// On a sandbox-flagged copy only: the card "other" until a limit breaks, pressed through the test switch, then the
// handover. Everything it puts on the copy is recorded (flag world.fallenRehearsal) and comes off again with undo.
async function testFall(who, space) {
  if (space !== "sandbox") return "Refused: the fall's rehearsal runs in the sandbox only, on a sandbox copy";
  const w = lc(who);
  const copy = game.actors.find((x) => x.type === "character" && isTutorialCopy(x) && !isFallen(x) && (x.id === who || lc(x.name) === w || lc(E.firstName(x.name)) === lc(E.firstName(who))));
  if (!copy) return `Refused: no sandbox copy called "${who}" (the rehearsal never touches a real PC)`;
  if (!isPC(copy)) return `Refused: ${copy.name} is nobody's PC here`;
  const was = S.test, out = [];
  S.test = true;
  try {
    const early = await fall(copy, { space });
    out.push(`An early "fall" is ${/^refused/.test(early) ? "refused" : `NOT refused (${early})`}.`);
    if (!/^refused/.test(early)) return `FAILED: ${out.join(" ")}`;
    await copy.setFlag("world", "fallenRehearsal", { items: [], resilience: status(copy, "resilience"), corruption: status(copy, "corruption") });
    const got = [];
    for (let i = 0; i < 12 && !fallingOf(copy); i++) {
      const o = await open(copy, { cause: "other", test: true, quiet: true });
      if (!/^ok/.test(o)) return `FAILED: the card did not open (${o}). ${out.join(" ")}`;
      const r = await press(copy, "roll");
      if (!/^ok/.test(r)) return `FAILED: the roll (${r}). ${out.join(" ")}`;
      if (cardOf(copy)?.stage === "name") {            // the GM's choice: the rehearsal rolls again, as a DM would name one
        await copy.setFlag("world", CARD, { ...cardOf(copy), stage: "passed" });
        continue;
      }
      const t = await press(copy, "take");
      if (!/^ok/.test(t)) return `FAILED: taking it (${t}). ${out.join(" ")}`;
      const s = cardOf(copy);
      got.push(s?.result?.name ?? "?");
      const rec = copy.getFlag("world", "fallenRehearsal");
      await copy.setFlag("world", "fallenRehearsal", { ...rec, items: [...(rec.items ?? []), s?.item].filter(Boolean) });
    }
    if (!fallingOf(copy)) return `FAILED: ${copy.name} is not falling after ${got.length} mutations (${got.join(", ")}). ${out.join(" ")}`;
    out.push(`${copy.name} took ${got.length} mutation${got.length === 1 ? "" : "s"} through the test switch (${got.join(", ")}) and is falling: ${E.countsLine(E.countsOf(copy))}.`);
    const f = await fall(copy, { space });
    out.push(f);
    return `${/^ok/.test(f) && !/DIFFERENCES|WARNING/.test(f) ? "Test fall done" : "FAILED"}: ${out.join(" ")}`;
  } finally { S.test = was; }
}

// ---------------------------------------------------------------- a player's new character (part 7)
// A player who had no PC and now owns a character: it becomes their assigned character (if that is empty) and the DM
// is told. The table GM's window does it.
const noticed = new Set();
function onNewOwner(actor) {
  if (!tableGM() || actor?.type !== "character" || isFallen(actor) || isTutorialCopy(actor) || actor.getFlag?.("world", "tutorialMaster")) return;
  if (actor.getFlag?.("world", "takenOver") || actor.getFlag?.("world", "buildBin")) return;   // a hireling taken over: the takeover's own answer tells the DM
  for (const u of playersOf(actor)) {
    if (u.isGM || noticed.has(`${u.id}:${actor.id}`)) continue;
    const others = game.actors.filter((a) => a.id !== actor.id && a.type === "character" && !isFallen(a) && !isTutorialCopy(a) && a.testUserPermission(u, "OWNER"));
    if (others.length || (u.character && !isFallen(u.character))) continue;   // a player who has a character already: nothing new
    noticed.add(`${u.id}:${actor.id}`);
    (async () => {
      let set = false;
      { try { await u.update({ character: actor.id }); set = true; } catch (e) { console.warn("Malus fallen | new character", e); } }
      let check = "";
      try {
        const m = game.macros.getName("DM Helper");
        const r = m ? String((await m.execute({ args: { action: "sheet-check", actors: [actor.name] }, action: "sheet-check", actors: [actor.name] })) ?? "") : "";
        check = r.split("\n").slice(1).join(" ").trim();
      } catch { check = ""; }
      sayDM(`[New character, from the DM Helper.] ${u.name} now has a character: ${actor.name}${set ? " (set as their assigned character)" : ""}. ` +
        `Bring them in at the next sensible moment, the way the player chooses (GM Screen booklet p. 9).${check ? ` Sheet check: ${check}` : ""}`, "campaign");
    })();
  }
}

// ---------------------------------------------------------------- start
export function initFallen() {
  if (globalThis.MalusFallen) return;
  const byName = (n) => game.actors.get(n) ?? game.actors.getName(n) ?? null;
  globalThis.MalusFallen = {
    build: "fallen to Chaos #82 Build 2, it shows or I hide it #181",
    counts: (a) => E.countsOf(typeof a === "string" ? byName(a) : a), dueText, list, reminders, fallenList, action,
    open, press: (a, act) => press(typeof a === "string" ? byName(a) : a, act), mayPress: (a) => mayPress(typeof a === "string" ? byName(a) : a),
    fall, undo, refusal, card: (a) => cardOf(typeof a === "string" ? byName(a) : a),
    // "> Do: mutate" (do.js): a = {other, kind: "body" | "mind", choice}
    // a fallen PC's NPC sheet: its own later mutation, no card (Build 2)
    line: (actor, a = {}) => (actor && actor.type !== "character" && actor.getFlag?.("world", "fallenFrom")
      ? mutateFallen(actor, { kind: E.kindWord(a.kind), choice: a.choice ?? null })
      : open(actor, { cause: a.other ? "other" : "corruption", forced: E.kindWord(a.kind), choice: a.choice ?? null })),
    hasPC, clockTie, clockError: E.clockError, lastHeld: (c, space) => E.lastHeld(c, hasPC(c?.lastWaitsFor, space)), heldWords: E.heldWords,
    takeover, untake, show,
    // the PC step's test switch: lets a GM login press the card for a sandbox-flagged copy only, in this window only
    get testSwitch() { return S.test; },
    set testSwitch(v) { S.test = !!v; },
  };
  const css = document.createElement("style");
  css.textContent = `.malus-mutation{border-left:3px solid #6b1f1f;padding-left:8px}.malus-mutation button{width:auto;margin:2px 4px 2px 0;line-height:1.4}` +
    `.malus-mutation .mm-none{font-style:italic;opacity:.8;margin-right:6px}.malus-mutation .mm-shows{margin-top:6px}`;
  document.head.appendChild(css);
  Hooks.on("renderChatMessageHTML", (msg, el) => { try { draw(msg, el); } catch (e) { console.warn("Malus fallen | card", e); } });
  Hooks.on("wfrp4e:rollTest", onRollTest);
  Hooks.on("updateActor", (actor, changes, options) => {
    try {
      const w = changes?.flags?.world ?? {};
      if (CARD in w || `-=${CARD}` in w || changes?.system?.status?.resilience) redraw(actor);
      if (!tableGM()) return;
      if (CARD in w) onCard(actor);
      if ("ownership" in (changes ?? {}) && !options?.malusFallenUndo) onNewOwner(actor);
    } catch (e) { console.warn("Malus fallen | actor change", e); }
  });
  Hooks.on("createItem", (item) => { try { if (tableGM()) onMutation(item); } catch (e) { console.warn("Malus fallen | item", e); } });
  Hooks.on("updateItem", (item, changes) => { try { if (SHOWS in (changes?.flags?.world ?? {}) && item.parent) redraw(item.parent); } catch (e) { console.warn("Malus fallen | shown or hidden", e); } });
  Hooks.on("createActor", (actor) => { try { setTimeout(() => onNewOwner(actor), 1500); } catch {} });
  console.log("Malus DM | fallen to Chaos ready");
}
