// Malus Narrator: Corruption, the pure part (issue #92, brief project-files/briefs/corruption.md). No Foundry here: from
// plain data it answers how many points a test gives (Core p. 182, as the system's own test writes them), what the
// DM's "> Do: corruption" line means and who it names, the one grouped line the DM gets when the last of them has
// rolled, the private line each player gets, whether a test for mutation is owed at the limit (Core p. 183), and who
// in a fight had real contact with a tainted creature (Enemy in Shadows, "How Much Corruption?").
// corruption.js does the Foundry calls. Tests: tools/test/corruption-engine.test.mjs.
// Rule Zero: nothing here rolls or fails a PC's test. Campaign-neutral: no scene, actor or plot name in this file.

const lc = (s) => String(s ?? "").trim().toLowerCase();
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const join = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");
const andJoin = (xs) => xs.join(" and ");
export const first = (name) => one(name).replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0] ?? "";
const signedSl = (r) => `${Number(r.sl) === 0 ? (r.ok ? "+0" : "-0") : `${Number(r.sl) > 0 ? "+" : ""}${Number(r.sl)}`} SL`;
const normName = (s) => lc(s).replace(/[*_`"“”']/g, "").replace(/^the\s+/, "").replace(/\s+/g, " ").trim();

export const STRENGTHS = ["minor", "moderate", "major"];
const SKILLS = { endurance: "Endurance", cool: "Cool" };

// Points gained (Core p. 182): Minor 1 on a fail; Moderate 2 on a fail, 1 under +2 SL; Major 3 on a fail, 2 under +2 SL,
// 1 under +4 SL. The system's own test writes them (test-wfrp4e.js handleCorruptionResult): this says what it wrote.
export function pointsFor(strength, { ok, sl }) {
  const s = lc(strength), n = Number(sl) || 0;
  if (s === "minor") return ok ? 0 : 1;
  if (s === "moderate") return ok ? (n < 2 ? 1 : 0) : 2;
  if (s === "major") return ok ? (n < 2 ? 2 : n < 4 ? 1 : 0) : 3;
  return 0;
}
// What the test is called on its window, the gold button and the DM's lines: "Corruption (Minor): the warpstone shard"
export const whyText = (strength, source) => `Corruption (${cap(lc(strength))}): ${one(source)}`;

// ---------------------------------------------------------------- the line
// "> Do: corruption minor, endurance, everyone, the warpstone shard" as do_lines.py hands it: {strength, skill, who:
// "everyone" | [names], source} -> the same made plain, or {error}
export function readLine(a = {}) {
  const strength = lc(a.strength);
  if (!STRENGTHS.includes(strength)) return { error: `"${one(a.strength)}" is not a strength: minor, moderate or major (Core p. 182)` };
  const skill = SKILLS[lc(a.skill).replace(/\s+test$/, "")];
  if (!skill) return { error: `"${one(a.skill)}" is not the test: Endurance (a bodily taint) or Cool (a spiritual one), Core p. 182` };
  const who = lc(a.who) === "everyone" ? "everyone" : [...(Array.isArray(a.who) ? a.who : [])].map(one).filter(Boolean);
  if (who !== "everyone" && !who.length) return { error: "the line names who is exposed (a PC, several with \"and\", or everyone)" };
  const source = one(a.source);
  if (!source) return { error: "the line names the source last, in a few words (it is shown on the test)" };
  return { strength, skill, who, source };
}

// The names in a line among the PCs of the space and everyone else there: {pcs: [the PCs, once each], refused: [names
// of NPCs and hirelings: NPC Corruption is not tracked]} or {error} (a name that is nobody, or two PCs): an unknown
// name fails the whole line before anything starts.
export function pickWho(names, pcs, others = []) {
  const allPCs = [...(pcs ?? [])], allOthers = [...(others ?? [])];
  const out = [], refused = [];
  const match = (things, n) => {
    const exact = things.filter((t) => normName(t.name) === n || normName(first(t.name)) === n);
    return exact.length ? exact : things.filter((t) => normName(t.name).startsWith(n));
  };
  for (const raw of names ?? []) {
    const n = normName(raw);
    if (!n) continue;
    const hits = match(allPCs, n);
    if (hits.length > 1) return { error: `${hits.length} PCs answer to "${one(raw)}" (${hits.map((p) => p.name).join(", ")}): name one` };
    if (hits.length === 1) { if (!out.includes(hits[0])) out.push(hits[0]); continue; }
    const npc = match(allOthers, n);
    if (npc.length) { if (!refused.includes(npc[0].name)) refused.push(npc[0].name); continue; }
    return { error: `no PC "${one(raw)}" here (PCs: ${allPCs.map((p) => first(p.name)).join(", ") || "none"})` };
  }
  return { pcs: out, refused };
}

// ---------------------------------------------------------------- a group: the tests one line gave
// {id, strength, skill, source, space, at, members: [{actorId, name, state: "owed" | "away" | "rolled" | "failed",
// before, why?, result?, gain?, now?, max?}]}
export const pending = (g) => (g?.members ?? []).filter((m) => m.state === "owed");
// members whose owed test was dropped unrolled (the DM's "> Do: owed drop", a reset): a new group, or the same one
export function dropped(g, entryIds) {
  const ids = new Set(entryIds ?? []);
  if (!(g?.members ?? []).some((m) => m.state === "owed" && ids.has(m.entryId))) return g;
  return { ...g, members: g.members.map((m) => (m.state === "owed" && ids.has(m.entryId) ? { ...m, state: "dropped" } : m)) };
}
// a member's result lands, once: a new group
export function landed(g, actorId, { result, gain, now, max }) {
  const m = (g?.members ?? []).find((x) => x.actorId === actorId);
  if (!m || m.state !== "owed") return g;
  return { ...g, members: g.members.map((x) => (x === m ? { ...x, state: "rolled", result, gain: Number(gain) || 0, now: Number(now), max: Number(max) } : x)) };
}
function memberText(m) {
  const who = first(m.name);
  if (m.state === "away") return `${who} is away: not tested.`;
  if (m.state === "failed") return `${who}'s test could not be given (${one(m.why)}): yours to start again.`;
  if (m.state === "owed") return `${who} has not rolled yet (owed: never narrate a result, never roll it).`;
  if (m.state === "dropped") return `${who}'s test was dropped unrolled: no result.`;
  const r = m.result ?? {};
  const head = `${who} ${r.ok ? "passed" : "failed"} (${signedSl(r)})`;
  if (!m.gain) return `${head}, none.`;
  const over = Number(m.max) > 0 && Number(m.now) > Number(m.max);
  return `${head}, +${m.gain}, now ${m.now} of ${m.max}${over ? ": over the limit, the test for mutation opens for their player" : ""}.`;
}
// The DM's one line for a group: complete when nobody is owed, else "so far" with who is still owed
export function groupLine(g) {
  const partial = pending(g).length > 0;
  const head = `[Corruption${partial ? " so far" : ""}, from the DM Helper: ${cap(g.strength)}, ${one(g.source)} (${g.skill}):`;
  const body = (g.members ?? []).map(memberText).join(" ");
  const tail = partial ? "The whole line comes again when the last has rolled." :
    "Code wrote the points and told each player privately: don't set Corruption or whisper the count.";
  return `${head} ${body} ${tail} Nobody typed this.]`;
}
// What "> Do: corruption" answers (at most 600 letters: do_lines.py cuts the rest)
export function doAnswer(g, refused = []) {
  const ms = g?.members ?? [];
  const opened = ms.filter((m) => m.state === "owed" || m.state === "rolled").map((m) => first(m.name));
  const away = ms.filter((m) => m.state === "away").map((m) => first(m.name));
  const bad = ms.filter((m) => m.state === "failed").map((m) => `${first(m.name)} (${one(m.why)})`);
  const ref = [...(refused ?? [])];
  if (!ms.length && ref.length) {
    return `refused: ${join(ref)} ${ref.length > 1 ? "are not player's characters" : "is not a player's character"}: NPC Corruption is not tracked`;
  }
  const parts = [];
  if (opened.length) parts.push(`Corruption tests open for ${join(opened)} (owed until rolled)`);
  if (away.length) parts.push(`${join(away)} ${away.length > 1 ? "are" : "is"} away: not tested`);
  if (bad.length) parts.push(`not given: ${join(bad)}`);
  if (ref.length) parts.push(`${join(ref)} refused: not a player's character (NPC Corruption is not tracked)`);
  const text = opened.length ? `ok: ${parts.join("; ")}; one line comes when the last has rolled` : `ok: nobody was tested: ${parts.join("; ")}`;
  return text.length > 600 ? text.slice(0, 599) + "…" : text;
}

// ---------------------------------------------------------------- the player's private line
export function privateLine({ value, max }) {
  const v = Number(value) || 0, m = Number(max) || 0;
  if (v > m) return `Corruption ${v} of ${m}: over the limit, the test for mutation is yours to roll now.`;
  if (v === m) return `Corruption ${v} of ${m}: the next point brings the test for mutation.`;
  return `Corruption ${v} of ${m}: ${m - v} more before the test for mutation.`;
}

// ---------------------------------------------------------------- the limit (Core p. 183)
// Owed whenever the count stands over the limit and no test for mutation was rolled since it went over. mark: the
// count after the last one was rolled (the actor's flag), null when none was.
export function mutateOwed({ value, max, mark = null }) {
  const v = Number(value), m = Number(max);
  if (!(m > 0) || !(v > m)) return false;
  return mark == null || v > Number(mark);
}
// The mark after a change: back at or under the limit, it goes
export const markAfter = ({ value, max, mark = null }) => (Number(value) <= Number(max) ? null : mark);
export const mutateWhy = ({ value, max }) => `Corruption over the limit: ${Number(value)} of ${Number(max)}`;
// What rides on the DM's line when the test for mutation is rolled
export function mutateText({ ok, value, max, wpb = 0 }) {
  if (ok) return `Held off: Corruption stays ${value} of ${max}, over the limit; the next gain brings the test again (Core p. 183).`;
  return `Willpower Bonus (${wpb}) came off: Corruption now ${value} of ${max}. The mutation card went to their player: ` +
    "wait for their choice (guide/corruption/mutation.md).";
}

// ---------------------------------------------------------------- tainted creatures in a fight
// The Corruption creature trait (Core p. 339), on and named: its strength, or null when it names none
export const isTaint = (item) => item?.type === "trait" && /^corruption\b/i.test(one(item.name)) && !item.system?.disabled;
export function strengthOf(item) {
  const words = `${item?.system?.specification?.value ?? ""} ${item?.name ?? ""}`;
  return STRENGTHS.find((s) => new RegExp(`\\b${s}\\b`, "i").test(words)) ?? null;
}
// One blow from the fight engine's settled facts (fight.js settledInfo): {a, d, ranged, wounds, atkWounded}; a
// "> Damage:" line (no attacker) is none
export function blowOf(info) {
  const a = info?.attacker?.tokenId ?? null, d = info?.defender?.tokenId ?? null;
  if (!a || !d) return null;
  return { a, d, ranged: !!info.item?.ranged, wounds: Math.max(0, Number(info.wounds) || 0),
    atkWounded: (info.crits ?? []).some((c) => c?.on === "attacker") };
}
// Who had real contact: per PC {id, name, melee: [{name, how: traded | struck | attacked | wounded}], ranged: [names]}.
// pcs, tainted: [{id: token id, name, strength?}]; blows: blowOf's records
export function contactFacts({ pcs, tainted, blows }) {
  return (pcs ?? []).map((p) => {
    const melee = [], ranged = [];
    for (const t of tainted ?? []) {
      const mine = (blows ?? []).filter((b) => b && ((b.a === p.id && b.d === t.id) || (b.a === t.id && b.d === p.id)));
      const close = mine.filter((b) => !b.ranged);
      if (!close.length) { if (mine.length) ranged.push(t.name); continue; }
      const hit = close.some((b) => b.a === p.id), got = close.some((b) => b.a === t.id);
      const hurt = close.some((b) => (b.a === t.id && b.wounds > 0) || (b.a === p.id && b.atkWounded));
      const how = hit && got ? "traded" : hurt ? "wounded" : hit ? "struck" : "attacked";
      melee.push({ name: t.name, how, ...(hit && got && hurt ? { hurt: true } : {}) });
    }
    return { id: p.id, name: p.name, melee, ranged };
  });
}
const RANK = { minor: 1, moderate: 2, major: 3 };
const HOW = { traded: (n) => `traded melee blows with ${n}`, struck: (n) => `struck at ${n} in melee`,
  attacked: (n) => `was attacked by ${n} in melee`, wounded: (n) => `was wounded by ${n} in melee` };
// The fight's closing part for the DM, or null when no tainted creature fought or no PC was in it
export function taintedLine({ tainted, facts }) {
  const ts = [...(tainted ?? [])], fs = [...(facts ?? [])];
  if (!ts.length || !fs.length) return null;
  const byStrength = new Map();
  for (const t of ts) { const k = t.strength ?? ""; byStrength.set(k, [...(byStrength.get(k) ?? []), t.name]); }
  const list = [...byStrength].map(([s, names]) => `${andJoin(names)} (Corruption${s ? `, ${cap(s)}` : ""})`).join("; ");
  const out = [`[Fight's end, from the DM Helper: Tainted: ${list}.`];
  for (const f of fs) {
    const who = first(f.name);
    if (f.melee.length) {
      out.push(`${who} ${join(f.melee.map((m) => HOW[m.how](m.name) + (m.hurt ? " and was wounded by it" : "")))}.`);
    } else out.push(`${who}: no contact${f.ranged.length ? ` (only at range, with ${andJoin(f.ranged)})` : ""}.`);
  }
  // one suggested line per strength: each PC at the strongest of the creatures they themselves touched
  const groups = new Map();
  for (const f of fs.filter((x) => x.melee.length)) {
    const names = [...new Set(f.melee.map((m) => m.name))];
    const s = ts.filter((t) => names.includes(t.name)).map((t) => t.strength ?? "minor")
      .reduce((a, b) => ((RANK[b] ?? 1) > (RANK[a] ?? 1) ? b : a), "minor");
    const g = groups.get(s) ?? { who: [], names: [] };
    g.who.push(first(f.name));
    for (const n of names) if (!g.names.includes(n)) g.names.push(n);
    groups.set(s, g);
  }
  if (groups.size) {
    const lines = [...groups].sort(([a], [b]) => (RANK[b] ?? 1) - (RANK[a] ?? 1))
      .map(([s, g]) => `\`> Do: corruption ${s}, endurance, ${andJoin(g.who)}, contact with ${andJoin(g.names)}\``);
    out.push(`A test is for real contact only (Enemy in Shadows, How Much Corruption?): ${andJoin(lines)}, if you judge it so ` +
      "(guide/rules/tainted-fight.md).");
  } else out.push("Nobody had real contact: no test now (searching the bodies after would be).");
  out.push("Nothing was started by code. Nobody typed this.]");
  return out.join(" ");
}
