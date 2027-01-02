// How fight-night.mjs reads a night's records: the pure part (tools/test/night-read.test.mjs).

// The DM turns by which a conversation had had every one of these parts brought. Code brings a part once a conversation, so a part
// the round counter brought an hour before the fight is not brought again on "Combat started" (the fifth practice night, #235).
// turns: usage.jsonl's lines in order, {session, parts_brought: [file or {file}]}
export function whenAllCame(turns, parts) {
  const had = new Map(), out = [];
  for (const u of turns ?? []) {
    const key = u.session ?? "", got = had.get(key) ?? new Set(), was = got.size;
    had.set(key, got);
    for (const p of u.parts_brought ?? []) { const f = typeof p === "string" ? p : p?.file; if (parts.includes(f)) got.add(f); }
    if (got.size === parts.length && was < parts.length) out.push(u);
  }
  return out;
}

// An error of the window as one line: when it first came, how often, and enough of it to say whose it is
export const errorText = ([text, { n, at }]) => `${at ? `${new Date(at).toTimeString().slice(0, 8)}, ` : ""}${n}x ${String(text).slice(0, 900)}`;
