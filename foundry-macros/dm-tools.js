// DM Tools (Malus, 2026-11-16). Run by the DM through foundry-mcp execute-macro with args.
// args.action: narrate | date | time | weather | fx | clock | card | show | say | effect
// Returns a short text result. GM only.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "").toLowerCase();
const wait = ms => new Promise(r => setTimeout(r, ms));
const cal = () => globalThis.CALENDARIA?.api;
const dateText = () => {
  const now = cal().getCurrentDateTime();
  const hh = String(now.hour).padStart(2, "0"), mm = String(now.minute).padStart(2, "0");
  return `${cal().formatDate(now)} IC, ${cal().getCurrentWeekday()?.name ?? ""}, ${hh}:${mm}`;
};
const findScene = s => s ? (game.scenes.get(s) ?? game.scenes.getName(s) ?? game.scenes.find(x => x.name.toLowerCase().includes(String(s).toLowerCase()))) : game.scenes.active;

if (!game.user.isGM) return "GM only";

switch (act) {
  case "narrate": {
    // Big on-screen narration for everyone (Narrator Tools). kind: narrate (default) | describe | notify
    const kind = a.kind ?? "narrate";
    const fn = { narrate: "narrate", describe: "describe", notify: "notify" }[kind] ?? "narrate";
    await NarratorTools.chatMessage[fn](String(a.text ?? ""));
    return `narration shown (${fn})`;
  }
  case "date":
    return dateText();
  case "time": {
    // Advance (or rewind with negatives) by minutes/hours/days.
    const secs = (Number(a.minutes ?? 0) * 60) + (Number(a.hours ?? 0) * 3600) + (Number(a.days ?? 0) * 86400);
    if (secs) { await game.time.advance(secs); await wait(500); }
    return dateText();
  }
  case "weather": {
    // Simple Weather rolls new weather by itself when the day changes and posts it to chat; read the latest.
    const m = game.messages.contents.findLast(x => /°[FC]\s*-\s*/.test(x.content.replace(/<[^>]+>/g, " ")));
    return m ? m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "no weather posted yet";
  }
  case "fx": {
    // preset: thunderstorm, rain, drizzle, fog, mist, rolling-fog, overcast, cloudy, hail, snow, blizzard, blood-rain ... or "off"
    const scene = findScene(a.scene);
    if (!scene) return "no such scene";
    // the preset is kept on the scene (flag world.weather), so its soundscape can follow the weather (2026-11-19)
    if (!a.preset || a.preset === "off") { await FXMASTER.api.presets.switch(null, { scene: scene.uuid }); await scene.unsetFlag("world", "weather"); return `FX off on ${scene.name}`; }
    await FXMASTER.api.presets.switch(a.preset, { scene: scene.uuid, density: a.density ?? "medium" });
    await scene.setFlag("world", "weather", String(a.preset).toLowerCase());
    return `${a.preset} on ${scene.name}`;
  }
  case "clock": {
    // op: add {name, max, value, private} | set {name, value} | tick {name, by} | remove {name} | list
    const db = window.clockDatabase;
    const byName = n => [...db.values()].find(c => c.name.toLowerCase() === String(n).toLowerCase());
    const op = a.op ?? "list";
    if (op === "add") { db.addClock({ name: a.name, max: Number(a.max ?? 4), value: Number(a.value ?? 0), private: !!a.private }); await wait(500); }
    else {
      const c = byName(a.name);
      if (op !== "list" && !c) return `no clock named ${a.name}`;
      if (op === "set") await db.update({ id: c.id, value: Number(a.value) });
      if (op === "tick") await db.update({ id: c.id, value: c.value + Number(a.by ?? 1) });
      if (op === "remove") db.delete(c.id);
      await wait(500);
    }
    return [...db.values()].map(c => `${c.name} ${c.value}/${c.max}${c.private ? " (GM only)" : ""}`).join("; ") || "no clocks";
  }
  case "card": {
    // Full-screen title card for everyone (Scene Transitions). Does NOT change scene.
    const api = game.modules.get("scene-transitions").api;
    api.macro({ content: `<h1 style="font-family:serif">${a.title ?? ""}</h1>${a.text ? `<p>${a.text}</p>` : ""}`,
      bgImg: a.image ?? "", bgColor: "#000000", fontColor: "#e8dcc0", fontSize: "28px",
      fadeIn: 800, delay: Number(a.seconds ?? 4) * 1000, fadeOut: 800, skippable: true, gmHide: false, showUI: false }, true);
    return "title card shown";
  }
  case "show": {
    // Pop an image or a journal entry open on every player's screen.
    if (a.image) { await new foundry.applications.apps.ImagePopout({ src: a.image, window: { title: a.title ?? "" } }).shareImage(); return "image shown"; }
    const j = a.journal ? (game.journal.get(a.journal) ?? game.journal.getName(a.journal)) : null;
    if (!j) return "no such journal";
    await Journal.show(j, { force: true });
    return `journal ${j.name} shown`;
  }
  case "say": {
    // NPC line in a language (Polyglot): only PCs who know it can read it. speaker = NPC token or actor name.
    const tok = canvas.scene?.tokens.find(t => t.name === a.speaker);
    const actor = tok?.actor ?? game.actors.getName(a.speaker);
    const m = await ChatMessage.create({ content: String(a.text ?? ""), style: CONST.CHAT_MESSAGE_STYLES.IC,
      speaker: tok ? ChatMessage.getSpeaker({ token: tok }) : (actor ? ChatMessage.getSpeaker({ actor }) : { alias: a.speaker }),
      flags: { polyglot: { language: String(a.language ?? "reikspiel").toLowerCase() } } });
    return `said in ${m.getFlag("polyglot", "language")}`;
  }
  case "effect": {
    // A picture on the map for one beat (2026-11-27, effects Build 2, issue #50): name (fire, smoke, explosion, flash,
    // lightning, sparks, rockfall, splash, blood, glow), at (a token's name, or "x,y" in yards from the map's top-left),
    // to (optional: lightning goes from at to to, anything else is turned to it). It changes nothing. The Malus
    // Narrator's effects play it from the table GM's window; a hidden token is refused.
    if (!globalThis.MalusEffects?.named) return "FAILED: the Malus Narrator effects are not loaded in this window (press F5)";
    return String(await MalusEffects.named({ name: a.name, at: a.at, to: a.to }));
  }
  default:
    return "actions: narrate, date, time, weather, fx, clock, card, show, say, effect";
}
