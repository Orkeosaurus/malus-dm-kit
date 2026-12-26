// What the sea's PC tests share (sailing #132): test-sailing.mjs (small boats) and test-big-ship.mjs (ships with a crew). The
// start every run makes (the right world, nobody playing, this build in every window, a world backup), the words to drive
// the DM Helper's "sail" from the hidden login, a rolled test's line at the table, and the end (sandbox reset, boats binned).
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";

export const E = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/sail-engine.js")).href);
export const argv = process.argv.slice(2), KEEP = argv.includes("--keep");
export const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
export const plain = (t) => String(t ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
export async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}

// ---------- in the Claude login's page: window.__sea ----------
export function helpers({ BY }) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__sea = {
    boat: (name) => game.actors.find((a) => a.name === name && a.getFlag("world", "sailTest") && !a.getFlag("world", "buildBin")) ?? null,
    // a boat's sheet as sail.js reads it; its voyage, its crew's record and the Crew Test that is on
    look(name) {
      const a = this.boat(name), st = a?.system?.status;
      return a ? { id: a.id, w: Number(st.wounds.value), max: Number(st.wounds.max), hull: { sail: MalusSail.hullOf(a, "sail"), oars: MalusSail.hullOf(a, "oars"), engine: MalusSail.hullOf(a, "engine") }, v: a.flags?.world?.malusVoyage ?? null, s: a.flags?.world?.malusShip ?? null, t: a.flags?.world?.malusCrewTest ?? null } : null;
    },
    async put(sheet, name, book = "wfrp4e-soc.actors") {
      const old = this.boat(name);
      if (old) return { id: old.id };
      const pack = game.packs.get(book), hit = (await pack?.getIndex())?.find((e) => e.name === sheet);
      if (!hit) return { error: `no "${sheet}" in ${book} (${[...(pack?.index ?? [])].filter((e) => e.type === "vehicle").map((e) => e.name).join(", ") || "no such pack"})` };
      const data = game.actors.fromCompendium(await pack.getDocument(hit._id));
      data.name = name; data.folder = null;
      data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { sandbox: true, sailTest: true } });
      const a = await Actor.create(data);
      await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max) });
      return { id: a.id };
    },
    async bin() {
      const out = [], at = new Date().toISOString().slice(0, 10);
      const folder = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Actor" }));
      for (const a of game.actors.filter((x) => x.getFlag("world", "sailTest") && !x.getFlag("world", "buildBin"))) {
        const name = a.name;
        await a.update({ name: `(bin) ${name}`, folder: folder.id, "flags.world.-=malusVoyage": null, "flags.world.-=malusShip": null, "flags.world.-=malusCrewTest": null, "flags.world.buildBin": { name, folder: a.folder?.id ?? null, by: BY, at } });
        out.push(name);
      }
      return out;
    },
    async toHub() {
      const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
      if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
      if (!hub.active) { await hub.activate(); for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await sleep(250); await sleep(1500); }
      const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner && !a.getFlag("world", "buildBin"));
      const playerOf = (a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name ?? null;
      const elf = (a) => /\belf\b/i.test(a.system?.details?.species?.value ?? "");
      const card = (a) => ({ id: a.id, name: a.name, first: a.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0], player: playerOf(a), elf: elf(a),
        sail: a.itemTypes.skill.some((i) => /^sail\b/i.test(i.name) && !/skycraft/i.test(i.name) && i.system.advances.value > 0) });
      const all = copies.map(card).filter((c) => c.player);
      return { copies: all.filter((c, i) => all.findIndex((x) => x.player === c.player) === i) };   // one a player
    },
    DH: async (args) => String(await game.macros.getName("DM Helper").execute({ args: { space: "sandbox", ...args } })),
    messages: (t0) => game.messages.filter((m) => m.timestamp >= t0).map((m) => ({ by: m.speaker?.alias ?? "", whisper: m.whisper.map((id) => game.users.get(id)?.name), text: String(m.content).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() })),
  };
  return true;
}
export const DH = (args) => inPage((args) => window.__sea.DH(args), args, 120000);
export const sail = async (args) => { const t = await DH({ action: "sail", ...args }); info(`   sail ${J(args)} -> ${t.replace(/\n/g, " | ").slice(0, 900)}`); return t; };
// a voyage set to what the test needs: {"weather.wind": "light", wind: "west"}
export const patch = (name, o) => inPage(async ({ name, o }) => { await window.__sea.boat(name).update(Object.fromEntries(Object.entries(o).map(([k, v]) => [`flags.world.malusVoyage.${k}`, v]))); return true; }, { name, o });
export const CLEAR = { "weather.rain": "none", "weather.sight": "clear", "weather.heat": "mild" };
export const look = (name) => inPage((n) => window.__sea.look(n), name);
export const askT = (run, args = null) => ev(`MalusTests.ask(${J(run)}, ${J(args)})`, 30000);
export const messages = (t0) => inPage((t0) => window.__sea.messages(t0), t0);
// these files' own d10s and d100: in the login that runs the DM's macro, or in the table's window, where a rolled test lands
export const seaDice = (dice, atTable = false) => ev(`(MalusSail.test.force(${J(dice)}, ${atTable}), true)`);
export const drop = (asker = "sail") => ev(`MalusTests.dropOwed({ asker: ${J(asker)} }).then((d) => d.length)`);
// the DM's line a rolled test came back with, after a mark: the last line there was before it
const lines = async () => (await askT("state")).lines ?? [];
export const mark = async () => Number((await lines()).at(-1)?.at ?? 0);
export const told = (since, re, ms = 30000) => waitFor(async () => (await lines()).filter((x) => x.at > since).map((x) => String(x.text)).find((x) => re.test(x)) ?? null, ms, 1000);

