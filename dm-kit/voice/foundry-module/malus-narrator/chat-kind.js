// Malus Narrator: which table-chat posts no person typed (2026-11-21, brief haiku-small-jobs.md section 5, #34).
// panel.js forwards Foundry's table chat to the bridge. A post no person typed (a module's or a macro's post under a
// made-up speaker such as "Today's Weather", a system result card such as "X won against Y by 5 SL", a table's result) is marked
// machine: true there, and the bridge never screens it or gives the DM a turn for it: it rides in the next digest as
// "Table: <speaker>: <text>". When in doubt a post counts as typed. Pure: the world is passed in (tests), or read
// from game. Campaign-neutral: no scene, actor or plot name in this file.

// world: {systemId, isName(name)}: is there an actor or a token with that name (a person speaking as a character)?
export function machinePost(msg, author, world = {}) {
  if (!msg) return false;
  if (msg.flags?.["malus-narrator"]?.machine) return true;                        // this module's own post (fight.js)
  // made-by.js marks every message in the window that makes it: "code" came from no typed line, such as the scatter table a
  // Critical Wound rolls in its player's window, posted under their character's name (#173)
  if (msg.flags?.["malus-narrator"]?.by === "code") return true;
  const sys = world.systemId ?? globalThis.game?.system?.id ?? "wfrp4e";
  const f = msg.flags?.[sys];
  if (f && typeof f === "object" && Object.keys(f).length) return true;          // a system card
  if (typeof msg.type === "string" && msg.type && msg.type !== "base") return true;   // a system or module message type
  const alias = String(msg.speaker?.alias ?? "").trim();
  if (!alias || !author || alias === author.name) return false;                  // typed as themselves
  if (msg.speaker?.actor || msg.speaker?.token) return false;                     // typed as a character or a token
  const isName = world.isName ?? ((n) => !!(globalThis.game?.actors?.some?.((a) => a.name === n)
    || globalThis.game?.scenes?.some?.((s) => s.tokens?.some?.((t) => t.name === n))));
  return !isName(alias);
}
