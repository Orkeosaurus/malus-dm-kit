// Malus Narrator: lights that burn down, the engine (issue #51, 2026-11-23).
// Brief: project-files/briefs/lights-burn.md in the repo. Dustin, 2026-11-23: "start lights that burn"; his twelve
// answers are the brief's "Decisions".
//
// A light someone carries has a length of time in it. It burns while the game clock moves, gutters when nearly
// spent, and goes dark at the end by itself. Nothing ticks: a lit light is spent when the world time reaches its
// end, so every way of moving the clock (the DM Helper's pass, a hand on the calendar) burns it the same, once.
// Only carried lights burn down (decision 3); a map's fires and lamps stay the DM's (Scene Maker dress).
//
// Pure: no Foundry call in this file. lights.js is its hands in Foundry (the actor or token state, the token's
// light, the sheet's items, the chat line, the hooks). Tested with node: tools/test/lights.test.mjs.
//
// One state per carrier (flags.world.malusLight on the actor of a linked token, else on the token; on a light set
// down, on the AmbientLight). Every key is always written (null for none), so Foundry's merging update and a plain
// assignment give the same state:
//   lit   null, or {source, fuel, full, at, space, turnedLow, aimed, shut, said, yards}
//         fuel: seconds of a full flame left at game time `at` (turning a lantern low halves the rate it burns);
//         full: a full light of that source (for "low"); said: "low" once the guttering was reported; yards: a
//         spell's reach
//   left  {candle, torch, lantern, "storm lantern", "davrich lamp"}: what is left in each thing used and put out
//         (a half-burnt candle, a torch put out early, a lantern's reservoir), seconds of a full flame; null: none
//         (a lamp: never lit, so it holds its first fill, decision 8); 0: a dry lamp
//   down  null, or {by, at}: a light set down on the map (decision 12)
//   gone  true: a set-down light that was picked up or burnt away (its Foundry light waits, hidden, to be used again)
//
// The numbers (the brief's burn table). 4e gives no time for a candle or a torch: those are table rules from the
// 2e Core (decision 1). The 4e Core has no torch; the Dwarf Bundle's does, at 20 yards, so that book number replaced
// decision 2's 15 (the PC step's search, 2026-11-23), and the Light spell, "roughly equivalent to a torch" (Core
// p. 241), lights 20 too. The answers and the DM's guide say so.
// Campaign-neutral: no person, place or book plot is named in this file.
export const FLAG = "malusLight";
export const LOW_SECS = 15 * 60;          // decision 6: about 15 minutes left, the flame gutters
export const REACH_YD = 2;                // a set-down light within this reach can be picked up
const H = 3600;

export const SOURCES = {
  candle: { key: "candle", name: "candle", yards: 10, burn: 2 * H, color: "#ffc477",
    from: "10 yards, Core p. 309; 2 hours is a table rule (2e Core p. 117: 4e gives a candle no time)" },
  torch: { key: "torch", name: "torch", yards: 20, burn: 1 * H, color: "#ff9a3c",
    from: "20 yards, the Dwarf Bundle (Steel and Fire: Lighting); 1 hour is a table rule (2e Core p. 117: 4e gives a torch no time)" },
  lantern: { key: "lantern", name: "lantern", yards: 20, burn: 4 * H, oil: true, canLow: true, color: "#ffc477",
    from: "Core p. 309: 4 hours a flask, 8 turned low" },
  "storm lantern": { key: "storm lantern", name: "storm lantern", yards: 20, aimedYards: 30, burn: 4 * H, oil: true, canLow: true, canAim: true, color: "#ffc477",
    from: "Core p. 309: as a lantern; aimed 30 yards in a 90 degree arc, or shut" },
  "davrich lamp": { key: "davrich lamp", name: "Davrich lamp", yards: 10, burn: 8 * H, oil: true, steady: true, color: "#fff0c0",
    from: "10 yards, Core p. 309; 8 hours a flask is a reading of Core p. 309 (a candle's light, the low flame's 8 hours)" },
  spell: { key: "spell", name: "Light spell", yards: 20, magic: true, color: "#dfe8ff",
    from: "Core p. 241: the caster's Willpower in minutes, a torch's light (a lantern's or a candle's on a Channelling Test)" },
};
const LAMPS = ["lantern", "storm lantern", "davrich lamp"];
const USED = ["candle", "torch", ...LAMPS];
const ALIASES = { "stormlantern": "storm lantern", davrich: "davrich lamp", "davrich's lamp": "davrich lamp", light: "spell",
  "light spell": "spell", magic: "spell", "magic light": "spell", "petty spell": "spell", candles: "candle", torches: "torch", lanterns: "lantern" };
