// The two scheduled tasks and what they start fit together (tools/pc-setup, brief no-windows-stops.md). Windows runs them
// only in the PC step.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const TOOLS = path.resolve(import.meta.dirname, "..");
const setup = path.join(TOOLS, "pc-setup");
const task = (f) => readFileSync(path.join(setup, f)).toString("utf16le").replace(/^\ufeff/, "");

test("each task runs a hidden starter that is in tools/", () => {
  const files = readdirSync(setup).filter((f) => f.endsWith(".xml"));
  assert.equal(files.length, 2);
  for (const f of files) {
    const vbs = /<Command>wscript\.exe<\/Command>\s*<Arguments>"C:\\Users\\daldr\\repos\\malus-dm-kit\\tools\\([\w-]+\.vbs)"</.exec(task(f))?.[1];
    assert.ok(vbs && existsSync(path.join(TOOLS, vbs)), `${f}: ${vbs}`);
  }
});

test("the sign-in task starts at this user's sign-in only, once, and runs what logs Claude in", () => {
  const x = task("malus-sign-in-start.xml");
  const id = /<Principal id="Author">\s*<UserId>([^<]+)</.exec(x)[1];
  assert.match(x, new RegExp(`<LogonTrigger>\\s*<Enabled>true</Enabled>\\s*<UserId>${id}</UserId>`));
  assert.doesNotMatch(x, /<Repetition>|<TimeTrigger>/);
  const vbs = readFileSync(path.join(TOOLS, "sign-in-start.vbs"), "utf8");
  assert.match(vbs, /\\start-foundry\.mjs/);
  // Its log says when it started and how node ended, and adds to that line instead of emptying the file (issue #149).
  assert.match(vbs, /WriteLine Now/);
  assert.match(vbs, /start-foundry\.mjs"" --check >> .*echo node ended, code !errorlevel! >> /);   // --check: Check Malus at its end
  assert.doesNotMatch(vbs, /[^>]> """ & logs/);
  assert.ok(existsSync(path.join(TOOLS, "start-foundry.mjs")));
});
