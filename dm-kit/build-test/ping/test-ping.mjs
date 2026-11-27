// The DM's map ping (Dustin 2026-11-26 "add DM can ping", his four answers "recc"): the PC step's real test of the
// "> Do: ping <token, door label or light id>[, pull]" line (panel\do_lines.py, malus-narrator/do.js). Run from the
// clone's top folder with no player in the game, after the deploy, a bridge restart
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and an F5 in every open Foundry window (reload-gm.mjs):
//   node dm-kit/build-test/ping/test-ping.mjs
// Checks: 0 the preflight and the sandbox hub up; 1 a ping on a visible token runs and reaches the hidden Claude login
// as Foundry's own ping (userActivity with ping, the token's middle, on the hub); 2 a door with ", pull" goes as a pull;
// 3 a second ping in one reply is refused, a hidden token is refused, a name on no map fails with the tokens listed, and
// map coordinates are refused by the bridge. Changes nothing but the pings (and the active scene, put back).
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import { MODE, sleep, pass, fail, info, check, done, post, preflight, activate } from "../fresh-conversation/lib.mjs";

const { f, table } = await preflight();
if (!table.hub) { fail("0. a sandbox scene is there to test on", table); done(); }
const before = table.active?.id ?? null;
await activate(f, table.hub);
await sleep(3000);

// What the hub holds, and a listener for pings in the hidden login (a ping from another window comes by the socket;
// one the hidden login makes itself goes through its own canvas.ping, so both are watched)
const S = await f.ev(`(async () => {
  const s = game.scenes.get(${JSON.stringify(table.hub)});
  globalThis.__malusPings = [];
  if (!globalThis.__malusPingHook) {
    globalThis.__malusPingHook = (userId, d) => { if (d && "ping" in d) globalThis.__malusPings.push({ via: "socket", user: game.users.get(userId)?.name, at: d.cursor, ping: d.ping }); };
    game.socket.on("userActivity", globalThis.__malusPingHook);
    const own = canvas.ping.bind(canvas);
    canvas.ping = async (p, o) => { globalThis.__malusPings.push({ via: "own canvas", user: game.user.name, at: p, ping: o }); return own(p, o); };
  }
  const g = s.grid?.size ?? 100;
  const mid = (t) => ({ x: t.x + (t.width ?? 1) * g / 2, y: t.y + (t.height ?? 1) * g / 2 });
  const toks = [...s.tokens];
  const seen = toks.filter((t) => !t.hidden && t.name);
  const unique = seen.filter((t) => toks.filter((u) => u.name === t.name).length === 1);
  const hid = toks.find((t) => t.hidden && toks.filter((u) => u.name === t.name).length === 1);
  const door = [...s.walls].find((w) => w.door === 1);
  return { scene: s.name, id: s.id, canvasOn: canvas.scene?.id, me: game.user.name,
    token: unique[0] ? { name: unique[0].name, mid: mid(unique[0]) } : null,
    other: unique[1]?.name ?? null, hidden: hid?.name ?? null,
    door: door ? { id: door.id, mid: { x: (door.c[0] + door.c[2]) / 2, y: (door.c[1] + door.c[3]) / 2 } } : null };
})()`, 30000);
if (!S || S.error || !S.token) { fail("0. the hub has a visible token with a name of its own", S); done(); }
pass(`0. on "${S.scene}": token "${S.token.name}", door ${S.door?.id ?? "none"}, hidden token ${S.hidden ?? "none"}`);

const run = async (lines) => (await post("/do", { mode: MODE, lines }))?.results ?? [];
const seenPings = () => f.ev("globalThis.__malusPings.splice(0)");
const near = (a, b) => a && b && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

// 1. a plain ping on a token
let r = await run([`> Do: ping ${S.token.name}`]);
check(/^ok/.test(r[0]?.result ?? ""), "1. the ping line ran", r);
await sleep(1500);
let p = await seenPings();
info(`1. pings seen: ${JSON.stringify(p)}`);
check(p.length === 1 && near(p[0].at, S.token.mid) && p[0].ping?.scene === S.id && !p[0].ping?.pull,
  "1. one ping on the token's middle, on the hub, not a pull (Foundry's own userActivity ping)", { p, want: S.token.mid });

// 2. a door, pulled
if (S.door) {
  r = await run([`> Do: ping ${S.door.id}, pull`]);
  check(/^ok/.test(r[0]?.result ?? ""), "2. the door ping with pull ran", r);
  await sleep(2500);
  p = await seenPings();
  check(p.length === 1 && near(p[0].at, S.door.mid) && p[0].ping?.pull === true, "2. the ping is on the door's middle, as a pull", p);
} else info("2. no door on the hub: skipped");

// 3. the refusals
r = await run([`> Do: ping ${S.token.name}`, `> Do: ping ${S.other ?? S.token.name}`]);
check(/^ok/.test(r[0]?.result ?? "") && /^refused: one ping a reply/.test(r[1]?.result ?? ""), "3. a second ping in one reply is refused", r);
if (S.hidden) {
  r = await run([`> Do: ping ${S.hidden}`]);
  check(/^refused: .*hidden/.test(r[0]?.result ?? ""), "3. a hidden token is refused", r);
} else info("3. no hidden token on the hub: that refusal is only in the node tests");
r = await run(["> Do: ping Nobody At All Here"]);
check(/^failed: no token, door or light/.test(r[0]?.result ?? "") && !(S.hidden && r[0].result.includes(S.hidden)),
  "3. a name on no map fails and lists the visible tokens only", r);
r = await run(["> Do: ping 300, 400"]);
check(/coordinates/.test(r[0]?.result ?? ""), "3. map coordinates are refused by the bridge", r);
await sleep(1500);
await seenPings();

if (before && before !== table.hub) await activate(f, before);
done();
