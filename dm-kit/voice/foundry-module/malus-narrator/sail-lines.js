// Malus Narrator: small boats at sea, the words (sailing #132, Build 1; brief project-files/briefs/sailing.md). Pure: no
// Foundry here. sail.js hands in the voyage's record (sail-engine.js setOut) and gets lines back:
//   - for the DM: statusLine (her prompt and the DM Helper's status), stretchLine (what a stretch of sailing came to),
//     navLine, weatherLine; the truth of where she is stands only in these
//   - for the DM of a sea fight: boarding (one ship laid alongside another), and MAP, a small boat of this sea on a battle map (boat-sea.js)
//   - for the players: card ("At sea" on the panel): what the navigator believes, never what is true
// Campaign-neutral. Test: tools/test/sail-lines.test.mjs.
import * as E from "./sail-engine.js";

const s = (n, word) => `${n} ${word}${Number(n) === 1 ? "" : "s"}`;
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
export const and = (list) => { const a = list.filter(Boolean); return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`; };
export const miles = (n) => s(n, "mile");
export const hoursText = (h) => (h < 1 ? `${Math.round(h * 60)} minutes` : s(h, "hour"));
export const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

// ---------------------------------------------------------------- wind and weather
const REL = { tail: "behind her", head: "in her teeth" };
export function windWords(v) {
  const w = v.weather?.wind;
  if (!w) return "";
  if (w === "doldrums") return cap(E.WIND_NAME.doldrums);
  const on = E.windOn(v.heading, v.wind);
  return `${cap(E.WIND_NAME[w])} from the ${v.wind}, ${on.rel === "side" ? `on her ${on.side} side` : REL[on.rel]}`;
}
export const skyWords = (w) => (w ? cap(and([E.RAIN_NAME[w.rain], E.SIGHT_NAME[w.sight], E.HEAT_NAME[w.heat]])) : "");
// what the weather does to tests made on deck, in words: "" on a dry, clear day
export function deckWords(w) {
  if (!w) return "";
  const out = [], work = E.rainOn("Sail", w.rain), wet = E.rainOn("Climb", w.rain), any = E.rainOn("Cool", w.rain), fog = E.fogOn("Navigation", w.sight);
  if (wet) out.push(`Athletics, Climb and guns ${wet}`);
  if (work) out.push(`Sail, Row, Navigation, Perception and Leadership ${work}`);
  if (any) out.push(`every other test ${any}`);
  if (fog) out.push(`${signed(fog)} SL to Navigation, and to sight and shots past ${E.fogYards(w.sight)} yards`);
  return and(out);
}
// dice: the five d10s (rain, heat, sight, wind, from) as drawn
export function weatherLine(v, { day = v.day, first = false } = {}) {
  const deck = deckWords(v.weather), heat = E.heatTest(v.weather.heat);
  return `${first ? "The weather as they put out" : `Dawn, day ${day} at sea`}: ${skyWords(v.weather)}. ${windWords(v)}.` +
    `${deck ? ` On deck: ${deck} (code counts it).` : ""}${heat?.gallons > 1 ? " In this heat each hand must drink two gallons of water a day, or go thirsty." : ""}`;
}

// ---------------------------------------------------------------- where she is
const side = (n) => `${miles(Math.abs(n))} to ${n > 0 ? "starboard" : "port"}`;
const BOW = { port: "a quarter turn to port of what they believe", starboard: "a quarter turn to starboard of what they believe", back: "back the way she came" };
export const believed = (v) => (v.think.left > 0
  ? `${miles(v.think.left)} still to go${v.think.aside ? `, ${side(v.think.aside)} of the straight course` : ""}`
  : `${v.to} should be in sight by now`);
// the truth, for the DM: "" when they have it right
export function truth(v) {
  const out = [];
  if (E.gap(v) >= 1) out.push(`truly ${miles(v.left)} to go${Math.abs(v.aside) >= 1 ? ` and ${side(v.aside)} of the course` : ""}`);
  if (v.off) out.push(`her bow truly points ${BOW[v.off]}`);
  return out.length ? `The truth, yours alone: ${and(out)}.` : "";
}
export function statusLine(v, { hand = null, clock = "" } = {}) {
  const bits = [`At sea: ${v.boat} for ${v.to}, day ${v.day}${clock ? `, ${clock}` : ""}: they believe ${believed(v)}${v.lost ? ", and cannot find their place on the chart" : ""}.`];
  const t = truth(v);
  if (t) bits.push(t);
  bits.push(`Heading ${v.heading}${hand ? `, ${hand} at the ${v.how === "oars" ? "oars" : "tiller"}` : ", nobody at the tiller"}. ${windWords(v)}. ${skyWords(v.weather)}.`);
  if (v.anchored) bits.push("She lies at anchor.");
  if (v.aground) bits.push("She is AGROUND: nothing moves her until she is pulled free.");
  if (v.snagged) bits.push("Flotsam is snagged on her.");
  if (v.whirl) bits.push(`She is in ${E.whirlpool(v.whirl.key).name}, ${v.whirl.at > 0 ? `${v.whirl.at} from its centre` : "at its centre"}: \`sail {op: "round"}\` each Round.`);
  return bits.join(" ");
}

