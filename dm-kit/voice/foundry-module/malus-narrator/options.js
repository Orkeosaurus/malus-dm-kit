// Malus Narrator: the options note under a failed roll (2026-11-18, Dustin's Q9).
// When a player's own PC fails a WFRP4e test, that player gets a private note in Foundry chat with
// only what the PC still holds, in the same price words the DM uses (CLAUDE.md "Fortune, Resolve and
// Resilience"). It never offers a Dark Deal. Off on tutorial scenes and for tutorial copies.
// World setting: "Options note under failed rolls". Each player can mute it for themselves.
import { isPC } from "./party.js";
const MOD = "malus-narrator";

const PRICES = [
  ["fortune", "Fortune", "reroll, or +1 SL; back every session"],
  ["resolve", "Resolve", "ignore Psychology or a Critical Wound's penalties for a round, or drop a Condition; back through your Motivation"],
  ["resilience", "Resilience", "choose the die's result; burned for good"],
  ["fate", "Fate", "live through what would kill; burned for good"],
];

// The note's lines for an actor: only what it holds above zero.
export function optionLines(actor) {
  const st = actor?.system?.status ?? {};
  return PRICES.map(([k, name, what]) => [name, Number(st[k]?.value ?? 0), what])
    .filter(([, n]) => n > 0).map(([name, n, what]) => `${name} ${n}: ${what}`);
}

function failed(test) {
  const r = test?.result ?? {};
  return r.outcome === "failure" || (r.outcome === undefined && Number(r.SL) < 0);
}

export function initOptions() {
  game.settings.register(MOD, "optionsNote", {
    name: "Options note under failed rolls",
    hint: "When a player's own character fails a test, whisper that player what they could still spend (Fortune, Resolve, Resilience, Fate). Never a Dark Deal.",
    scope: "world", config: true, type: Boolean, default: true,
  });
  game.settings.register(MOD, "optionsNoteMute", {
    name: "Mute my options note",
    hint: "Stop the private note under your failed rolls on this login.",
    scope: "client", config: true, type: Boolean, default: false,
  });
  Hooks.on("wfrp4e:rollTest", async (test) => {
    try {
      const actor = test?.actor;
      if (!actor || actor.type !== "character" || game.user.name === "Claude") return;
      if (!game.settings.get(MOD, "optionsNote") || game.settings.get(MOD, "optionsNoteMute")) return;
      if (canvas?.scene?.getFlag?.("world", "tutorial") || actor.getFlag?.("world", "tutorialCopy")) return;
      if (!(isPC?.(actor) ?? actor.hasPlayerOwner) || !actor.isOwner) return;   // only a PC, on its own player's roll
      if (!failed(test)) return;
      const lines = optionLines(actor);
      if (!lines.length) return;
      await ChatMessage.create({
        whisper: [game.user.id],
        speaker: { alias: "Your options" },
        content: `<p><b>${actor.name} could spend</b> (your choice, never needed):</p><ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul>` +
          `<p style="opacity:.7">Fortune is spent by right-clicking the roll in chat. Tell the DM for the others.</p>`,
        flags: { [MOD]: { optionsNote: true } },
      });
    } catch (e) { console.warn("Malus DM | options note failed", e); }
  });
}
