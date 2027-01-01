// Corruption whispers (issue #187, brief project-files/briefs/corruption-whispers.md, "How to check it worked"): the real test
// in Foundry, for the PC step. Run from the clone's top folder with no player in the game, after the push is in, every
// Gamemaster window reloaded (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/dark-voice/test-dark-voice.mjs            all checks, then the clean-up and the sandbox reset
//   node dm-kit/build-test/dark-voice/test-dark-voice.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/dark-voice/test-dark-voice.mjs --no-dm    without the real DM turns of check 5
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge, and a
// sandbox copy whose player login has no password (logged in from a headless Edge: ../player-window.mjs).
// In the sandbox only: one player's copy is put at half of what it can bear, and put back at the end. Check 5 is two or three real
// DM turns: the first after a login asks the player's private catch-up, and the voice waits for the next (two asks at most). The other whispers are planted replies (POST /rule-zero {plant}),
// taken to the table by the DM's own road with no DM turn. It prints the sandbox DM's own whisper, to be read as it is.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "../../voice/foundry-module/malus-narrator/dark-voice.js"), "utf8"))[1];
const KEEP = process.argv.includes("--keep"), NO_DM = process.argv.includes("--no-dm");
const BRIDGE = "http://127.0.0.1:30777", LOGS = "B:\\Malus\\FoundryVTT\\Data\\malus-log";
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const post = async (p, body) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) })).json();
const dark = (op, more = {}) => post("/dark-voice", { mode: "tutorial", op, ...more });
const waitFor = async (fn, ms = 20000, step = 700) => { let v; for (const end = Date.now() + ms; Date.now() < end;) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); } return v; };
const dm = async () => { const s = await (await fetch(`${BRIDGE}/state?mode=tutorial&since=999999`, { signal: AbortSignal.timeout(10000) })).json(); return { busy: !!s.busy, count: s.count }; };
const quiet = (ms = 240000) => waitFor(async () => { if ((await dm()).busy) return false; await sleep(2500); return !(await dm()).busy; }, ms, 2000);

