// Every player character speaks the common tongue, Reikspiel (Dustin, 2026-11-20, mid-playtest: "how come we
// dont know reikspiel"). WFRP4e Core p. 35 and p. 124: all characters speak Reikspiel, the language of the
// Empire, without taking it as a Skill ("If your game is not set in the Empire, replace Reikspiel with the local
// language"). Polyglot's WFRP4e provider counts only the Language (X) skills on a sheet, so Gundrik, with
// Language (Khazalid), could speak and read Khazalid alone in the chat's language box.
// This adds the common tongue to every player character's languages in Polyglot. It runs in every window (each
// one works out for itself what its user can say and read), and leaves the sheets as they are. The common tongue
// is Polyglot's world setting "Default Language", else the system's default (Reikspiel for WFRP4e), so a game set
// outside the Empire changes it in Polyglot's settings, not here. Thread "Give everyone Reikspiel in chat languages".
// Test: tools/test/common-tongue.test.mjs; in Foundry: dm-kit/build-test/common-tongue/test-common-tongue.mjs.
export const POLYGLOT = "polyglot";
const MARK = Symbol.for("malus-narrator.common-tongue");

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

// A player character: WFRP4e's "character" actors, and anything a player owns.
export const isPlayerCharacter = (actor) => !!actor && (actor.type === "character" || actor.hasPlayerOwner === true);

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

// Wraps the language provider so a player character also knows the common tongue (and can read it when
// literate). Answers true when the provider is wrapped (now or before), false when there is none.
export function teachCommonTongue(g = globalThis.game) {
  const provider = g?.polyglot?.provider;
  if (typeof provider?.getUserLanguages !== "function") return false;
  if (provider.getUserLanguages[MARK]) return true;
  const original = provider.getUserLanguages;
  const wrapped = function (actor, ...rest) {
    const out = original.call(this, actor, ...rest);
    try {
      const lang = isPlayerCharacter(actor) ? commonTongue(g) : "";
      if (lang && out?.[0] instanceof Set) {
        if (out[1] instanceof Set && literate(g, actor, out[1])) out[1].add(lang);
        out[0].add(lang);
      }
    } catch (e) { console.warn("Malus Narrator | could not add the common tongue", e); }
    return out;
  };
  wrapped[MARK] = true;
  provider.getUserLanguages = wrapped;
  globalThis.MalusCommonTongue = { lang: commonTongue(g), at: Date.now() };   // the Foundry test reads this
  return true;
}

// "setup" comes after Polyglot's "init" (where it picks its provider); Polyglot first asks for languages after
// "ready" (WFRP4e's provider waits for the compendium), so the wrap is in place before the first answer. Again on
// "polyglot.languageProvider.ready" in case the provider was swapped in between (it only wraps once).
globalThis.Hooks?.once?.("setup", () => { teachCommonTongue(); });
globalThis.Hooks?.once?.("polyglot.languageProvider.ready", () => {
  if (teachCommonTongue() && globalThis.MalusCommonTongue) globalThis.MalusCommonTongue.lang = commonTongue();
});
