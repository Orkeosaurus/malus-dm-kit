// Malus Narrator: weapon ranges on the map, the Foundry side (issue #81, brief project-files/briefs/weapon-ranges.md).
// Dustin, 2026-11-27: "how do players know how far their weapon can fire", then "could ranges be shown"; his nine
// answers are the brief's "Decisions". Imported by narrator.js at load (not at "ready"), because two of its parts must
// be in place before then: Range Finder asks for adapters during "setup", and the band fix wraps the weapon model at
// "init", before any item is prepared.
//
// Three parts, all generic (nothing here knows a campaign, a place, a PC or a player):
//   C. The band gap fix: WFRP4e 10.1.2's range bands leave a one-yard hole between each pair, so a shot at 3.5 yd
//      matched no band and got no modifier. WeaponModel#computeRangeBands is wrapped once so the bands meet
//      (ranges-engine.js closeGaps). On the square grid maps (#83) the distance is always whole squares and the hole
//      is never hit; on a gridless map, and with elevation, it was.
//   B. The WFRP4e adapter for Range Finder (module "range-finder", pinned 1.0.3 by tools/range-finder/pin.json): five
//      rings or band outlines round the shooter from the system's own bands, a tag over each token the player can
//      see with the distance and the modifier the dialog would add, a ruler button beside each equipped ranged
//      weapon on the sheet's Combat tab, and the weapons in the token's right-click list. With Range Finder off or
//      missing its hook never fires: no button, no error, nothing else changes.
//   D. The warning past Extreme: an attack whose target is farther than the weapon reaches gets one plain warning
//      on the shooter's own screen, and the same line in the roll's dialog. Nothing is blocked, nothing added.
//   E. The look: once per browser, Range Finder's band style is set to outline only (decision 8); a player who then
//      picks filled bands keeps them.
// Tests: tools/test/ranges.test.mjs (the engine and this file on a mocked Foundry); in Foundry:
// dm-kit/build-test/ranges/test-ranges.mjs.
import { VERSION, closeGaps, shotAt, rangeSpec, listLabel, warningText, cellDistance, isYards, NOT_YARDS } from "./ranges-engine.js";

export const MODULE = "malus-narrator";
export const RANGE_FINDER = "range-finder";
export const PINNED = "1.0.3";
const MARK = Symbol.for("malus-narrator.ranges");
const LOOK_SETTING = "rangesLookSet";
const G = () => globalThis.game;
const state = { testNoFix: false, version: VERSION, gapFix: false, gapFixWhy: "not tried", adapter: false, warnWrap: false, warnings: 0, look: null };

// ---------------------------------------------------------------- C. the gap fix

// Wraps the weapon data model's computeRangeBands so its bands meet. Answers true when the wrap is on (now or before).
export function wrapBands(config = globalThis.CONFIG) {
  const model = config?.Item?.dataModels?.weapon;
  const proto = model?.prototype;
  if (typeof proto?.computeRangeBands !== "function") {
    state.gapFix = false;
    state.gapFixWhy = "the weapon model has no computeRangeBands (the system changed)";
    console.warn(`Malus Ranges | ${state.gapFixWhy}: the band gap stays; the rings follow the system's bands as they are`);
    return false;
  }
  if (!proto.computeRangeBands[MARK]) {
    const original = proto.computeRangeBands;
    const wrapped = function (...args) {
      const bands = original.apply(this, args);
      try { if (!state.testNoFix) closeGaps(bands); } catch (e) { console.warn("Malus Ranges | could not close the band gaps", e); }
      return bands;
    };
    wrapped[MARK] = true;
    proto.computeRangeBands = wrapped;
  }
  state.gapFix = true;
  state.gapFixWhy = "";
  return true;
}

// ---------------------------------------------------------------- B. the Range Finder adapter

const sceneUnits = () => globalThis.canvas?.scene?.grid?.units ?? "";
const engaged = (actor) => !!actor?.statuses?.has?.("engaged");
const isWeapon = (item) => item?.type === "weapon" && !!item.system?.range?.bands;
const centreCell = new WeakMap();   // spec -> the square the shooter's centre stands in (the system measures from it)

