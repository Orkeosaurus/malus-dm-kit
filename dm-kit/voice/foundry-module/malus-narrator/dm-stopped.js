// Malus Narrator: the DM has stopped (issue #137, brief project-files/briefs/dm-stopped.md). When a turn of the DM's ends
// with no answer, the bridge (panel\bridge_stopped.py) says why and when it is back. Here that becomes:
//   - one line in chat for everyone, from "Table help": the table's window posts it with the replies (chat-story.js);
//   - the panel's status line, in place of "Your move." (typing.js statusLine), until the DM answers again;
//   - the entry in the panel's log (panel.js).
// The bridge's words leave the time open, {when}: each window puts its own local time there.
// Pure but for localTime; tests: tools/test/dm-stopped.test.mjs. Campaign-neutral.
import { helpMessage } from "./hand.js";

const DAY = 86400000;
const noon = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime();

// A time to come on this computer's clock, as the end of a sentence: "at 8:55 PM", "tomorrow at 2:10 AM", "Tuesday at
// 7:00 PM". Rounded up to the minute. until, now: seconds. (panel\dm_stopped.py when() has the same words.)
export function when(until, now) {
  const t = new Date(Math.ceil(until / 60) * 60000);
  const at = `at ${t.getHours() % 12 || 12}:${String(t.getMinutes()).padStart(2, "0")} ${t.getHours() < 12 ? "AM" : "PM"}`;
  const days = Math.round((noon(t) - noon(new Date(now * 1000))) / DAY);
  if (days < 1) return at;
  if (days === 1) return `tomorrow ${at}`;
  const name = (opts) => t.toLocaleDateString("en-US", opts);
  return `${days < 7 ? name({ weekday: "long" }) : name({ month: "long", day: "numeric" })} ${at}`;
}

const fill = (text, until, now) => (until ? text.replace("{when}", when(until, now)) : text);

// The chat line for a history entry the bridge marked `stop`, as data for ChatMessage.create. Its flag keeps it from the DM
// (panel.js forwards no message with one) and, by its clip, from being posted twice (chat-story.js).
export function stopMessage(entry, mode) {
  const { say, until } = entry.stop;
  const m = helpMessage(say);
  if (until) m.content = m.content.replace("{when}", `<span class="mdm-when">${when(until, entry.t)}</span>`);
  m.flags = { world: { malusDM: { kind: "stopped", mode, clip: entry.clip, until, t: entry.t } } };
  return m;
}

// The line as this window shows it: the time by its own clock (the table's window wrote its own).
export function localTime(msg, el) {
  const f = msg?.flags?.world?.malusDM;
  if (f?.kind !== "stopped" || !f.until) return;
  const span = (el?.querySelector ? el : el?.[0])?.querySelector?.(".mdm-when");
  if (span) span.textContent = when(f.until, f.t);
}

// The status line for GET /state's "stopped".
export function stripLine(stopped, now) {
  if (stopped.until && now >= stopped.until) return "The DM should be back. Say your last line again.";
  return fill(stopped.strip, stopped.until, now);
}

// An error entry's text in the panel's log.
export const logText = (e) => (e.stop ? fill(e.stop.say, e.stop.until, e.t) : e.text);
