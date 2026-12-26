// Moving the project's folders off C: (thread "Move the live Foundry world off C:", 2026-12-25): the mover's promises.
import assert from "node:assert/strict";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync, utimesSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { asideOf, clear, copyOver, look, manifestOf, state, swap, undo } from "../../dm-kit/build-test/off-c/relocate.mjs";
import { B, ITEMS, J, LEFTOVER, backupPlace, isApp, isClaude, isMcp, isMover, whyWait, withDataPath } from "../../dm-kit/build-test/off-c/off-c.mjs";
import { isBridge, isFoundry, isHidden, isPlayer, isSync } from "../../dm-kit/build-test/game-programs.mjs";

function setup() {
  const dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), "offc-")));
  const kit = path.join(dir, "j", "kit"), from = path.join(dir, "c", "FoundryVTT"), to = path.join(dir, "j", "FoundryVTT");
  mkdirSync(kit, { recursive: true });
  writeFileSync(path.join(kit, "module.json"), "kit");
  mkdirSync(path.join(from, "Data", "modules"), { recursive: true });
  mkdirSync(path.join(from, "Data", "empty"));
  mkdirSync(path.join(from, "Cache"));
  writeFileSync(path.join(from, "Data", "world.db"), "w".repeat(4000));
  writeFileSync(path.join(from, "Cache", "c1"), "cache");
  symlinkSync(kit, path.join(from, "Data", "modules", "malus-narrator"), "junction");
  return { from, to, kit };
}
const moved = (o) => { const s = setup(); assert.equal(copyOver(s.from, s.to, o).ok, true); assert.deepEqual(swap(s.from, s.to), { ok: true }); return s; };

test("a folder moves whole, its inner link made again, and the old path still leads to it", () => {
  const { from, to, kit } = setup();
  const c = copyOver(from, to);
  assert.deepEqual([c.ok, c.files, c.links], [true, 2, 1]);
  assert.ok(!lstatSync(from).isSymbolicLink(), "a copy alone changes nothing on the old drive");
  assert.deepEqual(swap(from, to), { ok: true });
  assert.equal(realpathSync(from), to);
  assert.equal(readFileSync(path.join(from, "Data", "world.db"), "utf8").length, 4000);
  assert.equal(readlinkSync(path.join(to, "Data", "modules", "malus-narrator")), kit);
  assert.ok(existsSync(path.join(to, "Data", "empty")));
  assert.equal(state(from, to), "linked, the original is beside it");
});

test("clearing the original never touches what its inner link points at", () => {
  const { from, to, kit } = moved();
  assert.equal(clear(from, to).ok, true);
  assert.ok(!existsSync(asideOf(from)));
  assert.equal(readFileSync(path.join(kit, "module.json"), "utf8"), "kit");
  assert.equal(readFileSync(path.join(from, "Data", "world.db"), "utf8").length, 4000);
  assert.equal(state(from, to), "moved");
  assert.equal(clear(from, to).already, true);
});

test("undo puts the original back", () => {
  const { from, to } = moved();
  writeFileSync(path.join(from, "Data", "new-in-the-new-place"), "x");
  assert.deepEqual(undo(from), { ok: true });
  assert.ok(!lstatSync(from).isSymbolicLink());
  assert.ok(!existsSync(path.join(from, "Data", "new-in-the-new-place")));
  assert.ok(existsSync(path.join(to, "Data", "new-in-the-new-place")), "the new place keeps what was written there");
});

test("a write between the copy and the swap stops the swap", () => {
  const { from, to } = setup();
  copyOver(from, to);
  writeFileSync(path.join(from, "Data", "world.db"), "v".repeat(4000));
  utimesSync(path.join(from, "Data", "world.db"), new Date(), new Date(Date.now() + 5000));
  assert.match(swap(from, to).why, /changed since the copy/);
  assert.ok(!lstatSync(from).isSymbolicLink());
  assert.equal(copyOver(from, to).ok, true);           // copied again, the changed file with it
  assert.deepEqual(swap(from, to), { ok: true });
  assert.match(readFileSync(path.join(from, "Data", "world.db"), "utf8"), /^v+$/);
});

test("a link that cannot be made leaves everything as it was", () => {
  const { from, to } = setup();
  copyOver(from, to);
  const r = swap(from, to, { link: () => { throw new Error("EPERM"); } });
  assert.match(r.why, /EPERM.*back as it was/);
  assert.ok(existsSync(path.join(from, "Data", "world.db")));
  assert.ok(!existsSync(asideOf(from)));
});

test("an original that got a new file after the swap is not cleared", () => {
  const { from, to } = moved();
  writeFileSync(path.join(asideOf(from), "Data", "late"), "late");
  assert.match(clear(from, to).why, /was not copied/);
  assert.ok(existsSync(path.join(asideOf(from), "Data", "world.db")));
});

test("nothing is cleared unless the old path leads to the new place", () => {
  const { from, to } = setup();
  copyOver(from, to);
  assert.equal(clear(from, to).already, true);         // never swapped: nothing beside it, nothing deleted
  assert.ok(existsSync(path.join(from, "Data", "world.db")));
});

