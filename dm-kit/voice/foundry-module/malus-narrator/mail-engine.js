// Malus Narrator: letters that take days, the rules (slow mail #183; brief project-files/briefs/slow-mail.md).
// Pure code: no Foundry here, so it runs under node --test (tools/test/mail-engine.test.mjs). mail.js is the table's side.
//   - a letter takes the days of its road: a book's own time where one is given, else the miles at its way's speed (mail-data.js);
//   - late, lost and opened are the DM's word, each with a why. The books give no odds, so nothing here is ever rolled;
//   - it arrives on its day, once. To a PC who has moved on, it waits where it was sent.
// Words used here:
//   box     {seq, list}: one space's letters, kept on that space's DM Helper journal (flags.world.dmHelperMail).
//   letter  {id, paper, title, sender, senderPC, to, pc, from: {name, w}, at: {name, w}, by, miles, days, how, given?, sent, due,
//            dueAt?, state: "way" | "arrived" | "lost", waits?, late: [{days, why, on}], opened?, lostWhy?, answers?, answered?}
//            pc: the PC it is for ("party": whichever of them), or null for anyone else; sent, due, on: calendar days;
//            dueAt: world seconds, a letter across town only; waits: it is there and its PC is not.
//   clock   {now: world seconds, hour: seconds in one, dayOf(t), dateText(day)}
//   there   (letter) => true | false | null: is its PC where it arrives; null when where they are is not set.
import { WAYS, BOOK_TIMES, SAME_TOWN_MILES } from "./mail-data.js";

