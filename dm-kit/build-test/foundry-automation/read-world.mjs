// Issue #64 (map #60, "let the system do every rule it can"): a read-only look at what is switched on in the Malus
// world and how much rule automation the owned premium modules carry. Through the hidden Claude login it reads:
//   1. every wfrp4e setting (world and this login's client ones), the house rules that are on, and where each
//      tableSettings key points (does the table exist in the world?);
//   2. GM Toolkit: on or off, and its six Advantage settings;
//   3. the versions: Foundry, the system, warhammer-lib, each premium module;
//   4. the user list: which GM is game.users.activeGM, which GM comes first in the list, and which user the
//      library's owner rule picks for an NPC and for a sandbox copy (who gets owner-only prompts);
//   5. for each owned premium module, the scripted effects on its items and actors, counted by trigger (raw names,
//      so old ones like update/addItems show) and by item type, plus counts for the parts the system leaves alone
//      (casting in armour, lore attributes, Hatred, Animosity, Prejudice, Frenzy, poisons, Critical Wound Conditions);
//   6. every disease item's incubation and duration: is it a dice formula the system can roll (#61 bug 9, #49)?
//   7. the same script counts for the world's own actors (the PCs, the sandbox copies, the hirelings, the rest).
// It changes nothing, posts nothing and opens nothing. Compendium entries are built as documents, as opening the
// compendium would (only their data-preparation scripts run, nothing that rolls or asks). Names and counts only: no
// script code.
//   node dm-kit/build-test/foundry-automation/read-world.mjs            (from the clone's top folder)
//   add --part settings | --part packs | --part world   to run one part; --json to add the raw facts as one line
// Prints FACT / INFO lines; exits 1 when a part could not be read.
import { fact, info, fail, finish, inPage, table, j } from "./lib.mjs";

const MODS = ["wfrp4e-core", "wfrp4e-wom", "wfrp4e-up-in-arms", "wfrp4e-dwarfs", "wfrp4e-tribes", "wfrp4e-middenheim",
  "wfrp4e-eis", "wfrp4e-soc", "wfrp4e-zoo"];
const GMT = ["automateOpposedTestAdvantage", "automateDamageAdvantage", "automateConditionAdvantage", "promptMomentumLoss",
  "clearAdvantageCombatJoin", "clearAdvantageCombatLeave"];
const argv = process.argv.slice(2);
const only = argv.includes("--part") ? argv[argv.indexOf("--part") + 1] : null;
const want = (p) => !only || only === p;

