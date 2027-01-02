// Write the world change file that puts an adventure pack's people on sheets (adventure loader Build 1; brief
// project-files/briefs/adventure-loader.md, section 2 step 5, and docs/agents/world-change.md).
//
//   node tools/adventure/build-change.mjs <pack folder or slug> [--date yyyy-mm-dd] [--thread "<thread title>"] [--out <file>] [--part n]
//
// --part n (a long book's next part, Build 3): only that part's sheets ("part": n; none is the first part) and the maps
// of its scenes, in <date>-load-<slug>-part-NN-actors.json and -part-NN-map-folder.json. The folders are found again,
// not made twice (World CLI takes a folder of the same name and type that is already there).
// From the pack's cast.json (after match.mjs): a folder "Adventures" with one for the adventure's title inside it,
// then for each cast record with an actor one import from the compendium (the bestiary entry unchanged, or the base
// entry with the book's numbers), its items the way tools/adventure/methods.json says, the base's own items the book
// does not print taken off (skills set back to no advances), default ownership none, and a check that reads every
// actor back and compares each of the twelve numbers with the book's (decision 8). An item whose way is "hand" is not
// made: it is listed as a gap "needs a hand on the sheet". The file is linted as every change file is.
// It refuses until the stat block trial has passed (methods.json "trial"). GENERIC: it knows no adventure.
// A module adventure (Build 2): its own sheets ("how": "module") and scenes ("book scene") are already in the world and
// are never written; <date>-load-<slug>-module-check.json reads each back by id and by name instead (moduleCheck).
import { writeFileSync } from "node:fs";
import path from "node:path";
import { runAsMain } from "../run-as-main.mjs";
import { CHARS, DETAILS_FILE, INDEX_FILE, KEYS, METHODS_FILE, ROOT, asksAny, baseName, chosenPart, cli, entryOf, finalName, isBareGroup, loadIndex, packDir, partOf, partTag, readJson, readPack, sceneParts, sheetNameOf, slug, tryJson } from "./pack.mjs";
export { finalName };
import { lint } from "../world-cli/runner.mjs";
import { loadRegistry, makeRules, PINNED } from "../world-cli/rules.mjs";

const SIZE_MULT = { tiny: 0, little: 0, small: 1, average: 1, large: 2, enormous: 4, monstrous: 8 };
const bonus = (n) => Math.floor(Number(n ?? 0) / 10);

// Wounds by the Core formula (p. 33 and the Size trait): what WFRP4e's own sum would give for these numbers.
export function woundsByFormula(numbers, items = []) {
  const sizeItem = items.find((it) => it.kind === "trait" && it.name === "Size");
  const size = String(sizeItem?.spec ?? "average").toLowerCase();
  const SB = bonus(numbers.s), TB = bonus(numbers.t), WPB = bonus(numbers.wp);
  let w;
  if (size === "tiny") w = 1;
  else if (size === "little") w = TB;
  else if (size === "small") w = 2 * TB + WPB;
  else w = (SB + 2 * TB + WPB) * (SIZE_MULT[size] ?? 1);
  const hardy = items.filter((it) => it.kind === "talent" && it.name === "Hardy").reduce((s, it) => s + Number(it.times ?? 1), 0);
  return w + hardy * TB;
}

// How the owned compendia write a trait's rating: "+8" or "8" (read from the bestiary entries that carry that trait,
// by its base name: "Ranged (50)" and "Ranged (25)" are both Ranged).
export function ratingStyle(index, traitName) {
  let plus = 0, bare = 0;
  for (const p of Object.values(index.packs ?? {})) {
    if (p.type !== "Actor") continue;
    for (const e of p.entries ?? []) for (const [n, t, spec] of e.items ?? []) {
      if ((n !== traitName && baseName(n) !== traitName) || t !== "trait" || !spec) continue;
      if (/^\+\d/.test(spec)) plus++; else if (/^\d/.test(spec)) bare++;
    }
  }
  return plus > bare ? "plus" : bare > plus ? "bare" : null;
}

