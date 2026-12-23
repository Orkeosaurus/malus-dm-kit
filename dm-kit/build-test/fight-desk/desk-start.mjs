// The fight desk's start size (issue #33; its first PC step, 2026-11-23, found 80K against the 30K target): a quick
// look before the long test-desk.mjs. Run from the clone's top folder, after the deploy and the bridge restart:
//   node dm-kit/build-test/fight-desk/desk-start.mjs
// It starts the desk's own Claude Code command (fight_desk.command) twice in its folder, each with one short message
// and no fight: first as it was (every tool the account has), then shown only its own tools (fight_desk.denied_tools,
// from the first run's tool list, as the bridge cuts it from the DM's). For each it prints the tools by MCP server and
// the size of that first turn. Two Haiku calls; it changes nothing (no history, no usage line, no Foundry call).
// PASS when the second start shows exactly the desk's own Foundry tools, has its guide in it, and leaves room for a
// fight's first prompt and the status call under the limit (all three numbers are fight_desk.py's, #130).
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { PANEL, fail, info, check, done } from "../fresh-conversation/lib.mjs";
import { claudeExe } from "../gm-screen/dm-turn.mjs";

const SAY = "[Build test, from Claude's PC step: no fight is on. Reply with the single word ok and call no tool.]";

// fight_desk.py's own answers, so the command and the cut are the bridge's
function py(code, input = "") {
  return JSON.parse(execFileSync("python", ["-c", `import json, sys; sys.path.insert(0, sys.argv[1]); import fight_desk as FD; ${code}`, PANEL],
    { input, encoding: "utf8", timeout: 60000 }));
}
const exe = claudeExe();
const { folder, limit, room, own } = py("print(json.dumps({'folder': FD.FOLDER, 'limit': FD.START_TOKENS, 'room': FD.FIRST_TURN_TOKENS, 'own': [FD.FOUNDRY + t for t in FD.OWN_TOOLS]}))");
let guide = "";
try { guide = fs.readFileSync(path.join(folder, "CLAUDE.md"), "utf8"); }
catch (e) { fail(`the desk's folder has its guide (${folder}\\CLAUDE.md): a bridge start makes it`, String(e?.message ?? e)); done(); }

// one start: { tools, servers, ctx, error }
function start(deny) {
  const cmd = py("a = json.load(sys.stdin); print(json.dumps(FD.command(a['exe'], 'tutorial', deny=a['deny'])))",
    JSON.stringify({ exe, deny }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "CLAUDECODE" && !/^CLAUDE_CODE_/i.test(k)));
  Object.assign(env, { MALUS_PANEL: "1", ENABLE_CLAUDEAI_MCP_SERVERS: "false" });      // bridge.DM_ENV
  return new Promise((resolve) => {
    const p = spawn(cmd[0], cmd.slice(1), { cwd: folder, env, windowsHide: true, shell: /\.(cmd|bat)$/i.test(cmd[0]) });
    const out = { tools: null, servers: null, ctx: null, error: null };
    let buf = "";
    const timer = setTimeout(() => { out.error = "no answer within 3 minutes"; p.kill(); }, 3 * 60000);
    p.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let ev; try { ev = JSON.parse(line); } catch { continue; }
        if (ev.type === "system" && ev.subtype === "init") { out.tools = ev.tools ?? []; out.servers = ev.mcp_servers ?? []; }
        if (ev.type === "result") {
          const u = ev.usage ?? {};
          out.ctx = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
          if (ev.is_error) out.error = String(ev.result ?? "an error");
          p.stdin.end();
        }
      }
    });
    p.on("close", () => { clearTimeout(timer); resolve(out); });
    p.on("error", (e) => { out.error = String(e?.message ?? e); });
    p.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: SAY } }) + "\n");
  });
}

function byServer(tools) {
  const n = {};
  for (const t of tools ?? []) { const s = t.startsWith("mcp__") ? t.split("__")[1] : "(built-in)"; n[s] = (n[s] ?? 0) + 1; }
  return Object.entries(n).map(([s, c]) => `${s} ${c}`).join(", ");
}

const a = await start([]);
if (a.error || !a.tools) { fail("the desk's command answered as it was", a); done(); }
info(`as it was: ${a.tools.length} tools (${byServer(a.tools)}); MCP servers ${a.servers.map((s) => `${s.name} ${s.status}`).join(", ")}; its first turn ${a.ctx} tokens`);
const deny = py("a = json.load(sys.stdin); print(json.dumps(FD.denied_tools(a['tools'])))", JSON.stringify({ tools: a.tools }));
const guideTokens = py("print(json.dumps(FD.tokens(sys.stdin.buffer.read().decode('utf-8'))))", guide);
const b = await start(deny);
if (b.error || !b.tools) { fail("the desk's command answered, shown only its own tools", b); done(); }
const shown = b.tools.filter((t) => t.startsWith("mcp__"));
info(`its own tools: ${b.tools.length} (${byServer(b.tools)}); its first turn ${b.ctx} tokens (${deny.length} hidden), its guide about ${guideTokens} of them`);
check(shown.length === own.length && own.every((t) => shown.includes(t)), `the desk is shown its own Foundry tools and no other (${own.map((t) => t.split("__")[2]).join(", ")})`, shown);
// its own system line stands in place of Claude Code's (#130): the CLAUDE.md in its folder must load all the same
check(b.ctx > guideTokens, `its guide is in its start (${b.ctx} tokens, the guide about ${guideTokens})`);
check(b.ctx < a.ctx, `hiding the other tools made the start smaller (${a.ctx} to ${b.ctx})`);
check(b.ctx + room < limit, `the start leaves ${room / 1000}K for a fight's first prompt and the status call under the ${limit / 1000}K limit (${b.ctx})`);
done();
