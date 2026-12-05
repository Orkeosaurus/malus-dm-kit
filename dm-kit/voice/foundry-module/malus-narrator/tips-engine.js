// Malus Narrator: the guided tutorial's tips, the rule (issue #101 Build 2, brief project-files/briefs/tutorial-adventure.md,
// section 7 "The tips box"). Pure: no Foundry here, so the node tests (tools/test/tips.test.mjs) run it as is; tips.js is its
// hands in Foundry.
//
// The data: tutorial.json (T: the lessons, each with its tip and its signal) and tips.json (the fixed text). The state: the
// run's "seen" record as the bridge keeps it (panel/tutorial_run.py), {lesson: {who: {at}}}, where who is a login's name,
// or "*" for a lesson seen by the whole table (per: "table", and every host lesson). An event is what code saw at the table,
// never words a player typed: {kind: "roll" | "chat" | "sheet" | ..., user: <login name>, ...what the signal may ask}.
// Generic: no player, PC, campaign or story name.

export const TABLE = "*";

// does an event meet a lesson's signal? Every field the signal names beyond its kind must hold on the event: true asks the
// event's field to be truthy, any other value asks it to be equal.
export function matches(signal, ev) {
  if (!signal || !ev || signal.kind !== ev.kind) return false;
  for (const [k, v] of Object.entries(signal)) {
    if (k === "kind") continue;
    if (v === true ? !ev[k] : ev[k] !== v) return false;
  }
  return true;
}

const seenBy = (seen, lid, who) => {
  const got = seen?.[lid];
  return !!got && (who in got || TABLE in got);
};

// the marks an event earns: [{id, who}], each lesson once per player (per: "player") or once for the table.
// ctx: {user: this login's name, plays: it holds a tutorial character, host: it is the host's Gamemaster window (never
// the hidden Claude login), hub: the one window that reports the table's own events, only: "host" to mark host lessons only}
export function due(T, seen, ev, ctx = {}) {
  const out = [];
  for (const l of T?.lessons ?? []) {
    if (!matches(l.signal, ev)) continue;
    const host = l.track === "host";
    if (ctx.only === "host" && !host) continue;
    let who;
    if (host) { if (!ctx.host) continue; who = TABLE; }
    else if (l.per === "player") { if (!ctx.plays || !ctx.user) continue; who = ctx.user; }
    else { if (!ctx.plays && !ctx.hub && !ctx.host) continue; who = TABLE; }
    if (seenBy(seen, l.id, who) || out.some((m) => m.id === l.id)) continue;
    out.push({ id: l.id, who });
  }
  return out;
}

// the seen record with these marks added (a new object; at: seconds)
export function addSeen(seen, marks, at) {
  const out = JSON.parse(JSON.stringify(seen ?? {}));
  for (const m of marks ?? []) {
    out[m.id] ??= {};
    out[m.id][m.who] ??= { at };
  }
  return out;
}

// the tips this login has had, oldest first: [{lesson, id, title, text, page, at, host}]. me: {name, plays, host}.
// A host tip only reaches the host's Gamemaster window; a player's tip only a login that holds a character.
export function tipsFor(T, tips, seen, me = {}) {
  const byId = new Map((tips?.tips ?? []).map((t) => [t.id, t]));
  const out = [];
  for (const l of T?.lessons ?? []) {
    const got = seen?.[l.id];
    if (!got) continue;
    let at = null;
    if (l.track === "host") { if (me.host) at = got[TABLE]?.at ?? Math.min(...Object.values(got).map((x) => Number(x?.at) || 0)); }
    else if (me.plays) at = (l.per === "player" ? got[me.name]?.at : null) ?? got[TABLE]?.at ?? null;
    if (at == null) continue;
    const t = byId.get(l.tip);
    if (!t) continue;
    out.push({ lesson: l.id, id: t.id, title: t.title ?? "", text: t.text ?? "", page: t.page ?? "", at: Number(at) || 0, host: l.track === "host" });
  }
  return out.sort((a, b) => a.at - b.at);
}

// the tip the box shows now: the oldest one this browser has not folded with "Got it" (null when none)
export function current(list, got = []) {
  const done = new Set(got);
  return (list ?? []).find((t) => !done.has(t.id)) ?? null;
}

// ---------- events from what Foundry gives (plain objects in, plain events out) ----------

