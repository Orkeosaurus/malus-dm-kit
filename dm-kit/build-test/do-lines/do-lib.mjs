// Shared by count-calls.mjs and test-do.mjs (Do lines, issue #56, brief project-files/briefs/do-lines.md): which of
// the DM's tool calls a "> Do:" line covers now (the registry dm-kit\hand\do.json and the short forms), the DM's own
// turns from Claude Code's transcripts of its folder, and do.log's lines.
// Run the scripts from the clone's top folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { KIT, PANEL, isDMProject } from "../fresh-conversation/lib.mjs";

export const DO_LOG = path.join(PANEL, "logs", "do.log");
export const REGISTRY = path.join(KIT, "hand", "do.json");
const FOUNDRY = "mcp__foundry-mcp__";
// what no line does, whatever do.json says (do_lines.py NEVER_OPS, PLACING, LOOKUPS)
const NEVER_OPS = new Set(["remove", "clear", "forget", "reset", "delete", "rebuild"]);
const SHEET = /^status\.(fortune|fate|resolve|resilience|corruption)\.value$/;

export function registry() {
  try { return JSON.parse(fs.readFileSync(REGISTRY, "utf8")).macros ?? {}; } catch { return {}; }
}

// A tool call -> { covered, form } : form is the line that would make it ("condition", "macro DM Helper accounts add"...)
// or why it stays a call. Built-in tools (Read, Edit...) are never covered (Build 2 is about the records).
export function classify(call, reg = registry()) {
  const name = String(call?.name ?? "");
  const input = call?.input ?? {};
  if (!name.startsWith(FOUNDRY)) return { covered: false, form: name || "?" };
  const tool = name.slice(FOUNDRY.length);
  if (tool === "toggle-token-condition") {
    const c = String(input.conditionId ?? input.condition ?? "").toLowerCase();
    return c === "dead" ? { covered: false, form: "condition dead (stays the tool)" } : { covered: true, form: "condition" };
  }
  if (tool === "set-door-state") return { covered: true, form: "door" };
  if (tool === "update-token") {
    const keys = Object.keys(input.updates ?? {});
    return keys.length && keys.every((k) => k === "hidden") ? { covered: true, form: input.updates.hidden ? "hide" : "show" }
      : { covered: false, form: `update-token ${keys.join("+") || "?"}` };
  }
  if (tool === "update-canvas-elements") {
    const ups = Array.isArray(input.updates) ? input.updates : [];
    const ok = String(input.elementType ?? "").toLowerCase() === "light" && ups.length
      && ups.every((u) => Object.keys(u?.changes ?? {}).every((k) => k === "hidden"));
    return ok ? { covered: true, form: "light" } : { covered: false, form: `update-canvas-elements ${input.elementType ?? "?"}` };
  }
  if (tool === "manage-actors") {
    const ups = Array.isArray(input.updates) ? input.updates : [];
    if (input.action !== "update" || !ups.length) return { covered: false, form: `manage-actors ${input.action ?? "?"}` };
    const flat = (o, p = "") => Object.entries(o ?? {}).flatMap(([k, v]) =>
      v && typeof v === "object" && !Array.isArray(v) ? flat(v, `${p}${k}.`) : [`${p}${k}`]);
    const keys = ups.flatMap((u) => flat(u?.system ?? {}).concat(Object.keys(u ?? {}).filter((k) => !["id", "system"].includes(k))));
    if (keys.length && keys.every((k) => SHEET.test(k))) return { covered: true, form: "sheet" };
    if (keys.length && keys.every((k) => /^details\.experience\.(total|log)$/.test(k))) return { covered: true, form: "xp" };
    return { covered: false, form: `manage-actors update ${[...new Set(keys)].slice(0, 3).join("+")}` };
  }
  if (tool === "execute-macro") {
    const macro = String(input.macroId ?? input.macroName ?? "");
    const args = input.args ?? {};
    const action = String(args.action ?? "").toLowerCase();
    const op = args.op == null ? null : String(args.op).toLowerCase();
    const label = `macro ${macro} ${action}${op ? ` ${op}` : ""}`.trim();
    const entry = reg[macro]?.[action];
    if (!entry) return { covered: false, form: label };
    if (op && NEVER_OPS.has(op)) return { covered: false, form: label };
    if (entry.ops ? !entry.ops.map((o) => o.toLowerCase()).includes(op) : op) return { covered: false, form: label };
    const given = Object.keys(args).filter((k) => !["action", "op", "space"].includes(k));
    if (entry.keys && given.some((k) => !entry.keys.includes(k))) return { covered: false, form: label };
    if (entry.one_of && !entry.one_of.some((k) => k in args)) return { covered: false, form: label };
    return { covered: true, form: label };
  }
  return { covered: false, form: tool };
}

// The DM's own turns from its transcripts since t (ms): [{t, file, prompt, requests: [{id, usage, calls: [tool_use]}]}].
// A turn starts at a prompt (a user line that is not a tool result) and holds the main conversation's requests only.
export function dmTurns(t = 0, to = Infinity) {
  const root = path.join(os.homedir(), ".claude", "projects");
  const turns = [];
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && isDMProject(d.name)); } catch { return turns; }
  for (const d of dirs) {
    const dir = path.join(root, d.name);
    let files = [];
    try { files = fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) {
      const p = path.join(dir, f);
      try { if (fs.statSync(p).mtimeMs < t) continue; } catch { continue; }
      let text = "";
      try { text = fs.readFileSync(p, "utf8"); } catch { continue; }
      let cur = null;
      const byId = new Map();
      for (const line of text.split(/\r?\n/)) {
        if (!line) continue;
        let e;
        try { e = JSON.parse(line); } catch { continue; }
        if (e.isSidechain) continue;
        const when = Date.parse(e.timestamp ?? "");
        if (e.type === "user") {
          const c = e.message?.content;
          const isResult = Array.isArray(c) && c.some((b) => b?.type === "tool_result");
          if (isResult) continue;
          const s = typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => (b?.type === "text" ? b.text : "")).join("\n") : "";
          cur = { t: when, file: f, prompt: s, requests: [] };
          byId.clear();
          if (when >= t && when <= to) turns.push(cur);
          continue;
        }
        if (e.type !== "assistant" || !cur) continue;
        const id = e.message?.id;
        if (!id) continue;
        let r = byId.get(id);
        if (!r) { r = { id, usage: {}, calls: [], text: "" }; byId.set(id, r); cur.requests.push(r); }
        const u = e.message?.usage ?? {};
        for (const k of ["input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens", "output_tokens"]) {
          r.usage[k] = Math.max(r.usage[k] ?? 0, Number(u[k] ?? 0));
        }
        for (const b of Array.isArray(e.message?.content) ? e.message.content : []) {
          if (b?.type === "tool_use" && !r.calls.some((x) => x.id === b.id)) r.calls.push(b);
          if (b?.type === "text") r.text += b.text;
        }
      }
    }
  }
  return turns.sort((a, b) => a.t - b.t);
}

export const tokensOf = (u) => (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
  + (u.output_tokens ?? 0);

// do.log's lines since t (seconds), newest last
export function doLog(t = 0) {
  let text = "";
  try { text = fs.readFileSync(DO_LOG, "utf8"); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((r) => r && typeof r.t === "number" && r.t >= t);
}
