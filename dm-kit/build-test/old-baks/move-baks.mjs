// The PC step's run of baks.mjs (project review 2027-01-02): the old .bak copies out of the DM's and the rules clerk's
// folders, onto the backups disk. Run from the clone's top folder, with no player in the game:
//
//   node dm-kit/build-test/old-baks/move-baks.mjs            lists what would move, and where to; changes nothing
//   node dm-kit/build-test/old-baks/move-baks.mjs --move     moves them; only on Dustin's yes to the move
//
// From: this kit's own folder (J:\warhammer fantasy roleplay\Malus DM) and "Malus Rules" beside it.
// To:   J:\Malus Backups\old-bak-copies\<today>\dm-kit\... and ...\rules-clerk\..., with a list of them in moved.txt.
// Nothing is deleted and nothing is written over. To put one back, move it from there to the path moved.txt names.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { run, TO } from "./baks.mjs";

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const move = process.argv.includes("--move"), say = (m) => console.log(m);
try {
  const r = run({ "dm-kit": KIT, "rules-clerk": path.join(path.dirname(KIT), "Malus Rules") }, TO, { move, say });
  for (const n of r.moved) say(`${move ? "moved" : "would move"} ${n}`);
  say(move ? `PASS ${r.moved.length} old .bak file(s) moved to ${r.dest}${r.skipped.length ? `, ${r.skipped.length} left where they are` : ""}; none deleted`
    : `INFO ${r.moved.length} old .bak file(s) would move to ${r.dest}. Nothing was changed: run it with --move.`);
} catch (e) { console.log(`FAIL ${e?.message ?? e}`); process.exit(1); }
