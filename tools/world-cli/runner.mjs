// World CLI runner: the logic of tools/world-change.mjs, with everything that touches the PC passed
// in (deps), so the unit tests drive it with a fake daemon. Brief: project-files/briefs/world-cli.md.
// How to write a change file: docs/agents/world-change.md.
//
// deps = {
//   send(command, params) -> envelope { ok, result } | { ok: false, error: { code, message, details } }
//   gameState() -> "on" | "off" | "unknown"            (the answer tools/game-on.mjs gives)
//   startHelper() -> { stop() }                         (World CLI's daemon, bridge connected)
//   cliVersion() -> "1.4.0"
//   backupWorld(runDir) -> { path, files, skipped }
//   searchKit(ids) -> [{ id, file, line }]               (dm-kit/ files naming those ids)
//   writeJson(path, value), readJson(path) -> value | null
//   runsDir: folder for run folders; join(...parts) -> path; now() -> Date
// }
import { createHash } from "node:crypto";
import {
  PINNED, DOC_TYPE, TOP, REMOVABLE, NAMED_EMBEDDED, MAKE_VERBS,
  isPlaceholder, validate, idKeys, expectedPolicy, comparePolicy,
} from "./rules.mjs";

export const BIN = "Build bin";
export const BIN_PREFIX = "(bin) ";
const TOP_KEYS = ["build", "thread", "why", "worldCli", "pcs", "pcsWord", "steps", "check", "notes"];
const KINDS = ["read", "command", "bin", "unbin", "remove"];
const STEP_KEYS = {
  read: ["id", "read", "params", "note"], command: ["id", "command", "params", "note"],
  bin: ["id", "bin", "tokens", "note"], unbin: ["id", "unbin", "note"], remove: ["id", "remove", "note"],
};
const SCENE_THINGS = ["token", "wall", "light", "sound", "note", "drawing", "tile", "region", "level"];
const NO_ITEMS_ASKS = ["npc", "creature"];
// Foundry v14 keeps these on each of a scene's levels; World CLI refuses them on the scene itself
const LEVEL_FIELDS = ["background", "backgroundColor", "foreground", "foregroundElevation"];
const SCENE_SHAPES = ["scene.create", "scene.update", "scene.clone", "scene.import-from-compendium"];
const FILE_NAME = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)+\.json$/;

export const familyOf = (c) => c.split(".").slice(0, -1).join(".");
export const verbOf = (c) => c.split(".").pop();
const topOf = (fam) => fam.split(".")[0];
const isTopFamily = (fam) => TOP.includes(fam) || fam === "folder";
export const stepKind = (s) => KINDS.find((k) => k in s);
export const stepHash = (s) => createHash("sha256").update(JSON.stringify(s)).digest("hex").slice(0, 16);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export class StopError extends Error {
  constructor(message, details) { super(message); this.details = details; }
}
export class CommandError extends Error {
  constructor(command, error) {
    super(`${command}: ${error?.code ?? "ERROR"}: ${error?.message ?? "no message"}`);
    this.command = command; this.code = error?.code ?? "ERROR"; this.details = error?.details;
  }
}
class Pending extends Error {}

export function getPath(obj, p) {
  let v = obj;
  for (const k of String(p).split(".").filter(Boolean)) {
    if (v === null || v === undefined) return undefined;
    v = Array.isArray(v) && /^\d+$/.test(k) ? v[Number(k)] : v[k];
  }
  return v;
}
// The document in a result: the first object value that carries an id ({ sceneId, wall: {...} } -> wall).
export function findDoc(result) {
  if (!result || typeof result !== "object") return null;
  for (const v of Object.values(result)) if (v && typeof v === "object" && !Array.isArray(v) && "id" in v) return v;
  return null;
}
export function findList(result) {
  if (!result || typeof result !== "object") return null;
  for (const v of Object.values(result)) if (Array.isArray(v)) return v;
  return null;
}
const resultKey = (fam) => fam.split(".").pop();

// ---------------------------------------------------------------- lint (no Foundry)

// The read mode's params, typed so that no shell has to pass JSON quotes (PowerShell 5.1 strips them):
// key=value pairs, each value taken by the command's schema (a string stays a string, a number or a
// boolean is read as one, a list is split at commas). One argument that starts with { is plain JSON.
export function parseReadArgs(registry, command, args) {
  if (!args.length) return {};
  if (args.length === 1 && args[0].trim().startsWith("{")) return JSON.parse(args[0]);
  const props = registry[command]?.params?.properties ?? {};
  const out = {};
  for (const a of args) {
    const i = a.indexOf("=");
    if (i < 1) throw new Error(`"${a}" is not key=value (a value with spaces goes in quotes: name="Marta Holz")`);
    const key = a.slice(0, i), raw = a.slice(i + 1);
    if (!(key in props)) throw new Error(`${command} has no param "${key}" (it has ${Object.keys(props).join(", ")})`);
    const types = [].concat(props[key].type ?? []);
    if (types.includes("string")) out[key] = raw;
    else if (types.includes("integer") || types.includes("number")) { out[key] = Number(raw); if (!Number.isFinite(out[key])) throw new Error(`${key} wants a number, not "${raw}"`); }
    else if (types.includes("boolean")) { if (!["true", "false"].includes(raw)) throw new Error(`${key} wants true or false, not "${raw}"`); out[key] = raw === "true"; }
    else if (types.includes("array")) out[key] = raw.split(",").map((x) => x.trim()).filter(Boolean);
    else { try { out[key] = JSON.parse(raw); } catch { out[key] = raw; } }
  }
  return out;
}

