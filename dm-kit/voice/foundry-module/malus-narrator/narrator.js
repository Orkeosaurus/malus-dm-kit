// Malus Narrator: the active GM's client watches Data/malus-narrator/latest.json
// (written by voice.py) and plays each new clip for every connected client. Since issue #25 Build 1 that is only
// what is not a DM reply (the session opening's "Previously..." clip, the pre-session check's test line, voice.py run
// by hand, the Stop hook of a DM run in a terminal): a reply's clips are played by each login from its own queue (chat-story.js).
import "./reload.js";           // a PC test reloads the Gamemaster window itself (first: a later import that throws can't stop it)
import { setInterval } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, tableUser, onStart, scriptsIn, bookmark } from "./table.js";   // which window acts as the table (#135)
import { gmPCPlayerOnline, registerPartySettings } from "./party.js";
import "./worldcli-quiet.js";   // World CLI connects only from the hidden Claude login
import "./welcome-quiet.js";    // modules' welcome windows (Isometric Perspective) stay shut on load
import "./common-tongue.js";    // every PC speaks Reikspiel in Polyglot's chat languages (Core pp. 35, 124)
import "./advantage.js";       // Advantage chips on tokens, a rule's mark, a player's hand edit stopped (#86), every login
import "./ranges.js";          // weapon ranges on the map (#81): band gap fix at init, Range Finder's WFRP4e adapter at setup
import "./copy-owners.js";     // a sandbox copy follows its real PC's owners (#37)
import "./template-auto.js";   // a hireling template applies in full, its choices picked by dice (#37)
import "./ranged-skill.js";    // Ranged (Engineering) shoots Blackpowder and Explosives (Core p. 297, #118), every login
import "./disease-start.js";   // a disease with "Instant" incubation takes hold at once, no roll error (#49), every login
import "./injury-side.js";     // left or right eye, where nobody is at the window that is asked (#207)
import { registerEngagedSettings } from "./engaged.js";   // the Engaged status on tokens (#85): its on/off setting is made at init
import { registerFightSettings } from "./fight.js";   // fights by code: its on/off setting is made at init
import { registerEffectSettings } from "./effects.js";   // fight effects on the map: its switches are made at init
import { registerSummonSettings } from "./summon.js";   // summoned creatures (#176): their records are a world setting
import { registerBedsSettings } from "./beds.js";   // background sounds (#174): its world switch is made at init
import { registerPartyMapSettings } from "./party-map-setting.js";   // the party's own map (#188): its world switch is made at init
import { registerChatSettings } from "./chat-lines.js";   // "Play through": Foundry's chat or the old panel (#25 Build 2)
import { initMadeBy } from "./made-by.js";   // every chat message says whether a person typed it (#103): its hooks before any other chat hook
initMadeBy();
import { initLateSpend } from "./late-spend.js";   // a Fortune spend after the hit landed (#105): its menu hook after the system's
initLateSpend();
import { registerTipsSettings } from "./tips.js";   // the tutorial's Tips box (#101 Build 2): its setting, and its chat hook first
import { registerTestsSettings } from "./tests.js";   // the test engine (#90): the owed list is a world setting
import { registerCorruptionSettings } from "./corruption.js";   // Corruption (#92): its groups of tests are a world setting
import { registerDarkVoiceSettings } from "./dark-voice.js";   // Corruption whispers (#187): each player's own off switch
const FEED = "malus-narrator/latest.json";
const CHANNEL = "module.malus-narrator";
const played = bookmark("clip");     // the last clip the table played: the next table's window goes on from it (#135)
let atStart;                         // the clip that was there when this page loaded, till another window is the table
// the id of the last clip this window played or sent out (the pre-session check's voice test asks for it)
globalThis.MalusNarrator = { lastPlayed: null };
// The player of the PC played from the GM window is on their own player login (on this PC)
// while the GM login stays open: the GM window keeps running the table but stays quiet, so the
// voice is heard once. Who that is comes from Foundry (party.js), not from a name in the code.
const gmWindowQuiet = () => game.user.isGM && game.user.name !== "Claude" && gmPCPlayerOnline();
Hooks.once("init", () => { registerTipsSettings(); registerPartySettings(); registerTestsSettings(); registerCorruptionSettings(); registerDarkVoiceSettings(); registerFightSettings(); registerEngagedSettings(); registerEffectSettings(); registerChatSettings(); registerBedsSettings(); registerSummonSettings(); registerPartyMapSettings(); });