// ---------------------------------------------------------------- what a stretch of sailing came to
export function stretchLine(v, r) {   // r: {leg: E.leg's, sailed, hours, arrived, abreast, push: null | 0 | 1 | 2, tack, sl}
  const e = r.leg.effect;
  if (r.leg.mode === "becalmed") return `${v.boat} is becalmed: under sail she does not move in ${hoursText(r.hours)}. (A crew with oars may row: \`sail {op: "shift", how: "oars", ...}\`.)`;
  if (r.leg.mode === "anchored") return `${v.boat} rides at anchor, her sails down, for ${hoursText(r.hours)}.`;
  const drift = { on: "ahead", back: "back the way she came", port: "off to port", starboard: "off to starboard" }[r.leg.way];
  if (r.leg.mode === "battened") return `${v.boat} is battened down and driven ${miles(r.sailed)} ${drift} in ${hoursText(r.hours)}.`;
  const why = [E.progressOf(r.sl).words];
  if (e.pct) why.push(e.tack ? (r.tack ? `tacking, the wind gives ${e.pct}%` : "the tack failed, so the wind gives nothing") : `the wind ${e.pct > 0 ? "gives" : "takes"} ${Math.abs(e.pct)}%`);
  if (r.push) why.push(`pushed ${signed(r.push)}`);
  else if (r.push === 0) why.push("the push came to nothing");
  return `${v.boat} makes ${miles(r.sailed)} in ${hoursText(r.hours)}: Move ${Math.round(r.leg.m * 10) / 10}, ${why.join(", ")}.`;
}
export function whereLine(v, r = {}) {
  if (r.arrived) return `${v.to} is reached: tell the landfall, then \`sail {op: "in"}\`.`;
  if (r.abreast) return `She has run past ${v.to} out of sight of it (${side(v.aside)}): they see no land where they look for it.`;
  const t = truth(v);
  return `They believe ${believed(v)}.${t ? ` ${t}` : ""}`;
}

// ---------------------------------------------------------------- the navigator
const NAV = { known: "they know which way she heads and where she is", right: "she heads the way they believe", slight: "a trifle off, which changes nothing yet",
  off: "she is off course", wild: "she is wildly off course" };
const CHANGE = { lost: "they can no longer find her place on the chart", tenth: "somewhat lost, a tenth further to go", quarter: "floundering, a quarter further to go",
  side: "a quarter turn off, and they do not know it", about: "turned about and heading back, and they do not know it" };
export const navLine = (key, change) => `${NAV[key]}${change ? `: ${CHANGE[change]}` : ""}${key === "slight" && !change ? " (the next one rolls on Course Change)" : ""}`;

