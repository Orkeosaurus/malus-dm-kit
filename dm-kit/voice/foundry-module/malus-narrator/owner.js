// Malus Narrator: what the game's owner starts at the table, from whichever window they sit at (issue #168, brief
// project-files/briefs/one-window-player.md, decision 3): a ready check, a practice night, the tutorial, the tastes quiz.
// The file whose thing it is says once what happens (ownerAct); its button says ownerDo. From a person's Gamemaster window
// it is done there, as it always was. From the owner's seat (party.js ownSeat) it goes to the table's window as a press
// (table.js), so it waits out a window that is still loading, and the answer comes back to that seat alone. The table asks
// who pressed by the socket's own id: a player who sends the message all the same is refused.
// The Tone and the XP card are not here: the bridge takes those from the PC itself only (tone.js, awards.js).
// Tests: tools/test/owners-seat.test.mjs.
import { press, onPress } from "./table.js";
import { ownSeat, ownerHere } from "./party.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

const CHANNEL = "module.malus-narrator", ASK = "ownerAsk";
const WAIT_MS = 330000;            // a press the table took: the tutorial's start takes minutes
const NOT_YOU = "Only the game's owner does that, from the owner's own login.";
const acts = new Map(), flying = new Set();
const waits = new Map();           // a press's id -> { done(answer), what, by: the login whose window took it }

// fn(m, user) -> { ok, error?, ... }, run in the window that does it; user: who pressed
export const ownerAct = (key, fn) => { acts.set(key, fn); };

async function doIt(key, m, user) {
  const fn = acts.get(key);
  if (!fn) return { ok: false, error: `The table's window does not know "${key}": press F5 there.` };
  try { return (await fn(m, user)) ?? { ok: true }; }
  catch (e) {
    console.warn("Malus owner |", key, e);
    return { ok: false, error: /fetch/i.test(e?.message) ? "The DM isn't running. Use the Start Malus shortcut." : String(e?.message ?? e) };
  }
}

// -> { ok, error?, told? }; told: the owner has been told already, so the button says nothing more
export async function ownerDo(key, m = {}, { what = "your press" } = {}) {
  if (!ownerHere(game.user)) return { ok: false, error: NOT_YOU };
  if (game.user.isGM) return doIt(key, m, game.user);
  if (flying.has(key)) return { ok: false, error: `The table has ${what} already: it is on its way.` };
  flying.add(key);
  const id = foundry.utils.randomID();
  const answer = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, error: `The table's window took ${what} and has not said how it went. Look before you press again.` }), WAIT_MS);
    const done = (a) => { clearTimeout(timer); resolve(a); };
    waits.set(id, { done, what, by: null });
    press(ASK, { id, act: key, m }, { what, took: (by) => { const w = waits.get(id); if (w) w.by = by; },
      lost: () => done({ ok: false, told: true, error: "No Gamemaster window answered." }) });
  });
  waits.delete(id); flying.delete(key);
  return answer;
}

async function onAsk(q, from) {
  const user = game.users.get(from);
  // (the seat keeps its right while a Gamemaster window is just opening: the press was made before)
  const answer = user && (ownSeat(user) || ownerHere(user)) ? await doIt(q?.act, q?.m ?? {}, user) : { ok: false, error: NOT_YOU };
  if (user) game.socket.emit(CHANNEL, { ownerAnswer: { id: q?.id, to: from, answer } }, { recipients: [from] });
}

export function initOwner() {
  onPress(ASK, onAsk);
  game.socket.on(CHANNEL, (msg) => { const a = msg?.ownerAnswer; if (a && a.to === game.user.id) waits.get(a.id)?.done(a.answer); });
  // the window that took a press has gone, so its answer never comes: what it had done by then nobody here knows
  Hooks.on("userConnected", (u, on) => { if (!on) for (const w of waits.values()) if (w.by === u?.id)
    w.done({ ok: false, error: `The table's window went away in the middle of ${w.what}. Look whether it happened before you press again.` }); });
}
