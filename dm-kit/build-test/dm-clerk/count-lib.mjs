// The DM's clerk (#58, brief project-files/briefs/dm-clerk.md, "Step 0: the count"): what the DM's book and novel
// look-ups cost, worked out from Claude Code's transcripts of the DM's conversations. Pure: it takes transcript lines
// and usage lines, it opens no file (count-lookups.mjs does). Test: node --test tools/test/clerk-count.test.mjs
//
// How a look-up is priced:
// - A request that did nothing but look things up is a request the DM would not have made: all its tokens count.
// - What a look-up put into the conversation is read again by every later request, until a fresh conversation or a
//   squeeze: its tokens count once for each of them (never for a request already counted whole above).
// - What it re-reads is priced as that later request's own cache was: read, or written again after a long pause.
// - With the clerk, a chain of look-ups in one turn becomes one call, and ANSWER tokens stay in the conversation.
// "Look-up" here is always a book look-up, never CONTEXT.md's Look-up (a part of the DM's guide).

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
const PLAY_GAP = 600;                    // seconds: a longer silence between two DM turns is not play, and is left out
const LOOKERS = new Set(["Read", "Grep", "Glob"]);
const ADVENTURE = /nightofblood|iflookscouldkill|oneshotsofthereikland|roughnights|ashesofmiddenheim|spiresofaltdorf|plunderedvaults|empire_in_ruins_release|foundry_wfrp4e-eis/;

const norm = (p) => String(p ?? "").trim().replace(/\\/g, "/").replace(/\/+/g, "/").toLowerCase();
const BOOKISH = /^(wfrp|foundry_|warhammer|nightofblood|cb72423|fan_travel)[^/]*$/;     // a book named without its folder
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
  if (BOOKISH.test(rel)) return sortPath(`books/${rel}`);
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
    // up to the file's name and no further: after it comes the page's own text, which never leaves here
    const m = norm(line.slice(0, 200)).match(/^(?:[^:]*\/|[a-z]:\/[^:]*\/)?((?:books|lore|digests|guide|procedures)\/[^:]*?\.(?:txt|json|md))(?=[:-]|$)/);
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
// {id, t, before, turn, turnAt, stretch, session, model, usage, in, out, calls: [{name, chars, at, look}]}
// stretch goes up at each squeeze: what was read before it is no longer re-read.
export function reader(session) {
  const reqs = [], byId = new Map(), callById = new Map(), saved = new Map();
  let turn = 0, turnAt = NaN, stretch = 0, last = NaN;
  const squeezed = () => { if (reqs.some((r) => r.stretch === stretch)) stretch++; };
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
        r = { id: m.id, t, before: last || t, turn, turnAt, stretch, session, model: m.model, usage: {}, calls: [] };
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
      let more = 0;                          // squeezes no line told of, seen by the size alone
      reqs.forEach((r, i) => {
        r.in = r.usage.input + r.usage.cache_read + r.usage.cache_write;
        r.out = r.usage.output;
        const was = reqs[i - 1];
        if (was && was.stretch === r.stretch + more && r.in < 0.6 * was.in) more++;
        r.stretch += more;
      });
      return reqs;
    },
  };
}

// The usage report's own prices and turn kinds, read from its text (dm-kit/panel/usage_report.py): one list, kept there.
export function reportsOwn(py) {
  const prices = String(py).match(/^PRICES = (\{[\s\S]*?^\})/m)[1], turns = String(py).match(/^TURN_KINDS = \(([^)]*)\)/m)[1];
  return { prices: JSON.parse(prices.replace(/,(\s*\})/g, "$1")), turnKinds: JSON.parse(`[${turns}]`) };
}
const FREE = { input: 0, output: 0, cache_read: 0, cache_write_1h: 0, cache_write_5m: 0 };
// A model with no price is counted in tokens and left out of the dollars, as the usage report does.
const priceOf = (prices, model) => Object.entries(prices).find(([k]) => String(model ?? "sonnet").toLowerCase().includes(k))?.[1] ?? FREE;
const writeCost = (r, p) => {
  const { cache_write_1h: w1, cache_write_5m: w5, cache_write: w } = r.usage;
  return Math.max(w - w5, w1) * p.cache_write_1h + w5 * p.cache_write_5m;
};
const dollars = (r, p) => (r.usage.input * p.input + r.usage.output * p.output + r.usage.cache_read * p.cache_read + writeCost(r, p)) / 1e6;
// The price of a token that stands at this place in a later request: read from the cache, or written into it again.
const rereadPrice = (r, place, p) => (r.usage.cache_read >= place ? p.cache_read
  : (writeCost(r, p) + r.usage.input * p.input) / Math.max(1, r.usage.cache_write + r.usage.input)) / 1e6;
