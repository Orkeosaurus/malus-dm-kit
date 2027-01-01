// Malus Narrator: nemesis traits for Orc and Goblin leaders, the DM Helper's `nemesis` action (issue #98 Build 1).
// Brief: project-files/briefs/nemesis-traits.md. The rules are nemesis-engine.js (pure, tested); this file answers the
// action and keeps the record: one list a space on that space's DM Helper journal (flags.world.dmHelperNemeses), which
// no player can open. Nothing here posts to chat, makes an actor or touches a stat block, and no trait's book text is
// kept: `get` reads it from the world's roll table when the DM asks.
// The DM Helper (dm-kit/foundry/dm-helper.js) hands in everything of Foundry's as ctx, so this file runs in a test too:
//   ctx: { sandbox, bridgeJSON(path, body?), load() -> the list (a copy), save(list), tables() -> the world's roll
//          tables as the engine reads them, die() -> 1..10, day, dateText(day), week (days in a week of the calendar),
//          clocks() -> the offstage clocks (a copy), saveClocks(list), actorName(name) -> the actor's own name or null,
//          felBonus(actorName) -> Fellowship Bonus or null, traitText(tableId, resultId) -> the entry's words }
// The helper's own hooks use the rest: tie (offstage add with nemesis:), reached (a tied clock's step), tell (the
// bridge's copy, which hands the DM his line when a prompt names him: panel/nemeses.py).
import { cardTest } from "./card-test.js";
import * as E from "./nemesis-engine.js";
import { helperJournalName, sceneSpace } from "./space.js";

export const BUILD = "nemesis 2026-12-31 B2 (a card that cannot be read, #194)";
export const FLAG = "dmHelperNemeses";
const lc = (s) => String(s ?? "").trim().toLowerCase();
const mode = (ctx) => (ctx.sandbox ? "tutorial" : "campaign");
const folder = (ctx) => `${ctx.sandbox ? "sandbox\\" : ""}npcs\\`;     // the space's NPC cards, as the DM names the folder
const maxOf = (ctx) => (r) => (r.actor ? ctx.felBonus?.(r.actor) ?? null : null);
const OPS = 'nemesis ops: make {name, aliases?, card?, actor?, source?, rolls?, traits?} | list | get {name} | asset {name, trait, asset, source} | ' +
  "brutal {name, what} | known {name, trait, off?} | luck {name, set} | card {name, card} | end {name, status, why} | forget {name} | clear";

// The bridge's copy, after each change: "" or why it did not take it.
export async function tell(ctx, list) {
  const copy = E.bridgeCopy(list, { day: ctx.day, dateText: ctx.dateText, maxOf: maxOf(ctx), session: sessionId() });
  const r = await ctx.bridgeJSON("/nemeses", { mode: mode(ctx), list: copy });
  return r?.ok ? "" : `\nThe bridge did not take the change (${r?.error ?? r?.why ?? "no answer"}), so his line may not reach you with his card: call nemesis {op: "list"} again once it is up.`;
}

// May this card carry the nemesis marker? -> {ok} or {error}
async function cardFree(ctx, slug) {
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return { error: `card is the card's file name without ".md" (letters, digits, dashes); got "${slug}"` };
  const info = await ctx.bridgeJSON(`/rolled?mode=${mode(ctx)}&card=${encodeURIComponent(slug)}`);
  if (!info || info.error || !info.ok) return { error: `Refused: the card could not be read (${info?.error ?? info?.why ?? "no answer"}), so nothing was rolled. The DM bridge must be running; or leave card out and tie it later with nemesis {op: "card"}.` };
  if (!info.exists) return { error: `Refused: there is no card ${folder(ctx)}${slug}.md yet. Write it first, or leave card out and tie it later with nemesis {op: "card"}.` };
  if (!["", "owed", "nemesis"].includes(lc(info.value))) return { error: `Refused: that card already says rolled: ${info.value}. One roll set a person: a card with a rolled character gets no nemesis traits.` };
  return { ok: true };
}
async function writeCard(ctx, r) {
  const line = `Card ${folder(ctx)}${r.card}.md rolled: nemesis; lines: ${E.LABEL}: ${E.cardText(r)}`;
  const got = await ctx.bridgeJSON("/rolled", { mode: mode(ctx), answer: line });
  if (!got || got.error || !got.ok) return `The card was NOT written (${got?.error ?? "the bridge gave no answer"}): call nemesis {op: "card", name: "${r.name}", card: "${r.card}"} once it is up.`;
  return got.said ? `${got.said[0].toUpperCase()}${got.said.slice(1)}.` : "The card was NOT written: the bridge found nothing to write.";
}
const todoText = (r, clocks, ctx) => {
  const left = E.todo(r, clocks, folder(ctx));
  return left.length ? "Still to do:\n" + left.map((l) => `- ${l}`).join("\n") : "Nothing is still to do for him.";
};

