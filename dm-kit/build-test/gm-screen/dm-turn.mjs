// One real DM turn for a build test, run the way bridge.py runs the DM (same folder, same model, same env) but
// with read-only tools and no --resume: a fresh conversation, so the campaign conversation, the DM's files and
// Foundry are not touched. It costs one short turn on the DM's model.
//   const { ok, why, tools, answer, exe, model } = dmTurn(KIT, prompt)
// tools: each tool call as "<Name> <input json>"; answer: the DM's final text.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";

export function claudeExe() {
  try {
    const out = execFileSync(process.platform === "win32" ? "where.exe" : "which", ["claude"], { encoding: "utf8" });
    const first = out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    return first.find((p) => /\.exe$/i.test(p)) ?? first[0];
  } catch (e) { /* fall through */ }
  const local = path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
  return fs.existsSync(local) ? local : "claude";
}
export function dmModel(kit) {        // the DM's model (bridge.py DM_MODEL), also for a PC test's judge
  try {
    const m = fs.readFileSync(path.join(kit, "panel", "bridge.py"), "utf8").match(/^DM_MODEL\s*=\s*"([^"]+)"/m);
    if (m) return m[1];
  } catch (e) { /* fall through */ }
  return "claude-sonnet-5-5";
}

export function dmTurn(kit, prompt, { minutes = 6 } = {}) {
  const exe = claudeExe();
  const model = dmModel(kit);
  const env = { ...process.env, MALUS_PANEL: "1", ENABLE_CLAUDEAI_MCP_SERVERS: "false" };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;   // the test may itself run inside Claude Code
  const r = spawnSync(exe, ["-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "acceptEdits",
    "--allowedTools", "Read,Grep,Glob", "--model", model],
  { cwd: kit, env, input: prompt, encoding: "utf8", timeout: minutes * 60 * 1000, maxBuffer: 64 * 1024 * 1024,
    shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  if (r.error || r.status !== 0) {
    return { ok: false, why: `${r.error?.message ?? `exit ${r.status}`} ${String(r.stderr ?? "").slice(0, 400)}`, tools: [], answer: "", exe, model };
  }
  const tools = []; let answer = ""; let start = 0;   // start: the first request's tokens in (the conversation's start)
  for (const line of String(r.stdout).split(/\r?\n/)) {
    if (!line.trim().startsWith("{")) continue;
    let ev; try { ev = JSON.parse(line); } catch (e) { continue; }
    const u = ev.type === "assistant" ? ev.message?.usage : null;
    if (u && !start) start = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    if (ev.type === "assistant") for (const c of ev.message?.content ?? []) {
      if (c.type === "tool_use") tools.push(`${c.name} ${JSON.stringify(c.input)}`);
      if (c.type === "text") answer += c.text + "\n";
    }
    if (ev.type === "result" && typeof ev.result === "string") answer = ev.result;
  }
  return { ok: true, why: "", tools, answer: answer.trim(), exe, model, start };
}
