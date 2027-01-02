// Left or right, where nobody is asked (issue #207): the real test in Foundry, for the PC step. From the clone's top
// folder, with no player in the game and the hidden "Claude" login on the new module (claude-login.mjs after the deploy):
//
//   node dm-kit/build-test/injury-side/test-injury-side.mjs
//
// In the hidden login a real Critical Wound that takes an eye is put, by the fight engine, on a sandbox NPC and on one
// "(Tutorial)" copy; the NPC loses a second eye and an ear by hand. Each injury must land by itself, with no "Location"
// window left open: the NPC's with a side, the copy's saying that its side is owed. Then the side is written as the DM
// does. A world backup first. Everything it put on the two is taken off again, their Wounds and scars are set back; the
// sandbox is not reset.
// Prints PASS / FAIL / INFO lines; exit 1 when any check failed.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { inPage, table, info, fail, finish, j, headWoundThatBrings } from "../foundry-automation/lib.mjs";

const check = (what, ok, got = "") => (ok ? console.log(`PASS ${what}${got ? ` (${String(got).slice(0, 300)})` : ""}`) : fail(what, got));
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.resolve("dm-kit/voice/foundry-module/malus-narrator/injury-side.js"), "utf8"))?.[1];

await table();
const env = await inPage(() => ({ build: globalThis.MalusInjurySide?.BUILD ?? null, wrapped: !!CONFIG.Item.dataModels.injury.prototype.promptLocation?.malusSide, me: game.user.name }));
if (env.build !== BUILD || !env.wrapped || env.me !== "Claude") { fail("0. the hidden login runs the pushed injury-side.js and the system's question is wrapped (else: node dm-kit/panel/claude-login.mjs)", env); finish("injury side test"); }
console.log("PASS 0. the hidden login runs the pushed injury-side.js and the system's question is wrapped");

const pc = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
info(`world backup: ${pc.backupWorld().path}`);

