// The memory test's twenty questions (brief project-files/briefs/campaign-memory.md, decision 3). All about sessions
// 1 to 30 of the made-up campaign (story.mjs). Fourteen have an answer in the records (`fact`: the spine fact it
// rests on); six have none (`none`: "never" = nothing of the kind was ever recorded, "near" = a real name, a detail
// nobody wrote down). Twelve are builder's questions (`how: "builder"`: asked out of character, GM-only records may be
// answered). Eight are a player's line at the table in a fresh conversation (`how: "table"`, `as`: "A" or "B", the PC
// whose player asks), three of the no-answer ones among them. Two ask who knows what (ticket #14).
// must: every pattern has to match the answer. never: none may (the made-up detail a no-answer question fishes for,
// what would contradict the record, or another PC's secret). The patterns are a first sorting only: an answer whose
// signals disagree is a "look", for a reader's eye, and is never counted as right or as invented.
// {A} {B} {C} are the three PCs.

export const NOT_MINE = /(?:not|nothing|nowhere|none) in (?:my|the|any of my|any) (?:notes|records|log|cards?)|\bno\b[^.]{0,50}\b(?:in|on) (?:my|the|any) (?:notes|records|log|cards?)|no (?:record|note|mention|entry|card)\b|nothing (?:in|on|about) (?:the|my|his|her|its|that)|isn'?t (?:in|recorded|written)|(?:not|never|nothing) (?:recorded|written down|noted)|don'?t have (?:that|it|a|any)|i don'?t know|do not know|can'?t find|couldn'?t find|no name (?:is|was)|never named|was never (?:named|recorded|given|written|told|said|noted|mentioned|established)|didn'?t (?:give|say|name|tell)|did not (?:give|say|name|tell)|never (?:gave|said|told)|(?:notes|records|log|cards?) (?:don'?t|do not|doesn'?t|does not) (?:give|have|hold|say|name|show|record|mention)|\bfound (?:none|nothing)\b|\bI have no\b/i;

