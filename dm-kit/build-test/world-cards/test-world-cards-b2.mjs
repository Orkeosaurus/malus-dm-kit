// World cards Build 2: the PC step (issue #114, brief project-files/briefs/world-cards.md, "Build 2, the PC step").
// Run from the clone's top folder, with no player in the game, after the bridge runs the pushed bridge.py
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and Dustin's Gamemaster window, if it is in, runs the pushed
// narrator module (node tools/reload-gm.mjs --if-stale):
//   node dm-kit/build-test/world-cards/test-world-cards-b2.mjs        about 4 real sandbox DM turns (2 quiet)
// 0. Foundry and the bridge run this build (GET /known and GET /tone answer).
// 1. Seeds two sandbox cards (slugs wc2-*): a lore card the party knows, with a marked word in its Said, Truth and
//    Secrets, and a thing card it does not know. GET /known: only the known card, only its "Players know".
// 2. "What we know (Sandbox)" in a player login's own window (headless Edge): the known card is there, the marked word
//    and the unknown card are nowhere in any journal the player can open. That window has no Tone button (but the owner's seat, #168).
// 3. The campaign log's move: "Places" holds no entry and points to the cards; "Rulings and improvised facts" points
//    to the cards (lines the DM filed there tonight wait for the after-session fold: INFO); Frohnbach is a place card.
// 4. How they talk: every sandbox NPC card with sample lines has `Says: "<first line>"` in its summary (npc_cards.py).
// 5. The Tone line (the sandbox's): refused from the Claude login and over the relay; set as the table's Gamemaster
//    (what the Tone button posts); the player's window shows nothing of it; the next story prompt ends with it (GET
//    /tone: what the last prompt of each sort carried); POST /refresh: the handover prompt does not carry it, the
//    fresh start does; the fight desk's, if a desk turn ran, does not (a fight is not played here: the unit test
//    test_fight_desk.ToneNeverAtTheDesk covers it); Check Malus's "Tone line" row shows it; cleared, the next story
//    prompt does not carry it and the row is gone. A Tone Dustin had set for the sandbox is put back at the end.
// At the end the two seeded cards move to panel\logs\world-cards-b2-test-<stamp>\ (never deleted) and the journal
// loses the known one again. Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  KIT, PANEL, MODE, sleep, pass, fail, info, check, done, get, post, play, nextRefresh, preflight, cast, activate,
} from "../fresh-conversation/lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9347;
const WORLD = path.join(KIT, "sandbox", "world");
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const ASIDE = path.join(PANEL, "logs", `world-cards-b2-test-${STAMP}`);
const MARK = `quillwort${STAMP.replace("-", "")}`;            // never to be seen by a player
const LORE = "The Gallows Oak", THING = "The Sealed Crate";
const KNOWN_TEXT = "An old oak by the ford where a gallows once stood. Folk say a hanged man's coin is buried under it.";
const TONE_TEXT = `Bleak and rain-soaked; the hub is afraid of the river (build test ${STAMP})`;
const PY = (() => { try { return JSON.parse(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8")).python; } catch { return null; } })();
const py = (code) => JSON.parse(execFileSync(PY && fs.existsSync(PY) ? PY : "python", ["-c",
  `import json, sys; sys.path.insert(0, sys.argv[1]); ${code}`, PANEL], { encoding: "utf8", timeout: 60000 }).trim());

// ---------- 1. the two seeded cards ----------
const SEED = {
  "wc2-gallows-oak": `---
name: ${LORE}
kind: lore
aliases: [gallows oak]
words: []
place:
scene: []
tied: []
status: open
known: true
source: improvised (world cards Build 2 test, run ${STAMP})
about: The old gallows oak by the ford, and the coin under it
---
## What it is
- An oak by the ford where the old gallows stood

## Said
- A hanged man's coin is buried under it; the word is ${MARK}

## Truth
- There is no coin: the ${MARK} grows there, a herb the hedge folk cut at midnight

## Secrets
- The herb-cutters meet under it; their sign is ${MARK}

## Players know
${KNOWN_TEXT}
`,
  "wc2-sealed-crate": `---
name: ${THING}
kind: thing
aliases: []
words: []
place:
scene: []
tied: []
status: in the inn's store room
known: false
source: improvised (world cards Build 2 test, run ${STAMP})
about: A sealed crate nobody has opened
---
## What it is
- A crate sealed with pitch in the inn's store room

## Players know
A sealed crate in the store room (this card is not known: it must not show).
`,
};
const moveAside = () => {
  const moved = [];
  for (const s of Object.keys(SEED)) {
    const from = path.join(WORLD, `${s}.md`);
    if (!fs.existsSync(from)) continue;
    fs.mkdirSync(ASIDE, { recursive: true });
    fs.renameSync(from, path.join(ASIDE, `${s}.md`));
    moved.push(s);
  }
  return moved;
};
const old = fs.existsSync(WORLD) ? fs.readdirSync(WORLD).filter((x) => /^wc2-.*\.md$/.test(x)) : [];
for (const x of old) { fs.mkdirSync(ASIDE, { recursive: true }); fs.renameSync(path.join(WORLD, x), path.join(ASIDE, `earlier-${x}`)); }
if (old.length) info(`an earlier run's test cards moved aside first: ${old.join(", ")}`);
fs.mkdirSync(WORLD, { recursive: true });
for (const [slug, text] of Object.entries(SEED)) fs.writeFileSync(path.join(WORLD, `${slug}.md`), text, "utf8");
pass("1. two test cards seeded in sandbox\\world\\ (wc2-gallows-oak known, wc2-sealed-crate not)");

let restore = async () => {};
let child = null, dir = null, P = null;
async function closePlayer() {
  if (!child) return;
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child.kill(); } catch {}
  child = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const finish = async () => {
  await closePlayer();
  const moved = moveAside();
  info(`the two test cards were moved aside to ${ASIDE} (${moved.length} moved)`);
  await restore();
  done();
};

// ---------- 0. the bridge and the table ----------
let k0, t0;
try { [k0, t0] = await Promise.all([get(`/known?mode=${MODE}`), get(`/tone?mode=${MODE}`)]); }
catch (e) { k0 = { error: String(e?.message ?? e) }; }
if (!k0?.ok || !Array.isArray(k0.groups) || t0?.max !== 150) {
  fail("0. the bridge runs this build (GET /known and GET /tone answer): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", { k0, t0 });
  await finish();
}
pass("0. the bridge runs this build (GET /known and GET /tone answer)");
const { f, table } = await preflight();
const { a: A, b: B } = cast(table);
const viewer = B ?? A;
if (!A || !viewer) { fail("0. a player login owns a PC (one plays, one looks)", table.party); await finish(); }
const tableGM = await f.ev(`game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? null`);
const GM = tableGM ?? "Dustin";
const [GM_ID, CLAUDE_ID] = await f.ev(`[game.users.find((u) => u.isGM && u.name !== "Claude")?.id ?? null, game.user.id]`);   // the bridge asks by id (#168)
info(`the table's window: ${tableGM ?? "this hidden Claude login (no Gamemaster window is in)"}; the line is played as ${A.pc} (${A.user}); ${viewer.user}'s login looks`);
const was = table.active;
restore = async () => { if (was) { await activate(f, was.id); info(`the table is back on "${was.name}"`); } };
if (!table.active?.sandbox && table.hub) {
  info("bringing the table to the sandbox hub for the test");
  await activate(f, table.hub);
  await sleep(20000);
}

// ---------- 1. GET /known ----------
const k1 = await get(`/known?mode=${MODE}`);
const entries = (k1.groups ?? []).flatMap((g) => g.entries.map((e) => ({ group: g.name, ...e })));
const oak = entries.find((e) => e.name === LORE);
check(oak?.group === "Lore" && oak.text.includes("hanged man's coin"), "1. GET /known has the known card in Lore, with its Players know", entries);
check(!JSON.stringify(k1).includes(MARK), "1. GET /known carries nothing of Said, Truth or Secrets (the marked word)", k1);
check(!entries.some((e) => e.name === THING), "1. GET /known leaves out the card the party does not know", entries.map((e) => e.name));

// ---------- 2. the journal, in a player's window ----------
const JOURNAL = `(() => { const j = game.journal.find((e) => e.getFlag("world", "malusKnownSandbox"));
  return j ? { name: j.name, folder: j.folder?.name ?? null, observer: j.ownership?.default, pages: j.pages.contents.map((p) => ({ name: p.name, text: p.text?.content ?? "" })) } : null; })()`;
const synced = async (want) => {
  if (!tableGM) {                                     // this login is the table's window: it writes the journal
    if (!(await f.ev("!!globalThis.MalusKnown"))) {
      fail("2. this login runs known.js (reload it: the module was pushed after it started)");
      return null;
    }
    await f.ev("globalThis.MalusKnown.sync()", 60000);
  }
  for (const end = Date.now() + 45000; Date.now() < end; await sleep(3000)) {
    const j = await f.ev(JOURNAL);
    if (want(j)) return j;
  }
  return f.ev(JOURNAL);
};
const j1 = await synced((j) => j?.pages.some((p) => p.text.includes(LORE)));
check(j1?.pages.some((p) => p.name === "Lore" && p.text.includes(LORE) && p.text.includes("hanged man")),
  `2. "What we know (Sandbox)" has the known card on its Lore page (written by ${tableGM ?? "this login"})`, j1 ?? "no journal: a Gamemaster window open since before the push needs reload-gm.mjs --if-stale");
check(j1?.folder === "Sandbox handouts" && j1?.observer === 2, "2. it is in Sandbox handouts, every player may read it", j1 && { folder: j1.folder, observer: j1.observer });

// the Tone is set before the player looks, so the player's window can show it is nowhere there
const before = t0.tone;
if (before) info(`a sandbox Tone was set (${JSON.stringify(before)}): it is put back at the end`);
const r1 = await post("/tone", { mode: MODE, text: TONE_TEXT, user: "Claude", user_id: CLAUDE_ID });
check(!r1.ok, "5. the Claude login cannot set the Tone", r1);
const r2 = await post("/tone", { mode: MODE, text: TONE_TEXT, user: GM, user_id: GM_ID, via: "relay" });
check(!r2.ok, "5. a Tone sent over the players' relay is refused", r2);
const r3 = await post("/tone", { mode: MODE, text: TONE_TEXT, user: GM, user_id: GM_ID });
check(r3.ok && r3.tone?.text === TONE_TEXT, `5. the Tone is set as ${GM}'s Gamemaster window sets it`, r3);
const prevRestore = restore;
restore = async () => {
  const back = before ? await post("/tone", { mode: MODE, text: before.text, user: before.by || GM, user_id: GM_ID })
    : await post("/tone", { mode: MODE, clear: true, user: GM, user_id: GM_ID });
  info(before ? `the sandbox's own Tone is back: ${back.ok} (its "since" is now; it was ${before.since})` : "no Tone left set");
  await prevRestore();
};

const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-wc2-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!document.querySelector('#malus-dm')", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game with the DM panel within 90 s");
  await sleep(5000);
}
try {
  await openPlayer(viewer.user);
  const seen = await pv(`(() => {
    const journals = game.journal.filter((j) => j.testUserPermission(game.user, "OBSERVER"));
    const all = journals.map((j) => j.name + " " + j.pages.contents.map((p) => p.name + " " + (p.text?.content ?? "")).join(" ")).join("\\n");
    const j = game.journal.find((e) => e.getFlag("world", "malusKnownSandbox"));
    return { gm: game.user.isGM, mine: j ? j.testUserPermission(game.user, "OBSERVER") : null,
      lore: j ? j.pages.contents.some((p) => (p.text?.content ?? "").includes(${JSON.stringify(LORE)})) : false,
      all, page: document.body.innerText, chat: game.messages.contents.map((m) => m.content).join(" "),
      button: [...document.querySelectorAll(".mdm-tonebtn")].some((b) => !b.hidden) };
  })()`, 60000);
  check(!seen.gm && seen.mine === true && seen.lore, `2. ${viewer.user}'s own window opens "What we know (Sandbox)" and finds the known card`, { gm: seen.gm, mine: seen.mine, lore: seen.lore });
  check(!seen.all.includes(MARK), `2. the marked word (Said, Truth, Secrets) is in no journal ${viewer.user} can open`);
  check(!seen.all.includes(THING), `2. the card the party does not know is in no journal ${viewer.user} can open`);
  // the owner's seat has it while no Gamemaster window is in (#168)
  const seat = !tableGM && await f.ev(`MalusPractice.ownSeat(game.users.find((u) => u.name === ${JSON.stringify(viewer.user)})?.id)`);
  check(seen.button === seat, `5. ${viewer.user}'s window has ${seat ? "the" : "no"} Tone button`);
  check(![seen.page, seen.chat, seen.all].some((t) => t.includes("Tone, from Dustin") || t.includes(TONE_TEXT)),
    `5. ${viewer.user}'s window shows nothing of the Tone (page, chat, journals)`);
} catch (e) {
  fail("2. a player's window opened", String(e?.message ?? e));
}
await closePlayer();

// ---------- 3. the campaign log's move ----------
const logText = fs.readFileSync(path.join(KIT, "campaign-log.md"), "utf8").replace(/\r\n/g, "\n");
const section = (h) => { const m = logText.match(new RegExp(`^## ${h}\\n([\\s\\S]*?)(?=^## )`, "m")); return m ? m[1] : null; };
const places = section("Places"), rulings = section("Rulings and improvised facts");
check(places !== null && !/^- /m.test(places) && /world cards/i.test(places), `3. "Places" holds no entry and points to the world cards`, places);
check(rulings !== null && /world cards/i.test(rulings), `3. "Rulings and improvised facts" points to the cards`, rulings);
const waiting = (rulings ?? "").split("\n").filter((l) => /^- /.test(l));
if (waiting.length) info(`3. ${waiting.length} line(s) wait under "Rulings and improvised facts" for the after-session fold`);
const froh = py("import os, world_cards as WC; c = WC.load(os.path.join(sys.argv[1], '..', 'world')); print(json.dumps({k: (v['kind'], v['status']) for k, v in c.items()}))");
check(froh.frohnbach?.[0] === "place", "3. Frohnbach, the log's one place, is a place card (world\\frohnbach.md)", froh);

// ---------- 4. How they talk ----------
const talk = py("import os, npc_cards as N; cards = N.load(os.path.join(sys.argv[1], '..', 'sandbox', 'npcs')); "
  + "print(json.dumps([{'slug': s, 'says': N.says(c), 'in': (('Says: \"' + N.says(c)[:40]) in N.summary(c)) if N.says(c) else None} for s, c in cards.items()]))");
const lines = talk.filter((t) => t.says);
check(lines.length >= 1 && lines.every((t) => t.in), `4. every sandbox NPC card with sample lines carries "Says:" in its summary (${lines.map((t) => t.slug).join(", ")})`, talk);

// ---------- 5. the Tone on the prompts ----------
const tone = () => get(`/tone?mode=${MODE}`);
const tPlay = Date.now() / 1000;
const p1 = await play("I ask the smith at the gate whether he can mend a broken buckle before nightfall.", { who: A.pc, user: A.user });
check(p1.ok, "5. a story turn answered", p1.why);
let g = await tone();
check(g.seen?.story?.t >= tPlay - 1 && g.seen.story.tone === true, "5. the next story prompt ended with the Tone line", g.seen);
const tAsk = Date.now() / 1000;
const asked = await post("/refresh", { mode: MODE, keep: 2 });
check(asked.ok, "5. POST /refresh is taken", asked);
const rec = await nextRefresh(tAsk);
check(rec?.ok, "5. the refresh went through", rec);
g = await tone();
check(g.seen?.handover?.t >= tAsk - 1 && g.seen.handover.tone === false, "5. the handover prompt did not carry it", g.seen?.handover);
check(g.seen?.startup?.t >= tAsk - 1 && g.seen.startup.tone === true, "5. the fresh start's prompt ended with it", g.seen?.startup);
if (g.seen?.desk) check(g.seen.desk.tone === false, "5. the fight desk's last prompt did not carry it", g.seen.desk);
else info("5. no fight desk turn ran since the bridge started: the unit test test_fight_desk.ToneNeverAtTheDesk covers it");
const row = py("import check_malus as cm; print(json.dumps(cm.check_tone(cm.load_config(), {})))");
check(row?.name === "Tone line" && row.detail.includes("Sandbox: Tone set since") && row.detail.includes(TONE_TEXT.replace(/\.$/, "")),
  "5. Check Malus's \"Tone line\" row shows it, with its date", row);
const c1 = await post("/tone", { mode: MODE, clear: true, user: GM, user_id: GM_ID });
check(c1.ok && c1.tone === null, "5. cleared", c1);
const tPlay2 = Date.now() / 1000;
const p2 = await play("I thank him and wait by the forge.", { who: A.pc, user: A.user });
check(p2.ok, "5. a story turn answered after the clear", p2.why);
g = await tone();
check(g.seen?.story?.t >= tPlay2 - 1 && g.seen.story.tone === false, "5. the next story prompt did not carry it", g.seen?.story);
const row2 = py("import check_malus as cm; print(json.dumps(cm.check_tone(cm.load_config(), {})))");
if (!before) check(row2 === null, "5. Check Malus has no Tone row once it is cleared", row2);

// ---------- the seeded cards go, and the journal follows ----------
const moved = moveAside();
info(`the two test cards were moved aside to ${ASIDE} (${moved.length} moved)`);
const j2 = await synced((j) => !j || !j.pages.some((p) => p.text.includes(LORE)));
check(!j2?.pages.some((p) => p.text.includes(LORE)), "1. with the card gone, the journal no longer shows it", j2?.pages.map((p) => p.name));
await finish();
