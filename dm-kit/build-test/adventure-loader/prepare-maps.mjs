// Adventure loader Build 1 (thread "Build the adventure loader"): prepare a loaded adventure's maps, for the PC step.
// Brief: project-files/briefs/adventure-loader.md, section 3 ("Maps") and "How to check it worked", PC check 3.
//
//   node dm-kit/build-test/adventure-loader/prepare-maps.mjs <pack slug>           what it would do (changes nothing)
//   node dm-kit/build-test/adventure-loader/prepare-maps.mjs <pack slug> --go      prepare them
//   ... --part n     a long book's next part (adventure loader Build 3): only the maps of that part's scenes, so the
//                    places already prepared (and perhaps played on) are left alone
//
// For each call in dm-kit/adventures/<slug>/prepare-maps.json (open, make or build, each with go: false) it runs the
// Scene Maker on the hidden Claude login in the campaign space, then asks `where` for that place, and writes what came
// back to C:\Users\daldr\FoundryMCP\world-change-runs\adventure-loader\<slug>\prepare-maps-result.json: each place's
// answer, its ways in, spots and tokens, and which of the scene's needed features (maps.json "needs") the answer names.
// A need it does not name is for the picture check (the PC step makes one picture per place with
// node tools/world-change.mjs picture "<place>"). Every map the Scene Maker makes keeps its start by itself.
// Why a script and not a world change file: the Scene Maker is a macro, and making a map from the catalogue or from
// scratch is its code (World CLI runs no macro). Moving the made maps into Places/<Title> is a world change file,
// world-changes/<date>-load-<slug>-map-folder.json, run after this. GENERIC: it knows no adventure.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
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
const P = await imp("tools/adventure/pack.mjs");

const slug = process.argv[2];
const GO = process.argv.includes("--go");
const PART = process.argv.includes("--part") ? Number(process.argv[process.argv.indexOf("--part") + 1]) : null;
const say = (s) => console.log(s);
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };
if (!slug || slug.startsWith("--")) stop("name a pack: node dm-kit/build-test/adventure-loader/prepare-maps.mjs <pack slug> [--go]");

const dir = path.join(ROOT, "dm-kit", "adventures", slug);
const pack = P.tryJson(path.join(dir, "pack.json"));
let prepare = P.tryJson(path.join(dir, "prepare-maps.json")) ?? [];
const maps = P.tryJson(path.join(dir, "maps.json")) ?? [];
if (!pack) stop(`no pack at ${dir}`);
if (PART !== null) {
  if (!(pack.parts ?? []).some((x) => x.n === PART && x.loaded)) stop(`--part ${PART} is not a loaded part of ${pack.title}`);
  const parts = P.sceneParts(P.readPack(dir, { npcs: path.join(ROOT, "dm-kit", "npcs") }));
  prepare = prepare.filter((x) => parts.get(x.scene) === PART);
} else if ((pack.parts ?? []).filter((x) => x.loaded).length > 1) stop(`${pack.title} has more than one part loaded: name the new one with --part n (its maps alone)`);
// The scene notes cite the book by line: the DM's copy must be the text the load read (brief section 2, last lines).
const book = path.join(ROOT, "dm-kit", "books", pack.source?.file ?? "");
if (pack.kind === "book") {
  if (!existsSync(book)) say(`NOTE       dm-kit\\books\\${pack.source?.file} is not on this PC: the DM cannot open the book at the notes' lines`);
  else if (P.sha256(readFileSync(book)) !== pack.source?.sha256) stop(`dm-kit\\books\\${pack.source.file} is not the text this pack was loaded from (its hash differs): the notes' line numbers would be off`);
}
if (!prepare.length) { say(`nothing to prepare: ${slug} has no prepare-maps.json entries`); process.exit(0); }
for (const x of prepare) if (x.call?.go !== false || !["open", "make", "build"].includes(x.call?.action)) stop(`prepare-maps.json "${x.place}": every call is open, make or build with go: false (the lint says so too)`);

const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": maps are prepared while nobody plays`);
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);
const sm = (args) => evaluate(page, `(async () => String(await game.macros.getName("Scene Maker").execute({ args: ${JSON.stringify({ space: "campaign", ...args })} })))()`, 300000);

const fold = (s) => P.fold(s).replace(/[^a-z0-9 ]+/g, " ");
const named = (text, need) => {
  const words = fold(need).split(/\s+/).filter((w) => w.length > 3);
  return words.length > 0 && words.every((w) => fold(text).includes(w));
};

const OUT = path.join(pc.RUNS, "adventure-loader", slug, ...(PART === null ? [] : [`part-${String(PART).padStart(2, "0")}`]));
const rows = [];
say(`${GO ? "preparing" : "would prepare"} ${prepare.length} map(s) for ${pack.title}${GO ? "" : " (add --go to do it)"}`);
for (const x of prepare) {
  const need = maps.find((m) => m.scene === x.scene)?.needs ?? [];
  if (!GO) { say(`  ${x.call.action} "${x.call.place}"${x.call.map ? ` from ${x.call.map}` : x.call.kind ? ` (${x.call.kind})` : ""}; needs: ${need.join(", ") || "-"}`); continue; }
  const answer = await sm(x.call);
  const where = await sm({ action: "where", place: x.call.place });
  const found = need.filter((n) => named(`${answer}\n${where}`, n));
  const toPicture = need.filter((n) => !found.includes(n));
  const tokens = (/^Tokens \(yards from top-left\): (.*)$/m.exec(where)?.[1] ?? "").split("; ").filter((t) => t && t !== "none");
  rows.push({ scene: x.scene, place: x.call.place, action: x.call.action, answer, where, needs: need, found, toPicture, tokens });
  say(`${/^(no|nothing|error|refused)/i.test(answer) ? "PROBLEM" : "made   "}    "${x.call.place}": ${answer.split("\n")[0].slice(0, 140)}`);
  say(`           needs named in the answer: ${found.join(", ") || "none"}${toPicture.length ? `; for the picture: ${toPicture.join(", ")}` : ""}`);
  say(`           tokens: ${tokens.join("; ") || "none"}`);
}
if (GO) {
  mkdirSync(OUT, { recursive: true });
  const f = path.join(OUT, "prepare-maps-result.json");
  writeFileSync(f, JSON.stringify({ at: new Date().toISOString(), slug, rows }, null, 1));
  say(`wrote      ${f}`);
  say("next       a picture of each, then the map folder file:");
  for (const r of rows) say(`           node tools/world-change.mjs picture "${r.place}"`);
  const tag = PART === null ? "" : `-part-${String(PART).padStart(2, "0")}`;
  const mf = readdirSync(path.join(ROOT, "world-changes")).filter((n) => n.endsWith(`-load-${slug}${tag}-map-folder.json`)).sort().pop();
  say(mf ? `           node tools/world-change.mjs run world-changes\\${mf}` : `           (no world-changes/<date>-load-${slug}${tag}-map-folder.json yet: build-change.mjs writes it)`);
}
