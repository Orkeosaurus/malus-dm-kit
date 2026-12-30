// Was this file the one node was started with, and not imported by another (a test, a sibling tool)?
//
//   if (runAsMain(import.meta.url)) main();
//
// Both sides are compared by their real path. Node gives a module its real path, but keeps the command line as it was
// typed, so a plain compare of the two says "no" when the script is started through a link: the clone's link at
// C:\Users\daldr\repos, which both Windows tasks name since the clone moved to J: (issue #149: the sign-in start
// ended at once, exit 0, without a line).
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Windows takes C:\ and c:\ for the same place.
const real = (p) => {
  let r; try { r = realpathSync(p); } catch { r = path.resolve(p); }
  return process.platform === "win32" ? r.toLowerCase() : r;
};

export function runAsMain(metaUrl, started = process.argv[1]) {
  if (!started) return false;
  return real(fileURLToPath(metaUrl)) === real(started);
}