export function lint(change, { registry, rules, fileName } = {}) {
  const errors = [], warnings = [];
  const err = (m) => errors.push(m);
  if (fileName !== undefined && !FILE_NAME.test(fileName)) err(`file name "${fileName}" should be <yyyy-mm-dd>-<build>-<what>.json`);
  if (!change || typeof change !== "object" || Array.isArray(change)) return { errors: ["the file is not a JSON object"], warnings };
  for (const k of Object.keys(change)) if (!TOP_KEYS.includes(k)) err(`unknown top-level field "${k}"`);
  for (const k of ["build", "thread", "why"]) if (typeof change[k] !== "string" || !change[k].trim()) err(`"${k}" is missing`);
  if (change.worldCli !== PINNED) err(`"worldCli" must be "${PINNED}" (the pinned release)`);
  if (!Array.isArray(change.pcs) || change.pcs.some((p) => typeof p !== "string")) err(`"pcs" must be a list of names ([] when no player character is touched)`);
  else if (change.pcs.length) {
    const w = change.pcsWord;
    if (!w || typeof w.words !== "string" || !w.words.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(w.date ?? ""))
      err(`"pcs" names player characters, so "pcsWord" must hold Dustin's words and the date ({ "words": "...", "date": "yyyy-mm-dd" }) (decision 8)`);
  }
  if (!Array.isArray(change.steps) || !change.steps.length) { err(`"steps" must be a non-empty list`); return { errors, warnings }; }

  const seen = new Set();
  const makes = new Set();
  change.steps.forEach((s, i) => {
    const at = `step ${i + 1}${s?.id ? ` "${s.id}"` : ""}`;
    if (!s || typeof s !== "object") return err(`${at}: not an object`);
    if (typeof s.id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(s.id)) err(`${at}: needs an "id" (letters, digits, - and _)`);
    else if (seen.has(s.id)) err(`${at}: the id "${s.id}" is used twice`);
    const kinds = KINDS.filter((k) => k in s);
    if (kinds.length !== 1) { err(`${at}: needs exactly one of ${KINDS.join(", ")}`); seen.add(s.id); return; }
    const kind = kinds[0];
    for (const k of Object.keys(s)) if (!STEP_KEYS[kind].includes(k)) err(`${at}: unknown field "${k}" for a ${kind} step`);
    const refs = (v) => checkRefs(v, seen, at, err, { registry });
    if (kind === "read") {
      if (!rules.reads.has(s.read)) err(`${at}: "${s.read}" is not a read the runner allows${rules.whyRefused(s.read) ? `: ${rules.whyRefused(s.read)}` : ""}`);
      else validate(registry[s.read].params, s.params ?? {}, "params").forEach((m) => err(`${at}: ${m}`));
      refs(s.params);
    } else if (kind === "command") {
      const c = s.command;
      if (!rules.writes.has(c)) err(`${at}: ${rules.reads.has(c) ? `"${c}" is a read: use "read"` : (rules.whyRefused(c) ?? `"${c}" is not allowed`)}`);
      else {
        const p = s.params ?? {};
        if ("dryRun" in p) err(`${at}: "dryRun" is the runner's to set`);
        if ("idempotencyKey" in p) err(`${at}: "idempotencyKey" is not used; the runner keeps its own record`);
        validate(registry[c].params, p, "params").forEach((m) => err(`${at}: ${m}`));
        if (c.startsWith("scene.") && (p.data?.active === true || p.patch?.active === true)) err(`${at}: a change file never activates a scene`);
        // WFRP4e asks "Add Basic Skills?" when an NPC or creature is made with no items, and nobody can
        // answer on the hidden login: World CLI waits until its timeout (sandbox trial, 2026-11-20).
        if (c === "actor.create" && NO_ITEMS_ASKS.includes(p.data?.type))
          err(`${at}: WFRP4e asks "Add Basic Skills?" when a ${p.data.type} is made from nothing, and nobody can answer on the hidden login: make it with actor.import-from-compendium (a book stat block) or actor.clone of one, then update it`);
        // The same of a skill made from a blank grouped entry ("Sail ()") with no specialisation in its name, and of any
        // "(Any)": WFRP4e asks which (src/model/item/skill.js; the adventure packs' PC step, 2027-01-01).
        if (c === "actor.item.import-from-compendium") {
          const asked = p.patch?.name ?? p.entryId?.$id?.compendium;
          if (typeof asked === "string" && (/\(\s*any\s*\)$/i.test(asked) || (/ \(\s*\)$/.test(p.entryId?.$id?.compendium ?? "") && !/\(.*[^\s)].*\)$/.test(asked) && p.patch?.system?.grouped?.value !== "noSpec")))
            err(`${at}: WFRP4e asks which specialisation "${asked}" is when it is made, and nobody can answer on the hidden login: name it with one in patch.name ("Sail (Barge)"), or give patch.system.grouped.value "noSpec" for a skill printed bare`);
        }
        if (SCENE_SHAPES.includes(c)) {
          const d = (c === "scene.create" ? p.data : p.patch) ?? {};
          const on = [...LEVEL_FIELDS.filter((k) => k in d), ...(d.fog && typeof d.fog === "object" && ("overlay" in d.fog || "-=overlay" in d.fog) ? ["fog.overlay"] : [])];
          if (d.fog && typeof d.fog === "object" && "exploration" in d.fog)
            warnings.push(`${at}: Foundry v14 has no fog.exploration, so it does nothing (Foundry drops it without a word and the read-back does not see it): fog exploration is fog.mode; read a scene set as wanted with scene.get and copy its fog.mode`);
          if (on.length) err(`${at}: ${on.join(", ")} belong on a scene level in Foundry v14, not on the scene: ${c === "scene.create" ? "give them in data.levels ([{ name, background: { src, color } }])" : "set them with scene.level.update (scene.level.list gives the level ids)"}`);
        }
        const fam = familyOf(c), verb = verbOf(c);
        if (MAKE_VERBS.includes(verb) && isTopFamily(fam)) {
          const name = verb === "create" ? p.data?.name : p.patch?.name;
          if (typeof name !== "string" || !name) err(`${at}: a step that makes a ${fam} names it (${verb === "create" ? "data.name" : "patch.name"}), so a second run can see it is there`);
          else makes.add(`${fam}:${name}`);
        }
      }
      refs(s.params);
    } else if (kind === "bin" || kind === "unbin") {
      const spec = s[kind];
      const fams = Object.keys(spec ?? {}).filter((k) => k !== "in");
      if (fams.length !== 1 || !TOP.includes(fams[0])) err(`${at}: ${kind} names one of ${TOP.join(", ")}`);
      else {
        const ref = spec[fams[0]];
        if (!(typeof ref === "string" && ref) && !isPlaceholder(ref)) err(`${at}: the ${fams[0]} is an exact name or a {"$id"}/{"$from"}`);
        if (kind === "unbin" && "in" in spec) err(`${at}: unbin puts the document back where the bin flag says; no "in"`);
        if ("in" in spec && spec.in !== null && typeof spec.in !== "string") err(`${at}: "in" is a folder name or null`);
        if ("tokens" in s && (fams[0] !== "actor" || !["leave", "remove"].includes(s.tokens))) err(`${at}: "tokens" is "leave" or "remove", for an actor only`);
        refs(ref);
      }
    } else if (kind === "remove") {
      const spec = s.remove ?? {};
      const fams = Object.keys(spec).filter((k) => k !== "of");
      if (fams.length !== 1 || !REMOVABLE.includes(fams[0])) err(`${at}: remove names one of ${REMOVABLE.join(", ")} (decision 7); whole documents go to the bin`);
      else {
        const ref = spec[fams[0]];
        if (!(typeof ref === "string" && ref) && !isPlaceholder(ref)) err(`${at}: the ${fams[0]} is its id, a {"$id"} or a {"$from"}`);
        if (!("of" in spec) || (!(typeof spec.of === "string" && spec.of) && !isPlaceholder(spec.of))) err(`${at}: "of" names the ${topOf(fams[0])} it is on`);
        refs(ref); refs(spec.of);
      }
    }
    seen.add(s.id);
  });

  if (change.check !== undefined && !Array.isArray(change.check)) err(`"check" must be a list`);
  (change.check ?? []).forEach((c, i) => {
    const at = `check ${i + 1}`;
    if (!c || typeof c !== "object") return err(`${at}: not an object`);
    for (const k of Object.keys(c)) if (!["read", "params", "expect", "note"].includes(k)) err(`${at}: unknown field "${k}"`);
    if (!rules.reads.has(c.read)) err(`${at}: "${c.read}" is not a read the runner allows`);
    else validate(registry[c.read].params, c.params ?? {}, "params").forEach((m) => err(`${at}: ${m}`));
    checkRefs(c.params, seen, at, err, { registry });
    const e = c.expect;
    if (!e || typeof e !== "object" || !["count", "equals", "exists"].some((k) => k in e)) err(`${at}: "expect" holds count, equals or exists`);
    else {
      if ("count" in e && !Number.isInteger(e.count)) err(`${at}: expect.count is a whole number`);
      if ("equals" in e && (typeof e.equals !== "object" || Array.isArray(e.equals))) err(`${at}: expect.equals maps a result path to its value`);
      if ("exists" in e && typeof e.exists !== "string") err(`${at}: expect.exists is a result path`);
    }
  });
  if (!(change.check ?? []).length) warnings.push(`no "check": the run cannot say the change landed`);
  return { errors, warnings, makes };
}

