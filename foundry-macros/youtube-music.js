// YouTube Music (Malus, 2026-11-17). Drives the Foundry Tube module (foundry-tube).
// Run by the DM through foundry-mcp execute-macro with args, or by Dustin from the hotbar
// (no args = shows what is playing). GM only. Everyone connected hears what the GM plays.
// args.action: play | add | search | stop | pause | resume | next | volume | loop | preset | save | status
//              | music {name} | theme {name | pc} | theme {end: true} | library   (2026-11-19, layer 1 only)
//              | score {cue?, flavour?, foe?, end?, next?, keep?, hold?, want?, fit?, untagged?, tag?, wrong?, kept?}  (2026-11-19: music that fits the moment;
//                fit, 2026-11-21: the score back on and the music for where the table is, for Table help;
//                untagged, tag, wrong, kept, 2026-11-27 (#38): tags for new tracks and a wrong pick, kept in play)
// Every args key becomes a parameter name in Foundry's Macro.execute (and the MCP bridge's runScript),
// so no key may be a reserved word: the PC's name for a theme is pc, never "for".
// args.layer: 1-5 (default 1). Layers play at the same time: 1 = music, 2 = ambience on top, etc.
// music, theme and library use the Malus music library (worlds/<world>/dm-helper/music-library.json,
// from dm-kit/foundry/music-library.json) and run in the table GM's window through the Malus Narrator
// module (soundscape.js), which waits for sound to unlock there and checks the track really plays.
const a = (typeof args === "object" && args) ? args : (scope ?? {});
const act = String(a.action ?? "status").toLowerCase();
const wait = ms => new Promise(r => setTimeout(r, ms));
if (!game.user.isGM) return "GM only";
const mod = game.modules.get("foundry-tube");
if (!mod?.active) return "Foundry Tube module is not active";
const app = window.tubeApp;
if (!app) return "Foundry Tube is still loading, try again in a few seconds";
if (!app.rendered) { await app.render({ force: true }); await wait(1500); if (game.settings.get("foundry-tube", "hideOnStartup") && app.element) app.element.style.display = "none"; }
const tab = Math.min(5, Math.max(1, Number(a.layer ?? 1))) - 1;
const st = app.tabsState[tab];
const now = t => { const s = app.tabsState[t]; const v = s.playlist[s.currentIndex]; return v ? v.title : "nothing"; };
const isPlaying = t => app.players[t]?.getPlayerState?.() === 1;
const status = () => [0,1,2,3,4].map(t => `layer ${t+1}: ${now(t)}${isPlaying(t) ? " (playing)" : (app.tabsState[t].currentIndex >= 0 ? " (stopped)" : "")}${app.tabsState[t].playlist.length > 1 ? `, ${app.tabsState[t].playlist.length} in queue` : ""}, volume ${app.tabVolumes[t] ?? 100}`).join("; ");
const clearTab = async () => { app.pauseVideo(tab); app.emitSocket("pause", { tabId: tab }); st.playlist = []; st.currentIndex = -1; await app._syncPlaylistState(tab); app.updateTrackTitle(tab, "No Video"); };
const setLoop = on => { st.isLooping = !!on; app.emitSocket("syncLoop", { isLooping: st.isLooping, tabId: tab }); app.element?.querySelector(`.tube-instance[data-tab-index="${tab}"] [data-action="toggleLoop"]`)?.classList.toggle("active", st.isLooping); };
const setVolume = async v => { v = Math.min(100, Math.max(0, Math.round(Number(v)))); app.tabVolumes[tab] = v; app._applyVolume(tab); const s = game.settings.get("foundry-tube", "tabVolumes") || {}; s[tab] = v; await game.settings.set("foundry-tube", "tabVolumes", s); app.emitSocket("syncVolume", { tabId: tab, mix: v }); return v; };
const isUrl = u => /youtu\.?be|^[\w-]{11}$/.test(String(u ?? ""));

