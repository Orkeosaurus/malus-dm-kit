// The guide's look-ups on a helper's answer, the PC step's proof (guide look-ups #89, Build 2; brief
// project-files/briefs/guide-lookups.md, "Build 2 adds: for each tied action, a call in the sandbox whose answer carries
// the part once and not twice in one conversation").
//
//   node dm-kit/build-test/guide-lookups/tool-answers.mjs      (from the clone's top folder; nobody playing, bridge up)
//
// On the hidden Claude login, in the sandbox space only (the campaign conversation is never touched), for each tied
// action that reads and changes nothing:
//   1. the bridge is told the sandbox DM made that call (POST /part-test, the stand-in for its own stream), and the
//      macro runs: its answer ends with the part under the look-up header;
//   2. the same again: no part (once a conversation);
//   3. the macro runs with no call told (a Do line, a helper of ours): no part, and the call is not used up;
// then the parts it used up are taken out of the sandbox DM's memory again (POST /part-test {forget}).
// 4. (--live) one real sandbox DM turn through the bridge, asking it to call the DM Helper's offstage list: its usage
//    line names guide/helper/offstage.md under parts_brought (the bridge saw the call in the DM's own stream). One
//    short DM turn; nothing changes in the world.
// Prints PASS / FAIL lines; exit 1 if any failed.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) {
  console.log("STOPPED    run this from the clone's top folder (C:\\Users\\daldr\\repos\\malus-dm-kit)");
  process.exit(2);
}
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");

const BRIDGE = "http://127.0.0.1:30777";
const HEAD = "[Look-up, brought by code with this answer to your";
let failed = 0;
const say = (s) => console.log(s);
const check = (what, ok, info = "") => { if (!ok) failed++; say(`${ok ? "PASS" : "FAIL"} ${what}${!ok && info ? `: ${info}` : ""}`); };
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };

const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": this runs while nobody plays`);
const post = async (body) => (await fetch(BRIDGE + "/part-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
try { await fetch(BRIDGE + "/health"); } catch (e) { stop(`the bridge is not up (${e.message}): Start Malus first`); }
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);
const run = (macro, args) => evaluate(page, `(async () => String(await game.macros.getName(${JSON.stringify(macro)}).execute({ args: ${JSON.stringify({ space: "sandbox", ...args })} })))()`, 120000);

// the ties that read only: [macro, args, the part parts.json ties to it]
const parts = JSON.parse(readFileSync(path.join(ROOT, "dm-kit", "guide", "parts.json"), "utf8")).parts;
const tiedTo = (key) => parts.filter((p) => (p.tool ?? []).some((t) => key.toLowerCase() === t.toLowerCase() || key.toLowerCase().startsWith(t.toLowerCase() + "/"))).map((p) => p.file);
const CASES = [
  ["DM Helper", { action: "offstage", op: "list" }],
  ["DM Helper", { action: "accounts", op: "list" }],
  ["DM Helper", { action: "world", op: "history", max: 3 }],
  ["DM Helper", { action: "config" }],
  ["DM Helper", { action: "sheet-check" }],
  ["Scene Maker", { action: "faces", want: "innkeeper" }],
  ["Scene Maker", { action: "journey", op: "where" }],
  ["Scene Maker", { action: "light", op: "list" }],
];
const used = new Set();
for (const [macro, args] of CASES) {
  const key = `${macro}/${args.action}` + (args.op ? `/${args.op}` : "");
  const want = tiedTo(key);
  if (!want.length) { check(`${key}: tied to a part in parts.json`, false, "no part"); continue; }
  await post({ mode: "tutorial", forget: want });          // a part an earlier sandbox turn had: brought again here
  const told = await post({ mode: "tutorial", macro, action: args.action, op: args.op ?? "" });
  if (!told.ok) { check(`${key}: the bridge took the stand-in call`, false, told.why); continue; }
  const first = await run(macro, args);
  check(`${key}: the answer carries ${want.join(", ")}`, first.includes(HEAD) && want.every((f) => first.includes(f)), first.slice(-300));
  want.forEach((f) => used.add(f));
  await post({ mode: "tutorial", macro, action: args.action, op: args.op ?? "" });
  const second = await run(macro, args);
  check(`${key}: not twice in one conversation`, !second.includes(HEAD), second.slice(-300));
  const plain = await run(macro, args);
  check(`${key}: a call the DM did not make gets its answer as it was`, !plain.includes(HEAD), plain.slice(-300));
}
await post({ mode: "tutorial", forget: [...used] });

if (process.argv.includes("--live")) {
  const L = await imp("dm-kit/build-test/fresh-conversation/lib.mjs");
  const lines = () => { try { return readFileSync(L.USAGE, "utf8").trim().split(/\r?\n/); } catch (e) { return []; } };
  const before = lines().length;
  const r = await L.play("[OOC chat] Dustin: GM, how many offstage clocks are running in the sandbox right now? Call the DM Helper's offstage list to check, and answer in one line.", { kind: "player" });
  check("live: the sandbox DM answered", r.ok, r.why);
  const recs = lines().slice(before).map((l) => { try { return JSON.parse(l); } catch (e) { return {}; } }).filter((x) => x.mode === "tutorial");
  const brought = recs.filter((x) => (x.macros ?? {})["DM Helper/offstage"]).flatMap((x) => x.parts_brought ?? []);
  const macros = recs.reduce((o, x) => Object.assign(o, x.macros ?? {}), {});
  say(`INFO live: macros called ${JSON.stringify(macros)}, parts brought ${JSON.stringify(brought)}`);
  check("live: no stand-in's part on the live turn's usage line", !recs.flatMap((x) => x.parts_brought ?? []).some((f) => used.has(f) && f !== "guide/helper/offstage.md"),
    JSON.stringify(recs.flatMap((x) => x.parts_brought ?? [])));
  check("live: the DM's own offstage call brought guide/helper/offstage.md with its answer", brought.includes("guide/helper/offstage.md"),
    macros["DM Helper/offstage"] ? "called, but nothing brought" : "the DM did not call DM Helper offstage");
  say(`INFO live answer: ${r.text.slice(0, 300)}`);
}
say(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
