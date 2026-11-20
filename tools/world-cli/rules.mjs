// World CLI: the runner's own list (lock 1 of 2) and the checks that need no Foundry.
// Brief: project-files/briefs/world-cli.md ("The runner", "The two locks"). Used by
// tools/world-change.mjs and tools/world-cli/install.mjs; tested by tools/test/world-change.test.mjs.
//
// What a change file may do, decided by Dustin 2026-11-19 (decisions 2, 3, 7):
//   reads; create, update, clone, import-from-compendium and ownership.set for actors, items,
//   journals, scenes and what sits on a scene, folders, tables, playlists and cards.
//   Never: a delete (whole documents go to the Build bin), macros, settings, users, code, the screen.
//   The one way to a delete is the runner's `remove`, for things inside other things only.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const PINNED = "1.4.0";
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const COMMANDS_FILE = path.join(HERE, `commands-${PINNED}.json`);
export const POLICY_FILE = path.join(HERE, "policy.json");

// Foundry's document type for each family (folders are per type).
export const DOC_TYPE = {
  actor: "Actor", item: "Item", journal: "JournalEntry", scene: "Scene",
  table: "RollTable", playlist: "Playlist", cards: "Cards", macro: "Macro",
};
// Whole documents: these only ever go to the bin (decision 2).
export const TOP = ["actor", "item", "journal", "scene", "table", "playlist", "cards"];
// Things inside other things that `remove` may take away (decision 7).
export const REMOVABLE = [
  "scene.token", "scene.wall", "scene.light", "scene.sound", "scene.note", "scene.drawing",
  "scene.tile", "scene.region", "actor.item", "actor.effect", "journal.page", "table.result",
  "playlist.sound",
];
// Embedded families a `$id` lookup may name (they have names and a list command).
export const NAMED_EMBEDDED = [
  "scene.token", "scene.level", "scene.region", "actor.item", "actor.effect", "journal.page",
  "playlist.sound", "cards.card",
];
const SCENE_THINGS = ["token", "wall", "light", "sound", "note", "drawing", "tile", "region", "level"];
export const MAKE_VERBS = ["create", "clone", "import-from-compendium"];

function writeList() {
  const w = [];
  const add = (fam, verbs) => verbs.forEach((v) => w.push(`${fam}.${v}`));
  for (const f of TOP) { add(f, ["create", "update", "clone", "import-from-compendium"]); add(`${f}.ownership`, ["set"]); }
  add("actor.item", ["create", "update", "clone", "import-from-compendium"]);
  for (const f of ["actor.effect", "actor.item.effect", "item.effect", "table.result", "playlist.sound", "cards.card", "scene.region.behavior"])
    add(f, ["create", "update", "clone"]);
  for (const t of SCENE_THINGS) add(`scene.${t}`, ["create", "update", "clone"]);
  add("journal.page", ["create", "update"]);
  add("journal.category", ["create", "update"]);
  add("folder", ["create", "update"]);
  return w;
}

// Reads that only act on the screen or the table, or that a change file has no use for.
const READ_REFUSED = /^(canvas\.|chat\.|combat\.)|^(system\.reload|scene\.pull-users|journal\.show|image\.show|scene\.snapshot)$/;

export function loadRegistry(file = COMMANDS_FILE) {
  const json = JSON.parse(readFileSync(file, "utf8"));
  if (json.version !== PINNED) throw new Error(`${file} is for ${json.version}, the pin is ${PINNED}`);
  return json.commands;
}

export function makeRules(registry) {
  const writes = new Set(writeList().filter((c) => registry[c]));
  const reads = new Set(Object.keys(registry).filter((c) => !registry[c].mutation && !registry[c].hidden && !READ_REFUSED.test(c)));
  const removes = new Map(REMOVABLE.map((f) => [f, `${f}.delete`]));
  const why = (c) => whyRefused(c, registry, writes);
  return { registry, writes, reads, removes, whyRefused: why };
}

export function whyRefused(c, registry, writes) {
  if (!registry[c]) return `"${c}" is not a World CLI ${PINNED} command`;
  if (writes?.has(c)) return null;
  if (/\.delete(-many)?$/.test(c)) return `"${c}" deletes: a build never deletes from the world; use "bin" for a whole document, "remove" for a thing inside another (decisions 2 and 7)`;
  if (c === "macro.execute" || c.startsWith("scene.region.behavior.executable.")) return `"${c}" runs code: World CLI never runs code here (decision 3)`;
  if (c.startsWith("macro.")) return `"${c}" changes a macro: macros come from foundry-macros/macros.json through tools/deploy.ps1`;
  if (c.startsWith("setting.") && registry[c].mutation) return `"${c}" changes a setting (decision 3)`;
  if (c.startsWith("user.") && registry[c].mutation) return `"${c}" changes a user: never through World CLI`;
  if (c.startsWith("file.") && registry[c].mutation) return `"${c}" writes files: art and audio go the ways they go now`;
  if (/-many$/.test(c)) return `"${c}" is a bulk write: one command per step, so each is rehearsed and checked`;
  if (READ_REFUSED.test(c) || c === "game.pause") return `"${c}" acts on the table or a screen, not on world data`;
  if (!registry[c].mutation) return null;
  return `"${c}" is not on the runner's list (reads; create, update, clone, import, ownership)`;
}