switch (act) {
  case "play": {
    // Replace what this layer plays with a YouTube video or playlist URL and start it now.
    if (!isUrl(a.url)) return "play needs url: a YouTube video or playlist link";
    await clearTab();
    if (a.loop !== undefined) setLoop(a.loop);
    await app._handleImport(tab, String(a.url));
    if (a.volume !== undefined) await setVolume(a.volume);
    return `layer ${tab+1}: playing ${now(tab)}${st.playlist.length > 1 ? ` (+${st.playlist.length-1} queued)` : ""}`;
  }
  case "add": {
    // Queue a video or playlist after the current one (starts it if the layer is empty).
    if (!isUrl(a.url)) return "add needs url: a YouTube video or playlist link";
    await app._handleImport(tab, String(a.url));
    return `layer ${tab+1}: ${st.playlist.length} in queue, now ${now(tab)}`;
  }
  case "search": {
    // Search YouTube by words and play the first result (or list them with list: true).
    const res = await app._searchYoutubeScrape(String(a.query ?? ""));
    if (!res?.length) return `no results for "${a.query}"`;
    if (a.list) return res.slice(0, 8).map(v => `${v.title} [${v.duration ?? ""}] https://youtu.be/${v.id}`).join("\n");
    await clearTab();
    if (a.loop !== undefined) setLoop(a.loop);
    await app.playVideoNow(tab, res[0]);
    if (a.volume !== undefined) await setVolume(a.volume);
    return `layer ${tab+1}: playing ${res[0].title} (https://youtu.be/${res[0].id})`;
  }
  case "stop": {
    const tabs = a.layer === undefined || a.layer === "all" ? [0,1,2,3,4] : [tab];
    for (const t of tabs) { app.pauseVideo(t); app.emitSocket("pause", { tabId: t }); }
    // layer 1 stopped by hand: a theme, music or score cue on it is over (the score stops holding for music he asked for)
    let ended = "";
    if (tabs.includes(0)) {
      try { const m = await import("/modules/malus-narrator/soundscape.js"); ended = String(await m.request({ op: "stopped" }, 8000)); } catch (e) { /* no Malus Narrator */ }
    }
    return `stopped ${tabs.length > 1 ? "all layers" : `layer ${tab+1}`}${ended && ended !== "layer 1 stopped" ? ` (${ended})` : ""}`;
  }
  case "pause": app.pauseVideo(tab); app.emitSocket("pause", { tabId: tab }); return `layer ${tab+1} paused`;
  case "resume": { const tm = app.players[tab]?.getCurrentTime?.() ?? 0; app.playVideo(tab, tm); app.emitSocket("play", { time: tm, tabId: tab }); return `layer ${tab+1} playing ${now(tab)}`; }
  case "next": await app.playNext(tab); return `layer ${tab+1}: ${now(tab)}`;
  case "volume": return `layer ${tab+1} volume ${await setVolume(a.value ?? a.volume ?? 100)}`;
  case "loop": setLoop(a.on ?? !st.isLooping); return `layer ${tab+1} loop ${st.isLooping ? "on" : "off"}`;
  case "preset": {
    // Load a saved queue (saved with the Save icon in the Tube window, or action "save").
    const presets = await app._getPresets();
    if (!a.name) return `presets: ${Object.keys(presets).join(", ") || "none"}`;
    const key = Object.keys(presets).find(k => k.toLowerCase() === String(a.name).toLowerCase());
    if (!key) return `no preset "${a.name}". Presets: ${Object.keys(presets).join(", ") || "none"}`;
    await clearTab();
    st.playlist = [...presets[key]]; st.currentIndex = 0;
    await app._syncPlaylistState(tab);
    if (a.loop !== undefined) setLoop(a.loop);
    app.broadcastState(tab, st.playlist[0].id, 0, true); app.updateTrackTitle(tab, st.playlist[0].title);
    if (a.volume !== undefined) await setVolume(a.volume);
    return `layer ${tab+1}: preset ${key}, playing ${now(tab)}`;
  }
  case "save": {
    if (!a.name) return "save needs name";
    if (!st.playlist.length) return `layer ${tab+1} is empty`;
    const presets = await app._getPresets(); presets[String(a.name)] = [...st.playlist]; await app._savePresets(presets);
    return `saved layer ${tab+1} as preset ${a.name}`;
  }
  case "music": case "theme": case "library": case "score": {
    // Named music (a whole YouTube playlist, shuffled), character themes and the score, on layer 1.
    let mod;
    try { mod = await import("/modules/malus-narrator/soundscape.js"); } catch (e) { return "the Malus Narrator module isn't active, so the music library can't play"; }
    const { action: _a, layer: _l, ...rest } = a;
    return mod.request({ ...rest, op: act }, 40000);
  }
  case "show": if (app.element) { app.element.style.display = ""; app.bringToFront(); } return "Tube window shown";
  case "status":
  default: {
    const s = status();
    if (!Object.keys(a).length) ui.notifications.info(`YouTube Music: ${s}`);
    return s;
  }
}
