// Tests for the pair lister of the branching timeline (tools/timeline/list-pairs.mjs, #45, thread "Build the branching
// timeline"). Brief: project-files/briefs/branching-timeline.md, "Design" section 5, step 1. Made-up records only.
// Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { pairs, pairLine } from "../timeline/list-pairs.mjs";

const ev = (id, when, more = {}) => ({ id, when, where: { sky: true }, src: [{ book: "Made-up Book", ref: "p. 1", tier: 1 }], ...more });
const P = [{ id: "p-lord", name: "Grimbold the made-up", aliases: ["Grimbold"] }, { id: "p-axe", name: "The Axe" }];
const data = (events) => ({ events, pillars: P, calendar: { months: [{ name: "First", days: 200 }, { name: "Second", days: 200 }] }, miles_per_px: 1, places: { Mill: { at: [100, 100] }, Ford: { at: [120, 100] }, Port: { at: [900, 900] } },
  regions: { "The March": { at: [100, 100], miles: 40 } }, far: {} });
const list = (events, opts = { from: 2512 }) => pairs(data(events), opts).map((p) => `${p.id} ${p.on} ${p.shares.join("+")}`);

test("an event is paired with the earlier ones that share a name, a pillar, a place or a region within five years", () => {
  assert.deepEqual(list([
    ev("e-name", { y: 2510 }, { names: ["The Black Rider"] }), ev("e-pillar", { y: 2511 }, { ends: ["p-axe"] }), ev("e-place", { y: 2511 }, { where: { name: "Mill" } }),
    ev("e-region", { y: 2511 }, { where: { region: "The March", name: "a farm" } }), ev("e-nothing", { y: 2511 }, { where: { name: "Port" }, names: ["Someone"] }),
    ev("e-old", { y: 2508 }, { names: ["Black Rider"] }), ev("e-long", { y: 2500, y2: 2509 }, { names: ["Black Rider"] }), ev("e-after", { y: 2515 }, { names: ["Another"] }),
    ev("e-b", { y: 2514 }, { names: ["black rider"], needs: ["p-axe"], where: { name: "Mill" } }),
  ]), ["e-b e-long name", "e-b e-name name", "e-b e-pillar pillar", "e-b e-place place", "e-b e-region region"]);
});

test("a place lies in a region it is within the miles of; two places of one region share it", () => {
  assert.deepEqual(list([ev("e-a", { y: 2512 }, { where: { name: "Mill" } }), ev("e-b", { y: 2513 }, { where: { name: "Ford" } }), ev("e-c", { y: 2513 }, { where: { name: "Port" } })]), ["e-b e-a region"]);
});

test("a pillar an event names, without needing it, is a pair; one it needs, ends or already leans on is not", () => {
  assert.deepEqual(list([ev("e-a", { y: 2513 }, { names: ["Grimbold"] })]), ["e-a p-lord pillar"]);
  assert.deepEqual(list([ev("e-a", { y: 2513 }, { names: ["Grimbold"], needs: ["p-lord"] }), ev("e-b", { y: 2533 }, { names: ["Grimbold"], ends: ["p-lord"] }),
    ev("e-c", { y: 2543 }, { names: ["Grimbold"], leans: [{ on: "p-lord" }] })]), []);
});

test("left out: what is strictly needed, at any distance; an adventure's own events; what comes later; events before the start that are off the chain", () => {
  const rider = { names: ["Rider"] };
  assert.deepEqual(list([ev("e-a", { y: 2512 }, rider), ev("e-b", { y: 2513 }, { ...rider, needs: ["e-a"] }), ev("e-c", { y: 2514 }, { ...rider, any: ["e-b"] })]), []);
  assert.deepEqual(list([ev("e-a", { y: 2512 }, { ...rider, adventure: "A Made-up Adventure" }), ev("e-b", { y: 2513 }, rider), ev("e-c", { y: 2514 }, { ...rider, adventure: "Another" })]), []);
  assert.deepEqual(list([ev("e-a", { y: 2509 }, rider), ev("e-b", { y: 2510 }, rider)]), []);
  assert.deepEqual(list([ev("e-a", { y: 2509 }, rider), ev("e-b", { y: 2510 }, { ...rider, needs: ["p-axe"] })]), ["e-b e-a name"], "but one on the chain is looked at");
  // two in one year with no closer date: paired one way only, the later by the books' own order
  assert.deepEqual(list([ev("e-a", { y: 2513 }, { ...rider, order: 5 }), ev("e-b", { y: 2513 }, { ...rider, order: 2 })]), ["e-a e-b name"]);
});

test("a line gives ids, what they share and where to read, and no word of what happens", () => {
  const d = data([ev("e-a", { y: 2512 }, { names: ["Rider"], what: "SECRET", say: "SECRET" }), ev("e-b", { y: 2513 }, { names: ["Rider"], what: "SECRET", src: [{ book: "Other Book", ref: "p. 7", tier: 2 }, { book: "Third", ref: "line 9", tier: 2 }] })]);
  assert.equal(pairLine(pairs(d, { from: 2512 })[0]), "e-b | e-a | name | Other Book p. 7; Third line 9 | Made-up Book p. 1");
});
