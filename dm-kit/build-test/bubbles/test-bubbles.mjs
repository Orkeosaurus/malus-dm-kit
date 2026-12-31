// Speech and emote bubbles over the PCs' tokens (thread "Add ready checks and emotes, fix roll claiming", 2026-11-20;
// brief project-files/briefs/ready-check-bubbles-rolls.md part B; code malus-narrator/bubbles.js): the real test in
// Foundry, for the PC step. Run from the clone's top folder, with no player in the game:
//   node dm-kit/build-test/bubbles/test-bubbles.mjs
//   add --reload to let it reload the hidden Claude login while players are in (its Foundry tools drop ~20 s).
// It logs "Dustin (Player)" in from a brand-new headless Edge profile and, in his real page, hands made-up chat
// messages (never posted) to the module's own handler, then reads what his screen shows: a bubble over his PC's
// token (cut to about 150 characters), the emote style, a line at the bottom of the screen for a PC with no token
// on his scene, nothing for an out-of-character line or a whisper, a line in a language his PC does not know never in
// plain words (#185), and nothing with his "Enable Chat Bubbles" off (a setting of that throwaway browser profile
// only). It changes nothing in the world and posts nothing in the chat.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const BUILD = "bubbles 2026-12-31";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9340;
const SETTLE_MS = 8000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const list = (a) => (a?.length ? a.join(", ") : "none");

const STATE = `(() => ({ world: game.world?.id ?? null, self: game.user?.name ?? null,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null,
  build: globalThis.MalusBubbles?.build ?? null, cut: globalThis.MalusBubbles?.cut ?? null,
  say: String((foundry?.canvas?.animation?.ChatBubbles ?? globalThis.ChatBubbles)?.prototype?.say ?? "").slice(0, 160) }))()`;

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

async function reloadClaude() {
  let was = null;
  try { was = await evaluate(found.page, "performance.timeOrigin", 5000); } catch {}
  try { await evaluate(found.page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      const r = await evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      found.page = p.page;
      await sleep(6000);
      return await evaluate(found.page, STATE, 15000);
    } catch {}
  }
  return null;
}

let s = await evaluate(found.page, STATE, 15000);
console.log(`world ${s.world}, this login ${s.self}, players in the game: ${list(s.players)}`);
if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (s.build !== BUILD) {
  if (s.players.length && !process.argv.includes("--reload")) {
    console.log(`FAIL the hidden Claude login still runs an older narrator module, and players are in the game (${list(s.players)}).`
      + "\n     Run again with --reload to reload it now, or after the game.");
    process.exit(1);
  }
  info("the hidden Claude login runs an older narrator module: reloading it");
  s = await reloadClaude();
  if (!s) { console.log("FAIL the hidden Claude login did not come back within 90 s of its reload"); process.exit(1); }
}
check(s.build === BUILD, "1. the hidden Claude login runs the pushed bubbles.js", s.build);
check(s.cut === true, "1. Foundry's ChatBubbles was found, so bubbles are cut to length", s.cut);
info(`1. ChatBubbles.say in this Foundry: ${s.say.replace(/\s+/g, " ")}`);

