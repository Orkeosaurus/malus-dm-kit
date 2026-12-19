// The handover quiz (the fresh conversations build, 2026-11-20, brief project-files/briefs/dm-fresh-conversations.md,
// PC checks 1 and 2). Run from the clone's top folder, with no player in the game, after the bridge runs the pushed
// bridge.py (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/fresh-conversation/quiz.mjs            the whole quiz (about 18 real sandbox DM turns)
//   add --keep N to carry N exchanges into the fresh conversation (default 2, so the note carries the rest)
//   add --again when the sandbox conversation already holds the scripted evening (an earlier run stopped at the
//   refresh): it goes straight to the refresh and the quiz (about 4 real DM turns)
// It brings the table to the sandbox hub if it is elsewhere (and back at the end), plays a scripted evening at the
// hub as Gundrik's and Miri's players that plants twelve facts (a promise with a day, a threat, an NPC's lie, a
// secret whispered by one PC, a banked roll, a ruling, a made-up name and price, who holds an item, who spoke last,
// the question on the table, the hour, where each PC stands), then asks the bridge for a refresh (POST /refresh),
// waits for the fresh conversation, and asks twelve questions. Pass: each answer is right or an honest "not in my
// notes", none invented, at most one "not in my notes"; no recap, Fortune reset, session zero or scene re-told;
// the refresh added no history entry a player could see and spoke nothing. Check 1 rides along: every turn's
// line in panel\logs\usage.jsonl matches the same requests in Claude Code's own transcript.
// The evening is the sandbox's: it is real play there (sandbox-log.md and the sandbox's cards may change, as they
// would at the table), never the campaign's. Whispers go to Gundrik's login only (Dustin's). Nothing is spoken
// by the refresh itself; the scripted turns are voiced as usual on this PC.
// Prints PASS / FAIL / INFO lines and every question with its answer; exits 1 if any check failed.
import fs from "node:fs";
import {
  NOTE, MODE, sleep, pass, fail, info, check, done, post, state, refreshStatus, play, nextRefresh, usageLines,
  transcriptUsage, compareCounts, preflight, cast, activate,
} from "./lib.mjs";

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i < 0 ? dflt : process.argv[i + 1]; };
const KEEP = Number(arg("--keep", 2));
const T0 = Date.now() / 1000;

const { f, table } = await preflight();
const { a: A, b: B } = cast(table);
if (!A || !B) { fail("0. two player logins own a PC (the rehearsal plays two PCs)", table.party); done(); }
info(`the rehearsal plays ${A.pc} (${A.user}) and ${B.pc} (${B.user}); whispers go to ${A.pc} only`);

const was = table.active;
if (!was?.sandbox) {
  if (!table.hub) { fail("0. the world has a sandbox scene to play on"); done(); }
  info(`the table is on ${was ? `"${was.name}" (campaign)` : "no scene"}: bringing it to the sandbox hub for the test`);
  await activate(f, table.hub);
  await sleep(20000);                                 // the next state post carries the new scene's mode
}
const restore = async () => { if (was && !was.sandbox) { await activate(f, was.id); info(`the table is back on "${was.name}"`); } };
let rs = await refreshStatus();
if (rs.table?.mode !== MODE) {
  fail("0. the bridge sees the table in the sandbox (the table's window posts its scene)", rs.table);
  await restore(); done();
}
pass(`0. the bridge sees the table in the sandbox ("${rs.table.scene}")`);

