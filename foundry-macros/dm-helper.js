// DM Helper loader (2026-11-17). Runs worlds/<world>/dm-helper/dm-helper.js with the given args.
// The real code and its notes are in that file (source: Malus DM\foundry\dm-helper.js).
// args.action: place | hire | places | forget | travel | spark | config
if (!game.user.isGM) return "GM only";
const _res = await fetch(`worlds/${game.world.id}/dm-helper/dm-helper.js?t=${Date.now()}`);
if (!_res.ok) return `DM Helper file missing (${_res.status}): worlds/${game.world.id}/dm-helper/dm-helper.js`;
const _AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const _args = (typeof args === "object" && args) ? args : (scope ?? {});
let _out;
try {
  _out = await new _AsyncFunction("args", "scope", await _res.text())(_args, _args);
} catch (e) {
  return `DM Helper error: ${e.message}`;
}
// the guide's look-up for this action, when the DM itself made the call (malus-narrator/lookups.js, #89 Build 2)
try {
  return await (await import("/modules/malus-narrator/lookups.js")).withLookUp("DM Helper", _args, _out);
} catch (e) {
  return _out;
}
