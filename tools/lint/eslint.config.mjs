// The code checker's rules (ESLint flat config), read by tools/lint/lint.mjs. Thread "Find modding tools worth
// installing", 2026-12-17. A cloud check only: nothing here is installed or run on the PC.
//
// Only rules that mean a real slip are on: a name nothing defines, a key written twice, code that cannot run,
// a test that is always true. Style, unused names and anything that fired on working code are off, so a line
// this prints is worth reading. To add a rule, run it over the repo first and keep it only if what it finds is real.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import globals from "globals";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const NARRATOR = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");

// Foundry's own global names, each one seen working in Foundry 14.370. Foundry 13 and 14 moved many old globals
// under `foundry.*`, so a name is added here only once it is seen to exist in the running version (the PC step,
// or Foundry's v14 API pages): a wrong name is then caught in the cloud, not in the game.
const FOUNDRY = ["game", "canvas", "ui", "foundry", "Hooks", "CONFIG", "CONST", "PIXI",
  "Actor", "Item", "Scene", "Folder", "JournalEntry", "Journal", "Macro", "Playlist", "User", "ChatMessage", "Combat", "Roll",
  "fromUuid", "fromUuidSync", "getDocumentClass", "FilePicker", "AudioHelper"];
// What the installed modules and the game system put on the page.
const MODULE_GLOBALS = ["Sequencer", "Sequence", "CALENDARIA", "FXMASTER", "NarratorTools", "warhammer"];
// Ours without the Malus name: the click on the map (map-point.js).
const OWN = ["MapPoint"];

// The narrator module's own globals (globalThis.MalusFight = ...), read from its files so a new one is known at once.
function narratorGlobals() {
  const names = new Set();
  let files = [];
  try { files = readdirSync(NARRATOR).filter((f) => f.endsWith(".js")); } catch { /* the module folder is missing: no names */ }
  for (const f of files)
    for (const m of readFileSync(path.join(NARRATOR, f), "utf8").matchAll(/\b(?:globalThis|window)\.(Malus[A-Za-z0-9]+)\s*(?:\?\?=|\|\|=|=)(?!=)/g)) names.add(m[1]);
  return [...names];
}

const readonly = (names) => Object.fromEntries(names.map((n) => [n, "readonly"]));
const TABLE = { ...readonly(FOUNDRY), ...readonly(MODULE_GLOBALS), ...readonly(OWN), ...readonly(narratorGlobals()) };

// The browser has globals with everyday names (`name`, `status`, `length`, `event`, `top`...), so a forgotten
// `const name = ...` would pass as "defined". These are refused bare; the real thing is `window.name`.
const LOOSE = ["blur", "close", "closed", "defaultStatus", "defaultstatus", "event", "external", "find", "focus", "frameElement", "frames",
  "history", "innerHeight", "innerWidth", "length", "locationbar", "menubar", "moveBy", "moveTo", "name", "onblur", "onerror",
  "onfocus", "onload", "onresize", "onunload", "open", "opener", "opera", "outerHeight", "outerWidth", "pageXOffset", "pageYOffset",
  "parent", "print", "resizeBy", "resizeTo", "screen", "screenLeft", "screenTop", "screenX", "screenY", "scroll", "scrollbars",
  "scrollBy", "scrollTo", "scrollX", "scrollY", "self", "status", "statusbar", "stop", "toolbar", "top"]
  .map((name) => ({ name, message: `Nothing here defines it; the browser's own is window.${name}.` }));

const RULES = {
  "no-undef": "error",
  "no-dupe-keys": "error",
  "no-dupe-class-members": "error",
  "no-dupe-else-if": "error",
  "no-duplicate-case": "error",
  "no-unreachable": "error",
  "no-const-assign": "error",
  "no-import-assign": "error",
  "no-func-assign": "error",
  "no-class-assign": "error",
  "no-ex-assign": "error",
  "no-global-assign": "error",
  "no-self-assign": ["error", { props: false }],   // `x.sort = x.sort` is how a test pokes a setter
  "no-self-compare": "error",
  "no-cond-assign": "error",
  "no-constant-binary-expression": "error",
  "no-unsafe-optional-chaining": "error",
  "no-unsafe-negation": "error",
  "no-compare-neg-zero": "error",
  "use-isnan": "error",
  "valid-typeof": "error",
  "for-direction": "error",
  "getter-return": "error",
  "no-setter-return": "error",
  "array-callback-return": "error",
  "no-async-promise-executor": "error",
  "require-yield": "error",
  "constructor-super": "error",
  "no-this-before-super": "error",
  "no-obj-calls": "error",
  "no-new-native-nonconstructor": "error",
  "no-shadow-restricted-names": "error",
  "no-sparse-arrays": "error",
  "no-empty-pattern": "error",
  "no-loss-of-precision": "error",
  "no-unexpected-multiline": "error",
  "no-invalid-regexp": "error",
  "no-empty-character-class": "error",
  "no-misleading-character-class": "error",
  "no-useless-backreference": "error",
  "no-irregular-whitespace": ["error", { skipStrings: true, skipComments: true, skipRegExps: true, skipTemplates: true }],
  "no-restricted-globals": ["error", ...LOOSE],
};

export default [
  // Tools, tests and PC test scripts run in Node, and a PC test script also holds code it sends to the Foundry page.
  { files: ["**/*.js", "**/*.mjs"],
    linterOptions: { reportUnusedDisableDirectives: "off" },
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.browser, ...globals.node, ...TABLE } },
    rules: RULES },
  // What runs only in Foundry's page: the narrator module, the world macros and the scripts they load. No Node names,
  // but `module`, which two of them test for so that a Node test can load them.
  { files: ["dm-kit/voice/**/*.js", "dm-kit/foundry/**/*.js", "foundry-macros/**/*.js"],
    languageOptions: { globals: { ...Object.fromEntries(Object.keys(globals.node).map((n) => [n, "off"])), ...globals.browser, ...TABLE, module: "readonly" } } },
];
