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
  // 10.1.2 keeps a script's code in the system's own table; an effect holds only "[Script.<id>]"
  const table = game.wfrp4e?.config?.effectScripts ?? {};
  const code = (raw) => { const m = /^\[Script\.([A-Za-z0-9]+)\]$/.exec(String(raw ?? "").trim()); return m ? String(table[m[1]] ?? `(no script ${m[1]})`) : String(raw ?? ""); };
  for (const p of game.packs) {
    if (p.documentName !== "Item") continue;
    let idx;
    try { idx = await p.getIndex({ fields: ["type"] }); } catch { continue; }
    for (const e of idx) {
      if (!/poison|venom|toxin|heartkill|mad cap|black lotus|spit|mandrake|nightshade|weirdroot|ranald/i.test(e.name) && e.type !== "trapping") continue;
      const d = await p.getDocument(e._id);
      const fx = [...(d.effects ?? [])];
      const text = `${d.name} ${fx.map((x) => x.name).join(" ")}`;
      const scripts = fx.flatMap((x) => (x.system?.scriptData ?? x.flags?.wfrp4e?.scriptData ?? []).map((s) => ({ effect: x.name, trigger: s.trigger, label: s.label ?? "", code: code(s.script) })));
      const poison = /poison|venom|toxin/i.test(text) || scripts.some((s) => /poison|toxin/i.test(s.code));
      if (!poison || !scripts.length) continue;
      rows.push({ pack: p.collection, name: d.name, type: d.type, trappingType: d.system?.trappingType?.value ?? null,
        effects: fx.map((x) => ({ name: x.name, transfer: x.system?.transferData ?? null, statuses: [...(x.statuses ?? [])] })),
        scripts: scripts.map((s) => ({ ...s, code: s.code.replace(/\s+/g, " ").slice(0, 1800) })) });
    }
  }
  // the Poisoned Condition as the system holds it, and every script in the table that speaks of poison
  const cond = [];
  for (const st of [...(CONFIG.statusEffects ?? []), ...Object.values(game.wfrp4e?.config?.systemEffects ?? {})]) {
    if (!/poison/i.test(`${st.id ?? ""} ${st.name ?? ""}`)) continue;
    cond.push({ id: st.id ?? null, name: st.name ?? "", transfer: st.system?.transferData ?? null,
      scripts: (st.system?.scriptData ?? []).map((s) => ({ trigger: s.trigger, label: s.label ?? "", code: code(s.script).replace(/\s+/g, " ").slice(0, 1800) })) });
  }
  const loose = Object.entries(table).filter(([, c]) => /poison/i.test(String(c))).map(([id, c]) => ({ id, code: String(c).replace(/\s+/g, " ").slice(0, 700) }));
  const traits = [];
  return { rows, traits, cond, loose, tableSize: Object.keys(table).length, version: game.system.version };
}, null, 240000);
info(`WFRP4e ${out.version}: ${out.rows.length} poison items with scripts in the owned compendia`);
for (const r of out.rows) {
  info(`poison | ${r.name} | ${r.pack} | ${r.type}${r.trappingType ? ` (${r.trappingType})` : ""} | effects ${JSON.stringify(r.effects)}`);
  for (const s of r.scripts) info(`  script | ${r.name} | ${s.effect} | ${s.trigger} | ${s.label} | ${s.code}`);
}
for (const c of out.cond) info(`condition | ${c.id} | ${c.name} | ${JSON.stringify(c.transfer)} | ${JSON.stringify(c.scripts)}`);
info(`script table: ${out.tableSize} scripts, ${out.loose.length} speak of poison`);
for (const l of out.loose) info(`  table | ${l.id} | ${l.code}`);
check(out.rows.length > 0, "the owned compendia hold poison items with scripts", out.rows.length);
finish();