// ---------------------------------------------------------------- in the page: settings, versions, users
function readSettings({ MODS, GMT }) {
  const show = (v) => {
    let s;
    try { s = typeof v === "string" ? v : JSON.stringify(v?.toObject?.() ?? v); } catch { s = String(v); }
    return s === undefined ? "undefined" : s;
  };
  const get = (ns, k) => { try { return { v: game.settings.get(ns, k) }; } catch (e) { return { err: String(e?.message ?? e) }; } };
  const mod = (id) => { const m = game.modules.get(id); return m ? { version: m.version ?? null, active: !!m.active } : null; };
  const out = {};
  out.versions = { foundry: game.version, system: `${game.system.id} ${game.system.version}`, world: game.world.id, lib: mod("warhammer-lib") };
  out.modules = Object.fromEntries([...MODS, "wfrp4e-gm-toolkit"].map((id) => [id, mod(id)]));
  // every installed module whose id starts with wfrp4e, in case an id above is spelled otherwise here
  out.wfrpModules = game.modules.filter((m) => m.id.startsWith("wfrp4e")).map((m) => `${m.id} ${m.version ?? "?"}${m.active ? "" : " (off)"}`);
  // 1. every wfrp4e setting
  const regs = [...game.settings.settings.values()].filter((s) => s.namespace === "wfrp4e");
  out.settings = regs.map((s) => {
    const g = get("wfrp4e", s.key);
    const value = g.err ? `(error: ${g.err})` : show(g.v);
    const def = typeof s.default === "function" ? null : show(s.default);
    return { key: s.key, scope: s.scope, shown: !!s.config, value, changed: def !== null && def !== value };
  }).sort((a, b) => a.key.localeCompare(b.key));
  const reg = new Set(regs.map((s) => `wfrp4e.${s.key}`));
  out.storedOnly = (game.settings.storage.get("world")?.contents ?? []).map((s) => String(s.key))
    .filter((k) => k.startsWith("wfrp4e.") && !reg.has(k));
  // the house rules: which fields of the one homebrew setting are on
  const hb = get("wfrp4e", "homebrew").v;
  const hbo = hb?.toObject?.() ?? hb ?? {};
  out.houseRulesOn = Object.entries(hbo).filter(([, v]) => v === true).map(([k]) => k);
  out.houseRulesOther = Object.entries(hbo).filter(([, v]) => typeof v !== "boolean").map(([k, v]) => `${k}=${show(v)}`);
  // where each tableSettings key points, and what the system's own finder returns for it
  const ts = get("wfrp4e", "tableSettings").v;
  const tso = ts?.toObject?.() ?? ts ?? {};
  out.tables = Object.entries(tso).map(([key, id]) => {
    const ids = String(id ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    const named = ids.map((i) => game.tables.get(i)?.name ?? null);
    const flagged = game.tables.filter((t) => t.getFlag("wfrp4e", "key") === key).map((t) => t.name);
    let finds = null;
    try { const t = game.wfrp4e.tables.findTable(key); finds = t ? (t.name ?? "(columns)") : null; } catch (e) { finds = `(error: ${String(e?.message ?? e)})`; }
    return { key, ids: ids.length, exist: named.filter(Boolean).length, named, flagged: flagged.length, flaggedNames: flagged.slice(0, 4), finds };
  });
  // 2. GM Toolkit
  out.gmToolkit = { module: mod("wfrp4e-gm-toolkit"), settings: Object.fromEntries(GMT.map((k) => {
    const registered = game.settings.settings.has(`wfrp4e-gm-toolkit.${k}`);
    const stored = (game.settings.storage.get("world")?.contents ?? []).find((s) => s.key === `wfrp4e-gm-toolkit.${k}`);
    const g = registered ? get("wfrp4e-gm-toolkit", k) : null;
    return [k, registered ? (g.err ? `(error: ${g.err})` : show(g.v)) : (stored ? `stored ${show(stored.value)}, not registered` : "not registered, never stored")];
  })) };
  // 4. the users, in list order
  out.users = game.users.contents.map((u, i) => ({ i, name: u.name, gm: u.isGM, role: u.role, active: u.active, self: u.isSelf,
    character: u.character?.name ?? null }));
  out.activeGM = game.users.activeGM?.name ?? null;
  out.firstActiveGMInList = game.users.contents.filter((u) => u.active).find((u) => u.isGM)?.name ?? null;
  out.selfIsUniqueGM = !!game.user.isUniqueGM;
  // the library's owner rule (lib util/utility.js getActiveDocumentOwner), as owner-only scripts use it
  const libOwner = globalThis.warhammer?.utility?.getActiveDocumentOwner;
  const owner = (doc) => {
    if (!doc) return null;
    if (typeof libOwner === "function") { try { return libOwner(doc)?.name ?? null; } catch {} }
    const players = game.users.contents.filter((u) => u.active && u.role <= 2);
    return (players.find((u) => u.character?.id === doc.id) ?? players.find((u) => doc.testUserPermission(u, "OWNER"))
      ?? game.users.contents.filter((u) => u.active).find((u) => u.isGM))?.name ?? null;
  };
  out.ownerRule = typeof libOwner === "function" ? "the library's own function" : "copied from the library (not exposed)";
  const npc = game.actors.find((a) => a.type === "npc" || a.type === "creature");
  const copy = game.actors.find((a) => a.getFlag("world", "tutorialCopy"));
  out.ownerOf = { npc: npc ? { actor: npc.name, owner: owner(npc) } : null, sandboxCopy: copy ? { actor: copy.name, owner: owner(copy) } : null };
  // context for the round-end rules: the system's own data tables the modules fill in
  const cfg = game.wfrp4e?.config ?? {};
  out.config = { loreEffects: Object.keys(cfg.loreEffects ?? {}).length, effectScripts: Object.keys(cfg.effectScripts ?? {}).length,
    symptomEffects: Object.keys(cfg.symptomEffects ?? {}).length, systemEffects: Object.keys(cfg.systemEffects ?? {}).length,
    statusEffects: (cfg.statusEffects ?? []).length };
  return out;
}

// ---------------------------------------------------------------- in the page: scripted effects, shared counters
// Both counting functions below carry their own copy of these helpers: a page function is sent as source text.
function readPacks({ MODS }) {
  return (async () => {
    const cfg = game.wfrp4e.config;
    const REF = /\[Script\.([a-zA-Z0-9]{16})\]/;
    const codeOf = (s) => { const m = REF.exec(String(s ?? "")); return m ? String(cfg.effectScripts?.[m[1]] ?? "") : String(s ?? ""); };
    const scriptsOf = (e) => {
      const sd = e?.system?.scriptData ?? e?.flags?.wfrp4e?.scriptData ?? [];
      const list = (Array.isArray(sd) ? sd : []).map((s) => ({ trigger: String(s?.trigger || "(none)"), code: codeOf(s?.script), ref: REF.test(String(s?.script ?? "")) }));
      const lf = e?.flags?.wfrp4e;
      if (lf?.effectTrigger && lf?.script) list.push({ trigger: `${lf.effectTrigger} (old format)`, code: codeOf(lf.script), ref: false });
      const td = e?.system?.transferData ?? {};
      const other = [td.preApplyScript && "preApply", td.enableConditionScript && "enable", td.avoidTest?.script && "avoidTest", td.filter && "filter"].filter(Boolean);
      return { list, other };
    };
    const add = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const keep = (arr, x, n = 15) => { if (arr.length < n && !arr.includes(x)) arr.push(x); };
    const CAST = ["dialog", "preRollCastTest", "rollCastTest", "preChannellingTest", "rollChannellingTest"];
    const PSY = ["Hatred", "Animosity", "Prejudice", "Frenzy"];
    const cover = { armourCasting: { scripts: 0, items: [] }, poisonedByScript: { scripts: 0, items: [] },
      poisonTrappings: { items: 0, scripted: 0, names: [] }, criticals: { items: 0, withEffects: 0, scripted: 0, addCondition: 0, statuses: 0 },
      psychology: Object.fromEntries(PSY.map((p) => [p, []])) };
    const diseases = [];
    const isFormula = async (f) => {
      const s = String(f ?? "").trim();
      if (!s) return "empty";
      try { if (!Roll.validate(s)) return "not a formula"; await new Roll(s).evaluate({ allowInteractive: false }); return "ok"; }
      catch (e) { return `error: ${String(e?.message ?? e).slice(0, 60)}`; }
    };
    // one item's raw data: its type, its effects' scripts, and what the coverage counts look for
    const seeItem = async (it, mod, M, where) => {
      const type = String(it.type ?? "?");
      const t = (M.types[type] ??= { n: 0, withEffects: 0, scripted: 0, effects: 0, scripts: 0 });
      t.n++;
      const effs = Array.isArray(it.effects) ? it.effects : [];
      if (effs.length) t.withEffects++;
      let scripted = false, scripts = [];
      for (const e of effs) {
        const s = scriptsOf(e);
        if (s.list.length || s.other.length) { scripted = true; t.effects++; }
        t.scripts += s.list.length;
        for (const x of s.list) { add(M.triggers, x.trigger); if (x.ref) M.refs++; scripts.push(x); }
        for (const o of s.other) add(M.other, o);
        if (type === "critical" && (e.statuses?.length)) cover.criticals.statuses++;
      }
      if (scripted) t.scripted++;
      const name = String(it.name ?? "?");
      for (const x of scripts) {
        if (/armou?r/i.test(x.code) && (/\bcast|channel|spell|magic/i.test(x.code) || CAST.includes(x.trigger))) { cover.armourCasting.scripts++; keep(cover.armourCasting.items, `${name} (${type}, ${mod})`); }
        if (/["'`]poisoned["'`]/i.test(x.code) && /addCondition/.test(x.code)) { cover.poisonedByScript.scripts++; keep(cover.poisonedByScript.items, `${name} (${type}, ${mod})`); }
      }
      if (type === "trapping" && it.system?.trappingType?.value === "drugsPoisonsHerbsDraughts") {
        cover.poisonTrappings.items++; if (scripted) cover.poisonTrappings.scripted++; keep(cover.poisonTrappings.names, `${name}${scripted ? "*" : ""}`, 40);
      }
      if (type === "critical") {
        cover.criticals.items++; if (effs.length) cover.criticals.withEffects++; if (scripted) cover.criticals.scripted++;
        if (scripts.some((x) => /addCondition/.test(x.code))) cover.criticals.addCondition++;
      }
      for (const p of PSY) if (name.toLowerCase().startsWith(p.toLowerCase()) && cover.psychology[p].length < 12)
        cover.psychology[p].push({ name, type, mod, scripted, triggers: [...new Set(scripts.map((x) => x.trigger))] });
      if (type === "disease" && where === "item") {
        const inc = it.system?.incubation ?? {}, dur = it.system?.duration ?? {};
        diseases.push({ mod, name, incubation: `${inc.value ?? ""} ${inc.unit ?? ""}`.trim(), duration: `${dur.value ?? ""} ${dur.unit ?? ""}`.trim(),
          incubationRolls: await isFormula(inc.value), durationRolls: await isFormula(dur.value) });
      }
      return scripted;
    };
    const out = { mods: {}, cover, diseases, modes: [] };
    for (const mod of MODS) {
      const M = { packs: 0, types: {}, triggers: {}, other: {}, refs: 0, actors: { n: 0, scripted: 0, triggers: {} }, missing: false };
      out.mods[mod] = M;
      const packs = game.packs.filter((p) => p.metadata.packageName === mod && ["Item", "Actor"].includes(p.documentName));
      if (!game.modules.get(mod)?.active) M.missing = true;
      for (const p of packs) {
        M.packs++;
        const fields = p.documentName === "Item" ? ["type", "effects", "system.incubation", "system.duration", "system.trappingType"] : ["type", "items", "effects"];
        // Built as documents, every time: the raw index of these packs gave effects with no scripts at all (PC steps 1
        // and 2, 2026-11-25), while the same actors imported into the world carry hundreds, so the stored data is in a
        // shape the system only turns into scripts when it builds the document. The raw shape is noted once per pack.
        let rows = [], mode = "documents", raw = null;
        try {
          const idx = [...(await p.getIndex({ fields: p.documentName === "Item" ? ["effects"] : ["items", "effects"] }))];
          const e = idx.flatMap((r) => [...(Array.isArray(r.effects) ? r.effects : []), ...(Array.isArray(r.items) ? r.items.flatMap((i) => (typeof i === "object" && Array.isArray(i?.effects)) ? i.effects : []) : [])]).find((x) => x && typeof x === "object");
          if (e) raw = { effect: Object.keys(e).sort(), flagsWfrp4e: Object.keys(e.flags?.wfrp4e ?? {}).sort(), system: Object.keys(e.system ?? {}).sort() };
          else raw = { effect: "none in the index" };
        } catch (err) { raw = { error: String(err?.message ?? err).slice(0, 80) }; }
        try { rows = (await p.getDocuments()).map((d) => d.toObject()); } catch (e) { rows = []; mode = `documents failed: ${String(e?.message ?? e).slice(0, 80)}`; }
        out.raw ??= {};
        out.raw[p.collection] = raw;
        out.modes.push(`${p.collection}: ${rows.length} ${p.documentName.toLowerCase()}s by ${mode}`);
        if (p.documentName === "Item") for (const it of rows) await seeItem(it, mod, M, "item");
        else for (const a of rows) {
          M.actors.n++;
          let any = false;
          for (const e of (Array.isArray(a.effects) ? a.effects : [])) { const s = scriptsOf(e); if (s.list.length) any = true; for (const x of s.list) add(M.actors.triggers, x.trigger); }
          for (const it of (Array.isArray(a.items) ? a.items : [])) {
            for (const e of (Array.isArray(it.effects) ? it.effects : [])) { const s = scriptsOf(e); if (s.list.length) any = true; for (const x of s.list) add(M.actors.triggers, x.trigger); }
          }
          if (any) M.actors.scripted++;
        }
      }
    }
    // the lore attributes the system's config holds (the system's own code leaves this table empty)
    out.lore = Object.entries(cfg.loreEffects ?? {}).map(([k, e]) => ({ lore: k, scripts: (e?.system?.scriptData ?? []).length,
      triggers: [...new Set((e?.system?.scriptData ?? []).map((s) => s.trigger))], changes: (e?.changes ?? []).length }));
    return out;
  })();
}

// ---------------------------------------------------------------- in the page: the world's own actors and items
function readWorld() {
  return (async () => {
    const cfg = game.wfrp4e.config;
    const REF = /\[Script\.([a-zA-Z0-9]{16})\]/;
    const add = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const scripts = (e) => (e?.system?.scriptData ?? []).map((s) => String(s?.trigger || "(none)"));
    const party = (() => { try { return game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER"))); } catch { return []; } })();
    const groupOf = (a) => {
      if (a.getFlag("world", "tutorialCopy")) return "sandbox copies";
      if (party.includes(a)) return "party PCs";
      if (/hireling/i.test(a.folder?.name ?? "") || a.getFlag("world", "hireling")) return "hirelings";
      if (a.getFlag("world", "sandbox") || a.getFlag("world", "tutorialNPC") || /^sandbox/i.test(a.folder?.name ?? "")) return "sandbox people";
      return `other: ${a.folder?.name ?? "(no folder)"}`;
    };
    const groups = {}, named = [], createToken = [], diseases = [];
    for (const a of game.actors) {
      const g = (groups[groupOf(a)] ??= { n: 0, scripted: 0, scripts: 0, triggers: {} });
      g.n++;
      const trig = [];
      for (const e of a.effects) trig.push(...scripts(e.toObject()));
      for (const it of a.items) {
        for (const e of it.effects) trig.push(...scripts(e.toObject()));
        if (it.type === "disease") diseases.push({ actor: a.name, name: it.name, incubation: `${it.system?.incubation?.value ?? ""} ${it.system?.incubation?.unit ?? ""}`.trim(),
          duration: `${it.system?.duration?.value ?? ""} ${it.system?.duration?.unit ?? ""}`.trim(), active: !!it.system?.duration?.active });
      }
      if (trig.length) g.scripted++;
      g.scripts += trig.length;
      for (const t of trig) add(g.triggers, t);
      if (["party PCs", "sandbox copies", "hirelings"].includes(groupOf(a))) named.push({ group: groupOf(a), name: a.name, scripts: trig.length,
        roundTriggers: [...new Set(trig.filter((t) => /Round|Turn|Combat/.test(t)))] });
      if (trig.includes("createToken")) createToken.push(a.name);
    }
    const items = { n: 0, scripted: 0, triggers: {} };
    for (const it of game.items) {
      items.n++;
      const trig = it.effects.contents.flatMap((e) => scripts(e.toObject()));
      if (trig.length) items.scripted++;
      for (const t of trig) add(items.triggers, t);
    }
    return { actors: game.actors.size, groups, named, createToken, diseases, items, refsKnown: Object.keys(cfg.effectScripts ?? {}).length };
  })();
}

// ---------------------------------------------------------------- run and print
const s = await table();
info(`world ${s.world}; this login ${s.self}; GMs in: ${s.gms.join(", ")}; players in: none; active scene: ${s.active?.name ?? "none"}`);
const facts = {};
const top = (o, n = 40) => Object.entries(o ?? {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(", ") || "none";

if (want("settings")) {
  try {
    const r = await inPage(readSettings, { MODS, GMT });
    facts.settings = r;
    fact("v", `Foundry ${r.versions.foundry}; ${r.versions.system}; warhammer-lib ${r.versions.lib ? `${r.versions.lib.version} (${r.versions.lib.active ? "on" : "off"})` : "not installed"}`);
    fact("v", `installed wfrp4e modules: ${r.wfrpModules.join(", ")}`);
    fact("v", `modules: ${Object.entries(r.modules).map(([k, m]) => `${k} ${m ? `${m.version} ${m.active ? "on" : "OFF"}` : "missing"}`).join("; ")}`);
    for (const x of r.settings) fact("s", `wfrp4e.${x.key} [${x.scope}${x.shown ? "" : ", hidden"}] = ${x.value.length > 160 ? x.value.slice(0, 160) + "..." : x.value}${x.changed ? "   (not the default)" : ""}`);
    if (r.storedOnly.length) fact("s", `stored in the world but not registered: ${r.storedOnly.join(", ")}`);
    fact("s", `house rules on: ${r.houseRulesOn.join(", ") || "none"}${r.houseRulesOther.length ? `; other house fields: ${r.houseRulesOther.join(", ")}` : ""}`);
    for (const t of r.tables) fact("t", `tableSettings.${t.key}: ${t.ids} id(s), ${t.exist} found in the world${t.named.some(Boolean) ? ` (${t.named.filter(Boolean).join(", ")})` : ""}; world tables flagged "${t.key}": ${t.flagged}${t.flaggedNames.length ? ` (${t.flaggedNames.join(", ")})` : ""}; the system's findTable returns: ${t.finds ?? "nothing"}`);
    fact("g", `GM Toolkit ${r.gmToolkit.module ? `${r.gmToolkit.module.version} ${r.gmToolkit.module.active ? "on" : "OFF"}` : "not installed"}: ${Object.entries(r.gmToolkit.settings).map(([k, v]) => `${k}=${v}`).join("; ")}`);
    fact("u", `users in list order: ${r.users.map((u) => `${u.i}. ${u.name}${u.gm ? " (GM)" : ""}${u.active ? " online" : ""}`).join("; ")}`);
    fact("u", `game.users.activeGM = ${r.activeGM}; first online GM in the list = ${r.firstActiveGMInList}; this login is the unique GM: ${r.selfIsUniqueGM}`);
    fact("u", `owner-only scripts (${r.ownerRule}): an NPC (${r.ownerOf.npc?.actor ?? "none"}) runs in ${r.ownerOf.npc?.owner ?? "?"}; a sandbox copy (${r.ownerOf.sandboxCopy?.actor ?? "none"}) runs in ${r.ownerOf.sandboxCopy?.owner ?? "?"}`);
    fact("c", `system config filled in: ${Object.entries(r.config).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    if (s.gms.length < 2) info("only one GM login is online: question 4 (activeGM against the first GM) needs Dustin's Gamemaster window open as well");
  } catch (e) { fail("1-4. the settings, versions and users could not be read", e.message); }
}

if (want("packs")) {
  try {
    const r = await inPage(readPacks, { MODS }, 900000);
    for (const [k, v] of Object.entries(r.raw ?? {})) info(`raw index of ${k}: an effect's keys ${j(v)}`);
    facts.packs = r;
    for (const m of r.modes) info(`read ${m}`);
    for (const [mod, M] of Object.entries(r.mods)) {
      if (M.missing) { fact("p", `${mod}: not active in this world`); continue; }
      const types = Object.entries(M.types).sort((a, b) => b[1].n - a[1].n).map(([t, x]) => `${t} ${x.n}/${x.scripted} scripted (${x.scripts} scripts)`).join("; ");
      fact("p", `${mod}: ${M.packs} item/actor packs. Items by type, all/with scripts: ${types || "none"}`);
      fact("p", `${mod}: item scripts by trigger: ${top(M.triggers)}; [Script.id] references ${M.refs}; other effect scripts: ${top(M.other)}`);
      fact("p", `${mod}: actors ${M.actors.n}, ${M.actors.scripted} with scripts; their scripts by trigger: ${top(M.actors.triggers, 25)}`);
    }
    const C = r.cover;
    fact("k", `casting in armour: ${C.armourCasting.scripts} scripts name armour and casting (${C.armourCasting.items.join("; ") || "none"})`);
    fact("k", `lore attributes in the system's config: ${r.lore.length} lores${r.lore.length ? `: ${r.lore.map((l) => `${l.lore} ${l.scripts} scripts${l.triggers.length ? ` (${l.triggers.join(",")})` : ""}`).join("; ")}` : ""}`);
    for (const [p, list] of Object.entries(C.psychology)) fact("k", `${p}: ${list.length ? list.map((x) => `${x.name} (${x.type}, ${x.mod}, ${x.scripted ? `scripted: ${x.triggers.join(",")}` : "no script"})`).join("; ") : "no item by that name"}`);
    fact("k", `poisons: ${C.poisonTrappings.items} drug/poison/herb trappings, ${C.poisonTrappings.scripted} scripted (${C.poisonTrappings.names.join(", ")}); scripts that add Poisoned: ${C.poisonedByScript.scripts} (${C.poisonedByScript.items.join("; ") || "none"})`);
    fact("k", `Critical Wounds: ${C.criticals.items} items, ${C.criticals.withEffects} with effects, ${C.criticals.scripted} scripted, ${C.criticals.addCondition} whose scripts add a Condition, ${C.criticals.statuses} effects that are a status`);
    const bad = r.diseases.filter((d) => d.incubationRolls !== "ok" || d.durationRolls !== "ok");
    fact("d", `disease items in the premium modules: ${r.diseases.length}; ${bad.length} whose incubation or duration the system cannot roll`);
    for (const d of r.diseases) fact("d", `${d.name} (${d.mod}): incubation "${d.incubation}" ${d.incubationRolls}; duration "${d.duration}" ${d.durationRolls}`);
  } catch (e) { fail("5-6. the premium modules' items and actors could not be read", e.message); }
}

if (want("world")) {
  try {
    const r = await inPage(readWorld, null, 300000);
    facts.world = r;
    fact("w", `world actors ${r.actors}; [Script.id] scripts the config knows: ${r.refsKnown}`);
    for (const [g, x] of Object.entries(r.groups).sort((a, b) => b[1].n - a[1].n)) fact("w", `${g}: ${x.n} actors, ${x.scripted} with scripts (${x.scripts}); by trigger: ${top(x.triggers, 20)}`);
    for (const a of r.named) fact("w", `${a.group}: ${a.name}, ${a.scripts} scripts${a.roundTriggers.length ? `; round/turn/combat triggers: ${a.roundTriggers.join(", ")}` : ""}`);
    fact("w", `world actors with a createToken script: ${r.createToken.join(", ") || "none"}`);
    fact("w", `world items ${r.items.n}, ${r.items.scripted} with scripts; by trigger: ${top(r.items.triggers, 20)}`);
    fact("w", `diseases carried by world actors: ${r.diseases.map((d) => `${d.actor}: ${d.name} (incubation "${d.incubation}", duration "${d.duration}"${d.active ? ", active" : ""})`).join("; ") || "none"}`);
  } catch (e) { fail("7. the world's actors could not be read", e.message); }
}

// everything above is in the FACT lines; --json adds the raw facts as one line
if (argv.includes("--json")) { console.log("\n----- the facts, as one line -----"); console.log(j(facts)); }
finish("read");
