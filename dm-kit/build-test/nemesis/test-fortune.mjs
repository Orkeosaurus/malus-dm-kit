// Nemesis traits #98 Build 2 (brief project-files/briefs/nemesis-traits.md, "The PC step, Build 2"): a kept greenskin
// leader's Fortune, the real test in Foundry. Run from the clone's top folder with no player in the game, after the
// push is in, the deploy, the Gamemaster window's reload (reload-gm.mjs --if-stale) and a bridge restart:
//   node dm-kit/build-test/nemesis/test-fortune.mjs              checks 0 to 7, then the sandbox reset
//   node dm-kit/build-test/nemesis/test-fortune.mjs --keep       no clean-up at the end
//   node dm-kit/build-test/nemesis/test-fortune.mjs --cleanup    only the clean-up
// All in the sandbox and all quiet: the engine's lines are kept for the checks and no DM turn is played (no usage).
// Two NPCs fight, so no player's window is needed: a test leader (an Orc from the owned bestiary, tied to a test card)
// and a "Zz Test Bandit". Checks:
//   0 the set-up; the probe: the system's test has reroll() and addSL() (else the build goes back to the design);
//   1 the leader's failed attack, then "> Do: luck <leader>, reroll": the system rolls again in the open, one Fortune
//     fewer, one chat line under the name his token shows, and whatever the new dice say lands at most once;
//   2 a miss by one SL, then "> Do: luck <leader>, sl": a hit, landed once; a second spend on it is refused (landed);
//   3 a spend with none left is refused and spends nothing;
//   4 a new session: his Fortune is full again, his turn sheet and the session's line say so;
//   5 a lost defence with Fortune left is HELD: nothing lands, the holder's line starts with the bridge's mark; a luck
//     line rerolls it and the new result lands at most once;
//   6 held again, and a reply with no luck line (the engine told as the bridge's chore tells it): the hit lands once;
//     a luck line after it is refused;
//   7 "act" is counted and said; the bridge reads the luck line; the clean-up.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: it knows no adventure and no campaign.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sleep, fail, info, check, finish, ev, inPage, ready, backToStart } from "../fight-engine/fight-lib.mjs";

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial";
const KIT = path.resolve("dm-kit"), CARDS = path.join(KIT, "sandbox", "npcs");
const ONE = "zz-fortune-one", LEADER = "Zz Grukk Fortune", ORC = "Zz Scarred Orc", BANDIT = "Zz Test Bandit";
const TODAY = new Date().toISOString().slice(0, 10);
const post = async (p, body, ms = 120000) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })).json();
const doLine = async (line) => String(((await post("/do", { mode: MODE, lines: [line] }))?.results ?? [])[0]?.result ?? "no answer");
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 120000).catch((e) => `failed: ${e?.message ?? e}`);
const engine = () => ev(`MalusFight.ask("state")`, 15000);
const force = (list) => ev(`MalusFight.ask("force", ${JSON.stringify(list)})`, 15000);
const testCards = () => { try { return fs.readdirSync(CARDS).filter((x) => x.startsWith("zz-fortune-") && x.endsWith(".md")); } catch { return []; } };

const { prevScene } = await ready();