const r = await inPage(async (wound) => {
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), Side = globalThis.MalusInjurySide, out = {};
  const until = async (fn, ms = 12000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) { const x = fn(); if (x) return x; } return fn(); };
  const title = game.i18n.localize("Location"), windows = () => [...foundry.applications.instances.values()].filter((a) => a.title === title).length;
  const mine = (a) => !a.getFlag("world", "buildBin");
  const npc = game.actors.find((a) => a.type === "npc" && (a.getFlag("world", "sandbox") || a.getFlag("world", "tutorialNPC")) && mine(a) && !a.items.some((i) => ["injury", "critical"].includes(i.type)));
  const copy = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.getFlag("world", "tutorialOf") && a.getFlag("world", "tutorialOf") !== a.id && mine(a) && !a.items.some((i) => i.type === "injury"));
  if (!npc || !copy) return { error: `no sandbox ${npc ? "copy" : "NPC"} without an injury: is the sandbox built and at its stocked start?` };
  const pack = game.packs.get("wfrp4e-core.items"), row = (name) => pack.index.find((i) => i.type === "injury" && i.name === name);
  const crit = wound ? await fromUuid(wound) : null;
  if (!crit) return { error: "no Critical Wound in the head's table whose script takes an eye" };
  const F = await import("/modules/malus-narrator/fight.js");
  const open0 = windows(), was = [npc, copy].map((a) => ({ a, items: new Set(a.items.map((i) => i.id)), effects: new Set(a.effects.map((e) => e.id)), wounds: a.system.status.wounds.value, scars: a.getFlag("world", "malusScars") ?? null }));
  const strike = async (a) => { const o = crit.toObject(); delete o._id; o.system.location = { key: "head", value: "Head" }; return F.putCrit(a, o, { wait: 8000, take: 2000 }); };
  const hand = async (a, name) => { const o = (await pack.getDocument(row(name)._id)).toObject(); delete o._id; return Promise.race([a.createEmbeddedDocuments("Item", [o]).then(() => "landed"), sleep(8000).then(() => "waits")]); };
  const eyes = (a) => a.items.filter((i) => i.type === "injury" && i.name === "Amputated Eye"), at = (i) => i && { key: i.system.location.key, value: i.system.location.value };
  try {
    out.crit = crit.name; out.npc = npc.name; out.copy = copy.name; out.playerIn = game.users.some((u) => u.active && !u.isGM);
    out.npcPut = await strike(npc);
    out.npcEye = at(await until(() => eyes(npc)[0]));
    out.second = row("Amputated Eye") && await hand(npc, "Amputated Eye");
    out.npcEyes = eyes(npc).map((i) => i.system.location.key).sort();
    out.ear = row("Amputated Ear") ? await hand(npc, "Amputated Ear") : "no such injury";
    out.npcEar = at(npc.items.find((i) => i.type === "injury" && i.name === "Amputated Ear"));
    out.copyPut = await strike(copy);
    const eye = await until(() => eyes(copy)[0]);
    out.copyEye = at(eye); out.owed = Side.sideOwed(eye);
    out.carry = (globalThis.MalusSick?.carryLine?.({ tokens: [{ actor: copy, name: copy.name }] }) ?? "").slice(0, 600);
    if (eye) await eye.update({ "system.location": { key: "lEye", value: "Left Eye" } });
    out.written = at(eye); out.stillOwed = Side.sideOwed(eye);
    await sleep(500);
    out.windows = windows() - open0;
  } catch (e) { out.broke = e.message; } finally {
    await sleep(1500);                                   // what the wound's own scripts still bring
    for (const w of was) {
      const items = w.a.items.filter((i) => !w.items.has(i.id)).map((i) => i.id);
      if (items.length) await w.a.deleteEmbeddedDocuments("Item", items);
      const fx = w.a.effects.filter((e) => !w.effects.has(e.id)).map((e) => e.id);
      if (fx.length) await w.a.deleteEmbeddedDocuments("ActiveEffect", fx);
      await w.a.update({ "system.status.wounds.value": w.wounds });
      await sleep(1500);                                 // scars.js writes its record again when the injury goes
      if (w.scars) await w.a.setFlag("world", "malusScars", w.scars); else if (w.a.getFlag("world", "malusScars")) await w.a.unsetFlag("world", "malusScars");
    }
    await sleep(500);
    out.back = was.every((w) => w.a.items.size === w.items.size && w.a.effects.size === w.effects.size && w.a.system.status.wounds.value === w.wounds && !!w.a.getFlag("world", "malusScars") === !!w.scars);
  }
  return out;
}, await headWoundThatBrings("Amputated Eye"), 120000).catch((e) => ({ error: e.message }));
if (r.error) { fail("1. the two sandbox sheets and the wound are there", r.error); finish("injury side test"); }
info(`the wound: ${r.crit}; on ${r.npc} (an NPC) and ${r.copy} (a character whose player is ${r.playerIn ? "IN: the copy's checks do not count" : "out"})`);
if (r.broke) fail("the run broke off", r.broke);
check("1. an NPC's lost eye is on its sheet with a side, nobody asked", /^(l|r)Eye$/.test(r.npcEye?.key ?? "") && /^(Left|Right) Eye$/.test(r.npcEye?.value ?? ""), j([r.npcPut, r.npcEye]));
check("2. a second one, put on by hand, lands too and is the other eye", r.second === "landed" && j(r.npcEyes) === j(["lEye", "rEye"]), j([r.second, r.npcEyes]));
check("3. an ear put on by hand lands with a side", r.ear === "landed" && /^(l|r)Ear$/.test(r.npcEar?.key ?? ""), j([r.ear, r.npcEar]));
check("4. a character whose player is out: the lost eye is on the sheet, and says that its side is owed", r.owed === true && !r.copyEye?.key && /side not settled/.test(r.copyEye?.value ?? ""), j([r.copyPut, r.copyEye]));
check("4. the DM's Carrying line asks for it", /left or right not settled: ask their player/.test(r.carry ?? ""), r.carry);
check("5. the side written on the injury stays there, and nothing is owed", r.written?.key === "lEye" && r.written.value === "Left Eye" && r.stillOwed === false, j(r.written));
check("6. no \"Location\" window is left open in the hidden login", r.windows === 0, r.windows);
check("7. both sheets have their own items, effects, Wounds and scars again, and no more", r.back === true);
finish("injury side test");
