// DM Helper (2026-11-17). Rules-and-dice chores for the AI DM, so it doesn't spend thinking on them.
//
// CAMPAIGN-NEUTRAL (Dustin's rule): this file knows only the rules and tables of the books
// (WFRP4e Core, Up in Arms). Nothing about any one campaign belongs in here. What differs per
// campaign (regions, how hunted the party is, who is for hire where) is stored in Foundry by
// the "config" action and can be wiped with one call when a new campaign starts.
//
// Run through foundry-mcp:  execute-macro {macroId: "DM Helper", args: {action: ..., ...}}
// The "DM Helper" macro is only a loader: it runs the copy of this file at
//   Data/worlds/<world>/dm-helper/dm-helper.js
// Edit THIS file (Malus DM\foundry\dm-helper.js), then copy it there. No Foundry reload needed.
//
// actions
//   place   {name, size, extra?, more?, reroll?, kind?}   who is for hire there (rolled once, then remembered)
//   hire    {place, who}                                  build that hireling's actor (Actors > Hirelings)
//   places  {}                                            everything rolled so far
//   forget  {name} | {all: true}                          drop a place (or all) from memory; actors stay
//   travel  {region?, days?, hours?, pressure?}           Core travel check per day (p.262-263)
//   spark   {kind: tavern | job | npc | contract}         an idea from the books' own GM tables
//   config  {} | {set: {...}} | {reset: true}             per-campaign settings
//   status  {scene?}                                      the whole table in ~20 lines (eyes, 2026-11-17)
//   watch   {op: add | list | remove | clear, ...}        the DM's own tripwires (see "watch" below)
//   name-door {door: <wall id or label>, name, scene?}   give a door a label for digests, status and watches
//   pass    {days?, hours?, minutes?}                     move game time; answers with clock steps and wages due
//   offstage {op: add | list | advance | setback | pause | resume | found | edit | remove | clear, ...}
//                                                         hidden clocks for factions and NPCs acting offstage
//   wages   {op: employ | list | request | paid | danger | late | raise | dismiss | left | clear, ...}
//                                                         the hireling wage ledger (Core p.309, Up in Arms p.111)
//   tick    {}                                            the day engine alone (upkeep.js calls it after a hand move)
//   soundscape {op?: status | play | resume | stop | set | keep | clear | moods | mood, ...}
//                                                         scene ambience from YouTube on Foundry Tube layer 2 (2026-11-18):
//                                                         run by soundscape.js on the table GM's client, see below
// Watches live on the "DM Helper" journal (flag world.dmHelperWatches) and are evaluated by
// watch.js in the malus-narrator module on the table GM's client; the bridge turns a trip into
// an alert turn for the DM. Players never see anything of them.
// Offstage clocks (flag world.dmHelperClocks), the wage ledger (world.dmHelperLedger) and the last
// game day processed (world.dmHelperTime) live on the same journal. One day engine moves both: pass
// runs it before moving the clock; upkeep.js in malus-narrator runs tick when time moved some other
// way and puts the lines in the DM's digest. Pay requests use the WFRP4e system's own pay card,
// which the player clicks: nothing here ever takes coin off a PC's sheet.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "").toLowerCase();
if (!game.user.isGM) return "GM only";
// upkeep.js (malus-narrator) is loaded by narrator.js at startup; until the GM window reloads
// after an update, load it from here so hand moves of the calendar still reach the digest.
if (!globalThis.DMHelperUpkeep) { try { (await import("/modules/malus-narrator/upkeep.js")).initUpkeep(); } catch (e) { /* module not installed */ } }

const rnd = n => Math.floor(Math.random() * n) + 1;          // 1..n
const pick = list => {                                        // weighted [[item, weight], ...]
  const total = list.reduce((s, [, w]) => s + Number(w), 0);
  let r = Math.random() * total;
  for (const [item, w] of list) { if ((r -= Number(w)) < 0) return item; }
  return list.at(-1)[0];
};
const strip = s => String(s ?? "")
  .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/@\w+\[([^\]]*)\]/g, "$1")
  .replace(/<\/?(b|i|strong|em)>/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// ---------- book tables, straight from the compendia ----------
const TABLE_CACHE = {};
async function bookTable(packId, name) {
  const k = `${packId}|${name}`;
  if (TABLE_CACHE[k]) return TABLE_CACHE[k];
  const world = game.tables.getName(name);                    // a world copy wins, so Dustin can house-rule a table
  if (world) return (TABLE_CACHE[k] = world);
  const pack = game.packs.get(packId);
  if (!pack) return null;
  const entry = (await pack.getIndex()).find(e => e.name === name);
  return (TABLE_CACHE[k] = entry ? await pack.getDocument(entry._id) : null);
}
async function draw(packId, name) {
  const t = await bookTable(packId, name);
  if (!t) return { text: `(table "${name}" not found)`, id: null, roll: null };
  const d = await t.roll();
  const r = d.results[0];
  return { text: strip(r?.description || r?.text || r?.name), id: r?.id ?? r?._id, roll: d.roll?.total };
}
const CORE = "wfrp4e-core.tables", UIA = "wfrp4e-up-in-arms.tables";

// ---------- memory: one GM-only journal; its flag holds the campaign settings, its pages the places ----------
const JOURNAL = "DM Helper";
async function journal() {
  return game.journal.getName(JOURNAL)
    ?? await JournalEntry.create({ name: JOURNAL, ownership: { default: 0 }, flags: { world: { dmHelperConfig: {} } } });
}
const pageFor = (j, name) => j.pages.find(p => p.name.toLowerCase() === String(name).toLowerCase());
const cfgOf = j => j?.getFlag("world", "dmHelperConfig") ?? {};

// ---------- Up in Arms hirelings ----------
// Profiles = the Up in Arms "Hireling Profiles" actors (book p.113). Their Status is their pay grade.
const PROFILE_PACK = "wfrp4e-up-in-arms.actors";
const PROFILES = {
  "Porter": "Silver 1", "Local Scout": "Silver 1", "Scribe": "Silver 2",
  "Seasoned Mercenary": "Silver 3", "Lawyer": "Silver 3", "Doktor": "Silver 5",
};
// Hireling Templates result -> template trait to add (same map as the Up in Arms "Hireling" item).
const TEMPLATE_ITEMS = {
  "iuMp3KLaMT2WCmie": "4s01nHFKVKTEZd3B", "RBuYcT5tppwcmnC5": "h3yuJDWnixliXeBG",
  "vcGpNwNbhvfzVveQ": "7QrsbofccMOE1YsF", "jmhKZy0w9TzkEK9c": "scVTPVyDDbli4WZL",
  "9Byj6k7SmdTYis2V": "4Cd7Dknee2WjReOo", "laJwc2l9tzJPgaaJ": "2hJ2a5YjbwZWWYrd",
};
// How many are for hire, by size of place (table rule, Dustin 2026-11-17; not from a book).
const SIZES = {
  farm:    () => (rnd(4) === 4 ? 1 : 0),   // lonely farm, camp, waystation: usually nobody
  hamlet:  () => rnd(2) - 1,               // hamlet, roadside inn: 0-1
  village: () => rnd(3),                   // 1-3
  town:    () => 2 + rnd(3),               // market town: 3-5
  city:    () => 3 + rnd(3),               // city: 4-6 to start; {more: true} when they ask around
};
const SIZE_ALIAS = { camp: "farm", waystation: "farm", inn: "hamlet", "roadside inn": "hamlet", "market town": "town" };
// Who turns up, by size: no lawyers in a hamlet.
const WEIGHTS = {
  farm:    [["Porter", 3], ["Local Scout", 3], ["Seasoned Mercenary", 1]],
  hamlet:  [["Porter", 3], ["Local Scout", 3], ["Seasoned Mercenary", 2]],
  village: [["Porter", 4], ["Local Scout", 3], ["Seasoned Mercenary", 2], ["Scribe", 1]],
  town:    [["Porter", 3], ["Local Scout", 2], ["Seasoned Mercenary", 3], ["Scribe", 2], ["Lawyer", 1], ["Doktor", 1]],
  city:    [["Porter", 3], ["Local Scout", 1], ["Seasoned Mercenary", 3], ["Scribe", 2], ["Lawyer", 2], ["Doktor", 2]],
};
// ---------- money: kept in brass pennies (1 GC = 20 SS = 240 BP), printed as GC / SS / BP ----------
const GC = 240, SSH = 12;
function coin(bp) {
  let v = Math.round(Number(bp) || 0);
  if (!v) return "0 BP";
  const sign = v < 0 ? "-" : "";
  v = Math.abs(v);
  const g = Math.floor(v / GC), s = Math.floor((v % GC) / SSH), p = v % SSH;
  return sign + [g && `${g} GC`, s && `${s} SS`, p && `${p} BP`].filter(Boolean).join(" ");
}
const payString = bp => { const v = Math.max(0, Math.round(bp)); return `${Math.floor(v / GC)}gc${Math.floor((v % GC) / SSH)}ss${v % SSH}bp`; };
// "3 GC 12 SS", "3gc12ss", "9 SS", "15d", "15 BP" -> brass pennies; null when there are no coin units
function parseCoin(v) {
  if (v === undefined || v === null || v === "") return null;
  const s = String(v).toLowerCase().replace(/shillings?|silver/g, "ss").replace(/crowns?|gold/g, "gc").replace(/pennies|penny|pence|brass/g, "bp");
  let total = 0, any = false;
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*(gc|ss|bp|g|s|d|p)/g)) {
    any = true;
    const n = Number(m[1]);
    total += m[2].startsWith("g") ? n * GC : m[2].startsWith("s") ? n * SSH : n;
  }
  return any ? Math.round(total) : null;
}

