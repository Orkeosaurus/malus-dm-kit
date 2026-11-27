// Malus Narrator: Night Vision needs a faint light (2026-11-27, thread "Fix Lambert going blind again"). Pure.
// Core p. 141: "Assuming you have at least a faint source of light (such as starlight, moonlight, or
// bioluminescence) you can see clearly for 20 yards per level of Night Vision." Dustin, 2026-11-27: "yes" to matching
// that in total darkness. So on a map with no faint light at all (no global light: underground, a sealed place) a
// token's own sight reaches 0 yards: it sees only what lamps, fires and carried lights light, as everyone does. Its
// 20 yards a level beyond each light is the DM's, in words. On any other map the token keeps its own range.

// env: a scene's environment {darknessLevel, globalLight: {enabled, darkness: {max}}}
export function totalDark(env) {
  const d = Number(env?.darknessLevel ?? 0), g = env?.globalLight ?? {};
  const lit = !!g.enabled && d <= Number(g.darkness?.max ?? 1);
  return !lit && d >= 0.95;
}

// the change a token needs: {range, keep} where keep is the range to remember (or null to forget it), or null
export function darkChange(sight, kept, dark) {
  const r = Number(sight?.range ?? 0);
  if (dark) return r > 0 ? { range: 0, keep: r } : null;
  if (kept != null) return { range: Number(kept), keep: null };
  return null;
}