function checkRefs(v, earlier, at, err, ctx) {
  if (v === null || typeof v !== "object") return;
  if (Array.isArray(v)) return v.forEach((x) => checkRefs(x, earlier, at, err, ctx));
  if (isPlaceholder(v)) {
    if ("$from" in v) {
      const p = v.$from;
      if (typeof p !== "string" || !p.includes(".")) return err(`${at}: {"$from"} is "<step id>.<path>"`);
      const step = p.split(".")[0];
      if (!earlier.has(step)) err(`${at}: {"$from": "${p}"} names "${step}", which is not an earlier step`);
    } else if ("$pack" in v || v.$id?.compendium !== undefined) {
      const spec = v.$pack ?? v.$id;
      const word = "$pack" in v ? "$pack" : "$id";
      const keys = Object.keys(spec ?? {});
      if (typeof spec?.compendium !== "string" || !spec.compendium) return err(`${at}: {"${word}": {"compendium": "Exact entry name", ...}}`);
      if (!spec.pack === !spec.from) err(`${at}: a compendium lookup names "pack" (the pack id) or "from" (the module or system id), one of them`);
      for (const k of keys) if (!["compendium", "pack", "from", "type", "entryType"].includes(k)) err(`${at}: unknown field "${k}" in a compendium lookup`);
      if ("type" in spec && typeof spec.type !== "string") err(`${at}: "type" is a document type such as Item or Actor`);
      if ("entryType" in spec && (typeof spec.entryType !== "string" || !spec.entryType)) err(`${at}: "entryType" is the entry's own type, such as trait, talent or npc`);
    } else {
      const spec = v.$id;
      if (!spec || typeof spec !== "object") return err(`${at}: {"$id"} holds {"<family>": "Exact name"}`);
      const extra = ["in", "type", "of", "nth"];
      const fams = Object.keys(spec).filter((k) => !extra.includes(k));
      const fam = fams[0];
      if (fams.length !== 1 || !(isTopFamily(fam) || NAMED_EMBEDDED.includes(fam))) return err(`${at}: {"$id"} names one of ${[...TOP, "folder", ...NAMED_EMBEDDED].join(", ")}`);
      if (typeof spec[fam] !== "string" || !spec[fam]) err(`${at}: {"$id": {"${fam}"}} is an exact name`);
      if (fam === "folder" && !Object.values(DOC_TYPE).includes(spec.type)) err(`${at}: a folder lookup needs "type" (${Object.values(DOC_TYPE).join(", ")})`);
      if (NAMED_EMBEDDED.includes(fam)) {
        if (!("of" in spec)) err(`${at}: {"$id": {"${fam}"}} needs "of", the ${topOf(fam)} it is on`);
        else if (typeof spec.of === "string") { if (!spec.of) err(`${at}: "of" is empty`); } else checkRefs(spec.of, earlier, at, err, ctx);
        if ("in" in spec) err(`${at}: "in" is for whole documents`);
        if ("nth" in spec && !(Number.isInteger(spec.nth) && spec.nth >= 0)) err(`${at}: "nth" is a whole number from 0`);
      } else if ("of" in spec) err(`${at}: "of" is for things inside other things`);
      if ("nth" in spec && !NAMED_EMBEDDED.includes(fam)) err(`${at}: "nth" is for things inside other things`);
      if ("in" in spec && spec.in !== null && typeof spec.in !== "string") err(`${at}: "in" is a folder name or null`);
    }
    return;
  }
  for (const x of Object.values(v)) checkRefs(x, earlier, at, err, ctx);
}

// ---------------------------------------------------------------- the engine

export function createEngine({ change, fileBase, registry, rules, deps, ledger = {}, runDir = null }) {
  const eng = {
    change, fileBase, registry, rules, deps, ledger, runDir,
    results: {}, pendingSteps: new Set(), made: new Set(), saved: new Map(), party: null,
    willMake: lint(change, { registry, rules }).makes ?? new Set(),
    report: { steps: [], checks: [], warnings: [] },
  };

  eng.call = async (command, params = {}) => {
    const env = await deps.send(command, params);
    if (!env?.ok) throw new CommandError(command, env?.error);
    return env.result;
  };
  eng.listAll = async (command, params = {}) => {
    const out = [];
    for (let offset = 0, guard = 0; guard < 1000; guard++) {
      const r = await eng.call(command, offset ? { ...params, offset } : params);
      const rows = findList(r) ?? [];
      out.push(...rows);
      if (!r.hasMore || !rows.length) break;
      offset += rows.length;
    }
    return out;
  };
  eng.get = async (fam, id, extra = {}) => {
    const cmd = `${fam}.get`;
    const [k] = idKeys(registry, cmd);
    const inc = registry[cmd]?.params?.properties?.include?.items?.enum?.filter((x) => x !== "prepared");
    return findDoc(await eng.call(cmd, { [k]: id, ...(inc?.length ? { include: inc } : {}), ...extra }));
  };
  eng.getEmbedded = async (fam, parentId, id) => {
    const cmd = `${fam}.get`;
    const [pk, ck] = idKeys(registry, cmd);
    return findDoc(await eng.call(cmd, { [pk]: parentId, [ck]: id }));
  };
  return eng;
}

async function folderIds(eng, type, name) {
  const rows = await eng.listAll("folder.list", { type, name });
  return rows.filter((f) => f.name === name && f.type === type).map((f) => f.id);
}

const lookupFamily = (spec) => Object.keys(spec).find((k) => !["in", "type", "of", "nth"].includes(k));
const lookupParent = (eng, spec, fam) => (typeof spec.of === "string" ? lookup(eng, { [topOf(fam)]: spec.of }) : resolve(eng, spec.of));

export async function lookup(eng, spec, want = "id") {
  if (spec.compendium !== undefined) return lookupCompendium(eng, spec, want);
  const fam = lookupFamily(spec);
  const name = spec[fam];
  let rows;
  let where = "";
  if (fam === "folder") {
    rows = (await eng.listAll("folder.list", { type: spec.type, name })).filter((f) => f.name === name && f.type === spec.type);
    if ("in" in spec) {
      const parents = spec.in === null ? [null] : await folderIds(eng, "Folder" === spec.type ? "Folder" : spec.type, spec.in);
      rows = rows.filter((f) => parents.includes(f.folder ?? null));
      where = spec.in === null ? " at the top" : ` in "${spec.in}"`;
    }
  } else if (TOP.includes(fam)) {
    rows = (await eng.listAll(`${fam}.list`, { name })).filter((d) => d.name === name);
    if ("in" in spec) {
      const ids = spec.in === null ? [null] : await folderIds(eng, DOC_TYPE[fam], spec.in);
      rows = rows.filter((d) => ids.includes(d.folder ?? null));
      where = spec.in === null ? " outside any folder" : ` in "${spec.in}"`;
    }
  } else {
    const parentFam = topOf(fam);
    const parentId = await lookupParent(eng, spec, fam);
    const cmd = `${fam}.list`;
    const [pk] = idKeys(eng.registry, cmd);
    const takesName = !!eng.registry[cmd]?.params?.properties?.name;
    rows = (await eng.listAll(cmd, { [pk]: parentId, ...(takesName ? { name } : {}) })).filter((d) => d.name === name);
    where = ` on ${parentFam} ${parentId}`;
  }
  // "nth": one of several things of that exact name inside one document (a bestiary sheet's two Armour traits), in
  // the order the document keeps them, counted from 0.
  if (Number.isInteger(spec.nth)) {
    if (rows.length > spec.nth) return rows[spec.nth].id;
    throw new StopError(`lookup ${fam} "${name}"${where} nth ${spec.nth}: ${rows.length} of that name, so no such one`);
  }
  if (rows.length === 1) return rows[0].id;
  if (!rows.length && eng.mode !== "run" && eng.willMake.has(`${fam}:${name}`)) throw new Pending(`"${name}" is made by an earlier step`);
  throw new StopError(`lookup ${fam} "${name}"${where}: ${rows.length ? `${rows.length} matches (${rows.map((r) => r.id).join(", ")})` : "no match"}; a lookup must hit exactly one`);
}

