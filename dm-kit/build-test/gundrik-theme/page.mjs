// Gundrik's theme PC test: the part that runs inside the hidden Claude login's Foundry page.
// test-music.mjs sends inPage's source text there over CDP; tools/test/soundscape-music.test.mjs runs
// it against mocks in the cloud. Plain browser JavaScript, no imports.
export async function inPage(what, arg) {
  const app = window.tubeApp;
  const tabs = () => game.settings.get("foundry-tube", "tabsState") ?? {};
  const vols = () => game.settings.get("foundry-tube", "tabVolumes") ?? {};
  const run = (name, args) => game.macros.getName(name).execute({ args, ...args });
  switch (what) {
    case "who": {
      const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
      return {
        world: game.world.id, self: game.user.name, tableGM: gm?.name ?? null,
        players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
        tube: !!app && !!game.modules.get("foundry-tube")?.active,
        narrator: !!game.modules.get("malus-narrator")?.active,
        macro: !!game.macros.getName("YouTube Music"), helper: !!game.macros.getName("DM Helper"),
      };
    }
    case "gm-active": return !!game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
    case "reload": game.socket.emit("reload"); return true;              // reloads every other client
    case "yt": return String(await run("YouTube Music", arg));
    case "helper-status": {
      const r = await run("DM Helper", { action: "status" });
      return typeof r === "string" ? r : JSON.stringify(r);
    }
    case "statusline": {                                                 // the soundscape line DM Helper status shows
      const mod = await import("/modules/malus-narrator/soundscape.js");
      return String(await mod.request({ op: "statusline" }, 8000));
    }
    case "layer": {                                                      // arg: Foundry Tube tab index
      const t = tabs()[arg] ?? {};
      const list = t.playlist ?? [];
      return { n: list.length, index: t.currentIndex ?? -1, ids: list.map((x) => x.id), titles: list.map((x) => x.title ?? ""),
        title: list[t.currentIndex]?.title ?? "", videoId: t.videoId ?? "",
        volume: vols()[arg] ?? 100, here: app?.tabsState?.[arg]?.localVideoId ?? "" };
    }
    case "snapshot": {                                                   // layer 1 as found, to put back
      const t = tabs()[0] ?? {};
      return { playlist: t.playlist ?? [], index: t.currentIndex ?? -1, loop: !!t.isLooping, volume: vols()[0] ?? 100 };
    }
    case "clear":                                                        // layer 1 empty, as the macro's clearTab
    case "restore": {                                                    // arg: a snapshot; it comes back stopped
      const st = app.tabsState[0];
      app.pauseVideo(0); app.emitSocket("pause", { tabId: 0 });
      st.playlist = what === "clear" ? [] : [...arg.playlist];
      st.currentIndex = what === "clear" ? -1 : arg.index;
      st.isLooping = what === "clear" ? false : !!arg.loop;
      app.emitSocket("syncLoop", { isLooping: st.isLooping, tabId: 0 });
      await app._syncPlaylistState(0);
      app.updateTrackTitle(0, st.playlist[st.currentIndex]?.title ?? "No Video");
      if (what === "restore") {
        const v = { ...vols(), 0: arg.volume };
        await game.settings.set("foundry-tube", "tabVolumes", v);
        app.tabVolumes[0] = arg.volume; app._applyVolume(0);
        app.emitSocket("syncVolume", { tabId: 0, mix: arg.volume });
      }
      return { n: st.playlist.length, index: st.currentIndex };
    }
    default: return `unknown ${what}`;
  }
}
