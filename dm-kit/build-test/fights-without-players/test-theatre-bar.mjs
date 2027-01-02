// What Theatre Inserts puts big across the map (#227): the PC step's test in Foundry, with no player in the game. Narrator Mode goes on in
// the hidden Claude login (whose chat never reaches the DM), and the bar is read there and in a player's headless window.
//   node dm-kit/build-test/fights-without-players/test-theatre-bar.mjs [--no-player]
// Run from the clone's top folder, after the push is in and the windows reloaded. It posts three chat lines and deletes them again.
import { info, check, finish, fail, inPage, ready, sleep } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";

const NOTE = "On failure, gain a @UUID[Compendium.wfrp4e-core.items.Item.kKccDTGzWzSXCBOb]{Festering Wound}";   // as the system words it for an Infected weapon
const SAID = "The rain stops, and @UUID[Compendium.wfrp4e-core.items.Item.kKccDTGzWzSXCBOb]{the old mill} stands dark.";
await ready();
const player = process.argv.includes("--no-player") ? null : await inPage(() => game.users.find((u) => !u.isGM && !u.active && game.actors.some((a) => a.getFlag("world", "tutorialCopy") && a.testUserPermission(u, "OWNER")))?.name ?? null);
const P = player ? playerWindow({ port: 9351, ready: "!!globalThis.MalusTheatreBar && !!globalThis.Theatre?.instance" }) : null;
const read = () => ({ found: globalThis.MalusTheatreBar?.found ?? null, active: !!globalThis.Theatre?.instance?.isNarratorActive,
  text: (globalThis.Theatre.instance.theatreNarrator.querySelector(".theatre-narrator-content")?.textContent ?? "").replace(/\s+/g, "") });
const squeeze = (s) => s.replace(/\s+/g, "");
const ids = [];
try {
  if (P) { await P.open(player); info(`a player's window: ${player}`); }
  const windows = [["the Gamemaster's window", () => inPage(read)], ...(P ? [["the player's window", () => P.run(read)]] : [])];
  for (const [who, look] of windows) check((await look()).found === 1, `1. Theatre's chat hook is found in ${who}`, await look());
  await inPage(() => { globalThis.Theatre.instance.toggleNarratorBar(true); return true; });
  // as a key pressed in the chat box does: every window knows who types, and as whom
  const typing = () => inPage(() => { globalThis.Theatre.instance.setUserTyping(game.user.id, globalThis.Theatre.instance.speakingAs); globalThis.Theatre.instance._sendTypingEvent(); return globalThis.Theatre.instance.speakingAs; });
  const posted = (fn, x) => inPage(fn, x).then((id) => { if (id) ids.push(id); return sleep(4000); });
  await typing(); await sleep(1000);
  await posted(async (t) => { const was = new Set(game.messages.map((m) => m.id)); await ui.chat.processMessage(t); await new Promise((r) => setTimeout(r, 1500)); return game.messages.find((m) => !was.has(m.id))?.id ?? null; }, SAID);
  const shown = squeeze("The rain stops, and the old mill stands dark.");
  for (const [who, look] of windows) { const r = await look(); check(r.active && r.text.includes(shown), `2. a line typed in Narrator Mode shows in ${who}, its link by its name`, r); }
  await typing(); await sleep(1000);
  await posted(async (t) => (await ChatMessage.create({ content: t, whisper: game.users.filter((u) => u.isGM).map((u) => u.id) })).id, NOTE);
  for (const [who, look] of windows) { const r = await look(); check(r.text.includes(shown) && !/Festering|UUID/.test(r.text), `3. the private note of an Infected wound is not on the bar in ${who}`, r); }
  await typing(); await sleep(1000);
  await posted(async () => (await ChatMessage.create({ content: "<p>A module's own public post</p>", speaker: { alias: "Some module" } })).id);
  for (const [who, look] of windows) { const r = await look(); check(r.text.includes(shown) && !/module/.test(r.text), `4. a public post nobody typed is not on it either in ${who}`, r); }
} catch (e) { fail("the test ran to its end", e?.stack ?? String(e)); }
await inPage(async (ids) => { globalThis.Theatre.instance.toggleNarratorBar(false); for (const id of ids) await game.messages.get(id)?.delete(); return true; }, ids).catch((e) => info(`clean-up: ${e.message}`));
if (P) await P.close();
finish();
