// Added by the installer: checks the dress fix (a camp's bedrolls in a ring, crates in a cluster) on a fresh copy.
const SM = args => game.macros.getName("Scene Maker").execute({ args, ...args });
const T = "(SM test)";
await SM({ action: "open", place: `Camp check ${T}`, map: "open-road", go: false });
const out = {};
out.dress = await SM({ action: "dress", place: `Camp check ${T}`, props: [{ kind: "camp", at: "centre", count: 3 }, { kind: "crates", count: 4, at: [12, 10] }] });
const sc = game.scenes.getName(`Camp check ${T}`);
out.tiles = sc.tiles.map(t => [t.flags.world.sceneMaker.prop, t.x, t.y, t.rotation]);
return out;
