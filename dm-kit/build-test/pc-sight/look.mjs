// What each player character's tokens can see (2026-11-27, thread "Fix Lambert going blind again"; Dustin: "i noticed
// lambert's character is blind again"). Read-only: it changes nothing in the world. For the PC step:
//
//   node dm-kit/build-test/pc-sight/look.mjs
//
// For every PC and sandbox copy (an actor a non-GM user owns or plays, or a "(Tutorial)" copy) it prints: who owns it,
// whose character it is, its Conditions and effects (Blinded among them), its prototype token's vision, and every
// placed token of it on every scene with that token's vision, light and the scene's own vision and darkness. Lines
// starting SUSPECT name what would leave that player seeing nothing. Needs Foundry up with the hidden Claude login
// (Edge, debug port 9333). Self-contained: dm-kit is a link to the DM's folder, so this imports nothing from tools/.

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function evaluate(page, expression, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result?.result?.value);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

const page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world"); process.exit(1); }

const out = await evaluate(page, `(${(() => {
  const players = game.users.filter((u) => !u.isGM);
  const pcs = game.actors.filter((a) => a.type === "character" || / \(Tutorial\)$/.test(a.name)
    || players.some((u) => u.character?.id === a.id || a.testUserPermission(u, "OWNER")));
  const vis = (s) => s ? { enabled: s.enabled, range: s.range, angle: s.angle, visionMode: s.visionMode, brightness: s.brightness,
    saturation: s.saturation, contrast: s.contrast, attenuation: s.attenuation } : null;
  const lit = (l) => l ? { dim: l.dim, bright: l.bright } : null;
  const modes = (dm) => (Array.isArray(dm) ? dm : Object.entries(dm ?? {}).map(([id, m]) => ({ id, ...(m ?? {}) })))
    .map((m) => `${m.id}:${m.enabled ? "on" : "off"}:${m.range}`).join(" ");
  const users = game.users.map((u) => ({ name: u.name, gm: u.isGM, active: u.active, character: u.character?.name ?? null,
    viewing: u.viewedScene ? game.scenes.get(u.viewedScene)?.name ?? u.viewedScene : null }));
  const actors = pcs.map((a) => {
    const owners = Object.entries(a.ownership ?? {}).filter(([k, v]) => v >= 3 && k !== "default").map(([k]) => game.users.get(k)?.name ?? k);
    const effects = a.effects.map((e) => ({ name: e.name, statuses: [...(e.statuses ?? [])], disabled: e.disabled, origin: e.origin ?? null,
      created: e._stats?.createdTime ? new Date(e._stats.createdTime).toISOString() : null, flags: Object.keys(e.flags ?? {}) }));
    const pt = a.prototypeToken;
    const tokens = [];
    for (const sc of game.scenes) for (const t of sc.tokens) if (t.actorId === a.id) tokens.push({
      scene: sc.name, sceneActive: sc.active, sandbox: !!sc.getFlag("world", "tutorial"), travel: !!sc.flags?.world?.travel || !!sc.getFlag("world", "sceneMaker")?.journey,
      tokenVision: sc.tokenVision, darkness: sc.environment?.darknessLevel ?? sc.darkness, globalLight: sc.environment?.globalLight?.enabled ?? null,
      id: t.id, hidden: t.hidden, linked: t.actorLink, sight: vis(t.sight), detection: modes(t.detectionModes), light: lit(t.light),
      statuses: [...(t.actor?.statuses ?? [])], modified: t._stats?.modifiedTime ? new Date(t._stats.modifiedTime).toISOString() : null,
      lastBy: t._stats?.lastModifiedBy ? game.users.get(t._stats.lastModifiedBy)?.name ?? t._stats.lastModifiedBy : null });
    return { name: a.name, id: a.id, defaultOwn: a.ownership?.default ?? 0, owners, statuses: [...(a.statuses ?? [])], effects,
      proto: { sight: vis(pt.sight), detection: modes(pt.detectionModes), light: lit(pt.light), actorLink: pt.actorLink },
      modified: a._stats?.modifiedTime ? new Date(a._stats.modifiedTime).toISOString() : null,
      lastBy: a._stats?.lastModifiedBy ? game.users.get(a._stats.lastModifiedBy)?.name ?? a._stats.lastModifiedBy : null, tokens };
  });
  return { active: game.scenes.active?.name ?? null, users, actors };
}).toString()})()`);

console.log(`INFO  active scene: ${out.active}`);
for (const u of out.users) console.log(`INFO  user ${u.name}${u.gm ? " (GM)" : ""}${u.active ? " ONLINE" : ""}: character ${u.character ?? "-"}, viewing ${u.viewing ?? "-"}`);
for (const a of out.actors) {
  console.log(`\nACTOR ${a.name} (${a.id}) owners: ${a.owners.join(", ") || "none"}; default ${a.defaultOwn}; changed ${a.modified} by ${a.lastBy}`);
  console.log(`  statuses: ${a.statuses.join(", ") || "none"}`);
  for (const e of a.effects) console.log(`  effect: ${e.name} [${e.statuses.join(",")}]${e.disabled ? " disabled" : ""} made ${e.created} origin ${e.origin} flags ${e.flags.join(",")}`);
  console.log(`  prototype: sight ${JSON.stringify(a.proto.sight)} detection ${a.proto.detection} light ${JSON.stringify(a.proto.light)} linked ${a.proto.actorLink}`);
  if (a.statuses.includes("blinded")) console.log(`SUSPECT ${a.name} carries Blinded`);
  if (!a.proto.sight?.enabled) console.log(`SUSPECT ${a.name}'s prototype token has vision OFF (every new token of it is blind)`);
  if (!a.owners.length && !/Tutorial/.test(a.name)) console.log(`SUSPECT ${a.name} has no player owner`);
  for (const t of a.tokens) {
    console.log(`  token on "${t.scene}"${t.sceneActive ? " (ACTIVE)" : ""}${t.sandbox ? " sandbox" : ""}${t.travel ? " travel" : ""}: tokenVision ${t.tokenVision} darkness ${t.darkness} globalLight ${t.globalLight}; hidden ${t.hidden} linked ${t.linked}; sight ${JSON.stringify(t.sight)} detection ${t.detection} light ${JSON.stringify(t.light)}; changed ${t.modified} by ${t.lastBy}`);
    if (t.tokenVision && !t.sight?.enabled) console.log(`SUSPECT ${a.name}'s token on "${t.scene}" has vision OFF on a scene with token vision`);
    if (t.tokenVision && t.sight?.enabled && !t.sight.range && !(t.light?.dim || t.light?.bright) && !t.globalLight) console.log(`SUSPECT ${a.name}'s token on "${t.scene}" has no Night Vision and the scene no daylight: it sees only what the map's own lights reach`);
  }
}
