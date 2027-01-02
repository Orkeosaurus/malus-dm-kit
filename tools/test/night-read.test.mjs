// How a practice fight night's records are read (dm-kit/build-test/guide-room/night-read.mjs, #235).
import { test } from "node:test";
import assert from "node:assert/strict";
import { errorText, whenAllCame } from "../../dm-kit/build-test/guide-room/night-read.mjs";

const turn = (session, ...parts) => ({ session, parts_brought: parts });

test("the fight's parts may come on two turns of one conversation, a round counter's before the fight", () => {
  const P = ["a.md", "b.md", "c.md"], whole = turn("s1", "a.md", { file: "b.md" }, "x.md");
  assert.deepEqual(whenAllCame([turn("s1", "c.md"), whole, turn("s1", "a.md")], P), [whole]);
  assert.deepEqual(whenAllCame([turn("s1", "c.md"), turn("s2", "a.md", "b.md")], P), [], "two conversations");
  const again = turn("s2", "a.md", "b.md", "c.md");
  assert.deepEqual(whenAllCame([turn("s1", "c.md"), whole, again], P), [whole, again]);
  assert.deepEqual(whenAllCame(undefined, P), []);
});

test("an error is told with its time and enough of its words", () => {
  const long = `TypeError: x | ${"at somewhere | ".repeat(100)}`;
  const s = errorText([long, { n: 2, at: new Date(2027, 0, 2, 8, 5, 39).getTime() }]);
  assert.ok(s.startsWith("08:05:39, 2x TypeError: x | at somewhere"), s);
  assert.ok(s.length > 800 && s.length < 950);
  assert.equal(errorText(["e", { n: 1 }]), "1x e");
});
