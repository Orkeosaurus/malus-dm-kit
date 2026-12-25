// Tests for who is typing a line for the table (malus-narrator/typing.js; brief project-files/briefs/gather-table.md
// section 1, issue #57): when "on" and "off" are sent for keystrokes, sends, an emptied box, Private mode and the
// skipped chat commands. A faked clock; the listeners on a fake page.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const T = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/typing.js")).href);

function typer() {
  const t = { now: 0 }, sent = [];
  const ty = new T.Typer((on) => sent.push([t.now, on]), () => t.now);
  return { ty, t, sent };
}

test("a line for the table: two characters, not Private, not a skipped chat command", () => {
  assert.equal(T.forTable("h"), false);
  assert.equal(T.forTable("  h "), false);
  assert.equal(T.forTable("hi"), true);
  assert.equal(T.forTable("hi", { quiet: true }), false, "Private, Rules or Bug in the panel");
  assert.equal(T.forTable("/w Riki hi", { box: "panel" }), true, "the panel's box sends every line to the DM");
  for (const skip of ["/w GM psst", "/whisper Riki x", "/gm x", "/r 1d100", "/roll 2d6", "/gmr 1d10", "/br 1d6", "/sr 1d6",
    "/rules can I parry?", "/bug the map is blank", "/map", "/look", "/ready ok", "/macro Foo", "/"]) {
    assert.equal(T.forTable(skip, { box: "chat" }), false, skip);
  }
  for (const say of ["I open the door.", "/ooc brb", "/ic Hello there", "/emote nods", "/me waves", "/OOC loud"]) {
    assert.equal(T.forTable(say, { box: "chat" }), true, say);
  }
});

test("keystrokes: on at once, again every 2 s while they last", () => {
  const { ty, t, sent } = typer();
  ty.key("I", {});
  assert.deepEqual(sent, [], "one character is not typing yet");
  t.now = 100; ty.key("I o", {});
  assert.deepEqual(sent, [[100, true]]);
  t.now = 900; ty.key("I op", {});
  assert.equal(sent.length, 1, "not again inside 2 s");
  t.now = 2100; ty.key("I ope", {});
  assert.deepEqual(sent.at(-1), [2100, true]);
  t.now = 3500; ty.tick();
  t.now = 4100; ty.tick();
  assert.deepEqual(sent.at(-1), [4100, true], "the tick sends it again while the last keystroke is under 4 s old");
});

test("no keystroke for 4 s: no more on; for 6 s: off", () => {
  const { ty, t, sent } = typer();
  t.now = 0; ty.key("hello", {});
  t.now = 4000; ty.tick();
  t.now = 5000; ty.tick();
  assert.deepEqual(sent, [[0, true]], "text left sitting in the box is not typing");
  t.now = 6000; ty.tick();
  assert.deepEqual(sent, [[0, true], [6000, false]]);
  t.now = 9000; ty.tick();
  assert.equal(sent.length, 2, "off once");
});

test("the box emptied, or down to one character: off", () => {
  const { ty, t, sent } = typer();
  ty.key("hello", {});
  t.now = 500; ty.key("", {});
  assert.deepEqual(sent, [[0, true], [500, false]]);
  t.now = 700; ty.key("", {});
  assert.equal(sent.length, 2, "nothing more while not typing");
  t.now = 900; ty.key("ok", {});
  t.now = 1000; ty.key("o", {});
  assert.deepEqual(sent.slice(2), [[900, true], [1000, false]]);
});

test("a sent line needs no off; the next line starts on again", () => {
  const { ty, t, sent } = typer();
  ty.key("I draw my sword", {});
  t.now = 300; ty.sent();
  t.now = 7000; ty.tick();
  assert.deepEqual(sent, [[0, true]], "the bridge hears it from the line itself, so no off races it over the relay");
  t.now = 8000; ty.key("an", {});
  assert.deepEqual(sent.at(-1), [8000, true]);
});

test("Private mode and a skipped chat command: off at once", () => {
  const { ty, t, sent } = typer();
  ty.key("I look", {});
  t.now = 200; ty.key("I look", { quiet: true });
  assert.deepEqual(sent, [[0, true], [200, false]]);
  t.now = 400; ty.key("I look", { quiet: true });
  assert.equal(sent.length, 2);
  t.now = 600; ty.key("hm", { box: "chat" });
  t.now = 700; ty.key("/r", { box: "chat" });
  assert.deepEqual(sent.slice(2), [[600, true], [700, false]]);
});

// ---------- the listeners, on a fake page ----------
function page() {
  const on = {};
  const doc = { addEventListener: (type, fn, capture) => { on[type] = { fn, capture }; } };
  const hooks = { fns: {}, on(name, fn) { this.fns[name] = fn; } };
  const chat = { value: "", closest: (q) => (q.includes("#chat-message") ? chat : null) };
  const other = { value: "", closest: () => null };
  const panelBox = { value: "", fns: {}, addEventListener(type, fn) { this.fns[type] = fn; } };
  const ticks = [];
  const sent = [];
  return { on, doc, hooks, chat, other, panelBox, ticks, sent };
}