test("a cache can stay behind, and the original still clears", () => {
  const skip = (r) => r === "Cache";
  const { from, to } = moved({ skip });
  assert.ok(!existsSync(path.join(to, "Cache")));
  assert.deepEqual(JSON.parse(readFileSync(manifestOf(to), "utf8")).skipped, ["Cache"]);
  assert.equal(clear(from, to).ok, true);
});

test("a folder that already moved, or is not there, is refused", () => {
  const { from, to } = moved();
  assert.match(copyOver(from, to).why, /link already/);
  assert.match(copyOver(path.join(from, "nope"), `${to}2`).why, /not there/);
});

test("a new place that held other files is refused", () => {
  const { from, to } = setup();
  mkdirSync(to, { recursive: true });
  writeFileSync(path.join(to, "someone-elses.txt"), "x");
  assert.match(copyOver(from, to).why, /already held other files/);
  assert.equal(look(to).files.some((f) => f.rel === "someone-elses.txt"), true);
});

test("an inner link that points inside the folder points inside the new place after the move", () => {
  const { from, to } = setup();
  mkdirSync(path.join(from, "packages", "server"), { recursive: true });
  writeFileSync(path.join(from, "packages", "server", "a.js"), "a");
  symlinkSync(path.join(from, "packages", "server"), path.join(from, "Data", "server"), "junction");
  assert.equal(copyOver(from, to).ok, true);
  assert.equal(readlinkSync(path.join(to, "Data", "server")), path.join(to, "packages", "server"));
  assert.equal(swap(from, to).ok, true);
  assert.equal(clear(from, to).ok, true);
  assert.equal(readFileSync(path.join(from, "Data", "server", "a.js"), "utf8"), "a");
});

test("read-only files (git's own) copy twice and clear", () => {
  const { from, to } = setup();
  chmodSync(path.join(from, "Data", "world.db"), 0o444);
  assert.equal(copyOver(from, to).ok, true);
  chmodSync(path.join(to, "Data", "world.db"), 0o666);
  writeFileSync(path.join(to, "Data", "world.db"), "half");
  chmodSync(path.join(to, "Data", "world.db"), 0o444);
  assert.equal(copyOver(from, to).ok, true);
  assert.equal(swap(from, to).ok, true);
  assert.equal(clear(from, to).ok, true);
});

test("a copy made before is brought up to date: new files come, files gone from the original go", () => {
  const { from, to } = setup();
  assert.ok(copyOver(from, to).ok);
  rmSync(path.join(from, "Cache", "c1"));
  writeFileSync(path.join(from, "Data", "new.db"), "new");
  assert.match(swap(from, to).why, /copy again/);
  assert.ok(copyOver(from, to).ok);
  assert.ok(!existsSync(path.join(to, "Cache", "c1")) && existsSync(path.join(to, "Data", "new.db")));
  assert.deepEqual(swap(from, to), { ok: true });
});

test("an old duplicate leaves the drive with no link in its place", () => {
  const { from, to } = setup(), o = { leaveLink: false };
  assert.equal(clear(from, to, o).already, true);
  copyOver(from, to);
  assert.equal(swap(from, to, o).ok, true);
  assert.ok(!existsSync(from));
  assert.equal(clear(from, to, o).ok, true);
  assert.equal(state(from, to), "moved");
  assert.ok(existsSync(path.join(to, "Data", "world.db")));
});

test("every folder leaves C:, Foundry's data for B: and the rest for J:, each to its own place", () => {
  assert.equal(new Set(ITEMS.map((i) => i.to.toLowerCase())).size, ITEMS.length);
  for (const i of ITEMS) {
    assert.match(i.from, /^C:\\Users\\daldr\\/);
    assert.ok(i.to.startsWith(`${i.name === "foundry" ? B : J}\\`), i.name);
  }
  assert.match(backupPlace(new Date(2026, 11, 25, 21, 5, 9)), /^J:\\Malus Backups\\malus-world-builds\\malus-2026-12-25_210509-before-off-c$/);
});

test("only dataPath changes in Foundry's options, written the way Foundry wants a Windows path", () => {
  const was = { dataPath: "C:/Users/daldr/AppData/Local/FoundryVTT", port: 30000, passwordSalt: null, world: "" };
  assert.deepEqual(JSON.parse(withDataPath(JSON.stringify(was), "B:\\Malus\\FoundryVTT")), { ...was, dataPath: "B:/Malus/FoundryVTT" });
});

