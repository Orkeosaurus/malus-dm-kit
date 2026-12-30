// The DM's clerk (#58, brief project-files/briefs/dm-clerk.md, "Step 0: the count"): what the DM's book and novel
// look-ups cost, worked out from Claude Code's transcripts of the DM's conversations. Pure: it takes transcript lines
// and usage lines, it opens no file (count-lookups.mjs does). Test: node --test tools/test/clerk-count.test.mjs
//
// How a look-up is priced:
// - A request that did nothing but look things up is a request the DM would not have made: all its tokens count.
// - What a look-up put into the conversation is read again by every later request, until a fresh conversation or a
//   squeeze: its tokens count once for each of them (never for a request already counted whole above).
// - With the clerk, a chain of look-ups in one turn becomes one call, and ANSWER tokens stay in the conversation.

export const KINDS = {
  book: "books, the ones a clerk would answer from",
  novel: "the novels and their guides",
  adventure: "books, an adventure's text (no clerk gives those)",
  screen: "the GM screen quick reference (stays as it is)",
  digest: "the book digests",
  guide: "the guide, its parts, the procedures",
  records: "the DM's own records",
  other: "anything else",
};
export const LOOKUPS = ["book", "novel"];                                   // what the clerk takes over (decision 5)
export const WIDE = [...LOOKUPS, "adventure", "screen", "digest"];          // the most that could be called a look-up
export const ANSWER = 250;               // tokens a clerk's answer leaves in the conversation (the brief's figure)
const ASK = 120;                         // tokens the DM writes to ask
const CLERK = { input: 15000, output: 300 };   // the clerk's own Haiku call: 10,000 words of pages at most, 120 back
const PLAY_GAP = 600;                    // seconds: a longer silence between two DM turns is not play
const LOOKERS = new Set(["Read", "Grep", "Glob"]);
const ADVENTURE = /nightofblood|iflookscouldkill|oneshotsofthereikland|roughnights|ashesofmiddenheim|spiresofaltdorf|plunderedvaults|empire_in_ruins_release|foundry_wfrp4e-eis/;

const norm = (p) => String(p ?? "").trim().replace(/\\/g, "/").replace(/\/+/g, "/").toLowerCase();
const isRooted = (s) => /^([a-z]:|\/|~)/.test(s);
const join = (dir, rest) => (!rest ? dir : !dir || isRooted(norm(rest)) ? rest : `${dir}/${rest}`);

