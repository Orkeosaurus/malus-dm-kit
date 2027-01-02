// The sandbox as Dustin left it, kept over a PC step's tests (#226): a sandbox reset clears his evening there (the people on the maps made in
// play, the DM's cards and notes, the copies' sheets), so these tests run without one and this puts back what they touched.
//   node dm-kit/build-test/fights-without-players/as-it-was.mjs --save   before the first test: reads only, writes dm-kit/panel/logs/as-it-was.json
//   node dm-kit/build-test/fights-without-players/as-it-was.mjs --aside [--clock <world time>]   before a test that puts its own fight on the
//                                                                        hub: a stopped fight of his there waits on another sandbox map's
//                                                                        tracker (nothing deleted). --clock: the time to come back to, if not now's
//   node dm-kit/build-test/fights-without-players/as-it-was.mjs --back   after the last one: the tests' own fights and "Test ..." tokens go, the
//                                                                        sandbox maps' tokens stand where they stood, a changed copy is made
//                                                                        again from its kept sheet (same id), his fights are on their own maps'
//                                                                        trackers, the sandbox's clock and his scene are as they were
// Run from the clone's top folder. --save keeps an earlier file that was not put back yet (--again writes over it).
import fs from "node:fs";
import path from "node:path";
import { info, check, finish, inPage, ready } from "../fight-engine/fight-lib.mjs";

const FILE = path.resolve("dm-kit/panel/logs/as-it-was.json");
const has = (k) => process.argv.includes(k), arg = (k) => (has(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);

// every sandbox map with its tokens, every copy's sheet, every fight on the tracker; _stats (who changed it, when) left out
const look = () => inPage(() => {
  const bare = (x) => Array.isArray(x) ? x.map(bare) : x && typeof x === "object"
    ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== "_stats").sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, bare(v)])) : x;
  const byId = (l) => [...l].sort((a, b) => a._id.localeCompare(b._id));
  const copies = game.actors.filter((a) => a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin")).map((a) => { const d = bare(a.toObject()); d.items = byId(d.items); d.effects = byId(d.effects); return d; });
  const scenes = game.scenes.filter((s) => s.getFlag("world", "tutorial") && !s.getFlag("world", "buildBin") && !s.getFlag("world", "aloneTest"))
    .map((s) => ({ id: s.id, name: s.name, tokens: s.tokens.map((t) => bare(t.toObject())) }));
  return { active: game.scenes.active?.id ?? null, clock: game.time.worldTime, copies, scenes, fights: game.combats.map((c) => ({ id: c.id, scene: c.scene?.name ?? null, started: c.started, who: c.combatants.map((x) => x.name) })) };
}, null, 120000);

const line = (w) => `${w.copies.map((c) => c.name).join(", ")}; ${w.scenes.map((s) => `${s.name} ${s.tokens.length}`).join(", ")}; fights: ${w.fights.map((f) => `${f.scene} (${f.who.length}, ${f.started ? "started" : "stopped"})`).join(", ") || "none"}`;
const WHERE = ["x", "y", "elevation", "hidden", "rotation"];

