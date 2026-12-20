// World cards Build 3 (matching by meaning; issue #114, brief project-files/briefs/world-cards.md, decision 12): the PC
// step's install. Dustin's "recc" to decision 12 (2026-12-17) is his yes for it. Run from the clone's top folder:
//   node dm-kit/build-test/world-cards/install-meaning.mjs
// 1. pip installs fastembed into the bridge's Python (check-config.json "python"), pinned at 0.9.1: the last release for
//    Python 3.10 when this was built, and the one the cloud tests ran. It says which packages pip added or changed.
// 2. The model, BAAI/bge-small-en-v1.5 (fastembed's ONNX copy, from Hugging Face), downloads into
//    Malus DM\local-model\embed\ (git-ignored, on J:). The bridge only ever loads it from there and never downloads.
// Safe to run again: pip and the download skip what is there. Prints PASS / FAIL / INFO lines; exits 1 on a failure.
// Then restart the bridge (node dm-kit/build-test/resume-rule/restart-bridge.mjs): its matcher loads the model in the
// background, and test-world-cards-b3.mjs is the real test.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { KIT, PANEL, pass, fail, info, check, done } from "../fresh-conversation/lib.mjs";

const PIN = "fastembed==0.9.1";
const PY = (() => { try { return JSON.parse(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8")).python; } catch { return null; } })();
const MODEL_DIR = path.join(KIT, "local-model", "embed");
const run = (args, timeoutMs = 60000) => {
  const r = spawnSync(PY, args, { encoding: "utf8", timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return { code: r.status, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim(), error: r.error ? String(r.error.message ?? r.error) : null };
};
const freeze = () => new Map(run(["-m", "pip", "freeze"]).out.split(/\r?\n/).filter((l) => l.includes("==")).map((l) => l.split("==")));

if (!PY || !fs.existsSync(PY)) { fail("0. the bridge's Python (check-config.json \"python\") is there", PY); done(); }
const ver = run(["-c", "import sys; print('%d.%d.%d' % sys.version_info[:3])"]);
check(ver.code === 0, `0. the bridge's Python answers: ${PY} (${ver.out})`, ver);
const pip = run(["-m", "pip", "--version"]);
if (pip.code !== 0) { fail("0. pip is in the bridge's Python", pip.err || pip.error); done(); }
pass(`0. pip is there (${pip.out.split(" from ")[0]})`);

// ---------- 1. fastembed ----------
const before = freeze();
info(`1. pip install ${PIN} (a few minutes the first time)`);
const inst = run(["-m", "pip", "install", "--disable-pip-version-check", PIN], 20 * 60000);
if (inst.code !== 0) {
  fail(`1. pip installed ${PIN}`, (inst.err || inst.error || inst.out).split(/\r?\n/).slice(-15).join("\n"));
  done();
}
const after = freeze();
const changed = [...after].filter(([k, v]) => before.get(k) !== v).map(([k, v]) => (before.has(k) ? `${k} ${before.get(k)} -> ${v}` : `${k} ${v} (new)`));
pass(`1. ${PIN} is installed in the bridge's Python`);
info(`1. what pip added or changed: ${changed.length ? changed.join(", ") : "nothing (it was there already)"}`);
const imp = run(["-c", "import fastembed, onnxruntime; print(fastembed.__version__, onnxruntime.__version__)"], 120000);
check(imp.code === 0 && imp.out.startsWith("0.9.1"), `1. fastembed and ONNX Runtime import (${imp.out})`, imp.err || imp.error);

// ---------- 2. the model ----------
info(`2. downloading the model into ${MODEL_DIR}`);
const dl = run([path.join(PANEL, "meaning.py"), "--install"], 20 * 60000);
let got = null;
try { got = JSON.parse(dl.out.split(/\r?\n/).filter((l) => l.startsWith("{")).pop()); } catch {}
if (dl.code !== 0 || !got?.ok) {
  fail("2. the model downloaded and embedded a test line", (dl.err || dl.error || dl.out).split(/\r?\n/).slice(-15).join("\n"));
  done();
}
check(got.dim === 384, `2. ${got.model} is in ${got.dir}: ${got.mb} MB, ${got.dim} numbers a line, ${got.seconds} s`, got);
check(path.resolve(got.dir) === path.resolve(MODEL_DIR), "2. it is in Malus DM\\local-model\\embed\\ (git-ignored)", got.dir);
info("next: node dm-kit/build-test/resume-rule/restart-bridge.mjs, then node dm-kit/build-test/world-cards/test-world-cards-b3.mjs");
done();