// An entry in a compendium: in one pack, or in every pack of a module or system (of one type).
async function lookupCompendium(eng, spec, want) {
  const name = spec.compendium;
  const packs = spec.pack ? [spec.pack]
    : (await eng.listAll("compendium.list")).filter((p) => p.packageName === spec.from && (!spec.type || p.type === spec.type)).map((p) => p.id);
  if (!packs.length) throw new StopError(`compendium lookup "${name}": no pack ${spec.pack ?? `from ${spec.from}${spec.type ? ` of type ${spec.type}` : ""}`}`);
  let hits = [];
  for (const pack of packs) {
    const rows = await eng.listAll("compendium.index", { pack, name, exact: true, ...(spec.entryType ? { fields: ["type"] } : {}) });
    for (const e of rows) if (e.name === name) hits.push({ pack, id: e.id, type: e.type ?? null });
  }
  // "entryType": one pack can hold several entries of one name, each its own type (Frenzy the trait, the talent and
  // the psychology); the entry's type comes from the index, or from the entry itself when the index leaves it out
  if (spec.entryType) {
    const typed = [];
    for (const h of hits) {
      const t = h.type ?? findDoc(await eng.call("compendium.get", { pack: h.pack, entryId: h.id }))?.type ?? null;
      if (t === spec.entryType) typed.push(h);
    }
    hits = typed;
  }
  const more = spec.entryType ? "" : spec.pack ? ": name its entryType" : ": name the pack, or its entryType";
  if (hits.length !== 1) throw new StopError(`compendium lookup "${name}"${spec.entryType ? ` (${spec.entryType})` : ""} ${spec.pack ? `in ${spec.pack}` : `in ${spec.from}`}: ${hits.length ? `${hits.length} matches (${hits.map((h) => `${h.pack} ${h.id}`).join(", ")})${more}` : "no match"}`);
  return want === "pack" ? hits[0].pack : hits[0].id;
}

export async function resolve(eng, v) {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await resolve(eng, x)); return out; }
  if (isPlaceholder(v)) {
    if ("$pack" in v) return lookup(eng, v.$pack, "pack");
    if ("$id" in v) return lookup(eng, v.$id);
    const [step, ...rest] = v.$from.split(".");
    if (eng.pendingSteps.has(step)) throw new Pending(`waits for step "${step}"`);
    const got = getPath(eng.results[step], rest.join("."));
    if (got === undefined) throw new StopError(`{"$from": "${v.$from}"}: step "${step}" has no value there`);
    return got;
  }
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = await resolve(eng, x);
  return out;
}

// ---------- player characters (decision 8): party.js's rule, read through World CLI

const lc = (s) => String(s ?? "").trim().toLowerCase();
export async function readParty(eng) {
  if (eng.party) return eng.party;
  try {
    const users = await eng.listAll("user.list");
    let gmPlays = "";
    gmPlays = String((await eng.call("setting.get", { namespace: "malus-narrator", key: "gmPlays" }))?.setting?.value ?? "").trim();
    const rows = (await eng.listAll("actor.list")).filter((a) => a.type === "character");
    const chars = [];
    for (let i = 0; i < rows.length; i += 100) {
      const r = await eng.call("actor.get-many", { ids: rows.slice(i, i + 100).map((a) => a.id), include: ["flags"] });
      chars.push(...(findList(r) ?? []));
    }
    const players = users.filter((u) => !u.isGM);
    const real = chars.filter((a) => !a.flags?.world?.tutorialCopy);
    const pcIds = new Set();
    for (const a of real) if (players.some((u) => ownsIt(a, u))) pcIds.add(a.id);
    for (const u of users) if (u.name !== "Claude" && u.character) pcIds.add(u.character);
    // a sheet the sandbox copied is in the party, owner or not (the sandbox build named Lambert so)
    for (const c of chars) { const of = c.flags?.world?.tutorialCopy && c.flags.world.tutorialOf; if (of && real.some((a) => a.id === of)) pcIds.add(of); }
    if (gmPlays) {
      const hit = real.find((a) => a.id === gmPlays) ?? real.find((a) => lc(a.name) === lc(gmPlays))
        ?? real.find((a) => lc(a.name).split(/\s+/)[0] === lc(gmPlays).split(/\s+/)[0]);
      if (hit) pcIds.add(hit.id);
    }
    eng.party = { users, players, pcIds, gmPlays };
    return eng.party;
  } catch (e) {
    throw new StopError(`the party could not be read, so the player-character check cannot run (${e.message})`);
  }
}
const ownsIt = (a, u) => (a.ownership?.[u.id] ?? a.ownership?.default ?? 0) >= 3;

export async function guardActors(eng, ids) {
  const want = [...new Set(ids.filter(Boolean))];
  if (!want.length) return [];
  const party = await readParty(eng);
  const out = [];
  for (const id of want) {
    if (eng.made.has(`actor:${id}`)) continue;
    let a;
    try { a = await eng.get("actor", id, { include: ["flags"] }); } catch (e) { throw new StopError(`actor ${id} could not be read for the player-character check (${e.message})`); }
    if (!a) throw new StopError(`actor ${id} could not be read for the player-character check`);
    const copy = !!a.flags?.world?.tutorialCopy;
    const pc = !copy && (party.pcIds.has(a.id) || party.players.some((u) => ownsIt(a, u)));
    if (pc && !eng.change.pcs.includes(a.name))
      throw new StopError(`"${a.name}" (${a.id}) is a player character or a sheet a player owns, and this change file does not name it in "pcs": stopped before any change (decision 8)`);
    out.push({ id, name: a.name, pc, sandboxCopy: copy });
  }
  return out;
}

// ---------- what a step touches

function targetsOf(eng, command, params) {
  const fam = familyOf(command), verb = verbOf(command);
  const keys = idKeys(eng.registry, command);
  if (fam.endsWith(".ownership")) return [{ family: topOf(fam), id: params[keys[0]], role: "target" }];
  if (isTopFamily(fam)) {
    if (verb === "update") return [{ family: fam, id: params[keys[0]], role: "target" }];
    if (verb === "clone") return [{ family: fam, id: params[keys[0]], role: "source" }];
    return [];
  }
  const out = [{ family: topOf(fam), id: params[keys[0]], role: "parent" }];
  // a make names its parent only (an import's entryId is the compendium entry, not a thing on the actor)
  if (!["create", "import-from-compendium"].includes(verb) && keys[1]) out.push({ family: fam, id: params[keys[1]], role: verb === "clone" ? "source" : "target", parent: params[keys[0]] });
  return out;
}

async function touchedActors(eng, command, params, targets) {
  const ids = targets.filter((t) => t.family === "actor").map((t) => t.id);
  if (command.startsWith("scene.token.")) {
    if (params.data?.actorId) ids.push(params.data.actorId);
    if (params.patch?.actorId) ids.push(params.patch.actorId);
    if (params.tokenId) {
      const tok = await eng.getEmbedded("scene.token", params.sceneId, params.tokenId);
      if (tok?.actorLink && tok.actorId) ids.push(tok.actorId);
    }
  }
  return ids;
}

async function describe(eng, targets) {
  const out = [];
  for (const t of targets) {
    if (!t.id || eng.made.has(`${t.family}:${t.id}`)) { out.push({ ...t, name: "(made in this run)" }); continue; }
    try {
      const d = t.parent ? await eng.getEmbedded(t.family, t.parent, t.id) : await eng.get(t.family, t.id);
      out.push({ ...t, name: d?.name ?? null });
    } catch (e) { throw new StopError(`${t.family} ${t.id}: ${e.message}`); }
  }
  return out;
}

// The whole document as it is now, with what sits inside it: the exact "before" for restore.
export async function snapshotDoc(eng, family, id) {
  const doc = await eng.get(family, id);
  if (family !== "scene") return { family, id, doc };
  const placeables = {};
  for (const t of SCENE_THINGS) {
    const cmd = `scene.${t}.list`;
    if (!eng.registry[cmd]) continue;
    let rows;
    try { rows = await eng.listAll(cmd, { sceneId: id }); } catch (e) { if (e.code === "UNSUPPORTED_OPERATION") continue; throw e; }
    placeables[t] = [];
    for (const r of rows) placeables[t].push(await eng.getEmbedded(`scene.${t}`, id, r.id));
  }
  return { family, id, doc, placeables };
}

