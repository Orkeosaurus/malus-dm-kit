// Practice players (issue #100 Build 1; brief project-files/briefs/practice-players.md, section 2): make the three
// practice logins once, in the PC step. Run from the clone's top folder with Foundry running and no player in:
//
//   node tools/practice-logins.mjs           make the ones missing (a world backup first), then check all three
//   node tools/practice-logins.mjs --check   only check: they exist, role Player, flag world.practice, own nothing
//
// Why a script on the hidden Claude login and not a World CLI change file: a user is not a document World CLI
// changes (docs/agents/world-change.md lists actors, items, journals, scenes, folders, ownership), and the password
// must be set through Foundry so it is stored hashed.
// The names come from dm-kit/panel/practice-config.json "logins". One random password for all three is written only to
// J:\Malus\MalusPractice\logins.json, outside the clone and AppData; it is never printed. An existing file keeps its
// password (a login made before keeps working). It deletes nothing.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder"); process.exit(1); });

const CHECK = process.argv.includes("--check");
const cfg = JSON.parse(fs.readFileSync(path.resolve("dm-kit/panel/practice-config.json"), "utf8"));
const NAMES = cfg.logins;
// The logins file lives in J:\Malus\MalusPractice (off C: since 2026-12-25), not under AppData: the Claude desktop app is a packaged app,
// and Windows hands its processes a private copy of AppData, so a file made from inside the app is unseen by a bridge
// started outside it (PC step pass 6). Older copies are still found: the plain AppData one, then the app's own.
const LOGINS_HOME = "J:\\Malus\\MalusPractice\\logins.json";
function loginsFile() {
  const local = process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
  const seen = [LOGINS_HOME, path.join(os.homedir(), "MalusPractice", "logins.json"), path.join(local, "MalusPractice", "logins.json")];
  try { for (const p of fs.readdirSync(path.join(local, "Packages")).filter((d) => /^Claude_/i.test(d)))
    seen.push(path.join(local, "Packages", p, "LocalCache", "Local", "MalusPractice", "logins.json")); } catch {}
  return seen.find((f) => fs.existsSync(f)) ?? LOGINS_HOME;
}
const FILE = LOGINS_HOME, DIR = path.dirname(FILE);
// A copy found only in an older place is copied here once, so every bridge sees it; the password stays the same.
const OLD = loginsFile();
if (OLD !== FILE && !fs.existsSync(FILE)) {
  fs.mkdirSync(DIR, { recursive: true }); fs.copyFileSync(OLD, FILE);
  console.log(`INFO the logins file was copied from ${OLD} to ${FILE} (outside AppData, seen by every process)`);
}
let fails = 0;
const say = (ok, what, got) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${!ok && got !== undefined ? `\n     got: ${JSON.stringify(got)}` : ""}`); };

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const run = (fn, ...args) => evaluate(found.page, `(${fn})(...${JSON.stringify(args)})`, 60000);

function readFn(names) {
  return {
    players: game.users.filter((u) => u.active && !u.isGM && !u.getFlag("world", "practice")).map((u) => u.name),
    users: names.map((n) => { const u = game.users.getName(n); return u ? { id: u.id, name: u.name, role: u.role, practice: !!u.getFlag("world", "practice"),
      character: u.character?.id ?? null } : { name: n, missing: true }; }),
  };
}
function ownsFn(names) {
  const ids = new Set(names.map((n) => game.users.getName(n)?.id).filter(Boolean));
  const out = [];
  for (const c of [game.actors, game.journal, game.items, game.scenes, game.macros, game.playlists, game.tables, game.cards])
    for (const d of c ?? []) {
      for (const [uid, lvl] of Object.entries(d.ownership ?? {})) if (ids.has(uid) && lvl > 0) out.push(`${d.documentName} ${d.name}`);
      for (const pg of d.pages ?? []) for (const [uid, lvl] of Object.entries(pg.ownership ?? {})) if (ids.has(uid) && lvl > 0) out.push(`page ${d.name}/${pg.name}`);
    }
  return out;
}
async function makeFn(names, password) {
  const made = [];
  for (const n of names) {
    let u = game.users.getName(n);
    if (!u) { u = await User.create({ name: n, role: CONST.USER_ROLES.PLAYER, password, flags: { world: { practice: true } } }); made.push(n); }
    else await u.update({ password, role: CONST.USER_ROLES.PLAYER, "flags.world.practice": true });
  }
  return made;
}

const before = await run(readFn, NAMES);
if (before.players.length) { console.log(`FAIL a player is in the game (${before.players.join(", ")}): run this with nobody in`); process.exit(1); }

if (!CHECK) {
  const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
  const b = backupWorld();
  console.log(`INFO world backed up: ${b.path} (${b.files} files)`);
  let secret = null;
  try { secret = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}
  if (!secret?.password) {
    secret = { about: "The practice logins' password (issue #100). Never copy it into the repo, a log or a thread.",
      password: crypto.randomBytes(18).toString("base64url") };
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(secret, null, 1));
    console.log(`INFO a new password was written to ${FILE}`);
  }
  const made = await run(makeFn, NAMES, secret.password);
  console.log(`INFO made: ${made.length ? made.join(", ") : "none (all three were there; password and flag set again)"}`);
}

const s = await run(readFn, NAMES);
for (const u of s.users) {
  say(!u.missing, `${u.name} exists`);
  if (u.missing) continue;
  say(u.role === 1, `${u.name} is role Player`, u.role);
  say(u.practice, `${u.name} has the flag world.practice`);
  say(!u.character, `${u.name} has no character between nights`, u.character);
}
const owns = await run(ownsFn, NAMES);
say(owns.length === 0, "the practice logins own nothing", owns);
const repo = path.resolve(".");
say(fs.existsSync(FILE) && !path.resolve(FILE).toLowerCase().startsWith(repo.toLowerCase()), `the password file is outside the clone (${FILE})`);
console.log(fails ? `${fails} check(s) FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