// ---------------------------------------------------------------- small boats on a battle map (boat-sea.js), ships' Rounds
const YD = (n) => s(Math.round(n * 10) / 10, "yard");
const WAY = (n) => (n > 0 ? YD(n) : "no way");
const LIES = { "head on": "head on", stern: "at the stern", amidships: "amidships" };
// one ship laid alongside another: what the DM runs now. crews: [{name, crew: {n, words} | null: none signed on}]; map: the ready map of her deck
export const boarding = (by, into, crews, { sheet, map }) => `${by} lies alongside ${into}, and the two are held together. ${crews.map((x) => `${x.name}: ${x.crew ? `${x.crew.n} hands (${x.crew.words})` : "no crew signed on"}`).join("; ")}. ` +
  `The deck: open {place: "<her deck>", map: "${map}", boat: "${into}"}${sheet ? "" : " (she needs a sheet of this table for a marker)"}. On the tracker go the party and the foes they meet; the rest of both crews are yours: a ruling, one opposed Leadership Test of the captains a Round, ` +
  `the loser's side losing hands by sail {op: "crew", boat, lost: N}. The fight's Rounds burn and fill both ships; with no fight on a map, sail {op: "round"} does. {op: "board", end: "<why>"} parts them.`;
export const MAP = {
  // before: with the wind behind her, against: into it, both for the way she goes now
  pace: (v, { yards, before, against }) => `${v}: ${YD(yards)} a Round at sea${before !== yards || against !== yards ? ` (${WAY(before)} before the wind, ${WAY(against)} against it)` : ""}`,
  noSail: (who, v) => `${who} has no Sail, and nobody without it steers a sailing boat at sea (Sea of Claws): someone else takes the tiller of ${v}, or she is rowed.`,
  becalmed: (v) => `${v} does not move under sail: there is no wind at all. She can be rowed.`,
  storm: (v) => `${v} is battened down in this storm: she drives where the wind takes her, and no hand steers her.`,
  notThatWay: (v, wind, from) => `${v} cannot carry sail across ${wind} from the ${from} or into it: run before it, or row.`,
  noWayOn: (v, wind, from) => `${v} makes no way against ${wind} from the ${from} as she is: steer across it or before it.`,
  whyTest: (manoeuvre, broken) => [manoeuvre ? "a Manoeuvre Test at sea" : "at sea", ...(broken ? [`${signed(broken)} for her broken steering`] : [])],
  striking: (what) => `striking ${what}`, ranInto: (v) => `${v} running into her`, runningInto: (what) => `running into ${what}`,
  shore: "the shore", wall: "what stands there",
  round: (what) => `steering round ${what}`,
  avoidOwed: (who, v, what, yards) => `${who} steers ${v} round ${what}, ${YD(yards)} off as she began: a Manoeuvre Test in their player's window. Failed, she strikes it.`,
  clear: (who, v, what) => `${who} takes ${v} clear of ${what}.`,
  strikes: (who, v, what, sl) => `${who} cannot keep ${v} off ${what} (${signed(sl)} SL): she strikes it on her way round.`,
  lies: (how) => (LIES[how] ? `It is ${LIES[how]}.` : ""),
  spared: (v) => `${v}'s ram takes the shock: no harm to her.`,
};

// ---------------------------------------------------------------- the players' card, "At sea"
// {title, lines: [text], push: {on, by, choices: [1 | 2], how} | null}: who: the PC reading it is the hand at the tiller or the oars
export function card(v, { clock = "", hand = null, mine = false } = {}) {
  const lines = [`Day ${v.day} at sea${clock ? `, ${clock}` : ""}, bound for ${v.to}, heading ${v.heading}.`, `${windWords(v)}. ${skyWords(v.weather)}.`];
  const deck = deckWords(v.weather);
  if (deck) lines.push(`On deck: ${deck}.`);
  lines.push(v.nav || v.coast ? `${v.coast ? "By the coast" : "By your navigator's reckoning"}: ${believed(v)}${v.lost ? ". Your place on the chart is lost" : ""}.` : `Nobody is navigating. By guess: ${believed(v)}.`);
  if (v.aground) lines.push("Aground.");
  const choices = [1, 2].filter((n) => E.pushTest(v.how, n));
  const push = mine && choices.length && !v.aground ? { how: v.how, choices, on: Number(v.push) || 0 } : null;
  return { title: v.boat, lines, hand, push };
}