async function saveBefore(eng, targets) {
  for (const t of targets) {
    if (t.role === "source" || !t.id || t.parent) continue;
    const key = `${t.family}:${t.id}`;
    if (eng.saved.has(key) || eng.made.has(key)) continue;
    const snap = await snapshotDoc(eng, t.family, t.id);
    const file = eng.deps.join(eng.runDir, "before", `${t.family}-${t.id}.json`);
    await eng.deps.writeJson(file, snap);
    eng.saved.set(key, file);
  }
}

async function findExisting(eng, command, params) {
  const fam = familyOf(command), verb = verbOf(command);
  const name = verb === "create" ? params.data?.name : params.patch?.name;
  let folder;
  if (verb === "create") folder = params.data?.folder ?? null;
  else if (verb === "import-from-compendium") folder = params.patch?.folder ?? params.folder ?? null;
  else if (params.patch && "folder" in params.patch) folder = params.patch.folder;
  else folder = (await eng.get(fam, params[idKeys(eng.registry, command)[0]]))?.folder ?? null;
  const rows = fam === "folder"
    ? (await eng.listAll("folder.list", { type: params.data?.type, name })).filter((f) => f.name === name && f.type === params.data?.type)
    : (await eng.listAll(`${fam}.list`, { name })).filter((d) => d.name === name);
  const here = rows.filter((d) => (d.folder ?? null) === (folder ?? null));
  if (here.length > 1) throw new StopError(`${here.length} ${fam}s named "${name}" are already in that folder (${here.map((d) => d.id).join(", ")})`);
  return here[0] ?? null;
}

// A step done before counts as done only if its lookups and $from still give what they gave then: after an earlier
// step made its document anew (its file text changed), a step on that document runs again on the new one.
// A done step may itself have renamed what it looked up, and a later one may have taken it away: the thing it was done
// on, while it is still there (or while nothing has that name now), is what its lookup gives.
async function sameInputs(eng, step, hit) {
  if (!hit.params || !step.params) return true;
  try { return JSON.stringify(await resolveAsDone(eng, step.params, hit.params)) === JSON.stringify(hit.params); }
  catch (e) { if (e instanceof Pending) return false; throw e; }
}
async function resolveAsDone(eng, v, was) {
  if (v === null || typeof v !== "object") return v;
  if (isPlaceholder(v)) {
    const spec = v.$id, fam = spec && lookupFamily(spec);
    if (!fam || fam === "folder" || spec.compendium !== undefined || typeof was !== "string") return resolve(eng, v);
    const parent = TOP.includes(fam) ? null : await lookupParent(eng, spec, fam);
    if (parent && (await stillThere(eng, { family: fam, parent, id: was }))) return was;
    try { return await lookup(eng, spec); }
    catch (e) {
      if (e instanceof StopError && (parent || (await stillThere(eng, { family: fam, id: was })))) return was;
      throw e;
    }
  }
  if (Array.isArray(v)) { const out = []; for (const [i, x] of v.entries()) out.push(await resolveAsDone(eng, x, was?.[i])); return out; }
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = await resolveAsDone(eng, x, was?.[k]);
  return out;
}
function ledgerHit(eng, step) {
  const e = eng.ledger[step.id];
  return e && e.hash === stepHash(step) ? e : null;
}
async function stillThere(eng, made) {
  if (!made?.id) return true;
  try { return !!(made.parent ? await eng.getEmbedded(made.family, made.parent, made.id) : await eng.get(made.family, made.id)); }
  catch { return false; }
}

const today = (eng) => eng.deps.now().toISOString().slice(0, 10);

async function binFolder(eng, fam) {
  const type = DOC_TYPE[fam];
  for (const id of await folderIds(eng, type, BIN)) {
    const f = findDoc(await eng.call("folder.get", { folderId: id }));
    if (f?.flags?.world?.buildBin) return id;
  }
  return null;
}

async function findInBin(eng, fam, name) {
  const bins = await folderIds(eng, DOC_TYPE[fam], BIN);
  const rows = (await eng.listAll(`${fam}.list`, { name: BIN_PREFIX + name })).filter((d) => d.name === BIN_PREFIX + name && bins.includes(d.folder));
  return rows;
}

async function tokensOfActor(eng, actorId) {
  const out = [];
  for (const s of await eng.listAll("scene.list")) {
    for (const t of await eng.listAll("scene.token.list", { sceneId: s.id })) if (t.actorId === actorId) out.push({ sceneId: s.id, scene: s.name, tokenId: t.id, name: t.name });
  }
  return out;
}

// One World CLI write: rehearsed (dry run), then done when the mode is "run".
async function write(eng, entry, command, params) {
  const dry = await eng.call(command, { ...params, dryRun: true });
  entry.ops.push({ command, rehearsed: true, approvalRequired: !!dry?.approvalRequired });
  if (dry?.approvalRequired) throw new StopError(`${command} would wait for a click in the hidden window: the browser policy is not the runner's`);
  if (eng.mode !== "run") return null;
  let res;
  // the dry run passed, so a failure now may have left the change half made (World CLI's own
  // "stored a different value" check, a timeout): the ledger keeps it, and a rerun stops there
  try { res = await eng.call(command, params); } catch (e) { entry.uncertain = { command, code: e.code ?? "ERROR" }; throw e; }
  entry.ops[entry.ops.length - 1].done = true;
  return res;
}

function fitToSchema(schema, v, top = true) {
  if (v === null || typeof v !== "object" || Array.isArray(v) || !schema?.properties) return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (top && (k === "id" || k === "_id")) continue;
    if (["compendiumSource", "duplicateSource", "itemCount", "effectCount", "ownership"].includes(k)) continue;
    const ps = schema.properties[k];
    if (ps) {
      const f = fitToSchema(ps, x, false);
      if (f !== undefined && validate(ps, f).length === 0) out[k] = f;
    } else if (schema.additionalProperties !== false && x !== null) out[k] = x;
  }
  return out;
}

// ---------- the steps

async function doStep(eng, step, entry) {
  const kind = stepKind(step);
  const hit = ledgerHit(eng, step);
  if (hit?.uncertain)
    throw new StopError(`step "${step.id}" failed part-way in an earlier run (${hit.at}: ${hit.uncertain.command} ${hit.uncertain.code}), so it may be half made: read what is there (read mode), then mend the step in the file (or drop it) before running again`);
  if (hit && (await stillThere(eng, hit.made)) && (await sameInputs(eng, step, hit))) {
    eng.results[step.id] = hit.result;
    if (hit.made?.id) eng.made.add(`${hit.made.family}:${hit.made.id}`);
    entry.status = "skipped"; entry.notes.push(`done in an earlier run (${hit.at ?? "date unknown"})`);
    return;
  }
  if (kind === "read") {
    const params = await resolve(eng, step.params ?? {});
    const res = await eng.call(step.read, params);
    eng.results[step.id] = res;
    const d = findDoc(res), l = findList(res);
    entry.status = "read"; entry.summary = d ? `${d.name ?? ""} ${d.id}`.trim() : l ? `${l.length} row(s)` : "ok";
    return;
  }
  if (kind === "command") return doCommand(eng, step, entry);
  if (kind === "bin") return doBin(eng, step, entry);
  if (kind === "unbin") return doUnbin(eng, step, entry);
  if (kind === "remove") return doRemove(eng, step, entry);
}

function remember(eng, step, entry, result, made = null, extra = {}) {
  eng.results[step.id] = result;
  if (made?.id) { eng.made.add(`${made.family}:${made.id}`); entry.made = made; }
  entry.status = "done";
  eng.ledger[step.id] = { hash: stepHash(step), result, made, at: eng.deps.now().toISOString(), ...extra };
}