export function wayFor(rec, methods) {
  if (rec.skip) return null;
  if (rec.onBase) return methods.items.onBase;
  if (rec.from && (rec.asks || asksAny(rec))) return methods.items.asks;
  if (isBareGroup(rec)) return "import";         // its patch is on it as it is made, so WFRP4e asks nothing (valuePatch)
  if (rec.from) return methods.byKind?.[rec.kind] ?? methods.items.found;
  if (rec.make) return methods.items.plain;
  return null;                                   // not in the owned compendia: a gap, nothing made
}

// Core pp. 338-343: Bite, Horns, Tail Attack, # Tentacles and Weapon do Damage equal to their Rating, which
// "includes the creature's Strength Bonus already" (Weapon: "Typically it will be 4 + its Strength Bonus"). WFRP4e keeps
// the Rating less SB and adds SB itself, as every owned bestiary entry does (a Human's Weapon is 4), so the book's
// Weapon +7 on S 30 goes on the sheet as 4.
export const RATING_HAS_SB = new Set(["Weapon", "Bite", "Horns", "Tail Attack", "# Tentacles"]);

// A compendium entry by its name in its pack. A pack can hold several entries of one name, each its own type (Frenzy
// the trait, the talent and the psychology): then the lookup names the type too. Anything the index cannot tell apart
// is a problem here, before any run.
export function entryRef(index, pack, name, type, problems, who) {
  const same = (index.packs?.[pack]?.entries ?? []).filter((e) => e.n === name);
  const typed = same.length > 1 && type ? same.filter((e) => e.t === type) : same;
  if (typed.length !== 1) problems.push(`${who}: "${name}" in ${pack}: ${typed.length ? `${typed.length} entries${type ? ` of type ${type}` : ""}` : "no entry"} in the index, so the run could not find it`);
  return { $id: { compendium: name, pack, ...(same.length > 1 && type ? { entryType: type } : {}) } };
}

// What goes on the item: a skill's advances, a talent's times, a trait's rating, a trapping's quantity.
// The item takes its printed name wherever that is not the entry's own ("Sail" from "Sail ()", "2 Tentacles" from
// "# Tentacles", "Amulet of the Toll" from the Core's Amulet). notes: what a person should check against the page.
export function valuePatch(rec, numbers, { index, problems, notes = null }) {
  const sys = {};
  const patch = {};
  if (rec.kind === "skill") {
    if (isBareGroup(rec)) sys.grouped = { value: "noSpec" };
    if (rec.total !== undefined) {
      const ch = rec.characteristic;
      if (!ch || numbers[ch] == null) problems.push(`skill "${rec.printed}": its characteristic is not in the index, so its advances cannot be worked out`);
      else {
        // a book now and then prints a total below the characteristic (its own slip, or a penalty it does not explain):
        // the skill's own modifier carries the difference, so the sheet still shows the book's total
        const adv = rec.total - numbers[ch];
        sys.advances = { value: Math.max(0, adv) };
        if (adv < 0) {
          sys.modifier = { value: adv };
          notes?.push(`skill "${rec.printed}" is below ${ch.toUpperCase()} ${numbers[ch]}: see that the page prints it so`);
        }
      }
    }
  } else if (rec.kind === "talent") {
    if (rec.times !== undefined) sys.advances = { value: rec.times };
  } else if (rec.kind === "trait") {
    if (rec.spec !== undefined) {
      let v = rec.spec;
      if (/^[+]?\d+$/.test(v) && RATING_HAS_SB.has(baseName(rec.from?.name ?? rec.name))) {
        if (numbers?.s == null) problems.push(`trait "${rec.printed}": its Rating includes SB, and the block has no S`);
        else {
          const r = Number(v) - bonus(numbers.s);
          if (r < 0) problems.push(`trait "${rec.printed}": its Rating is below SB ${bonus(numbers.s)}`);
          v = String(Math.max(0, r));
        }
      }
      const style = /^[+]?\d+$/.test(v) ? ratingStyle(index, rec.name) : null;
      if (style === "bare") v = v.replace(/^\+/, "");
      if (style === "plus" && /^\d/.test(v)) v = `+${v}`;
      sys.specification = { value: v };
    }
  } else if (rec.qty) sys.quantity = { value: rec.qty };
  if (Object.keys(sys).length) patch.system = sys;
  if (finalName(rec) !== (rec.from?.name ?? rec.name)) patch.name = finalName(rec);
  return Object.keys(patch).length ? patch : null;
}

