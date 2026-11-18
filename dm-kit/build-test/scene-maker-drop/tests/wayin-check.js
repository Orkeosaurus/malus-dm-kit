// Extra check 8 (read-only, added by the installer): all-maps.js opens with go:false, which places no tokens,
// so it never tests the way in. This runs the Scene Maker's OWN geometry code (cut out of scene-maker.js at
// run time) on every "(SM sweep)" scene: the way in it would use, and whether 3 PC-sized spots clear of walls
// and reachable from it are found. Changes nothing.
const src = await (await fetch(`worlds/${game.world.id}/dm-helper/scene-maker.js?t=${Date.now()}`, { cache: "no-store" })).text();
const a0 = src.indexOf("// ---------- geometry"), a1 = src.indexOf("function namedPoint");
const lc = s => String(s ?? "").trim().toLowerCase();
const geo = new Function("lc", src.slice(a0, a1) + "\nreturn { dims, spots, autoWayIn, fromImage, blockers };")(lc);
const cat = (await (await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" })).json()).maps;
const out = { ok: [], short: [] };
for (const sc of game.scenes.filter(s => /\(SM sweep\)$/.test(s.name))) {
  const rec = cat.find(e => e.id === sc.getFlag("world", "sceneMaker")?.map);
  const way = rec?.ways_in?.length ? { name: rec.ways_in[0].name, p: geo.fromImage(sc, rec.ways_in[0].at) } : geo.autoWayIn(sc);
  const d = geo.dims(sc), per = (sc.grid.distance || 2) / d.size;
  const pts = geo.spots(sc, way.p, 3);
  const yd = p => [Math.round((p.x - d.sceneX) * per), Math.round((p.y - d.sceneY) * per)];
  const line = `${rec?.id}: way in "${way.name}" at ${JSON.stringify(yd(way.p))} yd of ${Math.round(d.sceneWidth * per)}x${Math.round(d.sceneHeight * per)}; ${pts.length}/3 spots`;
  (pts.length >= 3 ? out.ok : out.short).push(line);
}
return out;