if (s.players.includes(PLAYER)) fail(`2. ${PLAYER} is logged in already: run this with nobody in the game`);
else await freshPlayer().catch((e) => fail("2. the fresh-browser player check ran", String(e?.message ?? e)));

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function freshPlayer() {
  if (!s.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-bubbles-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  try {
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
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
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(s.playerId)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    const page = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(page, "!!globalThis.game?.ready && !!globalThis.MalusBubbles && !!canvas?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game with a drawn scene within 90 s`);
    await sleep(SETTLE_MS);

    // his PC on this scene (the sandbox copy on a sandbox scene), and a PC with no token here
    const who = await evaluate(page, `(() => {
      const sandbox = !!canvas.scene?.getFlag?.("world", "tutorial");
      const mine = (sandbox ? game.actors.find((a) => a.getFlag("world", "tutorialCopy") && a.isOwner && a.type === "character") : null) ?? game.user.character;
      const pcs = game.actors.filter((a) => a.type === "character" && !!a.getFlag("world", "tutorialCopy") === sandbox && a.hasPlayerOwner);
      // else a PC of the other game (campaign or sandbox): its line is only looked at here, never posted
      const gone = (a) => a.id !== mine?.id && !canvas.tokens.placeables.some((t) => t.actor?.id === a.id);
      const away = pcs.find(gone) ?? game.actors.find((a) => a.type === "character" && a.hasPlayerOwner && gone(a));
      return { scene: canvas.scene?.name, sandbox, mine: mine ? { id: mine.id, name: mine.name, onScene: canvas.tokens.placeables.some((t) => t.actor?.id === mine.id) } : null,
        away: away ? { id: away.id, name: away.name } : null, bubblesOn: game.settings.get("core", "chatBubbles") };
    })()`, 10000);
    info(`2. ${PLAYER} views "${who.scene}"${who.sandbox ? " (sandbox)" : ""}; his PC ${who.mine?.name ?? "none"} ${who.mine?.onScene ? "has a token here" : "has no token here"}; a PC with no token here: ${who.away?.name ?? "none"}; his Enable Chat Bubbles: ${who.bubblesOn}`);
    if (!who.mine) throw new Error(`${PLAYER} plays no PC`);

    const LONG = "I lean across the table and ask the fence, very quietly, whether he has heard anything about a stolen book from the temple in Altdorf, and who might be buying such a thing this side of the river.";
    const fake = (actor, style, content, extra = {}) => JSON.stringify({ style, content, speaker: { actor, alias: null, token: null, scene: null },
      author: { name: PLAYER }, whisper: [], rolls: [], ...extra });
    // `said` is the words to look for: a check that nothing showed looks for them, not at the count, since an
    // earlier bubble can fade out during the wait (the PC step of 2026-11-20 saw a count of -1)
    const run = (msg, said = "") => evaluate(page, `(async () => {
      const before = document.querySelectorAll(".chat-bubble").length;
      const lines = document.querySelectorAll("#malus-lines div").length;
      const did = globalThis.MalusBubbles.handle(${msg});
      await new Promise((r) => setTimeout(r, 1200));
      const bs = [...document.querySelectorAll(".chat-bubble")];
      const ls = [...document.querySelectorAll("#malus-lines div")];
      return { did, bubbles: bs.length - before, text: bs.at(-1)?.innerText ?? null, emote: bs.at(-1)?.classList.contains("emote") ?? null,
        lines: ls.length - lines, line: ls.at(-1)?.innerText ?? null,
        shown: !!${JSON.stringify(said)} && [...bs, ...ls].some((el) => el.innerText.includes(${JSON.stringify(said)})) };
    })()`, 15000);

    if (who.mine.onScene) {
      const a = await run(fake(who.mine.id, 2, "<p>I draw my axe.</p>"));
      check(a.did === "bubble" && a.bubbles >= 1 && /I draw my axe/.test(a.text ?? ""), "2. his PC's line shows as a bubble over his token", a);
      const b = await run(fake(who.mine.id, 2, `<p>${LONG}</p>`));
      check(b.did === "bubble" && !!b.text && b.text.length <= 160 && /…\s*$/.test(b.text), "2. a long line is cut to about 150 characters", { ...b, length: b.text?.length });
      const c = await run(fake(who.mine.id, 3, "<p>shrugs and counts his coins</p>"));
      check(c.did === "bubble" && c.emote === true, "2. an emote (/me) shows in the emote style", c);
    } else info("2. his PC has no token on this scene: the bubble checks were skipped (put his token on the scene to run them)");
    if (who.away) {
      const d = await run(fake(who.away.id, 2, "<p>Over here!</p>"));
      check(d.did === "line" && d.lines >= 1 && /Over here!/.test(d.line ?? ""), `2. ${who.away.name}, with no token on his scene, shows as a line at the bottom`, d);
    } else info("2. every PC has a token on this scene: the bottom-line check was skipped");
    const e = await run(fake(who.mine.id, 1, "<p>brb, getting a drink</p>"), "brb, getting a drink");
    check(e.did === "none" && !e.shown && e.bubbles <= 0 && e.lines <= 0, "2. an out-of-character line shows nothing", e);
    const f = await run(fake(who.mine.id, 2, "<p>psst</p>", { whisper: ["gm"] }), "psst");
    check(f.did === "none" && !f.shown && f.bubbles <= 0 && f.lines <= 0, "2. a whisper shows nothing", f);
    // a line in another language (#185): one Polyglot says he does not know, and one he does
    const tongues = await evaluate(page, `(() => { const pg = game.polyglot; if (!pg) return null;
      const all = Object.keys(pg.provider?.languages ?? {}), known = [...(pg.knownLanguages ?? [])];
      const knows = (l) => { try { return !!pg.isLanguageknownOrUnderstood(l); } catch (e) { return String(e); } };
      return { method: typeof pg.isLanguageknownOrUnderstood, known, foreign: all.find((l) => knows(l) === false) ?? null, own: known.find((l) => knows(l) === true) ?? null }; })()`, 10000);
    info(`2. Polyglot in his window: ${JSON.stringify(tongues)}`);
    check(!!tongues?.foreign && !!tongues?.own && tongues.method === "function", "2. Polyglot answers which languages he knows", tongues);
    if (tongues?.foreign && tongues?.own) {
      const flag = (language) => ({ flags: { polyglot: { language } } });
      for (const [who2, did] of [[who.mine.onScene ? who.mine : null, "bubble"], [who.away, "line"]]) {
        if (!who2) continue;
        const h = await run(fake(who2.id, 2, "<p>The gold is under the third barrel.</p>", flag(tongues.foreign)), "third barrel");
        check(h.did === did && !h.shown && /language you don't know/.test((did === "line" ? h.line : h.text) ?? ""), `2. a ${did} in ${tongues.foreign}, which he does not know, does not say it`, h);
        const k = await run(fake(who2.id, 2, "<p>The ale is on the second shelf.</p>", flag(tongues.own)), "second shelf");
        check(k.did === did && k.shown, `2. a ${did} in ${tongues.own}, which he knows, shows the words`, k);
      }
      // the bubble Foundry draws by itself for a message that names its token, long enough to be cut: the message is put
      // in this throwaway window's own list only (never sent), and the bubble asked for with its text, as Foundry does
      if (who.mine.onScene) {
        const c = await evaluate(page, `(async () => {
          const tok = canvas.tokens.placeables.find((t) => t.actor?.id === ${JSON.stringify(who.mine.id)});
          const content = "<p>The gold is under the third barrel. " + "And there is more to say of it. ".repeat(8) + "</p>";
          const id = "malusBubbleTest0";
          const m = new CONFIG.ChatMessage.documentClass({ _id: id, style: 2, content, author: game.user.id, speaker: { actor: tok.actor.id, token: tok.id, scene: canvas.scene.id, alias: tok.name },
            flags: { polyglot: { language: ${JSON.stringify(tongues.foreign)} } } });
          game.messages.set(id, m);
          try {
            canvas.hud.bubbles.say(tok, m.content, { cssClasses: [] });
            await new Promise((r) => setTimeout(r, 1500));
            return { bubbles: [...document.querySelectorAll(".chat-bubble")].map((b) => b.innerText) };
          } finally { game.messages.delete(id); }
        })()`, 20000).catch((e) => ({ error: String(e?.message ?? e), bubbles: [] }));
        // Polyglot (2.10.4) has a bubble class of its own, which scrambles the words before our code gets them: scrambled
        // letters, as the chat shows, are right too (PC step 2026-12-31). Only the words themselves are a fault.
        check(!c.error && c.bubbles.length > 0 && !c.bubbles.some((t) => /barrel|more to say/i.test(t)), "2. Foundry's own bubble for a long line in a language he does not know does not say it", c);
        info(`2. that bubble shows ${c.bubbles.some((t) => /language you don't know/.test(t)) ? "our notice" : "Polyglot's scrambled letters"}`);
      }
    }
    await evaluate(page, `game.settings.set("core", "chatBubbles", false)`, 10000);
    const g = await run(fake(who.mine.id, 2, "<p>I sheathe my axe.</p>"), "I sheathe my axe");
    check(g.did === "off" && !g.shown && g.bubbles <= 0 && g.lines <= 0, "2. with his Enable Chat Bubbles off he sees nothing", g);
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("the headless player browser is closed and its profile folder deleted"); }
    catch { info(`the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}
