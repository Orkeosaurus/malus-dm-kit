// The guide's look-ups on a helper's answer (guide look-ups #89, Build 2; brief project-files/briefs/guide-lookups.md,
// "Tied to a tool"). The DM Helper's and the Scene Maker's loader macros pass their answer through withLookUp: it asks
// the bridge (GET /part) for the guide's part tied to that action and, when there is one, adds it under the answer.
// The bridge answers only for a call it saw the DM itself make this turn, once a conversation, so a Do line, a helper
// of ours or a test that runs the same action gets its answer as it was. Any failure leaves the answer as it was.
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
// Loaded by the loaders with import("/modules/malus-narrator/lookups.js"); nothing here runs on its own.

export const BRIDGE = "http://127.0.0.1:30777";

// "campaign" or "tutorial" (the bridge's names): args.space first, else the active scene, as the DM Helper decides
export function modeOf(args, g = globalThis.game) {
  const space = String(args?.space ?? "").toLowerCase();
  if (space === "sandbox") return "tutorial";
  if (space === "campaign") return "campaign";
  return g?.scenes?.active?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign";
}

export async function withLookUp(macro, args, answer, { fetchFn = globalThis.fetch, g = globalThis.game, ms = 2000 } = {}) {
  if (typeof answer !== "string" || !answer) return answer;
  const action = String(args?.action ?? "").trim().toLowerCase();
  if (!action || typeof fetchFn !== "function") return answer;
  const q = new URLSearchParams({ mode: modeOf(args, g), macro, action, op: String(args?.op ?? "").trim().toLowerCase() });
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetchFn(`${BRIDGE}/part?${q}`, { signal: ctl.signal, cache: "no-store" });
    if (!r?.ok) return answer;
    const j = await r.json();
    return j?.text ? `${answer}\n\n${j.text}` : answer;
  } catch (e) {
    return answer;                    // no bridge, no answer in time: the answer as it was
  } finally { clearTimeout(t); }
}
