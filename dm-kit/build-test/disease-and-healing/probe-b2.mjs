// Disease and healing (issue #94 Build 2, brief project-files/briefs/disease-and-healing.md, "Build 2, PC step", check
// 1): the probe. It READS the system and the owned compendia through the hidden Claude login and changes nothing in the
// world, so it needs no backup. Its findings fill dm-kit/foundry/injuries.json (written in the cloud, never on the PC)
// and settle what the cloud build took from notes: the names of the system's whispers at a fight's end, the fields of
// a disease and an injury item, the Infected and Disease traits, the pay card for a sum that is no wage.
// Run from the clone's top folder with Foundry up and no player in the game:
//   node dm-kit/build-test/disease-and-healing/probe-b2.mjs
// Prints INFO lines (one per item) and a short PASS / FAIL list for the facts the build stands on.
import { info, check, finish, inPage, ready } from "../fight-engine/fight-lib.mjs";

await ready();

// ---------- 1. the system's own code: whispers at a fight's end, the disease and injury models ----------
const sys = await inPage(async () => {
  const out = { aliases: [], files: [] };
  const srcs = [...document.querySelectorAll("script[src]")].map((s) => s.getAttribute("src")).filter((u) => /systems\/wfrp4e\//.test(u));
  for (const u of srcs.slice(0, 6)) {
    try {
      const t = await (await fetch(u, { cache: "force-cache" })).text();
      out.files.push({ u, bytes: t.length });
      for (const m of t.matchAll(/["'`](End Combat[^"'`]{0,40})["'`]/g)) if (!out.aliases.includes(m[1])) out.aliases.push(m[1]);
    } catch (e) { out.files.push({ u, error: String(e.message ?? e) }); }
  }
  // the words the system's language file gives the same heads (the alias may be localised)
  out.i18n = Object.entries(game.i18n.translations?.CHAT ?? {}).filter(([k, v]) => /infect|disease|corruption/i.test(k) && typeof v === "string").map(([k, v]) => `${k}=${v}`.slice(0, 160));
  const D = CONFIG.Item.dataModels?.disease?.prototype, I = CONFIG.Item.dataModels?.injury?.prototype, C = CONFIG.Item.dataModels?.critical?.prototype;
  const fns = (p) => (p ? Object.getOwnPropertyNames(p).filter((k) => typeof Object.getOwnPropertyDescriptor(p, k)?.value === "function" && k !== "constructor") : []);
  out.disease = fns(D); out.injury = fns(I); out.critical = fns(C);
  // how an injury or a Critical Wound is made on a sheet: the code that may ask a question (the Build 1 PC step's
  // probe hung putting a compendium injury on a copy, 2026-12-16)
  out.src = {};
  for (const [k, proto] of [["injury", I], ["critical", C]]) {
    for (let q = proto; q && q !== Object.prototype; q = Object.getPrototypeOf(q)) {
      for (const n of Object.getOwnPropertyNames(q)) {
        const f = Object.getOwnPropertyDescriptor(q, n)?.value;
        if (typeof f !== "function" || n === "constructor") continue;
        const t = f.toString();
        if (/^_?(pre|on)Create$/.test(n) || /location/i.test(t) && /Dialog|prompt|wait/i.test(t)) out.src[`${k}.${q.constructor?.name}.${n}`] = t.slice(0, 1200);
      }
    }
  }
  out.pay = typeof CONFIG.ChatMessage?.dataModels?.pay?.createPayMessage === "function";
  out.version = game.system.version;
  return out;
});
info(`WFRP4e ${sys.version}; system scripts read: ${JSON.stringify(sys.files)}`);
info(`"End Combat" heads in the system's code: ${JSON.stringify(sys.aliases)}`);
info(`language keys about infection, disease, corruption: ${JSON.stringify(sys.i18n)}`);
info(`disease model functions: ${sys.disease.join(", ")}`);
info(`injury model functions: ${sys.injury.join(", ")}`);
info(`critical model functions: ${sys.critical.join(", ")}`);
for (const [k, t] of Object.entries(sys.src)) info(`how it is made | ${k} | ${t.replace(/\s+/g, " ")}`);
check(sys.disease.includes("decrement"), "1. a disease item has the system's own decrement()", sys.disease);
check(sys.injury.includes("decrement"), "1. an injury item has decrement() too (else code counts the number itself)", sys.injury);
check(sys.pay, "1. the system's pay card (createPayMessage) is there for a sum that is no wage");
check(sys.aliases.some((a) => /^End Combat - Infections?$/i.test(a)) && sys.aliases.some((a) => /^End Combat - Diseases?$/i.test(a)),
  "1. the fight's-end whispers are named \"End Combat - Infection(s)\" and \"End Combat - Disease(s)\" (sick.js dropWhisper)", sys.aliases);

// ---------- 2. the owned compendia: diseases, injuries, Critical Wounds, the two traits ----------
const packs = await inPage(async () => {
  const eff = (e) => {
    const sd = e.system?.scriptData ?? e.flags?.wfrp4e?.scriptData ?? [];
    return { name: e.name, changes: (e.changes ?? []).map((c) => `${c.key} ${c.mode} ${c.value}`), scripts: sd.map((s) => `${s.trigger}${s.options?.hideScript || s.options?.activateScript ? " (choice)" : ""}`),
      transfer: e.transfer ?? e.system?.transferData?.type ?? null, conds: [...(e.statuses ?? [])] };
  };
  const out = { disease: [], injury: [], critical: [], traits: [] };
  for (const p of game.packs) {
    if (p.documentName !== "Item") continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["type"] }); } catch { continue; }
    for (const e of idx) {
      if (!["disease", "injury", "critical"].includes(e.type) && !(e.type === "trait" && /^(infected|disease)\b/i.test(e.name))) continue;
      const d = await p.getDocument(e._id);
      const base = { pack: p.collection, name: d.name };
      if (d.type === "disease") out.disease.push({ ...base, incubation: d.system.incubation, duration: d.system.duration, symptoms: d.system.symptoms?.value, contraction: String(d.system.contraction?.value ?? "").slice(0, 80) });
      else if (d.type === "injury") out.injury.push({ ...base, duration: d.system.duration, location: d.system.location, penalty: String(d.system.penalty?.value ?? "").slice(0, 120), effects: d.effects.map(eff) });
      else if (d.type === "critical") out.critical.push({ ...base, wounds: d.system.wounds?.value, location: d.system.location?.value, surgery: /surgery/i.test(JSON.stringify(d.system)), effects: d.effects.map(eff) });
      else out.traits.push({ ...base, spec: d.system.specification, effects: d.effects.map(eff) });
    }
  }
  // who in the world has the two traits (a sheet to test the fight's end against)
  out.carriers = game.actors.filter((a) => a.items.some((i) => i.type === "trait" && /^(infected|disease)\b/i.test(i.name))).slice(0, 12)
    .map((a) => ({ name: a.name, traits: a.items.filter((i) => i.type === "trait" && /^(infected|disease)\b/i.test(i.name)).map((i) => `${i.name}${i.system.specification?.value ? ` (${i.system.specification.value})` : ""}`) }));
  return out;
}, null, 180000);
info(`${packs.disease.length} diseases, ${packs.injury.length} injuries, ${packs.critical.length} Critical Wounds in the owned compendia`);
for (const d of packs.disease) info(`disease | ${d.name} | ${d.pack} | incubation ${JSON.stringify(d.incubation)} | duration ${JSON.stringify(d.duration)} | ${d.symptoms} | caught: ${d.contraction}`);
for (const i of packs.injury) info(`injury | ${i.name} | ${i.pack} | duration ${JSON.stringify(i.duration)} | location ${JSON.stringify(i.location)} | penalty ${i.penalty} | effects ${JSON.stringify(i.effects)}`);
for (const c of packs.critical) info(`critical | ${c.name} | ${c.pack} | wounds ${c.wounds} | ${c.location} | surgery ${c.surgery} | effects ${JSON.stringify(c.effects)}`);
for (const t of packs.traits) info(`trait | ${t.name} | ${t.pack} | specification ${JSON.stringify(t.spec)} | effects ${JSON.stringify(t.effects)}`);
info(`world sheets with Infected or Disease: ${JSON.stringify(packs.carriers)}`);
check(packs.injury.length > 0 && packs.critical.length > 0, "2. the owned compendia hold injury and Critical Wound items", { injuries: packs.injury.length, criticals: packs.critical.length });
check(packs.disease.some((d) => d.name === "Minor Infection") && packs.disease.some((d) => d.name === "Festering Wound"), "2. Minor Infection and Festering Wound are disease items by those names");
check(packs.traits.some((t) => /^infected$/i.test(t.name)) && packs.traits.some((t) => /^disease\b/i.test(t.name)), "2. the Infected and Disease traits are items by those names", packs.traits.map((t) => t.name));
const kinds = packs.injury.map((i) => i.name);
info(`injury names, for sick-engine.js injuryKind (broken | torn | amputation by name): ${JSON.stringify(kinds)}`);
finish();