async function doCommand(eng, step, entry) {
  const command = step.command;
  const fam = familyOf(command), verb = verbOf(command);
  const params = await resolve(eng, step.params ?? {});
  entry.command = command;
  const make = MAKE_VERBS.includes(verb);
  if (make && isTopFamily(fam)) {
    const there = await findExisting(eng, command, params);
    if (there) {
      eng.results[step.id] = { [resultKey(fam)]: { id: there.id, name: there.name } };
      eng.made.add(`${fam}:${there.id}`);
      entry.status = "skipped"; entry.notes.push(`"${there.name}" is already there (${there.id})`);
      return;
    }
  }
  const targets = await describe(eng, targetsOf(eng, command, params));
  entry.targets = targets;
  entry.actors = await guardActors(eng, await touchedActors(eng, command, params, targets));
  if (eng.mode === "look") { entry.status = "would run"; eng.pendingSteps.add(step.id); return; }
  if (eng.mode === "run") await saveBefore(eng, targets);
  const res = await write(eng, entry, command, params);
  if (eng.mode !== "run") { entry.status = "rehearsed"; eng.pendingSteps.add(step.id); return; }
  const doc = findDoc(res);
  const made = make ? { family: fam, id: doc?.id ?? null, ...(isTopFamily(fam) ? {} : { parent: params[idKeys(eng.registry, command)[0]] }) } : null;
  entry.params = params;
  remember(eng, step, entry, res, made, { command, params, targets });
}

async function doBin(eng, step, entry) {
  const fam = Object.keys(step.bin).find((k) => k !== "in");
  const ref = step.bin[fam];
  let id;
  if (typeof ref === "string") {
    const spec = { [fam]: ref, ...("in" in step.bin ? { in: step.bin.in } : {}) };
    try { id = await lookup(eng, spec); }
    catch (e) {
      if (e instanceof StopError && (await findInBin(eng, fam, ref)).length === 1) {
        entry.status = "skipped"; entry.notes.push(`"${ref}" is already in the bin`);
        eng.results[step.id] = { [fam]: { id: (await findInBin(eng, fam, ref))[0].id } };
        return;
      }
      throw e;
    }
  } else id = await resolve(eng, ref);
  const doc = await eng.get(fam, id);
  if (!doc) throw new StopError(`${fam} ${id} not found`);
  entry.targets = [{ family: fam, id, name: doc.name, role: "target" }];
  if (doc.flags?.world?.buildBin) { entry.status = "skipped"; entry.notes.push(`"${doc.name}" is already in the bin`); eng.results[step.id] = { [fam]: { id } }; return; }
  if (fam === "scene" && doc.active) throw new StopError(`"${doc.name}" is the active scene, and the active scene is never binned`);
  if (fam === "actor") entry.actors = await guardActors(eng, [id]);
  const tokens = fam === "actor" ? await tokensOfActor(eng, id) : [];
  if (tokens.length) {
    entry.tokens = tokens;
    if (!step.tokens) throw new StopError(`${tokens.length} token(s) of "${doc.name}" stand on scenes (${tokens.map((t) => t.scene).join(", ")}): the step must say "tokens": "leave" or "remove"`);
  }
  try {
    const refs = await eng.call("world.references", { uuid: `${DOC_TYPE[fam]}.${id}` });
    entry.references = (findList(refs) ?? []).slice(0, 20);
  } catch (e) { entry.notes.push(`references not read: ${e.message}`); }
  const flag = { name: doc.name, folder: doc.folder ?? null, by: eng.change.build, at: today(eng) };
  if (fam === "scene") flag.navigation = !!doc.navigation;
  const patch = { name: BIN_PREFIX + doc.name, flags: { world: { buildBin: flag } }, ...(fam === "scene" ? { navigation: false } : {}) };
  const [k] = idKeys(eng.registry, `${fam}.update`);
  if (eng.mode === "look") { entry.status = "would bin"; eng.pendingSteps.add(step.id); return; }
  if (eng.mode === "run") await saveBefore(eng, entry.targets);
  if (step.tokens === "remove") for (const t of tokens) {
    if (eng.mode === "run") await saveBefore(eng, [{ family: "scene", id: t.sceneId, role: "parent" }]);
    const data = await eng.getEmbedded("scene.token", t.sceneId, t.tokenId);
    await write(eng, entry, "scene.token.delete", { sceneId: t.sceneId, tokenId: t.tokenId });
    if (eng.mode === "run") (entry.removed ??= []).push({ family: "scene.token", parent: t.sceneId, id: t.tokenId, data });
  }
  let folderId = await binFolder(eng, fam);
  if (!folderId) {
    const res = await write(eng, entry, "folder.create", { data: { name: BIN, type: DOC_TYPE[fam], color: "#5a3a1a", flags: { world: { buildBin: true } } } });
    folderId = findDoc(res)?.id ?? null;
  }
  const res = await write(eng, entry, `${fam}.update`, { [k]: id, patch: folderId ? { ...patch, folder: folderId } : patch });
  if (eng.mode !== "run") { entry.status = "rehearsed"; eng.pendingSteps.add(step.id); return; }
  remember(eng, step, entry, res ?? { [fam]: { id } }, null, { bin: { family: fam, id }, removed: entry.removed ?? [] });
}

async function doUnbin(eng, step, entry) {
  const fam = Object.keys(step.unbin)[0];
  const ref = step.unbin[fam];
  let id;
  if (typeof ref === "string") {
    const rows = await findInBin(eng, fam, ref);
    if (rows.length !== 1) {
      const out = (await eng.listAll(`${fam}.list`, { name: ref })).filter((d) => d.name === ref);
      if (!rows.length && out.length === 1) {
        const d = await eng.get(fam, out[0].id);
        if (!d?.flags?.world?.buildBin) { entry.status = "skipped"; entry.notes.push(`"${ref}" is not in the bin`); eng.results[step.id] = { [fam]: { id: d.id } }; return; }
      }
      throw new StopError(`unbin ${fam} "${ref}": ${rows.length ? `${rows.length} in the bin` : "not in the bin"}`);
    }
    id = rows[0].id;
  } else id = await resolve(eng, ref);
  const doc = await eng.get(fam, id);
  const flag = doc?.flags?.world?.buildBin;
  if (!flag) throw new StopError(`${fam} ${id} has no bin flag, so the runner does not know where it goes back`);
  entry.targets = [{ family: fam, id, name: doc.name, role: "target" }];
  if (fam === "actor") entry.actors = await guardActors(eng, [id]);
  let folder = flag.folder ?? null;
  if (folder) {
    try { await eng.call("folder.get", { folderId: folder }); }
    catch { entry.notes.push(`its old folder ${folder} is gone; it goes back to the top`); folder = null; }
  }
  const patch = { name: flag.name, folder, flags: { world: { "-=buildBin": null } }, ...(fam === "scene" ? { navigation: flag.navigation ?? true } : {}) };
  const [k] = idKeys(eng.registry, `${fam}.update`);
  if (eng.mode === "look") { entry.status = "would unbin"; eng.pendingSteps.add(step.id); return; }
  if (eng.mode === "run") await saveBefore(eng, entry.targets);
  const res = await write(eng, entry, `${fam}.update`, { [k]: id, patch });
  if (eng.mode !== "run") { entry.status = "rehearsed"; eng.pendingSteps.add(step.id); return; }
  remember(eng, step, entry, res, null, { unbin: { family: fam, id } });
}