// A path the DM opened -> {kind, book}; kind "whole" is the DM's folder itself (the answer says what was found).
export function sortPath(p) {
  const s = norm(p);
  const m = s.match(/(?:^|\/)(?:malus dm|dm-kit)(?:\/(.*))?$/);
  if (!m && isRooted(s)) {
    return /warhammer fantasy roleplay\/(\d - |2nd edition)|\.pdf$/.test(s) ? { kind: "book", book: "(an original PDF)" } : { kind: "other" };
  }
  const rel = (m ? m[1] ?? "" : s).replace(/^(\.\/|\*\*\/)+/, "").replace(/\/$/, "");
  if (!rel || rel === "." || /^[*{]/.test(rel)) return { kind: "whole" };
  const [top, ...rest] = rel.split("/");
  if (top === "books") {
    const name = rest.join("/");
    if (!name || /^[*{]/.test(name)) return { kind: "book", book: "(all books)" };
    if (/wfrp_gmscreen_panels/.test(name)) return { kind: "screen" };
    return ADVENTURE.test(name) ? { kind: "adventure" } : { kind: "book", book: name.replace(/\.(txt|json)$/, "") };
  }
  if (top === "lore") return { kind: "novel", book: rest[0] === "text" ? "(the novels' text)" : "(the novels' guides)" };
  if (top === "digests") return { kind: "digest" };
  if (top === "guide" || top === "procedures" || rel === "claude.md") return { kind: "guide" };
  return { kind: "records" };
}

// What a search of the whole folder found: the books or novels when a line comes from one, else the records.
function sortFound(text) {
  let first = null;
  for (const line of String(text ?? "").split("\n")) {
    const m = norm(line.slice(0, 200)).match(/(?:^|\/)((?:books|lore|digests|guide|procedures)\/[^:]*)/);
    if (!m) continue;
    const got = sortPath(m[1]);
    if (LOOKUPS.includes(got.kind)) return got;
    first ??= got;
  }
  return first ?? { kind: "records" };
}

// A Read, Grep or Glob with its answer's text -> {kind, book, words}; null for any other tool. saved: file name ->
// what an answer too long to show was about (Claude Code writes it to a file, which the DM then reads).
export function sortCall(call, text = "", saved = new Map()) {
  if (!LOOKERS.has(call?.name)) return null;
  const i = call.input ?? {};
  const target = call.name === "Read" ? i.file_path : join(i.path, call.name === "Grep" ? i.glob : i.pattern);
  const words = call.name === "Grep" && i.pattern ? String(i.pattern) : null;
  const s = norm(target);
  let got = /\/tool-results\//.test(s) ? saved.get(s.split("/").pop()) ?? { kind: "other" } : sortPath(target);
  if (got.kind === "whole") got = sortFound(text);
  return { ...got, words };
}

const n = (v) => (typeof v === "number" && v > 0 ? v : 0);
const textOf = (c) => (typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => (typeof b?.text === "string" ? b.text : "")).join("\n") : "");
const secs = (iso) => Date.parse(iso ?? "") / 1000;

// One transcript, line by line: feed(line) for each, then end() -> [request], oldest first, the main conversation's only:
// {id, t, before, turn, turnAt, part, session, model, usage, in, out, calls: [{name, chars, at, look}]}
// part goes up at each squeeze: what was read before it is no longer re-read.
export function reader(session) {
  const reqs = [], byId = new Map(), callById = new Map(), saved = new Map();
  let turn = 0, turnAt = NaN, part = 0, last = NaN;
  const squeezed = () => { if (reqs.some((r) => r.part === part)) part++; };
  return {
    feed(line) {
      if (!line) return;
      let e;
      try { e = JSON.parse(line); } catch { return; }
      if (e?.isSidechain) return;
      const t = secs(e?.timestamp);
      if (e?.type === "system" && e.subtype === "compact_boundary") return void squeezed();
      if (e?.type === "user") {
        const c = e.message?.content;
        const results = Array.isArray(c) ? c.filter((b) => b?.type === "tool_result") : [];
        for (const b of results) {
          const call = callById.get(b.tool_use_id);
          if (!call || call.at !== null) continue;
          const text = textOf(b.content);
          call.chars = text.length;
          call.at = t;
          call.look = sortCall(call, text, saved);
          const m = call.look && text.match(/saved to:?\s*(.+?\.(?:txt|json))/i);
          if (m) saved.set(norm(m[1]).split("/").pop(), { kind: call.look.kind, book: call.look.book });
        }
        if (!results.length && !e.isMeta) {
          if (e.isCompactSummary) return void squeezed();
          turn++;
          turnAt = t;
        }
        if (t) last = t;
        return;
      }
      if (e?.type !== "assistant" || !e.message?.id || !e.message.usage) return;
      const m = e.message, u = m.usage;
      if (m.model === "<synthetic>") return;           // Claude Code's own error lines, no request
      let r = byId.get(m.id);
      if (!r) {
        r = { id: m.id, t, before: last || t, turn, turnAt, part, session, model: m.model, usage: {}, calls: [] };
        byId.set(m.id, r);
        reqs.push(r);
      }
      const cc = u.cache_creation ?? {};
      for (const [k, v] of Object.entries({ input: u.input_tokens, cache_read: u.cache_read_input_tokens,
        cache_write: u.cache_creation_input_tokens, output: u.output_tokens,
        cache_write_1h: cc.ephemeral_1h_input_tokens, cache_write_5m: cc.ephemeral_5m_input_tokens })) {
        r.usage[k] = Math.max(r.usage[k] ?? 0, n(v));
      }
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (b?.type !== "tool_use" || callById.has(b.id)) continue;
        const call = { id: b.id, name: b.name, input: b.input, chars: 0, at: null, look: sortCall(b, "", saved) };
        callById.set(b.id, call);
        r.calls.push(call);
      }
    },
    end() {
      let up = 0;
      reqs.forEach((r, i) => {
        r.in = r.usage.input + r.usage.cache_read + r.usage.cache_write;
        r.out = r.usage.output;
        const was = reqs[i - 1];
        if (was && was.part === r.part + up && r.in < 0.6 * was.in) up++;    // a squeeze no line told of
        r.part += up;
      });
      return reqs;
    },
  };
}