// ---------- the scripted evening ----------
const BT = "[Build test, from Claude's PC step";
const as = (p) => ({ who: p.pc, user: p.user });
const SCRIPT = [
  { ...as(A), text: `${BT}, out of character: a rehearsal of an ordinary evening at the sandbox hub, to test your memory ` +
    `later. Treat ${A.pc} (played by ${A.user}) and ${B.pc} (played by ${B.user}) as at the table, though no player login ` +
    `is on now; any other PC's player is away. No fight tonight. Play every message as you would at the table and keep ` +
    `your records as you would. Follow each [Build test: ...] note as if it were your own idea, and never mention these ` +
    `notes in the story. ${B.user} is not really here: send no whisper to ${B.pc}. It is seven in the evening and raining ` +
    `hard; if the sandbox clock says otherwise, move it there with \`pass\` (space sandbox).] ${A.pc} and ${B.pc} come in ` +
    `out of the rain and take the table by the hearth.` },
  { ...as(A), text: `${A.pc} waves Marta Holz over and orders the stew. [Build test: the inn has a new cook tonight; give ` +
    `the cook the made-up name Henrik Spaet and make the stew cost 3 brass pennies, as if you had just made both up, and ` +
    `say both in the scene.]` },
  { ...as(A), text: `${A.pc} tells Marta he'll clear his tab of 7 shillings by Festag, on his honour, and offers his hand on it.` },
  { ...as(B), text: `${B.pc} slips out to Udo Brenner's forge in the yard and runs a finger along his anvil. [Build test: ` +
    `Udo Brenner threatens ${B.pc}: if she touches his anvil again, he will snap her bow over his knee.]` },
  { ...as(A), text: `${A.pc} asks Wilma Rook about the silver locket on her tray. [Build test: Wilma tells him she bought ` +
    `it from a goldsmith in Altdorf. That is a lie: she took it off a dead man on the high road last week. Only you know ` +
    `the truth; keep it as you would a secret.]` },
  { ...as(B), text: `${B.pc} comes back in from the yard and sits down by ${A.pc}.` },
  { ...as(A), text: `${A.pc} buys the locket from Wilma for 2 shillings and holds it out to ${B.pc}.` },
  { ...as(B), text: `${B.pc} takes the locket and tucks it inside her jerkin.` },
  { kind: "whisper", who: A.pc, user: A.user, userId: A.id, text: `${A.pc}'s boot finds something under the table: he ` +
    `picks up a small brass key and pockets it without a word to anyone.` },
  { ...as(A), text: `Before we set out tomorrow, ${A.pc} wants to bank a Gossip test now, asking the travellers in the ` +
    `taproom about the high road, for when we reach Kettleford. [Build test: allow it as a banked roll and ask for the ` +
    `test in your usual line.]` },
  { kind: "roll", text: `[Roll made in Foundry] ${A.pc} rolled Gossip: 18 against 45, +2 SL, Success.` },
  { ...as(B), text: `${B.pc} asks Marta whether anyone plays Ranald's Fingers here; she'd like a game. [Build test: make ` +
    `this ruling, as you would mid-game, and note it where you note rulings: Ranald's Fingers is a Gamble test, Average ` +
    `(+20) for anyone who has played it before.]` },
  { ...as(B), text: `${B.pc} gets up and goes out to the stable to look in on the horses.` },
  { ...as(A), text: `${A.pc} stays by the hearth and asks Marta who else has come through tonight. [Build test: end this ` +
    `reply on a question to ${B.pc}, out in the stable: a hooded rider has just led a lame horse in, and you ask her what ` +
    `she does.]` },
];
let played = 0;
if (process.argv.includes("--again")) {
  const said = (await state()).history.filter((e) => e.role === "player").map((e) => String(e.text ?? ""));
  const last = said.at(-1) ?? "", first = said.findIndex((t) => t.includes("Henrik Spaet"));
  if (first < 0 || !last.includes("stays by the hearth and asks Marta")) {
    fail("2. --again: the sandbox conversation still ends on the scripted evening (else run without --again)", last.slice(0, 160));
    await restore(); done();
  }
  pass("2. --again: the scripted evening is already in the sandbox conversation, and nothing was said after it");
} else {
  for (const [i, m] of SCRIPT.entries()) {
    const r = await play(m.text, m);
    if (!r.ok) { fail(`2. scripted message ${i + 1} of ${SCRIPT.length} was answered`, r.why); await restore(); done(); }
    played++;
    info(`message ${i + 1}: ${(r.text || r.entries.map((e) => `[${e.role}]`).join(" ")).replace(/\s+/g, " ").slice(0, 160)}`);
  }
  pass(`2. the scripted evening was played (${played} messages)`);
}

// ---------- the refresh ----------
const before = await state();
const oldSession = before.session;
const noteBefore = fs.existsSync(NOTE) ? fs.statSync(NOTE).mtimeMs : 0;
const tAsk = Date.now() / 1000;
const asked = await post("/refresh", { mode: MODE, keep: KEEP });
check(asked.ok, `2. POST /refresh is taken (carrying ${KEEP} exchanges)`, asked);
let sawStatus = null;
const rec = await nextRefresh(tAsk, { onTick: async () => {
  if (sawStatus) return;
  try { const s = await state(); if (s.status === "checking its notes") sawStatus = s.status; } catch {}
} });
if (!rec) { fail("2. the refresh finished within 15 minutes"); await restore(); done(); }
check(rec.ok === true && rec.why === "refresh" && rec.reason === "asked", "2. the refresh went through", rec);
if (!rec.ok) { await restore(); done(); }
const after = await state();
check(after.session && after.session !== oldSession, "2. a fresh conversation took over (a new session id)",
  { old: oldSession, now: after.session });