await ready();
if (has("--save")) {
  if (fs.existsSync(FILE) && !has("--again")) { check(false, "nothing kept: an earlier file was not put back yet (--back first, or --again to write over it)", FILE); finish(); }
  const was = await look();
  fs.writeFileSync(FILE, JSON.stringify(was));
  check(fs.statSync(FILE).size > 1000, "the sandbox as it is now is kept");
  info(line(was));
} else if (has("--aside")) {
  const was = JSON.parse(fs.readFileSync(FILE, "utf8"));
  was.clock = Number(arg("--clock") ?? was.clock ?? (await look()).clock);
  was.aside ??= [];
  const found = await inPage(({ kept }) => {
    const hub = window.__ft.hub(), his = game.combats.filter((c) => c.scene?.id === hub.id && !c.getFlag("world", "fightTest") && c.combatants.size);
    const at = game.combats.find((c) => kept.includes(c.id) && c.scene && c.scene.id !== hub.id)?.scene ?? game.scenes.find((s) => s.getFlag("world", "tutorial") && !s.getFlag("world", "buildBin") && !s.getFlag("world", "aloneTest") && s.id !== hub.id);
    return { at: at?.id ?? null, name: at?.name ?? null, running: his.filter((c) => c.started).map((c) => c.id), his: his.map((c) => ({ id: c.id, scene: hub.id, active: c.active, data: c.toObject() })) };
  }, { kept: was.fights.map((f) => f.id) });
  check(!found.running.length, "no fight of his is running on the hub", found.running);
  check(!!found.at, "there is another sandbox map to wait on");
  check(found.his.every((f) => was.fights.some((x) => x.id === f.id)), "every fight on the hub was there at --save", found.his.map((f) => f.id));
  if (!found.running.length && found.at && found.his.every((f) => was.fights.some((x) => x.id === f.id))) {
    was.aside.push(...found.his);
    fs.writeFileSync(FILE, JSON.stringify(was));       // written before anything moves
    const left = await inPage(async ({ ids, at }) => {
      for (const id of ids) await game.combats.get(id).update({ scene: at, active: false });
      return game.combats.filter((c) => c.scene?.id === window.__ft.hub().id && c.combatants.size && !c.getFlag("world", "fightTest")).length;
    }, { ids: found.his.map((f) => f.id), at: found.at });
    check(left === 0, `the hub's tracker is free: ${found.his.length} stopped fight(s) wait on ${found.name}`, left);
    info(`the clock comes back to ${was.clock}`);
  }
} else if (has("--back")) {
  const was = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const said = await inPage(async ({ was, WHERE }) => {
    const out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const tests = game.combats.filter((c) => c.getFlag("world", "fightTest") || c.scene?.getFlag("world", "aloneTest"));
    for (const c of tests) await c.delete();
    if (tests.length) out.push(`${tests.length} test fight(s) off the tracker`);
    for (const w of was.scenes) {
      const s = game.scenes.get(w.id), had = new Map(w.tokens.map((t) => [t._id, t]));
      if (!s) { out.push(`${w.name}: the map is gone`); continue; }
      const mine = s.tokens.filter((t) => !had.has(t.id) && /^Test /.test(t.name)).map((t) => t.id);
      if (mine.length) { await s.deleteEmbeddedDocuments("Token", mine); out.push(`${s.name}: ${mine.length} test token(s) gone`); }
      const lost = w.tokens.filter((t) => !s.tokens.get(t._id));
      if (lost.length) { await s.createEmbeddedDocuments("Token", lost, { keepId: true }); out.push(`${s.name}: put back ${lost.map((t) => t.name).join(", ")}`); }
      const moved = w.tokens.map((t) => [t, s.tokens.get(t._id)]).filter(([t, d]) => d && WHERE.some((k) => d._source[k] !== t[k])).map(([t]) => Object.fromEntries(["_id", ...WHERE].map((k) => [k, t[k]])));
      if (moved.length) { await s.updateEmbeddedDocuments("Token", moved, { animate: false, teleport: true }); out.push(`${s.name}: ${moved.length} token(s) back on their places`); }
    }
    await wait(1000);
    return out;
  }, { was, WHERE }, 120000);
  for (const l of said) info(l);
  for (const l of await inPage(async ({ aside }) => {
    const out = [];
    for (const f of aside) {
      const c = game.combats.get(f.id);
      if (!c) { await Combat.create(f.data, { keepId: true }); out.push(`a stopped fight made again: ${f.data.combatants.length} on it`); continue; }
      const lost = f.data.combatants.filter((x) => !c.combatants.get(x._id));
      if (lost.length) await c.createEmbeddedDocuments("Combatant", lost, { keepId: true });
      await c.update({ scene: f.scene, active: f.active });
      out.push(`a stopped fight is back on ${c.scene?.name}'s tracker${lost.length ? `, ${lost.length} of it put on it again` : ""}`);
    }
    return out;
  }, { aside: was.aside ?? [] })) info(l);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const c of was.copies) {
    const now = (await look()).copies.find((x) => x._id === c._id);
    if (now && same(now, c)) { info(`${c.name}: as it was`); continue; }
    if (now) info(`${c.name} changed in: ${Object.keys(c).filter((k) => !same(now[k], c[k])).join(", ")}`);
    await inPage(async (c) => { await game.actors.get(c._id)?.delete(); return !!(await Actor.create(c, { keepId: true })); }, c, 120000);
  }
  await inPage(async (id) => { const s = game.scenes.get(id); if (s && !s.active) await s.activate(); await new Promise((r) => setTimeout(r, 3000)); return true; }, was.active);
  // the sandbox's clock, the way a reset sets it (sandbox.js, sandboxClock): marked as a jump, so nothing falls due for it
  if (Number.isFinite(was.clock)) info(await inPage(async ({ t }) => {
    const j = game.journal.getName("DM Helper (Sandbox)");
    if (!j || !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked")) return "the clock is the campaign's now: left alone";
    if (game.time.worldTime === t) return "the clock is as it was";
    const from = game.time.worldTime;
    await j.setFlag("world", "sandboxTime", { t, at: Date.now(), weather: j.getFlag("world", "sandboxTime")?.weather ?? null, jumpUntil: Date.now() + 30000 });
    globalThis.MalusSpace?.markJump?.(30000);
    await game.time.set(t);
    return `the clock put back by ${from - t} seconds`;
  }, { t: was.clock }));
  const now = await look();
  info(line(now));
  if (Number.isFinite(was.clock)) check(Math.abs(now.clock - was.clock) < 60, "the sandbox's clock is as it was", { was: was.clock, now: now.clock });
  for (const c of was.copies) {
    const n = now.copies.find((x) => x._id === c._id);
    check(!!n && ["system", "items", "effects"].every((k) => same(n[k], c[k])), `${c.name}'s sheet is as it was`, n ? ["system", "items", "effects"].filter((k) => !same(n[k], c[k])) : "gone");
  }
  for (const w of was.scenes) {
    const n = now.scenes.find((s) => s.id === w.id), key = (s) => s.tokens.map((t) => [t._id, ...WHERE.map((k) => t[k])].join(" ")).sort();
    check(!!n && same(key(n), key(w)), `${w.name}: the same tokens on the same places`, n ? { was: w.tokens.length, now: n.tokens.length, new: n.tokens.filter((t) => !w.tokens.some((x) => x._id === t._id)).map((t) => t.name) } : "gone");
  }
  check(was.fights.every((f) => now.fights.some((x) => x.id === f.id && x.scene === f.scene && same(x.who, f.who))), "the fights that were on the tracker are as they were", { was: was.fights, now: now.fights });
  check(now.active === was.active, "the scene that was active is the active one");
  fs.renameSync(FILE, FILE.replace(/\.json$/, "-put-back.json"));
} else info("say --save, --aside or --back");
finish();
