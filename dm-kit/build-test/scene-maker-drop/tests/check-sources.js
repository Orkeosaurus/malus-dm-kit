// Check 0: every catalogue source, variant, floor and camp resolves to a scene in an installed pack. Reads only.
const cat = (await (await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" })).json()).maps;
const bad = [], ok = []; const seen = new Set();
const all = e => [["source", e.source], ...Object.entries(e.variants ?? {}).flatMap(([k, v]) => Object.entries(v).map(([n, s]) => [`${k}.${n}`, s])),
  ...(e.floors ?? []).map(f => [`floor ${f.name}`, f.source]), ...Object.entries(e.camp ?? {}).flatMap(([n, v]) => Object.entries(v).map(([s, x]) => [`camp ${n} ${s}`, x]))];
for (const e of cat) for (const [what, s] of all(e)) {
  const key = `${s.pack}.${s.id}`; if (seen.has(key)) continue; seen.add(key);
  const pack = game.packs.get(s.pack);
  const idx = pack ? await pack.getIndex() : null;
  const hit = idx?.get(s.id);
  if (!hit) bad.push(`${e.id} ${what}: ${key}`); else ok.push(hit.name);
}
return { checked: seen.size, bad };
