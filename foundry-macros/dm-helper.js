// Foundry world macro: DM Helper [VXgGPwbLXGpvyA8M], script, by Gamemaster
// Copied from the Malus world by tools/export-macros.mjs. Edit it in Foundry; this file is a copy.
// DM Helper loader (2026-11-17). Runs worlds/<world>/dm-helper/dm-helper.js with the given args.
// The real code and its notes are in that file (source: Malus DM\foundry\dm-helper.js).
// args.action: place | hire | places | forget | travel | spark | config
if (!game.user.isGM) return "GM only";
const _res = await fetch(`worlds/${game.world.id}/dm-helper/dm-helper.js?t=${Date.now()}`);
if (!_res.ok) return `DM Helper file missing (${_res.status}): worlds/${game.world.id}/dm-helper/dm-helper.js`;
const _AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const _args = (typeof args === "object" && args) ? args : (scope ?? {});
try {
  return await new _AsyncFunction("args", "scope", await _res.text())(_args, _args);
} catch (e) {
  return `DM Helper error: ${e.message}`;
}
