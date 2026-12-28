// The trailer's recorder, the parts with no Foundry in them: its command line, the pace frames are kept at and the
// part files. Brief project-files/briefs/trailer.md. Tests: tools/test/trailer-record.test.mjs.
import fs from "node:fs";
import path from "node:path";

// Where footage, voice and music are kept on the PC: beside the DM's folder, outside the repo and off C:.
export const HOME = "J:\\warhammer fantasy roleplay\\Malus trailer";
export const OUT = path.win32.join(HOME, "footage");
export const MAX_PART = 300 * 1024 * 1024;   // a part stays under what one copy to a cloud thread carries (400 MB)

const NUM = { port: [1, 65535], fps: [1, 60], quality: [10, 100], seconds: [1, 3600], bps: [100000, 50000000], tail: [0, 60] };

// record.mjs [--mode canvas|screen] [--size 1920x1080] [--name tour] [--seconds 30] ... [-- command and its words]
export function parseArgs(argv) {
  const o = { mode: "canvas", size: null, name: "take", port: 9333, fps: 30, quality: 80, bps: 10000000, seconds: null, tail: 2, out: OUT, cmd: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") { o.cmd = argv.slice(i + 1); break; }
    if (!a.startsWith("--") || !(a.slice(2) in o) || a === "--cmd") throw new Error(`${a}: not an option of the recorder`);
    const k = a.slice(2), v = argv[++i];
    if (v === undefined) throw new Error(`${a} needs a value`);
    if (k in NUM) {
      const n = Number(v), [lo, hi] = NUM[k];
      if (!Number.isFinite(n) || n < lo || n > hi) throw new Error(`${a} is a number from ${lo} to ${hi}`);
      o[k] = n;
    } else if (k === "mode") {
      if (v !== "canvas" && v !== "screen") throw new Error("--mode is canvas (the map alone) or screen (the whole page)");
      o.mode = v;
    } else if (k === "size") {
      const m = /^(\d{3,4})x(\d{3,4})$/.exec(v);
      if (!m) throw new Error("--size is a width and a height, as in 1920x1080");
      o.size = { w: Number(m[1]), h: Number(m[2]) };
    } else if (k === "name") {
      if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(v)) throw new Error("--name is small letters, digits and dashes");
      o.name = v;
    } else o[k] = v;
  }
  if (!o.cmd.length && o.seconds === null) throw new Error("give --seconds or a command after --");
  return o;
}

// Keep at most `fps` frames a second of the frames' own clock (seconds). A frame is kept when a whole step has passed
// since the last kept one, give or take a tenth of a step, so a page already at that pace loses none.
export function pacer(fps) {
  const step = 1 / fps;
  let last = -Infinity;
  return (t) => {
    if (t - last < step * 0.9) return false;
    last = t;
    return true;
  };
}

// The part files of one take: <name>-01.<ext>, <name>-02.<ext>, ... in `dir`, numbered on from what is there already,
// so an earlier take is never written over. With roll (the default) a write that finds the open part at `max` bytes
// or more starts the next one: right for a file of whole frames. A webm part cannot be cut anywhere, so its recorder
// asks full() and calls next() once it has ended the stream itself. close() answers [{ file, bytes }].
export function parts(dir, name, ext, max = MAX_PART, { roll = true } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const seen = fs.readdirSync(dir).map((f) => new RegExp(`^${name}-(\\d+)\\.`).exec(f)).filter(Boolean).map((m) => Number(m[1]));
  let n = Math.max(0, ...seen), fd = null, cur = null;
  const done = [];
  const shut = () => { if (fd !== null) { fs.closeSync(fd); fd = null; done.push(cur); cur = null; } };
  return {
    write(buf) {
      if (roll && cur && cur.bytes >= max) shut();
      if (fd === null) { cur = { file: path.join(dir, `${name}-${String(++n).padStart(2, "0")}.${ext}`), bytes: 0 }; fd = fs.openSync(cur.file, "w"); }
      fs.writeSync(fd, buf);
      cur.bytes += buf.length;
    },
    full: () => !!cur && cur.bytes >= max,
    next: shut,
    close() { shut(); return done; },
  };
}
