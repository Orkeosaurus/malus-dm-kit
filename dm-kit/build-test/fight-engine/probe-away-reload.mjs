// Two findings of #50's first PC step (2026-11-23), quiet: no DM turn, about two minutes.
//   A. Away PCs (combat.js addTokens, party.js inGame): the DM's "> Combat: start Test Bandit" put two sandbox copies
//      whose players were away on the tracker, one of them first. Now a PC on the scene joins by themselves only when a
//      player of theirs is in the game or it is the PC played from the Gamemaster window. Read with a stand-in combat
//      (nothing is added to the tracker): who would join, who is left out, and that the fight tests' PC still joins.
//   B. A Reload weapon that is not loaded: the Test Bandit's unloaded Core Pistol from a "> Attack:" line threw
//      "Cannot read properties of undefined (reading 'corruption')" in the engine's window; loaded, it never came back.
//      It arms the Bandit with an unloaded Core Pistol and its shot, rolls it here with no target (no attack card, so
//      the engine takes no part) and through the engine, and prints each stack and the WFRP4e code where it points.
// Then the sandbox goes back to its start (the reset takes the Bandit and its weapons away).
// Run from the clone's top folder with no player in the game, after the push and every GM window reloaded (F5):
//   node dm-kit/build-test/fight-engine/probe-away-reload.mjs
// Prints PASS / FAIL / INFO lines and exits 1 if a check of part A failed (part B only reports).
import fs from "node:fs";
import path from "node:path";
import { FOE, info, check, finish, ev, inPage, ready, setupFight, backToStart } from "./fight-lib.mjs";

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
const stacks = [];
if (!armed?.error) {
  await ev(`MalusFight.ask("quiet", true)`, 15000);   // the engine's lines stay in its window: no DM turn
  const here = await inPage(async ({ foe }) => {
    const B = fromUuidSync(foe.uuid), w = B.itemTypes.weapon.find((x) => x.name === "Pistol");
    await MalusFight.clearStaleOppose(B);
    const before = B.items.size;
    try {
      const t = await B.setupWeapon(w, { skipDialog: true, fields: { rollMode: "gmroll" } });
      if (t?.roll) await t.roll();
      return { threw: false, got: t?.constructor?.name ?? JSON.stringify(t ?? null), items: B.items.size - before,
        reloading: B.items.contents.filter((i) => i.type === "extendedTest").map((i) => i.name) };
    } catch (e) { return { threw: true, stack: String(e?.stack ?? e) }; }
  }, { foe: setup.foe });
  info(`B1. rolled here with no target: ${here.threw ? "it threw" : `no error (${JSON.stringify(here)})`}`);
  if (here.threw) stacks.push(["here", here.stack]);
  const there = await inPage(async ({ line }) => {
    try { const v = await MalusFight.attack(line); return { threw: false, v }; } catch (e) { return { threw: true, stack: String(e?.stack ?? e) }; }
  }, { line: `> Attack: ${FOE} on ${setup.pc.token}, Pistol` }, 60000);
  info(`B2. through the engine ("> Attack: ${FOE} on ${setup.pc.token}, Pistol"): ${there.threw ? "it threw" : `no error (${JSON.stringify(there.v)})`}`);
  if (there.threw) stacks.push(["the engine's window", there.stack]);
  await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => info("WARNING: the engine may still be quiet: reload its window (F5)"));
}
// the WFRP4e code where each stack points, from the installed system on this PC
const DATA = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data");
for (const [where, stack] of stacks) {
  console.log(`----- B. stack (${where})\n${stack.split("\n").slice(0, 14).join("\n")}`);
  for (const m of [...stack.matchAll(/(systems\/wfrp4e\/[^\s:)]+):(\d+):(\d+)/g)].slice(0, 3)) {
    const file = path.join(DATA, ...m[1].split("/"));
    let lines; try { lines = fs.readFileSync(file, "utf8").split("\n"); } catch (e) { info(`B. cannot read ${file}: ${e.message}`); continue; }
    const n = Number(m[2]), col = Number(m[3]);
    console.log(`----- ${m[1]}:${n}:${col}`);
    for (let i = Math.max(0, n - 13); i < Math.min(lines.length, n + 6); i++) {
      const l = lines[i];
      console.log(`${String(i + 1).padStart(6)}${i + 1 === n ? ">" : " "} ${l.length > 220 ? (i + 1 === n ? l.slice(Math.max(0, col - 110), col + 110) : l.slice(0, 220)) : l}`);
    }
  }
}

await backToStart(prevScene);
finish();