export function specFor({ actor, token, item, units } = {}) {
  if (!item) return rangeSpec(null);
  if (!isWeapon(item)) return rangeSpec(null, { itemName: item.name });
  const spec = rangeSpec(item.system.range.bands, { engaged: engaged(actor ?? item.actor), units: units ?? sceneUnits(), itemName: item.name });
  try {
    const grid = globalThis.canvas?.grid;
    if (token?.center && grid?.isSquare && typeof grid.getOffset === "function") centreCell.set(spec, grid.getOffset(token.center));
  } catch { /* measured from the token's squares instead */ }
  return spec;
}

// The squares in each band on a square grid: measured from the square the shooter's centre is in, by the scene's
// diagonal rule, as SquareGrid#measurePath measures the system's centre-to-centre distance.
export function cellMeasure(spec, unit = 2) {
  const rule = globalThis.canvas?.grid?.diagonals ?? 4;
  const from = centreCell.get(spec) ?? null;
  return Object.assign((origin, cell) => cellDistance(from ?? origin, cell, unit, rule), { bandSensitive: () => false });
}

// The tag's distance: token centre to token centre by the grid, exactly as WeaponDialog#_computeRangeModifiers.
export function distance(source, target) {
  const grid = globalThis.canvas?.grid;
  if (!grid?.measurePath || !source?.center || !target?.center) return NaN;
  return grid.measurePath([{ x: source.center.x, y: source.center.y }, { x: target.center.x, y: target.center.y }]).distance;
}

const itemsOf = (actor) => (actor?.items ? Array.from(actor.items.values?.() ?? actor.items) : []);

export const adapter = {
  id: "malus-wfrp4e",
  specFor,
  cellMeasure,
  distance,
  // The sheet's Combat tab, characters, NPCs and creatures (the V2 render hook fires for each class in the chain).
  // Only a player who owns the actor gets the button (decision 4); the GM owns every actor.
  rows: [{
    hooks: ["renderStandardWFRP4eActorSheet"],
    selector: ".weapon-list .list-row[data-uuid]",
    resolve: (el, app) => {
      const actor = app?.actor ?? app?.document ?? null;
      if (!actor?.isOwner) return null;
      const item = itemsOf(actor).find((i) => i.uuid === el.dataset.uuid) ?? null;
      return item ? { actor, item, actionIndex: null } : null;
    },
    host: (el) => el.querySelector(".list-name") ?? el,
  }],
  // The token's right-click list (Range Finder shows it to the token's owners only): every weapon with bands.
  listItems: (actor) => itemsOf(actor).filter(isWeapon).map((item) => ({ item, actionIndex: null, group: "attacks" })),
  rangeLabel: (spec) => listLabel(spec),
};

export function registerAdapter(api) {
  if (typeof api?.registerAdapter !== "function") return false;
  api.registerAdapter("wfrp4e", adapter);
  state.adapter = true;
  return true;
}

// ---------------------------------------------------------------- D. the warning past Extreme

const placeable = (t) => (t?.center ? t : t?.object?.center ? t.object : t?.document?.object?.center ? t.document.object : null);

// What to warn of for a weapon roll: the first target (the one the dialog reads) past the weapon's reach, or null.
export function pastReach(actor, weapon, context = {}, g = G()) {
  if (!weapon || !isWeapon(weapon) || context?.skipTargets || actor?.attacker) return null;
  const targets = context?.targets?.length ? context.targets : [...(g?.user?.targets ?? [])];
  const target = placeable(targets[0]);
  const shooter = actor?.getActiveTokens?.()?.[0] ?? null;
  if (!target || !shooter?.center) return null;
  const d = distance(shooter, target);
  const shot = shotAt(weapon.system.range.bands, d, { engaged: engaged(actor) });
  if (!shot?.outOfReach) return null;
  const name = target.document?.name ?? target.name ?? "";
  return { text: warningText({ target: name, weapon: weapon.name, distance: d, reach: shot.reach }), distance: d, reach: shot.reach };
}

