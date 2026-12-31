// Malus Narrator: a disease whose incubation is "Instant" takes hold at once (issue #49, #61 bug 9; 2026-11-27).
//
// WFRP4e 10.1.2 starts a disease item when it lands on an actor by rolling its incubation text as dice
// (src/model/item/disease.js: _onCreate calls start("incubation"), 72-82, 165-192). Four owned diseases give a
// word there, not dice: Blood Rot and Scurvy "Instant", Pneumonia "Instantaneous", Sea Sickness "Instant" with no
// duration. The roll throws, the table gets "Error ocurred when rolling for disease incubation or duration.", and the
// disease never starts: no symptoms, and each click on its counter tries the same roll again (decrement, 227-229).
// Blood Rot comes this way from Up in Arms' Internal Bleeding (the #49 report). The Lingering route is not hit: the
// system makes its Blood Rot or Festering Wound with incubation 0 and already active (disease.js:285-291).
//
// The book's Instant (Core p. 186: "Incubation: Instant, Duration: 1d10 days") is a disease active from the moment it
// is caught. So the system's start() is wrapped, in every window: asked to start the incubation of an Instant
// disease, it starts the duration instead, with the system's own start("duration"), which rolls it, marks it active
// and whispers the roll to the GMs, as for any disease. A duration that is no dice (Sea Sickness: its text says when
// it ends) is never rolled, for an Instant disease or any other: the disease is marked active and the GMs get one
// whispered line saying so, with the duration's text. The incubation keeps the book's word. Every other start goes
// to the system unchanged.
// It runs in the window that made the item (only that window's system code starts it) and in the window whose user
// clicks the counter, so it is loaded by narrator.js for every login, players' too. Pure parts tested by
// tools/test/disease-start.test.mjs; the PC step's test: dm-kit/build-test/disease-start/.

import { gmReaders, tellSeat } from "./gm-lines.js";   // who reads a line for the Gamemaster (#168)

export const BUILD = "instant diseases take hold at once (#49)";

const INSTANT = /^\s*(instant|immediate)/i;
export const isInstant = (text) => typeof text === "string" && INSTANT.test(text);

// Is this duration dice the system can roll? validate is Foundry's Roll.validate; a duration with no digit in it
// (empty, or words) never is.
export function durationRolls(duration, validate) {
  const d = String(duration ?? "").trim();
  return !!d && /\d/.test(d) && !!validate(d);
}

// What start(type) does for a disease with this incubation and duration text:
//   "system"  the system's own start, unchanged: a dice incubation, or a duration that rolls
//   "roll"    an Instant incubation, and the duration rolls: the system's start("duration")
//   "hold"    the duration it would start is no dice: marked active, not rolled
export function startPlan(type, incubation, duration, validate) {
  const instant = type === "incubation" && isInstant(incubation);
  if (type !== "duration" && !instant) return "system";
  if (!durationRolls(duration, validate)) return "hold";
  return instant ? "roll" : "system";
}
export const instantPlan = (incubation, duration, validate) => startPlan("incubation", incubation, duration, validate);

export function holdLine(name, incubation, duration) {
  const d = String(duration ?? "").trim();
  return `${name} ${isInstant(incubation) ? "takes hold at once (its incubation is Instant)" : "is now active"}. `
    + `Its duration is no dice roll${d ? ` ("${d}")` : ""}: the disease's own text says when it ends.`;
}

// Wrap Model.prototype.start (the system's DiseaseModel). true when it was wrapped now.
export function wrapStart(Model) {
  const proto = Model?.prototype;
  if (typeof proto?.start !== "function" || proto.start.malusInstant) return false;
  const original = proto.start;
  const start = async function (type, ...rest) {
    const validate = (f) => {   // with no Roll.validate (never seen), leave every duration to the system, as before
      const V = globalThis.Roll?.validate;
      if (typeof V !== "function") return true;
      try { return !!V.call(globalThis.Roll, f); } catch { return false; }
    };
    const plan = startPlan(type, this.incubation?.value, this.duration?.value, validate);
    if (plan === "roll") return original.call(this, "duration", ...rest);
    if (plan === "hold") {
      try {
        await this.parent.update({ "system.duration.active": true });
        const msg = this.getMessageData(holdLine(this.parent?.name ?? "The disease", this.incubation?.value, this.duration?.value));
        await ChatMessage.create(foundry.utils.mergeObject(msg, { whisper: gmReaders("disease-start", game.users) }));
        await tellSeat("disease-start");
      } catch (e) { console.error("Malus disease | could not start", this.parent?.name, e); }
      return;
    }
    return original.call(this, type, ...rest);
  };
  start.malusInstant = true;
  proto.start = start;
  return true;
}

Hooks.once("setup", () => {
  try {
    if (!wrapStart(globalThis.CONFIG?.Item?.dataModels?.disease)) console.warn("Malus disease | the system's disease model has no start() to wrap");
  } catch (e) { console.error("Malus disease | could not wrap the disease start", e); }
});
globalThis.MalusDiseaseStart = {   // the PC step's test reads these
  BUILD, isInstant, instantPlan, startPlan, durationRolls,
  wrapped: () => !!globalThis.CONFIG?.Item?.dataModels?.disease?.prototype?.start?.malusInstant,
};
