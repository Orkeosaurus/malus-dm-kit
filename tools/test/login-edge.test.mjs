// The hidden Claude login's Edge: started outside the Claude app, closed gently (dm-kit/panel/login-edge.mjs).
// Brief project-files/briefs/hidden-login-storage.md (thread "Stop the hidden login losing its storage", 2026-12-19).
// The real Edge is checked by tools/test/login-edge.browser.mjs (a real Chromium, run by hand) and the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PANEL = path.join(ROOT, "dm-kit/panel");
const E = await import(pathToFileURL(path.join(PANEL, "login-edge.mjs")).href);

// a fake clock, process list and debug port: each look reads the next entry, the last one repeats.
// An entry is [ids] (the port answers while ids are listed) or { ids, port }.
function fakes(seq, { closeOk = true } = {}) {
  let t = 0, i = 0, cur = null;
  const calls = [];
  const at = (k) => { const e = seq[Math.min(k, seq.length - 1)]; return Array.isArray(e) ? { ids: e, port: e.length > 0 } : e; };
  return {
    calls,
    now: () => t,
    sleep: async (ms) => { t += ms; },
    pids: async () => { cur = at(i++); calls.push(["pids", t]); return cur.ids; },
    portOpen: async () => cur.port,
    browserClose: async () => { calls.push(["close", t]); if (closeOk === "throw") throw new Error("no port"); return closeOk; },
    kill: async (p) => { calls.push(["kill", p]); },
  };
}

test("nothing running: nothing is closed or killed", async () => {
  const f = fakes([[]]);
  assert.deepEqual(await E.closeEdge(f), { closed: "none", left: [], port: false });
  assert.deepEqual(f.calls.map((c) => c[0]), ["pids"]);
});

test("an earlier Edge is asked to close over its debug port and is never killed when it goes", async () => {
  const f = fakes([[11, 12], [11, 12], [12], []]);
  const r = await E.closeEdge(f);
  assert.equal(r.closed, "gently");
  assert.deepEqual(r.left, []);
  assert.equal(f.calls[1][0], "close", "Browser.close comes before any wait or kill");
  assert.ok(!f.calls.some((c) => c[0] === "kill"));
});

test("what is still running after the gentle wait is killed, and the start waits until it is gone", async () => {
  // process 12 (say a crash reporter) outlives the gentle wait, then goes two looks after the kill
  const seq = [[11, 12]];
  for (let k = 0; k <= E.GENTLE_MS / E.POLL_MS; k++) seq.push({ ids: [12], port: false });
  seq.push({ ids: [12], port: false }, []);
  const f = fakes(seq);
  const r = await E.closeEdge(f);
  assert.equal(r.closed, "killed");
  assert.deepEqual(r.left, []);
  assert.deepEqual(f.calls.filter((c) => c[0] === "kill"), [["kill", [12]]], "only the leftover is killed, once");
  const killAt = f.calls.findIndex((c) => c[0] === "kill");
  assert.ok(f.calls[killAt - 1][1] >= E.GENTLE_MS, "the kill waits out the gentle close");
  assert.ok(f.calls.at(-1)[0] === "pids" && f.calls.at(-1)[1] > f.calls[killAt - 1][1], "it waits for the kill to land");
});

test("an Edge whose debug port does not answer is killed at once (no gentle wait)", async () => {
  const f = fakes([{ ids: [7], port: false }, { ids: [7], port: false }, []]);
  const r = await E.closeEdge(f);
  assert.equal(r.closed, "killed");
  assert.ok(!f.calls.some((c) => c[0] === "close"), "nothing to ask");
  for (const closeOk of [false, "throw"]) {
    const g = fakes([[7], [7], []], { closeOk });
    assert.equal((await E.closeEdge(g)).closed, "killed");
    const killAt = g.calls.findIndex((c) => c[0] === "kill");
    assert.equal(g.calls[killAt - 1][0], "close", "a refused close goes straight to the kill");
  }
});

test("the browser on the debug port is asked even when no process could be listed, and must be gone from it", async () => {
  const f = fakes([{ ids: [], port: true }, { ids: [], port: true }, { ids: [], port: false }]);
  const r = await E.closeEdge(f);
  assert.equal(r.closed, "gently");
  assert.equal(f.calls[1][0], "close");
  const g = fakes([{ ids: [], port: true }]);
  const s = await E.closeEdge(g);
  assert.equal(s.closed, "stuck", "a port that keeps answering is not closed");
  assert.equal(s.port, true);
  assert.ok(!g.calls.some((c) => c[0] === "kill"), "no ids, nothing to kill");
});

test("an Edge that will not die is reported, not hidden", async () => {
  const f = fakes([{ ids: [5], port: false }]);
  const r = await E.closeEdge(f);
  assert.equal(r.closed, "stuck");
  assert.deepEqual(r.left, [5]);
});

