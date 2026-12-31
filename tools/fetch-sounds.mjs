// Puts the sound files of dm-kit/foundry/sound-beds.json on Dustin's PC, in Foundry's Data\assets\malus-ambient
// (background sounds #174, Build 1; brief project-files/briefs/background-sounds.md). Audio is never in the repo: the
// data file names each file's download link and sha256 (and, for a file out of a pack, its name inside the zip), and
// this fetches and checks them. The sha256 is always the sound file's own. A fight's own files (Build 2) are listed the
// same way in the narrator module's effects-sounds.js (FETCH). A file with "make" is put together out of the download by
// make-wav.mjs (Build 3: a recording made louder, single drops at uneven times); its download is checked against make.from
// first.
//
//   node tools/fetch-sounds.mjs check    what is there now, each file's sha256 against the data, and (with ffmpeg on
//                                        the PATH) its length and loudness with the level that would put it in the
//                                        band; changes nothing
//   node tools/fetch-sounds.mjs files    downloads every file that is missing, checks its sha256 before it is put in
//                                        place, never writes over a file that is there (one that differs is reported)
//   ... check spots/    ... files spots/ the same for those files alone whose name starts so (one build's own)
//
// files refuses while a player is in the game. A file marked "have" was put there by hand on 2026-11-14 and is only
// looked for; one marked "wanted" has not been picked yet and is listed as such. Report:
// FoundryMCP\world-change-runs\fetch-sounds-<stage>-<time>.json. Ends "PASS" or "FAIL: <why>".
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { FETCH } from "../dm-kit/voice/foundry-module/malus-narrator/effects-sounds.js";
import { makeWav } from "./make-wav.mjs";
import { runAsMain } from "./run-as-main.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BAND = [-34, -26];            // a bed's loudness as played (mean dB of the file plus its level's gain): well under a voice
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const r1 = (n) => Math.round(n * 10) / 10;

// One file out of a zip held in memory (a pack's page gives one zip): stored or deflated, no zip64. -> Buffer | null
export function unzipOne(zip, member) {
  let e = zip.length - 22;
  while (e >= 0 && zip.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not a zip file");
  let at = zip.readUInt32LE(e + 16);
  for (let n = zip.readUInt16LE(e + 10); n > 0; n--) {
    if (zip.readUInt32LE(at) !== 0x02014b50) throw new Error("a broken zip directory");
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLen = zip.readUInt16LE(at + 28), extra = zip.readUInt16LE(at + 30), comment = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42), name = zip.subarray(at + 46, at + 46 + nameLen).toString("utf8");
    if (name === member) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), raw = zip.subarray(start, start + size);
      if (method === 0) return Buffer.from(raw);
      if (method === 8) return inflateRawSync(raw);
      throw new Error(`"${member}" is packed in a way this tool does not read (method ${method})`);
    }
    at += 46 + nameLen + extra + comment;
  }
  return null;
}

// the level (0 to 1) that puts a file of that mean loudness in the middle of the band
export function levelFor(meanDb, band = BAND) {
  const want = (band[0] + band[1]) / 2;
  return Math.max(0.02, Math.min(1, Math.round(10 ** ((want - meanDb) / 20) * 100) / 100));
}
export const playedDb = (meanDb, level) => r1(meanDb + 20 * Math.log10(level));
// the level each file is played at: the loudest layer, shot or named sound that uses it
export function levelsOf(data) {
  const out = {}, put = (f, l) => { if (f) out[f] = Math.max(out[f] ?? 0, Number(l) || 0); };
  for (const l of Object.values(data.layers ?? {})) put(l.file, l.level);
  for (const s of Object.values(data.shots ?? {})) for (const f of s.files ?? []) put(f, s.level);
  for (const n of Object.values(data.named ?? {})) put(n.file, n.level);
  for (const s of Object.values(data.spots ?? {})) put(s.file, s.level);
  return out;
}
// only the files whose name starts with one of these words; all of them with no word. A word no file starts with is a slip.
export function chosen(files, words = []) {
  const none = words.filter((w) => !Object.keys(files).some((f) => f.startsWith(w)));
  if (none.length) throw new Error(`no file's name starts with "${none.join('", "')}"`);
  return words.length ? Object.fromEntries(Object.entries(files).filter(([f]) => words.some((w) => f.startsWith(w)))) : files;
}
// What is to do for each file. have(file) -> its sha256 on the PC, or null when it is not there.
export function rows(data, have) {
  return Object.entries(data.files ?? {}).map(([file, e]) => {
    const sha = have(file);
    if (e.wanted) return { file, state: sha ? "there, not picked in the data" : "not picked yet", ok: false, wanted: e.wanted };
    if (e.pack) return { file, state: sha ? "there (in the WFRP4e - Sounds pack)" : "MISSING: it comes with the pack (node tools/wfrp-sounds/install.mjs files)", ok: !!sha, pack: true };
    if (e.have) return { file, state: sha ? "there" : "MISSING (it was put there by hand)", ok: !!sha };
    if (!sha) return { file, state: "to fetch", ok: false, fetch: true, url: e.url, member: e.member ?? null, make: e.make ?? null, sha256: e.sha256 };
    return sha === e.sha256 ? { file, state: "there, sha256 right", ok: true } : { file, state: `there, but another file (sha256 ${sha.slice(0, 12)}, the data says ${String(e.sha256).slice(0, 12)})`, ok: false };
  });
}
// The sound file out of its download: the download itself, one file of a zip, or made of its parts. Throws why not.
export function fileFrom(body, { member = null, make = null }) {
  const out = (m) => {
    if (!m) return body;
    const buf = unzipOne(body, m);
    if (!buf) throw new Error(`"${m}" is not in the pack`);
    return buf;
  };
  if (!make) return out(member);
  const got = sha256(body);
  if (got !== make.from) throw new Error(`the download is another file (sha256 ${got}); nothing made of it`);
  return makeWav(make, out);
}
// mean loudness and length by ffmpeg, or null when ffmpeg is not on the PATH
export function measure(file) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  if (r.error || typeof r.stderr !== "string") return null;
  const mean = /mean_volume:\s*(-?[\d.]+) dB/.exec(r.stderr), max = /max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr), dur = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(r.stderr);
  if (!mean) return null;
  return { meanDb: Number(mean[1]), maxDb: max ? Number(max[1]) : null, seconds: dur ? r1(Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3])) : null };
}

