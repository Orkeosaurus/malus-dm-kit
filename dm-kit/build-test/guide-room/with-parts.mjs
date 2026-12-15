// The DM's guide as it read before guide room #108 moved its rare rules (Build 1) and a fight's running lines (Build 2)
// into look-up parts: each stub that names a moved part is put back as that part's own text (without its "When:" line
// and title). For the older builds' file checks (leap-fall, pc-vs-pc, assistance, difficulty, ...), which read the rule where the guide used to have it.
//   import { guideWithParts } from "../guide-room/with-parts.mjs";  const guide = guideWithParts(KIT);
import fs from "node:fs";
import path from "node:path";

// the stub's line start in dm-kit/CLAUDE.md -> the part (and, for a part that holds more, the heading its moved text starts at)
export const STUBS = [
  ["- **Deathblow is ON", "guide/rules/deathblow.md"],
  ["- **Shooting into Melee is ON", "guide/rules/shooting-melee.md"],
  ["- **Leaping and falling", "guide/rules/leap-fall.md"],
  ["- **A roll you did not call", "guide/rules/unasked-roll.md"],
  ["- It happens: never refuse it", "guide/rules/pc-vs-pc.md"],
  ["- **Assistance (Core p. 155)", "guide/rules/assistance.md"],
  ["- **A change that did not happen**", "guide/tools/failed-change.md"],
  ["- **Darkness**", "guide/lights/darkness.md"],
  ["- Dark Whispers, the Corruption", "guide/corruption/exposure.md", "## Dark Whispers"],
  // Build 2: a fight's running lines
  ["- `> Attack: <NPC token> on <target token>", "guide/fights/attacks.md"],
  ["- A fight's running lines (", "guide/fights/tracker.md"],
  ["- In a fight: the book's limits on moves", "guide/fights/npc-turns.md"],
  ["- **Engaged (Core p. 159) and Advantage", "guide/fights/engaged-advantage.md"],
];

// whole sections that moved with no stub: put back at the end, under their own titles
export const SECTIONS = [["## The roll brief", "guide/rolls/roll-brief.md"], ["", "guide/rolls/nudges.md"],
  ["## DM Helper: the scribe", "guide/helper/scribe.md"],
  // Build 2
  ["## The round's end (code does it)", "guide/fights/round-end.md"],
  ["## Rounds outside a fight (the round counter)", "guide/fights/round-counter.md"],
  ["", "guide/fights/desk.md"]];

const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const indent = (l) => l.length - l.trimStart().length;

export function body(kit, file, from = "") {
  let lines = read(path.join(kit, ...file.split("/"))).trimEnd().split("\n");
  if (from) lines = lines.slice(lines.findIndex((l) => l.startsWith(from)) + 1);
  else lines = lines.slice(2);                         // the "When:" line and the "# " title
  return lines;
}

export function guideWithParts(kit) {
  const lines = read(path.join(kit, "CLAUDE.md")).split("\n");
  for (const [start, file, from] of STUBS) {
    const i = lines.findIndex((l) => l.trim().startsWith(start));
    if (i < 0) continue;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() && indent(lines[j]) > indent(lines[i])) j++;
    lines.splice(i, j - i, ...body(kit, file, from));
  }
  for (const [head, file] of SECTIONS) lines.push("", ...(head ? [head] : []), ...body(kit, file));
  return lines.join("\n");
}
