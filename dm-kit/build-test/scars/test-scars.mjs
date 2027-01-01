// Scars that show (issue #181): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/scars-that-show.md ("How to check it worked"). From the clone's top folder:
//
//   node dm-kit/build-test/scars/test-scars.mjs             every check, then the clean-up
//   node dm-kit/build-test/scars/test-scars.mjs --cleanup   only the clean-up: after a run that stopped part-way
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login on the new module, no player in the game, the push
// deployed (sandbox.js; the module's files are live through its link), the sandbox built. It backs the world up first.
// Everything happens in the sandbox, on one "(Tutorial)" copy: it resets the sandbox, puts a real Critical Wound that takes
// an eye on the copy (or, when the system's own scripts do not finish, the injury alone), puts a stand-in picture (two of
// Foundry's own icons) on it everywhere, takes it off by hand, hides and shows a mutation through the card's test switch,
// and resets the sandbox with the stand-in still on. One token of the copy is added on a second sandbox map for it and
// taken off again. Every real character's pictures, and every other actor's, are compared with the start.
// Prints PASS / FAIL / INFO lines; exit 1 when any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { inPage, table, info, fail, finish, sleep, j } from "../foundry-automation/lib.mjs";

const CLEANUP_ONLY = process.argv.includes("--cleanup");
const check = (what, ok, got = "") => (ok ? console.log(`PASS ${what}${got ? ` (${String(got).slice(0, 300)})` : ""}`) : fail(what, got));
// what waits to be told to the DM of the sandbox (the bridge); clear: dropped, so a test's lines never reach it
const digest = async (clear = false) => { try { return await (await fetch("http://127.0.0.1:30777/digest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "tutorial", clear }), signal: AbortSignal.timeout(8000) })).json(); } catch (e) { return { digest: `(the bridge did not answer: ${e.message})` }; } };
const FACE = "icons/svg/eye.svg", CHIP = "icons/svg/skull.svg";

// ---------- in the hidden login's page ----------
function setup() {
  const T = (window.__scars = {
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    SS: async (a) => { const m = game.macros.getName("Sandbox setup"); return m ? String(await m.execute({ args: a }) ?? "") : "(no macro \"Sandbox setup\")"; },
    isCopy: (x) => !!x.getFlag("world", "tutorialCopy") && !!x.getFlag("world", "tutorialOf") && x.getFlag("world", "tutorialOf") !== x.id,
    copies: () => game.actors.filter((x) => x.type === "character" && T.isCopy(x) && !x.getFlag("world", "buildBin")).sort((a, b) => a.name.localeCompare(b.name)),
    tokens: (id) => game.scenes.contents.flatMap((s) => s.tokens.filter((t) => t.actorId === id).map((t) => ({ scene: s.name, id: t.id, img: t.texture.src }))),
    // the maps in use they stand on: a scene in the Build bin keeps its tokens, and counts for nothing here
    maps: (id) => [...new Set(game.scenes.filter((s) => !s.getFlag("world", "buildBin") && s.tokens.some((t) => t.actorId === id)).map((s) => s.name))],
    look: (id) => { const x = game.actors.get(id); return x && { img: x.img, proto: x.prototypeToken.texture.src, tokens: T.tokens(id), state: globalThis.MalusScars.stateOf(x) }; },
    // the record settles a moment after the sheet changes, in the window that is the table
    until: async (fn, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await T.wait(250)) { const r = fn(); if (r) return r; } return fn(); },
    // everyone's pictures but the sandbox's own people's
    campaign: () => JSON.stringify(game.actors.filter((x) => !["sandbox", "tutorialCopy", "tutorialNPC"].some((k) => x.getFlag("world", k))).map((x) => [x.id, x.img, x.prototypeToken.texture.src, x.getFlag("world", "malusScars") ?? null, T.tokens(x.id)])),
  });
  return { copies: T.copies().map((x) => x.name), build: globalThis.MalusScars?.build ?? null, show: !!globalThis.MalusFallen?.show, hub: !!game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub"),
    table: globalThis.MalusTable?.state?.().table ?? game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? "Claude" };
}
async function deployed() {
  const r = await fetch(`worlds/${game.world.id}/dm-helper/sandbox.js?t=${Date.now()}`, { cache: "no-store" });
  return r.ok && (await r.text()).includes("MalusScars");
}
async function cleanup() {
  const T = window.__scars, out = [];
  if (globalThis.MalusFallen) globalThis.MalusFallen.testSwitch = false;
  const reset = await T.SS({ action: "reset" });
  for (const s of game.scenes) { const mine = s.tokens.filter((t) => t.getFlag("world", "scarsTest")).map((t) => t.id); if (mine.length) { await s.deleteEmbeddedDocuments("Token", mine); out.push(`${mine.length} test token taken off "${s.name}"`); } }
  return { ok: /Sandbox reset to the stocked start/.test(reset), reset: reset.split("\n").slice(0, 2).join(" | "), out };
}

// ---------- start ----------
await table();
let env = await inPage(setup);
// just after a reload the login answers a few seconds before the module's last parts are in
for (let i = 0; i < 20 && !(env.build && env.show); i++) { await sleep(1500); env = await inPage(setup); }
if (!env.build || !env.show) { fail("0. the hidden login runs scars.js and the new fallen.js (deploy, then node dm-kit/panel/claude-login.mjs)", env); finish("scars test"); }
check("0. sandbox.js in the world's folder is the new one", await inPage(deployed));
if (!env.hub || !env.copies.length) { fail("0. the sandbox is built and has a copy", env); finish("scars test"); }
info(`the table is ${env.table}'s window: if that is the Gamemaster's, it must run the new module too (reload-gm.mjs --if-stale)`);
const pc = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
info(`world backup: ${pc.backupWorld().path}`);
if (CLEANUP_ONLY) { const c = await inPage(cleanup, null, 600000); check("clean-up: the sandbox is at its stocked start", c.ok, c.reset); info(c.out.join("; ") || "nothing of the test was left"); finish("clean-up"); }

const campaign = await inPage(() => window.__scars.campaign());
const first = await inPage(cleanup, null, 600000);
check("0. the sandbox reset to its stocked start before the checks", first.ok, first.reset);

// ---------- 1 the copy, standing on two maps ----------
const who = await inPage(async () => {
  const T = window.__scars, fixed = game.scenes.filter((s) => s.getFlag("world", "sandboxFixed"));
  if (!T.copies().some((c) => !globalThis.MalusScars.stateOf(c))) return null;       // every real character has a scar of their own by now
  const clean = T.copies().filter((c) => !globalThis.MalusScars.stateOf(c)), copy = clean.find((c) => T.tokens(c.id).length) ?? clean[0], on = new Set(T.maps(copy.id));
  for (const s of fixed.filter((s) => !on.has(s.name)).slice(0, Math.max(0, 2 - on.size))) {
    const r = s.dimensions.sceneRect, d = (await copy.getTokenDocument({ x: r.x + r.width / 2, y: r.y + r.height / 2, hidden: true, flags: { world: { scarsTest: true } } })).toObject();
    await s.createEmbeddedDocuments("Token", [d]);
  }
  return { id: copy.id, name: copy.name, species: copy.system.details.species.value, real: game.actors.get(copy.getFlag("world", "tutorialOf"))?.name, maps: T.maps(copy.id), before: T.look(copy.id) };
}, null, 60000);
if (!who) { fail("1. there is a copy with no scar of its real character's"); finish("scars test"); }
check("1. a copy stands on two sandbox maps or more, and has no scar yet", who.maps.length >= 2 && !who.before.state, `${who.name}: ${who.maps.join(", ")}; ${who.before.tokens.length} tokens in all`);

// ---------- 2 a Critical Wound takes an eye ----------
const eye = await inPage(async (id) => {
  const T = window.__scars, copy = game.actors.get(id);
  const pack = game.packs.get("wfrp4e-core.items"), row = pack?.index.find((i) => i.type === "injury" && i.name === "Amputated Eye");
  if (!row) return { error: "no \"Amputated Eye\" in the core items" };
  // the Critical Wound whose own script puts that injury on: read from the head's table, no name written here
  const scripts = game.wfrp4e.config.effectScripts ?? {}, of = (s) => { const k = /^\[Script\.(\w+)\]$/.exec(String(s ?? "").trim())?.[1]; return String(k ? scripts[k] ?? "" : s ?? ""); };
  let crit = null;
  for (const r of game.wfrp4e.tables.findTable("crithead")?.results ?? []) {
    let it = null;
    try { it = r.documentUuid ? await fromUuid(r.documentUuid) : null; } catch { it = null; }
    if (it?.effects?.some((e) => (e.system?.scriptData ?? []).some((s) => of(s.script).includes(row._id)))) { crit = it; break; }
  }
  const has = () => copy.items.find((i) => i.type === "injury" && i.name === "Amputated Eye");
  // The injury asks "Left Eye" or "Right Eye" in a window ("Location", the system's LocationalItemModel.promptLocation) and
  // lands only once that is answered. In play the character's player does; here the test says left.
  const answered = new Set(), title = game.i18n.localize("Location");
  const answer = setInterval(() => {
    for (const app of foundry.applications.instances.values()) {
      const b = app.title === title && !answered.has(app.id) ? app.element?.querySelector('button[data-action="left"]') : null;
      if (b) { answered.add(app.id); b.click(); }
    }
  }, 250);
  let how = "the injury alone";
  if (crit) {
    const o = crit.toObject(); delete o._id;
    try { await Promise.race([copy.createEmbeddedDocuments("Item", [o]), T.wait(15000)]); } catch (e) { how = `the injury alone (the Critical Wound: ${e.message})`; }
    if (await T.until(has, 10000)) how = `a Critical Wound of the system's own (${crit.name})`;
  }
  clearInterval(answer);
  // with its side given the injury asks nothing; skipLocationValue, or the system writes over the words of a place it has no name for
  if (!has()) { const o = (await pack.getDocument(row._id)).toObject(); delete o._id; o.system.location = { key: "lEye", value: "Left Eye" }; await copy.createEmbeddedDocuments("Item", [o], { skipLocationValue: true }); }
  const st = await T.until(() => T.look(id).state);
  return { how, asked: answered.size, key: has()?.system.location.key, look: T.look(id), scar: st?.scars ?? null, list: globalThis.MalusScars.list() };
}, who.id, 90000);
info(`2. the eye was lost by ${eye.how ?? "nothing"}; "left or right?" was asked ${eye.asked ?? 0} times; its place on the sheet: "${eye.key ?? ""}"`);
check("2. one scar stands on the copy: a lost left eye, with its cause when a Critical Wound took it", eye.scar?.length === 1 && eye.scar[0].part === "eye" && eye.scar[0].side === "left" && (!/^a Critical/.test(eye.how) || !!eye.scar[0].cause), j(eye.scar ?? eye));
check("2. and no picture changed", eye.look && j([eye.look.img, eye.look.proto, eye.look.tokens]) === j([who.before.img, who.before.proto, who.before.tokens]), j(eye.look));
check("2. the list names it as owed", new RegExp(`${who.name.replace(/[()]/g, "\\$&")} \\[sandbox\\]: OWED: left eye`).test(eye.list ?? ""), eye.list);

// ---------- 3 the prompt ----------
const text = await inPage(async (id) => { const X = globalThis.MalusScars, open = await X.prompt(id), sided = /^ASK FIRST/.test(open) ? await X.prompt(id, { side: "left" }) : open; return { open, sided }; }, who.id);
info(`3. the prompt as it reads off this sheet:\n${text.sided}`);
check("3. the prompt has the portrait, the token, the eye, the species and \"change only this\"", ["PORTRAIT", "TOKEN", "Change only this", "eye is lost", who.species].every((w) => text.sided.includes(w)) && !/undefined|null/.test(text.sided), text.open.slice(0, 120));

// ---------- 4 the stand-in goes on everywhere, and stays ----------
const on = await inPage(async ({ id, FACE, CHIP }) => { const T = window.__scars, said = await globalThis.MalusScars.wear(id, FACE, CHIP); await T.wait(4000); return { said, look: T.look(id) }; }, { id: who.id, FACE, CHIP });
check("4. the stand-in picture is on the sheet, its prototype token and every token on every map, four seconds later too", /^ok/.test(on.said) && on.look.img === FACE && on.look.proto === CHIP && on.look.tokens.length === who.before.tokens.length && on.look.tokens.every((t) => t.img === CHIP), j(on));
const same = (look) => j([look.img, look.proto, look.tokens]) === j([who.before.img, who.before.proto, who.before.tokens]);
const off = await inPage(async (id) => ({ said: await globalThis.MalusScars.undo(id), look: window.__scars.look(id) }), who.id);
check("4. undo puts every old picture back", /^ok/.test(off.said) && same(off.look), j(off));
check("4. a picture that is not there is refused", /^failed: there is no picture/.test(await inPage((id) => globalThis.MalusScars.wear(id, "icons/svg/no-such-picture.svg", "icons/svg/no-such-picture.svg"), who.id)));

// ---------- 5 a mutation hidden, then shown ----------
const mut = await inPage(async ({ id, real }) => {
  const T = window.__scars, F = globalThis.MalusFallen, copy = game.actors.get(id), a = game.actors.getName(real);
  const pack = game.packs.get("wfrp4e-core.items"), row = pack.index.find((i) => i.type === "mutation" && /^fur$/i.test(i.name)) ?? pack.index.find((i) => i.type === "mutation");
  const o = (await pack.getDocument(row._id)).toObject(); delete o._id;
  for (const e of o.effects ?? []) if (Array.isArray(e.system?.scriptData)) e.system.scriptData = e.system.scriptData.filter((s) => !["immediate", "onCreate", "addItems"].includes(s.trigger));
  o.flags = { ...(o.flags ?? {}), world: { mutation: "physical", mutationCard: "scars-test" } };
  await copy.setFlag("world", "mutationCard", { id: "scars-test", stage: "taken", quiet: true });      // so its real player is whispered nothing
  await copy.createEmbeddedDocuments("Item", [o], { skipSpecialisationChoice: true });
  await T.wait(2500);
  const said = game.messages.size, shown = () => T.look(id).state.scars.some((s) => s.what === "shows");
  const shut = await F.show(copy, "scars-test", false);
  F.testSwitch = true;
  const realNo = a ? await F.show(a, "scars-test", true) : "refused: (no real character)";
  const hide = await F.show(copy, "scars-test", false);
  await T.wait(2500);
  const hidden = { owed: shown(), chat: game.messages.size - said };
  const show = await F.show(copy, "scars-test", true);
  F.testSwitch = false;
  await T.until(shown);
  return { name: o.name, shut, realNo, hide, hidden, show, owed: shown(), chat: game.messages.size - said, list: globalThis.MalusScars.list() };
}, { id: who.id, real: who.real }, 60000);
check("5. only its player says whether it shows: a Gamemaster login is refused, and with the test switch a real character still is", /^refused/.test(mut.shut) && /^refused/.test(mut.realNo), j([mut.shut, mut.realNo]));
check("5. hidden: no scar, and not a word in chat or in a whisper", /^ok/.test(mut.hide) && !mut.hidden.owed && mut.hidden.chat === 0, j(mut));
check("5. shown: it is owed", /^ok/.test(mut.show) && mut.owed && mut.chat === 0, mut.list);

const told = await digest();
check("5. the DM is told both, and that the picture is the old one still", told.digest?.includes(`hides ${mut.name}`) && told.digest.includes(`lets ${mut.name} show`), told.digest);

// ---------- 6 the reset with the stand-in on ----------
const again = await inPage(({ id, FACE, CHIP }) => globalThis.MalusScars.wear(id, FACE, CHIP), { id: who.id, FACE, CHIP });
check("6. the stand-in is on again before the reset", /^ok/.test(again), again);
const resetLook = await inPage(async (id) => { const T = window.__scars, said = await T.SS({ action: "reset" }); return { said, look: T.look(id) }; }, who.id, 600000);
check("6. the sandbox's reset takes it off everywhere: sheet, prototype token and every token as before", /Sandbox reset to the stocked start/.test(resetLook.said) && same(resetLook.look), j(resetLook.look));
check("6. and the copy's scars are the real character's again", j(resetLook.look.state) === j(who.before.state), j(resetLook.look.state));

const last = await inPage(cleanup, null, 600000);
await digest(true);
check("7. cleaned up", last.ok, `${last.reset}; ${last.out.join("; ")}`);
check("7. every real character's pictures, and every other actor's outside the sandbox, are the same as before", campaign === (await inPage(() => window.__scars.campaign())));
info("not seen here: the player's own line (\"Lost: left eye\") and the two buttons on a real card need a player's window. Say so in the report.");
finish("scars test");
