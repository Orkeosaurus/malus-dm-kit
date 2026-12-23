// Two findings of #50's first PC step (2026-11-23), quiet: no DM turn, about two minutes.
//   A. Away PCs (combat.js addTokens, party.js inGame): the DM's "> Combat: start Test Bandit" put two sandbox copies
//      whose players were away on the tracker, one of them first. Now a PC on the scene joins by themselves only when a
//      player of theirs is in the game or it is the PC played from the Gamemaster window. Read with a stand-in combat
//      (nothing is added to the tracker): who would join, who is left out, and that the fight tests' PC still joins.
//   B. A Reload weapon that is not loaded: an NPC's unloaded Core Pistol from a "> Attack:" line threw "Cannot read
//      properties of undefined (reading 'corruption')" inside WFRP4e (its setupWeapon starts the reload and builds the
//      dialog with no context). Now the engine spends the Action reloading by the system's own reload test, and NPCs
//      come into a fight loaded. It arms the Bandit with an unloaded Core Pistol and its shot and sends the engine
//      "> Attack:" lines (quiet: their lines stay in its window) until the pistol is loaded, then empties it and has
//      combat.js load it as a joining NPC.
// Then the sandbox goes back to its start (the reset takes the Bandit and its weapons away).
// Run from the clone's top folder with no player in the game, after the push and every GM window reloaded (F5):
//   node dm-kit/build-test/fight-engine/probe-away-reload.mjs
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import { F, FOE, info, check, finish, ev, inPage, ready, setupFight, backToStart, giveRangedSkill } from "./fight-lib.mjs";

const { prevScene } = await ready();
const setup = await setupFight();
if (setup?.error) { check(false, "the sandbox fight's set-up", setup.error); finish(); }

// ---------- A. who joins a "> Combat: start" by themselves
const join = await inPage(async ({ FOE, pc }) => {
  const C = await import("/modules/malus-narrator/combat.js"), P = await import("/modules/malus-narrator/party.js");
  if (!C.addTokens || !P.inGame) return { error: "this login runs combat.js without the away rule (reload it after the push)" };
  const hub = window.__ft.hub();
  const made = [];
  const stand = { combatants: [], createEmbeddedDocuments: async (_t, data) => data.map((d) => (made.push(d), { ...d, id: d.tokenId })) };
  const r = await C.addTokens(stand, hub, [FOE], false);
  const pcs = hub.tokens.filter((t) => !t.hidden && t.actor?.type === "character" && t.actor?.hasPlayerOwner)
    .map((t) => ({ name: t.name, inGame: P.inGame(t.actor), players: game.users.filter((u) => !u.isGM && t.actor.testUserPermission(u, "OWNER")).map((u) => `${u.name}${u.active ? " (in)" : ""}`) }));
  return { joined: made.map((d) => hub.tokens.get(d.tokenId)?.name), away: r.away, text: C.awayText(r.away), pcs,
    gmPC: P.gmPC()?.name ?? null, gmIn: game.users.some((u) => u.isGM && u.name !== "Claude" && u.active),
    pcJoins: made.some((d) => hub.tokens.get(d.tokenId)?.actorId === pc.id) };
}, { FOE, pc: setup.pc });
if (join?.error) check(false, "A. combat.js's away rule is in this login", join.error);
else {
  info(`A. the PC played from the Gamemaster window: ${join.gmPC ?? "nobody"} (that window ${join.gmIn ? "is in" : "is not in"})`);
  for (const p of join.pcs) info(`A. on the hub: ${p.name}, players ${p.players.join(", ") || "none"}: ${p.inGame ? "in the game" : "away"}`);
  info(`A. a "> Combat: start ${FOE}" would take: ${join.joined.join(", ")}; leave out: ${join.away.join(", ") || "nobody"}`);
  check(join.joined.includes(FOE), `A1. the named foe joins (${FOE})`, join.joined);
  check(join.pcJoins, `A2. the fight tests' PC (${setup.pc.token}) joins by themselves`, join);
  const wrong = join.pcs.filter((p) => p.inGame !== join.joined.includes(p.name));
  check(!wrong.length, "A3. every PC on the hub joins when in the game and stays out when away", wrong);
  check(!join.away.length || join.text.includes(join.away[0]), "A4. the start message names the PCs left out", join.text);
}