// ---------- hireling pay (Core p.309) and the pay hooks in their quirks (Up in Arms p.116) ----------
// Core p.309 "Sample Hirelings": quick job / day / week, as printed (a week is 8 days; the
// Doktor's week is printed as 5 GC, not 8 day rates).
const BOOK_RATES = {
  "Local Scout": [5, 15, 120], "Seasoned Mercenary": [36, 108, 864], "Lawyer": [36, 108, 864],
  "Porter": [12, 36, 288], "Scribe": [24, 72, 576], "Doktor": [60, 180, 1200],
};
const BOOK_NOTES = { "Seasoned Mercenary": "demands a share of loot in lieu of danger pay", "Local Scout": "works independently without Leadership Tests" };
// Anyone else: "an amount of coin equal to their Social Status for a quick job, or paid triple for a full day's work"
function statusCoin(status) {
  const [tier, lvl] = String(status ?? "").trim().split(/\s+/);
  const n = Number(lvl) || 1;
  return /gold/i.test(tier) ? n * GC : /silver/i.test(tier) ? n * SSH : /brass/i.test(tier) ? n : null;
}
function hooksOf(h) {
  const inR = (r, lo, hi) => Number.isFinite(Number(r)) && r !== null && Number(r) >= lo && Number(r) <= hi;
  const wT = String(h?.work ?? ""), pT = String(h?.personality ?? ""), tT = String(h?.template ?? "");
  return {
    doubleDays: inR(h?.workRoll, 41, 55) || /double pay/i.test(wT),          // Work Ethic 41-55
    conArtist: inR(h?.workRoll, 56, 60) || /con artist/i.test(wT),           // Work Ethic 56-60
    plus10: inR(h?.workRoll, 61, 72) || /10% more/i.test(wT),                // Work Ethic 61-72
    pettyTheft: inR(h?.personalityRoll, 20, 25) || /petty theft/i.test(pT),  // Personality 20-25
    miserly: inR(h?.personalityRoll, 56, 60) || /^\s*miserly/i.test(pT),     // Personality 56-60
    rogue: inR(h?.templateRoll, 70, 85) || /reformed rogue|criminal past/i.test(tT),   // Template 70-85
  };
}
function asking(h) {
  const book = BOOK_RATES[h?.profile];
  const sc = book ? null : statusCoin(h?.status);
  if (!book && sc === null) return null;
  const base = book ?? [sc, 3 * sc, 24 * sc];
  const plus = hooksOf(h).plus10;
  const [quick, day, week] = base.map(v => (plus ? Math.round(v * 1.1) : v));
  const src = book ? "Core p. 309" : "Core p. 309: Status coin a quick job, triple a day, 8 days a week";
  return { quick, day, week, text: `asks ${coin(day)} a day or ${coin(week)} a week (${src}${plus ? "; +10% for their work ethic, Up in Arms p. 116" : ""})` };
}
const askText = h => asking(h)?.text ?? "asking wage unknown";

// ---------- game days: clocks and wages count whole days; one day engine moves both ----------
// Days are counted from the active calendar (Calendaria); without one, worldTime / 86400 and "day N".
// Journal flag world.dmHelperTime = {lastDay, S, off}: the last day processed, so each day is
// processed once, whoever moved the clock (pass here, or upkeep.js calling tick after a hand move).
const CAL = globalThis.CALENDARIA?.api ?? null;
const DAYS = (() => {
  const cal = (() => { try { return CAL?.getActiveCalendar?.() ?? null; } catch (e) { return null; } })();
  const d = cal?.days ?? game.time.calendar?.days ?? {};
  const spm = Number(d.secondsPerMinute) || 60, sph = (Number(d.minutesPerHour) || 60) * spm, S = (Number(d.hoursPerDay) || 24) * sph;
  let off = 0;
  if (CAL?.timestampToDate && CAL?.dateToTimestamp) {
    try {
      const n = CAL.timestampToDate(game.time.worldTime);
      const mid = CAL.dateToTimestamp({ year: n.year, month: n.month, day: n.day, hour: 0, minute: 0 });
      off = ((mid % S) + S) % S;
    } catch (e) { off = 0; }
  }
  return { cal, S, sph, spm, off };
})();
const dayOf = ts => Math.floor((Number(ts) - DAYS.off) / DAYS.S);
const today = () => dayOf(game.time.worldTime);
const noonOf = n => n * DAYS.S + DAYS.off + Math.floor(DAYS.S / 2);
const loc = s => { try { return game.i18n.localize(String(s ?? "")); } catch (e) { return String(s ?? ""); } };
const DAY_CACHE = new Map();
function dayInfo(n) {
  if (DAY_CACHE.has(n)) return DAY_CACHE.get(n);
  let info = { text: `day ${n}`, weekday: null };
  if (CAL?.timestampToDate) {
    try {
      const d = CAL.timestampToDate(noonOf(n));
      const wd = d.intercalary ? null : DAYS.cal?.getWeekdayForDate?.(noonOf(n));   // festival days are no weekday
      const name = wd?.name ? loc(wd.name) : null;
      info = { text: `${name ? `${name} ` : ""}${CAL.formatDate(d)} IC`, weekday: name };
    } catch (e) { /* keep "day N" */ }
  }
  DAY_CACHE.set(n, info);
  return info;
}
const dateText = n => dayInfo(n).text;
function weekdayNames() {
  const vals = DAYS.cal?.weekdaysArray ?? Object.values(DAYS.cal?.days?.values ?? {});
  return (vals ?? []).map(v => lc(loc(v?.name)));
}
const weekLength = () => weekdayNames().length || 8;
function nowText() {
  const ts = game.time.worldTime;
  let hh, mm;
  try { const d = CAL.timestampToDate(ts); hh = d.hour; mm = d.minute; }
  catch (e) { const s = ((ts - DAYS.off) % DAYS.S + DAYS.S) % DAYS.S; hh = Math.floor(s / DAYS.sph); mm = Math.floor((s % DAYS.sph) / DAYS.spm); }
  return `${dateText(today())}, ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
function span(secs) {
  const sign = secs < 0 ? "back " : "on ";
  let s = Math.abs(secs);
  const d = Math.floor(s / DAYS.S); s -= d * DAYS.S;
  const h = Math.floor(s / DAYS.sph); s -= h * DAYS.sph;
  const m = Math.round(s / DAYS.spm);
  return sign + ([d && `${d} day${d === 1 ? "" : "s"}`, h && `${h} hour${h === 1 ? "" : "s"}`, m && `${m} minute${m === 1 ? "" : "s"}`].filter(Boolean).join(" ") || "0 minutes");
}
// "17 Brauzeit 2512", "Bezahltag 17 Brauzeit 2512 IC" or {year, month, day} -> day number, or null
function parseDate(v) {
  if (!CAL?.dateToTimestamp) return null;
  try {
    if (v && typeof v === "object") return dayOf(CAL.dateToTimestamp({ year: Number(v.year), month: Number(v.month), day: Number(v.day), hour: 12, minute: 0 }));
    const m = String(v ?? "").match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([^\s\d,]+)\s*,?\s*(\d{3,4})/i);
    if (!m) return null;
    const months = DAYS.cal?.monthsArray ?? [];
    let idx = months.findIndex(mo => lc(loc(mo.name)) === lc(m[2]));
    if (idx < 0) idx = months.findIndex(mo => lc(loc(mo.name)).startsWith(lc(m[2])) || lc(loc(mo.abbreviation)) === lc(m[2]));
    if (idx < 0) return null;
    const n = dayOf(CAL.dateToTimestamp({ year: Number(m[3]), month: idx + 1, day: Number(m[1]), hour: 12, minute: 0 }));
    const back = CAL.timestampToDate(noonOf(n));
    return back.day === Number(m[1]) && back.month === idx + 1 ? n : null;
  } catch (e) { return null; }
}
const TIME_FLAG = "dmHelperTime";
const timeOf = j => j?.getFlag("world", TIME_FLAG) ?? null;
async function setTime(j, lastDay) {
  await j.update({ [`flags.world.${TIME_FLAG}`]: { lastDay, S: DAYS.S, off: DAYS.off, at: Date.now() } });
}
async function ensureTime(j) { if (!Number.isFinite(timeOf(j)?.lastDay)) await setTime(j, today()); }

// ---------- offstage clocks (flag world.dmHelperClocks): a faction or NPC, a goal, ordered steps ----------
const SPEED = { slow: 10, steady: 8, fast: 6 };   // dice pace: a step on these faces of the day's d10 (table rule)
const clockTotal = c => c.steps?.length || Number(c.size) || 0;
function reach(c, d) {
  c.done = (c.done ?? 0) + 1;
  c.lastStepDay = d;
  const n = clockTotal(c);
  let line;
  if (c.steps?.length) {
    const s = c.steps[c.done - 1];
    s.reached = d;
    line = `Offstage "${c.name}" (${c.id}): step ${c.done} of ${n} on ${dateText(d)}: ${s.text}${s.trace ? `${/[.!?]$/.test(s.text) ? "" : "."} Trace: ${s.trace}` : ""}`;
  } else line = `Offstage "${c.name}" (${c.id}): segment ${c.done} of ${n} on ${dateText(d)}.`;
  if (c.done >= n) { c.finished = true; line += `${/[.!?]$/.test(line) ? "" : "."} This was its last step: the clock is finished.`; }
  return line;
}
function clockDay(c, d, die) {
  if (c.paused || c.finished || d <= c.start || clockTotal(c) === 0) return [];
  if (c.hold != null && d < c.hold) return [];
  const out = [];
  const pace = c.pace ?? "dice";
  if (pace === "dates") {
    while (!c.finished && c.steps?.[c.done ?? 0]?.day != null && d >= c.steps[c.done ?? 0].day) out.push(reach(c, d));
  } else if (pace === "every") {
    if (d >= (c.nextAt ?? c.start + Number(c.every || 1))) { out.push(reach(c, d)); c.nextAt = d + Number(c.every || 1); }
  } else if (pace === "dice") {
    if (c.lastStepDay !== d && die() >= (SPEED[c.speed] ?? 8)) out.push(reach(c, d));   // at most one step a day
  }
  return out;
}
function parseSteps(list, startDay) {
  const arr = Array.isArray(list) ? list : list ? [list] : [];
  const steps = [];
  for (const s of arr) {
    if (typeof s === "string") {
      const [text, trace] = s.split(/\s*\|\s*|\s+Trace:\s*/i);
      steps.push({ text: String(text ?? "").trim(), trace: String(trace ?? "").trim() });
      continue;
    }
    const st = { text: String(s?.text ?? s?.step ?? "").trim(), trace: String(s?.trace ?? "").trim() };
    if (s?.on !== undefined && s?.on !== null && s?.on !== "") {
      const d = parseDate(s.on);
      if (d === null) return { error: `can't read the date "${typeof s.on === "object" ? JSON.stringify(s.on) : s.on}" (write it like "17 Brauzeit 2512")` };
      st.day = d; st.on = typeof s.on === "object" ? dateText(d) : String(s.on);
    } else if (s?.inDays !== undefined && Number.isFinite(Number(s.inDays))) st.day = startDay + Number(s.inDays);
    if (!st.text) return { error: "every step needs text (what they do) and a trace (what the party could find afterwards)" };
    steps.push(st);
  }
  return { steps };
}
function clockText(c) {
  const n = clockTotal(c), done = c.done ?? 0;
  const pace = c.pace === "dice" || !c.pace ? `dice, ${c.speed ?? "steady"}` : c.pace === "every" ? `a step every ${c.every} day(s)` : c.pace;
  const state = c.finished ? "FINISHED" : c.paused ? "PAUSED" : c.hold != null && c.hold > today() ? `held until ${dateText(c.hold)}` : "running";
  const lines = [`${c.id} "${c.name}" [${state}], ${done} of ${n} done. Goal: ${c.goal}. Source: ${c.source}. Pace: ${pace}.`];
  if (c.steps?.length) {
    const reached = c.steps.slice(0, done).map((s, i) => `${i + 1} on ${dateText(s.reached)}${s.found ? " (trace found)" : ""}`);
    if (reached.length) lines.push(`  Done: ${reached.join("; ")}.`);
    const next = c.steps[done];
    if (next && !c.finished) lines.push(`  Next: step ${done + 1}: ${next.text}${next.day != null ? ` (dated ${dateText(next.day)})` : ""}`);
    const unfound = c.steps.slice(0, done).map((s, i) => ({ s, i })).filter(x => !x.s.found && x.s.trace);
    if (unfound.length) lines.push(`  Traces not yet found: ${unfound.map(x => `step ${x.i + 1}: ${x.s.trace}`).join("; ")}`);
  }
  return lines.join("\n");
}