const ITEM_NAME = { candle: "candle", torch: "torch", lantern: "lantern", "storm lantern": "storm lantern", "davrich lamp": "Davrich lamp", "lamp oil": "Lamp Oil" };

const lc = (s) => String(s ?? "").trim().toLowerCase();
const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").replace(/[-_]+/g, " ").replace(/\s+/g, " ");
export function sourceOf(s) {
  const k = fold(s);
  return SOURCES[k] ? k : ALIASES[k] ?? null;
}
// what a sheet's item is, by its name ("Candle", "Lamp Oil", "Storm Lantern"); null: not a light or its fuel
export function itemKind(name) {
  const n = fold(name);
  if (/\bstorm\b/.test(n) && /\blanterns?\b/.test(n)) return "storm lantern";
  if (/^davrich\b/.test(n)) return "davrich lamp";
  if (/^lamp ?oil\b/.test(n) || /^oil\b.*\blamp\b/.test(n)) return "lamp oil";
  if (/^lanterns?\b/.test(n)) return "lantern";
  if (/^(?:tallow |wax |beeswax )?candles?\b/.test(n)) return "candle";
  if (/^torch(?:es)?\b/.test(n)) return "torch";
  return null;
}

// ---------- the state ----------
const blankLeft = () => Object.fromEntries(USED.map((k) => [k, null]));
function normLit(l) {
  if (!l || !SOURCES[l.source]) return null;
  return { source: l.source, fuel: Number(l.fuel) || 0, full: Number(l.full) || SOURCES[l.source].burn || Number(l.fuel) || 0, at: Number(l.at) || 0,
    space: l.space ?? null, turnedLow: !!l.turnedLow, aimed: !!l.aimed, shut: !!l.shut, said: l.said ?? null, yards: l.yards ?? null };
}
export function norm(st) {
  const left = blankLeft();
  for (const k of USED) { const v = st?.left?.[k]; left[k] = v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v)); }
  return { lit: normLit(st?.lit), left, down: st?.down ? { by: st.down.by ?? "", at: Number(st.down.at) || 0 } : null, gone: !!st?.gone };
}

// ---------- time ----------
export const rate = (l) => (l?.turnedLow ? 0.5 : 1);
export function fuelLeft(l, now) { return Math.max(0, l.fuel - Math.max(0, now - l.at) * rate(l)); }   // a full flame's seconds
export function timeLeft(l, now) { return fuelLeft(l, now) / rate(l); }                                // game seconds
export const endOf = (l) => l.at + l.fuel / rate(l);
// low: 15 minutes left, or a quarter of the light's full time when that is less (a 30 minute spell gutters for 7)
export const lowMark = (l) => Math.min(LOW_SECS, l.full / rate(l) / 4);
export const isLow = (l, now) => timeLeft(l, now) <= lowMark(l);

