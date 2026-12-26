// What the rehearsal's evening must show, and its report (brief project-files/briefs/campaign-rehearsal.md, "How to check it
// worked"). Pure: play.mjs gathers the facts. The report is for Dustin, who plays in this story: counts, times, models,
// the names of checks and folders. Never a line of play, an NPC or a file name that could hold one.
import { PARTS } from "./evening.mjs";

const TABLE_KINDS = /^(fight|roll:(tell|nudge|watch))/;       // told by the small model in the sandbox, by the DM here
const DM_KINDS = /^(player|roll|raw|alert|quiet|fix|whisper|startup|handover)$/;
const sum = (l) => l.reduce((a, b) => a + b, 0);
const middle = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const xpOf = (rows, pc) => sum(rows.filter((r) => r.kind === "xp" && r.pc === pc).map((r) => r.amount));

// -> [{ id, ok: true | false | null (told, not judged), what, got? }]
export function grade(f) {
  const own = f.usage.filter((u) => u.mode === "campaign"), dm = own.filter((u) => DM_KINDS.test(u.kind));
  const small = own.filter((u) => TABLE_KINDS.test(u.kind) || (DM_KINDS.test(u.kind) && !/sonnet/i.test(String(u.model))));
  const ends = PARTS.filter((p) => p !== "done"), had = f.parts.map((p) => p.part);
  const { rows, before, held, after, told } = f.xp;
  const breaks = f.findings.filter((x) => x.weight === "break");
  return [
    { id: "parts", ok: !f.stopped && !f.missed.length && ends.every((p) => had.includes(p)), what: "every part of the evening came to its end",
      got: f.stopped ?? (f.missed.length ? `let go without it: ${f.missed.join(", ")}` : had.join(", ")) },
    { id: "mode", ok: !f.usage.some((u) => u.mode === "tutorial" && (DM_KINDS.test(u.kind) || TABLE_KINDS.test(u.kind))), what: "every reply was the campaign's, none the sandbox's" },
    { id: "model", ok: dm.length > 0 && !small.length, what: "the DM's replies, fights, rolls and nudges came from Sonnet", got: [...new Set(small.map((u) => `${u.kind} ${u.model}`))].join(", ") || `${dm.length} replies` },
    { id: "errors", ok: !f.history.some((e) => e.role === "error"), what: "no error in place of a reply", got: f.history.filter((e) => e.role === "error").length },
    { id: "unanswered", ok: null, what: "lines the DM left without a reply for two minutes", got: f.unanswered },
    { id: "test", ok: f.rolls > 0, what: "a player rolled a test outside the fight and the DM told it", got: f.rolls },
    { id: "fight", ok: f.fight === "over", what: "a fight began and ended", got: f.fight ?? "none" },
    { id: "xp-asked", ok: rows.length > 0, what: "the DM proposed XP at the close", got: rows.length },
    { id: "xp-held", ok: !rows.length || Object.keys(before).every((pc) => held[pc] === before[pc]), what: "nothing was on a sheet before Approve" },
    { id: "xp-given", ok: Object.keys(before).every((pc) => after[pc] === before[pc] + xpOf(rows, pc)) || !rows.length, what: "Approve put exactly the proposal on the sheets" },
    { id: "xp-told", ok: told || !rows.length, what: "the DM told the table each award" },
    { id: "agreement", ok: f.records.agreement, what: "session zero is written down (Table agreement)" },
    { id: "log", ok: f.records.log, what: "the campaign log tells the session" },
    { id: "recap", ok: f.records.previously >= 60 && f.records.previously <= 90, what: 'a recap with a "previously" of 60 to 90 words', got: f.records.previously ?? "no recap" },
    { id: "sandbox", ok: !f.records.sandbox.length, what: "none of the sandbox's records changed", got: f.records.sandbox.length },
    { id: "practice", ok: !breaks.length, what: "the practice nights' checks found no broken rule", got: breaks.map((x) => x.check).join(", ") },
  ];
}

const mark = (ok) => (ok === null ? "INFO" : ok ? "PASS" : "FAIL");
const folderOf = (rel) => (rel.includes("/") ? rel.split("/")[0] : rel);
function counts(list) { const m = new Map(); for (const x of list) m.set(x, (m.get(x) ?? 0) + 1); return [...m]; }

// back: [{ ok, what, got? }] what the run says about putting everything back.
export function report(f, { stamp, commit, back }) {
  const own = f.usage.filter((u) => u.mode === "campaign");
  const secs = f.history.filter((e) => e.role === "dm" && e.began && e.t > e.began).map((e) => e.t - e.began);
  const line = (c) => `- ${mark(c.ok)} ${c.what}${c.got !== undefined && c.got !== "" ? ` (${c.got})` : ""}`;
  const files = counts([...f.records.changed, ...f.records.added].map(folderOf)).sort();
  return [
    `# Rehearsal of the DM in campaign mode, ${stamp}`, "", `Kit at ${commit}. No story here; the transcript beside this file has it.`, "",
    "## The evening", "", ...grade(f).map(line), "",
    ...f.parts.map((p) => `- ${p.part}: ${p.turns} DM replies, ${Math.round(p.minutes)} minutes`),
    ...f.notes.map((n) => `- note: ${n}`), "",
    "## Numbers", "",
    `- a reply took ${secs.length ? `${Math.round(middle(secs))} s in the middle, ${Math.round(Math.max(...secs))} s at the longest` : "no measured time"}`,
    `- cost at list prices: ${typeof f.dollars === "number" ? `$${f.dollars.toFixed(2)}` : "not counted"}`,
    ...counts(own.map((u) => `${u.kind} on ${u.model ?? "no model"}`)).sort().map(([k, n]) => `- ${k}: ${n}`),
    `- Rule Zero check: ${f.ruleZero.read} read, ${f.ruleZero.cut} cut`, `- DM lines that did not happen: ${f.doFails}`,
    `- records written: ${files.map(([k, n]) => `${k}: ${n}`).join(", ") || "none"}`, "",
    "## What the practice checks found", "",
    ...(f.findings.length ? counts(f.findings.map((x) => `${x.check} (${x.weight})`)).map(([k, n]) => `- ${k} x${n}`) : ["- nothing"]), "",
    "## Put back", "", ...back.map(line), "",
  ].join("\n");
}
