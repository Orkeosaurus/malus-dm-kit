// Sandbox setup loader (2026-11-19). Runs worlds/<world>/dm-helper/sandbox.js with the given args.
// The real code and its notes are in that file (source: the repo's dm-kit/foundry/sandbox.js).
// args.action: build {also?, force?} | reset {only?} | mark {test, as, note?} | status
if (!game.user.isGM) return "GM only";
const _res = await fetch(`worlds/${game.world.id}/dm-helper/sandbox.js?t=${Date.now()}`, { cache: "no-store" });
if (!_res.ok) return `Sandbox setup file missing (${_res.status}): worlds/${game.world.id}/dm-helper/sandbox.js (run tools\\deploy.ps1)`;
const _AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const _args = (typeof args === "object" && args) ? args : (scope ?? {});
try {
  return await new _AsyncFunction("args", "scope", await _res.text())(_args, _args);
} catch (e) {
  return `Sandbox setup error: ${e.message}`;
}