// The browser's policy (lock 2) as the module stores it, and as policy.snapshot reports it.
export const POLICY_EXEMPT = ["system.ping", "system.info", "approval.await", "approval.cancel", "policy.snapshot"];
export function policyAllow(rules) {
  return [...new Set([...rules.reads, ...rules.writes, ...rules.removes.values(), "scene.snapshot"])].sort();
}
export function expectedPolicy(registry, policy) {
  const allow = new Set(policy.allow);
  const all = Object.keys(registry).filter((c) => !POLICY_EXEMPT.includes(c));
  return { approve: [], deny: all.filter((c) => !allow.has(c)).sort() };
}
// The value for the module's client setting fvtt-world-cli.commandPolicy (version 1).
export function policySetting(registry, policy) {
  const allow = new Set(policy.allow);
  const overrides = {};
  for (const c of Object.keys(registry)) if (!POLICY_EXEMPT.includes(c)) overrides[c] = allow.has(c) ? "allow" : "deny";
  return { version: 1, overrides };
}
// Compare a live policy.snapshot result with what policy.json says. [] means they agree.
export function comparePolicy(live, expected) {
  const out = [];
  const ap = [...(live?.approve ?? [])].sort(), de = [...(live?.deny ?? [])].sort();
  if (ap.length) out.push(`left on approve (nobody sits at the hidden window): ${ap.join(", ")}`);
  const want = new Set(expected.deny), have = new Set(de);
  const loose = expected.deny.filter((c) => !have.has(c));
  const tight = de.filter((c) => !want.has(c));
  if (loose.length) out.push(`allowed in the browser but denied in policy.json: ${loose.join(", ")}`);
  if (tight.length) out.push(`denied in the browser but allowed in policy.json: ${tight.join(", ")}`);
  return out;
}

// ---------- a small JSON Schema check (the keywords World CLI's schemas use) ----------

export const isPlaceholder = (v) => !!v && typeof v === "object" && !Array.isArray(v)
  && Object.keys(v).length === 1 && ("$id" in v || "$from" in v || "$pack" in v);

function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
}

export function validate(schema, value, at = "params", out = []) {
  if (isPlaceholder(value) || !schema || typeof schema !== "object") return out;
  const t = typeOf(value);
  if (schema.type !== undefined) {
    const types = [].concat(schema.type);
    if (!types.some((ty) => ty === t || (ty === "number" && t === "integer"))) {
      out.push(`${at} is ${t}, should be ${types.join(" or ")}`);
      return out;
    }
  }
  if ("const" in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) out.push(`${at} must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.some((e) => JSON.stringify(e) === JSON.stringify(value)))
    out.push(`${at} must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(", ")}`);
  if (schema.oneOf && !schema.oneOf.some((s) => validate(s, value, at, []).length === 0)) out.push(`${at} matches none of its allowed shapes`);
  if (t === "string") {
    const n = [...value].length;
    if (schema.minLength !== undefined && n < schema.minLength) out.push(`${at} is shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && n > schema.maxLength) out.push(`${at} is longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) out.push(`${at} does not match ${schema.pattern}`);
  }
  if (t === "number" || t === "integer") {
    if (schema.minimum !== undefined && value < schema.minimum) out.push(`${at} is below ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) out.push(`${at} is above ${schema.maximum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) out.push(`${at} must be above ${schema.exclusiveMinimum}`);
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) out.push(`${at} must be below ${schema.exclusiveMaximum}`);
  }
  if (t === "object") {
    for (const k of schema.required ?? []) if (!(k in value)) out.push(`${at}.${k} is missing`);
    const props = schema.properties ?? {};
    for (const [k, v] of Object.entries(value)) {
      if (schema.propertyNames) validate(schema.propertyNames, k, `${at} key "${k}"`, out);
      if (k in props) validate(props[k], v, `${at}.${k}`, out);
      else if (schema.additionalProperties === false) out.push(`${at}.${k} is not a field this command takes`);
      else if (schema.additionalProperties && typeof schema.additionalProperties === "object") validate(schema.additionalProperties, v, `${at}.${k}`, out);
    }
    if (schema.minProperties !== undefined && Object.keys(value).length < schema.minProperties) out.push(`${at} needs at least ${schema.minProperties} field(s)`);
  }
  if (t === "array") {
    if (schema.minItems !== undefined && value.length < schema.minItems) out.push(`${at} needs at least ${schema.minItems} item(s)`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) out.push(`${at} has more than ${schema.maxItems} items`);
    if (schema.items) value.forEach((v, i) => validate(schema.items, v, `${at}[${i}]`, out));
  }
  return out;
}

// The id field names a command takes, in order (parent first), from its schema.
export function idKeys(registry, command) {
  const req = registry[command]?.params?.required ?? [];
  return req.filter((k) => /Id$/.test(k));
}
