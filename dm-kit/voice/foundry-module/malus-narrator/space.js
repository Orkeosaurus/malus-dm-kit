// Malus Narrator: which table a scene belongs to, and the sandbox's own date (2026-11-19).
// Brief: project-files/briefs/test-sandbox.md in the repo.
//
// The space: a scene flagged world.tutorial is a SANDBOX scene, every other scene is the CAMPAIGN's.
// The flag keeps its old name (the sandbox took over the tutorial); only what people read says
// "Sandbox". The DM Helper, the Scene Maker, the module files and the bridge all use this rule.
//
// The sandbox's own date: the world has one clock (Calendaria, the weather at each new day, light by
// the hour all read it), so the sandbox owns it while a sandbox scene is the ACTIVE scene:
//   - active scene goes campaign -> sandbox: the campaign's world time is parked on the "DM Helper"
//     journal (flag world.dmHelperParked {t, at, weather}), then the world time is set to the
//     sandbox's saved time (flag world.sandboxTime on "DM Helper (Sandbox)").
//   - sandbox -> campaign: the sandbox's time is saved, the campaign's restored exactly, the parked
//     value cleared.
// Both jumps are silent: upkeep.js runs no day engine while MalusSpace.jumping is set, and each
// space's day engine counts from its own journal's last day, so nothing is due after a jump.
// It is state-based, so the same check heals a crash: at world load, a parked campaign time with a
// campaign scene active is restored. One GM client does it (the table GM, else whichever GM is on).
// The sandbox's threat clocks (named "Sandbox: ...") are hidden from players while a campaign scene is active.
// The weather module (Simple Weather) keeps its weather and forecasts in world settings: each space keeps its own,
// saved and put back with its date. A jump is marked for 30 s on every GM client (jumpUntil in the flag written just
// before the time changes), and while it lasts the weather module's "Today's Weather" cards are held: a jump is not
// days passing (PC step, 2026-11-19).
// The weather module's "Overwrite existing forecasts?" prompt is answered No on every GM window, at any time
// (Dustin, 2026-11-26: "why does it always ask me overwrite weather"). Simple Weather 2.3.0 asks it on each GM client
// whenever the clock moves forward more than one day while forecasts exist (a pass of days, a date jump, a test);
// a one-day step never asks and keeps the forecasts. No does the same as that step: the days already forecast keep
// their weather and only the missing days are rolled, so no weather is lost. On the hidden "Claude" login an open
// dialog once hung a sandbox reset.
// Campaign-neutral: no scene, actor or plot name in this file.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
export const CAMPAIGN_JOURNAL = "DM Helper";
export const SANDBOX_JOURNAL = "DM Helper (Sandbox)";
const WEATHER_KEYS = [["simple-weather", "lastWeatherData"], ["simple-weather", "forecasts"],
  ["calendaria", "currentWeather"], ["calendaria", "weatherState"], ["calendaria", "weather"]];
const JUMP_MS = 30000;

export const isSandboxScene = (scene) => !!scene?.getFlag?.("world", "tutorial");
export const sceneSpace = (scene) => (isSandboxScene(scene) ? "sandbox" : "campaign");
export const activeSpace = () => sceneSpace(game.scenes?.active);
export const modeOfSpace = (space) => (space === "sandbox" ? "tutorial" : "campaign");   // the bridge's conversation key
export const helperJournalName = (space) => (space === "sandbox" ? SANDBOX_JOURNAL : CAMPAIGN_JOURNAL);
export const isSandboxActor = (actor) => !!actor?.getFlag?.("world", "tutorialCopy") || !!actor?.getFlag?.("world", "sandbox")
  || isSandboxScene(actor?.token?.parent);