const point = (xs, share) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * share))] : 0; };
const median = (xs) => point(xs, 0.5);

// The output a transcript holds can lag behind the turn's true total, which usage.jsonl has (usage.py finish): what is
// missing goes on the turn's last request. Changes the requests in place.
export function trueOutput(convs, lines) {
  const byId = new Map(convs.flat().map((r) => [r.id, r]));
  for (const l of lines) {
    const mine = (l.ids ?? []).map((id) => byId.get(id));
    if (!mine.length || mine.some((r) => !r)) continue;
    const missing = n(l.output) - mine.reduce((a, r) => a + r.out, 0);
    if (missing > 0) { mine.at(-1).out += missing; mine.at(-1).usage.output += missing; }
  }
}

// Characters a token in what the DM's look-ups gave back, measured: a request that only looked things up, and how much
// bigger the next one was. 3.5 when nothing can be measured.
export function charsPerToken(convs) {
  let chars = 0, toks = 0;
  for (const reqs of convs) {
    reqs.forEach((r, i) => {
      const next = reqs[i + 1], c = r.calls.reduce((a, x) => a + x.chars, 0);
      if (!next || next.stretch !== r.stretch || next.turn !== r.turn || c < 2000 || !r.calls.every((x) => x.look)) return;
      const grew = next.in - r.in - r.out;
      if (grew > c / 8 && grew < c) { chars += c; toks += grew; }
    });
  }
  return toks ? chars / toks : 3.5;
}