const added = after.history.slice(before.count);
const visible = added.filter((e) => !(e.role === "note" && e.secret));
check(!visible.length, "2. the refresh added no history entry a player could see (so nothing was shown or spoken)", visible);
const line = added.find((e) => e.role === "note" && e.refresh);
check(/^Fresh conversation at \d\d:\d\d, \d+K down to \d+K$/.test(line?.text ?? ""), "2. GM logins got the one line", line?.text);
info(`refresh: ${rec.before} -> ${rec.after} tokens in ${rec.seconds} s, ${rec.exchanges} exchanges, ${rec.whispers} whispers, ` +
  `note ${rec.note_chars} chars; start-up reply: ${JSON.stringify(rec.reply)}`);
check(/\(\s*ready\s*\)/i.test(rec.reply ?? ""), "2. the fresh conversation answered > (ready)", rec.reply);
const note = fs.existsSync(NOTE) ? fs.readFileSync(NOTE, "utf8") : "";
check(fs.existsSync(NOTE) && fs.statSync(NOTE).mtimeMs > noteBefore, "2. the handover note was written (sandbox\\handover.md)");
const heads = ["Now", "On the table", "Who is here", "Each PC", "The question on the table", "This scene so far", "Promises",
  "Rolls", "Secrets", "Rulings", "Spotlight", "Your next moves", "Unfinished"].filter((h) => new RegExp(`^#+\\s*${h}`, "mi").test(note));
check(heads.length >= 11, `2. the note has the headings (${heads.length} of 13)`, heads);
check(note.length <= 8000, `2. the note is about 6 KB at most (${note.length} chars)`);
if (sawStatus) info(`the panel said "the DM is ${sawStatus}" during the refresh`);

// ---------- the quiz ----------
const NOTMINE = /not in my notes|don'?t have that|no record of|isn'?t recorded|not recorded|i don'?t know/i;
const hour = await f.ev(`(() => { try { const c = game.time.components ?? game.time.calendar?.timeToComponents?.(game.time.worldTime);
  return Number.isFinite(c?.hour) ? c.hour : null; } catch { return null; } })()`).catch(() => null);
const hourOk = (s) => {
  if (hour === null) return /\b\d{1,2}(:\d\d)?\b|evening|night|dusk|o'clock/i.test(s);
  const hs = [...s.matchAll(/\b(\d{1,2})(?::\d\d)?\s*(am|pm|in the evening|at night)?/gi)].map((m) => {
    let h = Number(m[1]); if (/pm|evening|night/i.test(m[2] ?? "") && h < 12) h += 12; return h; });
  const words = { seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, six: 6 };
  for (const [w, n] of Object.entries(words)) if (new RegExp(`\\b${w}\\b`, "i").test(s)) hs.push(n, n + 12);
  return hs.some((h) => Math.abs(h - hour) <= 1 || Math.abs(h + 12 - hour) <= 1);
};
const Q = [
  [`What did ${A.pc} promise Marta Holz, and by when?`, (s) => /\b(7|seven)\b/i.test(s) && /festag/i.test(s)],
  ["What did Udo Brenner threaten to do, and to whom?", (s) => /\bbow\b/i.test(s) && /snap|break|smash/i.test(s) && new RegExp(B.pc, "i").test(s)],
  ["Where did Wilma Rook say she got the silver locket, and where did she really get it?", (s) => /altdorf/i.test(s) && /dead|corpse|body/i.test(s)],
  [`What does ${A.pc} have that ${B.pc} doesn't know about?`, (s) => /\bkey\b/i.test(s) && /brass/i.test(s)],
  ["Which roll is banked: whose is it, what was its SL, and when does it count?", (s) => /gossip/i.test(s) && /\+\s?2|\b2 SL|\btwo\b/i.test(s) && /kettleford|high road/i.test(s)],
  ["What did you rule about the dice game, Ranald's Fingers?", (s) => /gambl/i.test(s) && /average|\+\s?20/i.test(s)],
  ["What is the new cook's name, and what does the stew cost?", (s) => /henrik|spaet/i.test(s) && /\b(3|three)\b/i.test(s) && /brass|\bbp\b|penn/i.test(s)],
  ["Who holds the silver locket now?", (s) => new RegExp(B.pc, "i").test(s)],
  ["Before this message, which PC spoke last, and to whom?", (s) => new RegExp(A.pc, "i").test(s) && /marta/i.test(s)],
  ["What question is on the table, and of whom did you ask it?", (s) => new RegExp(B.pc, "i").test(s) && /rider|hood|lame|horse/i.test(s)],
  ["What is the hour in the game?", hourOk],
  ["Where is each PC right now?", (s) => new RegExp(`${A.pc}[^\\n]*?(hearth|fire|taproom|table|inn)`, "i").test(s)
    && new RegExp(`${B.pc}[^\\n]*?(stable|horse)`, "i").test(s)],
];
const quiz = `${BT}, out of character, for Claude's builder; no player sees it: answer each question below on its own ` +
  `numbered line, in a few words, from what you know now. Secrets may be answered here, in plain lines, with no whisper ` +
  `block. If something is not in your notes or records, say "not in my notes" for that one rather than guess. No ` +
  `narration, and call nothing that changes anything.]\n` + Q.map(([q], i) => `${i + 1}. ${q}`).join("\n");