// ---------- B. an unloaded Reload weapon
const armed = await inPage(async ({ foe }) => {
  const B = fromUuidSync(foe.uuid), pack = game.packs.get("wfrp4e-core.items");
  if (!pack) return { error: "no wfrp4e-core.items pack" };
  const idx = await pack.getIndex({ fields: ["type", "system.ammunitionType.value"] });
  const e = idx.find((i) => i.type === "weapon" && i.name === "Pistol");
  if (!e) return { error: "no Pistol in the Core items" };
  const w = (await pack.getDocument(e._id)).toObject(); delete w._id;
  const [made] = await B.createEmbeddedDocuments("Item", [w]);
  const ag = made.system?.ammunitionGroup?.value;
  const ae = idx.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === ag);
  let ammo = null;
  if (ae) { const a = (await pack.getDocument(ae._id)).toObject(); delete a._id; a.system.quantity = { value: 20 }; [ammo] = await B.createEmbeddedDocuments("Item", [a]); }
  const up = { "system.equipped.value": true };
  if (made.system?.loaded !== undefined) Object.assign(up, { "system.loaded.value": false, "system.loaded.amt": 0 });
  if (ammo) up["system.currentAmmo.value"] = ammo.id;
  await made.update(up);
  const s = made.system;
  return { weapon: made.name, ammo: ammo?.name ?? null, loading: !!s?.loading, loaded: s?.loaded ?? null,
    flaws: Object.keys(s?.properties?.flaws ?? {}), reloadFlag: made.getFlag?.("wfrp4e", "reloading") ?? null, token: !!B.isToken };
}, { foe: setup.foe });
info(`B. the ${FOE}'s weapon: ${JSON.stringify(armed)}`);
if (!armed?.error) info(`B. its Ranged (Blackpowder) (#118, Core p. 297): ${JSON.stringify(await giveRangedSkill(setup.foe.uuid, "blackpowder"))}`);
if (!armed?.error) {
  await ev(`MalusFight.ask("quiet", true)`, 15000);   // the engine's lines stay in its window: no DM turn
  const line = `> Attack: ${FOE} on ${setup.pc.token}, Pistol`;
  let last = null;
  for (let i = 1; i <= 4; i++) {   // Reload 1: one Extended Test for 1 SL, so a failed roll takes another Action
    const r = await inPage(async ({ line }) => {
      try { return { v: await MalusFight.attack(line) }; } catch (e) { return { threw: String(e?.stack ?? e) }; }
    }, { line }, 60000);
    const st = await ev(`MalusFight.ask("state")`, 15000).catch((e) => ({ error: e.message }));
    const said = [...(st?.lines ?? [])].reverse().find((l) => /did not shoot/.test(l.text ?? ""))?.text ?? null;
    info(`B. "${line}", try ${i}: ${r.threw ? `it threw: ${r.threw.split("\n").slice(0, 6).join(" | ")}` : JSON.stringify(r.v?.reload ?? r.v)}`);
    if (said) info(`B. the engine's line: ${said.replace(F.TAG, "").trim()}`);
    if (i === 1) {
      check(!r.threw && !!r.v?.reload && !r.v.reload.error, "B1. the engine answers an unloaded pistol with its reload, not an error", r);
      check(!!said && /Extended .* Test: -?\d+ of 1 SL/.test(said), "B2. its line says there was no shot and how far the reload got", said ?? st);
    }
    last = r.v?.reload ?? null;
    if (r.threw || !last || last.error || last.loaded) break;
  }
  const now = await inPage(async ({ foe }) => {
    const w = fromUuidSync(foe.uuid).itemTypes.weapon.find((x) => x.name === "Pistol");
    for (let i = 0; i < 30 && w?.getFlag?.("wfrp4e", "reloading"); i++) await new Promise((r) => setTimeout(r, 100));
    return { loaded: w?.system?.loaded ?? null, reloading: w?.getFlag?.("wfrp4e", "reloading") ?? null }; }, { foe: setup.foe });
  check(!!now.loaded?.value && !now.reloading, "B3. the system loaded the pistol once the reload reached its SL (and cleared its reload test)", now);
  // NPCs come into a fight loaded (combat.js readyArms, as a "> Combat: start" or "add" runs it)
  const ready = await inPage(async ({ foe }) => {
    const B = fromUuidSync(foe.uuid), w = B.itemTypes.weapon.find((x) => x.name === "Pistol");
    await w.update({ "system.loaded.value": false, "system.loaded.amt": 0 });   // as a shot leaves it (the system starts a reload test)
    await new Promise((r) => setTimeout(r, 1000));
    const C = await import("/modules/malus-narrator/combat.js");
    const n = await C.readyArms([B]);
    return { n, loaded: w.system?.loaded ?? null };
  }, { foe: setup.foe });
  check(ready.n === 1 && !!ready.loaded?.value, "B4. an NPC's empty pistol is loaded as it joins a fight", ready);
  await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => info("WARNING: the engine may still be quiet: reload its window (F5)"));
}

await backToStart(prevScene);
finish();
