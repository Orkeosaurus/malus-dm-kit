// Malus Narrator: code's own whispers to "GM", sorted once (issue #168, brief project-files/briefs/one-window-player.md,
// decision 5). Whoever owns the game may play it from a player's login (party.js ownerHere) and still keep the machine:
//   health   every word is code's own, about the machine or their own PC: the owner's seat reads it as a Gamemaster login does
//   story    it names or shows something of the world: the Gamemaster logins alone. count: the seat reads that there is one
// A whisper to "GM" takes its readers from gmReaders(key, users); tools/test/owners-seat.test.mjs fails on one that asks
// for the Gamemaster logins itself or whose key has no entry. The bridge's own lines are sorted where it writes them
// (health= in bridge_*.py); private.js reads that.
import { ownSeat, ownerHere } from "./party.js";
import { keptLine } from "./private.js";

export const GM_LINES = {
  "disease-start": { who: "story", count: true, what: "a disease takes hold: its name, on whichever sheet" },
  effects: { who: "story", what: "who sees the effect of a roll only the Gamemaster sees" },
  "fight-luck": { who: "health", what: "a Fortune point spent too late, by a PC no player login has" },
  whispers: { who: "story", what: "a player's private words to the DM" },
};

const seats = (users) => [...(users ?? [])].filter((u) => u && !u.isGM && ownSeat(u) && ownerHere(u)).map((u) => u.id);
// the user ids a line of this kind is whispered to
export const gmReaders = (key, users) => [...[...(users ?? [])].filter((u) => u?.isGM).map((u) => u.id),
  ...(GM_LINES[key]?.who === "health" ? seats(users) : [])];

// a story line was whispered to the Gamemaster logins: the owner's seat, if someone plays from it, reads that there is one
export async function tellSeat(key) {
  const to = GM_LINES[key]?.count ? seats(game.users).filter((id) => game.users.get(id)?.active) : [];
  if (!to.length) return;
  await ChatMessage.create({ content: `<p>${keptLine(1)}</p>`, speaker: { alias: "DM Helper" }, whisper: to, flags: { "malus-narrator": { machine: true } } });
}