export async function action(a = {}, ctx) {
  const op = lc(a.op ?? "list");
  const list = ctx.load();
  const dateText = ctx.dateText ?? ((d) => `day ${d}`);
  const pick = () => {
    const r = E.find(list, a.name ?? a.id);
    return r ? { r } : { error: `no nemesis "${a.name ?? a.id ?? ""}"; there ${list.length === 1 ? "is" : "are"}: ${list.map((x) => `${x.name} (${x.id})`).join(", ") || "none"}` };
  };
  const done = async (text) => { await ctx.save(list); return text + await tell(ctx, list); };

  if (op === "list") {
    const note = await tell(ctx, list);               // the bridge's copy is made new each time the DM looks
    if (!list.length) return 'No nemesis yet. A named Orc, Goblin or Hobgoblin leader you mean to keep as a foe gets nemesis {op: "make", name: "<name>"} as he is made.' + note;
    const clocks = ctx.clocks();
    return `Nemeses (${list.length}; the GM's secret, never shown or read out):\n` +
      list.map((r) => E.listLine(r, { day: ctx.day, dateText, clocks, max: maxOf(ctx)(r) })).join("\n") + note;
  }

  if (op === "make") {
    const tables = E.findTables(ctx.tables());
    let actor = "";
    if (a.actor) {
      actor = ctx.actorName?.(a.actor) ?? "";
      if (!actor) return `Refused: there is no actor "${a.actor}" (a leader's sheet comes from a stat block in an owned book, unchanged). Leave actor out and tie one later, or give its exact name.`;
    }
    const slug = a.card ? lc(a.card).replace(/\.md$/, "") : "";
    if (slug) { const free = await cardFree(ctx, slug); if (free.error) return free.error; }
    const made = await E.make(list, { ...a, actor, card: slug }, tables, ctx.die, { day: ctx.day, date: dateText(ctx.day) });
    if (made.error) return made.error.startsWith("Refused") ? made.error : `Refused: ${made.error}`;
    const r = made.rec;
    list.push(r);
    const rolled = E.COLUMNS.flatMap((c) => r.traits[c].filter((t) => t.how === "rolled").map((t) => `${E.TITLE[c]} ${t.roll}`));
    const out = [`Nemesis made: ${r.name} (${r.id}). The GM's secret: nothing went to chat, and no player can see it.`,
      E.COLUMNS.map((c) => `${E.TITLE[c]}: ${E.columnText(r, c)}.`).join(" "),
      rolled.length ? `Rolled, 1d10 a column: ${rolled.join(", ")}.` : "All from the book's own list: nothing was rolled."];
    if (slug) out.push(await writeCard(ctx, r));
    out.push(todoText(r, ctx.clocks(), ctx));
    out.push(`What each trait means, in the book's words: nemesis {op: "get", name: "${r.name}"}. Luck 0 of ${E.luckMax(maxOf(ctx)(r))}${actor ? "" : " (no sheet tied: the Core Orc and Goblin's Fellowship Bonus)"}; he has no Fate.`);
    return done(out.join("\n"));
  }

  if (op === "clear") {
    const n = list.length;
    const clocks = ctx.clocks();
    let tied = 0;
    for (const c of clocks) if (c.nemesis) { delete c.nemesis; tied++; }
    if (tied) await ctx.saveClocks(clocks);
    list.length = 0;
    return done(`cleared ${n} nemesis record(s)${tied ? `; ${tied} offstage clock(s) are no longer tied to a leader (offstage remove takes them out)` : ""}. Cards keep their "rolled: nemesis" line and their Rolled line: edit a card by hand if it should lose them.`);
  }

  const got = pick();
  if (got.error) return ["get", "asset", "brutal", "known", "luck", "card", "end", "forget"].includes(op) ? got.error : OPS;
  const r = got.r;

  if (op === "get") {
    const clocks = ctx.clocks(), c = E.clockOf(r, clocks);
    const out = [`${r.name} (${r.id}), ${r.status}${r.endedWhy ? ` (${r.endedWhy})` : ""}. Made ${r.madeOn || "?"}; source: ${r.source}.` +
      `${r.aliases?.length ? ` His forces: ${r.aliases.join(", ")}.` : ""}${r.actor ? ` Sheet: ${r.actor}.` : " No sheet tied."}${r.card ? ` Card: ${folder(ctx)}${r.card}.md.` : " No card."}`];
    for (const col of E.COLUMNS) {
      for (const t of r.traits[col] ?? []) {
        const words = ctx.traitText?.(t.table, t.result) || "(the entry could not be read from the world's table)";
        out.push(`${E.TITLE[col]} (${t.how === "book" ? "from the book" : `rolled ${t.roll}`})${t.note ? `, ${t.note}` : ""}: ${words}`);
      }
    }
    out.push(r.assets?.length ? `Assets: ${r.assets.map((x) => `${x.trait}: ${x.text} (${x.source})`).join("; ")}.` : "Assets: none noted.");
    out.push(`Luck ${r.luck ?? 0} of ${E.luckMax(maxOf(ctx)(r))}${r.luckLog?.length ? ` (${r.luckLog.map((l) => (l.set !== undefined ? `set to ${l.set}` : `${l.clock} step ${l.step}, ${dateText(l.day)}`)).join("; ")})` : ""}. No Fate.`);
    out.push(c ? `Ambition's clock: ${c.id} "${c.name}", ${c.done ?? 0} of ${c.steps?.length ?? 0} steps${c.paused ? ", paused" : ""}${c.finished ? ", finished" : ""}.` : "Ambition's clock: none.");
    out.push(E.calm(r, ctx.day) ? `His forces are free of Animosity until the end of ${dateText(r.calmUntil)}.` : "No week free of Animosity runs.");
    if (r.calmLog?.length) out.push(`Acts of Brutality: ${r.calmLog.map((x) => `${dateText(x.day)}: ${x.what}`).join("; ")}.`);
    out.push(r.known?.length ? `The party knows: ${r.known.join(", ")}.` : "The party knows none of his traits.");
    out.push(todoText(r, clocks, ctx));
    return out.join("\n");
  }

  if (op === "asset") {
    if (!E.alive(r)) return `${r.name} is ${r.status}`;
    const res = E.asset(r, a);
    if (res.error) return res.error;
    const left = E.needsAsset(r);
    return done(`${res.line} Noted, the GM's secret. Bring it into play with the tools you have (cast, make, dress); a book fight stays as written.` +
      (left.length ? ` Still without an asset: ${left.map((t) => t.name).join(", ")}.` : ""));
  }

  if (op === "brutal") {
    const res = E.brutal(r, a.what, ctx.day, ctx.week);
    if (res.error) return res.error;
    return done(`${r.name}'s forces are free of Animosity until the end of ${dateText(res.until)}: a week of ${ctx.week} days from today` +
      `${res.again ? ", started again by this act" : ""} (Tribes: a satisfying use of his Brutality). Until then, roll no Animosity for them.`);
  }

  if (op === "known") {
    const res = E.known(r, a.trait, a.off === true);
    if (res.error) return res.error;
    return done(a.off === true ? `Taken back: the party does not know ${r.name} is ${res.name}.`
      : `Noted: the party has learned ${r.name} is ${res.name}. Put what they learned in his card's "Players know", in your own words.`);
  }

  if (op === "luck") {
    const res = E.setLuck(r, a.set, maxOf(ctx)(r));
    if (res.error) return res.error;
    return done(`${r.name}'s Luck set to ${res.luck} of ${res.top}.`);
  }

  if (op === "card") {
    const slug = lc(a.card).replace(/\.md$/, "");
    if (!slug) return 'card needs card: "<the card\'s file name without .md>"';
    const free = await cardFree(ctx, slug);
    if (free.error) return free.error;
    r.card = slug;
    return done(await writeCard(ctx, r));
  }

  if (op === "end") {
    const res = E.end(r, a.status, a.why);
    if (res.error) return res.error;
    const clocks = ctx.clocks(), c = E.clockOf(r, clocks);
    if (c && !c.finished) { c.paused = true; await ctx.saveClocks(clocks); }
    return done(`${r.name} is ${r.status}${r.endedWhy ? ` (${r.endedWhy})` : ""}. His record is kept` +
      `${c && !c.finished ? `, and his Ambition's clock ${c.id} is paused` : ""}. He has no Fate: he stays ${r.status}. ` +
      'The tribe\'s next boss is a new nemesis {op: "make"} with traits of his own. Set his card\'s status too.');
  }

  if (op === "forget") {
    const clocks = ctx.clocks();
    let tied = 0;
    for (const c of clocks) if (c.nemesis === r.id) { delete c.nemesis; tied++; }
    if (tied) await ctx.saveClocks(clocks);
    list.splice(list.indexOf(r), 1);
    return done(`forgot ${r.name} (${r.id}): the record is gone${tied ? "; his clock stays, tied to nobody (offstage remove takes it out)" : ""}` +
      `${r.card ? `. His card ${folder(ctx)}${r.card}.md keeps its "rolled: nemesis" line and its Rolled line: edit it by hand` : ""}.`);
  }
  return OPS;
}

