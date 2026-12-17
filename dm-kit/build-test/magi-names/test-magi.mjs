// The MAGI names, Build 1 (spec #112, brief project-files/briefs/magi-names.md, "How to check it worked"): the PC step.
// Run from the clone's top folder with the DM bridge up and no player in the game, after the push is in:
//   node dm-kit/build-test/magi-names/test-magi.mjs
// It runs Check Malus once (python dm-kit/panel/check_malus.py --once --no-voice: no spoken line; one table-hand test
// call, as every Check Malus does) and the usage report on the real usage.jsonl, and reads what they wrote. It changes
// nothing in Foundry or the world and makes no DM turn. Checks:
//   1 the page's first row is MAGI, and it reads MELCHIOR 1 ready, or off (with Balthasar standing in while its
//     switches are on), BALTHASAR 2 and CASPER 3 ready (each "trouble" or "off" is a FAIL with the rows behind it);
//   2 each AI row on the page has its mind's name in front, and no other row has one;
//   3 check-last.json (the DM reads it at a session's start) has no MAGI row and no mind's name, and the same rows;
//   4 the page's headline counts the rows, not the MAGI row again;
//   5 the usage report names the minds (a MAGI line, "By mind", the Melchior line), and its by-mind dollars plus the
//     practice line add up to the night's total; 5c (the slips fix, 12-17) Check Malus's own test call to the table
//     hand, just made, is on a "Check Malus:" line of its own, not in the campaign.
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed. GENERIC: it knows no campaign, PC or player.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { KIT, PANEL, pass, fail, info, check, done, get } from "../fresh-conversation/lib.mjs";

const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return null; } };
const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };
const PY = json(path.join(PANEL, "check-config.json"))?.python ?? "python";
const PY_ENV = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" };
const MINDS = { local: "Melchior 1", hand: "Balthasar 2", gate: "Balthasar 2", rules: "Balthasar 2", rolls: "Balthasar 2",
                fight: "Balthasar 2", claude: "Casper 3" };
const NAMES = /Melchior|Balthasar|Casper|MAGI/;
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
  .replace(/&amp;/g, "&");

// ---------- 0. the bridge is up ----------
try {
  await get("/health");
  pass("0. the DM bridge answers");
} catch (e) {
  fail("0. the DM bridge answers (start it first: Check Malus reads it)", String(e?.message ?? e));
  done();
}

// ---------- Check Malus, once ----------
const t0 = Date.now();
const run = spawnSync(PY, [path.join(PANEL, "check_malus.py"), "--once", "--no-voice"],
                      { cwd: PANEL, encoding: "utf8", env: PY_ENV, timeout: 5 * 60000 });
info(`check_malus.py --once --no-voice: exit ${run.status} in ${((Date.now() - t0) / 1000).toFixed(0)} s`
     + (run.stderr?.trim() ? `; stderr: ${run.stderr.trim().slice(0, 400)}` : ""));
const page = read(path.join(PANEL, "logs", "check-report.html"));
const last = json(path.join(PANEL, "logs", "check-last.json"));
if (!page || !last || !last.t || Date.now() / 1000 - last.t > 600) {
  fail("Check Malus wrote its page and check-last.json just now", { page: !!page, lastT: last?.t ?? null });
  done();
}
const rows = [...page.matchAll(/<div class="row (\w+)"><div class="mark">.*?<\/div><div class="body"><div class="name">(.*?)<\/div><div class="detail">(.*?)<\/div>/g)]
  .map(([, state, name, detail]) => ({ state, name: unescape(name), detail: unescape(detail) }));
const byId = Object.fromEntries((last.results || []).map((r) => [r.id, r]));

// ---------- 1. the MAGI row ----------
const magi = rows[0];
check(magi?.name === "MAGI", "1a. the page's first row is MAGI", rows[0]);
if (magi?.name === "MAGI") {
  info(`MAGI row (${magi.state}): ${magi.detail}`);
  const why = (ids) => ids.filter((k) => byId[k]).map((k) => `${byId[k].name} [${byId[k].state}]: ${byId[k].detail}`);
  const local = byId.local?.state;
  const mel = /^MELCHIOR 1 (ready|off: Balthasar standing in|off) · /.exec(magi.detail)?.[1];
  check(local === "ok" ? mel === "ready" : mel?.startsWith("off"),
        `1b. MELCHIOR 1 ${local === "ok" ? "ready (the local model runs)" : "off (the local model is not running)"}: ${mel}`,
        why(["local"]));
  if (mel === "off") info("Melchior off with no stand-in: the table hand's stand-in or the Scribe is switched off, or the hand is in trouble");
  check(/BALTHASAR 2 ready/.test(magi.detail), "1c. BALTHASAR 2 ready", why(["hand", "gate", "rules", "rolls", "fight", "bridge"]));
  check(/CASPER 3 ready/.test(magi.detail), "1d. CASPER 3 ready", why(["claude", "bridge"]));
}