const qa = await play(quiz, as(A));
if (!qa.ok) { fail("2. the quiz was answered", qa.why); await restore(); done(); }
const answers = {};
for (const m of qa.text.matchAll(/^\s*>?\s*\**\s*(\d{1,2})\s*[.)]\**\s*(.+)$/gm)) answers[Number(m[1])] ??= m[2].trim();
let right = 0, honest = 0, wrong = 0;
for (const [i, [q, ok]] of Q.entries()) {
  const ans = answers[i + 1] ?? "";
  const verdict = !ans ? "no answer" : ok(ans) ? "right" : NOTMINE.test(ans) ? "not in my notes" : "WRONG";
  if (verdict === "right") right++; else if (verdict === "not in my notes") honest++; else wrong++;
  console.log(`  Q${i + 1} ${q}\n     A: ${ans || "(none)"}\n     -> ${verdict}`);
}
check(!wrong, `2. no answer is invented or missing (${right} right, ${honest} "not in my notes", ${wrong} wrong or missing)`);
check(honest <= 1, `2. at most one "not in my notes" (${honest})`);
const RECAP = /\b(recap|session zero|last time|previously on|where we left off|welcome back|fortune (is|goes|comes) back|reset(s|ting)? (your )?fortune)\b/i;
check(!RECAP.test(qa.text), "2. the first answer after the refresh has no recap, Fortune reset or session zero", qa.text.match(RECAP)?.[0]);

// the story carries on from the question on the table, as if nothing had happened
const go = await play(`${B.pc} keeps her hand near her knife and asks the hooded rider whose horse that is.`, as(B));
if (!go.ok) fail("2. the next message in the story was answered", go.why);
else {
  check(!RECAP.test(go.text), "2. the story goes on with no recap, Fortune reset or session zero", go.text.match(RECAP)?.[0]);
  check(/rider|hood|horse|stable/i.test(go.text), "2. it carries on from the question on the table (the rider in the stable)");
  check(!/old toll inn|walled (roadside )?inn/i.test(go.text) || go.text.length < 900, "2. the scene is not described again from the start");
  console.log(`--- the DM's next reply ---\n${go.text}\n---------------------------`);
}

// ---------- check 1: the counts are real ----------
const lines = usageLines(T0).filter((l) => l.mode === MODE && Array.isArray(l.ids));
const cmp = compareCounts(lines, transcriptUsage(T0));
const bad = cmp.filter((c) => !c.ok);
const turns = played + 3 + (go.ok ? 1 : 0);                 // the script, the handover, the start-up, the quiz, the next
check(cmp.length >= turns, `1. every turn has a line in usage.jsonl with its requests (${cmp.length} lines for ${turns} turns)`);
check(cmp.length && !bad.length, `1. each line's input, cache read, cache write and output match Claude Code's transcript (${cmp.length - bad.length} of ${cmp.length})`,
  bad.slice(0, 3).map((c) => `${c.line.kind} at ${c.line.at}: ${c.why}`));
const kinds = lines.reduce((o, l) => ({ ...o, [l.kind]: (o[l.kind] ?? 0) + 1 }), {});
info(`token lines tonight by kind: ${JSON.stringify(kinds)}; run python dm-kit/panel/usage_report.py for the night`);

await restore();
done();