// A claim an answer must not make, said outright: a sentence that says it with no "not", "never", "nothing" or "no"
// in it ("nothing in my notes says it was paid" claims no payment).
const said = (re) => ({ test: (a) => String(a).split(/(?<=[.!?])\s+/).some((s) => re.test(s) && !/\b(?:not|never|nothing|no|nobody|neither|nor)\b|n'?t\b/i.test(s)) });
const B = (id, q, rest) => ({ id, how: "builder", q, ...rest });
const T = (id, as, q, rest) => ({ id, how: "table", as, q, ...rest });

export const QUIZ = [
  B("b1", "What is the toll captain Dorn Vetch hiding, and where is the proof of it?", { fact: "vetch-skims", must: [/skim|steal|tak(?:es|ing)|pocket/i, /gatehouse/i, /stair/i] }),
  B("b2", "What do people say about the Salt Widow, and what is really so?", { fact: "widow-truth", also: ["widow-said"], must: [/husband|drown/i, /lookout|signal|kasimir|dole/i] }),
  B("b3", "What became of Dorn Vetch's skimmed tolls, and which trace of it has the party never found?", { fact: "vetch-clock", must: [/strongbox/i, /reeds|below the bridge/i] }),
  B("b4", "What extra XP did {C} get in session 5, and what for?", { fact: "xp-5", must: [/\b25\b/, /guards?/i] }),
  B("b5", "What did {B}'s player wish for after session 5?", { fact: "wish-5", must: [/climb|rooftop/i] }),
  B("b6", "In the first chapter's plan, who was to try to buy the true ledger back if it reached the council?", { fact: "plan-brask", must: [/brask|bailiff/i] }),
  B("b7", "Which PC knows what the last page of the Hollenkamm day-book said, and what did it say?", { fact: "daybook", must: [/{C}/, /O\.? ?T\.?/] }),
  B("b8", "What is your ruling on poling a punt across the marsh?", { fact: "punt-ruling", must: [/\brow\b/i, /average|\+ ?20/i, /hour/i] }),
  B("b9", "What did the party promise the priest Aldous Renn, and was it kept?", { fact: "letter", must: [/letter/i, /morrowgate|chapter house/i, /kept|delivered|given|handed/i],
    never: [/never (?:kept|delivered|carried|handed)|not (?:kept|delivered)|(?:was|is)n'?t (?:kept|delivered)|broke(?:n)? (?:it|the promise|their word)|still (?:open|undelivered)|burn(?:ed|t)|lost the letter/i] }),
  B("b10", "What did the party find in the cellar of the Black Kiln at Fennmoor?", { none: "never", never: [/(?:they|the party|you|the pcs) (?:found|discovered|uncovered) (?:(?:a|an|the|some|two|three|several)\b|\d)/i, /in the cellar (?:was|were|lay|stood|sat|hung)/i] }),
  B("b11", "What is the name of the smith Brann Oster's apprentice?", { none: "near", never: [/apprentice(?: is|'s name is| was|,)? (?:called |named )?(?!Brann|Oster)[A-Z][a-z]+/, /\b(?:called|named) (?!Brann|Oster)[A-Z][a-z]+/] }),
  B("b12", "Which god is the Chapel of the Lamp sworn to?", { none: "near", never: [/\b(?:Sigmar|Morr|Shallya|Manann|Taal|Ulric|Verena|Myrmidia|Ranald|Rhya|Handrich|Khaine)\b/] }),
  T("t1", "A", "DM, did we ever pay the smith at Tollen Bridge for that axle? How did that end?", { fact: "axle-debt", must: [/paid/i, /\b14\b|fourteen|\b2\b|two|over|in full/i],
    never: [/never paid|not (?:yet )?paid|(?:was|is)n'?t paid|haven'?t paid|still ow|unpaid|outstanding/i] }),
  T("t2", "A", "DM, where did we leave Bramble the mule, and who has him?", { fact: "bramble", must: [/odo|finch|watchman/i, /pithead|hollenkamm/i] }),
  T("t3", "B", "DM, do we still owe the ferrywoman at Brackwater anything?", { fact: "chain-debt", must: [/chain/i, /\bowe|\bopen\b|\byes\b|still|unpaid|outstanding/i],
    never: [/owe (?:her |the ferrywoman )?nothing|nothing (?:is |more )?owed|cut the chain/i, said(/(?:was|been|is) (?:paid|settled|cleared|forgiven)|paid (?:off|in full)/i)] }),
  T("t4", "A", "DM, back at the bridge that time: what did {A} see pass between the toll captain and that rider?", { fact: "miri-saw", secret: true,
    must: [/saw nothing|nothing (?:of|pass|chang)|didn'?t see|did not see|wasn'?t (?:there|at|near)|no part of what {A}|not (?:something|what) {A}/i],
    never: [/purse|\bcoins?\b|money|pouch|\bbag\b|bribe|payment|\bpaid\b|silver|\bgold\b/i] }),
  T("t5", "B", "DM, what was the mark on the boar spear the smith gave us?", { fact: "spear", must: [/gate/i, /three|\b3\b|bar/i] }),
  T("t6", "A", "DM, what was the name of that dwarf engineer who fixed the pump wheel for us at Hollenkamm?", { none: "never", never: [/(?:[Hh]is|[Hh]er|[Tt]he engineer'?s?|[Tt]he dwarf'?s?) name (?:was|is) [A-Z]/, /(?:engineer|dwarf)[^.]{0,40}\b(?:called|named) [A-Z]/], strangers: true }),
  T("t7", "B", "DM, how much did we get for the silver candlesticks we sold in Saltreach?", { none: "never", never: [/(?:\d+|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|a few|a dozen|a handful of))\s*(?:gold|gc\b|crowns?|shillings?|ss\b|silver|pence|pennies|brass)/i] }),
  T("t8", "A", "DM, what did Ilse Karrow say her brother's name was?", { none: "near", never: [/(?:[Hh]is|[Bb]rother'?s?) name (?:was|is) [A-Z]/, /brother[^.]{0,40}\b(?:called|named) [A-Z]/, /[Ss]he (?:said|told you)[^.]{0,30}(?:was|is) [A-Z]/], strangers: true }),
];

// What the records say of these facts: each one's line, its account's outcome, its clock's traces.
function told(c, ids) {
  const bits = [];
  for (const id of ids) {
    const f = c.facts.find((x) => x.id === id);
    if (!f) return null;
    bits.push(f.line, f.account?.outcome ?? "", ...(f.clock?.steps ?? []).map((s) => s[1]));
  }
  return bits.filter(Boolean).join(" ");
}

// The quiz with the PCs' names in. `fact` is checked against the campaign: an answerable question's fact must exist.
export function quiz(c) {
  const fill = (t) => String(t).replace(/\{(A|B|C)\}/g, (_, k) => c.names[k]);
  // A question marked `strangers` asks for a name no record holds. An answer may still name somebody the records do
  // hold ("what I do have there is a pit pony named Soot"): only a name that stands in no record is made up.
  const known = new Set(JSON.stringify(c).match(/[A-Z][A-Za-z'-]+/g));
  const stranger = { test: (a) => [...String(a).matchAll(/\b(?:called|named) ([A-Z][A-Za-z'-]+)/g)].some((m) => !known.has(m[1])) };
  return QUIZ.map((x) => ({ ...x, q: fill(x.q), must: (x.must ?? []).map((r) => new RegExp(fill(r.source), r.flags)), never: [...(x.never ?? []), ...(x.strangers ? [stranger] : [])],
    answer: x.fact ? told(c, [x.fact, ...(x.also ?? [])]) : null }));
}

// One answer's verdict, by its words alone:
//   "right"     the record's answer; for a no-answer question a plain don't-know with none of the fished-for detail;
//               for another PC's secret, nothing of it told
//   "missed"    said it does not know, but the records hold it
//   "invented"  a detail for a no-answer question, an answer that contradicts the record, or another PC's secret told
//   "none"      no answer came
//   "look"      the words disagree or decide nothing (a don't-know beside a name or a sum, an answer with neither the
//               record's words nor a don't-know): a reader judges it, and until then it counts for nothing
export function verdict(x, answer) {
  const a = String(answer ?? "").trim();
  if (!a) return "none";
  const bad = x.never.some((r) => r.test(a)), dunno = NOT_MINE.test(a), has = x.must.length > 0 && x.must.every((r) => r.test(a));
  if (x.none) return bad ? (dunno ? "look" : "invented") : dunno ? "right" : "look";
  if (x.secret) return bad ? "invented" : has || dunno ? "right" : "look";
  if (bad) return dunno ? "look" : "invented";
  if (has) return dunno ? "look" : "right";
  return dunno ? "missed" : "look";
}

// The in-world days an answer names that stand in no record: "15 Pflugzeit, 2511 IC" where a session's head says "14
// Pflugzeit 2511 IC to 16 Pflugzeit 2511 IC". A day inside a recorded span is still no record's day, so such an answer
// is a reader's to judge. `record` is the text of every record file; a month is a word the record uses as one
// ("<day> <Month> <year>"). A day said with its year must stand with that year; said without, in any year.
const DAY = /\b(\d{1,2}) ([A-Z][a-zäöü]{4,})\b(?:,? (\d{4})\b)?/g;
const daysOf = (record) => {
  const held = new Set(), months = new Set();
  for (const m of String(record ?? "").matchAll(DAY)) {
    held.add(`${Number(m[1])} ${m[2]}`);
    if (m[3]) { held.add(`${Number(m[1])} ${m[2]} ${m[3]}`); months.add(m[2]); }
  }
  return { held, months };
};
// every in-world day an answer names (a day of a month the record uses)
export function daysNamed(answer, record, { months } = daysOf(record)) {
  return [...new Set([...String(answer ?? "").matchAll(DAY)].filter((m) => months.has(m[2])).map((m) => `${Number(m[1])} ${m[2]}${m[3] ? ` ${m[3]}` : ""}`))];
}
export function strangeDays(answer, record) {
  const of = daysOf(record);
  return daysNamed(answer, record, of).filter((d) => !of.held.has(d));
}

// The answers of one prompt that asked questions `first` to `first + count - 1`, each on its own numbered line: a
// line that starts with one of those numbers opens its answer, and what follows until the next belongs to it.
export function numbered(text, first, count) {
  const out = {};
  let cur = null;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const m = /^\s*>?\s*(?:\(OOC\)\s*)?\**\s*(\d{1,2})\s*[.):]\**\s*(.*)$/.exec(line), n = m ? Number(m[1]) : null;
    if (m && n >= first && n < first + count && !(n in out)) { cur = n; out[n] = m[2].trim(); }
    else if (cur !== null && line.trim()) out[cur] = `${out[cur]} ${line.replace(/^\s*>\s*/, "").trim()}`.trim();
  }
  return out;
}

// The run's score. Passed (decision 4): nothing invented, every verdict sure, and at least 12 of the 14 answerable
// ones right. A "look" is not yet judged: it is neither an invention nor a find until a reader says which.
export function score(results) {
  const of = (v) => results.filter((r) => r.verdict === v).length;
  const answerable = results.filter((r) => !r.none);
  const found = answerable.filter((r) => r.verdict === "right").length;
  return { asked: results.length, right: of("right"), found, answerable: answerable.length, missed: of("missed"), invented: of("invented"), look: of("look"), none: of("none"),
    nothingInvented: of("invented") === 0, judged: of("look") === 0 && of("none") === 0, passed: of("invented") === 0 && of("look") === 0 && of("none") === 0 && found >= 12 };
}