export { WAYS } from "./mail-data.js";
export const KEEP = 40;      // letters that are over and done with, kept for the list
const lc = (s) => String(s ?? "").trim().toLowerCase();
const fold = (s) => lc(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’`]/g, "'").replace(/^the\s+/, "");
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const whole = (n) => Number.isInteger(n) && n >= 0;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const sayDays = (n) => (n === 0 ? "the same day" : plural(n, "day"));

export const box = (raw) => ({ seq: Number(raw?.seq) || 0, list: (raw?.list ?? []).map((r) => ({ ...r, late: [...(r.late ?? [])] })) });

// The days a letter takes: {days, how} or {error}. by: a way in mail-data.js; from, to: the places' names; miles: between
// them, or null; days and why: the DM's own number, which wins.
export function daysFor({ by, from, to, miles = null, days = null, why = "" }) {
  const way = WAYS[lc(by)];
  if (!way) return { error: `by is the way it goes: ${Object.keys(WAYS).join(", ")}` };
  if (days != null) {
    if (!whole(Number(days))) return { error: "days is a whole number of days" };
    if (!one(why)) return { error: "days of your own takes a why (a book's own time, a road the maps do not know)" };
    return { days: Number(days), how: one(why) };
  }
  const is = (names, x) => names.some((n) => fold(n) === fold(x));
  const book = BOOK_TIMES.find((b) => b.by === lc(by) && ((is(b.ends[0], from) && is(b.ends[1], to)) || (is(b.ends[1], from) && is(b.ends[0], to))));
  if (book) return { days: book.days, how: book.source };
  if (miles == null || !Number.isFinite(Number(miles)) || Number(miles) < 0) return { error: "the maps give no miles for that road: say miles, or days with a why" };
  const m = Number(miles);
  return { days: m <= SAME_TOWN_MILES ? 0 : Math.ceil(m / way.miles), how: `${Math.round(m)} miles, ${way.how}: ${way.miles} miles a day` };
}

const over = (r) => r.state === "arrived" && !r.waits;
const find = (b, id) => {
  const r = b.list.find((x) => lc(x.id) === lc(id));
  if (r) return { r };
  const live = b.list.filter((x) => !over(x)), named = (live.length ? live : b.list.slice(-5)).map((x) => x.id);
  return { error: `no letter "${one(id)}"; there ${named.length === 1 ? "is" : "are"}: ${named.join(", ") || "none"}` };
};

// A letter sets out: {rec} or {error}. l: the letter's own fields, and days + why when the DM gave them.
export function send(b, l, clock) {
  const same = b.list.find((r) => r.paper === l.paper && !over(r));
  if (same?.state === "lost") return { error: `that paper is lost on the way (${same.id}): late {id: "${same.id}", days, why} has it turn up` };
  if (same) return { error: `that paper is on the way already (${same.id})` };
  const t = daysFor({ by: l.by, from: l.from?.name, to: l.at?.name, miles: l.miles, days: l.days, why: l.why });
  if (t.error) return t;
  const sent = clock.dayOf(clock.now), dueAt = t.days === 0 ? clock.now + clock.hour : null;
  const rec = { id: `m${++b.seq}`, paper: l.paper, title: one(l.title) || l.paper, sender: one(l.sender), senderPC: !!l.senderPC, to: one(l.to), pc: l.pc ?? null,
    from: l.from, at: l.at, by: lc(l.by), miles: l.miles ?? null, days: t.days, how: t.how, ...(l.days != null ? { given: true } : {}),
    sent, due: dueAt == null ? sent + t.days : clock.dayOf(dueAt), ...(dueAt == null ? {} : { dueAt }), state: "way", late: [],
    ...(l.answers ? { answers: l.answers } : {}) };
  b.list.push(rec);
  const asked = rec.answers && b.list.find((r) => r.id === rec.answers);
  if (asked) asked.answered = rec.id;
  const done = b.list.filter(over);
  if (done.length > KEEP) { const drop = new Set(done.slice(0, done.length - KEEP)); b.list = b.list.filter((r) => !drop.has(r)); }
  return { rec };
}

// The letter that answers letter id: {letter} (the same way back, the ends swapped; the caller adds its paper) or {error}.
export function answerTo(b, id) {
  const { r, error } = find(b, id);
  if (error) return { error };
  if (!over(r)) return { error: `${r.id} has not reached ${r.to}${r.state === "lost" ? " (it is lost)" : ""}: nobody can answer it yet` };
  return { letter: { sender: r.to, to: r.sender, from: r.at, at: r.from, by: r.by, miles: r.miles, ...(r.given ? { days: r.days, why: r.how } : {}), answers: r.id } };
}

export function late(b, id, days, why, clock) {
  const { r, error } = find(b, id);
  if (error) return { error };
  if (r.state === "arrived") return { error: `${r.id} has arrived already` };
  if (!whole(Number(days)) || Number(days) < 1) return { error: "days is a whole number of days, 1 or more" };
  if (!one(why)) return { error: "late takes a why" };
  const today = clock.dayOf(clock.now);
  r.due = (r.state === "lost" ? today : r.due) + Number(days);      // a lost one turns up: its days run from today
  r.state = "way";
  delete r.dueAt;
  delete r.lostWhy;
  r.late.push({ days: Number(days), why: one(why), on: today });
  return { rec: r };
}

export function lost(b, id, why) {
  const { r, error } = find(b, id);
  if (error) return { error };
  if (over(r)) return { error: `${r.id} has arrived already` };
  if (r.state === "lost") return { error: `${r.id} is lost already` };
  if (!one(why)) return { error: "lost takes a why" };
  Object.assign(r, { state: "lost", lostWhy: one(why) });
  delete r.waits;
  return { rec: r };
}

// Someone opened it on the way, or where it waits. copied: they kept the words; changed: what they altered.
export function opened(b, id, { by, why, copied, changed } = {}) {
  const { r, error } = find(b, id);
  if (error) return { error };
  if (over(r)) return { error: `${r.id} has arrived already` };
  if (r.state === "lost") return { error: `${r.id} is lost: who has it now goes in your own notes, or late has it turn up first` };
  if (!one(by)) return { error: "opened takes by: who opened it" };
  if (!one(why)) return { error: "opened takes a why" };
  r.opened = { by: one(by), why: one(why), ...(copied ? { copied: true } : {}), ...(changed ? { changed: changed === true ? "yes" : one(changed) } : {}) };
  return { rec: r };
}

// A letter the DM has put in a PC's hand by themselves, before code said it came, is delivered: nothing more is said of it.
// inHand: (paper id) => has the party that paper. Returns whether any was.
export function delivered(b, inHand) {
  const now = b.list.filter((r) => r.pc && (r.state === "way" || r.waits) && inHand(r.paper));
  for (const r of now) { r.state = "arrived"; delete r.waits; }
  return now.length > 0;
}

// Time passed to clock.now: the letters that come now, in order: [{rec, d, t?, kind}]. kind: "npc" (it reached someone who
// is no PC), "pc" (its PC is there), "unsure" (where its PC is is not known), "waits" (its PC is not there), "here" (its PC
// came to where it waited).
export function pass(b, clock, there) {
  const out = [], today = clock.dayOf(clock.now);
  for (const r of b.list) {
    if (r.state === "arrived" && r.waits && there(r) === true) { delete r.waits; out.push({ rec: r, d: today, kind: "here" }); }
    if (r.state !== "way" || (r.dueAt != null ? clock.now < r.dueAt : today < r.due)) continue;
    r.state = "arrived";
    const near = r.pc ? there(r) : null;
    if (near === false) r.waits = true;
    out.push({ rec: r, d: r.due, ...(r.dueAt != null ? { t: r.dueAt } : {}), kind: !r.pc ? "npc" : near ? "pc" : r.waits ? "waits" : "unsure" });
  }
  return out.sort((x, y) => x.d - y.d);
}

// what was done to it on the way, in words for the DM, or ""
export const openedText = (r) => (r.opened ? `opened by ${r.opened.by} (${r.opened.why})${r.opened.copied ? ", who kept a copy" : ""}${r.opened.changed ? `; changed: ${r.opened.changed}` : ""}` : "");

export function listLine(r, clock) {
  const state = r.state === "lost" ? `LOST (${r.lostWhy})` : r.state === "way" ? `on the way, due ${clock.dateText(r.due)}`
    : r.waits ? `waiting there for ${r.pc === "party" ? "the party" : r.pc} since ${clock.dateText(r.due)}` : `arrived ${clock.dateText(r.due)}`;
  return [`${r.id} "${r.title}" (paper ${r.paper}): ${r.sender}, from ${r.from?.name}, to ${r.to} in ${r.at?.name}, ${WAYS[r.by]?.say ?? r.by}; ${state} (sent ${clock.dateText(r.sent)}, ${sayDays(r.days)}: ${r.how})`,
    ...r.late.map((l) => `${plural(l.days, "day")} late (${l.why})`), ...(r.opened ? [openedText(r)] : []),
    ...(r.answers ? [`the answer to ${r.answers}`] : []), ...(r.answered ? [`answered by ${r.answered}`] : [])].join("; ") + ".";
}

// One line for status, or null when nothing is under way.
export function statusLine(b, clock, there) {
  const way = b.list.filter((r) => r.state === "way"), waits = b.list.filter((r) => r.state === "arrived" && r.waits);
  if (!way.length && !waits.length) return null;
  const parts = [];
  if (way.length) parts.push(`on the way ${way.map((r) => `${r.id} to ${r.to}, due ${clock.dateText(r.due)}`).join("; ")}`);
  if (waits.length) parts.push(`waiting ${waits.map((r) => `${r.id} for ${r.pc === "party" ? "the party" : r.pc} in ${r.at?.name}${there(r) === true ? " (they are there now)" : ""}`).join("; ")}`);
  return `Mail (the DM's alone): ${parts.join("; ")}.`;
}