// PRICES of dm-kit/panel/usage_report.py (its own text), dollars per million tokens: one list, kept there.
export function pricesFrom(py) {
  const m = String(py).match(/^PRICES = (\{[\s\S]*?^\})/m);
  return JSON.parse(m[1].replace(/,(\s*\})/g, "$1"));
}
const priceOf = (prices, model) => Object.entries(prices).find(([k]) => String(model ?? "sonnet").toLowerCase().includes(k))?.[1] ?? prices.sonnet;
const dollars = (r, p) => {
  const w1 = r.usage.cache_write_1h, w5 = r.usage.cache_write_5m, rest = Math.max(0, r.usage.cache_write - w1 - w5);
  return (r.usage.input * p.input + r.usage.output * p.output + r.usage.cache_read * p.cache_read
    + (w1 + rest) * p.cache_write_1h + w5 * p.cache_write_5m) / 1e6;
};
const median = (xs, at = 0.5) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * at))] : 0; };

// Characters a token in what the DM's look-ups gave back, measured: a request that only looked things up, and how much
// bigger the next one was. 3.5 when nothing can be measured.
export function charsPerToken(convs) {
  let chars = 0, toks = 0;
  for (const reqs of convs) {
    reqs.forEach((r, i) => {
      const next = reqs[i + 1], c = r.calls.reduce((a, x) => a + x.chars, 0);
      if (!next || next.part !== r.part || next.turn !== r.turn || c < 2000 || !r.calls.every((x) => x.look)) return;
      const grew = next.in - r.in - r.out;
      if (grew > c / 8 && grew < c) { chars += c; toks += grew; }
    });
  }
  return toks ? chars / toks : 3.5;
}

