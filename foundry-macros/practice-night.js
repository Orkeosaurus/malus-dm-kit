// Practice night (practice players, issue #100 Build 1; brief project-files/briefs/practice-players.md, section 6).
// Starts a practice night in the sandbox: stand-ins on their own practice logins play the sandbox DM until 150 DM
// turns, 07:00 or a real player logging in, and a report is waiting in the morning. Pressed while a night is on, it
// stops it. args: {only: ["owed-fight"], cap: 30} plays chosen scenarios (the PC step's way).
const { api } = await import("/modules/malus-narrator/panel.js");
const a = (typeof scope !== "undefined" && scope?.args) || {};
const st = await api("/practice", { op: "status" }).catch((e) => ({ ok: false, why: String(e?.message ?? e) }));
if (!st?.ok) { ui.notifications.error(`Practice night: the DM bridge does not answer (${st?.why ?? "no answer"})`); return st; }
if (st.state === "on" || st.windows) {
  const r = await api("/practice", { stop: true, why: "stopped by the Practice night button" });
  ui.notifications.info(r?.ok ? "Practice night: stopping. The table is back within a minute." : `Practice night: ${r?.why}`);
  return r;
}
const r = await api("/practice", { start: true, only: a.only, cap: a.cap });
if (r?.ok) ui.notifications.info("Practice night: starting. If nothing happens within a minute, press again to see why.");
else ui.notifications.warn(`Practice night will not start: ${r?.why}`);
if (st.refused?.why && !r?.ok) ui.notifications.warn(`Last time: ${st.refused.why}`);
return r;