// "3 h 10 min", "40 min", "4 h" (the DM's); "about 3 hours 10 minutes" (the players')
export function dur(secs) {
  const m = Math.round(Math.max(0, secs) / 60);
  if (m < 1) return "under a minute";
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
}
export function about(secs) {
  const m = Math.max(5, Math.round(Math.max(0, secs) / 300) * 5);
  const h = Math.floor(m / 60), r = m % 60;
  const hs = h ? `${h} hour${h === 1 ? "" : "s"}` : "", ms = r ? `${r} minute${r === 1 ? "" : "s"}` : "";
  return `about ${[hs, ms].filter(Boolean).join(" ")}`;
}
const defaultClock = (t) => { const s = ((t % 86400) + 86400) % 86400; return `${String(Math.floor(s / H)).padStart(2, "0")}:${String(Math.floor((s % H) / 60)).padStart(2, "0")}`; };

// ---------- answers ----------
const no = (text) => ({ ok: false, text });
const count = (c, k) => Math.max(0, Number(c.have?.[k] ?? 0));
const itemName = (k) => ITEM_NAME[k] ?? k;
const notOnSheet = (c, k) => `Refused: ${c.who}'s sheet holds no ${itemName(k)}. Only what the sheet holds can be lit; ` +
  `if the story gave them one, it goes on the sheet first.`;
const reach = (S, l) => {
  let yd = S.magic ? (l.yards ?? S.yards) : l.aimed && S.aimedYards ? S.aimedYards : S.yards;
  if (l.turnedLow) yd /= 2;
  return yd;
};
const ruleNote = (S) => (S.key === "candle" || S.key === "torch" ? ` (${S.from})` : S.key === "davrich lamp" ? " (8 hours a flask is a reading of Core p. 309)" : "");
const modeText = (S, l) => [l.turnedLow && "turned low", l.aimed && "aimed, 90 degrees", l.shut && "shut: no light, still burning"].filter(Boolean).join(", ");