// The count. convs: [[request]] one list a transcript, the oldest first (a request copied into a resumed conversation's
// file counts once, but what it read is still carried there). kinds: the look-ups priced. nightOf(request) -> its kind
// of night. Returns {nights: {night: sums}, all: sums, chains, books}.
export function count(convs, { kinds = LOOKUPS, prices, nightOf = () => "all", ratio = charsPerToken(convs) }) {
  const want = new Set(kinds), seen = new Set(), nights = {}, chains = [], books = {}, turns = new Map();
  const blank = () => ({ turns: 0, requests: 0, seconds: 0, calls: 0, chains: 0, tokens: 0, dollars: 0,
    asked: 0, askedDollars: 0, carried: 0, carriedDollars: 0, clerk: 0, clerkDollars: 0, put: 0 });
  for (const reqs of convs) {
    const mine = reqs.map((r) => r.calls.filter((c) => want.has(c.look?.kind)));
    const only = reqs.map((r, i) => mine[i].length > 0 && mine[i].length === r.calls.length);
    const dup = reqs.map((r) => seen.has(r.id) || !seen.add(r.id));
    const put = reqs.map((r, i) => {
      if (!mine[i].length) return 0;
      const next = reqs[i + 1], guess = mine[i].reduce((a, c) => a + c.chars, 0) / ratio;
      const grew = only[i] && next && next.part === r.part && next.turn === r.turn ? next.in - r.in : 0;
      return grew > 0 ? grew : guess;
    });
    // the later requests that re-read what request i put in: how many, and their price a token (the first one writes it)
    const later = reqs.map((r, i) => {
      let many = 0, cost = 0, wrote = only[i + 1] ?? false;
      for (let j = i + 1; j < reqs.length && reqs[j].part === r.part; j++) {
        if (dup[j] || only[j]) continue;
        const p = priceOf(prices, reqs[j].model);
        many++;
        cost += (wrote ? p.cache_read : p.cache_write_1h) / 1e6;
        wrote = true;
      }
      return { many, cost };
    });
    let chain = null;
    reqs.forEach((r, i) => {
      const p = priceOf(prices, r.model);
      if (put[i]) {                                       // (a copied request's too: it is re-read in this file)
        const s = nights[nightOf(r)] ??= blank();
        s.carried += put[i] * later[i].many;
        s.carriedDollars += put[i] * later[i].cost;
      }
      if (dup[i]) { chain = null; return; }
      const s = nights[nightOf(r)] ??= blank();
      s.requests++;
      s.tokens += r.in + r.out;
      s.dollars += dollars(r, p);
      const key = `${r.session} ${r.turn}`;
      if (!turns.has(key)) { turns.set(key, { t: r.turnAt || r.t, night: nightOf(r) }); s.turns++; }
      if (!mine[i].length) { chain = null; return; }
      s.calls += mine[i].length;
      s.put += put[i];
      if (only[i]) { s.asked += r.in + r.out; s.askedDollars += dollars(r, p); }
      for (const c of mine[i]) {
        const b = books[c.look.book ?? c.look.kind] ??= { calls: 0, chars: 0 };
        b.calls++;
        b.chars += c.chars;
      }
      if (!chain || chain.key !== key || chain.part !== r.part) {
        chain = { key, part: r.part, night: nightOf(r), first: r, requests: 0, own: 0, calls: 0, put: 0, start: r.before, end: r.t, later: null, p };
        chains.push(chain);
        s.chains++;
      }
      chain.requests++;
      chain.own += only[i] ? 1 : 0;
      chain.calls += mine[i].length;
      chain.put += put[i];
      chain.end = Math.max(chain.end, ...mine[i].map((c) => c.at ?? 0));
      chain.later = later[i];
    });
  }
  for (const c of chains) {                               // the same nights with one call and ANSWER tokens a chain
    const s = nights[c.night];
    s.clerk += (c.own ? c.first.in + ASK : 0) + ANSWER * c.later.many;
    s.clerkDollars += (c.own ? c.first.in * c.p.cache_read + ASK * c.p.output : 0) / 1e6 + ANSWER * c.later.cost
      + (CLERK.input * prices.haiku.input + CLERK.output * prices.haiku.output) / 1e6;
  }
  const byNight = {};
  for (const x of turns.values()) (byNight[x.night] ??= []).push(x.t);
  for (const [night, ts] of Object.entries(byNight)) {
    ts.sort((a, b) => a - b).forEach((t, i) => { const gap = t - ts[i - 1]; if (gap <= PLAY_GAP) nights[night].seconds += gap; });
  }
  const all = blank();
  for (const s of Object.values(nights)) for (const k of Object.keys(all)) all[k] += s[k];
  return { nights, all, chains, books, ratio };
}

// Every Read, Grep and Glob by what it opened, each once: {kind: {Read, Grep, Glob, chars}} and the words searched for.
export function opened(convs) {
  const table = {}, words = {}, seen = new Set();
  for (const c of convs.flat().flatMap((r) => r.calls)) {
    if (!c.look || seen.has(c.id)) continue;
    seen.add(c.id);
    const row = table[c.look.kind] ??= { Read: 0, Grep: 0, Glob: 0, chars: 0 };
    row[c.name]++;
    row.chars += c.chars;
    if (c.look.words && WIDE.includes(c.look.kind)) {
      const w = words[c.look.kind] ??= {};
      w[c.look.words] = (w[c.look.words] ?? 0) + 1;
    }
  }
  for (const k of Object.keys(words)) words[k] = Object.entries(words[k]).sort((a, b) => b[1] - a[1]);
  return { table, words };
}

const k = (x) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `${Math.round(x / 1e3)}K` : String(Math.round(x)));
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
export const share = (s) => (s.tokens ? (s.asked + s.carried) / s.tokens : 0);
export const shareDollars = (s) => (s.dollars ? (s.askedDollars + s.carriedDollars) / s.dollars : 0);