async function cleanup() {
  await ev(`MalusFight.ask("quiet", false).then(() => MalusFight.ask("force", []))`, 15000).catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
  await inPage(async () => {
    const was = game.settings.get("malus-narrator", "fortuneSession") ?? {};
    if (was.nemesisTestWas !== undefined) await game.settings.set("malus-narrator", "fortuneSession", was.nemesisTestWas ?? {});
    for (const c of game.combats.filter((x) => x.getFlag("world", "nemesisTest"))) await c.delete();
  }).catch((e) => info(`WARNING: the session's record was not put back (${e?.message ?? e})`));
  const mine = testCards();
  if (mine.length) {
    const aside = fs.mkdtempSync(path.join(os.tmpdir(), "malus-fortune-test-"));
    for (const x of mine) { try { fs.renameSync(path.join(CARDS, x), path.join(aside, x)); } catch { try { fs.copyFileSync(path.join(CARDS, x), path.join(aside, x)); } catch {} } }
    info(`7. ${mine.length} test card(s) moved aside to ${aside}`);
  }
  await backToStart(prevScene, { keep: false });
  const left = await inPage(() => ({ recs: (game.journal.getName("DM Helper (Sandbox)")?.getFlag("world", "dmHelperNemeses") ?? []).length,
    tokens: (window.__ft.hub()?.tokens ?? []).filter((t) => t.name.startsWith("Zz ")).map((t) => t.name),
    session: game.settings.get("malus-narrator", "fortuneSession")?.nemesisTestWas === undefined }));
  check(left.recs === 0 && !left.tokens.length && left.session, "7. the reset left no test leader, no test token, and the session's record is the table's own again", left);
  check(testCards().length === 0, "7. no test card is left in sandbox/npcs", testCards());
}
if (has("--cleanup")) { await cleanup(); finish(); }

// ---------- 0. the set-up ----------
const N = await ev("globalThis.MalusNemesis?.BUILD ?? null").catch(() => null);
check(/B2/.test(String(N)), "0. this login runs the nemesis Build 2 module", N);
await ev(`MalusFight.ask("quiet", true)`, 15000);
if (testCards().length) { info("0. pieces left from an earlier run: cleaning up first"); await cleanup(); await ev(`MalusFight.ask("quiet", true)`, 15000); }
fs.writeFileSync(path.join(CARDS, `${ONE}.md`), `---\nname: ${LEADER}\naliases: []\nrole: an Orc boss (PC step test)\nplace: the hub\nstatus: alive\n` +
  `met: false\nsource: improvised ${TODAY} (PC step)\nseen_as: ${ORC}\nseen_token:\ntoken:\nrolled:\n---\n## Wants\n- To be tested.\n\n## Players know\nNothing yet.\n`);
const setup = await inPage(async ({ ORC, BANDIT, ONE }) => {
  const ft = window.__ft, hub = ft.hub();
  if (!hub) return { error: "no sandbox hub" };
  if (globalThis.MalusRounds) MalusRounds.hold = true;
  if (game.scenes.active?.id !== hub.id) { await hub.activate(); await ft.sleep(4000); }
  const cast = async (name, as, extra) => {
    let t = hub.tokens.find((x) => x.name === as);
    const said = t ? "" : String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", space: "sandbox", place: hub.name, who: [{ name, as, at: "centre", hidden: true, ...extra }] } }));
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === as)); i++) await ft.sleep(250);
    return t ? t : { error: said };
  };
  let o = await cast("Orc", ORC, { card: ONE, side: "hostile" });
  if (o.error) return { error: `no Orc: ${o.error}` };
  let b = await cast("Human", BANDIT, { side: "neutral" });
  if (b.error) return { error: `no Bandit: ${b.error}` };
  const s = hub.grid?.size ?? 100, px = Math.round(o.x / s) * s, py = Math.round(o.y / s) * s;
  const taken = (x, y) => hub.tokens.some((t) => t.id !== b.id && t.x < x + s && t.x + (t.width ?? 1) * s > x && t.y < y + s && t.y + (t.height ?? 1) * s > y);
  let ok = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = px + dx * s, y = py + dy * s;
    if (taken(x, y)) continue;
    await ft.place(b, x, y);
    await ft.sleep(800);
    const a2 = hub.tokens.get(o.id), b2 = hub.tokens.get(b.id);
    if ((ok = globalThis.MalusNPC?.inReach ? MalusNPC.inReach(a2, b2) : Math.hypot(a2.x - b2.x, a2.y - b2.y) <= s * 1.5)) break;
  }
  if (!ok) return { error: "no free square beside the Orc for the Bandit" };
  await hub.updateEmbeddedDocuments("Token", [{ _id: o.id, hidden: false }, { _id: b.id, hidden: false }]);
  await ft.sleep(800);
  o = hub.tokens.get(o.id); b = hub.tokens.get(b.id);
  for (const c of game.combats.filter((c) => c.scene?.id === hub.id && c.getFlag("world", "nemesisTest"))) await c.delete();
  const others = game.combats.filter((c) => c.scene?.id === hub.id && (c.started || c.combatants.size));
  if (others.length) return { error: `a fight or a round counter is already on the tracker on ${hub.name}: end it first` };
  const combat = await Combat.create({ scene: hub.id, active: true, flags: { world: { nemesisTest: true } } });
  await combat.createEmbeddedDocuments("Combatant", [o, b].map((t) => ({ tokenId: t.id, sceneId: hub.id, actorId: t.actorId })));
  await combat.rollAll();
  await combat.startCombat();
  ft.track([o.actor.uuid, b.actor.uuid]);
  const was = game.settings.get("malus-narrator", "fortuneSession") ?? {};
  if (was.nemesisTestWas === undefined) await game.settings.set("malus-narrator", "fortuneSession", { ...was, id: `nemesis-test-${Date.now()}-a`, nemesisTestWas: was });
  return { hub: hub.id, orc: { id: o.id, uuid: o.actor.uuid, card: o.flags?.world?.malusLook?.card ?? null }, bandit: { id: b.id, uuid: b.actor.uuid } };
}, { ORC, BANDIT, ONE }, 180000).catch((e) => ({ error: String(e?.message ?? e) }));
if (setup.error) { fail("0. an Orc tied to the test card and a Bandit stand side by side in a fight on the hub", setup.error); await cleanup(); finish(); }
check(setup.orc.card === ONE, "0. an Orc tied to the test card and a Bandit stand side by side in a fight on the hub", setup);
const mk = await helper({ action: "nemesis", op: "make", name: LEADER, card: ONE });
const ls = await helper({ action: "nemesis", op: "luck", name: LEADER, set: 2 });
check(/^Nemesis made/.test(mk) && /Luck set to 2 of 2/.test(ls), "0. the test leader is made with Luck 2", { mk: mk.slice(0, 120), ls });

