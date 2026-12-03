// Ready the owed fight (2026-12-03, thread "Run a real playtest fight"; Dustin: "Set up one real playtest fight to
// cover the features still marked 'real fight owed'"). For the PC step, after the deploy:
//
//   node dm-kit/build-test/owed-fight/ready.mjs
//
// The fight itself is the sandbox test card's line "owed-fight" (dm-kit/sandbox/tests.md): the DM sets it up when a
// player says "Run the owed fight". This script checks that everything that line needs is there, and redraws the
// "Sandbox test card" journal so the new line shows (Sandbox setup's mark action with as: "clear", which changes no
// mark that exists). It changes nothing else: no scene, actor or token. Prints PASS / FAIL / INFO lines and exits 1
// if any check failed. Needs Foundry up with the hidden Claude login (Edge, debug port 9333). Self-contained: dm-kit
// is a link to the DM's folder, so this imports nothing from tools/.

import { readFileSync } from "node:fs";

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
let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

// the fight desk's switch for the sandbox (a file in the clone, read by the bridge)
try {
  const fc = JSON.parse(readFileSync(new URL("../../panel/fight-config.json", import.meta.url), "utf8"));
  check("the sandbox's fight desk is on Haiku (panel/fight-config.json tutorial)", fc.tutorial === "haiku", `tutorial: ${fc.tutorial}, campaign: ${fc.campaign}`);
} catch (e) { check("panel/fight-config.json reads", false, e.message); }

const page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (node tools/start-foundry.mjs)"); process.exit(1); }
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);

const s = await inPage(async () => {
  const out = { ready: game.ready, gm: game.user.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name) };
  out.sandbox = !!game.journal.getName("DM Helper (Sandbox)");
  const road = game.scenes.find((x) => x.getFlag("world", "tutorial") && x.getFlag("world", "sandboxFixed") === "road");
  out.road = road ? { name: road.name, tokens: road.tokens.map((t) => `${t.name}${t.hidden ? " (hidden)" : ""}`) } : null;
  try { out.engine = game.settings.get("malus-narrator", "fightEngine"); } catch (e) { out.engine = `(no setting: ${e.message})`; }
  out.module = game.modules.get("malus-narrator")?.active ?? false;
  // the stat blocks the line casts (Tribes & Tribulations)
  const pack = game.packs.get("wfrp4e-tribes.actors");
  out.pack = !!pack;
  out.foes = {};
  if (pack) {
    const idx = await pack.getIndex();
    for (const n of ["Snotling", "Forest Goblin"]) {
      const e = idx.find((i) => i.name === n);
      if (!e) { out.foes[n] = null; continue; }
      const a = await pack.getDocument(e._id);
      out.foes[n] = { size: a.system?.details?.size?.value ?? null, wounds: a.system?.status?.wounds?.max ?? null,
        weapons: a.itemTypes.weapon.map((w) => `${w.name} (${w.system?.weaponGroup?.value ?? "?"})`),
        traits: a.itemTypes.trait.map((t) => t.name) };
    }
    out.near = idx.filter((i) => /snotling|forest goblin/i.test(i.name)).map((i) => i.name);
  }
  // the copies: who can shoot, and Weapon Skill Bonus (how many Deathblows a Turn)
  out.copies = game.actors.filter((a) => / \(Tutorial\)$/.test(a.name)).map((a) => ({ name: a.name,
    wsb: Math.floor(Number(a.system?.characteristics?.ws?.value ?? 0) / 10), size: a.system?.details?.size?.value ?? null,
    wounds: `${a.system?.status?.wounds?.value}/${a.system?.status?.wounds?.max}`,
    statuses: [...(a.statuses ?? [])],
    ranged: a.itemTypes.weapon.filter((w) => ["bow", "crossbow", "sling", "throwing", "blackpowder", "engineering"].includes(w.system?.weaponGroup?.value)).map((w) => w.name),
    melee: a.itemTypes.weapon.filter((w) => w.system?.equipped?.value ?? w.system?.equipped).map((w) => w.name) }));
  return out;
});
if (!s?.ready || !s.gm) { console.log(`FAIL  the Claude login is not a ready GM (${JSON.stringify(s)})`); process.exit(1); }
info("players logged in", s.players.join(", ") || "none");
check("the sandbox exists", s.sandbox);
check("the sandbox has its fixed map The High Road", !!s.road, s.road ? `${s.road.name}: ${s.road.tokens.join(", ") || "no tokens"}` : "Sandbox setup add {key: \"road\"} makes it");
check("the narrator module is active", s.module === true);
check("the fight engine is on (malus-narrator.fightEngine)", s.engine === true, String(s.engine));
check("Tribes & Tribulations' actor pack is there", s.pack);
for (const [n, f] of Object.entries(s.foes ?? {})) {
  check(`the stat block "${n}" is in wfrp4e-tribes.actors`, !!f, f ? `Size ${f.size}, W ${f.wounds}; weapons: ${f.weapons.join(", ") || "none"}; traits: ${f.traits.join(", ")}` : `names near it: ${(s.near ?? []).join(", ")}`);
}
const snot = s.foes?.Snotling;
if (snot) check("Snotlings are smaller than the copies (every PC melee hit on one is a Deathblow, Size p. 341)",
  ["tiny", "ltl", "sml"].includes(snot.size), `Snotling size ${snot.size}`);
const gob = s.foes?.["Forest Goblin"];
if (gob) info("the goblin archer", gob.weapons.some((w) => /\((bow|sling)\)/.test(w)) ? "its stat block has a bow or sling" : "its stat block has no bow: the DM gives the archer a Core Bow and arrows by order, as tests.md says");
for (const c of s.copies ?? []) info(c.name, `WSB ${c.wsb}, Size ${c.size}, Wounds ${c.wounds}; equipped: ${c.melee.join(", ") || "none"}; shoots with: ${c.ranged.join(", ") || "nothing"}${c.statuses.length ? `; statuses: ${c.statuses.join(", ")}` : ""}`);
check("at least one copy exists", (s.copies ?? []).length > 0);

// redraw the test card so the new line shows (mark ... clear changes no existing mark)
const r = await inPage(async () => {
  const m = game.macros.getName("Sandbox setup");
  if (!m) return { said: "(no macro \"Sandbox setup\")" };
  let said;
  try { said = String(await m.execute({ args: { action: "mark", test: "owed-fight", as: "clear" } }) ?? ""); } catch (e) { said = `(threw: ${e.message})`; }
  const card = game.journal.find((x) => x.getFlag("world", "sandboxCard"));
  const shown = !!card?.pages.find((p) => /The owed fight/.test(p.text?.content ?? ""));
  return { said, shown };
});
info("Sandbox setup mark owed-fight clear", r.said);
check("the test card shows the line \"The owed fight\"", r.shown === true, r.shown ? "" : "deploy sandbox/test-card.json first (tools/deploy.ps1)");

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed: the owed fight is ready to run.");
process.exit(failed ? 1 : 0);