// Light it. req {source, minutes?, as?, low?, aimed?, shut?}; c {now, space, who, have: {kind: count} | null,
// strict: a PC or a hireling (only what the sheet holds)}. Settle first (lights.js does): a spent light
// is not lit. Returns {ok, st, use: {item, oil}, text (the DM's), chat (the players' line, or null)}.
export function light(st0, req, c) {
  const st = norm(st0), src = sourceOf(req?.source);
  if (!src) return no(`light sources: candle, torch, lantern, storm lantern, davrich lamp, spell (with minutes), none`);
  const S = SOURCES[src], who = c.who;
  if (st.lit) {
    const cur = SOURCES[st.lit.source];
    if (st.lit.source === src && !S.magic) return no(`${who}'s ${cur.name} is already lit: ${dur(timeLeft(st.lit, c.now))} left.`);
    return no(`${who} already carries a lit ${cur.name} (${dur(timeLeft(st.lit, c.now))} left). One lit light at a time: put it out first ` +
      `(source: "none") or set it down (down: true).`);
  }
  const use = { item: 0, oil: 0 }, notes = [];
  let fuel, how;
  if (S.magic) {
    const m = Number(req.minutes);
    if (!(m > 0) || m > 24 * 60) return no(`A Light spell needs minutes: the caster's Willpower (Core p. 241), or the minutes the spell gives.`);
    fuel = Math.round(m * 60);
    how = "spell";
  } else if (!S.oil) {                                   // a candle or a torch: a used one first, else a fresh one off the sheet
    if (st.left[src] > 0) { fuel = st.left[src]; how = "again"; }
    else if (count(c, src) >= 1) { use.item = 1; fuel = S.burn; how = "fresh"; }
    else if (c.strict) return no(notOnSheet(c, src));
    else { fuel = S.burn; how = "given"; }
  } else {                                               // a lamp: the lamp itself on the sheet, and oil in it
    if (count(c, src) < 1 && c.strict) return no(notOnSheet(c, src));
    const res = st.left[src];
    if (res === null && count(c, src) < 1) { fuel = S.burn; how = "given"; }  // an NPC's, given in the story
    else if (res === null) { fuel = S.burn; how = "first"; }  // never lit: one fill in it (decision 8)
    else if (res > 0) { fuel = res; how = "again"; }
    else if (count(c, "lamp oil") >= 1) { use.oil = 1; fuel = S.burn; how = "filled"; }
    else if (c.strict) return no(`Refused: ${who}'s ${S.name} is dry and the sheet holds no Lamp Oil.`);
    else { fuel = S.burn; how = "filled"; }
  }
  const l = { source: src, fuel, full: S.magic ? fuel : S.burn, at: c.now, space: c.space ?? null, turnedLow: false, aimed: false, shut: false, said: null,
    yards: S.magic ? (lc(req.as) === "candle" ? SOURCES.candle.yards : lc(req.as) === "lantern" ? SOURCES.lantern.yards : S.yards) : null };
  if (req.low === true) { if (S.canLow) l.turnedLow = true; else notes.push(`a ${S.name} cannot be turned low`); }
  if (req.aimed === true) { if (S.canAim) l.aimed = true; else notes.push(`only a storm lantern can be aimed`); }
  if (req.shut === true) { if (S.canAim) l.shut = true; else notes.push(`only a storm lantern has shutters`); }
  st.lit = normLit(l);
  if (!S.magic) st.left[src] = null;
  const t = timeLeft(st.lit, c.now), yd = reach(S, st.lit), mode = modeText(S, st.lit);
  const used = [];
  if (use.item) used.push(`1 ${itemName(src)} taken off the sheet, ${count(c, src) - 1} left`);
  if (use.oil) used.push(`1 Lamp Oil taken off the sheet, ${count(c, "lamp oil") - 1} left`);
  const head = {
    spell: `${who}'s Light spell: ${dur(t)} (no fuel; it ends by itself, Core p. 241).`,
    again: `${who} lights the ${S.name} again: ${dur(t)} left in it.`,
    fresh: `${who} lights a ${S.name}: ${dur(t)}${ruleNote(S)}.`,
    given: `${who} lights a ${S.name}: ${dur(t)}${S.oil ? " of oil" : ""}${ruleNote(S)}. None on the sheet: given in the story, as the DM established.`,
    first: `${who} lights a ${S.name}: ${dur(t)} of oil, its first fill (a lamp never lit before holds one)${ruleNote(S)}.`,
    filled: `${who} fills and lights a ${S.name}: ${dur(t)} of oil${ruleNote(S)}.`,
  }[how];
  const text = [head, used.join("; ") + (used.length ? "." : ""), `${yd} yards${mode ? `, ${mode}` : ""}.`, notes.length ? `(${notes.join("; ")}.)` : ""]
    .filter(Boolean).join(" ");
  const playerUsed = [use.item && `1 ${itemName(src)} used, ${count(c, src) - 1} left`, use.oil && `1 Lamp Oil used, ${count(c, "lamp oil") - 1} left`].filter(Boolean);
  const chat = !c.strict ? null : (S.magic ? `${who}'s light from a spell: ${about(t)}.`
    : how === "again" ? `${who} lights the ${S.name} again: ${about(t)} left.`
    : `${who} lights a ${S.name}: ${about(t)}${S.oil ? " of oil" : ""}.`) + (playerUsed.length ? ` ${playerUsed.join("; ")}.` : "");
  return { ok: true, st, use, text, chat };
}

// Put it out (decision 11: a flame put out keeps its fuel). A spell's light is simply over.
export function out(st0, c) {
  const st = norm(st0);
  if (!st.lit) return no(`${c.who} has no lit light.`);
  const S = SOURCES[st.lit.source], f = fuelLeft(st.lit, c.now);
  st.lit = null;
  if (S.magic) return { ok: true, st, text: `${c.who}'s Light spell ends.` };
  st.left[S.key] = f;
  return { ok: true, st, text: `${c.who}'s ${S.name} is out: ${dur(f)}${S.oil ? " of oil" : ""} left in it${S.oil ? " at a full flame" : ""}; it lights again with that.` };
}