export function wrapWarning(config = globalThis.CONFIG) {
  const proto = config?.Actor?.documentClass?.prototype;
  if (typeof proto?.setupWeapon !== "function") return false;
  if (!proto.setupWeapon[MARK]) {
    const original = proto.setupWeapon;
    const wrapped = function (weapon, context = {}, ...rest) {
      try {
        const w = pastReach(this, weapon, context);
        if (w) { state.warnings++; globalThis.ui?.notifications?.warn?.(w.text); }
      } catch (e) { console.warn("Malus Ranges | the range warning failed", e); }
      return original.call(this, weapon, context, ...rest);
    };
    wrapped[MARK] = true;
    proto.setupWeapon = wrapped;
  }
  state.warnWrap = true;
  return true;
}

// The same line inside the weapon roll's dialog, at the top of its form, once.
export function onDialogRender(app, element) {
  try {
    const root = element instanceof HTMLElement ? element : element?.[0] ?? app?.element;
    if (!root?.querySelector || root.querySelector(".malus-range-warn")) return;
    const target = app?.data?.targets?.[0];
    const w = pastReach(app?.actor, app?.weapon ?? app?.item, { targets: target ? [target] : [] });
    if (!w) return;
    const p = root.ownerDocument.createElement("p");
    p.className = "malus-range-warn";
    p.style.cssText = "margin:0 0 6px;padding:4px 6px;border:1px solid #a33;border-radius:4px;color:#a33;font-weight:bold;";
    p.textContent = w.text;
    (root.querySelector("form") ?? root.querySelector(".window-content") ?? root).prepend(p);
  } catch (e) { console.warn("Malus Ranges | the dialog's range line failed", e); }
}

// ---------------------------------------------------------------- E. the look, once per browser

export async function setLookOnce(g = G()) {
  try {
    if (!g?.modules?.get?.(RANGE_FINDER)?.active) return (state.look = "Range Finder is off");
    if (g.settings.get(MODULE, LOOK_SETTING)) return (state.look = "set before");
    await g.settings.set(RANGE_FINDER, "bandStyle", "outline");
    await g.settings.set(MODULE, LOOK_SETTING, true);
    return (state.look = "outline set");
  } catch (e) { console.warn("Malus Ranges | could not set the band style", e); return (state.look = `failed: ${e?.message ?? e}`); }
}

// What Check Malus and the PC test read (health.js).
export function health(g = G()) {
  const rf = g?.modules?.get?.(RANGE_FINDER);
  return { version: VERSION, gapFix: state.gapFix, gapFixWhy: state.gapFixWhy || null, adapter: state.adapter,
    rangeFinder: rf ? { version: rf.version ?? null, active: !!rf.active } : null, pinned: PINNED,
    warnWrap: state.warnWrap, warnings: state.warnings, look: state.look };
}

// ---------------------------------------------------------------- hooks

const H = globalThis.Hooks;
H?.once?.("init", () => {
  try {
    G().settings.register(MODULE, LOOK_SETTING, { scope: "client", config: false, type: Boolean, default: false });
  } catch (e) { console.warn("Malus Ranges | setting", e); }
  wrapBands();
  wrapWarning();
});
H?.once?.("rangeFinder.registerAdapters", (api) => { try { registerAdapter(api); } catch (e) { console.error("Malus Ranges | adapter", e); } });
H?.on?.("renderWeaponDialog", onDialogRender);
// Range Finder makes its bands again only when an actor or item is updated, and the system's Engaged status comes and
// goes as an effect (no actor update). The user who changed it marks the actor once, so every window's tags follow.
export function onEngagedEffect(effect, _options, userId, g = G()) {
  if (userId !== g?.user?.id || !effect?.statuses?.has?.("engaged")) return false;
  const actor = effect.parent;
  if (actor?.documentName !== "Actor" || typeof actor.update !== "function") return false;
  actor.update({ [`flags.${MODULE}.rangesEngaged`]: !!actor.statuses?.has?.("engaged") }).catch(() => null);
  return true;
}
H?.on?.("createActiveEffect", onEngagedEffect);
H?.on?.("deleteActiveEffect", onEngagedEffect);
H?.once?.("ready", () => { setLookOnce(); });
// test.gapFix(false) leaves the system's bands as they come, in this window, until test.gapFix(true): the PC test
// (check 5) sees the gap first, then sees it gone. Prepared items keep their bands until they are prepared again.
const test = { gapFix: (on) => { state.testNoFix = !on; return !state.testNoFix; } };
globalThis.MalusRanges = { health, state, test, VERSION, adapter, NOT_YARDS, isYards, pastReach };