async function main() {
  const pc = await import("./world-cli/pc.mjs");
  const stage = process.argv[2];
  const data = JSON.parse(readFileSync(path.join(HERE, "..", "dm-kit", "foundry", "sound-beds.json"), "utf8"));
  const DIR = path.join(pc.DATA, "Data", ...String(data.base).split("/").filter(Boolean));
  const at = (f) => (data.files?.[f]?.pack ? path.join(pc.DATA, "Data", ...`${data.pack}${data.files[f].pack}`.split("/").filter(Boolean)) : path.join(DIR, ...f.split("/")));
  const have = (f) => (existsSync(at(f)) ? sha256(readFileSync(at(f))) : null);
  const report = { stage, startedAt: new Date().toISOString(), dir: DIR, files: [], ok: false };
  const say = (s) => console.log(s);
  try {
    if (!["check", "files"].includes(stage)) throw new Error("say check or files");
    data.files = chosen({ ...data.files, ...FETCH }, process.argv.slice(3));
    if (stage === "files") {
      const g = pc.gameState();
      if (g !== "off") throw new Error(`game check says "${g}": nothing is fetched while a player is in (or when it cannot tell)`);
      const got1 = new Map();               // a pack is downloaded once for all its files
      const download = async (url) => {
        if (!got1.has(url)) { const res = await fetch(url, { redirect: "follow" }); got1.set(url, res.ok ? Buffer.from(await res.arrayBuffer()) : `HTTP ${res.status}`); }
        return got1.get(url);
      };
      for (const r of rows(data, have).filter((x) => x.fetch)) {
        const body = await download(r.url);
        if (typeof body === "string") { say(`${r.file}: download failed (${body})`); continue; }
        let buf = null;
        try { buf = fileFrom(body, r); } catch (e) { say(`${r.file}: ${e.message}`); continue; }
        const got = sha256(buf);
        if (got !== r.sha256) { say(`${r.file}: the download is another file (sha256 ${got}); not kept`); continue; }
        mkdirSync(path.dirname(at(r.file)), { recursive: true });
        writeFileSync(`${at(r.file)}.part`, buf);
        renameSync(`${at(r.file)}.part`, at(r.file));
        say(`${r.file}: fetched (${buf.length} bytes)`);
      }
    }
    const levels = levelsOf(data);
    let ffmpeg = true;
    for (const r of rows(data, have)) {
      const m = ffmpeg && existsSync(at(r.file)) ? measure(at(r.file)) : null;
      if (ffmpeg && existsSync(at(r.file)) && !m) ffmpeg = false;
      const level = levels[r.file] ?? null;
      const loud = m && level ? { ...m, level, playedDb: playedDb(m.meanDb, level), inBand: playedDb(m.meanDb, level) >= BAND[0] && playedDb(m.meanDb, level) <= BAND[1], levelForBand: levelFor(m.meanDb) } : m;
      report.files.push({ ...r, ...(loud ? { loud } : {}) });
      say(`${r.ok ? "ok  " : "NOT "} ${r.file}: ${r.state}${loud?.seconds != null ? `; ${loud.seconds} s, mean ${loud.meanDb} dB${level ? `, played at ${loud.playedDb} dB (level ${level}${loud.inBand ? "" : `; ${loud.levelForBand} would put it in the band`})` : ""}` : ""}`);
    }
    if (!ffmpeg) say("ffmpeg is not on the PATH: no lengths or loudness measured here");
    const bad = report.files.filter((r) => !r.ok);
    report.ok = !bad.length;
    say(report.ok ? "PASS" : `FAIL: ${bad.length} of ${report.files.length} files are not there as the data has them`);
  } catch (e) { report.error = String(e?.message ?? e); say(`FAIL: ${report.error}`); }
  try { pc.writeJson(path.join(pc.RUNS, `fetch-sounds-${stage}-${pc.stamp()}.json`), report); } catch { /* the lines above are the report */ }
  process.exitCode = report.ok ? 0 : 1;
}
if (runAsMain(import.meta.url)) main();