// ---------- wage ledger (flag world.dmHelperLedger): who is employed by whom, paid up to when ----------
const PAYDAY = "Bezahltag";                        // the Imperial payday; config {set: {payday: "..."}} changes it
const DOUBLE_DAYS = ["marktag", "festag"];         // Up in Arms p.116, Work Ethic 41-55
const LADDER = ["Average (+20)", "Challenging (+0)", "Difficult (-10)", "Hard (-20)", "Very Hard (-30)"];
function isPayday(h, d, cfg) {
  const name = lc(cfg?.payday ?? PAYDAY);
  if (CAL && weekdayNames().includes(name)) return lc(dayInfo(d).weekday) === name;
  return d >= h.start && (d - h.start + 1) % weekLength() === 0;   // no such weekday: every week-length of days worked
}
const rateOn = (h, d) => { let r = 0; for (const x of h.rates ?? []) if (x.from <= d) r = x.bp; return r; };
const isDouble = (h, d) => (h.danger ?? []).includes(d) || (!!h.doubleDays && DOUBLE_DAYS.includes(lc(dayInfo(d).weekday)));
function dayPay(h, d) {
  if (d < h.start || (h.end != null && d > h.end)) return 0;
  return rateOn(h, d) * (isDouble(h, d) ? 2 : 1);
}
function earned(h, upTo) { let s = 0; for (let d = h.start; d <= upTo; d++) s += dayPay(h, d); return s; }
const paidSum = h => (h.payments ?? []).reduce((s, p) => s + Number(p.bp || 0), 0);
const owedOn = (h, d) => earned(h, d) - paidSum(h);
function paidUpTo(h) {                             // the last day the payments cover in full
  const paid = paidSum(h) + 0.5, stop = h.end ?? h.start + 3000;
  let s = 0, d = h.start - 1;
  while (d < stop) { const nx = s + dayPay(h, d + 1); if (nx > paid) break; s = nx; d++; }
  return d;
}
const who = h => `${h.name} (${h.id}${h.employer ? `, employer ${h.employer}` : ""})`;
function lateDifficulty(h, left) {
  const halfPaid = (h.dueBP ?? 0) > 0 && (h.dueBP - left) >= h.dueBP / 2;
  const easier = halfPaid || !!h.hooks?.miserly;
  const why = halfPaid ? "; one step easier: at least half of it has been paid" : h.hooks?.miserly ? "; one step easier: they are Miserly (Up in Arms p. 116)" : "";
  return { diff: LADDER[Math.max(0, Math.min(4, (h.missed ?? 1) - (easier ? 1 : 0)))], why };
}
const thieving = h => !!(h.hooks?.pettyTheft || h.hooks?.rogue || h.hooks?.conArtist);
function wageDay(h, d, cfg) {
  if (h.status !== "employed" || d < h.start) return [];
  const out = [];
  if (h.dueDay != null && d > h.dueDay) {          // a payday has ended
    const left = owedOn(h, h.dueDay);
    if (left > 0.5) {
      h.missed = (h.missed ?? 0) + 1;
      const { diff, why } = lateDifficulty(h, left);
      h.lateDiff = diff;
      out.push(`Wages: ${who(h)} was not paid on ${dateText(h.dueDay)}: ${coin(left)} still owed, missed payday ${h.missed}. ` +
        `Dustin's table rule, not a book rule: ask ${h.employer}'s player for a Leadership Test, ${diff}${why}, then record it with wages {op: "late", id: "${h.id}", sl: <their SL>}.`);
    } else h.missed = 0;
    h.dueDay = null;
  }
  if (isPayday(h, d + 1, cfg)) {
    const o = owedOn(h, d + 1);
    if (o > 0.5) out.push(`Wages: payday tomorrow. ${who(h)} will be owed ${coin(o)}.`);
  }
  if (isPayday(h, d, cfg)) {
    const o = owedOn(h, d);
    if (o > 0.5) {
      const from = paidUpTo(h) + 1, n = d - from + 1;
      let dbl = 0;
      for (let x = from; x <= d; x++) if (dayPay(h, x) > 0 && isDouble(h, x)) dbl++;
      h.dueDay = d; h.dueBP = o;
      out.push(`Wages: ${h.name} (${h.id}) is owed ${coin(o)} today, ${dateText(d)} (${n} day${n === 1 ? "" : "s"} at ${coin(rateOn(h, d))}` +
        `${dbl ? `, ${dbl} of them at double pay` : ""}).`);
    }
  }
  return out;
}
function wagesText(h) {
  const now = today();
  if (h.status !== "employed") {
    const fin = owedOn(h, h.end ?? now);
    return `${h.id} ${h.name}${h.profile ? `, ${h.profile}` : ""}: ${h.status} on ${dateText(h.end ?? now)}${h.note ? ` (${h.note})` : ""}; ` +
      `${fin > 0.5 ? `final pay still owed: ${coin(fin)}` : "paid in full"}.`;
  }
  let next = null;
  for (let k = 0; k <= 2 * weekLength(); k++) if (isPayday(h, now + k, cfgOf(game.journal.getName(JOURNAL)))) { next = now + k; break; }
  const hk = h.hooks ?? {};
  const hooks = [h.doubleDays && "double pay on Marktag and Festag", hk.conArtist && "con artist (money up front)",
    hk.miserly && "Miserly", (hk.pettyTheft || hk.rogue) && "thieving streak"].filter(Boolean);
  const o = owedOn(h, now);
  return `${h.id} ${h.name}${h.profile ? `, ${h.profile}` : ""}, employer ${h.employer}${h.job ? `: ${h.job}` : ""}; ${h.agreed} (${coin(rateOn(h, now))} a day worked).\n` +
    `  Paid up to ${dateText(paidUpTo(h))}; ${o > 0.5 ? `owed ${coin(o)} now` : o < -0.5 ? `in credit ${coin(-o)}` : "nothing owed now"}; ` +
    `next payday ${next != null ? dateText(next) : "?"}; missed paydays ${h.missed ?? 0}.${hooks.length ? ` Quirks with a pay hook: ${hooks.join(", ")}.` : ""}`;
}
async function findRolled(j, who, place) {
  for (const p of j.pages) {
    const r = p.getFlag("world", "dmHelper");
    if (!r?.hirelings || (place && lc(p.name) !== lc(place))) continue;
    const i = r.hirelings.findIndex((x, k) => (place && String(k + 1) === String(who)) || lc(x.name) === lc(who));
    const k = i >= 0 ? i : r.hirelings.findIndex(x => lc(x.name).includes(lc(who)));
    if (k >= 0) return { rec: r.hirelings[k], place: p.name };
  }
  return null;
}
function findCharacter(name) {
  const n = lc(name);
  const cs = game.actors.filter(x => x.type === "character");
  return cs.find(x => lc(x.name) === n) ?? cs.find(x => lc(x.name).startsWith(n)) ?? cs.find(x => lc(x.name).split(/\s+/)[0] === n.split(/\s+/)[0]) ?? null;
}
async function runDays(j, from, to, rolls) {
  const clocks = foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []);
  const ledger = foundry.utils.deepClone(j.getFlag("world", "dmHelperLedger") ?? []);
  if (!clocks.length && !ledger.length) return [];
  const cfg = cfgOf(j);
  const forced = Array.isArray(rolls) ? rolls.map(Number) : null;
  const die = () => (forced?.length ? forced.shift() : rnd(10));    // the rolls are made here and shown nowhere
  const out = [];
  for (let d = from + 1; d <= to; d++) {
    for (const c of clocks) out.push(...clockDay(c, d, die));
    for (const h of ledger) out.push(...wageDay(h, d, cfg));
  }
  await j.update({ "flags.world.dmHelperClocks": clocks, "flags.world.dmHelperLedger": ledger });
  return out;
}
function dangerText(h) {
  const loot = BOOK_NOTES[h.profile] && h.profile === "Seasoned Mercenary" ? ` Core p. 309 table: a Seasoned Mercenary ${BOOK_NOTES[h.profile]}.` : "";
  return `${h.name} (${h.id}). Core p. 309, a book rule: if the job is unexpectedly dangerous, hirelings expect double the normal pay unless a Leadership Test is passed. ` +
    `Ask ${h.employer}'s player for a Leadership Test (you set the difficulty; opposed by ${h.name}'s Cool if there is no natural hierarchy or the order is particularly challenging, Core p. 126). ` +
    `If it fails: wages {op: "danger", id: "${h.id}", passed: false, days: <dangerous days>} doubles those days' pay.${loot}`;
}
function npcName(gender) {
  try { return String(game.wfrp4e.names.generateName({ species: "human", gender })).trim() || null; } catch (e) { return null; }
}
async function rollHireling(kind) {
  const profile = PROFILES[kind] ? kind : "Porter";
  const gender = rnd(2) === 1 ? "male" : "female";
  const tpl = await draw(UIA, "Hireling Templates");
  const phys = await draw(UIA, "Physical Quirks"), work = await draw(UIA, "Work Ethic"), pers = await draw(UIA, "Personality Quirks");
  const h = {
    name: npcName(gender) || `${profile} #${rnd(99)}`, gender, profile,
    status: PROFILES[profile],
    template: tpl.text, templateId: tpl.id, templateRoll: tpl.roll ?? null,
    physical: phys.text,
    work: work.text, workRoll: work.roll ?? null,
    personality: pers.text, personalityRoll: pers.roll ?? null,
    actorId: null,
  };
  h.wage = askText(h);       // the asking wage, Core p.309 (kept as text; the ledger works it out again)
  return h;
}
// ---------- eyes on the table: places, doors, the players' scene (shared with watch.js when it's loaded) ----------
const YD = 2 / 100;                                           // gridless maps, 2 yards per 100 px
const lc = s => String(s ?? "").trim().toLowerCase();
const yds = px => Math.round(px * YD * 10) / 10;
const EYES = globalThis.DMHelperWatch;
const centreOf = td => { const g = td.parent?.grid?.size ?? 100, s = td._source ?? td; return { x: s.x + (td.width ?? 1) * g / 2, y: s.y + (td.height ?? 1) * g / 2 }; };
const whereIs = td => EYES?.where ? EYES.where(td) : `at (${yds(centreOf(td).x)}, ${yds(centreOf(td).y)}) yd`;
const doorName = w => EYES?.doorLabel ? EYES.doorLabel(w)
  : (w.getFlag("world", "dmHelperName") || `door at (${yds((w.c[0] + w.c[2]) / 2)}, ${yds((w.c[1] + w.c[3]) / 2)})`);
