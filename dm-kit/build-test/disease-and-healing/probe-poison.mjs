// Disease and healing (issue #94 Build 2, the last piece: a PC's poison resist as an owed test): a read-only probe,
// for the PC step. It changes nothing in the world.
//   node dm-kit/build-test/disease-and-healing/probe-poison.mjs
// Needs Foundry up on Malus and the hidden Claude login. It lists every item in the owned compendia that is a poison
// (its name, its description or one of its effects says so), and for each of its effects how the effect is handed on
// (transferData) and each script: its trigger, its label and its code, so the build can see where the resist test's
// window opens, how it is named and what the script does with the result. The code is printed for the cloud thread
// to read; it is the modules' own and never goes into the repo.
import { info, check, finish, inPage, ready } from "../fight-engine/fight-lib.mjs";

await ready();
const out = await inPage(async () => {
  const rows = [];
  const strip = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  for (const p of game.packs) {
    if (p.documentName !== "Item") continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["type"] }); } catch { continue; }
    for (const e of idx) {
      if (!/poison|venom|toxin|heartkill|mad cap|black lotus|spit|mandrake|nightshade|weirdroot|ranald/i.test(e.name) && e.type !== "trapping") continue;
      const d = await p.getDocument(e._id);
      const fx = [...(d.effects ?? [])];
      const text = `${d.name} ${fx.map((x) => x.name).join(" ")}`;
      const scripts = fx.flatMap((x) => (x.system?.scriptData ?? x.flags?.wfrp4e?.scriptData ?? []).map((s) => ({ effect: x.name, trigger: s.trigger, label: s.label ?? "", code: String(s.script ?? "") })));
      const poison = /poison|venom|toxin/i.test(text) || scripts.some((s) => /poison/i.test(s.code));
      if (!poison || !scripts.length) continue;
      rows.push({ pack: p.collection, name: d.name, type: d.type, trappingType: d.system?.trappingType?.value ?? null,
        effects: fx.map((x) => ({ name: x.name, transfer: x.system?.transferData ?? null, statuses: [...(x.statuses ?? [])] })),
        scripts: scripts.map((s) => ({ ...s, code: s.code.replace(/\s+/g, " ").slice(0, 900) })) });
    }
  }
  // the Venom trait and the Poisoned Condition's own scripts, for the same reading
  const traits = [];
  for (const p of game.packs) {
    if (p.documentName !== "Item") continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["type"] }); } catch { continue; }
    for (const e of idx) {
      if (e.type !== "trait" || !/^venom\b/i.test(e.name)) continue;
      const d = await p.getDocument(e._id);
      traits.push({ pack: p.collection, name: d.name, effects: [...d.effects].map((x) => ({ name: x.name, transfer: x.system?.transferData ?? null,
        scripts: (x.system?.scriptData ?? []).map((s) => ({ trigger: s.trigger, label: s.label ?? "", code: String(s.script ?? "").replace(/\s+/g, " ").slice(0, 900) })) })) });
    }
  }
  return { rows, traits, version: game.system.version };
}, null, 240000);
info(`WFRP4e ${out.version}: ${out.rows.length} poison items with scripts in the owned compendia`);
for (const r of out.rows) {
  info(`poison | ${r.name} | ${r.pack} | ${r.type}${r.trappingType ? ` (${r.trappingType})` : ""} | effects ${JSON.stringify(r.effects)}`);
  for (const s of r.scripts) info(`  script | ${r.name} | ${s.effect} | ${s.trigger} | ${s.label} | ${s.code}`);
}
for (const t of out.traits) info(`trait | ${t.name} | ${t.pack} | ${JSON.stringify(t.effects)}`);
check(out.rows.length > 0, "the owned compendia hold poison items with scripts", out.rows.length);
finish();
