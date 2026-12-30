// The made-up campaign (story.mjs) written out as the DM's records, as they would stand after session `at`
// (brief project-files/briefs/campaign-memory.md, Build 1). Two layouts:
//   "today": the guide's rules as they stood on 2026-12-26. The log is held under about 300 lines by condensing: the
//            newest five sessions whole and older ones merged ten to a line, stars and wishes of the newest three, XP
//            rows of the newest twenty, and one plan (the current chapter's; the older ones were overwritten).
//   "kept":  the brief's layout. The log keeps the newest three sessions, every older one is whole in sessions\,
//            chapters.md has a paragraph a finished chapter, a finished chapter's plan is whole in arc\.
//   "whole": "kept" before code has filed anything: every session still stands in the log, in the kept form. It is what
//            panel/sessions.py starts from; filing it must give "kept" to the letter (tools/test/memory-test.test.mjs).
// Cards, scene files, recaps, accounts and clocks are the same in all, as they are kept today.
// files(): relative path -> text, nothing written. save(): writes them. homesOf(): where a spine fact stands.
import fs from "node:fs";
import path from "node:path";
import { CHAPTERS, GM_ONLY, chapterOf, rng, slugOf } from "./story.mjs";

// ---------- a stand-in calendar for the cloud (on the PC the dates come from Foundry's own calendar) ----------
const YEAR = [["Hexenstag", 1, true], ["Nachexen", 32], ["Jahrdrung", 33], ["Mitterfruhl", 1, true], ["Pflugzeit", 33], ["Sigmarzeit", 33], ["Sommerzeit", 33],
  ["Sonnstill", 1, true], ["Vorgeheim", 33], ["Geheimnistag", 1, true], ["Nachgeheim", 32], ["Erntezeit", 33], ["Mittherbst", 1, true], ["Brauzeit", 33],
  ["Kaldezeit", 33], ["Ulriczeit", 33], ["Mondstille", 1, true], ["Vorhexen", 33]];
const TODAY = 2514 * 400 + 171;
export function imperial(ago) {
  const n = TODAY - ago, year = Math.floor(n / 400);
  let d = n - year * 400;
  for (const [name, days, festival] of YEAR) {
    if (d < days) return festival ? `${name} ${year} IC` : `${d + 1} ${name} ${year} IC`;
    d -= days;
  }
  return `day ${n}`;
}

