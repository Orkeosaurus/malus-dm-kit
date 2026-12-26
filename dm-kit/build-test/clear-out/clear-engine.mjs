// What the clear-out may delete (project review item 16, Dustin 2026-12-25 "do 19 and 16"): pure rules, no Foundry.
// clear-out.mjs reads the world into plain facts, these functions sort them, and only what they put under "clear" goes.
// Tests: tools/test/clear-out.test.mjs.
export const DAY = 24 * 3600e3;
// the campaign's DM last answered at 2:04 AM ET on 2026-11-20 (panel\logs): what was said at the table up to the end of
// that night may be the players' own, so it only goes when it is plainly the sandbox's
export const LAST_PLAY = Date.parse("2026-11-20T12:00:00Z");

// One chat message. m: {t, by, mode, scene, actor, test, waiting}: mode "campaign" | "tutorial" | null (the DM's and the
// typed lines' own mark), scene and actor "sandbox" | "binned" | "gone" | "campaign" | null, waiting: a private note its
// player has not seen yet. -> {go, why}
export function sortMessage(m, now, { lastPlay = LAST_PLAY, keepMs = DAY } = {}) {
  if (!(m.t > 0)) return { go: false, why: "no date" };
  if (now - m.t < keepMs) return { go: false, why: "less than a day old" };
  if (m.waiting) return { go: false, why: "a private note not read yet" };
  if (m.mode === "campaign") return { go: false, why: "the campaign's own" };
  if (m.mode === "tutorial") return { go: true, why: "the sandbox's DM or a line typed to it" };
  if (m.scene === "sandbox" || m.scene === "binned") return { go: true, why: "said on a sandbox or binned scene" };
  if (m.actor === "sandbox" || m.actor === "binned") return { go: true, why: "said by a sandbox or binned character" };
  if (m.test) return { go: true, why: "a test's own line" };
  if (m.t <= lastPlay) return { go: false, why: "from before the campaign's last evening ended" };
  if (m.by === "Claude") return { go: true, why: "posted by the hidden login since then" };
  if (m.scene === "gone" || m.actor === "gone") return { go: true, why: "said on a scene or by a character that is gone, since then" };
  return { go: false, why: "not sure: left" };
}

// One document in the Build bin. d: {family, by, at, flagged, sandboxPiece, playerSheet, refs}: at is "YYYY-MM-DD", refs
// where something outside the bin still points at it. -> {go, why}
export function sortBinned(d, now) {
  if (!d.flagged) return { go: false, why: "in the folder without a bin mark: not put there by a build" };
  if (d.refs?.length) return { go: false, why: "something outside the bin still uses it" };
  if (/takeover/i.test(d.by ?? "")) return { go: false, why: "a hireling's sheet its takeover may need back" };
  if (d.playerSheet && !d.sandboxPiece) return { go: false, why: "a player's own character" };
  const at = Date.parse(`${String(d.at ?? "").slice(0, 10)}T00:00:00Z`);
  if (!(at > 0)) return { go: false, why: "no date in its bin mark" };
  if (now - at < DAY) return { go: false, why: "binned less than a day ago" };
  return { go: true, why: "a build's leftover" };
}

// facts -> {clear: [{family, id}], rows: [{go, why, n, bytes}], byKey}
export function plan(facts, sort, now, key = () => "") {
  const clear = [], rows = new Map();
  for (const f of facts) {
    const r = sort(f, now), k = `${r.go ? "clear" : "keep"}|${r.why}|${key(f)}`;
    const row = rows.get(k) ?? { go: r.go, why: r.why, key: key(f), n: 0, bytes: 0 };
    row.n++; row.bytes += f.bytes ?? 0;
    rows.set(k, row);
    if (r.go) clear.push({ family: f.family ?? "message", id: f.id });
  }
  return { clear, rows: [...rows.values()].sort((a, b) => Number(b.go) - Number(a.go) || b.n - a.n) };
}

export const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
