// The reading of the Foundry MCP server's log (dm-kit/build-test/fight-slips/link-heartbeat.mjs, issue #173 part 5): which
// window's link dropped, and after how long. The lines are those of the practice night of 2026-12-29.
import { test } from "node:test";
import assert from "node:assert/strict";
import { linksOf } from "../../dm-kit/build-test/fight-slips/link-heartbeat.mjs";

const LOG = `2026-12-30T04:28:50.251Z INFO [backend] Foundry disconnected (websocket ::1 from http://localhost:30000) {"connection":"conn-7"}
2026-12-30T04:28:50.252Z INFO [backend] conn-1 takes over as the module
2026-12-30T04:28:52.297Z INFO [backend] Foundry connected (websocket ::1 from http://localhost:30000) {"connection":"conn-8"}
2026-12-30T04:28:52.298Z INFO [backend] conn-1 is now on standby, conn-8 is the module
2026-12-30T04:28:52.318Z INFO [backend] Module introduced itself {"connection":"conn-8","protocol":2,"worldId":"malus","userName":"Gamemaster"}
2026-12-30T04:59:49.282Z INFO [backend] Foundry disconnected (websocket ::1 from http://localhost:30000) {"connection":"conn-8"}
2026-12-30T04:59:51.281Z INFO [backend] Foundry connected (websocket ::1 from http://localhost:30000) {"connection":"conn-9"}
2026-12-30T04:59:51.282Z INFO [backend] Module introduced itself {"connection":"conn-9","protocol":2,"userName":"Claude"}
no line of a log`;

test("each link: whose window, when it opened and when it dropped", () => {
  const [a, b, ...more] = linksOf(LOG);
  assert.deepEqual(more, [], "a drop whose opening is not in the log is no link");
  assert.deepEqual([a.conn, a.user, (a.down - a.up) / 1000], ["conn-8", "Gamemaster", 1856.985]);
  assert.deepEqual([b.conn, b.user, b.down], ["conn-9", "Claude", null], "it still stands");
});

test("the server started again: the same number is a new link", () => {
  const up = (t, u) => `2026-12-30T0${t}:00:00.000Z INFO [backend] Foundry connected (x) {"connection":"conn-1"}\n2026-12-30T0${t}:00:01.000Z INFO [backend] Module introduced itself {"connection":"conn-1","userName":"${u}"}\n`;
  assert.deepEqual(linksOf(up(1, "Claude") + up(2, "Gamemaster")).map((x) => x.user), ["Claude", "Gamemaster"]);
});
