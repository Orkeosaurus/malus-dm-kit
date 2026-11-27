// Sandbox check loader (test sandbox Build 2, issue #36). Runs worlds/<world>/dm-helper/sandbox-check.js with the given args.
// The real code and its notes are in that file (source: the repo's dm-kit/foundry/sandbox-check.js).
// args.action: run {dm?, force?, only?} | list
if (!game.user.isGM) return "GM only";
const _res = await fetch(`worlds/${game.world.id}/dm-helper/sandbox-check.js?t=${Date.now()}`, { cache: "no-store" });
if (!_res.ok) return `Sandbox check file missing (${_res.status}): worlds/${game.world.id}/dm-helper/sandbox-check.js (run tools\\deploy.ps1)`;
const _AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const _args = (typeof args === "object" && args) ? args : (scope ?? {});
try {
  return await new _AsyncFunction("args", "scope", await _res.text())(_args, _args);
} catch (e) {
  return `Sandbox check error: ${e.message}`;
}
