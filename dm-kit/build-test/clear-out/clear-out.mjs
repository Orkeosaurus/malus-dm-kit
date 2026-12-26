// Empties the Build bin and the old test chat, for good (project review item 16; Dustin, 2026-12-25: "do 19 and 16"). A
// build never deletes from the world: this is the one clear-out, on his word, and it is not run again without it.
// World CLI cannot do it (its runner bins, and has no chat), so it runs on the hidden Claude login.
// Run from the clone's top folder on the PC, Foundry up, no player in the game, no other test running:
//
//   node dm-kit/build-test/clear-out/clear-out.mjs               LOOK: counts what would go and what stays, by reason; writes
//                                                                the plan (ids only) to J:\Malus Backups\clear-out-<time>\
//   node dm-kit/build-test/clear-out/clear-out.mjs --run <time>  deletes what that plan names and nothing else, after a world
//                                                                backup and a copy of every deleted document beside the plan
//
// What may go: clear-engine.mjs (tests: tools/test/clear-out.test.mjs). The campaign's chat, the last day's chat, a private
// note nobody has read, a player's own sheet and anything still used outside the bin stay. It prints names only for things
// that stay and are no sandbox piece: the tutorial's story is kept from Dustin.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { info, fail, finish, failures, inPage, table, sleep, reloadClaude } from "../foundry-automation/lib.mjs";
import { sortMessage, sortBinned, plan, chunks } from "./clear-engine.mjs";

const pc = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
const runAt = process.argv.indexOf("--run"), RUN = runAt > 0 ? process.argv[runAt + 1] : null;
if (runAt > 0 && !/^\d{8}-\d{6}$/.test(RUN ?? "")) { console.log("FAIL --run needs the time a LOOK printed (20261226-031500)"); process.exit(2); }
const folder = (time) => path.join(pc.BACKUP_ROOT, `clear-out-${time}`);
const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
const FAMILIES = { actor: "actors", scene: "scenes", journal: "journal", item: "items", table: "tables", macro: "macros", playlist: "playlists" };

await table();
const practice = await fetch("http://127.0.0.1:30777/practice", { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ op: "status" }), signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => null);
if (practice && practice.state !== "idle") { fail("a practice night is on: nothing was done"); finish("clear-out"); }

// ---------- what is there, as plain facts (run in the page) ----------
const readChat = () => inPage(() => {
  const flag = (d, k) => d?.flags?.world?.[k];
  const place = (id, coll, sandbox) => { if (!id) return null; const d = coll.get(id); return !d ? "gone" : flag(d, "buildBin") ? "binned" : sandbox(d) ? "sandbox" : "campaign"; };
  return game.messages.map((m) => ({ id: m.id, t: m.timestamp, by: m.author?.name ?? "?",
    mode: flag(m, "malusDM")?.mode ?? flag(m, "malusLine")?.mode ?? null,
    scene: place(m.speaker?.scene, game.scenes, (s) => !!flag(s, "tutorial")),
    actor: place(m.speaker?.actor, game.actors, (a) => !!flag(a, "tutorialCopy") || !!flag(a, "sandbox")),
    test: /^\s*(<[^>]+>\s*)*(zz |chat test)/i.test(m.content ?? "") || /^zz /i.test(m.speaker?.alias ?? ""),
    waiting: flag(m, "malusWhisper")?.shown === false,
    bytes: JSON.stringify(m.toObject()).length }));
}, null, 180000);