async function doRemove(eng, step, entry) {
  const fam = Object.keys(step.remove).find((k) => k !== "of");
  const parentFam = topOf(fam);
  const parent = typeof step.remove.of === "string" ? await lookup(eng, { [parentFam]: step.remove.of }) : await resolve(eng, step.remove.of);
  const id = await resolve(eng, step.remove[fam]);
  const data = await eng.getEmbedded(fam, parent, id);
  if (!data) throw new StopError(`${fam} ${id} is not on ${parentFam} ${parent}`);
  entry.targets = [{ family: parentFam, id: parent, role: "parent" }, { family: fam, id, parent, name: data.name ?? null, role: "target" }];
  const actorIds = parentFam === "actor" ? [parent] : fam === "scene.token" && data.actorLink ? [data.actorId] : [];
  entry.actors = await guardActors(eng, actorIds);
  const hits = await eng.deps.searchKit([id]);
  if (hits.length) {
    const w = `${fam} ${id} is named in the DM kit (${hits.map((h) => `${h.file}:${h.line}`).join(", ")}): this build must update that file too`;
    entry.notes.push(w); eng.report.warnings.push(w);
  }
  if (eng.mode === "look") { entry.status = "would remove"; eng.pendingSteps.add(step.id); return; }
  if (eng.mode === "run") await saveBefore(eng, [{ family: parentFam, id: parent, role: "parent" }]);
  const [pk, ck] = idKeys(eng.registry, `${fam}.delete`);
  const res = await write(eng, entry, `${fam}.delete`, { [pk]: parent, [ck]: id });
  if (eng.mode !== "run") { entry.status = "rehearsed"; eng.pendingSteps.add(step.id); return; }
  entry.removed = [{ family: fam, parent, id, data }];
  remember(eng, step, entry, res ?? { id }, null, { removed: entry.removed });
}

// ---------- checks