// The count. convs: [[request]] one list a transcript, the oldest first (a request copied into a resumed conversation's
// file counts once, but what it read is still carried there). kinds: the look-ups priced. nightOf(request) -> its kind
// of night. Returns {nights: {night: sums}, all: sums, chains, books, sizes: tokens a look-up put in}.
export function count(convs, { kinds = LOOKUPS, prices, nightOf = () => "all", ratio = charsPerToken(convs) }) {
  const want = new Set(kinds), seen = new Set(), nights = {}, chains = [], books = {}, sizes = [], turns = new Map();
  const blank = () => ({ turns: 0, requests: 0, seconds: 0, calls: 0, chains: 0, tokens: 0, dollars: 0,
    only: 0, asked: 0, askedDollars: 0, carried: 0, carriedDollars: 0, clerk: 0, clerkDollars: 0 });
  for (const reqs of convs) {
    const mine = reqs.map((r) => r.calls.filter((c) => want.has(c.look?.kind)));
    const only = reqs.map((r, i) => mine[i].length > 0 && mine[i].length === r.calls.length);
    const dup = reqs.map((r) => seen.has(r.id) || !seen.add(r.id));
    const put = reqs.map((r, i) => {
      if (!mine[i].length) return 0;
      const next = reqs[i + 1], guess = mine[i].reduce((a, c) => a + c.chars, 0) / ratio;
      const grew = only[i] && next && next.stretch === r.stretch && next.turn === r.turn ? next.in - r.in : 0;
      return grew > 0 ? grew : guess;
    });
    // the later requests that re-read what request i put in: how many, and the price of a token of it in all of them
    const later = reqs.map((r, i) => {
      let many = 0, cost = 0;
      if (!mine[i].length) return { many, cost };
      for (let j = i + 1; j < reqs.length && reqs[j].stretch === r.stretch; j++) {
        if (dup[j] || only[j]) continue;
        many++;
        cost += rereadPrice(reqs[j], r.in + put[i] / 2, priceOf(prices, reqs[j].model));
      }
      return { many, cost };
    });
    let left = 0, before = 0, stretch = null;    // what this stretch's earlier look-ups left, and how many chains did
    let chain = null;
    reqs.forEach((r, i) => {
      const p = priceOf(prices, r.model);
      if (r.stretch !== stretch) { left = before = 0; stretch = r.stretch; }
      if (put[i]) {                                       // (a copied request's too: it is re-read in this file)
        const s = nights[nightOf(r)] ??= blank();
        s.carried += put[i] * later[i].many;
        s.carriedDollars += put[i] * later[i].cost;
      }
      if (dup[i]) { chain = null; left += put[i]; return; }
      const s = nights[nightOf(r)] ??= blank();
      s.requests++;
      s.tokens += r.in + r.out;
      s.dollars += dollars(r, p);
      const key = `${r.session} ${r.turn}`;
      if (!turns.has(key)) { turns.set(key, { t: r.turnAt || r.t, night: nightOf(r) }); s.turns++; }
      if (!mine[i].length) { chain = null; return; }
      s.calls += mine[i].length;
      if (only[i]) { s.only++; s.asked += r.in + r.out; s.askedDollars += dollars(r, p); }
      for (const c of mine[i]) {
        const b = books[c.look.book ?? c.look.kind] ??= { calls: 0, chars: 0 };
        b.calls++;
        b.chars += c.chars;
        sizes.push(c.chars / ratio);
      }
      if (!chain || chain.key !== key || chain.stretch !== r.stretch) {
        // the conversation the DM would ask the clerk in: without the pages, with the clerk's earlier answers
        chain = { key, stretch: r.stretch, night: nightOf(r), context: Math.max(0, r.in - left) + ANSWER * before++, requests: 0, own: 0,
          put: 0, start: r.before, end: r.t, later: null, p };
        chains.push(chain);
        s.chains++;
      }
      chain.requests++;
      chain.own += only[i] ? 1 : 0;
      chain.put += put[i];
      chain.end = Math.max(chain.end, ...mine[i].map((c) => c.at ?? 0));
      chain.later = later[i];
      left += put[i];
    });
  }
  for (const c of chains) {                               // the same nights with one call and ANSWER tokens a chain
    const s = nights[c.night];
    s.clerk += (c.own ? c.context + ASK : 0) + ANSWER * c.later.many;
    s.clerkDollars += (c.own ? c.context * c.p.cache_read + ASK * c.p.output : 0) / 1e6 + ANSWER * c.later.cost
      + (CLERK.input * prices.haiku.input + CLERK.output * prices.haiku.output) / 1e6;
  }
  const byNight = {};
  for (const x of turns.values()) (byNight[x.night] ??= []).push(x.t);
  for (const [night, ts] of Object.entries(byNight)) {
    ts.sort((a, b) => a - b).forEach((t, i) => { const gap = t - ts[i - 1]; if (gap <= PLAY_GAP) nights[night].seconds += gap; });
  }
  const all = blank();
  for (const s of Object.values(nights)) for (const k of Object.keys(all)) all[k] += s[k];
  return { nights, all, chains, books, sizes, ratio };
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
const pct = (x) => `${(100 * x).toFixed(1)}%`;
const over = (a, b) => (b ? a / b : 0);
export const share = (s) => over(s.asked + s.carried, s.tokens);
export const shareDollars = (s) => over(s.askedDollars + s.carriedDollars, s.dollars);

// The report, Markdown for the brief's "As counted". Numbers and book names only: no page's text, no search words (a
// word can name a story kept from Dustin, so count-lookups.mjs writes them to a file of their own). tests: the same
// count of the conversations left out (no line in the usage log: a build test that asked a DM without the bridge).
export function report({ main, wide, tests, found, from, to, files, lost }) {
  const a = main.all, L = [];
  const row = (...c) => L.push(`| ${c.join(" | ")} |`);
  const head = (...c) => { row(...c); row(...c.map(() => "---")); };
  const then = a.tokens - a.asked - a.carried + a.clerk;
  const thenDollars = a.dollars - a.askedDollars - a.carriedDollars + a.clerkDollars;
  L.push(`### The count (${from} to ${to}, ${files} transcripts, ${a.turns} DM turns, ${a.requests} requests)`, "");
  L.push(`**Book look-ups cost ${pct(share(a))} of the DM's tokens (${pct(shareDollars(a))} at list prices).** The nights took ${k(a.tokens)} `
    + `tokens ($${a.dollars.toFixed(2)}). With one call and ${ANSWER} tokens for each chain of look-ups they would have taken ${k(then)} `
    + `($${thenDollars.toFixed(2)}, the clerk's own Haiku calls in it), ${pct(over(a.tokens - then, a.tokens))} less `
    + `(${pct(over(a.dollars - thenDollars, a.dollars))} less at list prices).`);
  L.push(`With adventure texts, the GM screen and the digests counted too, the most it could be: ${pct(share(wide.all))} `
    + `(${pct(shareDollars(wide.all))}).`, "");
  const under = [share(a), shareDollars(a)].map((x) => x < 0.02);
  L.push(under[0] && under[1] ? "Verdict: UNDER 2%. Dustin is told before any code is written (decision 8)."
    : under[0] || under[1] ? "Verdict: the two figures fall on different sides of 2%. Dustin is told before any code is written (decision 8)."
      : "Verdict: 2% or more. The build goes on (decision 8).", "");
  if (tests?.all.turns) {
    L.push(`Left out: ${tests.all.turns} DM turns with no line in the usage log, build tests that asked a DM without the bridge `
      + `(${tests.all.calls} book look-ups, ${pct(share(tests.all))} of their ${k(tests.all.tokens)} tokens).`, "");
  }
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
  head("Kind of night", "DM turns", "Hours of play*", "Book look-ups", "An hour", "Chains", "The DM's tokens", "Look-ups' share");
  for (const [night, s] of [...Object.entries(main.nights), ["all", a]]) {
    const h = s.seconds / 3600;
    row(night, s.turns, h.toFixed(1), s.calls, h ? (s.calls / h).toFixed(1) : "-", s.chains, k(s.tokens), pct(share(s)));
  }
  L.push("", `*Silences of more than ${PLAY_GAP / 60} minutes between two turns are left out.`, "");
  head("Book", "Look-ups", "Tokens put in");
  for (const [b, s] of Object.entries(main.books).sort((x, y) => y[1].calls - x[1].calls)) row(b, s.calls, k(s.chars / main.ratio));
  L.push("");
  const c = main.chains, long = c.map((x) => x.end - x.start).filter((x) => x >= 0);
  const most = (xs) => k(xs.reduce((m, x) => Math.max(m, x), 0));
  L.push(`- Chains (look-up requests that follow one another in a turn): ${c.length}; requests in one: ${median(c.map((x) => x.requests))} at the median, `
    + `${most(c.map((x) => x.requests))} at most; time: ${Math.round(median(long))} s at the median, ${Math.round(point(long, 0.9))} s at the 90th of 100.`);
  L.push(`- ${a.only} requests did nothing but look things up: ${k(a.asked)} tokens. What look-ups left in the conversation, re-read by later requests: ${k(a.carried)}.`);
  L.push(`- One look-up put ${k(median(main.sizes))} tokens into the conversation at the median, ${most(main.sizes)} at most; a chain ${k(median(c.map((x) => x.put)))} `
    + `at the median, re-read by ${median(c.map((x) => x.later.many))} later requests at the median. Measured: ${main.ratio.toFixed(1)} characters a token.`);
  L.push("- No campaign night exists yet: every turn counted is a sandbox, practice or test turn. A campaign with towns and cults to look up may differ.");
  return L.join("\n");
}