test("startTyping: the panel's box, Foundry's chat box, Enter and the chatMessage hook", () => {
  const p = page();
  let quiet = false, may = true;
  const ty = T.startTyping({ send: (on) => p.sent.push(on), panelBox: p.panelBox, quiet: () => quiet, may: () => may,
    doc: p.doc, hooks: p.hooks, every: (fn, ms) => p.ticks.push([fn, ms]) });
  assert.equal(p.on.input.capture, true);
  assert.equal(p.ticks[0][1], 1000);
  p.panelBox.value = "I look"; p.panelBox.fns.input();
  assert.deepEqual(p.sent, [true]);
  quiet = true; p.panelBox.value = "I look around"; p.panelBox.fns.input();
  assert.deepEqual(p.sent, [true, false], "Private, Rules or Bug in the panel");
  quiet = false;
  p.chat.value = "/w Riki hi"; p.on.input.fn({ target: p.chat });
  assert.deepEqual(p.sent, [true, false], "a whisper in the chat box");
  p.chat.value = "Hello"; p.on.input.fn({ target: p.chat });
  assert.deepEqual(p.sent, [true, false, true]);
  p.other.value = "Hello"; p.on.input.fn({ target: p.other });
  assert.equal(p.sent.length, 3, "another input on the page counts for nothing");
  p.on.keydown.fn({ key: "Enter", shiftKey: true, target: p.chat });
  assert.equal(ty.on, true, "Shift+Enter is a new line");
  p.on.keydown.fn({ key: "Enter", shiftKey: false, target: p.chat });
  assert.equal(ty.on, false, "Enter sends the chat line");
  assert.equal(p.sent.length, 3, "and no off goes");
  p.chat.value = "Again"; p.on.input.fn({ target: p.chat });
  assert.equal(p.hooks.fns.chatMessage(), undefined, "the hook never stops the message");
  assert.equal(ty.on, false);
  may = false; p.panelBox.value = "I look"; p.panelBox.fns.input();
  assert.deepEqual(p.sent, [true, false, true, true], "a login with no PC here sends nothing");
});

test("a send that throws never breaks typing", () => {
  const p = page();
  const ty = T.startTyping({ send: () => { throw new Error("no bridge"); }, panelBox: p.panelBox, doc: p.doc, hooks: p.hooks,
    every: () => {} });
  p.panelBox.value = "hi"; p.panelBox.fns.input();
  assert.equal(ty.on, true);
});

test("chatBox finds Foundry's chat box and nothing else", () => {
  const sels = [];
  const fake = { closest: (q) => { sels.push(q); return "box"; } };
  assert.equal(T.chatBox(fake), "box");
  assert.match(sels[0], /#chat-message/);
  assert.equal(T.chatBox(null), null);
  assert.equal(T.chatBox({}), null);
});

test("the waiting line as each login sees it: the one typing sees you, never their own name", () => {
  const w = { line: "waiting for Riki to finish typing", typing: [{ id: "uR", name: "Riki" }] };
  assert.equal(T.waitingLine(w, "uS"), "waiting for Riki to finish typing");
  assert.equal(T.waitingLine(w, "uR"), "waiting for you to finish typing");
  const two = { typing: [{ id: "uR", name: "Riki" }, { id: "uD", name: "Dustin" }] };
  assert.equal(T.waitingLine(two, "uS"), "waiting for Riki and Dustin to finish typing");
  assert.equal(T.waitingLine(two, "uR"), "waiting for you and Dustin to finish typing");
  assert.equal(T.waitingLine({ typing: [...two.typing, { id: "uS", name: "Sable" }] }, "uG"), "waiting for the others to finish typing");
  assert.equal(T.waitingLine({ typing: [] }, "uS"), null, "the grace: nobody named");
  assert.equal(T.waitingLine({ line: "waiting for Riki to finish typing" }, "uR"), "waiting for Riki to finish typing", "an older bridge");
  assert.equal(T.waitingLine(null, "uS"), null);
});

test("the panel's status line: a MAGI vote has its own words, over a busy DM and over an idle one", () => {
  assert.deepEqual(T.statusLine({ busy: true, status: "thinking" }, "uS"), { text: "The DM is thinking…", busy: true });
  assert.deepEqual(T.statusLine({ busy: true, status: "thinking", voting: true }, "uS"), { text: "The MAGI are voting…", busy: true });
  assert.deepEqual(T.statusLine({ busy: false, voting: true }, "uS"), { text: "The MAGI are voting…", busy: true }, "a blow code holds");
  const waiting = { typing: [{ id: "uR", name: "Riki" }] };
  assert.deepEqual(T.statusLine({ busy: false, waiting }, "uR"), { text: "The DM is waiting for you to finish typing…", busy: true });
  assert.deepEqual(T.statusLine({ busy: false, waiting: { typing: [] } }, "uR"), { text: "The DM is thinking…", busy: true });
  assert.deepEqual(T.statusLine({ busy: false, waiting: null, voting: false }, "uR"), { text: "Your move.", busy: false });
});