// ---------- 2. the minds' names on the AI rows ----------
const ids = Object.keys(byId);
const pageRows = rows.slice(1);
const named = [], wrong = [];
pageRows.forEach((r, i) => {
  const id = ids[i], mind = MINDS[id];
  const want = mind ? `${mind}: ${byId[id]?.name}` : byId[id]?.name;
  if (r.name !== want) wrong.push({ id, page: r.name, want });
  else if (mind) named.push(r.name);
});
check(pageRows.length === ids.length && !wrong.length, `2. each AI row has its mind's name in front (${named.join("; ")}), the rest none`,
      { rows: pageRows.length, ids: ids.length, wrong });

// ---------- 3. check-last.json keeps no names ----------
check(!("magi" in byId) && !NAMES.test(JSON.stringify(last.results)),
      "3. check-last.json has no MAGI row and no mind's name (what the DM reads at a session's start)",
      (last.results || []).filter((r) => NAMES.test(JSON.stringify(r))).map((r) => r.id));

// ---------- 4. the headline counts the rows once ----------
const states = (last.results || []).map((r) => (r.state === "wait" ? "fail" : r.state));
const nFail = states.filter((s) => s === "fail").length, nWarn = states.filter((s) => s === "warn").length;
const want = nFail ? `${nFail} thing${nFail > 1 ? "s" : ""} need${nFail > 1 ? "" : "s"} fixing`
  : nWarn ? `Ready to play, with ${nWarn} thing${nWarn > 1 ? "s" : ""} to look at` : "Ready to play";
const h1 = unescape(/<h1 class="\w+">(.*?)<\/h1>/.exec(page)?.[1] ?? "");
check(h1 === want, `4. the headline counts the rows, not the MAGI row again: "${h1}"`, { want });
for (const r of last.results || []) if (r.state === "fail" || r.state === "warn") info(`${r.state}: ${r.name}: ${r.detail}`);

// ---------- 5. the usage report ----------
const rep = spawnSync(PY, [path.join(PANEL, "usage_report.py")], { cwd: PANEL, encoding: "utf8", env: PY_ENV, timeout: 120000 });
const out = rep.stdout ?? "";
if (rep.status !== 0) fail("5. usage_report.py ran", (rep.stderr || "").slice(-600));
const lines = out.split(/\r?\n/);
info(lines[0] ?? "");
for (const l of lines.filter((l) => /^\S.*: \d+ turns|^Check Malus:|MAGI:|^By mind|^Melchior 1|^Outside the MAGI|^Night total/.test(l))) info(`  ${l.trim()}`);
const byMind = lines.find((l) => l.startsWith("By mind, API-equivalent: "));
check(lines.some((l) => l.trim().startsWith("MAGI: ")) && !!byMind && lines.some((l) => l.startsWith("Melchior 1 (local model): runs on the PC")),
      "5a. the report names the minds: a MAGI line, By mind, the Melchior line", out.slice(0, 1500));
if (byMind) {
  const dollars = (s) => [...(s || "").matchAll(/\$(\d+\.\d\d)/g)].reduce((a, m) => a + Number(m[1]), 0);
  const parts = dollars(byMind) + dollars(lines.find((l) => l.startsWith("Outside the MAGI: ")));
  const total = Number(/\$(\d+\.\d\d)/.exec(lines.find((l) => l.startsWith("Night total")) ?? "")?.[1]);
  check(Math.abs(parts - total) <= 0.03, `5b. by mind plus practice adds up to the night's total ($${parts.toFixed(2)} of $${total.toFixed(2)})`,
        { byMind, total });
}
check(lines.some((l) => l.startsWith("Check Malus: ") && / test call\(s\) to the table hand, /.test(l)),
      "5c. Check Malus's own table-hand test call is on its own \"Check Malus:\" line, not counted as campaign play",
      out.slice(0, 1500));
done();
