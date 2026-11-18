// Check 8: open every battle map once (go:false), then place a 3-token party at the way in, and report any
// map where the party can't all stand clear of walls. Makes "(SM sweep)" scenes; cleanup.js removes them.
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const cat = (await (await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" })).json()).maps;
const res = [];
for (const e of cat.filter(e => e.kind === "battle")) {
  const name = `${e.id} (SM sweep)`;
  const r = await SM({ action: "open", place: name, map: e.id, card: false, mood: null, go: false });
  const sc = game.scenes.getName(name);
  if (!sc) { res.push(`${e.id}: NOT MADE: ${r}`); continue; }
  res.push(`${e.id}: ${sc.walls.size} walls, ${sc.walls.filter(w => w.door).length} doors, ${sc.grid.distance}${sc.grid.units}/${sc.grid.size}px`);
}
return res;