// which lamp a refill or a mode change means: the lit one, the one named, or the only lamp they have
function lampOf(st, req, c) {
  const named = req?.source ? sourceOf(req.source) : null;
  if (named) return named;
  if (st.lit) return st.lit.source;
  const known = LAMPS.filter((k) => st.left[k] !== null || count(c, k) >= 1);
  return known.length === 1 ? known[0] : null;
}

// Top a lamp up from one Lamp Oil (c.have holds the oil's sheet: the carrier's, or another PC's who hands it over).
// The part of the flask that does not fit is lost, and the answer says how much.
export function refill(st0, req, c) {
  const st = norm(st0), src = lampOf(st, req, c);
  if (!src) return no(`refill: which lamp? Give source: "lantern", "storm lantern" or "davrich lamp".`);
  const S = SOURCES[src];
  if (!S.oil) return no(`A ${S.name} takes no oil: a fresh one is lit instead.`);
  const inHand = st.lit?.source === src;
  if (!inHand && c.strict && count(c, src) < 1) return no(notOnSheet(c, src));
  const cur = inHand ? fuelLeft(st.lit, c.now) : st.left[src] ?? S.burn;
  if (cur >= S.burn - 30) return no(`${c.who}'s ${S.name} is already full (${dur(cur)} of oil${st.left[src] === null && !inHand ? ": never lit, it holds its first fill" : ""}).`);
  const oil = count(c, "lamp oil");
  if (oil < 1 && c.strict) return no(`Refused: ${c.oilFrom ?? c.who}'s sheet holds no Lamp Oil.`);
  if (inHand) { st.lit.fuel = S.burn; st.lit.at = c.now; st.lit.said = null; }
  else st.left[src] = S.burn;
  const use = { item: 0, oil: oil >= 1 ? 1 : 0 };
  const from = c.oilFrom && c.oilFrom !== c.who ? ` from ${c.oilFrom}'s sheet` : " off the sheet";
  const text = `${c.who}'s ${S.name} refilled: ${dur(S.burn)} of oil${inHand ? ", still lit" : ""}.` +
    (use.oil ? ` 1 Lamp Oil taken${from}, ${oil - 1} left.` : " None on a sheet: given in the story.") +
    (cur > 30 ? ` ${dur(cur)} of that flask did not fit and is lost.` : "");
  const chat = !c.strict ? null : `${c.who} refills a ${S.name}: ${about(S.burn)} of oil.${use.oil ? ` 1 Lamp Oil used${c.oilFrom && c.oilFrom !== c.who ? ` (${c.oilFrom}'s)` : ""}, ${oil - 1} left.` : ""}`;
  return { ok: true, st, use, text, chat };
}

// Turn a lantern low or back up (Core p. 309), or a storm lantern's shutters: aimed, or shut (dark, still burning).
export function setMode(st0, req, c) {
  const st = norm(st0);
  if (!st.lit) return no(`${c.who} has no lit light to turn.`);
  const S = SOURCES[st.lit.source], l = st.lit;
  const want = {};
  if (req.low === true || req.low === false) { if (!S.canLow) return no(`Only a lantern or a storm lantern turns low (Core p. 309); ${c.who}'s is a ${S.name}.`); want.turnedLow = req.low; }
  for (const k of ["aimed", "shut"]) {
    if (req[k] === true || req[k] === false) { if (!S.canAim) return no(`Only a storm lantern has shutters (Core p. 309); ${c.who}'s is a ${S.name}.`); want[k] = req[k]; }
  }
  if (!Object.keys(want).length) return no(`light: say low, aimed or shut (true or false).`);
  l.fuel = fuelLeft(l, c.now); l.at = c.now;
  Object.assign(l, want);
  const mode = modeText(S, l);
  return { ok: true, st, text: `${c.who}'s ${S.name}: ${mode || "a full flame"}, ${l.shut ? "no light" : `${reach(S, l)} yards`}, ${dur(timeLeft(l, c.now))} left at this flame.` };
}

