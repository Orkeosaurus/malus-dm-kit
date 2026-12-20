// World cards Build 3 (matching by meaning; issue #114, brief project-files/briefs/world-cards.md, decision 12): the PC
// step's install. Dustin's "recc" to decision 12 (2026-12-17) is his yes for it. Run from the clone's top folder:
//   node dm-kit/build-test/world-cards/install-meaning.mjs
// 1. pip installs fastembed into the bridge's Python (check-config.json "python"), pinned at 0.9.1: the last release for
//    Python 3.10 when this was built, and the one the cloud tests ran. It says which packages pip added or changed.
// 2. The model, BAAI/bge-small-en-v1.5 (fastembed's ONNX copy, from Hugging Face), downloads into
//    Malus DM\local-model\embed\ (git-ignored, on J:). The bridge only ever loads it from there and never downloads.
// Safe to run again: pip and the download skip what is there. Prints PASS / FAIL / INFO lines; exits 1 on a failure.
// Every Python run here starts through Windows (Win32_Process.Create, login-edge.mjs startOutside), never as a child of
// this session: the bridge's Python lives under %LOCALAPPDATA%, which a Remote Control session sees through the Claude
// app's private copy, so a pip install from here would land where the bridge never looks (docs/agents/pc-step.md,
// "Start it through Windows"). Each run's output and exit code go to panel\logs\meaning-install-<stamp>\.
// Then restart the bridge (node dm-kit/build-test/resume-rule/restart-bridge.mjs): its matcher loads the model in the
// background, and test-world-cards-b3.mjs is the real test.
import fs from "node:fs";
import path from "node:path";
import { KIT, PANEL, sleep, pass, fail, info, check, done } from "../fresh-conversation/lib.mjs";
import { startOutside } from "../../panel/login-edge.mjs";

const PIN = "fastembed==0.9.1";
const PY = (() => { try { return JSON.parse(fs.readFileSync(path.join(PANEL, "check-config.json"), "utf8")).python; } catch { return null; } })();
const MODEL_DIR = path.join(KIT, "local-model", "embed");
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const JOBS = path.join(PANEL, "logs", `meaning-install-${STAMP}`);
let jobs = 0;
const q = (x) => `"${String(x).replace(/"/g, '""').replace(/%/g, "%%")}"`;   // quoted for a .cmd file (% doubled)
// {code, out, error}: the bridge's Python with these arguments, started through Windows; its output (stdout and
// stderr together, in `out`) and exit code come back through files in JOBS. code is null when it ran past timeoutMs.
async function run(args, timeoutMs = 120000) {
  fs.mkdirSync(JOBS, { recursive: true });
  const n = ++jobs, log = path.join(JOBS, `${n}.log`), codeFile = path.join(JOBS, `${n}.code`), bat = path.join(JOBS, `${n}.cmd`);
  fs.writeFileSync(bat, ["@echo off", "set PYTHONIOENCODING=utf-8", "set PYTHONUTF8=1",
    `${q(PY)} ${args.map(q).join(" ")} > ${q(log)} 2>&1`, `echo %ERRORLEVEL% > ${q(codeFile + ".tmp")}`,
    `move /y ${q(codeFile + ".tmp")} ${q(codeFile)} > nul`, ""].join("\r\n"), "utf8");
  try {
    startOutside(`cmd.exe /d /c "${q(bat)}"`, JOBS);
  } catch (e) {
    return { code: null, out: "", error: String(e.message ?? e) };
  }
  const t0 = Date.now();
  while (!fs.existsSync(codeFile) && Date.now() - t0 < timeoutMs) await sleep(1000);
  const out = fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim() : "";
  if (!fs.existsSync(codeFile)) return { code: null, out, error: `still running after ${Math.round(timeoutMs / 1000)} s (see ${log})` };
  return { code: Number(fs.readFileSync(codeFile, "utf8").trim()), out, error: null };
}
const last = (r) => r.out.split(/\r?\n/).pop() ?? "";        // the answer, after any warning
const why = (r) => r.error || r.out.split(/\r?\n/).slice(-15).join("\n");
const freeze = async () => new Map((await run(["-m", "pip", "freeze"])).out.split(/\r?\n/).filter((l) => l.includes("==")).map((l) => l.split("==")));

if (!PY || !fs.existsSync(PY)) { fail("0. the bridge's Python (check-config.json \"python\") is there", PY); done(); }
info(`0. Python runs start through Windows; their output goes to ${JOBS}`);
const ver = await run(["-c", "import sys; print('%d.%d.%d' % sys.version_info[:3])"]);
check(ver.code === 0, `0. the bridge's Python answers: ${PY} (${last(ver)})`, ver);
const pip = await run(["-m", "pip", "--version"]);
if (pip.code !== 0) { fail("0. pip is in the bridge's Python", why(pip)); done(); }
pass(`0. pip is there (${last(pip).split(" from ")[0]})`);

// ---------- 1. fastembed ----------
const before = await freeze();
info(`1. pip install ${PIN} (a few minutes the first time)`);
const inst = await run(["-m", "pip", "install", "--disable-pip-version-check", PIN], 20 * 60000);
if (inst.code !== 0) {
  fail(`1. pip installed ${PIN}`, why(inst));
  done();
}
const after = await freeze();
const changed = [...after].filter(([k, v]) => before.get(k) !== v).map(([k, v]) => (before.has(k) ? `${k} ${before.get(k)} -> ${v}` : `${k} ${v} (new)`));
pass(`1. ${PIN} is installed in the bridge's Python`);
info(`1. what pip added or changed: ${changed.length ? changed.join(", ") : "nothing (it was there already)"}`);
const imp = await run(["-c", "import fastembed, onnxruntime; print(fastembed.__version__, onnxruntime.__version__)"], 120000);
check(imp.code === 0 && last(imp).startsWith("0.9.1"), `1. fastembed and ONNX Runtime import (${last(imp)})`, why(imp));

// ---------- 2. the model ----------
info(`2. downloading the model into ${MODEL_DIR}`);
const dl = await run([path.join(PANEL, "meaning.py"), "--install"], 20 * 60000);
let got = null;
try { got = JSON.parse(dl.out.split(/\r?\n/).filter((l) => l.startsWith("{")).pop()); } catch {}
if (dl.code !== 0 || !got?.ok) {
  fail("2. the model downloaded and embedded a test line", why(dl));
  done();
}
check(got.dim === 384, `2. ${got.model} is in ${got.dir}: ${got.mb} MB, ${got.dim} numbers a line, ${got.seconds} s`, got);
check(path.resolve(got.dir) === path.resolve(MODEL_DIR), "2. it is in Malus DM\\local-model\\embed\\ (git-ignored)", got.dir);
info("next: node dm-kit/build-test/resume-rule/restart-bridge.mjs, then node dm-kit/build-test/world-cards/test-world-cards-b3.mjs");
done();
