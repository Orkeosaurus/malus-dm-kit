// Malus Narrator: left or right, where nobody is there to be asked (issue #207, 2027-01-02).
//
// An injury to a part that comes in pairs ("Amputated Eye") carries no side. WFRP4e 10.1.2 then asks "Left Eye or Right
// Eye?" in the window that puts it on, and the injury lands only once somebody presses a button (LocationalItemModel's
// _preCreate and promptLocation). A Critical Wound on an NPC, or on a character whose player is not in, goes on in the
// table's window; since #168 that is mostly the hidden Claude login, where nobody presses anything: the injury never came.
//
// So promptLocation is wrapped, in every Gamemaster login's window. It decides
//   - in the hidden login, whatever put the injury on (a fight, the DM by hand through the Foundry link);
//   - in a person's Gamemaster window, only for an NPC's Critical Wound that the fight engine puts on (blowAt), as that
//     wound's own test is rolled by code too. Anything else there asks as it always did: somebody sits at it.
// The side is the blow's own when it has one (an arm, a leg). Else an NPC gets a die's. A character's is not code's to
// say: the injury lands without one and its place reads "Eye (side not settled)", on the sheet, in `due` and in the
// Carrying line, until someone writes it there. A player's own window always asks its player.
// Loaded by narrator.js. Tests: tools/test/injury-side.test.mjs; the PC step: dm-kit/build-test/injury-side/.
import { isPC } from "./party.js";
import { injuryKind } from "./sick-engine.js";

export const BUILD = "left or right where nobody is asked 2027-01-02 #207";
const HIDDEN = "Claude";
const BLOW_MS = 20000;                   // a Critical Wound's own script puts its injury on in a moment, after its own test at most
const OWED = "(side not settled)";
const ONE_A_SIDE = /\b(?:eye|ear|hand|arm|foot|leg)\b/i;      // a lost finger or toe says nothing of the next one
const blows = new Map();                 // an actor's uuid -> {loc, t}: the Critical Wound the fight engine is putting on
export const S = { coin: () => Math.random() < 0.5 };         // true: left. Set by a test
const lc = (s) => String(s ?? "").trim().toLowerCase();

// the fight engine is about to put a Critical Wound on them here; loc: where it landed ("head", "rArm")
export function blowAt(actor, loc) { blows.set(actor.uuid, { loc: String(loc ?? ""), t: Date.now() }); }
const blowOn = (actor) => { const b = blows.get(actor.uuid); return b && Date.now() - b.t < BLOW_MS ? b : null; };

// this injury's side is still to be said
export const sideOwed = (item) => String(item?.system?.location?.value ?? "").endsWith(OWED);
// the DM's words for that, in the Carrying line (sick.js); "" when nothing is owed
export function sideAsk(item) {
  if (!sideOwed(item)) return "";
  const part = item.system.location.value.slice(0, -OWED.length).trim();
  return `, left or right not settled: ask their player, then update-document on this injury, system.location {key: "l${part}", value: "Left ${part}"} or {key: "r${part}", value: "Right ${part}"}`;
}

// "l", "r", or null: not known, and a character's, so not for code to say
function sideFor(actor, item, part, blow) {
  const own = /^([lr])[A-Z]/.exec(blow?.loc ?? "")?.[1];
  if (own) return own;
  if (injuryKind(item.name).kind === "amputation" && ONE_A_SIDE.test(item.name)) {        // the one that is left
    const gone = (side) => [...actor.items].some((i) => i.type === "injury" && lc(i.name) === lc(item.name) && i.system?.location?.key === side + part);
    if (gone("l") !== gone("r")) return gone("l") ? "r" : "l";
  }
  return isPC(actor) ? null : S.coin() ? "l" : "r";
}
function asksHere(actor, blow) {
  const me = globalThis.game?.user;
  if (!actor || !me?.isGM) return true;
  return me.name !== HIDDEN && (!blow || isPC(actor));
}

// Wrap promptLocation where the system wrote it (LocationalItemModel: injuries and Critical Wounds share it). true when
// it was wrapped now.
export function wrapPrompt(Model) {
  let proto = Model?.prototype ?? null;
  while (proto && !Object.prototype.hasOwnProperty.call(proto, "promptLocation")) proto = Object.getPrototypeOf(proto);
  if (typeof proto?.promptLocation !== "function" || proto.promptLocation.malusSide) return false;
  const original = proto.promptLocation;
  const prompt = async function (...rest) {
    const item = this.parent, actor = item?.actor, blow = actor ? blowOn(actor) : null;
    if (asksHere(actor, blow)) return original.apply(this, rest);
    const part = this.location.value, side = sideFor(actor, item, part, blow);
    const word = side && globalThis.game.i18n.localize(side === "l" ? "Left" : "Right");
    item.updateSource({ "system.location": side ? { key: side + part, value: `${word} ${part}` } : { value: `${part} ${OWED}` } });
  };
  prompt.malusSide = true;
  proto.promptLocation = prompt;
  return true;
}

globalThis.Hooks?.once?.("setup", () => {
  try {
    if (!wrapPrompt(globalThis.CONFIG?.Item?.dataModels?.injury)) console.warn("Malus injury | the system's injury model has no promptLocation() to wrap");
  } catch (e) { console.error("Malus injury | could not wrap the question for a side", e); }
});
globalThis.MalusInjurySide = { BUILD, blowAt, sideOwed };     // the PC step's test reads these
