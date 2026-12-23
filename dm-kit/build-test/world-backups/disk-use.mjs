// What fills C: (Dustin, 2026-12-22, project review item 1: 10 GB went between December 10 and 22). Reads sizes only,
// changes nothing. Run from the clone's top folder: node dm-kit/build-test/world-backups/disk-use.mjs [minimum GB, default 1]
import { spawnSync } from "node:child_process";
import { lstatSync, readdirSync, statfsSync } from "node:fs";
import path from "node:path";

const MIN = (Number(process.argv[2]) || 1) * 1e9, DEPTH = 6, ROOT = "C:\\", SINCE = Date.parse("2026-12-10T00:00:00Z");
const gb = (n) => (n / 1e9).toFixed(2).padStart(8);
const rows = [], bigFiles = [];
let unread = 0;
function size(dir, depth) {
  let n = 0, recent = 0, entries = [];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { unread++; return [0, 0]; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    let st; try { st = lstatSync(p); } catch { unread++; continue; }
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) { const [a, b] = size(p, depth + 1); n += a; recent += b; continue; }
    n += st.size;
    if (st.birthtimeMs > SINCE || st.mtimeMs > SINCE) recent += st.size;
    if (st.size >= MIN / 2) bigFiles.push([st.size, p, st.mtime.toISOString().slice(0, 10)]);
  }
  if (depth <= DEPTH && n >= MIN) rows.push([n, recent, dir]);
  return [n, recent];
}
const ps = (cmd) => spawnSync("powershell.exe", ["-NoProfile", "-Command", cmd], { encoding: "utf8", windowsHide: true, timeout: 60000 }).stdout?.trim() ?? "";
const s = statfsSync(ROOT);
console.log(`C: ${gb(s.bavail * s.bsize)} GB free of ${gb(s.blocks * s.bsize)} GB`);
console.log("\nDrives and the disks they are on:\n" + ps("Get-Partition | Where-Object DriveLetter | Sort-Object DriveLetter | ForEach-Object { $d = Get-Disk -Number $_.DiskNumber; '{0}: disk {1} {2} ({3})' -f $_.DriveLetter, $_.DiskNumber, $d.FriendlyName, $d.BusType }"));
console.log("\nWindows' own files and memory:\n" + ps("Get-ChildItem C:\\ -Force -File -ErrorAction SilentlyContinue | Where-Object Length -gt 100MB | ForEach-Object { '{0} {1:N1} GB' -f $_.Name, ($_.Length/1e9) }; 'RAM {0:N0} GB' -f ((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB)"));
const [all] = size(ROOT, 0);
console.log(`\nFolders of ${MIN / 1e9} GB or more (total GB, GB made or changed since December 10):`);
for (const [n, r, d] of rows.sort((a, b) => b[0] - a[0]).slice(0, 60)) console.log(`${gb(n)} ${gb(r)}  ${d}`);
console.log(`\nSingle files of ${MIN / 2e9} GB or more:`);
for (const [n, p, d] of bigFiles.sort((a, b) => b[0] - a[0]).slice(0, 30)) console.log(`${gb(n)}  ${d}  ${p}`);
console.log(`\nRead ${gb(all)} GB; ${unread} place(s) could not be read`);