const snap = (uuid) => inPage((uuid) => { window.__ft.seeWounds(); return window.__ft.snap(uuid); }, uuid);
const heal = (uuid) => inPage(async (uuid) => { const a = fromUuidSync(uuid); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); for (const c of ["dead", "unconscious", "prone"]) if (a.hasCondition?.(c)) await a.removeCondition(c); await window.__ft.sleep(500); window.__ft.track([...window.__ft.counts.keys()]); return true; }, uuid);
const left = async () => inPage(({ id }) => MalusNemesis.fortuneFor(game.scenes.active.tokens.get(id))?.left ?? null, { id: setup.orc.id });
const newSession = (tag) => inPage(async (tag) => { const s = game.settings.get("malus-narrator", "fortuneSession") ?? {}; await game.settings.set("malus-narrator", "fortuneSession", { ...s, id: `nemesis-test-${Date.now()}-${tag}` }); return true; }, tag);
const chatIds = () => inPage(() => game.messages.contents.map((m) => m.id));
const spendLines = (old) => inPage((old) => game.messages.contents.filter((m) => !old.includes(m.id) && m.flags?.world?.malusNemesis)
  .map((m) => ({ text: String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), whisper: m.whisper?.length ?? 0 })), old);
const handler = (aid) => inPage((aid) => window.__ft.handlerFor(aid), aid);
// one attack by its line with set dice (the attack's, then the defence's), waited until the engine has a result
async function attack(by, on, dice) {
  await force(dice);
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: `> Attack: ${by} on ${on}`, mode: MODE })})`, 60000).catch((e) => ({ error: String(e?.message ?? e) }));
  if (!at?.ok || !at.messageId) return { error: at };
  let h = null;
  for (let i = 0; i < 60; i++) { h = await handler(at.messageId); if (h?.results && h.state && (h.state !== "pending" || (await engine()).recs.some((r) => r.id === h.id && r.luck))) break; await sleep(500); }
  const tests = await inPage((aid) => { const h = window.__ft.handlerFor(aid); const ot = game.messages.get(h?.result)?.system?.opposedTest; const t = (T) => (T ? { roll: T.result?.roll, target: T.result?.target, sl: T.result?.SL, failed: !!T.failed } : null); return { atk: t(ot?.attackerTest), def: t(ot?.defenderTest) }; }, at.messageId);
  return { aid: at.messageId, h, ...tests };
}
// the same by the handler's own id: the system's Fortune reroll posts a NEW test card, so the attack's first card no longer finds it (PC pass 1)
const handlerById = (hid) => inPage((hid) => { const h = game.messages.get(hid); if (!h) return null; const results = game.messages.filter((m) => m.type === "opposed" && m.system?.handlerId === h.id);
  const t = game.messages.get(h.system?.opposedData?.attackerMessageId)?.system?.test;
  return { id: h.id, aid: h.system?.opposedData?.attackerMessageId ?? null, state: h.getFlag("malus-narrator", "fight")?.state ?? null, results: results.length, roll: t?.result?.roll ?? null,
    used: !!t?.context?.fortuneUsedReroll, whisper: game.messages.get(h.system?.opposedData?.attackerMessageId)?.whisper?.length ?? 0 }; }, hid);
const advOf = (uuid) => inPage((uuid) => Number(fromUuidSync(uuid)?.system?.status?.advantage?.value ?? 0) || 0, uuid);
const settled = async (aid, ms = 40000) => { let h = null; for (let i = 0; i < ms / 500; i++) { h = await handler(aid); if (h?.state && h.state !== "pending") return h; await sleep(500); } return h; };
// a roll under target T with that SL and no double (a double is a Critical or a Fumble); null when there is none
const pick = (T, sl) => { for (let r = Math.min(T, 95); r > 5; r--) if (Math.floor(T / 10) - Math.floor(r / 10) === sl && r % 11 !== 0) return r; return null; };

try {
  // ---------- 0b. the probe ----------
  const first = await attack(ORC, BANDIT, [{ roll: 97, hitloc: 50 }, { roll: 12, hitloc: 50 }]);
  if (first.error) { fail("1. the leader's attack was rolled from its line", first.error); throw new Error("stop"); }
  const probe = await inPage((aid) => { const t = game.messages.get(aid)?.system?.test; return { reroll: typeof t?.reroll, addSL: typeof t?.addSL, context: !!t?.context }; }, first.aid);
  check(probe.reroll === "function" && probe.addSL === "function" && probe.context, "0. the probe: the system's test has reroll() and addSL() for an NPC's test", probe);
  if (probe.reroll !== "function" || probe.addSL !== "function") { info("0. the build goes back to the design thread: nothing more is tested"); throw new Error("stop"); }
  info(`0. targets: the Orc attacks against ${first.atk?.target}, the Bandit defends against ${first.def?.target}`);
  const Ta = Number(first.atk?.target), Td = Number(first.def?.target);

  // ---------- 1. a failed attack, rerolled ----------
  {
    const h0 = await settled(first.aid);
    const b0 = await snap(setup.bandit.uuid);
    check(first.atk?.failed && h0?.state === "miss" && b0.changes === 0, "1. the leader's attack failed (97) and nothing landed", { atk: first.atk, state: h0?.state });
    const chat0 = await chatIds();
    const out = await doLine(`> Do: luck ${LEADER}, reroll`);
    info(`1. ${out}`);
    check(/^ok: .*spent Fortune \(a reroll\).*; 1 left this session/.test(out), "1. the luck line rerolled it: one Fortune fewer (1 left)", out);
    await sleep(6000);
    await sleep(4000);
    const h1 = await handlerById(first.h.id), b1 = await snap(setup.bandit.uuid), again = h1 ?? {};
    info(`1. the new roll: ${again.roll} (was 97)${h1?.aid !== first.aid ? ", on a new card" : ""}; the attack is now "${h1?.state}", results on the card: ${h1?.results}; the Bandit's Wounds changed ${b1.changes} time(s)`);
    check(again.used && again.whisper === 0, "1. the second roll is the system's own Fortune reroll, in the open", again);
    check((h1?.state === "miss" && b1.changes === 0) || (h1?.state === "applied" && b1.changes <= 1), "1. what the new dice say stands, landed at most once", { state: h1?.state, changes: b1.changes });
    const said = await spendLines(chat0);
    check(said.length === 1 && said[0].whisper === 0 && said[0].text.includes(`${ORC} spends a Fortune point: a reroll`) && !said[0].text.includes("Grukk"), "1. one chat line for the table, under the name his token shows", said);
    check((await left()) === 1, "1. the record says 1 Fortune left", await left());
  }

  // ---------- 2. a miss by one SL, then +1 SL ----------
  {
    await heal(setup.bandit.uuid);
    // lost by one SL when the attacker's target is the higher (a tie is then his), else a tie he loses
    // Advantage from the fight so far moves both targets by 10 each (PC pass 1: the Bandit had won one)
    const Ta2 = Ta + 10 * (await advOf(setup.orc.uuid)), Td2 = Td + 10 * (await advOf(setup.bandit.uuid));
    const a = pick(Ta2, 1), d = pick(Td2, Ta2 > Td2 ? 2 : 1);
    if (!a || !d) fail("2. dice for a miss by one SL exist for these two targets", { Ta2, Td2 });
    else {
      const r = await attack(ORC, BANDIT, [{ roll: a, hitloc: 50 }, { roll: d, hitloc: 50 }]);
      const h0 = await settled(r.aid), b0 = await snap(setup.bandit.uuid);
      info(`2. attack ${r.atk?.roll} against ${r.atk?.target} (${r.atk?.sl} SL), defence ${r.def?.roll} against ${r.def?.target} (${r.def?.sl} SL): "${h0?.state}"`);
      check(h0?.state === "miss" && b0.changes === 0 && !r.atk?.failed, "2. the leader's attack succeeded but lost the Opposed Test: a miss", { state: h0?.state, atk: r.atk, def: r.def });
      const out = await doLine(`> Do: luck ${ORC}, sl`);
      info(`2. ${out}`);
      check(/^ok: .*spent Fortune \(\+1 SL\).*; 0 left this session/.test(out), "2. the luck line (by his token's name) added +1 SL: 0 left", out);
      const h1 = await settled(r.aid, 20000);
      await sleep(3000);
      const b1 = await snap(setup.bandit.uuid);
      check(h1?.state === "applied" && b1.changes === 1 && b1.wounds < b0.wounds, "2. the miss became a hit, and it landed once", { state: h1?.state, changes: b1.changes, wounds: [b0.wounds, b1.wounds] });
    }
    // ---------- 3. none left ----------
    const chat0 = await chatIds();
    const out = await doLine(`> Do: luck ${LEADER}, reroll`);
    check(/^refused: .*no Fortune left this session \(Luck 2\)/.test(out) && (await spendLines(chat0)).length === 0, "3. a spend with none left is refused, with no chat line", out);
  }

  // ---------- 4. a new session ----------
  {
    await newSession("b");
    const sheet = await inPage(({ id }) => MalusNPC.turnSheet(game.scenes.active.tokens.get(id)), { id: setup.orc.id });
    const names = await ev(`MalusNemesis.fortuneNames("sandbox")`);
    check((await left()) === 2 && /Luck 2: Fortune left this session 2 of 2/.test(sheet), "4. a new session: his Fortune is full again, and his turn sheet says so", sheet.slice(-260));
    check(names.includes(`${LEADER} 2`), "4. the session's first line names him and his Fortune", names);
    const out = await doLine(`> Do: luck ${LEADER}, reroll`);
    check(/^refused: that hit has landed: the dice stand; nothing was spent/.test(out) && (await left()) === 2, "4. his latest Test's hit has landed: a spend on it is refused, nothing spent", out);
  }

  // ---------- 5. a lost defence, held, then rerolled ----------
  const lost = async (tag) => {
    await heal(setup.orc.uuid);
    const t0 = Date.now();
    const r = await attack(BANDIT, ORC, [{ roll: 6, hitloc: 50 }, { roll: 97, hitloc: 50 }]);
    if (r.error) { fail(`${tag} the Bandit's attack was rolled from its line`, r.error); return null; }
    const st = await engine(), rec = st.recs.find((x) => x.id === r.h?.id), o = await snap(setup.orc.uuid);
    const line = [...st.lines].reverse().find((l) => l.at >= t0 && /^Held for a nemesis's Fortune:/.test(l.text))?.text ?? null;
    check(!!rec?.luck && !rec.luck.done && r.h?.state === "pending" && o.changes === 0, `${tag} the Bandit's hit on the leader is HELD: nothing has landed`, { luck: rec?.luck, state: r.h?.state, changes: o.changes });
    check(!!line && line.includes(`hit on ${ORC}`) && line.includes(`"> Do: luck ${LEADER}, reroll"`) && /has 2 Fortune left|has 1 Fortune left/.test(line), `${tag} the holder's line says so, with what it would cost`, line ?? st.lines.slice(-2));
    if (line) info(`${tag} ${line}`);
    return rec?.luck ? r : null;
  };
  {
    const r = await lost("5.");
    if (r) {
      const out = await doLine(`> Do: luck ${LEADER}, reroll`);
      info(`5. ${out}`);
      check(/^ok: .*spent Fortune \(a reroll\).*; 1 left this session/.test(out), "5. the luck line rerolled his defence: 1 left", out);
      const h1 = await settled(r.aid, 40000);
      await sleep(3000);
      const o1 = await snap(setup.orc.uuid);
      info(`5. after the reroll the attack is "${h1?.state}"; the leader's Wounds changed ${o1.changes} time(s)`);
      check((h1?.state === "miss" && o1.changes === 0) || (h1?.state === "applied" && o1.changes === 1), "5. the new result stands, landed at most once", { state: h1?.state, changes: o1.changes });
    }
  }

  // ---------- 6. held, and a reply with no luck line ----------
  {
    const r = await lost("6.");
    if (r) {
      await ev(`MalusFight.ask("luckPass", ${JSON.stringify({ mode: MODE })})`, 15000);
      const h1 = await settled(r.aid, 30000);
      await sleep(3000);
      const o1 = await snap(setup.orc.uuid);
      check(h1?.state === "applied" && o1.changes === 1, "6. when the reply ends with no luck line the hit lands as rolled, once", { state: h1?.state, changes: o1.changes });
      const out = await doLine(`> Do: luck ${LEADER}, reroll`);
      check(/^refused: that hit has landed/.test(out) && (await left()) === 1, "6. a luck line after it has landed is refused, nothing spent", out);
      await sleep(2000);
      check((await snap(setup.orc.uuid)).changes === 1, "6. and nothing landed twice", (await snap(setup.orc.uuid)).changes);
    }
  }

  // ---------- 7. act ----------
  {
    const chat0 = await chatIds();
    const out = await doLine(`> Do: luck ${LEADER}, act`);
    const said = await spendLines(chat0);
    check(/^ok: .*choose when he acts this Round.*; 0 left this session/.test(out) && said.length === 1 && /chooses when he acts this Round/.test(said[0].text), "7. act is counted and said in the open", { out, said });
    const bad = await doLine(`> Do: luck ${LEADER}, fate`);
    check(/^(failed|refused): /.test(bad) && /luck <leader>, reroll/.test(bad), "7. the bridge refuses a luck line it cannot read, with the form", bad);
    const st = await engine();
    check(!st.recs.some((x) => x.luck && !x.luck.done), "7. no hit is left waiting", st.recs.filter((x) => x.luck && !x.luck.done).map((x) => x.id));
  }
} catch (e) { if (e?.message !== "stop") fail("the run stopped on an error", String(e?.stack ?? e).slice(0, 600)); }
finally {
  if (has("--keep")) { await ev(`MalusFight.ask("quiet", false).then(() => MalusFight.ask("force", []))`, 15000).catch(() => {}); info("7. --keep: no clean-up (run this again with --cleanup)"); }
  else await cleanup();
}
finish();