// Sum of what the items' own effects add to each characteristic (index "mods"): the sheet's initial is the book's
// number less that, so the sheet's total is the book's.
function modsOf(items) {
  const m = Object.fromEntries(CHARS.map((k) => [k, 0]));
  for (const it of items) for (const [k, v] of Object.entries(it.mods ?? {})) if (k in m) m[k] += Number(v) * Number(it.times ?? 1);
  return m;
}

// folders: the actor folder and the one inside it ("Adventures", then the title; the stat block trial names its own).
export function buildChange({ pack, cast, index, methods, date, thread, trial = false, flags = {}, folders = ["Adventures", pack.title], part = null }) {
  const problems = [], gaps = [], notes = [], steps = [], check = [];
  if (!methods.trial && !trial) throw new Error("the stat block trial has not passed yet (tools/adventure/methods.json \"trial\" is null): run it first (docs/agents/load-adventure.md)");
  const title = pack.title;
  const tag = { adventure: pack.slug, adventureLoader: pack.loader ?? "1", ...flags };
  const [top, sub] = folders;
  steps.push({ id: "folder-adventures", command: "folder.create", params: { data: { name: top, type: "Actor" } } });
  steps.push({ id: "folder-title", command: "folder.create", params: { data: { name: sub, type: "Actor", folder: { $from: "folder-adventures.folder.id" } } } });
  const used = new Set();
  // Several people on one sheet (one block the book gives them all): the sheet is made once, with the first part that
  // has one of them. made: what each sheet holds, the earlier parts' first.
  const holds = ({ actor: a }) => JSON.stringify([a.how, a.base ?? a.from, a.numbers, (a.items ?? []).map((it) => ({ ...it, outside: undefined }))]);
  const mine = cast.filter((r) => r.actor?.how && r.actor.how !== "module");     // a module's own sheet is never made again
  const made = new Map(part === null ? [] : mine.filter((r) => partOf(r, pack) < part).map((r) => [sheetNameOf(r, title), holds(r)]));
  for (const r of mine) {
    if (part !== null && partOf(r, pack) !== part) continue;
    const sheet = sheetNameOf(r, title);
    if (made.has(sheet)) {
      if (made.get(sheet) !== holds(r)) problems.push(`${r.name}: its sheet "${sheet}" is another record's too, with other numbers or items: give it an actorName of its own`);
      continue;
    }
    made.set(sheet, holds(r));
    let aid = `a-${slug(r.name, 5)}`;
    for (let n = 2; used.has(aid); n++) aid = `a-${slug(r.name, 5)}-${n}`;
    used.add(aid);
    const name = sheet;
    const actorRef = { $from: `${aid}.actor.id` };
    const from = r.actor.how === "unchanged" ? r.actor.from : r.actor.base ?? r.actor.from;
    if (!from?.pack || !from?.name) { problems.push(`${r.name}: no compendium entry to import (run match.mjs)`); continue; }
    const entry = entryOf(index, from.pack, from.name);
    const items = r.actor.items ?? [];
    // the book's printed numbers (match.mjs keeps them on an unchanged record too); a bestiary's own never go in a file
    const numbers = r.actor.numbers ?? null;
    if (r.actor.how !== "unchanged" && (!numbers || KEYS.some((k) => numbers[k] === undefined))) { problems.push(`${r.name}: no twelve numbers`); continue; }
    const patch = { name, folder: { $from: "folder-title.folder.id" }, flags: { world: { ...tag, adventureCast: r.name } } };
    if (r.actor.how !== "unchanged") {
      // the items that will be on the sheet and carry effects: the book's that are made, and none of the base's
      const put = items.filter((it) => { const w = wayFor(it, methods); return w && w !== "hand"; });
      const mods = modsOf(put);
      const ch = {};
      for (const k of CHARS) if (numbers[k] !== null) ch[k] = { initial: numbers[k] - mods[k], advances: 0 };
      const system = { characteristics: ch, details: { move: { value: numbers.m } } };
      patch.system = system;
      if (numbers.w !== null && woundsByFormula(numbers, put) !== numbers.w) {
        system.status = { wounds: { value: numbers.w, max: numbers.w } };
        // the sheet's own Wounds sum is switched off, wherever the trial found its switch (system... or flags...)
        const keys = String(methods.wounds?.autoCalc ?? "").split(".").filter(Boolean);
        if (keys.length) {
          let o = patch;
          keys.slice(0, -1).forEach((k) => { o[k] ??= {}; o = o[k]; });
          o[keys.at(-1)] = false;
        }
      }
    }
    steps.push({ id: aid, command: "actor.import-from-compendium", params: { pack: from.pack, entryId: entryRef(index, from.pack, from.name, entry?.t, problems, r.name), patch },
      note: `${r.name}: ${r.actor.how === "unchanged" ? `${from.name} unchanged` : `the book's block on ${from.name}`}${r.block ? `, book lines ${r.block.lines.join("-")}` : ""}` });
    steps.push({ id: `${aid}-own`, command: "actor.ownership.set", params: { actorId: actorRef, default: 0 } });
    if (r.actor.how !== "unchanged") {
      // the base's own items the book does not print: skills back to no advances, anything else taken off
      // (a printed item keeps a base item by any of its names: as found, as it ends up, or the base's own it updates)
      const printed = new Set(items.filter((it) => !it.skip).flatMap((it) => [it.name, finalName(it), it.baseItem].filter(Boolean)));
      // A base that holds several items of one name (a bestiary's two Armour traits, one of them a disabled option):
      // every step on that name picks one by "nth", in the order the sheet keeps them (the rehearsal sees them all).
      // The book's own keep the first ones; the rest go, from the last, so the kept ones keep their places.
      const baseItems = entry?.items ?? [];
      const count = {};
      for (const [n] of baseItems) count[n] = (count[n] ?? 0) + 1;
      const onBaseName = (it) => it.baseItem ?? finalName(it);
      const keptOf = (n) => items.filter((it) => !it.skip && wayFor(it, methods) === methods.items.onBase && onBaseName(it) === n).length;
      const ref = (n, nth) => ({ $id: { "actor.item": n, of: actorRef, ...(count[n] > 1 ? { nth } : {}) } });
      let k = 0;
      const done = new Set();
      for (const [n, t, , adv] of baseItems) {
        if (count[n] > 1) {
          if (done.has(n)) continue;
          done.add(n);
          const p = Math.min(keptOf(n), count[n]);
          const advs = baseItems.filter(([m]) => m === n).map(([, , , a]) => Number(a ?? 0));
          for (let i = count[n] - 1; i >= p; i--) {
            const sid = `${aid}-base-${++k}`;
            if (t === "skill") {
              if (advs[i] > 0) steps.push({ id: sid, command: "actor.item.update", params: { actorId: actorRef, itemId: ref(n, i), patch: { system: { advances: { value: 0 } } } }, note: `${n} (${i + 1} of ${count[n]}): the base's, not in the book's block` });
            } else steps.push({ id: sid, remove: { "actor.item": ref(n, i), of: actorRef }, note: `${t} ${n} (${i + 1} of ${count[n]}): the base's, not in the book's block` });
          }
          continue;
        }
        if (printed.has(n)) continue;
        const sid = `${aid}-base-${++k}`;
        if (t === "skill") {
          if (Number(adv ?? 0) > 0) steps.push({ id: sid, command: "actor.item.update", params: { actorId: actorRef, itemId: ref(n, 0), patch: { system: { advances: { value: 0 } } } }, note: `${n}: the base's, not in the book's block` });
        } else steps.push({ id: sid, remove: { "actor.item": ref(n, 0), of: actorRef }, note: `${t} ${n}: the base's, not in the book's block` });
      }
      const nthOf = {};
      let i = 0;
      for (const it of items) {
        const way = wayFor(it, methods);
        if (!way) { if (!it.skip && !it.from) gaps.push({ cast: r.name, kind: "item", item: it.printed, why: "not in the owned compendia" }); continue; }
        if (way === "hand") { gaps.push({ cast: r.name, kind: "hand", item: it.printed, why: "opens a question when made on the hidden login: needs a hand on the sheet" }); continue; }
        const sid = `${aid}-i${++i}`;
        const vp = valuePatch(it, numbers, { index, problems: { push: (m) => problems.push(`${r.name}: ${m}`) }, notes: { push: (m) => notes.push(`${r.name}: ${m}`) } });
        if (way === "update") {
          const n = onBaseName(it);
          const nth = nthOf[n] = (nthOf[n] ?? -1) + 1;
          if (vp) steps.push({ id: sid, command: "actor.item.update", params: { actorId: actorRef, itemId: ref(n, nth), patch: vp }, note: it.printed });
        } else if (way === "import") {
          steps.push({ id: sid, command: "actor.item.import-from-compendium", params: { actorId: actorRef, pack: it.from.pack, entryId: entryRef(index, it.from.pack, it.from.name, it.type, problems, r.name), ...(vp ? { patch: vp } : {}) }, note: it.printed });
        } else if (way === "data" && it.from) {
          // where compendium.get's answer holds the entry's system data and its effects (the trial read it: methods.json "data")
          const at = (p) => ({ $from: `${sid}-src.${p}` });
          steps.push({ id: `${sid}-src`, read: "compendium.get", params: { pack: it.from.pack, entryId: entryRef(index, it.from.pack, it.from.name, it.type, problems, r.name), include: ["effects"] } });
          const data = { name: finalName(it), type: it.type, system: at(methods.data?.system ?? "entry.system") };
          if (it.effects) data.effects = at(methods.data?.effects ?? "entry.effects");          // only an entry that has some
          steps.push({ id: sid, command: "actor.item.create", params: { actorId: actorRef, data }, note: it.printed });
          if (vp?.system) steps.push({ id: `${sid}-v`, command: "actor.item.update", params: { actorId: actorRef, itemId: { $from: `${sid}.item.id` }, patch: { system: vp.system } }, note: `${it.printed}: its value` });
        } else if (way === "data") {
          const system = { trappingType: { value: "misc" }, ...(it.qty ? { quantity: { value: it.qty } } : {}) };
          steps.push({ id: sid, command: "actor.item.create", params: { actorId: actorRef, data: { name: it.name, type: "trapping", system } }, note: `${it.printed}: ${it.why ?? "a plain trapping"}` });
        } else problems.push(`${r.name}: "${it.printed}": unknown way "${way}" in methods.json`);
      }
    }
    // the check: every number on the sheet equals the book's (decision 8). A creature the book names with no block of
    // its own is the bestiary's entry unchanged: the check sees that the sheet is there.
    const c = methods.check;
    const read = { read: "actor.get", params: { actorId: { $id: { actor: name, in: sub } }, ...(c.include?.length ? { include: c.include } : {}) } };
    if (numbers) {
      const eq = {};
      for (const k of CHARS) if (numbers[k] !== null) eq[c.char.replace("{k}", k)] = numbers[k];
      if (numbers.m !== null) eq[c.m] = numbers.m;
      if (numbers.w !== null) eq[c.w] = numbers.w;
      check.push({ ...read, expect: { equals: eq }, note: `${r.name}: the book's twelve numbers` });
    } else check.push({ ...read, expect: { exists: c.char.replace("{k}", "ws") }, note: `${r.name}: ${from.name} unchanged, with no block in the book to compare` });
  }
  const change = {
    build: "adventure-loader", thread: thread ?? "Build the adventure loader",
    why: `Load ${title}: the sheets for its stat blocks, from the owned compendia with the book's numbers (adventure pack dm-kit/adventures/${pack.slug}/)`,
    worldCli: PINNED, pcs: [], steps, check,
    notes: `Written by tools/adventure/build-change.mjs from cast.json${gaps.length ? `; not made (gaps): ${gaps.map((g) => `${g.cast}: ${g.item}`).join("; ")}` : ""}.`,
  };
  return { change, gaps, problems, notes, file: `${date}-load-${pack.slug}${partTag(part)}-actors.json` };
}

// The second load file: the pack's prepared maps into a folder of their own, "Places/<Title>" (brief section 3, Maps).
// Run after dm-kit/build-test/adventure-loader/prepare-maps.mjs has made them; the Scene Maker finds a place by its
// name and flag wherever it is filed. Null when the pack prepares no map.
// A move finds its scene by exact name alone (not "in Places"), so a rerun after the move still finds it and skips.
// Each check finds the one scene of that exact name in the title folder: a list's name filter matches part of a
// name, so "The Old Mill" would also count "The Old Mill, cellar" (the first real load, 2026-11-24).
// scenes: each scene id's part (sceneParts), for --part.
export function mapFolderChange({ pack, prepare, date, thread, part = null, scenes = null }) {
  const mine = (x) => part === null || (scenes?.get(x.scene) ?? null) === part;
  const places = [...new Set((prepare ?? []).filter(mine).map((x) => x.call?.place ?? x.place).filter(Boolean))];
  if (!places.length) return null;
  const steps = [
    { id: "folder-places", command: "folder.create", params: { data: { name: "Places", type: "Scene" } } },
    { id: "folder-title", command: "folder.create", params: { data: { name: pack.title, type: "Scene", folder: { $from: "folder-places.folder.id" } } } },
    ...places.map((place, i) => ({ id: `move-${i + 1}`, command: "scene.update",
      params: { sceneId: { $id: { scene: place } }, patch: { folder: { $from: "folder-title.folder.id" } } }, note: place })),
  ];
  const check = places.map((place) => ({ read: "scene.get", params: { sceneId: { $id: { scene: place, in: pack.title } } },
    expect: { equals: { "scene.name": place } }, note: `${place}: the one scene of that exact name, in Places/${pack.title}` }));
  return {
    change: { build: "adventure-loader", thread: thread ?? "Build the adventure loader",
      why: `Load ${pack.title}: its prepared maps into the scene folder Places/${pack.title} (adventure pack dm-kit/adventures/${pack.slug}/)`,
      worldCli: PINNED, pcs: [], steps, check, notes: "Run after prepare-maps.mjs has prepared the maps (docs/agents/load-adventure.md)." },
    file: `${date}-load-${pack.slug}${partTag(part)}-map-folder.json`,
  };
}

// A module adventure's check (Build 2): reads only (World CLI wants a step: each document is read once as one). The module's own sheets and scenes the pack uses are in
// the world already and are used as they are, so nothing of them is written: each is read back by the id the
// module's own link gives (it is the module's document under the name the pack uses), then found by that name alone
// (the one document of that exact name, so the DM's cast call and open find it and no other). Null when the pack
// uses none. A file of reads only takes no world backup.
export function moduleCheck({ pack, cast, maps, date, thread, part = null, scenes = null }) {
  const check = [], steps = [];
  const sheets = (cast ?? []).filter((r) => r.actor?.how === "module" && (part === null || partOf(r, pack) === part));
  const bad = sheets.filter((r) => !r.actor.world?.id || !r.actor.world?.name);
  if (bad.length) throw new Error(`module sheets with no actor.world { id, name }: ${bad.map((r) => r.name).join(", ")} (lint the pack first)`);
  for (const r of sheets) {
    const { id, name } = r.actor.world;
    steps.push({ id: `read-${steps.length + 1}`, read: "actor.get", params: { actorId: id }, note: r.name });
    check.push({ read: "actor.get", params: { actorId: id }, expect: { equals: { "actor.name": name } }, note: `${r.name}: the module's sheet, by its link's id` });
    check.push({ read: "actor.get", params: { actorId: { $id: { actor: name } } }, expect: { equals: { "actor.id": id } }, note: `${r.name}: the one actor named "${name}"` });
  }
  const mine = (m) => part === null || (scenes?.get(m.scene) ?? null) === part;
  const seen = new Set();
  for (const m of (maps ?? []).filter((x) => x.choice === "book scene" && mine(x))) {
    if (seen.has(m.book.id)) continue;
    seen.add(m.book.id);
    steps.push({ id: `read-${steps.length + 1}`, read: "scene.get", params: { sceneId: m.book.id }, note: m.place });
    check.push({ read: "scene.get", params: { sceneId: m.book.id }, expect: { equals: { "scene.name": m.book.name } }, note: `${m.place}: the module's own scene, by its link's id` });
    check.push({ read: "scene.get", params: { sceneId: { $id: { scene: m.book.name } } }, expect: { equals: { "scene.id": m.book.id } }, note: `${m.place}: the one scene of that exact name` });
  }
  if (!check.length) return null;
  return {
    change: { build: "adventure-loader", thread: thread ?? "Build the adventure loader",
      why: `Load ${pack.title}: read back the module's own sheets and scenes the pack uses, by id and by name; nothing is changed (adventure pack dm-kit/adventures/${pack.slug}/)`,
      worldCli: PINNED, pcs: [], steps, check,
      notes: `Written by tools/adventure/build-change.mjs: ${sheets.length} module sheets, ${seen.size} module scenes. Reads only.` },
    file: `${date}-load-${pack.slug}${partTag(part)}-module-check.json`,
  };
}

async function main(argv) {
  const { pos, opt } = cli(argv.slice(2), ["date", "thread", "out", "index", "details", "methods", "part"]);
  const dir = packDir(pos[0]);
  const pack = readJson(path.join(dir, "pack.json"));
  const part = chosenPart(pack, opt.part, "its sheets and maps");
  const cast = readJson(path.join(dir, "cast.json"));
  const date = opt.date ?? new Date().toISOString().slice(0, 10);
  const registry = loadRegistry();
  const scenes = part === null ? null : sceneParts(readPack(dir));
  const outDir = opt.out ? path.dirname(opt.out) : path.join(ROOT, "world-changes");
  // a module adventure (Build 2): the module's own sheets and scenes are read back, never written
  const mc = pack.kind === "module" ? moduleCheck({ pack, cast, maps: tryJson(path.join(dir, "maps.json")), date, thread: opt.thread, part, scenes }) : null;
  if (mc) {
    const r = lint(mc.change, { registry, rules: makeRules(registry), fileName: mc.file });
    for (const e of r.errors) console.log(`LINT: ${e}`);
    if (r.errors.length) return 1;
    writeFileSync(path.join(outDir, mc.file), JSON.stringify(mc.change, null, 1) + "\n");
    console.log(`wrote ${path.join(outDir, mc.file)}: ${mc.change.check.length} reads of the module's own sheets and scenes, nothing written`);
  }
  const made = cast.filter((r) => r.actor?.how && r.actor.how !== "module" && (part === null || partOf(r, pack) === part));
  if (pack.kind === "module" && !made.length) console.log("no sheet to make from a stat block: no actors file written");
  else {
  const index = loadIndex(opt.index ?? INDEX_FILE, { details: opt.details ?? DETAILS_FILE, needDetails: true });
  const methods = readJson(opt.methods ?? METHODS_FILE);
  const { change, gaps, problems, notes, file } = buildChange({ pack, cast, index, methods, date, thread: opt.thread, part });
  for (const n of notes) console.log(`check: ${n}`);
  for (const p of problems) console.log(`PROBLEM: ${p}`);
  if (problems.length) return 1;
  const out = opt.out ?? path.join(outDir, file);
  if (part !== null && !change.check.length) console.log(`part ${part} adds no sheets: no actors file written`);
  else {
    const r = lint(change, { registry, rules: makeRules(registry), fileName: path.basename(out) });
    for (const e of r.errors) console.log(`LINT: ${e}`);
    if (r.errors.length) return 1;
    writeFileSync(out, JSON.stringify(change, null, 1) + "\n");
    const actors = change.check.length;
    console.log(`wrote ${out}: ${actors} sheets, ${change.steps.length} steps, ${change.check.length} checks; ${gaps.length} items not made (gaps)`);
    for (const g of gaps) console.log(`  gap: ${g.cast}: ${g.kind} "${g.item}" (${g.why})`);
  }
  }
  const maps = mapFolderChange({ pack, prepare: tryJson(path.join(dir, "prepare-maps.json")), date, thread: opt.thread, part, scenes });
  if (maps) {
    const mout = path.join(outDir, maps.file);
    const ml = lint(maps.change, { registry, rules: makeRules(registry), fileName: maps.file });
    for (const e of ml.errors) console.log(`LINT: ${e}`);
    if (ml.errors.length) return 1;
    writeFileSync(mout, JSON.stringify(maps.change, null, 1) + "\n");
    console.log(`wrote ${mout}: ${maps.change.steps.length - 2} maps into Places/${pack.title} (run it after prepare-maps.mjs)`);
  }
  return 0;
}

if (runAsMain(import.meta.url)) {
  main(process.argv).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