const tableGM = () => (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
let busy = false, again = false, jumpingUntil = 0;
// a date jump is under way, on this client (jumpingUntil) or on another GM client (the jumpUntil it wrote in a flag)
const jumpFlag = () => Math.max(Number(game.journal?.getName(CAMPAIGN_JOURNAL)?.getFlag("world", "dmHelperParked")?.jumpUntil ?? 0),
  Number(game.journal?.getName(SANDBOX_JOURNAL)?.getFlag("world", "sandboxTime")?.jumpUntil ?? 0));
const isJumping = () => busy || Date.now() < jumpingUntil || Date.now() < jumpFlag();
export function markJump(ms = JUMP_MS) { jumpingUntil = Math.max(jumpingUntil, Date.now() + ms); }

// the weather module's weather and forecasts, from every world setting it keeps them in (saved and put back with the date)
function weatherNow() {
  const all = [];
  for (const [ns, key] of WEATHER_KEYS) {
    try { if (game.settings.settings.has(`${ns}.${key}`)) all.push({ ns, key, value: foundry.utils.deepClone(game.settings.get(ns, key)) }); } catch {}
  }
  return all.length ? all : null;
}
async function putWeather(w) {
  for (const one of [].concat(w ?? [])) {          // a list; an older parked value is one {ns, key, value}
    if (!one?.ns) continue;
    try { await game.settings.set(one.ns, one.key, one.value); } catch (e) { console.warn("Malus space | weather not restored", e); }
  }
}
// while a jump lasts: the weather module's weather cards held; its forecast prompt answered No at any time
function holdWeatherDuringJumps() {
  Hooks.on("preCreateChatMessage", (msg) => {
    if (!isJumping()) return;
    // only the weather module's own cards: its flags, a "weather" speaker, or its "Today's Weather" heading
    const card = /simple-weather/i.test(JSON.stringify(msg.flags ?? {})) || /weather/i.test(msg.speaker?.alias ?? "")
      || /today(?:'|&#39;|’)?s weather/i.test(msg.content ?? "");
    if (!card) return;
    console.log("Malus space | a weather card held during the date switch");
    return false;
  });
  const answered = new WeakSet();
  const answerNo = (app, el) => {
    if (!app || answered.has(app)) return;
    const root = el?.[0] ?? el ?? app?.element;
    const text = `${app?.title ?? app?.options?.window?.title ?? ""} ${root?.textContent ?? ""}`;
    if (!/forecast/i.test(text) || !/overwrite|replace/i.test(text)) return;
    answered.add(app);
    setTimeout(() => {
      const no = root?.querySelector?.('[data-action="no"], [data-button="no"], button.no, .dialog-button.no');
      if (no) no.click(); else app?.close?.();
      console.log(`Malus space | the weather module's forecast prompt answered No (${isJumping() ? "during the date switch" : "kept the forecasts"})`);
    }, 50);
  };
  // every dialog kind the weather module might use: DialogV2, any other ApplicationV2, the old Dialog
  for (const h of ["renderDialogV2", "renderApplicationV2", "renderDialog", "renderApplication"]) Hooks.on(h, answerNo);
}
async function setWorldTime(t) {
  if (!Number.isFinite(t)) return;
  markJump();
  if (typeof game.time.set === "function") await game.time.set(t);
  else await game.time.advance(t - game.time.worldTime);
}
async function helperJournal(name) {
  return game.journal.getName(name) ?? await JournalEntry.create({ name, ownership: { default: 0 }, flags: { world: { dmHelperConfig: {} } } });
}

// "Sandbox: ..." threat clocks (Global Progress Clocks) are hidden from players while a campaign scene is
// active, and shown again when a sandbox scene is: only the ones this file hid (their ids are kept on the
// sandbox helper journal as sandboxHidClocks), so a clock the DM made private stays private.
async function clockPrivacy(sandbox) {
  const db = globalThis.clockDatabase;
  const sand = game.journal.getName(SANDBOX_JOURNAL);
  if (!db?.values || !sand) return "";
  const hid = new Set(sand.getFlag("world", "sandboxHidClocks") ?? []);
  let n = 0;
  for (const c of [...db.values()]) {
    if (!/^sandbox:/i.test(String(c?.name ?? ""))) continue;
    if (!sandbox && !c.private) { await db.update({ id: c.id, private: true }); hid.add(c.id); n++; }
    else if (sandbox && c.private && hid.has(c.id)) { await db.update({ id: c.id, private: false }); hid.delete(c.id); n++; }
  }
  if (n) await sand.setFlag("world", "sandboxHidClocks", [...hid]);
  return n ? `${n} sandbox threat clock(s) ${sandbox ? "shown to players" : "hidden from players"}` : "";
}

// Bring the world clock in line with the active scene's space. Returns what it did, for tests.
export async function reconcile(why = "") {
  if (!game.user.isGM || !tableGM()) return "not the table GM";
  if (busy) { again = true; return "busy"; }
  busy = true;
  let did = "nothing to do";
  try {
    const sandbox = isSandboxScene(game.scenes.active);
    const camp = await helperJournal(CAMPAIGN_JOURNAL);
    const parked = camp.getFlag("world", "dmHelperParked");
    if (sandbox && !parked) {
      const sand = game.journal.getName(SANDBOX_JOURNAL);
      const st = sand?.getFlag("world", "sandboxTime");
      if (!Number.isFinite(st?.t)) did = "no sandbox date saved yet (run the Sandbox setup macro): the campaign's clock stays";
      else {
        await camp.setFlag("world", "dmHelperParked", { t: game.time.worldTime, at: Date.now(), weather: weatherNow(), jumpUntil: Date.now() + JUMP_MS });
        await setWorldTime(st.t);
        await new Promise((r) => setTimeout(r, 1500));     // the weather module answers the jump first; then each space's own weather
        await putWeather(st.weather);
        did = `campaign date parked, sandbox date set (${why})`;
      }
    } else if (!sandbox && parked) {
      const sand = await helperJournal(SANDBOX_JOURNAL);
      await sand.setFlag("world", "sandboxTime", { t: game.time.worldTime, at: Date.now(), weather: weatherNow(), jumpUntil: Date.now() + JUMP_MS });
      await setWorldTime(Number(parked.t));
      await new Promise((r) => setTimeout(r, 1500));
      await putWeather(parked.weather);
      await camp.unsetFlag("world", "dmHelperParked");
      did = `sandbox date saved, campaign date restored (${why})`;
    }
    const clocks = await clockPrivacy(sandbox);
    if (clocks) did = did === "nothing to do" ? clocks : `${did}; ${clocks}`;
  } catch (e) {
    did = "failed: " + (e?.message ?? e);
    console.error("Malus space | date parking failed", e);
    ui.notifications?.error("Malus: the sandbox/campaign date switch failed; see the console. Check Malus shows it.");
  }
  busy = false;
  if (did !== "nothing to do") console.log("Malus space |", did);
  if (again) { again = false; setTimeout(() => reconcile("again"), 200); }
  return did;
}

// what the pre-session check needs: red when a campaign time is parked while a campaign scene is active
export function spaceHealth() {
  const parked = game.journal.getName(CAMPAIGN_JOURNAL)?.getFlag("world", "dmHelperParked") ?? null;
  return { active: activeSpace(), activeScene: game.scenes.active?.name ?? null, parked: !!parked,
    parkedAt: parked?.at ?? null, sandboxTime: !!game.journal.getName(SANDBOX_JOURNAL)?.getFlag("world", "sandboxTime") };
}

export function initSpace() {
  if (globalThis.MalusSpace) return;
  globalThis.MalusSpace = {
    sceneSpace, activeSpace, isSandboxScene, isSandboxActor, helperJournalName, modeOfSpace, reconcile, spaceHealth, markJump,
    get jumping() { return isJumping(); },
  };
  if (!game.user.isGM) return;
  holdWeatherDuringJumps();
  Hooks.on("updateScene", (s, changes) => { if (changes.active === true) setTimeout(() => reconcile("active scene changed"), 300); });
  Hooks.on("deleteScene", () => setTimeout(() => reconcile("a scene was deleted"), 300));
  setTimeout(() => reconcile("world loaded"), 4000);        // self-heal after a crash or a reload
  console.log("Malus DM | space ready");
}
