// Every player character speaks the common tongue, Reikspiel, and its own native tongue (Dustin, 2026-11-20,
// mid-playtest: "how come we dont know reikspiel"). WFRP4e Core p. 124: "All characters are automatically assumed
// to be able to speak 'Reikspiel' ... and their native language (if your character has one different to
// Reikspiel), without ever having to Test. If your game is not set in the Empire, replace Reikspiel with the local
// language" (also p. 35). Polyglot's WFRP4e provider counts only the Language (X) skills on a sheet, so Gundrik,
// with Language (Khazalid), could speak and read Khazalid alone, and Miri, a Wood Elf with no Language skill, only
// what Polyglot hands a character with none.
// This adds both to every player character's languages in Polyglot, in every window (each one works out for itself
// what its user can say and read), and leaves the sheets as they are. The chat's language box starts on the common
// tongue. The common tongue is Polyglot's world setting "Default Language", else the system's default (Reikspiel for
// WFRP4e), so a game set outside the Empire changes it in Polyglot's settings, not here. The native tongue comes
// from the species on the sheet (NATIVE below; the species' own Language skill in its Core skill list, pp. 35-37).
// Thread "Give everyone Reikspiel in chat languages". Test: tools/test/common-tongue.test.mjs; in Foundry:
// dm-kit/build-test/common-tongue/test-common-tongue.mjs.
import { isLent } from "./party.js";

export const POLYGLOT = "polyglot";
const MARK = Symbol.for("malus-narrator.common-tongue");
export const VERSION = 3;   // the Foundry test reloads a window that runs an older one

// Species words -> native tongue, as plain lower-case names (Core pp. 35-37; Ghassally: Rough Nights and Hard Days).
// A tongue missing from Polyglot's language list is skipped.
export const NATIVE = [
  [/dwarf/i, "khazalid"],
  [/elf/i, "eltharin"],          // welf, helf, Wood Elf, High Elf; Polyglot's key may be "elthárin"
  [/halfling/i, "mootish"],
  [/gnome/i, "ghassally"],
  [/ogre/i, "grumbarth"],
];

// Lower case, accents off: "Elthárin" -> "eltharin".
export const plain = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

// The key Polyglot uses for the common tongue ("reikspiel"), or "" when Polyglot isn't running.
export function commonTongue(g = globalThis.game) {
  const provider = g?.polyglot?.provider;
  if (!provider) return "";
  const langs = provider.languages ?? {};
  let want = "";
  try { want = String(g.settings.get(POLYGLOT, "defaultLanguage") ?? "").trim(); } catch { /* not registered */ }
  if (want) {
    const lower = want.toLowerCase();
    if (langs[want]) return want;
    if (langs[lower]) return lower;
    const byLabel = Object.entries(langs).find(([, l]) => String(l?.label ?? "").trim().toLowerCase() === lower);
    if (byLabel) return byLabel[0];
  }
  try { return String(provider.getSystemDefaultLanguage?.() ?? "").trim().toLowerCase(); } catch { return ""; }
}

// The key Polyglot uses for this actor's native tongue (by its species), or "" for none or none in Polyglot's list.
export function nativeTongue(actor, g = globalThis.game) {
  const species = String(actor?.system?.details?.species?.value ?? "");
  const want = NATIVE.find(([re]) => re.test(species))?.[1];
  if (!want) return "";
  const langs = g?.polyglot?.provider?.languages ?? {};
  return Object.keys(langs).find((k) => plain(k) === want || plain(langs[k]?.label) === want) ?? "";
}

// A player character: WFRP4e's "character" actors, and anything a player owns but a creature their spell called up (#176).
export const isPlayerCharacter = (actor) => !!actor && !actor.getFlag?.("world", "fallen") && (actor.type === "character" || (actor.hasPlayerOwner === true && !isLent(actor)));

// Literate by the provider's own rule: it already gave the actor a written language, or (WFRP4e) the actor has
// the talent Polyglot's "Read/Write Talent" setting names.
function literate(g, actor, written) {
  if (written?.size) return true;
  try {
    if (!g.settings.settings.has(`${POLYGLOT}.ReadWrite`)) return false;
    const talent = g.settings.get(POLYGLOT, "ReadWrite");
    return !!actor.items?.find?.((i) => i.name === talent && i.type === "talent");
  } catch { return false; }
}

// Wraps the language provider so a player character also knows the common tongue and its native tongue (and can
// read them when literate). Answers true when the provider is wrapped (now or before), false when there is none.
export function teachCommonTongue(g = globalThis.game) {
  const provider = g?.polyglot?.provider;
  if (typeof provider?.getUserLanguages !== "function") return false;
  if (!provider.getUserLanguages[MARK]) {
    const original = provider.getUserLanguages;
    const wrapped = function (actor, ...rest) {
      const out = original.call(this, actor, ...rest);
      try {
        if (isPlayerCharacter(actor) && out?.[0] instanceof Set) {
          const reads = out[1] instanceof Set && literate(g, actor, out[1]);
          for (const lang of [commonTongue(g), nativeTongue(actor, g)]) {
            if (!lang) continue;
            out[0].add(lang);
            if (reads) out[1].add(lang);
          }
        }
      } catch (e) { console.warn("Malus Narrator | could not add the common and native tongues", e); }
      return out;
    };
    wrapped[MARK] = true;
    provider.getUserLanguages = wrapped;
  }
  // Polyglot settles its default language only once WFRP4e's languages are read (after "ready"). A language box
  // drawn before that has no default, so it started on the PC's first language (Khazalid for Gundrik; PC step,
  // 2026-11-20). Settling it now, from the same settings, lets that early box start on the common tongue; Polyglot
  // settles it again later and wins.
  if (provider.defaultLanguage === undefined) {
    try { provider.getDefaultLanguage?.(); } catch { /* settled later by Polyglot */ }
  }
  globalThis.MalusCommonTongue = { lang: commonTongue(g), at: Date.now(), version: VERSION };   // the Foundry test reads this
  return true;
}

// When Polyglot's languages are ready, the box goes to Polyglot's default language (the common tongue, unless the world
// or that user set another): anything it showed before then was picked by Polyglot on a half-loaded list, not by the
// player, who could not have chosen yet. Runs before Polyglot's own handler for the same hook (registered at "ready"),
// which then draws the box on its last pick, now this one (or, for a PC who doesn't know it, on what Polyglot falls
// back to). Answers the language, or "" when Polyglot has no default yet.
export function startOnCommonTongue(g = globalThis.game) {
  const pg = g?.polyglot;
  const lang = pg?.provider?.defaultLanguage;
  if (!lang) return "";
  pg.lastSelection = lang;
  return lang;
}

// "setup" comes after Polyglot's "init" (where it picks its provider); Polyglot first asks for languages after
// "ready" (WFRP4e's provider waits for the compendium), so the wrap is in place before the first answer. Again on
// "polyglot.languageProvider.ready" in case the provider was swapped in between (it only wraps once).
globalThis.Hooks?.once?.("setup", () => { teachCommonTongue(); });
globalThis.Hooks?.once?.("polyglot.languageProvider.ready", () => {
  teachCommonTongue();
  startOnCommonTongue();
});