// Set it down or drop it where the carrier stands (decision 12): it becomes its own state, burning on.
export function setDown(st0, c) {
  const st = norm(st0);
  if (!st.lit) return no(`${c.who} carries no lit light to set down.`);
  const S = SOURCES[st.lit.source];
  const down = { lit: st.lit, left: blankLeft(), down: { by: c.who, at: c.now }, gone: false };
  st.lit = null;
  if (S.oil) st.left[S.key] = 0;           // the lamp is on the floor: lighting "another" takes oil, never a free first fill
  return { ok: true, st, down: norm(down), text: `${c.who} sets the ${S.name} down where they stand: it burns on (${dur(timeLeft(down.lit, c.now))} left) and can be picked up within ${REACH_YD} yards (pick: true).` };
}

// Pick a set-down light up again: it is carried with the time it has left.
export function pickUp(st0, down0, c) {
  const st = norm(st0), d = norm(down0);
  if (d.gone) return no(`That light is gone: nothing is left to pick up.`);
  const src = d.lit?.source ?? USED.find((k) => d.left[k] !== null) ?? null;
  if (!src) return no(`Nothing is left of that light to pick up.`);
  const S = SOURCES[src], by = d.down?.by && d.down.by !== c.who ? ` ${d.down.by} set down` : "";
  if (d.lit && st.lit) return no(`${c.who} already carries a lit ${SOURCES[st.lit.source].name}: put it out or set it down first.`);
  // one remembered time per kind: a used one in hand would lose its time to this one when it is put out
  if (!S.magic && st.left[src] > 0) return no(`${c.who} already holds a used ${S.name}: one at a time.`);
  if (d.lit) st.lit = d.lit;
  else st.left[src] = d.left[src];
  const left = d.lit ? `${dur(timeLeft(d.lit, c.now))} left, still lit` : `out, ${dur(d.left[src] ?? 0)} left in it`;
  return { ok: true, st, down: { ...d, lit: null, left: blankLeft(), gone: true }, text: `${c.who} picks up the ${S.name}${by}: ${left}.` };
}

// Bring a state up to game time now: low once, out at its end (the time it happened is in the event). Going back in
// time gives a still-burning light its time back and relights nothing that was spent.
// Returns {st, events: [{kind: "low" | "out", at, source, left}], changed}.
export function settle(st0, now) {
  const st = norm(st0), events = [];
  const l = st.lit;
  if (!l) return { st, events, changed: false };
  const S = SOURCES[l.source], end = endOf(l);
  if (now >= end) {
    events.push({ kind: "out", at: end, source: l.source, left: 0 });
    st.lit = null;
    if (S.oil) st.left[S.key] = 0;          // a dry lamp
    else if (!S.magic) st.left[S.key] = null; // a candle or a torch burnt away
    return { st, events, changed: true };
  }
  const low = isLow(l, now);
  if (low && l.said !== "low") {
    l.said = "low";
    events.push({ kind: "low", at: Math.max(l.at, end - lowMark(l)), source: l.source, left: timeLeft(l, now) });
    return { st, events, changed: true };
  }
  if (!low && l.said === "low") { l.said = null; return { st, events, changed: true }; }
  return { st, events, changed: false };
}

// The DM's line for one event: "<PC>'s lantern ran dry at 14:20, 25 min before now; the token is dark."
export function eventLine(ev, now, who, { down = false, clock = defaultClock } = {}) {
  const S = SOURCES[ev.source];
  const name = down ? `The ${S.name} ${who} set down` : `${who}'s ${S.name}`;
  const ago = now - ev.at;
  const when = `at ${clock(ev.at, now)}${ago >= 60 ? `, ${dur(ago)} before now` : ""}`;
  if (ev.kind === "out") {
    return `${name} ${S.magic ? "faded" : S.oil ? "ran dry" : "burnt out"} ${when}; ${down ? "its light is gone" : "the token is dark"}. Say it in the story.`;
  }
  return `${name} began to gutter ${when}: ${dur(ev.left)} left now; the flame flickers low on the map. Say it in the story.`;
}