// ---------- the DM Helper's hooks (they change the list handed in; the helper saves it) ----------
// offstage add {nemesis: "<name>", ...}: may this clock be his Ambition's? clock: the new clock, clocks: those there.
export function tie(list, who, clock, clocks) {
  const r = E.find(list, who);
  if (!r) return { error: `no nemesis "${who}" to tie the clock to; there ${list.length === 1 ? "is" : "are"}: ${list.map((x) => x.name).join(", ") || "none"} (nemesis {op: "make"} first)` };
  if (!E.alive(r)) return { error: `${r.name} is ${r.status}: no clock for him` };
  const has = E.clockOf(r, clocks);
  if (has && !has.finished) return { error: `${r.name}'s Ambition already runs as ${has.id} "${has.name}": edit, set back or remove that one` };
  const n = clock.steps?.length ?? 0;
  if (!E.STEPS.includes(n)) return { error: `an Ambition's clock has ${E.STEPS.join(" or ")} steps, each with what he does and the trace it leaves (this one has ${n || "none: size alone will not do"})` };
  clock.nemesis = r.id;
  r.clock = clock.id;
  return { rec: r };
}
// offstage edit on a tied clock: the same three or four
export const stepsError = (clock) => (clock?.nemesis && !E.STEPS.includes(clock.steps?.length ?? 0)
  ? `this is a nemesis's Ambition: it keeps ${E.STEPS.join(" or ")} steps in all (this would leave ${clock.steps?.length ?? 0})` : "");