async function readFeed() {
  try {
    const r = await fetch(`${FEED}?t=${Date.now()}`, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

function stopLocal() {
  for (const s of game.audio?.playing?.values?.() ?? []) {
    if (String(s.src).includes("malus-narrator/")) { try { s.stop(); } catch {} }
  }
}

async function tick() {
  if (!tableGM()) { if (tableUser()) atStart = undefined; return; }
  const mark = played.get(), last = mark ?? atStart, feed = await readFeed();
  if ((!feed && last !== undefined) || !tableGM() || played.get() !== mark) return;   // no answer, or the table passed on while it was read
  played.set(feed?.id ?? "");
  if (last === undefined || !feed?.id || feed.id === last) return;   // the first look: an old clip is not played again
  stopLocal();
  game.socket.emit(CHANNEL, { stop: true });   // cut off the previous line everywhere
  if (feed.stop || !feed.src) return;          // voice.py --stop
  const Helper = foundry.audio?.AudioHelper ?? globalThis.AudioHelper;
  const clip = { src: feed.src, volume: feed.volume ?? 0.9, autoplay: true, loop: false };
  if (gmWindowQuiet()) game.socket.emit("playAudio", { channel: "interface", ...clip }, {});   // everyone else, not here
  else await Helper.play(clip, true);
  globalThis.MalusNarrator.lastPlayed = feed.id;
}

Hooks.once("ready", async () => {
  game.socket.on(CHANNEL, (msg) => { if (msg?.stop) stopLocal(); });
  atStart = (await readFeed())?.id ?? "";      // don't replay an old clip on reload
  setInterval(tick, 1000);
  // The DM runs the table, so the game starts unpaused (Dustin, 2026-11-15). Only the
  // table's window does this.
  onStart(() => { if (game.paused && tableGM()) game.togglePause(false, { broadcast: true }); });
  console.log("Malus Narrator | ready");
  try { (await import("./space.js")).initSpace(); } catch (e) { console.error("Malus DM | space (sandbox date) failed to load", e); }
  try { (await import("./chat-story.js")).initChatStory(); } catch (e) { console.error("Malus DM | the DM in chat failed to load", e); }
  try { (await import("./owner.js")).initOwner(); } catch (e) { console.error("Malus DM | the owner's seat failed to load", e); }
  try { (await import("./panel.js")).initPanel(); } catch (e) { console.error("Malus DM | panel failed to load", e); }
  try { (await import("./ready.js")).initReady(); } catch (e) { console.error("Malus DM | ready check failed to load", e); }
  try { (await import("./tastes.js")).initTastes(); } catch (e) { console.error("Malus DM | player tastes failed to load", e); }
  try { (await import("./practice.js")).initPractice(); } catch (e) { console.error("Malus DM | practice failed to load", e); }
  try { (await import("./awards.js")).initAwards(); } catch (e) { console.error("Malus DM | XP awards failed to load", e); }
  try { (await import("./bubbles.js")).initBubbles(); } catch (e) { console.error("Malus DM | bubbles failed to load", e); }
  try { (await import("./handouts.js")).initHandouts(); } catch (e) { console.error("Malus DM | handouts failed to load", e); }
  try { (await import("./log.js")).initLog(); } catch (e) { console.error("Malus Log | failed to load", e); }
  try { (await import("./watch.js")).initWatch(); } catch (e) { console.error("Malus DM | watch failed to load", e); }
  try { (await import("./travel.js")).initTravel(); } catch (e) { console.error("Malus DM | travel maps failed to load", e); }
  try { (await import("./map-command.js")).initMapCommand(); } catch (e) { console.error("Malus DM | /map failed to load", e); }
  // the party's own map (#188): the covers over what it gets wrong, in every window
  try { (await import("./party-map.js")).initPartyMap(); } catch (e) { console.error("Malus DM | the party's map failed to load", e); }
  // the guided tutorial's pick of a ready-made character (issue #101)
  try { (await import("./pick.js")).initPick(); } catch (e) { console.error("Malus DM | the tutorial's pick failed to load", e); }
  try { (await import("./upkeep.js")).initUpkeep(); } catch (e) { console.error("Malus DM | upkeep failed to load", e); }
  try { (await import("./beds.js")).initBeds(); } catch (e) { console.error("Malus DM | background sounds failed to load", e); }
  try { (await import("./soundscape.js")).initSoundscape(); } catch (e) { console.error("Malus DM | soundscape failed to load", e); }
  try { (await import("./opening.js")).initOpening(); } catch (e) { console.error("Malus DM | session opening failed to load", e); }
  try { (await import("./looks.js")).initLooks(); } catch (e) { console.error("Malus DM | token looks failed to load", e); }
  try { (await import("./people.js")).initPeople(); } catch (e) { console.error("Malus DM | people failed to load", e); }
  // the players' "What we know" journal: the "Players know" of the world cards marked known (world cards #114 Build 2)
  try { (await import("./known.js")).initKnown(); } catch (e) { console.error("Malus DM | what we know failed to load", e); }
  // the players' guide as a journal every player can read, kept in step with dm-kit/players-guide.md (2026-11-28)
  try { (await import("./guide.js")).initGuide(); } catch (e) { console.error("Malus DM | players' guide failed to load", e); }
  try { (await import("./rules.js")).initRules(); } catch (e) { console.error("Malus DM | rules clerk failed to load", e); }
  try { (await import("./bug.js")).initBug(); } catch (e) { console.error("Malus DM | bug command failed to load", e); }
  try { (await import("./health.js")).initHealth(); } catch (e) { console.error("Malus DM | health failed to load", e); }
  try { (await import("./options.js")).initOptions(); } catch (e) { console.error("Malus DM | options note failed to load", e); }
  try { (await import("./fallen.js")).initFallen(); } catch (e) { console.error("Malus DM | fallen to Chaos failed to load", e); }
  try { (await import("./tube-window.js")).initTubeWindow(); } catch (e) { console.error("Malus DM | tube window failed to load", e); }
  try { (await import("./hand.js")).initHand(); } catch (e) { console.error("Malus DM | table hand failed to load", e); }
  try { (await import("./view.js")).initView(); } catch (e) { console.error("Malus DM | in view failed to load", e); }
  try { (await import("./look.js")).initLook(); } catch (e) { console.error("Malus DM | /look failed to load", e); }
  try { (await import("./gm-screen.js")).initGmScreen(); } catch (e) { console.error("Malus DM | GM screen beside the map failed to load", e); }
  // the guided tutorial's Tips box, under the GM screen (issue #101 Build 2)
  try { (await import("./tips.js")).initTips(); } catch (e) { console.error("Malus DM | the tutorial's tips failed to load", e); }
  // what Theatre Inserts puts big across the map: only what a person said to the table (#227), every window
  try { (await import("./theatre-bar.js")).initTheatreBar(); } catch (e) { console.error("Malus DM | Theatre's bar failed to load", e); }
  try { (await import("./npc.js")).initNPC(); } catch (e) { console.error("Malus DM | NPC state and movement failed to load", e); }
  // a foe hidden from the players keeps its name on the tracker (#233), every Gamemaster window
  try { (await import("./masked.js")).initMasked(); } catch (e) { console.error("Malus DM | hidden foes on the tracker failed to load", e); }
  // the Engaged status follows the fight's record (#85 Build 1), on the table GM's window
  try { (await import("./engaged.js")).initEngaged(); } catch (e) { console.error("Malus DM | the Engaged status failed to load", e); }
  // NPC routines (#24 Build 2): follow, a beat, a timed step, walked on the table GM's window
  try { (await import("./routines.js")).initRoutines(); } catch (e) { console.error("Malus DM | NPC routines failed to load", e); }
  // two tokens never share a square (#106): a player's drop refused on every window, the watcher on the table GM's
  try { (await import("./stack.js")).initStack(); } catch (e) { console.error("Malus DM | token stacking failed to load", e); }
  // a player's character cannot be moved past its combat move (#115): the wall on every window, after npc.js and stack.js
  try { (await import("./move-limit.js")).initMoveLimit(); } catch (e) { console.error("Malus DM | the combat move limit (#115) failed to load", e); }
  // a Fate point spent to live (#138): Die Another Day takes a PC out of the encounter
  try { (await import("./fate.js")).initFate(); } catch (e) { console.error("Malus DM | Fate by a line (#138) failed to load", e); }
  try { (await import("./group-turn.js")).initGroupTurns(); } catch (e) { console.error("Malus DM | one turn for a summoned group failed to load", e); }
  try { (await import("./hands.js")).initHands(); } catch (e) { console.error("Malus DM | a PC's turn and token (#110) failed to load", e); }
  try { (await import("./fight.js")).initFight(); } catch (e) { console.error("Malus DM | fights by code failed to load", e); }
  try { (await import("./tests.js")).initTests(); } catch (e) { console.error("Malus DM | the test engine failed to load", e); }
  try { (await import("./round-end.js")).initRoundEnd(); } catch (e) { console.error("Malus DM | the round end failed to load", e); }
  try { (await import("./effects.js")).initEffects(); } catch (e) { console.error("Malus DM | fight effects failed to load", e); }
  // Fear and Terror by code (#91): after the test engine and the effects it uses
  try { (await import("./psych.js")).initPsych(); } catch (e) { console.error("Malus DM | Fear and Terror failed to load", e); }
  // an NPC casts, channels and prays by a line (#93 Build 1): after fights by code and the test engine it works through
  try { (await import("./magic.js")).initMagic(); } catch (e) { console.error("Malus DM | magic by code failed to load", e); }
  // Corruption by code (#92): after the test engine and fallen to Chaos (the mutation card)
  try { (await import("./corruption.js")).initCorruption(); } catch (e) { console.error("Malus DM | Corruption failed to load", e); }
  // what whispers to a corrupted PC (#187): after fallen to Chaos, whose "may this login press" it uses
  try { (await import("./dark-voice.js")).initDarkVoice(); } catch (e) { console.error("Malus DM | Corruption whispers failed to load", e); }
  // the Book of Grudges (grudges.js): after tests.js, whose results it takes
  try { (await import("./grudges.js")).initGrudges(); } catch (e) { console.error("Malus DM | the Book of Grudges failed to load", e); }
  // a trapping made with no Encumbrance gets the book's, so a sheet's total can be counted (weight.js)
  try { (await import("./weight.js")).initWeight(); } catch (e) { console.error("Malus DM | weights by the book failed to load", e); }
  try { (await import("./lights.js")).initLights(); } catch (e) { console.error("Malus DM | lights that burn down failed to load", e); }
  try { (await import("./food.js")).initFood(); } catch (e) { console.error("Malus DM | food and water failed to load", e); }
  // nemesis traits (#98): the DM Helper loads it too; here so a fight and the session's start have it before any call
  try { (await import("./nemesis.js")).initNemesis(); } catch (e) { console.error("Malus DM | nemesis traits failed to load", e); }
  // disease, injuries and healing (#94): after the test engine it gives its tests through, beside food and water
  try { (await import("./sick.js")).initSick(); } catch (e) { console.error("Malus DM | disease and healing failed to load", e); }
  // scars that show (#181): a lost part or a mutation in the open owes a new picture, and the tool that puts it on
  try { (await import("./scars.js")).initScars(); } catch (e) { console.error("Malus DM | scars that show failed to load", e); }
  // being drunk (#182): after the test engine; the sway and the slur on each player's own screen start here too
  // battlefields that remember (#189): what a fight leaves on its map, and how it ages
  try { (await import("./marks.js")).initMarks(); } catch (e) { console.error("Malus DM | battlefields that remember failed to load", e); }
  try { (await import("./drunk.js")).initDrunk(); } catch (e) { console.error("Malus DM | drinking failed to load", e); }
  // letters that take days (#183): the DM Helper's mail, and a player's own letters (/letter, the Send button)
  try { (await import("./mail.js")).initMail(); } catch (e) { console.error("Malus DM | slow mail failed to load", e); }
  try { (await import("./letters.js")).initLetters(); } catch (e) { console.error("Malus DM | players' letters failed to load", e); }
  try { (await import("./total-dark.js")).initTotalDark(); } catch (e) { console.error("Malus DM | Night Vision in total darkness failed to load", e); }
  try { (await import("./world.js")).initWorld(); } catch (e) { console.error("Malus DM | the world timeline failed to load", e); }
  // prices that move (#215): what makes things dear in a place, asked by the shop
  try { (await import("./market.js")).initMarket(); } catch (e) { console.error("Malus DM | prices that move failed to load", e); }
  try { (await import("./shop.js")).initShop(); } catch (e) { console.error("Malus DM | shopping failed to load", e); }
  try { (await import("./mount.js")).initMount(); } catch (e) { console.error("Malus DM | mounts failed to load", e); }
  // small boats at sea (sailing #132): after the test engine it gives its tests through, and sick.js (sea sickness)
  try { (await import("./sail.js")).initSail(); } catch (e) { console.error("Malus DM | sailing failed to load", e); }
  // last of all: this window's scripts are in, so it may act as the table from now on (#135)
  try { await scriptsIn(); } catch (e) { console.error("Malus DM | taking the table failed", e); }
});
