// Some modules open a welcome window on every load until each browser turns it off in their settings.
// Isometric Perspective does ("Show Welcome Screen", a client setting, so it lives in each browser's own
// storage and a fresh browser, a player's too, starts with it on). Dustin, 2026-11-20: "have the isometric
// perspective popup stop coming up every time i load in". So this turns those settings off in every window
// (the Gamemaster window, every player's, the hidden Claude login) before "ready", where the windows open.
// The modules themselves keep working. Thread "Stop the isometric popup on load".
// Test: tools/test/welcome-quiet.test.mjs; in Foundry: dm-kit/build-test/welcome-quiet/test-welcome-quiet.mjs.
// To add another module's welcome window: one line in WELCOMES (its id and its Boolean setting's key).
export const WELCOMES = [
  { module: "isometric-perspective", setting: "showWelcome", title: "Isometric Perspective" },
];

// The welcome settings that are still on in this window, for modules that are active and registered them.
export function welcomesOn(g = globalThis.game) {
  return WELCOMES.filter((w) => {
    if (!g?.modules?.get?.(w.module)?.active) return false;
    if (!g.settings?.settings?.has?.(`${w.module}.${w.setting}`)) return false;
    try { return g.settings.get(w.module, w.setting) !== false; } catch { return false; }
  });
}

// Turns them off; answers the titles turned off in this window (none when all were off already).
export async function quietWelcomes(g = globalThis.game) {
  const off = [];
  for (const w of welcomesOn(g)) {
    try {
      await g.settings.set(w.module, w.setting, false);
      off.push(w.title);
    } catch (e) {
      console.warn(`Malus Narrator | could not turn off ${w.title}'s welcome window`, e);
    }
  }
  if (off.length) console.log(`Malus Narrator | welcome window off in this window: ${off.join(", ")}`);
  globalThis.MalusWelcomeQuiet = { off, at: Date.now() };   // the Foundry test reads this
  return off;
}

// "setup" comes after every module's "init" (where Isometric Perspective registers the setting) and before
// "ready" (where it reads the setting and opens its window).
globalThis.Hooks?.once?.("setup", () => { quietWelcomes(); });
