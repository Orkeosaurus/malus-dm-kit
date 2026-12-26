// Tests for malus-narrator/dm-stopped.js (issue #137, brief project-files/briefs/dm-stopped.md): the bridge's "the DM has
// stopped" as one chat line and as the panel's status line, each in the reader's own local time.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

process.env.TZ = "America/New_York";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const load = (f) => import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href);
const D = await load("dm-stopped.js"), S = await load("story.js"), T = await load("typing.js"), P = await load("private.js");

const at = (...ymdhms) => new Date(...ymdhms).getTime() / 1000;
const NOW = at(2026, 11, 25, 20, 10), BACK = at(2026, 11, 25, 20, 55);
// as bridge_stopped.py writes it in the history
const LIMIT = { role: "error", t: NOW, clip: "stop-20261225-201000",
  text: "The DM has stopped: the Claude plan it runs on has reached its 5-hour limit. It should be back at 1:55 AM.",
  stop: { kind: "limit", until: BACK, say: "The DM has stopped: the Claude plan it runs on has reached its 5-hour limit. It should be back {when}. The last line said to it got no answer, so say it again then." } };
const SERVERS = { role: "error", t: NOW, clip: "stop-20261225-201500", text: "The DM couldn't answer: Claude's own servers.",
  stop: { kind: "servers", until: null, say: "The DM couldn't answer: Claude's own servers. Say your last line again then." } };

test("the time it is back, on the reader's own clock, as the bridge words it (test_dm_stopped.py has the same cases)", () => {
  for (const [until, told] of [[BACK, "at 8:55 PM"], [BACK - 12, "at 8:55 PM"], [NOW + 5 * 3600, "tomorrow at 1:10 AM"],
    [at(2026, 11, 29, 19), "Tuesday at 7:00 PM"], [NOW + 8 * 86400, "January 2 at 8:10 PM"], [at(2026, 11, 26, 0), "tomorrow at 12:00 AM"]])
    assert.equal(D.when(until, NOW), told);
});

test("the chat line comes from Table help, once, and never goes back to the DM or to a voice", () => {
  const m = D.stopMessage(LIMIT, "tutorial");
  assert.equal(m.speaker.alias, "Table help");
  assert.match(m.content, /has reached its 5-hour limit\. It should be back <span class="mdm-when">at 8:55 PM<\/span>\. The last line/);
  assert.deepEqual(m.flags.world.malusDM, { kind: "stopped", mode: "tutorial", clip: LIMIT.clip, until: BACK, t: NOW });
  assert.ok(!m.whisper, "for everyone");
  const plain = D.stopMessage(SERVERS, "campaign").content;
  assert.match(plain, /Claude's own servers|Claude&#39;s own servers/);
  assert.ok(!plain.includes("mdm-when") && !plain.includes("null"));
});

test("what Claude Code said is shown as text, never as page code", () => {
  const e = { ...SERVERS, stop: { kind: "other", until: null, say: 'The DM couldn\'t answer (Claude Code said: "<img src=x>").' } };
  assert.ok(!D.stopMessage(e, "campaign").content.includes("<img"));
});

test("the table's window posts it in its place among the replies, once, and an old one never after a reload", () => {
  const h = [{ role: "player", text: "I open the door", t: NOW }, { role: "dm", clip: "dm-1", t: NOW }, { role: "error", text: "no name on a whisper", t: NOW }, LIMIT,
    { ...LIMIT, clip: undefined, t: NOW + 5 }];
  assert.deepEqual(S.toPost(P.forViewer(h, null), 0, new Set(), NOW + 1).map((x) => x.index), [1, 3]);
  assert.deepEqual(S.toPost(h, 0, new Set(["dm-1", LIMIT.clip]), NOW + 1), []);
  assert.deepEqual(S.toPost([LIMIT], 0, new Set(), NOW + 900), [], "the status line has it by then");
});

test("another reader's window puts its own time in the line", () => {
  const span = { textContent: "at 1:55 AM" };
  const el = { querySelector: (q) => (q === ".mdm-when" ? span : null) };
  D.localTime({ flags: { world: { malusDM: { kind: "stopped", until: BACK, t: NOW } } } }, el);
  assert.equal(span.textContent, "at 8:55 PM");
  D.localTime({ flags: { world: { malusDM: { kind: "story" } } } }, el);
  D.localTime({}, null);
});

test("the status line: stopped, back when, and once that time has passed", () => {
  const stopped = { kind: "limit", until: BACK, strip: "The DM has stopped. Back {when}." };
  const line = (st, now) => T.statusLine(st, "uS", now);
  assert.deepEqual(line({ busy: false, stopped }, NOW), { text: "The DM has stopped. Back at 8:55 PM.", busy: false, err: true });
  assert.equal(line({ busy: false, stopped }, BACK + 1).text, "The DM should be back. Say your last line again.");
  assert.equal(line({ busy: false, stopped: { kind: "signin", until: null, strip: "The DM has stopped: Claude is signed out." } }, NOW).text,
    "The DM has stopped: Claude is signed out.");
  assert.deepEqual(line({ busy: true, status: "having trouble reaching Claude", stopped }, NOW), { text: "The DM is having trouble reaching Claude…", busy: true });
  assert.deepEqual(line({ busy: false, stopped: null }, NOW), { text: "Your move.", busy: false });
});

test("the panel's log has the reader's own time too", () => {
  assert.match(D.logText(LIMIT), /It should be back at 8:55 PM\./);
  assert.equal(D.logText({ role: "error", text: "The DM wrote a whisper without a name." }), "The DM wrote a whisper without a name.");
});