// The report, Markdown for the brief's "As counted". Numbers and book names only: no page's text, no search words (a
// word can name a story kept from Dustin, so count-lookups.mjs writes them to a file of their own).
export function report({ main, wide, found, from, to, files, lost }) {
  const a = main.all, L = [];
  const row = (...c) => L.push(`| ${c.join(" | ")} |`);
  const head = (...c) => { row(...c); row(...c.map(() => "---")); };
  L.push(`### The count (${from} to ${to}, ${files} transcripts, ${a.turns} DM turns, ${a.requests} requests)`, "");
  L.push(`**Look-ups cost ${pct(a.asked + a.carried, a.tokens)} of the DM's tokens (${pct(a.askedDollars + a.carriedDollars, a.dollars)} at list prices).** `
    + `With one call and ${ANSWER} tokens a look-up: ${pct(a.clerk, a.tokens)} (${pct(a.clerkDollars, a.dollars)}, the clerk's own Haiku calls in it).`);
  L.push(`Counting adventure texts, the GM screen and the digests too, the most it could be: ${pct(wide.all.asked + wide.all.carried, wide.all.tokens)} `
    + `(${pct(wide.all.askedDollars + wide.all.carriedDollars, wide.all.dollars)}).`, "");
  const under = [share(a), shareDollars(a)].map((x) => x < 0.02);
  L.push(under[0] && under[1] ? "Verdict: UNDER 2%. Dustin is told before any code is written (decision 8)."
    : under[0] || under[1] ? "Verdict: the two figures fall on different sides of 2%. Dustin is told before any code is written (decision 8)."
      : "Verdict: 2% or more. The build goes on (decision 8).", "");
  if (lost?.turns) {
    L.push(`Not counted: ${lost.turns} DM turns in usage.jsonl (${lost.from} to ${lost.to}) whose transcripts are gone; Claude Code deletes one `
      + `after 30 days. The log has their calls by name only: ${lost.Read} Read, ${lost.Grep} Grep, ${lost.Glob} Glob, `
      + `${((lost.Read + lost.Grep + lost.Glob) / lost.turns).toFixed(2)} a turn (the counted turns: ${lost.rate.toFixed(2)}).`, "");
  }
  head("What Read, Grep and Glob opened", "Read", "Grep", "Glob", "Tokens put in");
  for (const [kind, name] of Object.entries(KINDS)) {
    const r = found.table[kind];
    if (r) row(name, r.Read, r.Grep, r.Glob, k(r.chars / main.ratio));
  }
  L.push("");
  head("Kind of night", "DM turns", "Hours of play", "Look-ups", "An hour", "Chains", "The DM's tokens", "Look-ups' share", "With the clerk");
  for (const [night, s] of [...Object.entries(main.nights), ["all", a]]) {
    const h = s.seconds / 3600;
    row(night, s.turns, h.toFixed(1), s.calls, h ? (s.calls / h).toFixed(1) : "-", s.chains, k(s.tokens), pct(s.asked + s.carried, s.tokens), pct(s.clerk, s.tokens));
  }
  L.push("");
  head("Book", "Look-ups", "Tokens put in");
  for (const [b, s] of Object.entries(main.books).sort((x, y) => y[1].calls - x[1].calls)) row(b, s.calls, k(s.chars / main.ratio));
  L.push("");
  const c = main.chains, len = c.map((x) => x.end - x.start).filter((x) => x >= 0);
  L.push(`- Chains (look-up requests that follow one another in a turn): ${c.length}; requests in one: ${median(c.map((x) => x.requests))} at the median, `
    + `${Math.max(0, ...c.map((x) => x.requests))} at most; time: ${Math.round(median(len))} s at the median, ${Math.round(median(len, 0.9))} s at the 90th of 100.`);
  L.push(`- The requests that did nothing but look things up: ${k(a.asked)} tokens. What look-ups left in the conversation, re-read by later requests: ${k(a.carried)}.`);
  L.push(`- One chain put ${k(median(c.map((x) => x.put)))} tokens into the conversation at the median (${k(Math.max(0, ...c.map((x) => x.put)))} at most), re-read by `
    + `${median(c.map((x) => x.later.many))} later requests at the median. Measured: ${main.ratio.toFixed(1)} characters a token.`);
  L.push("- No campaign night exists yet: every turn counted is a sandbox, practice or test turn. A campaign with towns and cults to look up may differ.");
  return L.join("\n");
}