// a step of a tied clock was reached: the words to add to its line ("" when the clock is nobody's)
export function reached(list, clock, day, felBonus) {
  const r = clock?.nemesis ? list.find((x) => x.id === clock.nemesis) : null;
  if (!r) return "";
  return E.stepReached(r, { clock: clock.id, step: clock.done, day, max: r.actor ? felBonus?.(r.actor) ?? null : null });
}

// ---------- a fight's turn sheet (npc.js): the leader's line, read from the space's journal ----------
// The table's session (tests by code #90: the id of the session-start ready check that last closed); "" before any.
export const sessionId = () => { try { return String(game.settings.get("malus-narrator", "fortuneSession")?.id ?? ""); } catch (e) { return ""; } };
const journalOf = (space) => game.journal?.getName?.(helperJournalName(space)) ?? null;
const listOf = (space) => { try { return foundry.utils.deepClone(journalOf(space)?.getFlag?.("world", FLAG) ?? []); } catch (e) { return []; } };
const tieOf = (td) => ({ card: td?.flags?.world?.malusLook?.card, actor: td?.actorLink ? td?.actor?.name : "" });
export function turnLineFor(space, names, tie = {}) {
  try {
    const r = E.forToken(listOf(space), names, tie);
    return r ? E.turnLine(r, sessionId()) : "";
  } catch (e) { return ""; }
}

