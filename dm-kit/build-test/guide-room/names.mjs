// A fighter's name in a night's records and in the DM's lines, for fight-night.mjs's check 4 (tools/test/night-names.test.mjs).
// "Road thief 1" and "Road thief 2" are two: their number counts (#204; the first two words alone made them one).
const plain = (n) => String(n ?? "").replace(/\(.*?\)/g, "").trim().toLowerCase().split(/\s+/).filter(Boolean);
const numberOf = (words) => (/^\d+$/.test(words.at(-1) ?? "") ? words.at(-1) : null);
export function key(n) {
  const w = plain(n), k = numberOf(w);
  return [...(k ? w.slice(0, -1) : w).slice(0, 2), ...(k ? [k] : [])].join(" ");
}
// one fighter under two names: the same words, or the same first word ("Gundrik", "Gundrik Gimlisnev"), and never two numbers
export function same(a, b) {
  const x = key(a).split(" "), y = key(b).split(" "), i = numberOf(x), j = numberOf(y);
  return !!x[0] && x[0] === y[0] && !(i && j && i !== j);
}
