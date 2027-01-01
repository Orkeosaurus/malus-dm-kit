// Malus Narrator: the DM's turn stays with the tracker (issue #141; brief project-files/briefs/rehearsal-fixes.md, part 3).
// In the campaign rehearsal the DM's words ran six minutes ahead of Foundry's tracker: the table played round 3 and one
// player's turn while the tracker stood on another player's in round 2. The table goes by the tracker, and so does code.
// So combat.js, in the table's window, reads each reply here once its fight lines have played: a turn or a round it gives
// the table that the tracker does not show gets the DM one correcting line, on a turn of its own. Code never moves the
// tracker to fit the words: that would skip a player's turn (Rule Zero).
// hand.js sends the bridge the same facts (report), for the tracker line on the DM's prompt.
// No Foundry in this file but factsOf's reading. Campaign-neutral. Test: tools/test/turn-check.test.mjs.
import { dueOf, dueWords, nextRoundFirst } from "./oops-engine.js";
const NOTES = 2;            // notes for one turn of the tracker: a DM that will not hear it is not asked for ever

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const plain = (name) => String(name ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim();
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------------------------------------------------------------- the tracker's facts
// c: Foundry's combat (a fight, not the round counter) -> {key, round, turn, turns: [{name, pc, players, out, hidden, acted}]}, or null
// hidden: the players' tracker shows "Someone unseen" there; acted: its Action this Round is made (fight-table.js noteActed: a
// foe's, or a PC's own attack or spell; no other roll of a player's is taken for one); skips: which lines are no turn of
// their own (a spell's creatures act together, group-turn.js), so they come next to nobody
// oops: what an Oops! costs this one this Round, in words (oops-engine.js, #199)
export function factsOf(c, { isPC, playersAt, acted = () => false, skips = () => [] }) {
  if (!c?.started || !c.turns?.length) return null;
  const past = skips(c);
  const turns = [...c.turns].map((cb, i) => {
    const pc = !!cb.actor && !!isPC(cb.actor);
    return { name: cb.name, pc, players: pc ? playersAt(cb.actor).map((u) => u.name) : [], out: !!(cb.isDefeated ?? cb.defeated) || !!past[i],
      hidden: !!cb.hidden, acted: !!acted(cb.tokenId), oops: dueWords(dueOf(cb), c.round || 1) };
  });
  const turn = Math.min(Math.max(Number(c.turn) || 0, 0), turns.length - 1);
  const first = nextRoundFirst({ round: c.round || 1, turns: [...c.turns].map((cb, i) => ({ id: cb.id, initiative: cb.initiative, out: turns[i].out || turns[i].hidden, due: dueOf(cb) })) });
  return { key: `${c.id}:${c.round}:${c.turn}`, round: c.round || 1, turn, turns, first };
}
// what the bridge puts on the DM's prompt: the round, whose turn, and who comes after (the fallen and the hidden passed over)
export function report(f) {
  if (!f) return null;
  const n = f.turns.length, now = f.turns[f.turn];
  let next = null;
  for (let s = 1; s < n && !next; s++) {
    const k = (f.turn + s) % n, t = f.turns[k];
    if (!t.out && !t.hidden) next = k < f.turn && f.first != null && f.first !== f.turn ? f.turns[f.first] : t;   // (the next Round's order, one who acts last in it not first, #210)
  }
  return { round: f.round, turn: plain(now.name), pc: now.pc, hidden: !!now.hidden, acted: !!now.acted, next: next ? plain(next.name) : null, nextPC: !!next?.pc, ...(now.oops ? { oops: now.oops } : {}) };
}

// ---------------------------------------------------------------- the turn a reply gives
// the names a table uses for a fighter: the token's, its first word, "Goblin" for "Goblin 2", a PC's players
function labels(t) {
  const full = plain(t.name), out = [full, full.replace(/\s+\d+$/, ""), full.split(/\s+/)[0], ...t.players];
  return [...new Set(out.map((s) => s.trim().toLowerCase()).filter((s) => s.length > 1 && s !== "the"))];
}
// before it in the same sentence: the turn is denied, asked for later, or still to come
const LATER_ON = /\b(?:until|till|when|whenever|once|before|after|if|unless)\b/i;                       // anywhere before it
const DENIED = /\b(?:not|never)\b[^,;:–—]*$|n't\b[^,;:–—]*$/i;                                          // in its own clause
const THEN = /\b(?:then|next)[\s,:]*$/i;                                                               // right before it
const notNow = (before) => LATER_ON.test(before) || DENIED.test(before) || THEN.test(before);
const LATER = /^\s*(?:,\s*)?(?:(?:is|was|will|comes|has|be|just|now|already|right|straight)\s+)*(?:next|over|done|after|later|soon|ends?|ended|finished|passed|comes|coming|follows)\b/i;

// the reply as the table hears it: no "> " lines, no speech, no marks of emphasis
const heardText = (text) => String(text ?? "").split("\n").filter((l) => !/^\s*[*_`]*\s*>/.test(l)).join("\n")
  .replace(/“[^”\n]*”|"[^"\n]*"/g, " … ").replace(/[*_`#]+/g, "").replace(/’/g, "'");
const sentences = (text) => text.split(/(?<=[.!?…])\s+|\n+/).map((s) => s.trim()).filter(Boolean);

// a name's own ends: \b knows no letter but a to z ("Émile")
const FROM = "(?<![\\p{L}\\p{N}_])", TO = "(?![\\p{L}\\p{N}_])";
function patterns(names) {
  const N = `${FROM}(?:the\\s+)?(${names.map(quote).join("|")})${TO}`;
  const re = (s) => new RegExp(s, "giu");
  return {
    given: [
      re(`\\bit(?:'s| is)\\s+(?:now\\s+|still\\s+)?${N}'s?\\s+turn\\b`),
      re(`(?:^|[:,;–—-]\\s*)(?:now\\s+)?${N}'s?\\s+turn\\b`),
      re(`${N},?\\s+(?:it(?:'s| is)\\s+)?(?:now\\s+)?your\\s+turn\\b`),
      re(`${N},?\\s+you(?:'re| are)\\s+up\\b`),
      re(`\\byour\\s+turn,?\\s+${N}\\b`),
      re(`\\byou(?:'re| are)\\s+up,?\\s+${N}\\b`)],
    asked: [re(`${N},\\s+(?:so\\s+)?what\\s+do\\s+you\\s+do\\b`), re(`\\bwhat\\s+does\\s+${N}\\s+do\\b`)],
  };
}
const ROUND = new RegExp(`(?:^|\\bit(?:'s| is)\\s+(?:now\\s+)?|[:;–—-]\\s*)round\\s+(\\d+|${NUMBERS.slice(1).join("|")})\\b(?!\\s+(?:of|is|was|ends?|ended|and)\\b)`, "gi");

// text, the tracker's facts -> null, or what the reply gave the table that the tracker does not show:
// {who: the fighter it named (null: only the round is wrong), round: the round it named (null: none, or the right one)}
export function mismatch(text, f) {
  if (!f || f.turns[f.turn].hidden) return null;       // a hidden foe's turn: the table is not to hear whose it is
  const own = new Set(labels(f.turns[f.turn]));
  const byLabel = new Map();
  for (const t of f.turns) for (const l of labels(t)) if (!own.has(l) && !byLabel.has(l)) byLabel.set(l, t);
  const names = [...own, ...byLabel.keys()].sort((a, b) => b.length - a.length);
  if (!names.length) return null;
  const { given, asked } = patterns(names);
  let who, round = null;                       // who: undefined none given, null the right one, else a fighter's name
  for (const s of sentences(heardText(text))) {
    const found = [];
    const seek = (list, ask) => { for (const re of list) for (const m of s.matchAll(re)) {
      if (notNow(s.slice(0, m.index)) || LATER.test(s.slice(m.index + m[0].length))) continue;
      if (!ask && /\?$/.test(s) && /^(?:is|was|so is|and is)\b/i.test(s)) continue;      // "Is it Kim's turn?"
      found.push({ at: m.index, name: m[1].toLowerCase(), ask });
    } };
    seek(given, false);
    if (f.turns[f.turn].pc) seek(asked, true);
    // asked together with the one whose turn it is ("Brakka, Kim, what do you do?"): nobody's turn is taken
    const naming = (l) => new RegExp(`${FROM}${quote(l)}${TO}`, "iu").test(s);
    for (const x of found.sort((a, b) => a.at - b.at)) {
      if (own.has(x.name) || (x.ask && [...own].some(naming))) who = null;
      else if (!x.ask || byLabel.get(x.name)?.pc) who = plain(byLabel.get(x.name).name);
    }
    for (const m of s.matchAll(ROUND)) {
      if (notNow(s.slice(0, m.index))) continue;
      round = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBERS.indexOf(m[1].toLowerCase());
    }
  }
  if (round === f.round) round = null;
  return who || round !== null ? { who: who ?? null, round } : null;
}

// the DM's line. In a fight's own head, so no player's window shows it (chat-story.js, private.js)
export function note(f, wrong) {
  const now = f.turns[f.turn], name = plain(now.name);
  const said = [wrong.round !== null ? `round ${wrong.round}` : null, wrong.who ? `${wrong.who}'s turn` : null].filter(Boolean).join(" and ");
  const over = `If ${name}'s player has ended their turn, write "> Combat: next" and nothing else. If not, put it right in one line now: say whose turn it is and `;
  const fix = now.pc
    ? now.acted ? `${name}'s Action this Round is made: offer no other, unless a line of code's has just given them a Deathblow, a second strike or a Furious Assault. ${over}ask ${name} only whether they still move or are done.` : `${over}ask ${name} what they do.`
    : now.acted ? `${name}'s Action this Round is made: once any Deathblow or extra strike is done, write "> Combat: next" and nothing else.` : `If ${name} has acted, write "> Combat: next"; if not, play its turn now.`;
  return `[Fight, from the DM Helper.] The tracker is on round ${f.round}, ${name}'s turn (${now.pc ? "a player's" : "yours to play"}). ` +
    `Your reply told the table ${said}. The table goes by the tracker. ${fix}${wrong.who ? ` Tell nothing of ${wrong.who}'s turn before the tracker is on it.` : ""}`;
}

// ---------------------------------------------------------------- when it looks
// combat.js hands in every reply it reads (heard) and looks each 2 s. A reply is read once the DM is done with it, its
// fight lines have played, and the tracker has stood where they left it for one more look: when somebody has moved it
// on since (a player's End my turn, a blow told by code), the words were right when they were written.
export function createWatch() {
  const waiting = new Map();   // mode -> {text, key, wait}
  const told = new Map();      // the tracker's key -> notes given
  return {
    heard(mode, e) {
      if (e?.role !== "dm" || e.desk === "blow") return;
      const was = e.follows || e.desk ? waiting.get(mode)?.text : null;    // a second piece, or the roll desk's line after it
      // its fight lines are fight.js's to play, which reads the reply on its own time: one look more for it to begin
      waiting.set(mode, { text: was ? `${was}\n${e.text ?? ""}` : String(e.text ?? ""), key: null, wait: e.orders?.length ? 1 : 0 });
    },
    // -> the DM's line, or null
    look(mode, { busy, playing, fight }) {
      const w = waiting.get(mode);
      if (!w) return null;
      if (playing) { w.key = null; w.wait = 0; return null; }
      if (w.wait > 0) { w.wait--; return null; }
      if (!fight || (w.key && w.key !== fight.key)) { waiting.delete(mode); return null; }
      if (!w.key) { w.key = fight.key; return null; }
      if (busy) return null;
      waiting.delete(mode);
      const wrong = mismatch(w.text, fight), n = told.get(fight.key) ?? 0;
      if (!wrong || n >= NOTES) return null;
      if (told.size > 50) told.clear();
      told.set(fight.key, n + 1);
      return note(fight, wrong);
    },
  };
}