const isPC = actor => actor?.type === "character" && game.users.some(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
function playersScene() {
  const n = {};
  for (const u of game.users) if (u.active && !u.isGM && u.viewedScene) n[u.viewedScene] = (n[u.viewedScene] ?? 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0];
  return game.scenes.get(best) ?? game.scenes.active ?? canvas?.scene ?? null;
}
function findScene(s) {
  if (!s) return playersScene();
  return game.scenes.get(s) ?? game.scenes.find(x => lc(x.name) === lc(s)) ?? game.scenes.find(x => lc(x.name).includes(lc(s))) ?? null;
}
function findDoor(scene, d) {
  const doors = scene.walls.filter(w => w.door);
  return doors.find(w => w.id === d) ?? doors.find(w => lc(w.getFlag("world", "dmHelperName")) === lc(d))
    ?? doors.find(w => lc(doorName(w)) === lc(d)) ?? null;
}
const doorList = scene => scene.walls.filter(w => w.door).slice(0, 15).map(w => `${w.id} "${doorName(w)}"`).join("; ") || "none";
const WATCH_KINDS = ["area", "door", "near", "vital", "condition", "item"];
const VITAL_FIELDS = ["wounds", "fortune", "fate", "resolve", "resilience", "corruption"];
function watchText(w) {
  const sc = w.sceneName ? ` on "${w.sceneName}"` : "";
  const what = {
    area: () => `a token enters region "${w.regionName}"${sc}`,
    door: () => `door "${w.doorLabel}" ${w.on === "any" ? "changes" : "opens"}${sc}`,
    near: () => `within ${w.within} yd of ${w.token}${w.los ? " with line of sight" : ""}${sc}`,
    vital: () => `${w.actor}'s ${w.field} ${w.atOrBelow !== undefined ? `at or below ${w.atOrBelow}` : `at or above ${w.atOrAbove}`}`,
    condition: () => `${w.actor} gains ${w.match}`,
    item: () => `${w.actor} ${w.lost ? "loses" : "gains"} ${w.match}`,
  }[w.kind]?.() ?? w.kind;
  const state = w.once !== false ? (w.spent ? `spent ${new Date(w.spentAt ?? 0).toLocaleTimeString()}` : "armed, once")
    : `armed, repeats (cooldown ${w.cooldown ?? 5} min${w.fired ? `, fired ${w.fired}x` : ""})`;
  const who = ["area", "near"].includes(w.kind) ? `, who: ${w.who ?? "pcs"}` : "";
  return `${w.id} "${w.label}" [${state}]: ${what}${who}. Note: ${w.note || "(none)"}`;
}

const brief = (h, i) => `${i + 1}. ${h.name} (${h.gender === "male" ? "m" : "f"}), ${h.profile}, ${askText(h)}` +
  `${h.actorId ? " [actor built]" : ""}\n   Template: ${h.template}\n   Looks: ${h.physical}\n   Work ethic: ${h.work}\n   Manner: ${h.personality}`;
const pageHtml = rec => `<p><em>${rec.size}</em>. Rolled by DM Helper with the Up in Arms hireling tables. GM only.</p>` +
  (rec.hirelings.map((h, i) => `<h3>${i + 1}. ${h.name}, ${h.profile}</h3><p>${askText(h).replace(/^asks/, "Asks")}; Status ${h.status}.</p>` +
    `<ul><li>Template: ${h.template}</li><li>Physical quirk: ${h.physical}</li><li>Work ethic: ${h.work}</li><li>Personality: ${h.personality}</li></ul>`).join("")
    || "<p>Nobody for hire.</p>");

// ---------- scene soundscapes (soundscape.js in malus-narrator does the playing) ----------
async function soundscape(args, timeout) {
  let mod;
  try { mod = await import("/modules/malus-narrator/soundscape.js"); } catch (e) { return null; }
  return mod.request(args, timeout);
}

switch (act) {
  case "place": {
    if (!a.name) return "place needs a name and a size (farm, hamlet, village, town, city)";
    const j = await journal();
    const page = pageFor(j, a.name);
    let rec = page?.getFlag("world", "dmHelper");
    if (rec && !a.reroll && !a.more) {
      return `${rec.name} (${rec.size}), as rolled before:\n` + (rec.hirelings.map(brief).join("\n") || "nobody for hire");
    }
    const raw = String(a.size ?? rec?.size ?? "village").toLowerCase();
    const size = SIZE_ALIAS[raw] ?? raw;
    if (!SIZES[size]) return "size must be farm, hamlet, village, town or city";
    const weights = cfgOf(j).hirelingWeights?.[size] ?? WEIGHTS[size];
    const list = a.more && rec ? rec.hirelings : [];
    // extra: the DM's call for the place (+2 a border town full of sellswords, -1 a plague village)
    const n = a.more && rec ? rnd(3) : Math.max(0, SIZES[size]() + Number(a.extra ?? 0));
    for (let i = 0; i < n; i++) list.push(await rollHireling(a.kind ?? pick(weights)));
    rec = { name: a.name, size, hirelings: list, t: Date.now() };
    if (page) await page.update({ "text.content": pageHtml(rec), "flags.world.dmHelper": rec });
    else await j.createEmbeddedDocuments("JournalEntryPage", [{ name: a.name, type: "text", text: { content: pageHtml(rec) }, flags: { world: { dmHelper: rec } } }]);
    return `${a.name} (${size}): ${list.length} for hire\n` + (list.map(brief).join("\n") || "nobody for hire");
  }

  case "hire": {
    const j = await journal();
    const page = pageFor(j, a.place);
    const rec = page?.getFlag("world", "dmHelper");
    if (!rec) return `no place named ${a.place}; run place first`;
    const h = rec.hirelings.find((x, i) => String(i + 1) === String(a.who) || x.name.toLowerCase().includes(String(a.who).toLowerCase()));
    if (!h) return `no hireling "${a.who}" in ${rec.name}`;
    if (h.actorId && game.actors.get(h.actorId)) return `${h.name} is already built: Actor.${h.actorId}`;
    const pack = game.packs.get(PROFILE_PACK);
    const entry = (await pack.getIndex()).find(e => e.name === h.profile);
    if (!entry) return `Up in Arms profile "${h.profile}" not found`;
    const obj = (await pack.getDocument(entry._id)).toObject();
    const folder = game.folders.find(f => f.type === "Actor" && f.name === "Hirelings") ?? await Folder.create({ name: "Hirelings", type: "Actor" });
    delete obj._id;
    obj.name = h.name;
    obj.folder = folder.id;
    obj.prototypeToken = { ...(obj.prototypeToken ?? {}), name: h.name, actorLink: true };
    foundry.utils.setProperty(obj, "system.details.gmnotes.value",
      `<p><strong>${h.profile}</strong>, met in ${rec.name}. ${askText(h).replace(/^asks/, "Asks")}; Status ${h.status}.</p>` +
      `<p><strong>Template</strong>: ${h.template}</p><p><strong>Physical Quirk</strong>: ${h.physical}</p>` +
      `<p><strong>Work Ethic</strong>: ${h.work}</p><p><strong>Personality Quirk</strong>: ${h.personality}</p>`);
    if (foundry.utils.hasProperty(obj, "system.details.gender.value")) obj.system.details.gender.value = h.gender === "male" ? "Male" : "Female";
    const actor = await Actor.create(obj);
    let tplNote = "";
    const tplItemId = TEMPLATE_ITEMS[h.templateId];
    if (tplItemId) {
      const item = await warhammer.utility.findItemId(tplItemId);
      if (item) { await actor.createEmbeddedDocuments("Item", [item.toObject()]); tplNote = `, template "${item.name}" applied`; }
    }
    h.actorId = actor.id;
    await page.update({ "text.content": pageHtml(rec), "flags.world.dmHelper": rec });
    return `built ${h.name} (${h.profile}) as Actor.${actor.id} in Actors > Hirelings${tplNote}. Quirks are in the GM notes. Place the token with manage-actors.`;
  }

  case "places": {
    const j = game.journal.getName(JOURNAL);
    if (!j?.pages.size) return "no places rolled yet";
    return j.pages.map(p => { const r = p.getFlag("world", "dmHelper"); return `${p.name} (${r?.size}): ${r?.hirelings?.map(h => `${h.name}, ${h.profile}`).join("; ") || "nobody"}`; }).join("\n");
  }

  case "forget": {
    const j = game.journal.getName(JOURNAL);
    if (!j) return "nothing to forget";
    const ids = a.all ? j.pages.map(p => p.id) : [pageFor(j, a.name)?.id].filter(Boolean);
    if (!ids.length) return `no place named ${a.name}`;
    await j.deleteEmbeddedDocuments("JournalEntryPage", ids);
    return `forgot ${ids.length} place(s); any hireling actors already built were left alone`;
  }

  case "travel": {
    // Core p.262-263: "roll 1d10 per day of travel and have an event occur on the roll of an 8",
    // then the Travel Events table. Settings may tune it per region:
    //   config set {regions: {"<name>": {eventOn: [8, 9], table: "<world roll table name>"}}, pressure: 1}
    // pressure: each point makes one more face an event (9, 10, 7, ...): the party is hunted, the land is at war.
    const j = game.journal.getName(JOURNAL);
    const cfg = cfgOf(j);
    const days = Math.min(30, Math.max(1, Number(a.days ?? 1)));
    const regs = cfg.regions ?? {};
    const reg = regs[a.region] ?? Object.entries(regs).find(([k]) => k.toLowerCase() === String(a.region ?? "").toLowerCase())?.[1] ?? {};
    const faces = new Set(reg.eventOn ?? [8]);
    const extra = Number(cfg.pressure ?? 0) + Number(a.pressure ?? 0);
    for (const f of [9, 10, 7, 6, 5, 4].slice(0, Math.max(0, extra))) faces.add(f);
    const out = [];
    for (let d = 1; d <= days; d++) {
      const roll = rnd(10);
      if (!faces.has(roll)) { out.push(`day ${d}: d10=${roll}, nothing of note`); continue; }
      const own = reg.table ? game.tables.getName(reg.table) : null;
      let ev;
      if (own) { const dr = await own.roll(); ev = `[${reg.table}] ` + dr.results.map(r => strip(r.description || r.text || r.name)).join("; "); }
      else { const t = await draw(CORE, "Travel Table"); ev = `[Core Travel Events] ${t.text}`; }
      out.push(`day ${d}: d10=${roll}, EVENT: ${ev}`);
    }
    const hrs = Number(a.hours ?? 6);
    const tired = hrs > 6 ? `\nOver 6 hours' travel a day: each traveller takes an Endurance Test each day or gains a Fatigued Condition (Core).` : "";
    return `${a.region ?? "Travel"}, ${days} day(s), event on a roll of ${[...faces].sort((x, y) => x - y).join(" or ")}:\n${out.join("\n")}${tired}` +
      `\nFit each event to where the party is and to the campaign's open threads; a successful Perception or Outdoor Survival Test may let them avoid a nasty one (Core p.264).`;
  }

  case "spark": {
    // Ideas from the books' own GM tables, for when a scene needs a push.
    const kind = String(a.kind ?? "tavern").toLowerCase();
    if (kind === "tavern") return "In a tavern (GM booklet): " + (await draw(CORE, "You Find Yourself In A Tavern - What Happens Next?")).text;
    if (kind === "job") return `A job (GM booklet). Who: ${(await draw(CORE, "I Need A Job! - Who")).text} What: ${(await draw(CORE, "I Need A Job! - What")).text} Why: ${(await draw(CORE, "I Need A Job! - Why")).text}`;
    if (kind === "contract") return `A contract (Up in Arms). Where: ${(await draw(UIA, "Job Generator - Location")).text}; Objective: ${(await draw(UIA, "Job Generator - Objective")).text}; Employer: ${(await draw(UIA, "Job Generator - Personality")).text}`;
    if (kind === "npc") return `An NPC (GM booklet). Trait: ${(await draw(CORE, "Character Trait")).text}; Motivation: ${(await draw(CORE, "Character Motivation")).text}; Quirk: ${(await draw(CORE, "Character Quirk")).text}; Ambition: ${(await draw(CORE, "Character Ambition")).text}`;
    return "spark kinds: tavern, job, contract, npc";
  }

  case "config": {
    const j = await journal();
    if (a.reset) { await j.unsetFlag("world", "dmHelperConfig"); await j.setFlag("world", "dmHelperConfig", {}); return "campaign settings cleared (places kept; use forget {all: true} for those)"; }
    if (a.set && typeof a.set === "object") {
      const next = foundry.utils.mergeObject(foundry.utils.deepClone(cfgOf(j)), a.set, { inplace: false });
      await j.unsetFlag("world", "dmHelperConfig");
      await j.setFlag("world", "dmHelperConfig", next);
    }
    return "campaign settings: " + JSON.stringify(cfgOf(game.journal.getName(JOURNAL)));
  }

  case "status": {
    // The whole table in about 20 lines, instead of several foundry-mcp reads.
    const scene = findScene(a.scene);
    if (!scene) return `no scene "${a.scene}"`;
    const out = [];
    let when = "";
    try { const c = globalThis.CALENDARIA?.api, n = c.getCurrentDateTime(); when = `${c.formatDate(n)} IC, ${String(n.hour).padStart(2, "0")}:${String(n.minute).padStart(2, "0")}`; }
    catch (e) { when = `world time ${game.time.worldTime}`; }
    out.push(`Scene "${scene.name}"${scene.active ? " (active)" : ""}. ${when}. Game ${game.paused ? "PAUSED" : "running"}.`);
    // who plays whom comes from Foundry (assigned character, else the characters a player owns), never from code
    const playsOf = u => {
      if (u.character) return [u.character.name];
      return u.isGM ? [] : game.actors.filter(x => x.type === "character" && x.testUserPermission(u, "OWNER")).map(x => x.name);
    };
    out.push("Logged in: " + game.users.filter(u => u.active && u.name !== "Claude")
      .map(u => { const p = playsOf(u); return `${u.name}${u.isGM ? " (GM)" : ""}${p.length ? ` plays ${p.join(" / ")}` : ""} on "${game.scenes.get(u.viewedScene)?.name ?? "?"}"`; })
      .join("; ") + ".");
    const playerOf = actor => game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER")).map(u => u.name).join(", ");
    const fx = actor => {
      const names = (actor?.effects ?? []).filter(e => !e.disabled).map(e => {
        const v = Number(e.conditionValue ?? e.system?.condition?.value ?? 0);
        return v > 1 ? `${e.name} ${v}` : e.name;
      });
      return names.length ? names.join(", ") : "no conditions";
    };
    const wounds = actor => { const w = actor?.system?.status?.wounds; return w ? `Wounds ${w.value}/${w.max}` : ""; };
    const pcs = scene.tokens.filter(t => isPC(t.actor));
    out.push(pcs.length ? "PCs:" : "PCs: none on this scene.");
    for (const t of pcs) {
      const st = t.actor.system?.status ?? {};
      out.push(`- ${t.name} (${playerOf(t.actor) || "no player"}): ${whereIs(t)}, ${wounds(t.actor)}, Fortune ${st.fortune?.value ?? "?"}, Fate ${st.fate?.value ?? "?"}, ` +
        `Corruption ${st.corruption?.value ?? "?"}; ${fx(t.actor)}${t.hidden ? "; token hidden" : ""}.`);
    }
    const elsewhere = game.actors.filter(x => isPC(x) && !pcs.some(t => t.actor?.id === x.id)
      && game.users.some(u => u.active && u.character?.id === x.id));
    if (elsewhere.length) out.push("PCs of logged-in players not on this scene: " + elsewhere.map(x => x.name).join(", ") + ".");
    const pcPts = pcs.map(t => ({ t, p: centreOf(t) }));
    const others = scene.tokens.filter(t => !isPC(t.actor)).map(t => {
      const p = centreOf(t);
      const near = pcPts.map(x => ({ n: x.t.name, d: Math.hypot(x.p.x - p.x, x.p.y - p.y) * YD })).sort((x, y) => x.d - y.d)[0];
      return { t, near };
    }).sort((x, y) => (x.near?.d ?? 1e9) - (y.near?.d ?? 1e9));
    if (others.length) out.push(`Others (${others.length}${others.length > 15 ? ", nearest 15" : ""}):`);
    for (const { t, near } of others.slice(0, 15)) {
      out.push(`- ${t.name}${t.hidden ? " [hidden]" : ""}: ${whereIs(t)}${near ? `, ${Math.round(near.d)} yd from ${near.n}` : ""}` +
        `${wounds(t.actor) ? `, ${wounds(t.actor)}` : ""}${t.actor?.effects?.size ? `; ${fx(t.actor)}` : ""}.`);
    }
    const doors = scene.walls.filter(w => w.door && w.ds !== 0);
    out.push("Doors open or locked: " + (doors.map(w => `"${doorName(w)}" ${w.ds === 1 ? "open" : "locked"}`).join("; ") || "none (all closed)") + ".");
    const combat = game.combats.find(c => c.started && c.scene?.id === scene.id);
    if (combat) out.push(`Combat: round ${combat.round}, turn: ${combat.combatant?.name ?? "?"}. Order: ` +
      combat.turns.map(c => `${c.name} ${c.initiative ?? "-"}${c.defeated ? " (defeated)" : ""}`).join(", ") + ".");
    else out.push("Combat: none.");
    const ws = (game.journal.getName(JOURNAL)?.getFlag("world", "dmHelperWatches") ?? []).filter(w => !w.spent && (!w.scene || w.scene === scene.id));
    out.push("Armed watches here: " + (ws.map(w => `${w.id} "${w.label}"`).join(", ") || "none") + ".");
    const hj = game.journal.getName(JOURNAL);
    const clocks = hj?.getFlag("world", "dmHelperClocks") ?? [];
    const run = clocks.filter(c => !c.finished && !c.paused);
    const unfound = clocks.reduce((s, c) => s + (c.steps ?? []).filter(x => x.reached != null && !x.found && x.trace).length, 0);
    try { const line = await soundscape({ op: "statusline" }, 4000); if (typeof line === "string") out.push(line); }
    catch (e) { /* soundscapes not loaded */ }
    out.push(clocks.length ? `Offstage clocks: ${run.length} running${run.length ? ` (${run.slice(0, 6).map(c => `${c.id} "${c.name}" ${c.done ?? 0}/${clockTotal(c)}`).join(", ")}${run.length > 6 ? ", ..." : ""})` : ""}` +
      `${clocks.length > run.length ? `, ${clocks.length - run.length} paused or finished` : ""}; ${unfound} trace${unfound === 1 ? "" : "s"} not yet found.` : "Offstage clocks: none.");
    const hired = (hj?.getFlag("world", "dmHelperLedger") ?? []).filter(h => h.status === "employed");
    const hcfg = cfgOf(hj), d0 = today();
    out.push("Hirelings: " + (hired.map(h => {
      let k = null;
      for (let i = 0; i <= 2 * weekLength(); i++) if (isPayday(h, d0 + i, hcfg)) { k = i; break; }
      const o = owedOn(h, d0);
      return `${who(h)} ${o > 0.5 ? `owed ${coin(o)}` : "paid up"}, ${k === 0 ? "payday today" : k === 1 ? "payday tomorrow" : k != null ? `payday in ${k} days` : "no payday found"}${h.missed ? `, ${h.missed} missed payday(s)` : ""}`;
    }).join("; ") || "none") + ".");
    return out.join("\n");
  }

  case "watch": {
    // The DM's tripwires. Invisible to every player; watch.js on the table GM's client trips them.
    const op = lc(a.op ?? "list");
    const j = await journal();
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperWatches") ?? []);
    const save = l => j.update({ "flags.world.dmHelperWatches": l });
    const dropRegions = async gone => {
      for (const w of gone) {
        if (!w.createdRegion || list.some(x => x.createdRegion && x.region === w.region && !gone.includes(x))) continue;
        const s = game.scenes.get(w.scene);
        if (s?.regions.get(w.region)) await s.deleteEmbeddedDocuments("Region", [w.region]);
      }
    };
    if (op === "list") {
      const sc = a.scene ? findScene(a.scene) : null;
      const shown = list.filter(w => !sc || w.scene === sc.id);
      return shown.length ? shown.map(watchText).join("\n") : "no watches";
    }
    if (op === "remove") {
      const gone = list.filter(w => w.id === a.id || lc(w.label) === lc(a.id));
      if (!gone.length) return `no watch "${a.id}"; ids: ${list.map(w => w.id).join(", ") || "none"}`;
      await dropRegions(gone);
      await save(list.filter(w => !gone.includes(w)));
      return `removed ${gone.map(w => w.id).join(", ")}`;
    }
    if (op === "clear") {
      const sc = a.scene ? findScene(a.scene) : null;
      if (a.scene && !sc) return `no scene "${a.scene}"`;
      const gone = list.filter(w => !sc || w.scene === sc.id);
      await dropRegions(gone);
      await save(list.filter(w => !gone.includes(w)));
      return `cleared ${gone.length} watch(es)${sc ? ` on "${sc.name}"` : ""}, with any regions the helper made for them`;
    }
    if (op !== "add") return "watch ops: add | list | remove {id} | clear {scene?}";
    const kind = lc(a.kind);
    if (!WATCH_KINDS.includes(kind)) return `watch kind must be one of ${WATCH_KINDS.join(", ")}`;
    const scene = findScene(a.scene);
    if (!scene && ["area", "door", "near"].includes(kind)) return `no scene "${a.scene ?? ""}" (and no players' scene to default to)`;
    const n = Math.max(0, ...list.map(w => Number(String(w.id).replace(/^w/, "")) || 0)) + 1;
    const w = { id: `w${n}`, kind, note: String(a.note ?? ""), scene: scene?.id ?? null, sceneName: scene?.name ?? null,
      once: a.once !== false, cooldown: Number(a.cooldown ?? 5), spent: false, created: Date.now() };
    if (["area", "near"].includes(kind)) w.who = a.who ?? "pcs";
    const whose = a.who ?? a.actor ?? "pcs";                   // vital/condition/item: whose ("actor" can't pass through foundry-mcp)
    if (kind === "area") {
      let r = null;
      if (a.region) {
        r = scene.regions.find(x => lc(x.name) === lc(a.region)) ?? scene.regions.find(x => lc(x.name).includes(lc(a.region)));
        if (!r) return `no region "${a.region}" on "${scene.name}"; regions: ${scene.regions.map(x => `"${x.name}"`).join(", ") || "none"}. Or give rect {x, y, w, h} in yards and a name.`;
      } else if (a.rect) {
        const px = v => Number(v) / YD;
        const R = a.rect;
        if (![R.x, R.y, R.w, R.h].every(v => Number.isFinite(Number(v))) || !(R.w > 0 && R.h > 0)) return "rect needs x, y, w, h in yards (w and h above 0)";
        [r] = await scene.createEmbeddedDocuments("Region", [{
          name: a.name ?? a.label ?? `Watch area ${n}`, color: "#8a2b2b", visibility: CONST.REGION_VISIBILITY.LAYER,
          shapes: [{ type: "rectangle", x: px(R.x), y: px(R.y), width: px(R.w), height: px(R.h), rotation: 0 }],
          flags: { world: { dmHelperWatchRegion: true } },
        }]);
        w.createdRegion = true;
      } else return "area needs region: \"<name of a Region on the scene>\", or rect: {x, y, w, h} in yards plus a name";
      Object.assign(w, { region: r.id, regionName: r.name, label: a.label ?? r.name });
    } else if (kind === "door") {
      const d = findDoor(scene, String(a.door ?? ""));
      if (!d) return `no door "${a.door}" on "${scene.name}"; doors: ${doorList(scene)}`;
      Object.assign(w, { wallId: d.id, doorLabel: doorName(d), on: lc(a.on) === "any" ? "any" : "open", label: a.label ?? `door ${doorName(d)}` });
    } else if (kind === "near") {
      const tn = a.target ?? a.token;                         // "token" can't be passed through foundry-mcp
      if (!tn) return "near needs target: \"<token name>\" (the token to watch) and within: <yards>";
      const t = scene.tokens.find(x => lc(x.name) === lc(tn)) ?? scene.tokens.find(x => lc(x.name).startsWith(lc(tn)));
      if (!t) return `no token "${tn}" on "${scene.name}"`;
      Object.assign(w, { token: t.name, within: Number(a.within ?? 5), los: !!a.los, label: a.label ?? `near ${t.name}` });
    } else if (kind === "vital") {
      const field = lc(a.field ?? "wounds");
      if (!VITAL_FIELDS.includes(field)) return `field must be one of ${VITAL_FIELDS.join(", ")}`;
      if (a.atOrBelow === undefined && a.atOrAbove === undefined) return "vital needs atOrBelow or atOrAbove";
      Object.assign(w, { actor: whose, field, label: a.label ?? `${whose} ${field}` });
      if (a.atOrBelow !== undefined) w.atOrBelow = Number(a.atOrBelow);
      if (a.atOrAbove !== undefined) w.atOrAbove = Number(a.atOrAbove);
    } else {
      if (!a.name) return `${kind} needs name (the ${kind} to look for) and who (a character's name, or "pcs")`;
      Object.assign(w, { actor: whose, match: String(a.name), label: a.label ?? `${whose} ${a.name}` });
      if (kind === "item") w.lost = !!a.lost;
    }
    list.push(w);
    await save(list);
    return `added ${watchText(w)}\nPlayers can't see it. When it trips you get a DM Helper alert.`;
  }

  case "name-door": {
    const scene = findScene(a.scene);
    if (!scene) return `no scene "${a.scene ?? ""}"`;
    const d = findDoor(scene, String(a.door ?? ""));
    if (!d) return `no door "${a.door}" on "${scene.name}"; doors: ${doorList(scene)}`;
    if (!a.name) return "name-door needs name";
    await d.setFlag("world", "dmHelperName", String(a.name));
    return `door ${d.id} on "${scene.name}" is now "${a.name}"`;
  }

  case "pass": {
    // Move game time and hear, in the same answer, what the offstage clocks and the wage ledger did.
    const secs = Number(a.days ?? 0) * DAYS.S + Number(a.hours ?? 0) * DAYS.sph + Number(a.minutes ?? 0) * DAYS.spm;
    if (!Number.isFinite(secs) || secs === 0) return "pass needs days, hours or minutes (negative numbers go back)";
    if (Math.abs(secs) > 400 * DAYS.S) return `Refused: that is more than 400 days (${Math.round(secs / DAYS.S)}). Check the number; a real jump that long goes in parts.`;
    const j = await journal();
    const from = game.time.worldTime, toDay = dayOf(from + secs);
    const t = timeOf(j);
    const last = Number.isFinite(t?.lastDay) ? t.lastDay : dayOf(from);
    const lines = toDay > last ? await runDays(j, last, toDay) : [];
    const note = toDay < last ? [`Time moved back to ${dateText(toDay)}: nothing offstage or in the wage ledger was undone.`] : [];
    await setTime(j, toDay);              // before the clock moves, so upkeep.js finds nothing left to report
    await game.time.advance(secs);
    const busy = (j.getFlag("world", "dmHelperClocks") ?? []).length || (j.getFlag("world", "dmHelperLedger") ?? []).length;
    return [`Now ${nowText()} (moved ${span(secs)}).`, ...note, ...lines,
      ...(!lines.length && !note.length && busy && toDay > last ? ["Offstage clocks and wages: nothing new."] : [])].join("\n");
  }

  case "tick": {
    // The day engine on its own. upkeep.js calls it after world time moved some other way (a GM's
    // hand on the calendar); its lines go into the DM's digest. Tests: {test: true, days, from?, rolls?}
    // runs those days with forced d10s, without moving the calendar or the day marker.
    const j = await journal();
    if (a.test) {
      const from = a.from !== undefined && Number.isFinite(Number(a.from)) ? Number(a.from) : today();
      const lines = await runDays(j, from, from + Math.max(0, Math.min(400, Number(a.days ?? 1))), a.rolls);
      return lines.join("\n") || "(nothing)";
    }
    const t = timeOf(j), now = today();
    if (!Number.isFinite(t?.lastDay)) { await setTime(j, now); return ""; }
    if (now === t.lastDay) return "";
    if (now < t.lastDay) { await setTime(j, now); return `Time moved back to ${dateText(now)}: nothing offstage or in the wage ledger was undone.`; }
    if (now - t.lastDay > 400) {
      await setTime(j, now);
      return `Time jumped ${now - t.lastDay} days to ${dateText(now)}. That is more than 400, so the offstage clocks and wages were not run for it (a typo guard); set them right with offstage advance and wages paid.`;
    }
    const lines = await runDays(j, t.lastDay, now);
    await setTime(j, now);
    return lines.join("\n");
  }

  case "offstage": {
    // Hidden clocks for factions and NPCs acting while the party is elsewhere. Players never see them.
    // (Not the same as DM Tools "clock", the visible Global Progress Clocks countdown.)
    const op = lc(a.op ?? "list");
    const j = await journal();
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperClocks") ?? []);
    const save = l => j.update({ "flags.world.dmHelperClocks": l });
    const find = id => list.find(c => c.id === id || lc(c.name) === lc(id)) ?? list.find(c => lc(c.name).includes(lc(id)));
    if (op === "list") return list.length ? list.map(clockText).join("\n") : "no offstage clocks";
    if (op === "clear") { await save([]); return `cleared ${list.length} offstage clock(s)`; }
    if (op === "add") {
      if (!a.name || !a.goal) return "offstage add needs name (the faction or NPC), goal, source and steps (or size for a bare countdown)";
      if (!a.source) return 'offstage add needs source: the owned book and page, or "campaign plan". Steps come only from those.';
      const start = today();
      const parsed = parseSteps(a.steps, start);
      if (parsed.error) return parsed.error;
      const size = Number(a.size ?? 0);
      if (!parsed.steps.length && !(size > 0)) return "give steps [{text, trace, on? | inDays?}, ...] or size: N for a bare countdown";
      const dated = parsed.steps.length && parsed.steps.every(s => s.day != null);
      const pace = ["dice", "dates", "every", "manual"].includes(lc(a.pace)) ? lc(a.pace) : dated ? "dates" : "dice";
      if (pace === "dates" && !parsed.steps.some(s => s.day != null)) return 'pace "dates" needs steps with on: "<date>" or inDays: N';
      if (pace === "every" && !(Number(a.every) > 0)) return 'pace "every" needs every: <days>';
      const speed = SPEED[lc(a.speed)] ? lc(a.speed) : "steady";
      const n = Math.max(0, ...list.map(c => Number(String(c.id).replace(/^c/, "")) || 0)) + 1;
      const c = { id: `c${n}`, name: String(a.name), goal: String(a.goal), source: String(a.source), pace, speed,
        every: pace === "every" ? Number(a.every) : null, steps: parsed.steps, size: parsed.steps.length ? null : size,
        done: 0, start, paused: false, finished: false, hold: null, created: Date.now() };
      list.push(c);
      await ensureTime(j);
      await save(list);
      return `added ${clockText(c)}\nHidden from every player. It moves when game time passes (use pass); you hear its steps in pass answers and your digest.`;
    }
    const c = find(String(a.id ?? ""));
    if (!c) return `no offstage clock "${a.id ?? ""}"; ids: ${list.map(x => `${x.id} "${x.name}"`).join(", ") || "none"}`;
    const by = Math.max(1, Number(a.by ?? 1) || 1);
    if (op === "advance") {
      const lines = [];
      for (let i = 0; i < by && !c.finished; i++) lines.push(reach(c, today()));
      await save(list);
      return lines.join("\n") || `${c.id} is already finished`;
    }
    if (op === "setback") {
      if (a.days !== undefined) {                    // delay the next step
        const days = Math.max(1, Number(a.days) || 1);
        if (c.pace === "dates") for (const s of c.steps.slice(c.done ?? 0)) { if (s.day != null) s.day += days; }
        else if (c.pace === "every") c.nextAt = (c.nextAt ?? c.start + c.every) + days;
        else c.hold = Math.max(c.hold ?? 0, today() + days + 1);
        await save(list);
        return `${c.id} "${c.name}" set back ${days} day(s): ${clockText(c)}`;
      }
      let undone = 0;                                 // undo the latest steps that left no found trace
      while (undone < by && (c.done ?? 0) > 0) {
        const s = c.steps?.[c.done - 1];
        if (s?.found) break;
        if (s) delete s.reached;
        c.done--; undone++;
      }
      c.finished = false;
      await save(list);
      return `${c.id} "${c.name}": ${undone} step(s) undone${undone < by ? " (a step whose trace the party has found can't be undone)" : ""}. ${c.done} of ${clockTotal(c)} done now.`;
    }
    if (op === "pause" || op === "resume") { c.paused = op === "pause"; await save(list); return `${c.id} "${c.name}" ${op === "pause" ? "paused" : "running again"}`; }
    if (op === "found") {
      const k = Number(a.step);
      const s = c.steps?.[k - 1];
      if (!s || s.reached == null) return `${c.id} has no reached step ${a.step ?? ""}; steps done: ${c.done ?? 0}`;
      s.found = true;
      await save(list);
      return `${c.id} "${c.name}" step ${k}: trace marked found (${s.trace || "no trace"})`;
    }
    if (op === "edit") {
      const parsed = parseSteps(a.steps, today());
      if (parsed.error) return parsed.error;
      c.steps = (c.steps ?? []).slice(0, c.done ?? 0).concat(parsed.steps);
      c.size = c.steps.length ? null : c.size;
      c.finished = (c.done ?? 0) >= clockTotal(c) && clockTotal(c) > 0;
      await save(list);
      return `edited: ${clockText(c)}`;
    }
    if (op === "remove") { await save(list.filter(x => x !== c)); return `removed ${c.id} "${c.name}"`; }
    return "offstage ops: add {name, goal, source, steps | size, pace?, speed?, every?} | list | advance {id, by?} | setback {id, by? | days?} | pause {id} | resume {id} | found {id, step} | edit {id, steps} | remove {id} | clear";
  }

  case "wages": {
    // The wage ledger. Pay goes through the WFRP4e system's own pay request card, which the player
    // clicks; the DM and this helper never take coin off a PC's sheet.
    const op = lc(a.op ?? "list");
    const j = await journal();
    const cfg = cfgOf(j);
    const list = foundry.utils.deepClone(j.getFlag("world", "dmHelperLedger") ?? []);
    const save = l => j.update({ "flags.world.dmHelperLedger": l });
    const now = today();
    if (op === "list") return list.length ? list.map(wagesText).join("\n") : "nobody on wages";
    if (op === "clear") { await save([]); return `cleared ${list.length} wage record(s)`; }
    if (op === "settle") {
      // From upkeep.js: a player's "Paid by" chat card. Records it if it answers one of our pay requests.
      const amt = Number(a.amount);
      let hit = null;
      for (const h of list) for (const r of h.requests ?? []) {
        if (r.user === a.user && Math.abs(r.bp - amt) < 0.5 && (!hit || r.t < hit.r.t)) hit = { h, r };
      }
      if (!hit) return "";
      const { h, r } = hit;
      h.requests = h.requests.filter(x => x !== r);
      h.payments.push({ bp: amt, by: String(a.by ?? r.payer), day: now, note: "pay request card", msg: a.msg ?? null });
      if (owedOn(h, now) <= 0.5) { h.missed = 0; h.dueDay = null; }
      await save(list);
      return `Wages: ${a.by ?? r.payer} paid ${h.name} ${coin(amt)}. Paid up to ${dateText(paidUpTo(h))}.`;
    }
    if (op === "employ") {
      if (!a.who || !a.employer) return 'employ needs who (a hireling rolled with place, by name or number with place, or an NPC actor\'s name), employer (the PC who struck the deal), job, and wage if they haggled ("9 SS", per: "day" or "week")';
      const found = await findRolled(j, a.who, a.place);
      const rec = found?.rec ?? null;
      const actor = (rec?.actorId && game.actors.get(rec.actorId)) || game.actors.find(x => x.type !== "character" && lc(x.name) === lc(a.who))
        || game.actors.find(x => x.type !== "character" && lc(x.name).startsWith(lc(a.who))) || null;
      if (!rec && !actor) return `no hireling or NPC "${a.who}" (roll them with place first, or give an NPC actor's name)`;
      const emp = findCharacter(a.employer);
      if (!emp) return `employer must be a player character's name; no character "${a.employer}"`;
      const base = rec ?? { profile: actor?.name, status: actor?.system?.details?.status?.value };
      const ask = asking(base);
      const per = lc(a.per) === "week" ? "week" : "day";
      let agreed = a.wage !== undefined ? parseCoin(a.wage) : ask ? (per === "week" ? ask.week : ask.day) : null;
      if (a.wage !== undefined && agreed === null) return 'wage needs coin units, like "9 SS" or "3 GC 12 SS"';
      if (agreed === null) return `${actor?.name ?? a.who} has no profile or Status to price them by; give wage: "<what was agreed>"`;
      const name = rec?.name ?? actor.name;
      if (list.some(h => h.status === "employed" && lc(h.name) === lc(name))) return `${name} is already on wages: ${list.find(h => h.status === "employed" && lc(h.name) === lc(name)).id}`;
      const hk = rec ? hooksOf(rec) : {};
      const n = Math.max(0, ...list.map(h => Number(String(h.id).replace(/^h/, "")) || 0)) + 1;
      const dayBP = per === "week" ? agreed / weekLength() : agreed;
      const h = { id: `h${n}`, name, profile: rec?.profile ?? null, place: found?.place ?? null, actorId: rec?.actorId ?? actor?.id ?? null,
        employer: emp.name, job: String(a.job ?? ""), per, agreed: `${coin(agreed)} a ${per}`, rates: [{ from: now, bp: dayBP }],
        start: now, end: null, status: "employed", payments: [], danger: [], doubleDays: a.doubleDays !== undefined ? !!a.doubleDays : !!hk.doubleDays,
        hooks: hk, personality: rec?.personality ?? "", missed: 0, dueDay: null, dueBP: 0, requests: [], late: [], created: Date.now() };
      const adv = a.advance !== undefined ? parseCoin(a.advance) : null;
      if (adv) h.payments.push({ bp: adv, by: emp.name, day: now, note: "advance" });
      list.push(h);
      await ensureTime(j);
      await save(list);
      let next = null;
      for (let k = 0; k <= 2 * weekLength(); k++) if (isPayday(h, now + k, cfg)) { next = now + k; break; }
      const out = [`Employed ${name} (${h.id}) for ${emp.name}${h.job ? `: ${h.job}` : ""}. Agreed ${h.agreed} (${coin(dayBP)} for each day worked), from ${dateText(now)}.` +
        `${ask && agreed !== (per === "week" ? ask.week : ask.day) ? ` They had asked: ${ask.text.replace(/^asks /, "")}.` : ""}`,
        `Payday: every ${cfg.payday ?? PAYDAY}${next != null ? `, next ${dateText(next)}` : ""}; pay counted per day worked.${adv ? ` Advance ${coin(adv)} paid: paid up to ${dateText(paidUpTo(h))}.` : ""}`];
      const notes = [];
      if (h.doubleDays) notes.push("Work Ethic: demands double pay if expected to work on Marktag and Festag (counted automatically; doubleDays: false if they rest those days)");
      if (hk.conArtist) notes.push("Work Ethic: a con artist who demands money up front and won't be around when an actual job needs doing");
      if (hk.miserly) notes.push("Miserly: doesn't care much about a good wage but can't bear to part with money");
      if (hk.pettyTheft) notes.push("Personality: compulsion to commit petty theft");
      if (hk.rogue) notes.push("Template: Reformed Rogue (criminal past)");
      if (BOOK_NOTES[h.profile]) notes.push(`Core p. 309: a ${h.profile} ${BOOK_NOTES[h.profile]}`);
      if (notes.length) out.push(`For you only (Up in Arms p. 116 unless marked): ${notes.join("; ")}.`);
      out.push(`If the job turns unexpectedly dangerous: wages {op: "danger", id: "${h.id}"}. On payday they ask for their pay in character; let the player pay with wages {op: "request", id: "${h.id}"}.`);
      return out.join("\n");
    }
    const h = list.find(x => x.id === a.id || lc(x.name) === lc(a.id)) ?? list.find(x => lc(x.name).includes(lc(a.id ?? "\u0000")));
    if (op === "danger" && a.all) {
      const on = list.filter(x => x.status === "employed");
      return on.length ? on.map(x => dangerText(x)).join("\n") : "nobody on wages";
    }
    if (!h) return `no wage record "${a.id ?? ""}"; ids: ${list.map(x => `${x.id} ${x.name}`).join(", ") || "none"}`;
    if (op === "danger") {
      if (a.passed === undefined) return dangerText(h);
      if (a.passed === true || lc(a.passed) === "true") return `${h.name} (${h.id}): the Leadership Test passed, so no extra pay (Core p. 309).`;
      const days = Math.max(1, Number(a.days ?? 1) || 1);
      for (let k = 0; k < days; k++) if (!h.danger.includes(now + k)) h.danger.push(now + k);
      await save(list);
      return `${h.name} (${h.id}): double pay for ${days} day(s) from ${dateText(now)} (Core p. 309: unexpectedly dangerous work, Leadership Test failed). Owed now: ${coin(owedOn(h, now))}.`;
    }
    if (op === "request") {
      const amt = a.amount !== undefined ? parseCoin(a.amount) : Math.round(owedOn(h, now));
      if (a.amount !== undefined && amt === null) return 'amount needs coin units, like "1 GC 4 SS"';
      if (!(amt > 0)) return `${h.name} is owed nothing right now (paid up to ${dateText(paidUpTo(h))}).`;
      const payerName = a.payer ?? h.employer;
      let party = null, user = null, viaGM = false;
      try { party = await import("/modules/malus-narrator/party.js"); } catch (e) {}
      // an exact name first (tutorial copies included), then the party's own matching
      let pc = game.actors.find(x => x.type === "character" && lc(x.name) === lc(payerName)) ?? (party ? party.resolve(payerName).pc : findCharacter(payerName)) ?? null;
      if (!pc) return `no character "${payerName}"`;
      const owners = game.users.filter(u => u.active && !u.isGM && u.name !== "Claude" && pc.testUserPermission(u, "OWNER"));
      user = owners.find(u => u.character?.id === pc.id) ?? owners[0] ?? null;
      if (!user && party) {
        const base = party.isTutorialCopy(pc) ? game.actors.get(pc.getFlag("world", "tutorialOf")) ?? pc : pc;
        const g = party.gmUser();
        if (base.id === party.gmPC()?.id && g?.active) { user = g; viaGM = true; }
      }
      if (!user) return `No player of ${pc.name} is logged in, so no pay request was posted. Ask again when they are on, or record coin handed over in play with wages {op: "paid", id: "${h.id}"}.`;
      const PayMsg = CONFIG.ChatMessage.dataModels?.pay;
      if (!PayMsg?.createPayMessage) return "the WFRP4e pay request card isn't available in this system version; record payment with paid";
      const from = paidUpTo(h) + 1, n = Math.max(1, now - from + 1);
      const label = `Wages: ${h.name}, ${n} day${n === 1 ? "" : "s"}`;
      h.requests = (h.requests ?? []).filter(r => Date.now() - r.t < 7 * 86400000);
      h.requests.push({ bp: amt, user: user.id, payer: pc.name, t: Date.now(), label });
      await save(list);
      PayMsg.createPayMessage(payString(amt), { product: label, player: user.name }, { flags: { world: { dmHelperWage: { id: h.id, bp: amt } } } });
      return `Pay request card for ${coin(amt)} ("${label}") whispered to ${user.name}${viaGM ? ` (the GM window, where ${pc.name} is played)` : ""}. ` +
        `When they click Pay, the ledger records it and your digest says so. Never take the coin off the sheet yourself.`;
    }
    if (op === "paid") {
      const amt = a.amount !== undefined ? parseCoin(a.amount) : Math.round(owedOn(h, now));
      if (!(amt > 0)) return a.amount !== undefined ? 'amount needs coin units, like "1 GC 4 SS"' : `${h.name} is owed nothing right now`;
      const by = String(a.by ?? h.employer);
      h.payments.push({ bp: amt, by, day: now, note: String(a.note ?? "recorded by the DM") });
      if (owedOn(h, now) <= 0.5) { h.missed = 0; h.dueDay = null; }
      await save(list);
      return `Wages: ${by} paid ${h.name} ${coin(amt)}. Paid up to ${dateText(paidUpTo(h))}.${owedOn(h, now) > 0.5 ? ` Still owed: ${coin(owedOn(h, now))}.` : ""}`;
    }
    if (op === "late") {
      if (a.sl === undefined && a.passed === undefined) return `late needs sl: the SL of ${h.employer}'s player's Leadership Test${h.lateDiff ? ` (${h.lateDiff})` : ""}`;
      const sl = String(a.sl ?? "").trim();
      const failed = a.passed === false || lc(a.passed) === "false" || (a.passed === undefined && (/^-/.test(sl) || Number(sl) < 0));
      const left = owedOn(h, now);
      let res, text;
      if (!failed) { res = "stays"; text = `${h.name} stays, and grumbles: play it from their rolled personality${h.personality ? ` (${h.personality})` : ""}.`; }
      else if (Number(sl) <= -4 || thieving(h)) {
        res = "absconds";
        text = `${h.name} leaves and takes valuables as compensation (Up in Arms p. 111)${thieving(h) && !(Number(sl) <= -4) ? ", as their thieving streak says" : ""}. ` +
          `What they take is your call, from what they carry or can reach, about the value owed (${coin(left)}); taking from a PC's person or pack still needs the usual opposed test. ` +
          `Mark it with wages {op: "left", id: "${h.id}", note: "absconded"} when they go.`;
      } else { res = "leaves"; text = `${h.name} leaves at the next safe moment (Up in Arms p. 111). Mark it with wages {op: "left", id: "${h.id}"} when they go.`; }
      h.late.push({ day: now, sl, result: res });
      await save(list);
      return `${text} (Dustin's table rule for late pay, not a book rule.)`;
    }
    if (op === "raise") {
      const per = lc(a.per ?? h.per) === "week" ? "week" : "day";
      const bp = parseCoin(a.wage);
      if (bp === null) return 'raise needs wage with coin units, like "10 SS"';
      h.rates.push({ from: now, bp: per === "week" ? bp / weekLength() : bp });
      h.per = per; h.agreed = `${coin(bp)} a ${per}`;
      await save(list);
      return `${h.name} (${h.id}) now earns ${h.agreed} from ${dateText(now)}.`;
    }
    if (op === "dismiss" || op === "left") {
      h.status = op === "dismiss" ? "dismissed" : "left";
      h.end = now;
      if (a.note) h.note = String(a.note);
      await save(list);
      const fin = owedOn(h, now);
      return `${h.name} (${h.id}) ${op === "dismiss" ? "dismissed" : "has left"} on ${dateText(now)}. ` +
        (fin > 0.5 ? `Final pay owed: ${coin(fin)} (request or paid settles it).` : "Nothing owed.") + " The record stays as history.";
    }
    return "wages ops: employ {who, employer, job, wage?, per?, advance?, place?} | list | request {id, payer?, amount?} | paid {id, amount?, by?} | " +
      "danger {id | all: true, passed?, days?} | late {id, sl} | raise {id, wage, per?} | dismiss {id} | left {id, note?} | clear";
  }

  case "soundscape": {
    // a.op: status (default) | play {mood|url} | resume | stop | set {scene?, mood|url, title?, volume?} |
    //       keep {scene?} | clear {scene?} | moods | mood {name, url, title?, volume?}
    const { action, ...rest } = a;
    const op = lc(rest.op ?? "status");
    if (["set", "keep", "clear"].includes(op) && !rest.scene) rest.scene = playersScene()?.id;
    const r = await soundscape({ ...rest, op });
    if (r === null) return "the soundscape part of the malus-narrator module isn't installed";
    return typeof r === "string" ? r : JSON.stringify(r);
  }

  default:
    return "actions: place {name, size, extra?, more?, reroll?, kind?} | hire {place, who} | places | forget {name | all} | " +
      "travel {region?, days?, hours?, pressure?} | spark {kind: tavern|job|contract|npc} | config {set? | reset?} | " +
      "status {scene?} | watch {op: add|list|remove|clear, ...} | name-door {door, name, scene?} | pass {days?, hours?, minutes?} | " +
      "offstage {op: add|list|advance|setback|pause|resume|found|edit|remove|clear, ...} | wages {op: employ|list|request|paid|danger|late|raise|dismiss|left|clear, ...} | " +
      "soundscape {op: status|play|resume|stop|set|keep|clear|moods|mood, ...}";
}
