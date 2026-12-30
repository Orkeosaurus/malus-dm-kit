// The link between Foundry and the DM's tools that drops by itself (issue #173 part 5, found on the PC 2026-12-30).
// The Foundry MCP module pings its server every `heartbeatInterval` seconds (its own world setting, 30 by default) and closes
// the link when the last answer is more than twice that old. A browser lets a covered window's timers run once a minute, so
// at 30 a covered Gamemaster window looks once in 60 seconds against a limit of 60: it cut its own link every few minutes,
// in the middle of a DM's tool call when one was running. At 45 it still looks once a minute, against a limit of 90. Not 60:
// a timer due a hair past the minute waits for the next one, 120 against 120.
// World CLI changes sheets, items, scenes and the like, no settings: hence the hidden Claude login.
//   node dm-kit/build-test/fight-slips/link-heartbeat.mjs              look: the setting, and each Gamemaster link that dropped
//   node dm-kit/build-test/fight-slips/link-heartbeat.mjs --set 45     a world backup, then the setting (any player in: refused)
// It counts from the next time a link opens: a covered Gamemaster window's own next drop is enough. 30 puts it back.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const at = process.argv.indexOf("--set"), SET = at > 0 ? Number(process.argv[at + 1]) : null;
const NS = "ninjos-foundry-mcp", KEY = "heartbeatInterval";
const LOG = path.join(process.env.LOCALAPPDATA ?? "", "FoundryMCPServer", "logs", "backend.log");
const HOURS = 24;
let failed = false;
const say = (ok, what, got) => { failed ||= !ok; console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `: ${JSON.stringify(got)}`}`); };

// the log's links: [{conn, user, up, down (ms; null while it stands)}]. A connection's number starts again with the server
export function linksOf(text) {
  const out = [], open = new Map();
  for (const l of String(text ?? "").split(/\r?\n/)) {
    const t = Date.parse(l.slice(0, 24)), conn = /"connection":"([^"]+)"/.exec(l)?.[1];
    if (!Number.isFinite(t) || !conn) continue;
    if (l.includes("Foundry connected")) { const x = { conn, user: null, up: t, down: null }; out.push(x); open.set(conn, x); }
    else if (l.includes("Module introduced itself") && open.has(conn)) open.get(conn).user = /"userName":"([^"]*)"/.exec(l)?.[1] ?? null;
    else if (l.includes("Foundry disconnected") && open.has(conn)) { open.get(conn).down = t; open.delete(conn); }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
  const { page, why } = await findGamePage();
  if (!page) { console.log(`FAIL ${why}`); process.exit(1); }
  const read = () => evaluate(page, `(() => ({ world: game.world.id, players: game.users.filter((u) => u.active && !u.isGM).length, value: game.settings.get("${NS}", "${KEY}") }))()`, 15000);
  const was = await read();
  console.log(`INFO ${NS}.${KEY} is ${was.value}: a link is closed when its last answer is more than ${2 * was.value} seconds old`);
  if (SET !== null) {
    if (!(SET >= 5 && SET <= 300 && SET % 5 === 0)) { console.log("FAIL --set takes 5 to 300, in steps of 5"); process.exit(1); }
    if (was.world !== "malus" || was.players) { console.log(`FAIL not now: world ${was.world}, ${was.players} player(s) in the game`); process.exit(1); }
    const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
    say(!!bk?.path, "the world is backed up", bk);
    if (failed) process.exit(1);
    await evaluate(page, `game.settings.set("${NS}", "${KEY}", ${SET})`, 15000);
    const now = await read();
    say(now.value === SET, `${KEY} ${was.value} -> ${SET}`, now);
  }
  const since = Date.now() - HOURS * 3600e3;
  const links = fs.existsSync(LOG) ? linksOf(fs.readFileSync(LOG, "utf8")).filter((x) => (x.down ?? Date.now()) > since) : null;
  if (!links) console.log(`INFO no log at ${LOG}`);
  else for (const x of links.filter((l) => l.user === "Gamemaster")) {
    const s = Math.round(((x.down ?? Date.now()) - x.up) / 1000), clock = (ms) => new Date(ms).toLocaleTimeString("en-US");
    console.log(`INFO Gamemaster ${x.conn}: ${clock(x.up)} to ${x.down ? `${clock(x.down)}, dropped` : "now, standing"} after ${Math.floor(s / 60)} min ${s % 60} s`);
  }
  process.exit(failed ? 1 : 0);
}
