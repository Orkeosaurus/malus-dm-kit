// Foundry world macro: Scene Maker [AwL6xywZaLN8CSMs], script, by Claude
// Copied from the Malus world by tools/export-macros.mjs. Edit it in Foundry; this file is a copy.
// Scene Maker loader (2026-11-18). Runs worlds/<world>/dm-helper/scene-maker.js with the given args.
// The real code and its notes are in that file (source: Malus DM\foundry\scene-maker.js).
// args.action: find | open | cast | reveal | where | places | catalogue
if (!game.user.isGM) return "GM only";
const _res = await fetch(`worlds/${game.world.id}/dm-helper/scene-maker.js?t=${Date.now()}`, { cache: "no-store" });
if (!_res.ok) return `Scene Maker file missing (${_res.status}): worlds/${game.world.id}/dm-helper/scene-maker.js`;
const _AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const _args = (typeof args === "object" && args) ? args : (scope ?? {});
try {
  return await new _AsyncFunction("args", "scope", await _res.text())(_args, _args);
} catch (e) {
  return `Scene Maker error: ${e.message}`;
}
