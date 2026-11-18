// Probe 1 test scene: the code-made cave picture as background, walls along the cave edge, darkness 1,
// token vision, one PC-sized test token carrying a torch-sized light. Everything is named "(SM test)".
const T = {}; let tp = performance.now();
const lap = k => { const n = performance.now(); T[k] = Math.round(n - tp); tp = n; };
const walls = globalThis.__smProbeWalls;
if (!walls) return { error: "no wall loops cached; run run-probe.js first" };
const player = game.users.find(u => u.name === "Dustin (Player)");
const users = game.users.map(u => ({ name: u.name, role: u.role, active: u.active }));
const SRC = "worlds/malus/scene-maker/probe/probe-cave.webp";
const scene = await Scene.create({
  name: "Probe cave (SM test)", width: 4000, height: 3000, padding: 0, backgroundColor: "#000000",
  navigation: false, active: false, tokenVision: true, fog: { exploration: false },
  grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" },
  environment: { darknessLevel: 1, globalLight: { enabled: false } },
  levels: [{ name: "Ground", background: { src: SRC, color: "#000000" } }],
  ownership: { default: 2 },
  flags: { world: { smProbe: true } }
});
lap("scene_create_ms");
const level = scene.initialLevel?.id ?? scene.levels.contents[0]?.id;
const wallData = [];
for (const loop of walls) for (let i = 0; i < loop.length; i++) {
  const a = loop[i], b = loop[(i + 1) % loop.length];
  wallData.push({ c: [a[0], a[1], b[0], b[1]], flags: { world: { smProbe: true } } });
}
await scene.createEmbeddedDocuments("Wall", wallData);
lap("walls_create_ms");
const actor = await Actor.create({ name: "Probe torchbearer (SM test)", type: "npc", img: "icons/svg/mystery-man.svg",
  ownership: { default: 0, ...(player ? { [player.id]: 2 } : {}) }, flags: { world: { smProbe: true } } }, { skipItems: true });
lap("actor_create_ms");
const [tok] = await scene.createEmbeddedDocuments("Token", [{
  name: "Probe torchbearer (SM test)", actorId: actor.id, actorLink: false, x: 850, y: 1400, width: 1, height: 1, level,
  texture: { src: "icons/svg/mystery-man.svg" }, disposition: 1,
  sight: { enabled: true, range: 0, visionMode: "basic" },
  light: { bright: 5, dim: 12, color: "#ff9a3c", alpha: 0.45, animation: { type: "torch", speed: 3, intensity: 3 } },
  flags: { world: { smProbe: true } }
}]);
lap("token_create_ms");
const bg = scene.levels.contents[0]?.background?.src;
return { sceneId: scene.id, level, background: bg, walls: scene.walls.size, tokenId: tok?.id, tokenLevel: tok?.level,
  sight: tok?.sight, light: { dim: tok?.light?.dim, bright: tok?.light?.bright }, actorId: actor.id, player: player?.id ?? null, users, T };