test("Edge is started through Windows (outside the Claude app) first", async () => {
  let direct = 0;
  const r = await E.startEdge({ outside: () => 4242, running: async () => true, direct: () => { direct++; } });
  assert.deepEqual(r, { how: "outside", pid: 4242 });
  assert.equal(direct, 0);
});

test("when Windows will not start it, Edge is started directly and the reason is kept", async () => {
  let direct = 0;
  const r = await E.startEdge({ outside: () => { throw new Error("WMI said 9"); }, running: async () => false, direct: () => { direct++; } });
  assert.equal(r.how, "direct");
  assert.match(r.why, /WMI said 9/);
  assert.equal(direct, 1);
});

test("a slow or unclear answer from Windows with an Edge already up starts no second one", async () => {
  let direct = 0;
  const r = await E.startEdge({ outside: () => { throw new Error("timed out"); }, running: async () => true, direct: () => { direct++; } });
  assert.equal(r.how, "unsure");
  assert.equal(direct, 0);
});

test("startOutside asks Win32_Process.Create and hands the command line over in the environment", () => {
  let seen;
  const pid = E.startOutside(`"C:\\a b\\msedge.exe" --x`, "C:\\a b", (cmd, args, opts) => {
    seen = { cmd, args, opts };
    return { status: 0, stdout: "0 9876\r\n", stderr: "" };
  });
  assert.equal(pid, 9876);
  assert.equal(seen.cmd, "powershell.exe");
  const script = seen.args.at(-1);
  assert.match(script, /Invoke-CimMethod -ClassName Win32_Process -MethodName Create/);
  assert.match(script, /CommandLine = \$env:MALUS_START/);
  assert.ok(!script.includes("msedge"), "the command line never goes through PowerShell's own quoting");
  assert.equal(seen.opts.env.MALUS_START, `"C:\\a b\\msedge.exe" --x`);
  assert.equal(seen.opts.env.MALUS_DIR, "C:\\a b");
});

test("startOutside fails loudly on a WMI refusal or a PowerShell failure", () => {
  assert.throws(() => E.startOutside("x", "C:\\", () => ({ status: 0, stdout: "9 \r\n", stderr: "" })), /could not start/);
  assert.throws(() => E.startOutside("x", "C:\\", () => ({ status: 1, stdout: "", stderr: "boom" })), /boom/);
  assert.throws(() => E.startOutside("x", "C:\\", () => ({ status: null, stdout: undefined, error: new Error("ENOENT") })), /could not start/);
});

test("Windows command line: a path with spaces is quoted, plain flags are not, quotes and trailing backslashes survive", () => {
  assert.equal(E.winArg("--headless=new"), "--headless=new");
  assert.equal(E.winArg("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"),
    "\"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe\"");
  assert.equal(E.winArg("--user-data-dir=C:\\Users\\a b\\P\\"), "\"--user-data-dir=C:\\Users\\a b\\P\\\\\"");
  assert.equal(E.winArg("say \"hi\""), "\"say \\\"hi\\\"\"");
  assert.equal(E.winArg(""), "\"\"");
  const line = E.commandLine("C:\\E dge\\msedge.exe", E.edgeArgs("C:\\Users\\daldr\\AppData\\Local\\MalusClaudeLogin", 9333, "http://localhost:30000/join"));
  assert.match(line, /^"C:\\E dge\\msedge\.exe" --user-data-dir=C:\\Users\\daldr\\AppData\\Local\\MalusClaudeLogin --remote-debugging-port=9333 /);
  assert.match(line, / --headless=new /);
  assert.ok(line.endsWith(" http://localhost:30000/join"));
  // it runs the music when no Gamemaster window is in, with nobody to click in it, and is never heard itself (#168)
  assert.match(line, / --autoplay-policy=no-user-gesture-required /);
  assert.match(line, / --mute-audio /);
});

test("the process list keeps only msedge ids whose command line names the profile", () => {
  assert.deepEqual(E.parsePids("12\r\n 345 \r\n\r\nx\r\n"), [12, 345]);
  assert.deepEqual(E.parsePids(""), []);
  assert.match(E.pidsScript("MalusClaudeLogin"), /Name='msedge\.exe'/);
  assert.match(E.pidsScript("MalusClaudeLogin"), /-like '\*MalusClaudeLogin\*'/);
  assert.match(E.pidsScript("it's"), /'\*it''s\*'/);
});

test("claude-login.mjs closes and starts its Edge only through login-edge.mjs", () => {
  const src = fs.readFileSync(path.join(PANEL, "claude-login.mjs"), "utf8");
  assert.ok(!/Stop-Process/.test(src), "no forced close of its own: closeEdge asks Edge to close first");
  assert.match(src, /from "\.\/login-edge\.mjs"/);
  assert.match(src, /closeEdge\(/);
  assert.match(src, /startEdge\(\{\s*outside:/);
  assert.match(src, /c\.closed === "stuck"\) return/, "no second Edge while the first is still running");
  assert.equal((src.match(/spawn\(EDGE/g) ?? []).length, 1, "the one direct start is startEdge's fallback");
});