const readBin = () => inPage((families) => {
  const docs = [], bin = new Set();
  const inBin = (d) => { for (let f = d.folder; f; f = f.folder) if (f.name === "Build bin") return true; return false; };
  for (const [family, coll] of Object.entries(families)) for (const d of game[coll]) if (inBin(d)) { docs.push([family, d]); bin.add(d.id); }
  // who outside the bin still names one of them (a token's actor, a flag, a link in a text, a login's character, a setting)
  const refs = {}, skip = (k, v) => (k === "_stats" ? undefined : v);
  const look = (where, data) => { for (const id of new Set(JSON.stringify(data, skip)?.match(/(?<![A-Za-z0-9])[A-Za-z0-9]{16}(?![A-Za-z0-9])/g) ?? [])) if (bin.has(id)) (refs[id] ??= []).push(where); };
  for (const coll of [...Object.values(families), "users", "combats", "folders", "cards"]) for (const d of game[coll] ?? []) if (!bin.has(d.id)) look(`${coll} ${d.id}`, d.toObject());
  for (const s of game.settings.storage.get("world") ?? []) look(`setting ${s.key}`, s.value);
  if (bin.has(game.scenes.active?.id)) (refs[game.scenes.active.id] ??= []).push("the active scene");
  return docs.map(([family, d]) => {
    const b = d.flags?.world?.buildBin, own = b?.ownership ?? {}, was = b?.world ?? {};
    return { family, id: d.id, was: b?.name ?? d.name, by: b?.by ?? null, at: b?.at ?? null, flagged: !!b && typeof b === "object",
      sandboxPiece: ["tutorial", "tutorialCopy", "sandbox"].some((k) => was[k] || d.flags?.world?.[k]) || /\(Tutorial\)|^\(bin\) zz |^zz /.test(d.name) || /^zz /.test(b?.name ?? ""),
      playerSheet: d.type === "character" && Object.entries({ ...own, ...d.ownership }).some(([u, l]) => l >= 3 && game.users.get(u) && !game.users.get(u).isGM),
      type: d.type ?? null, refs: refs[d.id] ?? [], bytes: JSON.stringify(d.toObject()).length };
  });
}, FAMILIES, 180000);

const counts = () => inPage((families) => Object.fromEntries([["message", game.messages.size], ...Object.entries(families).map(([f, c]) => [f, game[c].size])]), FAMILIES);
const show = (title, rows) => {
  info(title);
  for (const r of rows) console.log(`  ${r.go ? "GOES " : "STAYS"} ${String(r.n).padStart(6)}  ${mb(r.bytes).padStart(9)}  ${r.key ? `${r.key}: ` : ""}${r.why}`);
};

