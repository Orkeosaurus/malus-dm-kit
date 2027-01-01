// Scars that show (issue #181): the tool a PC step runs for a character whose picture is to change. How it all goes:
// docs/agents/scar-pictures.md. It drives MalusScars (the narrator module's scars.js) in the hidden Claude login.
// From the clone's top folder:
//   node dm-kit/build-test/scars/scar-pictures.mjs --list
//                          who has a scar, what is owed, which picture they wear. Changes nothing
//   ... --prompt "<who>" [--aid "<words>"]
//                          the text for ChatGPT, off the sheet. --aid: a further picture with an eye patch, a false eye, a
//                          hook. Changes nothing
//   ... --prompt "<who>" --side left|right [--part eye]
//                          the same, and keeps on the character which one was lost, when the sheet does not say; --part when
//                          more than one part waits for its side. Said again, it is put right (world backup first)
//   ... --wear "<who>" --portrait <file> --token <file>
//                          copies the two pictures from anywhere on the PC into the world's assets\characters under new
//                          names (never over another file, never into the repo), backs the world up, and puts them on: the
//                          sheet, its prototype token and every token of theirs on every map
//   ... --undo "<who>"     the picture before it goes back on, everywhere (world backup first)
// --wear, --undo and --side wait until no player is in the game. Exit 0 when it is done, else 1 with a FAIL line.
// No world change file: a picture comes whenever Dustin has drawn one, and which tokens follow, and which old picture goes
// back, is read off the character by the module's own code, which World CLI cannot run.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const IN_WORLD = "worlds/malus/assets/characters";          // as Foundry names it
const KINDS = [".webp", ".png", ".jpg", ".jpeg"], MAX = 20 * 1024 * 1024;
const USE = "use: --list | --prompt \"<who>\" [--side left|right [--part <part>]] [--aid \"<words>\"] | --wear \"<who>\" --portrait <file> --token <file> | --undo \"<who>\"";

// argv -> {op, who, side, part, aid, portrait, token} or {error}
export function parse(argv) {
  const o = {}, ops = [];
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, "");
    if (!argv[i].startsWith("--") || !["list", "prompt", "wear", "undo", "side", "part", "aid", "portrait", "token"].includes(k)) return { error: `"${argv[i]}" is not known here. ${USE}` };
    if (k === "list") { ops.push(k); continue; }
    const v = argv[++i];
    if (!v || v.startsWith("--")) return { error: `--${k} needs a word after it. ${USE}` };
    if (["prompt", "wear", "undo"].includes(k)) { ops.push(k); o.who = v; } else o[k] = v;
  }
  if (ops.length !== 1) return { error: USE };
  [o.op] = ops;
  if (o.side && !["left", "right"].includes(o.side)) return { error: "--side is left or right" };
  if (o.op === "wear" && !(o.portrait && o.token)) return { error: "--wear needs --portrait <file> and --token <file>" };
  return o;
}
// Why this file is no picture to put on, or null.
export function fault(file) {
  if (!KINDS.includes(path.extname(file).toLowerCase())) return `${file} is not a picture Foundry shows (${KINDS.join(", ")})`;
  let s = null;
  try { s = fs.statSync(file); } catch { return `there is no file ${file}`; }
  if (!s.isFile() || !s.size) return `${file} is empty`;
  if (s.size > MAX) return `${file} is ${Math.round(s.size / 1048576)} MB: too big for a token, save it smaller (20 MB at most)`;
  const b = Buffer.alloc(12), fd = fs.openSync(file, "r");
  try { fs.readSync(fd, b, 0, 12, 0); } finally { fs.closeSync(fd); }
  const real = b.readUInt32BE(0) === 0x89504e47 || b.readUInt16BE(0) === 0xffd8 || (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP");
  return real ? null : `${file} does not open as a picture (its first bytes are no PNG, JPEG or WebP)`;
}
// Copies the pictures into dir under names nobody has -> {portrait, token}: the names
export function bring({ who, portrait, token }, dir, at = new Date()) {
  const slug = who.toLowerCase().replace(/\(.*?\)/g, "").trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "character";
  const stamp = at.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15), out = {};
  fs.mkdirSync(dir, { recursive: true });
  for (const [kind, file] of Object.entries({ portrait, token })) {
    out[kind] = `${slug}-${stamp}-${kind}${path.extname(file).toLowerCase()}`;
    fs.copyFileSync(file, path.join(dir, out[kind]), fs.constants.COPYFILE_EXCL);
  }
  return out;
}

async function main(argv) {
  const o = parse(argv);
  if (o.error) { console.log(`FAIL ${o.error}`); process.exit(1); }
  for (const f of o.op === "wear" ? [o.portrait, o.token] : []) { const no = fault(f); if (no) { console.log(`FAIL ${no}`); process.exit(1); } }
  const L = await import("../foundry-automation/lib.mjs");
  const call = (op, ...args) => L.inPage(async ({ op, args }) => (globalThis.MalusScars ? String(await globalThis.MalusScars[op](...args)) : "failed: the hidden login has no MalusScars: run the deploy check, then node dm-kit/panel/claude-login.mjs"), { op, args });
  let said = "";
  if (o.op === "list") said = await call("list");
  else if (o.op === "prompt" && !o.side) said = await call("prompt", o.who, { aid: o.aid ?? "" });
  else {
    await L.table();                     // the Malus world, a Gamemaster login, no player in
    const pc = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
    L.info(`world backup: ${pc.backupWorld().path}`);
    if (o.op === "undo") said = await call("undo", o.who);
    else if (o.op === "prompt") said = await call("prompt", o.who, { side: o.side, part: o.part ?? null, aid: o.aid ?? "" });
    else {
      const names = bring(o, path.join(pc.WORLD, "assets", "characters"));
      L.info(`copied to ${IN_WORLD}: ${names.portrait}, ${names.token}`);
      said = await call("wear", o.who, `${IN_WORLD}/${names.portrait}`, `${IN_WORLD}/${names.token}`);
    }
  }
  if (/^(failed|refused)/.test(said)) L.fail(said); else console.log(said);
  L.finish(o.op);
}
const { runAsMain } = await import(pathToFileURL(path.resolve("tools/run-as-main.mjs")).href);
if (runAsMain(import.meta.url)) await main(process.argv.slice(2));