// ---------- 0. the table, this build, the player's window ----------
const { prevScene } = await ready();
if (await ev("globalThis.MalusDarkVoice?.build ?? null") !== BUILD) { info("reloading this login"); await reloadClaude(); await inPage(install); }
const here = await ev("globalThis.MalusDarkVoice?.build ?? null");
check(here === BUILD, `0. this login runs ${BUILD}`, here);
const st0 = await dark("state").catch((e) => ({ error: e.message }));
check(st0.ok === true, "0. the bridge knows /dark-voice (restarted since the push)", st0);
if (here !== BUILD || !st0.ok) finish();
const before = await campaign();
const setup = await setupFight({ tracker: false });
if (setup.error || !setup.pc.player) { fail("set-up", setup.error ?? "the copy has no player login"); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, NAME = C.name.replace(/\s*\(Tutorial\)$/, ""), FIRST = NAME.split(/\s+/)[0], KEY = FIRST.toLowerCase();
await inPage(async (id) => { await window.__ft.hub().tokens.get(id)?.update({ hidden: true }); return true; }, setup.foe.token);   // no foe beside it: a quiet moment
const sheet = () => inPage((id) => { const a = game.actors.get(id), c = a.system.status.corruption; return { value: c.value, max: c.max, bargain: a.getFlag("world", "darkBargain") ?? null }; }, C.id);
const set = (v) => inPage(async ({ id, v }) => { await game.actors.get(id).update({ "system.status.corruption.value": v }, { skipCorruption: true }); return true; }, { id: C.id, v });
const wasOff = await inPage((n) => !!game.users.getName(n)?.getFlag("world", "noDarkVoice"), C.player);      // their own switch, put back at the end
const was = await sheet(), HALF = Math.ceil(was.max / 2);
info(`the copy: ${C.name}, played by ${C.player}; it can bear ${was.max}, so half is ${HALF}`);
const P = playerWindow({ port: 9364, ready: "!!globalThis.MalusDarkVoice" });
// the voices in this copy's player's chat since t0, as their own window draws them
const seen = (t0) => P.run(async (t0) => { const out = [];
  for (const m of game.messages.filter((m) => Number(m.timestamp) >= t0 && m.getFlag("world", "malusWhisper")?.voice)) {
    const el = document.querySelector(`[data-message-id="${m.id}"]`), who = el?.querySelector(".message-sender"), f = m.getFlag("world", "malusWhisper");
    out.push({ id: m.id, f, to: m.whisper.map((u) => game.users.get(u)?.name), words: [...(el?.querySelectorAll(".mdm-voice-card > p") ?? [])].map((p) => p.textContent).join(" "),
      text: el?.textContent.replace(/\s+/g, " ").trim() ?? null, buttons: [...(el?.querySelectorAll("button[data-voice]") ?? [])].map((b) => b.textContent),
      sender: who ? getComputedStyle(who).display : "none", back: el ? getComputedStyle(el).backgroundColor : null, drawn: !!el?.classList.contains("mdm-voice") });
  }
  return out; }, t0);
const say = async (text) => { await post("/say", { mode: "tutorial", kind: "player", text: `[As ${FIRST}, played by ${C.player}] ${text}` }); await sleep(3000); return quiet(); };
// a reply as the DM would write it, by the DM's own road, code's ask standing: {t0, got: the voice that came of it, or null}
async function plant(body, { ms = 25000, ask = true } = {}) {
  await quiet();
  await waitFor(async () => (await dark("state")).rows?.some((r) => r.pc === C.name && !r.open && !r.owed), 15000);   // the last bargain's answer has reached the bridge
  if (ask) { await dark("shift", { minutes: 10 }); await dark("ask", { pc: NAME }); }       // the last private talk is over, and code asks
  const t0 = Date.now() - 300;
  const r = await post("/rule-zero", { mode: "tutorial", plant: `The fire sinks a little.\n\n[whisper ${FIRST}]\n${body}\n[/whisper]` });
  if (!r.ok) { fail("a planted reply was taken", r); return null; }
  return { t0, got: (await waitFor(async () => { const l = await seen(t0); return l.length && l[0].drawn ? l : null; }, ms))?.[0] ?? null };
}
const click = (id, what) => P.run(async ({ id, what }) => { const b = document.querySelector(`[data-message-id="${id}"] button[data-voice="${what}"]`); if (!b) return "no button"; b.click(); return "clicked"; }, { id, what });

try {
  await dark("reset");
  await set(HALF);
  await P.open(C.player);
  await P.run(async () => { await game.settings.set("malus-narrator", "darkVoiceOff", false); return true; });
  // ---------- 1. what the bridge hears ----------
  if (!(await dark("state")).calm) { info("the sandbox DM's last conversation waits for something (a roll, a break): a new one is begun"); await post("/new", { mode: "tutorial" }); await sleep(3000); }
  const calm = (await dark("state")).calm;
  check(calm === true, "1. it is a quiet moment at the sandbox table", calm);
  const row = await waitFor(async () => (await dark("state")).rows?.find((r) => r.pc === C.name && r.value === HALF) ?? null, 30000);
  check(row && row.max === was.max && !row.off && !row.owed && !row.open, "1. the bridge hears of the copy: its count, its limit, nothing owed or open", row);

  // ---------- 2. the bargain, taken ----------
  check((await post("/rule-zero", { mode: "tutorial", set: "cut", seconds: 900 })).ok, "2. the test's switch for planted replies is held");
  await dark("reset"); await set(HALF);
  const a = await plant("Voice: The ashes are still warm. You want to touch them. Nobody here would see.\nBargain: let the fire go out on your watch");
  const A = a?.got;
  check(!!A && A.words === "The ashes are still warm. Nobody here would see.", "2. the line that spoke for the character was cut, the rest came", A?.words ?? a);
  check(j(A?.buttons) === j(["Take it", "Refuse"]) && /let the fire go out on your watch.*you lose 1 Corruption point/.test(A?.text ?? ""), "2. the act, its price and two buttons", A?.text);
  if (A) {
    const gm = await inPage(async (id) => { for (let i = 0; i < 20; i++) { const e = document.querySelector(`[data-message-id="${id}"]`); if (e) return e.textContent.replace(/\s+/g, " "); await new Promise((r) => setTimeout(r, 500)); } return null; }, A.id);
    check(gm === null || (/What whispered to/.test(gm) && !/ashes/.test(gm)), "2. a Gamemaster login sees it folded away", gm);
    check(await click(A.id, "take") === "clicked", "2. the player takes it");
    const s = await waitFor(async () => { const x = await sheet(); return x.bargain?.told ? x : null; }, 15000) ?? await sheet();
    check(s.value === HALF - 1 && s.bargain?.state === "taken", `2. the count is ${HALF - 1} right after`, s);
    check(s.bargain?.told === true, "2. the DM was told (its next prompt carries it)", s.bargain);
    const drawn = await waitFor(async () => { const x = (await seen(a.t0))[0]; return x && !x.buttons.length ? x : null; }, 10000);
    check(/Taken\. The act is yours to play/.test(drawn?.text ?? ""), "2. the card says so, and its buttons are gone", drawn?.text);
  }

  // ---------- 3. a second bargain in the session; then one refused ----------
  const b = (await plant("Voice: It counts the sleepers, slowly.\nBargain: leave the door unbarred"))?.got;
  check(!!b && !b.f.act && !b.buttons.length && !/unbarred/.test(b.text), "3. a second bargain in the session: the whisper goes without it", b?.text);
  await dark("reset");
  const c = (await plant("Voice: The water is not as deep as they say.\nBargain: let the runner get away"))?.got;
  check(j(c?.buttons) === j(["Take it", "Refuse"]), "3. a new session: a bargain again", c?.text);
  if (c) {
    const v0 = (await sheet()).value;
    await click(c.id, "refuse");
    const s = await waitFor(async () => { const x = await sheet(); return x.bargain?.told ? x : null; }, 15000) ?? await sheet();
    check(s.value === v0 && s.bargain?.state === "refused" && s.bargain.told, "3. refused: the count stands, and the DM was told that nothing follows", s);
  }

  // ---------- 4. not asked for; switched off ----------
  await dark("reset");
  const d = await plant("Voice: Nobody asked for this one.", { ms: 9000, ask: false });
  check(!d?.got, "4. a voice code did not ask for is not sent", d?.got?.text);
  await P.run(async () => { await game.settings.set("malus-narrator", "darkVoiceOff", true); return true; });
  const off = await waitFor(async () => (await dark("state")).rows?.find((r) => r.pc === C.name)?.off || null, 15000);
  check(off === true, "4. the player switches it off, and the bridge hears so", off);
  const e = await plant("Voice: The well has no bottom.", { ms: 9000 });
  check(!e?.got, "4. nothing comes any more", e?.got?.text);

  // ---------- 5. real DM turns ----------
  if (!NO_DM) {
    await P.run(async () => { await game.settings.set("malus-narrator", "darkVoiceOff", false); return true; });
    await waitFor(async () => (await dark("state")).rows?.some((r) => r.pc === C.name && !r.off), 15000);
    await dark("reset"); await set(HALF); await sleep(6000);
    const LINES = ["I sit down by myself away from the others and watch the dark for a while.", "I stay where I am and listen to the night for a while.",
      "I keep my seat and watch the shadows by the door."];
    let v = null, asks = 0;
    for (let i = 0; i < LINES.length && !v && asks < 2; i++) {
      await quiet();
      await dark("ask", { pc: NAME }); await dark("shift", { minutes: 90 });      // an hour and a half into the session, nothing asked of late
      const t0 = Date.now() - 300;
      await say(LINES[i]);
      const st = await dark("state"), s = st.session?.pcs?.[KEY], asked = !!s && s.asked * 1000 > t0;
      if (asked) asks++;
      v = (await waitFor(async () => { const l = await seen(t0); return l.length ? l : null; }, 15000))?.[0] ?? null;
      if (!v) info(`5. turn ${i + 1}: ${asked ? "the DM was asked for one, and wrote none" : "code did not ask (the player's catch-up was on that prompt, or a test waits, or a fight)"}; lines for the DM's next prompt: ${st.told}`);
    }
    check(asks > 0, "5. at half, on a quiet line of the player's, code told the DM that something may whisper");
    check(!!v, `5. the DM wrote one when asked (asked ${asks} time(s)), and it is in that player's window`);
    if (v) {
      info(`5. what it said, to be read as it is: ${v.words}${v.f.act ? `\n     its bargain: ${v.f.act}` : ""}`);
      check(j(v.to) === j([C.player]), "5. it went to that player alone", v.to);
      check(!/\byou (?:\w+ )?(?:feel|want|think|know|remember|wish|fear|love|hate)\b/i.test(v.words), "5. it says nothing of what the character feels, wants or thinks", v.words);
      check(v.drawn && v.sender === "none", "5. it has its own look, with no sender's name", { drawn: v.drawn, sender: v.sender, back: v.back });
      info(`5. its background there: ${v.back}`);
    }
  }

  // ---------- 6. the action log ----------
  let log = null;
  try { const f = fs.readdirSync(LOGS).map((n) => path.join(LOGS, n)).filter((p) => fs.statSync(p).isFile()).sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0]; log = fs.readFileSync(f, "utf8"); } catch (x) { info(`6. no action log to read: ${x.message}`); }
  if (log !== null) check(!/ashes are still warm|counts the sleepers|let the runner get away/.test(log) && /kept out of this log/.test(log), "6. the action log says that one came, never its words");
} catch (x) {
  fail("the run", String(x?.stack ?? x).slice(0, 600));
} finally {
  await P.run(async (off) => { await game.settings.set("malus-narrator", "darkVoiceOff", off); return true; }, wasOff).catch(() => {});
  await sleep(1500);
  await P.close().catch(() => {});
  await post("/rule-zero", { mode: "tutorial", set: "off", seconds: 0 }).catch(() => {});
  await dark("reset").catch(() => {});
  await set(was.value).catch(() => {});
  const left = await inPage(async (id) => { const a = game.actors.get(id); for (const k of ["darkBargain", "corruptionCause", "corruptionTested", "corruptionDue"]) if (a.getFlag("world", k) !== undefined) await a.unsetFlag("world", k);
    return { value: a.system.status.corruption.value, off: game.users.filter((u) => u.getFlag("world", "noDarkVoice")).map((u) => u.name) }; }, C.id).catch((x) => String(x?.message ?? x));
  info(`the copy put back: ${j(left)}`);
  await backToStart(prevScene, { keep: KEEP });
}
check(j(await campaign()) === j(before), "7. the campaign's characters are as they were");
finish();