const now = Date.now();
if (!RUN) {
  // ---------- LOOK ----------
  const chat = await readChat(), bin = await readBin();
  const day = (m) => new Date(m.t).toISOString().slice(0, 7);
  const a = plan(chat, sortMessage, now, day), b = plan(bin, sortBinned, now, (d) => d.family);
  show(`the chat: ${chat.length} messages, ${mb(chat.reduce((n, m) => n + m.bytes, 0))} (by month)`, a.rows);
  show(`the Build bin: ${bin.length} documents, ${mb(bin.reduce((n, d) => n + d.bytes, 0))}`, b.rows);
  const by = {};
  for (const d of bin) by[d.by ?? "no mark"] = (by[d.by ?? "no mark"] ?? 0) + 1;
  info(`binned by: ${Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} (${n})`).join("; ")}`);
  const gone = new Set(b.clear.map((d) => d.id));
  const named = (d) => `${d.family}${d.type ? `/${d.type}` : ""} "${d.was}" (${d.by ?? "no mark"}, ${d.at ?? "no date"})`;
  info(`what goes and is no sandbox or "zz" piece: ${bin.filter((d) => gone.has(d.id) && !d.sandboxPiece).map(named).join("; ") || "nothing"}`);
  info(`what stays in the bin: ${bin.filter((d) => !gone.has(d.id)).map((d) => `${d.sandboxPiece ? `${d.family} ${d.id} (a sandbox piece)` : named(d)}${d.refs.length ? ` <- ${d.refs.slice(0, 3).join(", ")}` : ""}`).join("; ") || "nothing"}`);
  const kit = pc.searchKit([...gone]);
  info(`files in the DM kit that name one of them: ${kit.length ? JSON.stringify(kit).slice(0, 600) : "none"}`);
  const time = pc.stamp(new Date(now));
  fs.mkdirSync(folder(time), { recursive: true });
  fs.writeFileSync(path.join(folder(time), "plan.json"), JSON.stringify({ at: new Date(now).toISOString(), clear: [...a.clear, ...b.clear], rows: { chat: a.rows, bin: b.rows } }, null, 1));
  info(`the plan: ${a.clear.length} messages and ${b.clear.length} binned documents, in ${path.join(folder(time), "plan.json")}. Nothing was deleted.`);
  info(`to do it: node dm-kit/build-test/clear-out/clear-out.mjs --run ${time}`);
  finish("look");
}

// ---------- RUN ----------
const dir = folder(RUN), file = path.join(dir, "plan.json");
if (!fs.existsSync(file)) { fail(`no plan at ${file}: nothing was done`); finish("clear-out"); }
if (fs.existsSync(path.join(dir, "deleted"))) { fail("this plan was run already: LOOK again"); finish("clear-out"); }
const saved = JSON.parse(fs.readFileSync(file, "utf8"));
if (now - Date.parse(saved.at) > 24 * 3600e3) { fail("this plan is more than a day old: LOOK again"); finish("clear-out"); }
// The action log in the hidden login must know a clear-out (log.js, malusClear), or it writes a line for each thing deleted:
// fetch that file again past the browser's cache, load the page again, and see that the page now has it
const LOG = "/modules/malus-narrator/log.js";
await inPage(async (url) => { await fetch(url, { cache: "reload" }); }, LOG);
if (!(await reloadClaude())) { fail("the hidden login did not come back from its reload: nothing was deleted"); finish("clear-out"); }
if (!(await inPage(async (url) => (await (await fetch(url, { cache: "force-cache" })).text()).includes("malusClear"), LOG))) {
  fail("the hidden login still has the old action log: nothing was deleted"); finish("clear-out");
}
await table();
// only what the plan names, and only while the rules still say so
const allowed = new Set([...plan(await readChat(), sortMessage, now).clear, ...plan(await readBin(), sortBinned, now).clear].map((d) => `${d.family}:${d.id}`));
const todo = saved.clear.filter((d) => allowed.has(`${d.family}:${d.id}`));
info(`the plan names ${saved.clear.length}; ${todo.length} still stand`);
if (!todo.length) { fail("nothing to do"); finish("clear-out"); }

// a world backup that no pruning touches: every file, compared by size and content
const { survey, compare } = await import("../world-backups/mover.mjs");
try {
  const bk = pc.backupWorld(), keep = path.join(dir, "world");
  fs.cpSync(bk.path, keep, { recursive: true });
  const s = survey(bk.path), bad = compare(bk.path, keep, s.files);
  if (bad.length || !s.files.length) throw new Error(`${bad.length} of ${s.files.length} file(s) differ`);
  info(`the world backed up: ${s.files.length} files, ${mb(s.bytes)}, in ${keep}`);
} catch (e) { fail("the world backup: nothing was deleted", e.message); finish("clear-out"); }

const before = await counts();
const CLASS = { message: "messages", ...FAMILIES };
const out = path.join(dir, "deleted");
fs.mkdirSync(out);
for (const family of ["message", ...Object.keys(FAMILIES)]) {
  const ids = todo.filter((d) => d.family === family).map((d) => d.id);
  const size = family === "message" ? 200 : family === "scene" ? 5 : 25;
  let n = 0;
  for (const [i, part] of chunks(ids, size).entries()) {
    // a copy of each first, whole, beside the plan: one that was not copied is not deleted
    const docs = await inPage(({ coll, part }) => part.map((id) => game[coll].get(id)?.toObject()).filter(Boolean), { coll: CLASS[family], part });
    const at = path.join(out, `${family}-${String(i + 1).padStart(3, "0")}.json`);
    fs.writeFileSync(at, JSON.stringify(docs));
    const have = JSON.parse(fs.readFileSync(at, "utf8")).map((d) => d._id);
    if (have.length !== part.length) info(`${part.length - have.length} ${family}(s) were gone already`);
    const s = await inPage(() => game.users.filter((u) => u.active && !u.isGM).map((u) => u.name));
    if (s.length) { fail(`a player came in (${s.join(", ")}): stopped after ${n} ${family}(s)`); finish("clear-out"); }
    const left = await inPage(async ({ coll, have }) => {
      try { await game[coll].documentClass.deleteDocuments(have, { malusClear: true }); } catch (e) { return `it threw: ${e.message}`; }
      return have.filter((id) => game[coll].get(id)).length;
    }, { coll: CLASS[family], have });
    if (left !== 0) { fail(`${family}: a batch was not deleted, stopped`, left); finish("clear-out"); }
    n += have.length;
    await sleep(300);
  }
  if (ids.length) info(`${family}: ${n} deleted`);
}
const after = await counts();
for (const [f, c] of Object.entries(before)) {
  const want = c - todo.filter((d) => d.family === f).length;
  if (after[f] < want) fail(`${f}: ${after[f]} are left, ${want} should be`); else info(`${f}: ${c} before, ${after[f]} now`);
}
if (!failures()) info("the plan is done. Everything deleted is in the \"deleted\" folder beside it, and the whole world as it was in \"world\".");
finish("clear-out");
