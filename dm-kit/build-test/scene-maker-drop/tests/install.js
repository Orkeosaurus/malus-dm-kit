// Puts the "Scene Maker" loader macro into Foundry (GM-only, in the DM Helper's folder if it has one). Safe to run again.
const code = await (await fetch(`worlds/${game.world.id}/dm-helper/scene-maker-macro.js?t=${Date.now()}`, { cache: "no-store" })).text();
const helper = game.macros.getName("DM Helper");
let m = game.macros.getName("Scene Maker");
const data = { name: "Scene Maker", type: "script", command: code, img: "icons/svg/village.svg",
  folder: helper?.folder?.id ?? null, ownership: { default: 0 } };
if (m) await m.update({ command: code }); else m = await Macro.create(data);
const cat = await (await fetch(`worlds/${game.world.id}/dm-helper/map-catalogue.json?t=${Date.now()}`, { cache: "no-store" })).json();
const lib = await (await fetch(`worlds/${game.world.id}/dm-helper/prop-library.json?t=${Date.now()}`, { cache: "no-store" })).json();
const missing = [];
for (const [k, p] of Object.entries({ ...lib.pieces, ...Object.fromEntries(Object.entries(lib.textures).map(([k, v]) => [k, { src: v }])) }))
  if (!(await fetch(p.src, { method: "HEAD" })).ok) missing.push(k);
return { macro: m.id, folder: m.folder?.name ?? null, catalogue: cat.maps.length, props: Object.keys(lib.pieces).length, missingProps: missing, test: await m.execute({ args: { action: "catalogue" }, action: "catalogue" }) };