// ---------- 0. the table, the build, the backup ----------
const STATE = `(() => ({ world: game.world?.id ?? null, gm: !!game.user?.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), build: globalThis.MalusSail?.build ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null, table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null }))()`;
// BY: the test's name in the bin. asker: the test engine's name for what this test's players owe -> {scene, before, copies}
export async function begin({ BY, asker = "sail" }) {
  let here = await ev(STATE);
  if (here.world !== "malus" || !here.gm) { console.log("FAIL the Malus world is not running, or the hidden Claude login is not a Gamemaster there"); process.exit(1); }
  if (here.players.length) { console.log(`FAIL players are in the game (${here.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
  const scene = here.active;
  if (argv.includes("--cleanup")) { await inPage(helpers, { BY }); info(`binned: ${(await inPage(() => window.__sea.bin())).join(", ") || "nothing"}`); finish(); }
  if (here.build !== E.BUILD) {
    info(`this login runs sailing ${here.build ?? "none"}: reloading it`);
    if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
    here = await ev(STATE);
  }
  check(here.build === E.BUILD, `0. this login runs ${E.BUILD}`, here.build);
  if (here.build !== E.BUILD) finish();
  await inPage(install); await inPage(helpers, { BY });
  const table = await askT("state").catch((e) => ({ error: e.message }));
  check((table.handlers ?? []).includes(asker), `0. the table's window (${here.table}) has sailing loaded, where a player's test lands (reload-gm.mjs if not)`, table.error ?? table.handlers);
  if (!(table.handlers ?? []).includes(asker)) finish();
  try {
    const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
    check(!!bk?.path, `0. the world is backed up before the test changes anything: ${bk?.path}`);
  } catch (e) { fail("0. world backup", e.message); finish(); }
  return { scene, before: await campaign() };
}
// the sandbox hub, and one copy a player, with nothing said to the DM while the test runs
export async function toHub(asker = "sail") {
  const hub = await inPage(() => window.__sea.toHub(), null, 120000);
  if (hub.error) throw new Error(hub.error);
  await askT("quiet", true);
  await ev("MalusTests.quiet = true");
  await drop(asker);
  return hub.copies;
}
export async function putBoats(rows) { for (const [sheet, name, book] of rows) { const r = await inPage((x) => window.__sea.put(x.sheet, x.name, x.book), { sheet, name, book }, 60000); if (r.error) throw new Error(r.error); } }
// A boat whole again: what the Criticals left on her sheet (each draws its own row by dice, and a lost mast takes her Move), what
// they broke, the hole's clock, and her Wounds
const fillingGone = (n) => inPage(async (n) => { for (const c of [...(globalThis.clockDatabase?.values?.() ?? [])].filter((x) => x.name.includes(`The boat is filling (${n}`))) await globalThis.clockDatabase.delete(c.id); return true; }, n);
export const mend = async (name) => {
  await inPage(async (n) => {
    const b = window.__sea.boat(n), hurts = b.items.filter((i) => ["critical", "injury"].includes(i.type)).map((i) => i.id);
    if (hurts.length) await b.deleteEmbeddedDocuments("Item", hurts);
    await b.update({ "flags.world.-=malusBoat": null });
    await b.update({ "system.status.wounds.value": Number(b.system.status.wounds.max) });
    return true;
  }, name);
  await fillingGone(name);
};
// a player's copy fresh for the sea, from its own window: advances in skills the test needs (the hidden login hung on a copy's
// skill, 2026-12-19), written as {"Sail (Coastal)": 20}
export const learn = (W, id, skills) => W.run(async ({ id, skills }) => {
  const a = game.actors.get(id), p = game.packs.get("wfrp4e-core.items"), index = [...await p.getIndex({ fields: ["type"] })], out = [];
  for (const [name, advances] of Object.entries(skills)) {
    const own = a.itemTypes.skill.find((i) => i.name === name);
    if (own) { if (own.system.advances.value < advances) await own.update({ "system.advances.value": advances }, { skipExperienceChecks: true }); }
    else {
      const base = name.split(" (")[0].toLowerCase(), e = index.find((x) => x.type === "skill" && (x.name.toLowerCase() === name.toLowerCase() || x.name.toLowerCase().split(" (")[0].trim() === base));
      if (!e) return { error: `no ${name} skill in the core pack` };
      const data = (await p.getDocument(e._id)).toObject();
      delete data._id; data.name = name; foundry.utils.setProperty(data, "system.advances.value", advances);
      await Promise.race([a.createEmbeddedDocuments("Item", [data], { skipSpecialisationChoice: true, skipExperienceChecks: true }), new Promise((r) => setTimeout(r, 20000))]);
    }
    const i = a.itemTypes.skill.find((x) => x.name === name);
    out.push({ name, advances: i?.system.advances.value ?? 0, total: i?.system.total?.value ?? 0 });
  }
  return out;
}, { id, skills });
// What a player's window draws of the chat lines that say re, since t0: {hits, others: how many of the last 40 cards it draws at
// all}. Foundry counts any whispered roll as visible and draws it covered, and tests.js takes a hidden roll's card out of the
// window: so what counts is what is drawn (PC run 1, 2026-12-24).
export const drawnIn = (W, t0, re) => W.run(({ t0, src }) => {
  const drawn = (m) => [...document.querySelectorAll(`[data-message-id="${m.id}"]`)].some((e) => getComputedStyle(e).display !== "none"), all = [...game.messages], re = new RegExp(src, "i");
  return { hits: all.filter((m) => m.timestamp >= t0 && re.test(`${m.speaker?.alias ?? ""} ${m.flavor ?? ""} ${m.content}`) && drawn(m)).length, others: all.slice(-40).filter(drawn).length };
}, { t0, src: re.source });
// the sandbox's clock moved on to eight in the morning -> true when it stands there
export async function atEight() {
  const hourOf = (said) => { const m = /^Now .*?(\d{1,2}):(\d{2})\b/m.exec(said); return m ? Number(m[1]) + Number(m[2]) / 60 : null; };
  const h0 = hourOf(await DH({ action: "pass", minutes: 1 })), wait = ((8 - (h0 ?? 8)) % 24 + 24) % 24;
  const h1 = wait > 0.01 ? hourOf(await DH({ action: "pass", hours: Math.floor(wait), minutes: Math.round((wait % 1) * 60), rest: "rough" })) : h0;
  check(Math.abs((h1 ?? 0) - 8) < 0.1, "the sandbox clock stands at eight in the morning", { h0, h1 });
}
// however the run ended: nothing forced or owed is left, the copies and the boats go back, the campaign is as it was
export async function end({ asker = "sail", windows = [], copies = [], scene, before }) {
  for (const W of windows) await W.close();
  await drop(asker).catch(() => {});
  await seaDice([]).catch(() => {}); await seaDice([], true).catch(() => {});
  await ev("(MalusTests.forced = [], MalusTests.quiet = false, true)").catch(() => {});
  await askT("quiet", false).catch(() => {});
  await inPage(async () => { try { await game.journal.getName("DM Helper (Sandbox)")?.unsetFlag("world", "malusSeaJobs"); } catch {} return true; }).catch(() => {});
  await fillingGone("zz Test").catch(() => {});
  if (!KEEP) {
    for (const p of copies.filter(Boolean)) await inPage(async (id) => { await game.actors.get(id)?.update({ "flags.world.-=malusSea": null }); return true; }, p.id).catch(() => {});
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
    info(`binned: ${(await inPage(() => window.__sea.bin()).catch((e) => [e.message])).join(", ") || "nothing"}`);
  }
  if (scene && scene.id !== (await ev(STATE)).active?.id) { await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, scene.id).catch(() => null); info(`the table is back on ${scene.name}`); }
  const after = await campaign();
  check(J(after) === J(before), "the campaign's PCs are as they were", { before, after });
  info("then the Sandbox check: node dm-kit/build-test/sandbox/test-check.mjs");
  finish();
}
