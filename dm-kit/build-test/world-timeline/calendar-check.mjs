// Where Foundry's calendar (Calendaria's "Imperial (Warhammer)") puts the six festival days, beside our own timeline.json
// (issue #205, thread "File new Foundry ideas", 2026-12-31). READS ONLY: it changes nothing in the world and moves no
// date. Run from the clone's top folder, any time the hidden Claude login is in:
//   node dm-kit/build-test/world-timeline/calendar-check.mjs
// Prints INFO lines: the calendar's months and festivals as it stores them, every day of the current year whose neighbours
// are in another month (so each festival with the day before and after it), our file's order, and which date each of the two
// games (campaign, sandbox) stands on. PASS when both have one order, GAP when they differ. Exit 1 only when it can't read.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const READ = `(() => {
  const api = globalThis.CALENDARIA?.api, cal = api?.getActiveCalendar?.();
  if (!api?.timestampToDate || !cal) return { error: "Calendaria is not loaded" };
  const loc = (s) => { try { return game.i18n.localize(String(s ?? "")); } catch (e) { return String(s ?? ""); } };
  const rows = (v) => Array.isArray(v) ? v : Object.values(v?.values ?? v ?? {});
  const D = cal.days ?? {}, S = (Number(D.hoursPerDay) || 24) * (Number(D.minutesPerHour) || 60) * (Number(D.secondsPerMinute) || 60);
  const now = api.timestampToDate(game.time.worldTime);
  const mid = api.dateToTimestamp({ year: now.year, month: now.month, day: now.day, hour: 0, minute: 0 });
  const off = ((mid % S) + S) % S, noon = (n) => n * S + off + Math.floor(S / 2), at = (n) => api.timestampToDate(noon(n));
  let first = Math.floor((game.time.worldTime - off) / S);
  for (let k = 0; k < 420 && at(first - 1).year === now.year; k++) first--;
  const key = (d) => d.month + "/" + (d.intercalary ? "festival" : "");
  const days = [];
  for (let k = 0; k < 420 && at(first + k).year === now.year; k++) days.push({ n: k + 1, key: key(at(first + k)), text: String(api.formatDate(at(first + k))) });
  const edges = days.filter((d, i) => d.key !== days[i - 1]?.key || d.key !== days[i + 1]?.key).map((d) => "day " + d.n + ": " + d.text);
  const said = (name, flag) => { const t = game.journal.getName(name)?.getFlag("world", flag)?.t; return Number.isFinite(Number(t)) && t !== null && t !== undefined ? String(api.formatDate(api.timestampToDate(Number(t)))) : null; };
  return { name: loc(cal.name), length: days.length, edges,
    months: rows(cal.monthsArray ?? cal.months).map((m) => loc(m.name) + " " + m.days + (m.type || m.intercalary ? " (" + (m.type ?? "intercalary") + ")" : "")),
    festivals: rows(cal.festivalsArray ?? cal.festivals).map((f) => loc(f.name) + ", month " + f.month + ", day " + f.day + (f.dayOfYear ? ", day of year " + f.dayOfYear : "")),
    clock: String(api.formatDate(now)), parked: ["DM Helper", "DM Helper (Sandbox)"].map((j) => j + ": " + (said(j, "dmHelperParked") ?? said(j, "sandboxTime") ?? "nothing parked")) };
})()`;

const { page, why } = await findGamePage();
if (!page) { console.log(`FAIL ${why}`); process.exit(1); }
const got = await evaluate(page, READ).catch((e) => ({ error: e.message }));
if (got?.error || !got) { console.log(`FAIL the calendar could not be read: ${got?.error ?? "no answer"}`); process.exit(1); }

const ours = JSON.parse(fs.readFileSync(path.resolve("dm-kit/foundry/timeline.json"), "utf8")).calendar.months;
let n = 0;
const fests = ours.flatMap((m) => { const start = n + 1; n += Number(m.days); return m.fest ? [{ name: m.name, n: start }] : []; });
console.log(`INFO Foundry's calendar: ${got.name}, ${got.length} days; ours: ${n} days`);
console.log(`INFO its months: ${got.months.join("; ")}`);
console.log(`INFO its festivals: ${got.festivals.join("; ") || "none stored apart"}`);
for (const line of got.edges) console.log(`INFO ${line}`);
console.log(`INFO our festivals: ${fests.map((f) => `${f.name} day ${f.n}`).join("; ")}`);
console.log(`INFO the world clock: ${got.clock}; ${got.parked.join("; ")}`);
// a festival counts as found when Foundry's words for that day of the year hold the first six letters of our name for it
const plain = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const off = fests.filter((f) => !got.edges.some((e) => e.startsWith(`day ${f.n}:`) && plain(e).includes(plain(f.name).slice(0, 6))));
console.log(off.length ? `GAP Foundry has another day than our file for: ${off.map((f) => f.name).join(", ")}` : "PASS Foundry's calendar and our file put all six festivals on the same days");