// a test rolled on this window. test: the WFRP4e test (result, preData, item, context); line: the DM's "> Test" line it
// answers, when there was one. Answers the roll event and any fight events of the same roll.
export function rollEvents(test, line = "") {
  const r = test?.result ?? {};
  const pd = test?.preData ?? test?.data?.preData ?? {};
  const outcome = String(r.outcome ?? "").toLowerCase();
  const diff = Number(pd.testDifficulty ?? 0);
  const item = test?.item;
  const attack = !!item && (item.type === "weapon" || (item.type === "trait" && !!item.system?.rollable?.damage));
  const defence = !!(test?.context?.defending || test?.actor?.isOpposing || test?.actor?.flags?.oppose?.opposeMessageId) && !attack;
  const ev = {
    kind: "roll",
    skill: !!(pd.skillName || item?.type === "skill" || pd.skillSelected),
    modified: (Number.isFinite(diff) && diff !== 0) || (Number(pd.testModifier) || 0) !== 0
      || (!!pd.difficulty && !["challenging", ""].includes(String(pd.difficulty).toLowerCase())),
    failed: outcome === "failure",
    opposed: /\b(against|opposed)\b/i.test(String(line ?? "")) || defence,
    rerolled: !!(test?.context?.fortuneUsedReroll || test?.context?.fortuneUsedAddSL || test?.context?.reroll),
  };
  const out = [ev];
  if (attack) out.push({ kind: "fight", what: "attack" });
  if (defence) out.push({ kind: "fight", what: "defence" });
  return out;
}

// a line typed in the chat by this login: {kind: "chat", what: "/rules" | "/look" | "/w" | "/me" | "/ooc" | "line"}
export function chatEvent(text) {
  const t = String(text ?? "").trim();
  if (!t) return null;
  const m = /^\/([a-z]+)/i.exec(t);
  if (!m) return { kind: "chat", what: /^\(.*\)$/s.test(t) ? "ooc" : "line" };
  const c = m[1].toLowerCase();
  const what = ["w", "whisper", "wgm"].includes(c) ? "/w" : `/${c}`;
  return { kind: "chat", what };
}

// a character's Wounds went from before to after: the fight events it makes
export function woundEvents(before, after) {
  const b = Number(before), a = Number(after);
  if (!Number.isFinite(b) || !Number.isFinite(a) || a >= b) return [];
  const out = [{ kind: "fight", what: "wounds" }];
  if (a <= 0) out.push({ kind: "fight", what: "zero" });
  return out;
}

// what a chat message every window sees says to the hub: an opposed result, an attack's card
export function messageEvents(msg, inFight = false) {
  const out = [];
  if (!msg) return out;
  const sys = msg.system ?? {};
  if (sys.opposedTest || msg.type === "opposed") {
    out.push({ kind: "roll", opposed: true });
    if (inFight) out.push({ kind: "fight", what: "attack" });
  } else if (msg.type === "handler" || sys.opposedHandler) {
    if (inFight) out.push({ kind: "fight", what: "attack" });
  }
  return out;
}

// the host's quiet and slow minutes, from the DM strip's state (busy, count) as it changes. s: this window's memory
// ({busySince, lastCount, lastChange}); now in ms. Answers the host events due now.
export const QUIET_MS = 60000, SLOW_MS = 60000;
export function hostTick(s, st, now, begun) {
  const out = [];
  const busy = !!st?.busy, count = Number(st?.count) || 0;
  if (busy) s.busySince ??= now; else s.busySince = null;
  if (s.lastCount !== count || busy) { s.lastCount = count; s.lastChange = now; }
  if (busy && now - s.busySince >= SLOW_MS) out.push({ kind: "host", what: "slow" });
  if (begun && !busy && s.lastChange != null && now - s.lastChange >= QUIET_MS) out.push({ kind: "host", what: "quiet" });
  if (st?.ready?.open) out.push({ kind: "host", what: "ready" });
  return out;
}

// the setting every window reads (the hub writes it), from the bridge's GET /tutorial answer
export function fromBridge(r) {
  if (!r?.running || !r.run) return {};
  const marked = r.run.beats ?? [];
  const seen = {};
  for (const [lid, got] of Object.entries(r.run.seen ?? {})) {
    seen[lid] = {};
    for (const [who, x] of Object.entries(got ?? {})) seen[lid][who] = { at: Number(x?.at) || 0 };
  }
  return { started: r.run.started ?? null, host: r.run.host ?? null, beat: marked.length ? marked[marked.length - 1].id : null, seen };
}