// ---------- Fortune in play (Build 2): fight.js asks who a token is; do.js runs the DM's "> Do: luck" line ----------
// The leader a token is, with his Fortune left this session, or null.
export function fortuneFor(td) {
  try {
    const r = td ? E.forToken(listOf(sceneSpace(td.parent)), [td.name], tieOf(td)) : null;
    return r ? { id: r.id, name: r.name, luck: r.luck ?? 0, left: E.fortuneLeft(r, sessionId()), rec: r } : null;
  } catch (e) { return null; }
}
// The session's first prompt (ready.js): the space's leaders who hold Fortune, "" when none.
export function fortuneNames(space) { try { return E.fortuneNames(listOf(space), "\u0000new"); } catch (e) { return ""; } }
// His latest test in the chat: the newest message carrying a test rolled for this token.
function latestTest(td) {
  const all = game.messages?.contents ?? [];
  for (let i = all.length - 1; i >= 0 && i >= all.length - 60; i--) {
    const m = all[i], t = cardTest(m);
    if (!t || m.type === "opposed" || m.type === "handler") continue;
    const sp = t.context?.speaker ?? m.speaker ?? {};
    if (sp.token === td.id && (!sp.scene || sp.scene === td.parent?.id)) return { m, t };
  }
  return null;
}
const failedTest = (t) => { try { return t.failed === true || t.result?.outcome === "failure"; } catch (e) { return false; } };
// "> Do: luck <leader>, reroll | sl | act" on the table GM's window. -> "ok: ...", "refused: ..." or "failed: ..."
export async function luck(scene, who, how, { fight = globalThis.MalusFight } = {}) {
  how = lc(how);
  if (!E.SPENDS[how]) return 'failed: luck is "reroll", "sl" or "act"';
  if (!scene) return "failed: no map is up for the players";
  const space = sceneSpace(scene), j = journalOf(space), list = listOf(space), session = sessionId();
  const tokens = [...(scene.tokens ?? [])];
  let r = E.find(list, who);
  let td = r ? tokens.find((t) => E.forToken([r], [t.name], tieOf(t))) ?? null : null;
  if (!r) {   // by the name his token shows
    td = tokens.find((t) => lc(t.name) === lc(who)) ?? null;
    r = td ? E.forToken(list, [td.name], tieOf(td)) : null;
  }
  if (!r || !j) return `refused: no nemesis "${who}" here (Fortune by this line is a kept greenskin leader's; nothing was spent)`;
  if (E.fortuneLeft(r, session) <= 0) return `refused: ${E.alive(r) ? `${r.name} has no Fortune left this session (Luck ${r.luck ?? 0})` : `${r.name} is ${r.status}`}; nothing changed`;
  const save = async () => { await j.update({ [`flags.world.${FLAG}`]: [...list] }); try { await game.macros?.getName?.("DM Helper")?.execute?.({ args: { action: "nemesis", op: "list", space } }); } catch (e) { /* the bridge hears at the next nemesis call */ } };
  const said = async (what) => { try { await ChatMessage.create({ content: `<p><b>Fortune:</b> ${td?.name ?? "A foe"} spends a Fortune point: ${what}.</p>`, speaker: { alias: "DM Helper" }, flags: { world: { malusSpend: true, malusNemesis: true } } }); } catch (e) { console.warn("Malus nemesis | chat line", e); } };
  if (how === "act") {
    const c = game.combats?.find?.((x) => x.started && (x.scene?.id ?? x.sceneId) === scene.id) ?? null;
    if (!c || !td || !c.combatants.some((cb) => cb.tokenId === td.id)) return `refused: "act" is for the start of a Round of a fight ${r.name} is in; nothing was spent`;
    const sp = E.spendFortune(r, session, how, null);
    if (sp.error) return `refused: ${sp.error}`;
    await save();
    await said("he chooses when he acts this Round");
    return `ok: ${r.name} spent Fortune to choose when he acts this Round (Core p. 171); ${sp.left} left this session. Give him his turn with "> Combat: turn ${td.name}" when he takes it.`;
  }
  if (!td) return `refused: ${r.name} has no token on "${scene.name}", so no roll of his to spend it on; nothing was spent`;
  const got = latestTest(td), t = got?.t ?? null;
  const held = t ? fight?.luckFor?.(got.m.id, td.id) ?? null : null;   // {hid, landed, held} when it is a side of an attack
  const no = E.spendRefusal(how, t ? { failed: failedTest(t), usedReroll: !!t.context?.fortuneUsedReroll, usedSL: !!t.context?.fortuneUsedAddSL, landed: !!held?.landed } : null);
  if (no) return `refused: ${no}; nothing was spent`;
  const sp = E.spendFortune(r, session, how, null);
  if (sp.error) return `refused: ${sp.error}`;
  try {
    if (held?.held) fight?.luckTaken?.(held.hid);          // the held hit waits for the new result, not for the clock
    // as the system's own Fortune does (Actor#useFortuneOnRoll), without the sheet's pool: his Fortune is his Luck's
    t.context.fortuneUsedAddSL = true;
    if (how === "reroll") { t.context.fortuneUsedReroll = true; await t.reroll(); } else await t.addSL(1);
  } catch (e) {
    E.unspendFortune(r, session);
    if (held?.held) fight?.luckPass?.(held.hid);
    return `failed: the system could not ${how === "reroll" ? "reroll" : "add the SL to"} that Test (${String(e?.message ?? e).slice(0, 160)}); nothing was spent and the first result stands`;
  }
  await save();
  await said(E.SPENDS[how]);
  return `ok: ${r.name} spent Fortune (${E.SPENDS[how]}) on his latest Test; ${sp.left} left this session. The new result follows by code.`;
}

export function initNemesis() {
  globalThis.MalusNemesis = { BUILD, FLAG, action, tell, tie, stepsError, reached, turnLineFor, fortuneFor, fortuneNames, luck, sessionId, engine: E };
  return globalThis.MalusNemesis;
}