export async function runChecks(eng) {
  const out = [];
  for (const [i, c] of (eng.change.check ?? []).entries()) {
    const row = { n: i + 1, read: c.read, ok: false };
    try {
      const res = await eng.call(c.read, await resolve(eng, c.params ?? {}));
      const e = c.expect, why = [];
      if ("count" in e) {
        const n = typeof res?.total === "number" ? res.total : (findList(res)?.length ?? null);
        if (n !== e.count) why.push(`count ${n}, expected ${e.count}`);
      }
      for (const [p, want] of Object.entries(e.equals ?? {})) {
        const got = getPath(res, p);
        if (JSON.stringify(got) !== JSON.stringify(want)) why.push(`${p} is ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
      }
      if ("exists" in e && getPath(res, e.exists) === undefined) why.push(`${e.exists} is missing`);
      row.ok = !why.length; if (why.length) row.why = why.join("; ");
    } catch (err) { row.why = err.message; }
    out.push(row);
  }
  return out;
}

// ---------- connecting and the locks

export async function checkConnection(eng, policyJson) {
  const info = await eng.call("system.info", {});
  const cli = await eng.deps.cliVersion();
  const problems = [];
  if (info?.world?.id !== "malus") problems.push(`world is "${info?.world?.id}", not malus`);
  if (info?.user?.name !== "Claude" || !info?.user?.isGM) problems.push(`the bridge is held by "${info?.user?.name}", not the hidden Claude login`);
  if (info?.module?.version !== PINNED) problems.push(`module is ${info?.module?.version}, the pin is ${PINNED}`);
  if (cli !== PINNED) problems.push(`the tool is ${cli}, the pin is ${PINNED}`);
  const connection = {
    world: info?.world?.id, user: info?.user?.name, foundry: info?.foundry?.version,
    system: `${info?.system?.id} ${info?.system?.version}`, module: info?.module?.version, cli,
  };
  if (problems.length) throw new StopError(`connection check failed: ${problems.join("; ")}`, connection);
  const live = await eng.call("policy.snapshot", {});
  const diff = comparePolicy(live, expectedPolicy(eng.registry, policyJson));
  if (diff.length) throw new StopError(`the hidden login's command policy differs from tools/world-cli/policy.json: ${diff.join("; ")}`, connection);
  return connection;
}

// ---------------------------------------------------------------- the modes

const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-");

// mode: "look" | "rehearse" | "run". Returns the report (also written to the run folder).
export async function runFile({ change, fileName, registry, rules, policyJson, deps, mode }) {
  const fileBase = String(fileName ?? "change.json").replace(/\.json$/, "");
  const started = deps.now();
  const runDir = deps.join(deps.runsDir, fileBase, `${stamp(started)}-${mode}`);
  const ledgerFile = deps.join(deps.runsDir, fileBase, "ledger.json");
  const report = { file: fileName, mode, build: change?.build, why: change?.why, startedAt: started.toISOString(), runDir, ok: false, steps: [], checks: [], warnings: [] };
  const finish = async () => {
    report.endedAt = deps.now().toISOString();
    try { await deps.writeJson(deps.join(runDir, "report.json"), report); } catch (e) { report.warnings.push(`report not saved: ${e.message}`); }
    return report;
  };
  const l = lint(change, { registry, rules, fileName });
  report.warnings.push(...l.warnings);
  if (l.errors.length) { report.stoppedAt = "lint"; report.errors = l.errors; return finish(); }

  const game = await deps.gameState();
  if (game !== "off") { report.stoppedAt = "game check"; report.errors = [`game check says "${game}": nothing runs while a player is in (or when it cannot tell)`]; return finish(); }

  let helper;
  try { helper = await deps.startHelper(); }
  catch (e) { report.stoppedAt = "helper"; report.errors = [e.message]; return finish(); }
  report.helper = { reloaded: !!helper.reloaded };
  const ledger = (await deps.readJson(ledgerFile)) ?? {};
  try {
    const eng = createEngine({ change, fileBase, registry, rules, deps, ledger, runDir });
    eng.report = report;
    try { report.connection = await checkConnection(eng, policyJson); }
    catch (e) { report.stoppedAt = "connection"; report.errors = [e.message]; return await finish(); }

    // rehearse (or look) the whole file first
    eng.mode = mode === "look" ? "look" : "rehearse";
    if (!(await walk(eng, report.steps))) return await finish();
    if (mode !== "run") { report.ok = true; return await finish(); }

    // the real run
    report.rehearsal = report.steps; report.steps = [];
    const live = createEngine({ change, fileBase, registry, rules, deps, ledger, runDir });
    live.report = report; live.mode = "run"; live.party = eng.party;
    if (change.steps.every((s) => stepKind(s) === "read")) report.backup = { skipped: "every step is a read" };
    else {
      try { report.backup = await deps.backupWorld(runDir); }
      catch (e) { report.stoppedAt = "backup"; report.errors = [`world backup failed, nothing changed: ${e.message}`]; return await finish(); }
    }
    const ok = await walk(live, report.steps);
    await deps.writeJson(ledgerFile, ledger);
    if (!ok) return await finish();
    report.checks = await runChecks(live);
    report.ok = report.checks.every((c) => c.ok);
    if (!report.ok) report.stoppedAt = "check";
    return await finish();
  } finally {
    try { await helper.stop(); } catch (e) { report.warnings.push(`helper did not stop cleanly: ${e.message}`); }
  }
}

async function walk(eng, rows) {
  for (const step of eng.change.steps) {
    const entry = { id: step.id, kind: stepKind(step), status: null, ops: [], notes: [] };
    rows.push(entry);
    try { await doStep(eng, step, entry); }
    catch (e) {
      if (e instanceof Pending) { entry.status = "waits"; entry.notes.push(`rehearsed when its turn comes: ${e.message}`); eng.pendingSteps.add(step.id); continue; }
      entry.status = "failed";
      entry.error = { message: e.message, ...(e.code ? { code: e.code } : {}), ...(e.details ? { details: e.details } : {}) };
      if (entry.uncertain && eng.mode === "run") {
        eng.ledger[step.id] = { hash: stepHash(step), uncertain: entry.uncertain, at: eng.deps.now().toISOString() };
        entry.notes.push("the real write failed after its dry run passed: the change may be half made; the record keeps it, and a rerun of this step stops until it is mended");
      }
      eng.report.stoppedAt = step.id;
      return false;
    }
  }
  return true;
}

// ---------- restore: undo what one run did (or one of its steps), from its own records

export function restorePatch(stepPatch, before) {
  const out = {};
  const walkP = (p, prefix) => {
    for (const [k, v] of Object.entries(p ?? {})) {
      const del = k.startsWith("-="), rep = k.startsWith("==");
      const key = del || rep ? k.slice(2) : k;
      const pathArr = [...prefix, key];
      if (!del && !rep && v && typeof v === "object" && !Array.isArray(v)) { walkP(v, pathArr); continue; }
      const had = getPath(before, pathArr.join("."));
      let o = out;
      for (const seg of pathArr.slice(0, -1)) o = o[seg] ??= {};
      if (had === undefined) o[`-=${key}`] = null; else o[key] = clone(had);
    }
  };
  walkP(stepPatch, []);
  return out;
}

export async function restoreRun({ runDir, stepId, registry, rules, policyJson, deps }) {
  const report = await deps.readJson(deps.join(runDir, "report.json"));
  const out = { runDir, mode: "restore", startedAt: deps.now().toISOString(), ok: false, steps: [], warnings: [] };
  if (!report || report.mode !== "run") { out.errors = ["that folder holds no run report"]; return out; }
  const game = await deps.gameState();
  if (game !== "off") { out.errors = [`game check says "${game}"`]; return out; }
  const helper = await deps.startHelper();
  try {
    const eng = createEngine({ change: { pcs: [], build: `restore of ${report.file}`, steps: [] }, registry, rules, deps, runDir });
    eng.mode = "run"; eng.report = out;
    await checkConnection(eng, policyJson);
    out.backup = await deps.backupWorld(runDir);
    const done = report.steps.filter((s) => s.status === "done" && (!stepId || s.id === stepId)).reverse();
    if (!done.length) { out.errors = [`nothing to restore${stepId ? ` for step "${stepId}"` : ""}`]; return out; }
    for (const s of done) {
      const row = { id: s.id, kind: s.kind, ops: [], notes: [] };
      out.steps.push(row);
      try { await restoreStep(eng, s, row, runDir); row.status = "restored"; }
      catch (e) { row.status = "failed"; row.error = e.message; out.stoppedAt = s.id; break; }
    }
    out.ok = !out.stoppedAt;
    return out;
  } finally {
    await helper.stop();
    out.endedAt = deps.now().toISOString();
    try { await deps.writeJson(deps.join(runDir, `restore-${stamp(deps.now())}.json`), out); } catch {}
  }
}

async function restoreStep(eng, s, row, runDir) {
  const before = async (family, id) => (await eng.deps.readJson(eng.deps.join(runDir, "before", `${family}-${id}.json`)));
  if (s.kind === "remove" || s.removed?.length) {
    for (const r of s.removed ?? []) {
      const cmd = `${r.family}.create`;
      const [pk] = idKeys(eng.registry, cmd);
      const data = fitToSchema(eng.registry[cmd].params.properties.data, r.data);
      const res = await write(eng, row, cmd, { [pk]: r.parent, data });
      row.notes.push(`${r.family} ${r.id} came back as ${findDoc(res)?.id} (a new id)`);
    }
    if (s.kind === "remove") return;
  }
  if (s.kind === "bin" || s.kind === "unbin") {
    const { family: fam, id } = s.targets.find((t) => t.role === "target");
    const [k] = idKeys(eng.registry, `${fam}.update`);
    if (s.kind === "bin") {
      // take it out of the bin again: name, folder and navigation from its bin flag
      const doc = await eng.get(fam, id);
      const flag = doc?.flags?.world?.buildBin;
      if (!flag) { row.notes.push(`${fam} ${id} is no longer in the bin`); return; }
      await write(eng, row, `${fam}.update`, { [k]: id, patch: { name: flag.name, folder: flag.folder ?? null, flags: { world: { "-=buildBin": null } }, ...(fam === "scene" ? { navigation: flag.navigation ?? true } : {}) } });
      return;
    }
    // put it back in the bin the unbin took it out of: the before copy holds that state
    const b = (await before(fam, id))?.doc;
    if (!b) throw new StopError(`no before copy of ${fam} ${id}`);
    await write(eng, row, `${fam}.update`, { [k]: id, patch: { name: b.name, folder: b.folder ?? null, flags: { world: { buildBin: b.flags?.world?.buildBin } }, ...(fam === "scene" ? { navigation: !!b.navigation } : {}) } });
    return;
  }
  if (s.kind !== "command") return;
  const command = s.command, fam = familyOf(command), verb = verbOf(command);
  if (s.made?.id) {
    if (isTopFamily(fam) && fam !== "folder") {
      const doc = await eng.get(fam, s.made.id);
      const [k] = idKeys(eng.registry, `${fam}.update`);
      await write(eng, row, `${fam}.update`, { [k]: s.made.id, patch: { name: BIN_PREFIX + doc.name, flags: { world: { buildBin: { name: doc.name, folder: doc.folder ?? null, by: `restore of ${s.id}`, at: today(eng) } } } } });
      row.notes.push(`${fam} ${s.made.id} renamed into the bin (move it into "${BIN}" with bin-list's help, or leave it)`);
    } else if (REMOVABLE.includes(fam)) {
      const [pk, ck] = idKeys(eng.registry, `${fam}.delete`);
      await write(eng, row, `${fam}.delete`, { [pk]: s.made.parent, [ck]: s.made.id });
    } else row.notes.push(`${fam} ${s.made.id} left in place: not removable (decision 7)`);
    return;
  }
  const params = s.params ?? {};
  if (fam.endsWith(".ownership")) {
    const t = s.targets[0];
    const b = (await before(t.family, t.id))?.doc;
    const own = params.pageId ? b?.pages?.find((p) => p.id === params.pageId)?.ownership : b?.ownership;
    const back = { ...Object.fromEntries(Object.entries(params).filter(([k]) => /Id$/.test(k))) };
    if ("default" in params) back.default = own?.default ?? 0;
    if (params.users) back.users = Object.fromEntries(Object.keys(params.users).map((u) => [u, own?.[u] ?? 0]));
    await write(eng, row, command, back);
    return;
  }
  if (verb === "update") {
    const keys = idKeys(eng.registry, command);
    const parentT = s.targets.find((t) => t.role === "parent" || (t.role === "target" && !t.parent));
    const b = await before(parentT.family, parentT.id);
    let beforeDoc = b?.doc;
    if (keys.length > 1) {
      const kind = fam.split(".").slice(1).join(".");
      const id = params[keys[1]];
      beforeDoc = b?.placeables?.[kind]?.find((x) => x.id === id)
        ?? b?.doc?.items?.find((x) => x.id === id) ?? b?.doc?.effects?.find((x) => x.id === id) ?? b?.doc?.pages?.find((x) => x.id === id)
        ?? b?.doc?.results?.find((x) => x.id === id) ?? b?.doc?.sounds?.find((x) => x.id === id);
    }
    if (!beforeDoc) throw new StopError(`no before copy for ${command} ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, params[k]])))}`);
    await write(eng, row, command, { ...Object.fromEntries(keys.map((k) => [k, params[k]])), patch: restorePatch(params.patch, beforeDoc) });
  }
}

// ---------- the Build bin, listed

export async function binList(eng) {
  const out = [];
  for (const fam of TOP) {
    const bins = await folderIds(eng, DOC_TYPE[fam], BIN);
    if (!bins.length) continue;
    const rows = (await eng.listAll(`${fam}.list`)).filter((d) => bins.includes(d.folder));
    for (const r of rows) {
      const d = await eng.get(fam, r.id);
      const f = d?.flags?.world?.buildBin ?? {};
      out.push({ family: fam, id: r.id, name: d?.name, was: f.name, by: f.by, at: f.at });
    }
  }
  return out;
}