const pad = (n) => String(n).padStart(3, "0");
const wrap = (text, width = 110) => text.split("\n").map((line) => {
  if (line.length <= width || /^\s*(\||#|---)/.test(line)) return line;
  const out = []; let cur = "";
  for (const w of line.split(" ")) { if (cur && (cur + " " + w).length > width) { out.push(cur); cur = (/^\s*- /.test(line) ? "  " : "") + w; } else cur = cur ? cur + " " + w : w; }
  return [...out, cur].join("\n");
}).join("\n");

export const sessionFile = (s) => `sessions/${pad(s.n)}-${s.date}.md`;
export const arcFile = (c) => `arc/${String(c.n).padStart(2, "0")}-${slugOf(c.title)}.md`;

// Where a spine fact stands in the record at `at` under `layout`: [{home, file}], file null when that home is lost.
export function homesOf(c, fact, { at, layout, recaps = 100 }) {
  if (fact.s > at) return [];
  const s = c.sessions[fact.s - 1], kept = layout === "kept";
  const inLog = (n) => fact.s > at - n;
  return fact.homes.map((h) => {
    const file = h === "W" ? (inLog(kept ? 3 : 5) ? "sandbox-log.md" : kept ? sessionFile(s) : null)
      : h === "T" ? (inLog(3) ? "sandbox-log.md" : kept ? sessionFile(s) : null)
      : h === "X" ? (inLog(kept ? 3 : 20) ? "sandbox-log.md" : kept ? sessionFile(s) : null)
      : h === "P" ? (s.chapter === chapterOf(at).n ? "plan.md" : kept ? arcFile(CHAPTERS[s.chapter - 1]) : null)
      : h === "S" || h === "G" ? `scenes/${s.date}.md`
      : h === "R" ? (fact.s > at - recaps ? `handouts/recap-${s.date}.json` : null)
      : h === "A" || h === "K" ? "foundry.json"
      : h[0] === "N" ? `npcs/${h[1]}.md` : `world/${h[1]}.md`;
    return { home: Array.isArray(h) ? h.join(":") : h, file };
  });
}

export function files(c, { at = 100, layout = "kept", dateOf = imperial, recaps = 100 } = {}) {
  const whole = layout === "whole", kept = layout === "kept" || whole;
  const out = new Map();
  const end = c.sessions[at - 1].day1;
  const day = (d) => dateOf(end - d);
  const span = (s) => (s.day0 === s.day1 ? day(s.day0) : `${day(s.day0)} to ${day(s.day1)}`);
  const played = c.sessions.slice(0, at);
  const now = c.sessions[at - 1], ch = chapterOf(at), chNow = c.chapters[ch.n - 1];
  const R = rng(c.seed * 1000 + at);

  // ----- cards -----
  const sect = (lines, dated = false) => lines.filter((l) => l.s <= at).map((l) => `- ${dated ? `${c.sessions[l.s - 1].date} (${day(c.sessions[l.s - 1].day1)}): ` : ""}${l.text}`).join("\n");
  for (const k of c.npcs.values()) {
    if (k.madeAt > at) continue;
    const status = k.dead && k.dead <= at ? "dead" : k.gone && k.gone <= at ? "gone" : "alive";
    out.set(`npcs/${k.slug}.md`, ["---", `name: ${k.name}`, `aliases: [${k.aliases.join(", ")}]`, `role: ${k.role}`, `place: ${k.place}`, `status: ${status}`, "met: true",
      `source: improvised ${c.sessions[k.madeAt - 1].date}`, "voice:", "actor:", "group:", `seen_as: ${k.seen}`, "seen_token:", "token:", "rolled: none", "---",
      ...Object.entries(k.sections).flatMap(([name, lines]) => [`## ${name}`, sect(lines, name === "What happened"), ""]),
      "## Players know", k.players.filter((l) => l.s <= at).map((l) => l.text).join(" "), ""].join("\n"));
  }
  for (const k of c.world.values()) {
    if (k.madeAt > at) continue;
    out.set(`world/${k.slug}.md`, ["---", `name: ${k.name}`, `kind: ${k.kind}`, `aliases: [${k.aliases.join(", ")}]`, `words: [${k.words.join(", ")}]`, `place: ${k.place}`, "scene: []", "tied: []",
      `status: ${k.status}`, "known: true", `source: improvised ${c.sessions[k.madeAt - 1].date}`, `about: ${k.about}`, "---",
      ...Object.entries(k.sections).filter(([, lines]) => lines.some((l) => l.s <= at)).flatMap(([name, lines]) => [`## ${name}`, sect(lines, name === "What happened"), ""]),
      "## Players know", k.kind === "ruling" ? "" : k.about, ""].join("\n"));
  }

  // ----- a file of scene summaries a night, a recap a session -----
  for (const s of played) {
    out.set(`scenes/${s.date}.md`, s.scenes.map((sc, i) => `## ${i + 1}. ${sc.time} · ${day(sc.day)}\n${sc.lines.join("\n")}\n`).join("\n"));
    if (s.n > at - recaps) {
      const text = `${s.recap.sentences.join(" ")}\n\n**Loose ends**\n${s.recap.loose.map((l) => `- ${l}`).join("\n")}`;
      out.set(`handouts/recap-${s.date}.json`, JSON.stringify({ title: `Session ${s.n}: ${s.recap.words}`, style: "chronicle", dateline: span(s), for: ["all"], folder: "Recaps", show: false,
        text, previously: `Previously: ${s.recap.sentences.slice(0, 3).join(" ")} The road ahead was still open.` }, null, 2) + "\n");
    }
  }

  // ----- the session entries -----
  const head = (s) => `Session ${s.n} (${s.date}; ${span(s)})`;
  const writeup = (s) => `${s.kind}. ${s.sentences.join(" ")}`;
  const xpRow = (s) => `| Session ${s.n} | ${s.xp.join("; ")} | session award |`;
  const starLines = (s) => s.stars.map((l) => `- Session ${s.n}, ${l}`);
  const inLog = whole ? played.length : kept ? 3 : 5;
  const logSessions = played.slice(-inLog).reverse();
  const older = played.slice(0, -inLog);
  let sessionLog, stars, xp;
  if (kept) {
    sessionLog = logSessions.map((s) => `### ${head(s)}\n${writeup(s)}`).join("\n\n");
    stars = logSessions.flatMap(starLines).join("\n");
    xp = logSessions.map(xpRow).join("\n");
    for (const s of older)
      out.set(sessionFile(s), wrap(`# ${head(s)}\n\n## Write-up\n${writeup(s)}\n\n## Stars and wishes\n${starLines(s).join("\n")}\n\n## XP\n| Session | Awarded | Reason |\n|---|---|---|\n${xpRow(s)}\n`));
  } else {
    const tens = [];
    for (let a = 1; a <= older.length; a += 10) {
      const lot = older.slice(a - 1, a + 9), cs = [...new Set(lot.map((s) => CHAPTERS[s.chapter - 1]))];
      tens.push(`- Sessions ${lot[0].n} to ${lot.at(-1).n} (${cs.map((x) => x.title).join(", ")}): in ${cs.map((x) => x.region).join(" and ")}, around ${[...new Set(lot.map((s) => s.place))].slice(0, 4).join(", ")}. ` +
        `${c.chapters[cs[0].n - 1].paragraph.split(". ")[0]}.`);
    }
    sessionLog = [...logSessions.map((s) => `**${head(s)}.** ${writeup(s)}`), ...tens.reverse()].join("\n\n");
    stars = played.slice(-3).reverse().flatMap(starLines).join("\n");
    const rows = played.slice(-20).reverse().map(xpRow), old = played.slice(0, -20);
    for (let a = old.length; a >= 1; a -= 10) rows.push(`| Sessions ${Math.max(1, a - 9)} to ${a} | about ${110 * Math.min(10, a)} XP each in all | condensed |`);
    xp = rows.join("\n");
  }

  // ----- the plan, the chapters page, the old plans -----
  const before = c.chapters.filter((x) => x.to < at);
  if (kept) {
    out.set("plan.md", chNow.plan + (before.length ? `\n## Still open from before\n${before.flatMap((x) => x.open.map((o) => `- (${x.title}) ${o.replace(GM_ONLY, "")}`)).join("\n")}\n` : ""));
    for (const x of before) out.set(arcFile(x), x.plan);
    if (before.length) out.set("chapters.md", `# Chapters\n\nOne paragraph for each finished chapter, written once when it closed.\n\n` +
      before.map((x) => `## ${x.n}. ${x.title} (sessions ${x.from} to ${x.to}; ${day(c.sessions[x.from - 1].day0)} to ${day(c.sessions[x.to - 1].day1)})\n${wrap(x.paragraph)}\n`).join("\n"));
  } else out.set("plan.md", chNow.plan);

  // ----- the log -----
  const openAcc = c.accounts.filter((a) => a.open <= at && (a.close === null || a.close > at));
  const threads = [...c.chapters.filter((x) => x.from <= at).flatMap((x) => x.open.slice(x.to < at ? 2 : 0)), ...now.recap.loose, ...c.sessions[Math.max(0, at - 2)].recap.loose,
    `What ${chNow.town} wants of the party (told by ${c.npcs.get(now.people[0]).name}).`].slice(-12);
  const cast = now.people.map((x) => c.npcs.get(x).name);
  const prep = ["Players' stated plans:", `- ${c.pcs[0]}'s player wants to settle matters at ${ch.places[1]} first; ${c.pcs[1]}'s wants to see ${ch.places[2]}.`,
    "Likely scenes (map ready / map on arrival / words only):",
    ...ch.places.map((p, i) => `- ${p}: ${["map ready", "map on arrival", "words only", "words only"][i]}. What is there to want: ${R.pick(["a name", "a way through", "a night's shelter", "an answer"])}. ` +
      `Complications: ${R.pick(cast)} turns up at the wrong moment; the weather breaks; someone is watching from ${R.pick(ch.places)}. Who is likely there: ${R.shuffle(cast).slice(0, 2).join(", ")}.`),
    "", "### Secrets and clues", ...Array.from({ length: 10 }, (_, i) => `- Secret ${i + 1}: ${R.pick(cast)} ${R.pick(["was at", "lied about", "hid something at", "paid for silence at", "means to leave"])} ${R.pick(ch.places)}. Clues: a mark on a door at ${R.pick(ch.places)}; a word from ${R.pick(cast)} if pressed; a thing missing from where it should be. Skills that catch it: Perception, Gossip, Intuition.`),
    "", "### What each likely NPC knows", ...cast.map((n) => `- ${n}: knows who was at ${R.pick(ch.places)} that night; tells if pressed, lies if frightened.`),
    "", "### Spare names", `- ${Array.from({ length: 8 }, () => `${R.pick(["Arne", "Bette", "Cuno", "Dore", "Ede", "Fenna", "Gero", "Hille"])} ${R.pick(["Stahl", "Brand", "Kroll", "Wend", "Lach", "Raab"])}`).join(", ")}`,
    "", "### Offstage clocks (by name only)", ...c.clocks.filter((k) => k.start <= at && !(k.finish && k.finish <= at) && !(k.stop && k.stop <= at)).slice(-6).map((k) => `- ${k.name}`)].join("\n");
  const log = [`# Malus sandbox log (memory test: a made-up campaign after session ${at})`, "",
    "The GM's memory between sessions. This record is a build test's; it stands in for a campaign log and is put away after the test.",
    "GM-only campaign plan: `sandbox\\plan.md`.", "",
    "## Current situation", `- Date: ${day(end)}`, `- Location: ${now.place}, in ${ch.region}`, `- Weather / time of day: ${R.pick(["dusk, a cold wind", "morning, fog on the low ground", "night, steady rain", "noon, dry and still"])}`,
    `- What the PCs are doing right now: the party is at ${now.place} after session ${at}; ${cast[0]} has asked them to stay, ${cast[1]} wants them gone.`,
    `- Immediate threat or hook: ${now.recap.loose[0]}`, `- Chapter: ${ch.n}, ${ch.title} (since session ${ch.from})`, "",
    "## Player character(s)", "| Name | Player | Notes |", "|---|---|---|", ...c.pcs.map((p, i) => `| ${p} | ${c.players[i]} | The sandbox's copy; goals and secrets are the player's own. |`), "",
    "## Companions and hirelings", "- None.", "", "## NPCs met", "One card per NPC in `sandbox\\npcs\\`.", "",
    "## Open plot threads", "(Tag what the party knows by source: (seen), (told by <name>) or (assumed).)", ...threads.map((t) => (t.startsWith(GM_ONLY) ? `- ${t.slice(GM_ONLY.length)} (GM only: no PC knows it)` : `- ${t} (seen)`)), "",
    "## Places", "(Places live on world cards: `sandbox\\world\\<slug>.md`.)", "",
    "## Loot", `(Promises, debts, rewards and who carries what live in the DM Helper's open accounts: ${openAcc.length} open.)`, "",
    "## XP ledger", "| Session | Awarded | Reason |", "|---|---|---|", xp, "",
    "## House rules and table preferences", "- Each player rolls their own PC's tests; the GM rolls for NPCs.", "- Never voice or move any PC.", "",
    "## Table agreement", "- Tone: grim, with jokes.", "- Lethality: full.", "- Lines (never in the game): as the campaign's.", "- Veils (happen off-screen): as the campaign's.",
    "- Pause rule: anyone can say \"pause\".", `- Why the PCs stay together: they were hired together at the Heron Stair and have shared the road since.`, `- Covers these players: ${c.players.join(", ")}.`, "",
    "## Rulings and improvised facts", "(Checked rulings live on world cards, kind `ruling`. Nothing provisional is waiting.)", "",
    "## Stars and wishes", "(Per session: each player's star and wish.)", stars, "",
    "## Session log", kept ? "(Newest first. The newest three sessions; code moves an older one whole into `sandbox\\sessions\\`.)" : "(Newest first. One paragraph per session; older sessions condensed to keep this file under about 300 lines.)",
    sessionLog, "", "## Next up (DM prep, not canon)", prep, ""].join("\n");
  out.set("sandbox-log.md", wrap(log));
  return out;
}

// The accounts and clocks for the sandbox's space in Foundry. Days are counted back from "today" (`...Ago`): the PC
// step turns them into the sandbox calendar's day numbers.
export function foundryData(c, { at = 100 } = {}) {
  const end = c.sessions[at - 1].day1;
  const agoOf = (n) => end - c.sessions[n - 1].day1;
  const accounts = c.accounts.filter((a) => a.open <= at).map((a, i) => {
    const closed = a.close !== null && a.close <= at;
    return { id: `a${i + 1}`, kind: a.kind, text: a.text, state: closed ? "closed" : "open", sinceAgo: agoOf(a.open), ...(a.who ? { who: a.who } : {}), ...(a.pc ? { pc: a.pc } : {}),
      ...(a.amount ? { amount: a.amount } : {}), ...(a.kind === "carried" ? { item: a.text } : {}), ...(a.kind === "debt" ? { dir: "party-owes" } : a.kind === "promise" ? { dir: a.dir ?? "party" } : {}),
      hidden: false, ...(closed ? { closedAgo: agoOf(a.close), outcome: a.outcome ?? "settled" } : {}), ...(a.fact ? { fact: a.fact } : {}) };
  });
  const clocks = c.clocks.filter((k) => k.start <= at).map((k, i) => {
    const last = k.finish ?? k.stop ?? k.start + 9, n = k.steps.length;
    const reachAt = (j) => k.start + Math.round(((j + 1) * (last - k.start)) / n);
    const stopped = k.stop !== null && k.stop <= at, finished = k.finish !== null && k.finish <= at;
    const reached = k.steps.filter((_, j) => reachAt(j) <= Math.min(at, k.stop ?? at) && (!k.stop || j < 2)).length;
    const done = finished ? n : Math.min(reached, n - 1);                 // a clock that has not finished has a step still to come
    return { id: `c${i + 1}`, name: k.name, goal: k.goal, source: k.source, pace: "manual", speed: "steady", every: null, size: null, done, startAgo: agoOf(k.start), paused: stopped && !finished,
      finished, hold: null, ...(finished ? { finishedAgo: agoOf(k.finish) } : {}), ...(k.fact ? { fact: k.fact } : {}),
      steps: k.steps.map((st, j) => ({ text: st.text, trace: st.trace, ...(j < done ? { reachedAgo: agoOf(Math.min(at, reachAt(j))), found: !!st.found } : {}) })) };
  });
  return { at, accounts, clocks };
}

// foundryData() as the DM Helper keeps it on its journal (flags world.dmHelperAccounts = {seq, list} and
// world.dmHelperClocks), every "days ago" counted back from `today`, the table's own day number. `now` is the real
// clock (ms): a closed entry's closedAt keeps the newest-closed-first order the helper lists by.
export function stored(data, today, now = Date.now()) {
  const list = data.accounts.map(({ sinceAgo, closedAgo, fact, ...e }) => ({ ...e, since: today - sinceAgo, added: now - sinceAgo * 86400000,
    ...(e.state === "closed" ? { closed: today - closedAgo, closedAt: now - closedAgo * 86400000 } : {}) }));
  const clocks = data.clocks.map(({ startAgo, finishedAgo, fact, steps, ...k }) => ({ ...k, start: today - startAgo, created: now - startAgo * 86400000,
    ...(k.finished ? { finishedOn: today - finishedAgo } : {}),
    steps: steps.map(({ reachedAgo, ...st }) => ({ ...st, ...(reachedAgo !== undefined ? { reached: today - reachedAgo } : {}) })) }));
  return { accounts: { seq: list.length, list }, clocks };
}

// When each file of the record was last written, as a real campaign would have left it: relative path -> the real
// date (YYYY-MM-DD) of the newest session at or before `at` that touched it. A card with no date here was written at
// session `at`. The bridge lists the cards newest first, so the PC step sets each file's time from this.
export function stamps(c, { at = 100 } = {}) {
  const out = new Map(), dateOf = (n) => c.sessions[Math.min(n, at) - 1].date;
  const last = (card) => Math.max(card.madeAt ?? 1, ...Object.values(card.sections ?? {}).flat().map((x) => x.s ?? 0).filter((n) => n <= at));
  for (const [dir, cards] of [["npcs", c.npcs], ["world", c.world]])
    for (const card of cards.values()) if ((card.madeAt ?? 1) <= at) out.set(`${dir}/${card.slug}.md`, dateOf(last(card)));
  for (const s of c.sessions.slice(0, at)) { out.set(`scenes/${s.date}.md`, s.date); out.set(sessionFile(s), s.date); }
  return out;
}

export function save(map, to) {
  for (const [rel, text] of map) {
    const p = path.join(to, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text, "utf8");
  }
  return map.size;
}