// ---------- the light on the map ----------
export const DARK = { dim: 0, bright: 0, angle: 360, animation: { type: null, speed: 5, intensity: 5 } };
// The token's (or a set-down light's) Foundry light for a state at game time now. now null: the light's space is
// not the world clock's, so the last said state is shown (low or not) and nothing is spent.
// Low (decision 6): a quarter less reach and a guttering flicker, Foundry's own animations (art rule).
export function lightConfig(st0, now) {
  const st = norm(st0), l = st.lit;
  if (!l || l.shut || (now !== null && now !== undefined && timeLeft(l, now) <= 0)) return { ...DARK, animation: { ...DARK.animation } };
  const S = SOURCES[l.source];
  const low = now === null || now === undefined ? l.said === "low" : isLow(l, now);
  let yd = reach(S, l);
  if (low) yd *= 0.75;
  yd = Math.round(yd * 10) / 10;
  const animation = low ? (S.magic ? { type: "pulse", speed: 6, intensity: 6 } : { type: "flame", speed: 8, intensity: 8 })
    : S.magic || S.steady ? { type: null, speed: 5, intensity: 5 } : { type: "torch", speed: 2, intensity: 2 };
  return { dim: yd, bright: Math.round(yd / 2 * 10) / 10, angle: l.aimed && S.canAim ? 90 : 360, color: S.color, alpha: 0.4, animation };
}
// is a Foundry light already showing this config (so nothing is written)
export function sameLight(cur, cfg) {
  const a = cur ?? {}, x = a.animation ?? {}, y = cfg.animation ?? {};
  const off = (v) => !(Number(v.dim) > 0 || Number(v.bright) > 0);
  if (off(a) && off(cfg)) return true;
  return Number(a.dim) === cfg.dim && Number(a.bright) === cfg.bright && Number(a.angle ?? 360) === cfg.angle &&
    lc(a.color) === lc(cfg.color) && (x.type ?? null) === (y.type ?? null) && (y.type === null || (Number(x.speed) === y.speed && Number(x.intensity) === y.intensity));
}

// ---------- what the DM is shown ----------
// one carrier's entry for the "Lights:" line, or null when nothing burns
export function entryOf(st0, now, who, down = false) {
  const st = norm(st0), l = st.lit;
  if (!l) return null;
  const known = now !== null && now !== undefined;
  return { who, source: l.source, left: known ? timeLeft(l, now) : null, low: known ? isLow(l, now) : l.said === "low", turnedLow: l.turnedLow, aimed: l.aimed, shut: l.shut, down };
}
// "Lights: <PC> lantern 3 h 10 min; <PC> candle 40 min, low; torch set down by <PC> 20 min" ("" for none)
export function lightsLine(entries) {
  const list = (entries ?? []).filter(Boolean);
  if (!list.length) return "";
  const one = (e) => {
    const S = SOURCES[e.source] ?? { name: e.source };
    const name = e.down ? `${S.name} set down by ${e.who}` : `${e.who} ${S.magic ? "Light spell" : S.name}`;
    const marks = [e.low && "low", e.turnedLow && "turned low", e.aimed && "aimed", e.shut && "shut"].filter(Boolean);
    return `${name} ${e.left === null || e.left === undefined ? "(time as last seen)" : dur(e.left)}${marks.length ? `, ${marks.join(", ")}` : ""}`;
  };
  return `Lights: ${list.map(one).join("; ")}`;
}
// "<PC>'s lantern, the torch <PC> set down" (a pass's "Lit through this")
export function litNames(entries) {
  return (entries ?? []).filter(Boolean).map((e) => {
    const S = SOURCES[e.source] ?? { name: e.source };
    return e.down ? `the ${S.name} ${e.who} set down` : `${e.who}'s ${S.magic ? "Light spell" : S.name}`;
  }).join(", ");
}
