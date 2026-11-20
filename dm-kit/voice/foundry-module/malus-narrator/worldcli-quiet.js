// World CLI (fvtt-world-cli) holds its bridge only in the hidden "Claude" login, paired there by
// tools/world-cli/install.mjs. In every other GM window it would try to connect at "ready" and show
// a lasting "not paired" notice, so this turns its "Connect automatically" setting off there before
// "ready" (Dustin, 2026-11-20, World CLI build, decision 11). The hidden login is left as it is.
// Brief: project-files/briefs/world-cli.md. Test: tools/test/worldcli-quiet.test.mjs.
export const WORLD_CLI = "fvtt-world-cli";
export const HIDDEN_LOGIN = "Claude";

// True when this window is a GM window other than the hidden login and World CLI would connect.
export function shouldQuiet(g = globalThis.game) {
  const u = g?.user;
  if (!u?.isGM || u.name === HIDDEN_LOGIN) return false;
  if (!g.modules?.get?.(WORLD_CLI)?.active) return false;
  if (!g.settings?.settings?.has?.(`${WORLD_CLI}.autoConnect`)) return false;
  try { return g.settings.get(WORLD_CLI, "autoConnect") !== false; } catch { return false; }
}

export async function quietWorldCli(g = globalThis.game) {
  if (!shouldQuiet(g)) return false;
  try {
    await g.settings.set(WORLD_CLI, "autoConnect", false);
    console.log("Malus Narrator | World CLI's Connect automatically is off in this window (only the hidden Claude login connects)");
    return true;
  } catch (e) {
    console.warn("Malus Narrator | could not turn off World CLI's Connect automatically", e);
    return false;
  }
}

// "setup" comes after every module's "init" (where World CLI registers the setting) and before
// "ready" (where World CLI reads it).
globalThis.Hooks?.once?.("setup", () => { quietWorldCli(); });