test("the programs to close are told apart by what they run", () => {
  const p = (name, cmd = "", exe = "") => ({ name, cmd, exe });
  const dm = p("claude.EXE", "claude.EXE -p", "C:\\Users\\daldr\\.local\\bin\\claude.EXE"), app = p("claude.exe", "", "C:\\Program Files\\WindowsApps\\Claude_1\\app\\Claude.exe");
  assert.ok(isFoundry(p("Foundry Virtual Tabletop.exe")));
  assert.ok(isBridge(p("pythonw.exe", '"C:\\Py\\pythonw.exe" "J:\\warhammer fantasy roleplay\\Malus DM\\panel\\bridge.py"')));
  assert.ok(!isBridge(p("pythonw.exe", '"J:\\x\\check_malus.py" --open')));
  assert.ok(isPlayer(p("chrome.exe", "--user-data-dir=C:\\Users\\daldr\\AppData\\Local\\MalusPlayerChrome")) && !isPlayer(p("chrome.exe", "")));
  assert.ok(isHidden(p("msedge.exe", "--user-data-dir=C:\\x\\MalusClaudeLogin")) && !isHidden(p("msedge.exe", "")));
  assert.ok(isSync(p("powershell.exe", "-File C:\\x\\tools\\sync-to-repo.ps1 -Auto")));
  assert.deepEqual([isClaude(dm), isApp(dm), isClaude(app), isApp(app)], [true, false, true, true]);
  const mcp = p("node.exe", "node C:\\Users\\daldr\\FoundryMCP\\ninjos-foundry-mcp\\build\\server\\backend-main.js");
  assert.ok(isMcp(mcp) && !isMcp(p("node.exe", "node other.js")));
  assert.ok(!isApp(mcp), "the MCP backend stays up while a Foundry window is connected: it is no sign of the app");
  assert.ok(isMover(p("node.exe", '"C:\\n\\node.exe" "J:\\x y\\off-c.mjs" --inner claude')) && !isMover(p("node.exe", "node off-c.mjs --stop")));
});

test("the Claude app's own folders move only with the app closed and nothing played", () => {
  assert.match(whyWait({ app: true }), /Claude app is open/);
  assert.match(whyWait({ practice: true, game: "off" }), /practice night/);
  for (const game of ["on", "unknown", undefined]) assert.match(whyWait({ game }), /game check/);
  assert.match(whyWait({ game: "off", dm: "tutorial" }), /middle of an answer/);
  assert.equal(whyWait({ game: "off", practice: false, dm: null }), null);
});

test("only our own tests' and art builds' folders count as leftovers in Temp", () => {
  for (const n of ["fa-fetch", "malus-bridge-test-logs-x1", "malus-engaged-test-oQj6bf", "malus-spotlight-test-1"]) assert.ok(LEFTOVER.test(n), n);
  for (const n of ["malus-voice", "malus-practice-Ab12", "fa-fetch-other", "NVIDIA"]) assert.ok(!LEFTOVER.test(n), n);
});

test("the live code names the new places, the same ones the mover used", () => {
  const read = (f) => readFileSync(path.resolve(import.meta.dirname, "..", "..", f), "utf8"), at = Object.fromEntries(ITEMS.map((i) => [i.name, i.to]));
  const js = (p) => p.replaceAll("\\", "\\\\");
  assert.ok(read("dm-kit/panel/start-malus.ps1").includes(`$data    = "${at.foundry}"`));
  assert.ok(read("tools/world-cli/pc.mjs").includes(`DATA = "${js(at.foundry)}"`));
  assert.ok(read("dm-kit/panel/bridge.py").includes(`FOUNDRY_DATA = r"${at.foundry}\\Data"`));
  assert.ok(read("dm-kit/voice/voice.py").includes(`"foundry_data": r"${at.foundry}\\Data"`));
  assert.equal(JSON.parse(read("dm-kit/panel/check-config.json")).foundry_data, `${at.foundry}\\Data`);
  for (const c of JSON.parse(read("tools/deploy-map.json")).copies) assert.ok(c.to.startsWith(at.foundry) || c.to === "%USERPROFILE%\\FoundryMCP", c.to);
  for (const f of ["tools/deploy.ps1", "tools/sync-to-repo.ps1"]) assert.match(read(f), new RegExp(`\\$stateDir +=[ ]"${js(at.sync)}"`), f);
  assert.ok(read("dm-kit/panel/check_malus.py").includes(`${at.sync}\\status.json`) && read("tools/weekly-copy.mjs").includes(`${js(at.sync)}\\\\weekly-copy.log`));
  assert.ok(read("dm-kit/panel/play-malus-player.ps1").includes(`"${at.player}"`));
  assert.equal(path.win32.dirname(at.login), J);
  assert.ok(read("dm-kit/panel/claude-login.mjs").includes("const PROFILE = `J:\\\\Malus\\\\${PROFILE_NAME}`"));
  for (const f of ["tools/practice-logins.mjs", "dm-kit/practice/windows.mjs"]) assert.ok(read(f).includes(`LOGINS_HOME = "${js(at.practice)}\\\\logins.json"`), f);
  const clerk = JSON.parse(read("rules-clerk/.claude/settings.json")).permissions.deny;      // the players' clerk may not read the world
  for (const d of ["Read(//B:/Malus/**)", "Read(//J:/Malus/**)", "Read(//J:/Malus Backups/**)"]) assert.ok(clerk.includes(d), d);
});
