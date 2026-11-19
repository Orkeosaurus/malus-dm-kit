// The score (music that fits the moment) PC test: the part that runs inside the hidden Claude login's
// Foundry page. test-score.mjs sends inPage's source text there over CDP. Plain browser JavaScript, no
// imports at the top (dynamic import() of the running modules only).
// Everything this test makes in the world carries the flag world.musicFitTest = <run id> and a name that
// starts "zz Music test", and "cleanup" deletes a document only when it has both and its id is on the list
// the test kept. Nothing else is ever deleted.
export async function inPage(what, arg) {
  const app = window.tubeApp;
  const tabs = () => game.settings.get("foundry-tube", "tabsState") ?? {};
  const vols = () => game.settings.get("foundry-tube", "tabVolumes") ?? {};
  const run = (name, args) => game.macros.getName(name).execute({ args, ...args });
  const ss = () => import("/modules/malus-narrator/soundscape.js");
  const PREFIX = "zz Music test";
  const ours = (d) => !!d && String(d.name ?? "").startsWith(PREFIX) && d.getFlag?.("world", "musicFitTest") === arg?.run;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // WFRP4e asks "Add Basic Skills?" when an actor is made on this client; answer no (it hangs headless)
  const answerDialogs = () => {
    for (const el of document.querySelectorAll(".application.dialog, .dialog, dialog")) {
      if (!/basic skills/i.test(el.textContent ?? "")) continue;
      el.querySelector('button[data-action="no"], button[data-button="no"]')?.click();
    }
  };
  switch (what) {
    case "who": {
      const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
      return {
        world: game.world.id, self: game.user.name, tableGM: gm?.name ?? null,
        players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
        tube: !!app && !!game.modules.get("foundry-tube")?.active,
        narrator: !!game.modules.get("malus-narrator")?.active,
        macros: ["YouTube Music", "Scene Maker", "DM Tools"].filter((n) => !game.macros.getName(n)),
        active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null,
        player: game.users.find((u) => u.name === "Dustin (Player)")?.id ?? null,
      };
    }
    case "gm-active": return !!game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
    case "reload": game.socket.emit("reload"); return true;              // reloads every other client
    case "yt": return String(await run("YouTube Music", arg));
    case "sm": return String(await run("Scene Maker", arg));
    case "dt": return String(await run("DM Tools", arg));
    case "ss": return String(await (await ss()).request(arg, 40000));    // soundscape.js on the Gamemaster window
    case "levels": {                                                     // arg "here": this page's own; else the Gamemaster window's
      if (arg !== "here") return JSON.parse(String(await (await ss()).request({ op: "levels" }, 15000)));
      return { ...(globalThis.MalusScore?.levels?.() ?? {}), vol1: app?.players?.[0]?.getVolume?.() ?? null, vol2: app?.players?.[1]?.getVolume?.() ?? null, locked: !!game.audio?.locked };
    }
    case "layer": {                                                      // arg: Foundry Tube tab index
      const t = tabs()[arg] ?? {};
      const list = t.playlist ?? [];
      return { n: list.length, index: t.currentIndex ?? -1, ids: list.map((x) => x.id), title: list[t.currentIndex]?.title ?? "",
        videoId: t.videoId ?? "", volume: vols()[arg] ?? 100 };
    }
    case "snapshot": {
      const t = tabs()[0] ?? {};
      return { playlist: t.playlist ?? [], index: t.currentIndex ?? -1, loop: !!t.isLooping, volume: vols()[0] ?? 100 };
    }
    case "clear":
    case "restore": {                                                    // as the Gundrik's theme test: layer 1 empty, or back stopped
      const st = app.tabsState[0];
      app.pauseVideo(0); app.emitSocket("pause", { tabId: 0 });
      st.playlist = what === "clear" ? [] : [...arg.playlist];
      st.currentIndex = what === "clear" ? -1 : arg.index;
      st.isLooping = what === "clear" ? false : !!arg.loop;
      app.emitSocket("syncLoop", { isLooping: st.isLooping, tabId: 0 });
      await app._syncPlaylistState(0);
      app.updateTrackTitle(0, st.playlist[st.currentIndex]?.title ?? "No Video");
      if (what === "restore") {
        await game.settings.set("foundry-tube", "tabVolumes", { ...vols(), 0: arg.volume });
        app.tabVolumes[0] = arg.volume; app._applyVolume(0);
        app.emitSocket("syncVolume", { tabId: 0, mix: arg.volume });
      }
      return { n: st.playlist.length, index: st.currentIndex };
    }
    case "tension": return !!game.playlists.getName("Tension: Combat")?.playing;
    case "live": {                                                       // the live "foundry" playlist, with authors
      const list = await (await ss()).liveList({ wait: true });
      return (list ?? []).map((x) => ({ id: x.id, title: x.title ?? "", author: x.author ?? "", duration: x.duration ?? "" }));
    }
    case "video": {                                                      // one video's title, author, length, embeddable
      // oEmbed first (small JSON: title and channel), then the watch page for the length and whether it embeds.
      // The first PC step read the watch page but found no videoDetails in it, so every pattern has a fallback.
      const get = async (url) => { try { return await Promise.race([app._fetchText(url), sleep(15000).then(() => null)]); } catch { return null; } };
      const watch = `https://www.youtube.com/watch?v=${arg}`;
      let o = null;
      const oe = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`);
      try { o = oe ? JSON.parse(oe.slice(oe.indexOf("{"), oe.lastIndexOf("}") + 1)) : null; } catch { o = null; }
      const text = await get(watch);
      const s = (re) => { const m = text ? re.exec(text) : null; if (!m) return null; try { return JSON.parse(`"${m[1]}"`); } catch { return m[1]; } };
      const str = '"((?:[^"\\\\]|\\\\.)*)"';
      const title = o?.title ?? s(new RegExp(`"videoDetails":\\{"videoId":"[\\w-]{11}","title":${str}`)) ?? s(/<meta name="title" content="([^"]*)"/)
        ?? s(/<title>([^<]*?)(?: - YouTube)?<\/title>/);
      const author = o?.author_name ?? s(new RegExp(`"ownerChannelName":${str}`)) ?? s(new RegExp(`"author":${str}`)) ?? s(/<link itemprop="name" content="([^"]*)"/);
      const seconds = Number(s(/"lengthSeconds":"(\d+)"/)) || Math.round(Number(s(/"approxDurationMs":"(\d+)"/)) / 1000) || null;
      const embed = s(/"playableInEmbed":(true|false)/);
      return { id: arg, read: !!(o || text), title, author, seconds, embed: embed === null ? null : embed === "true" || embed === true,
        how: [o ? "oembed" : oe ? `oembed unreadable (${oe.length} chars)` : "no oembed", text ? `watch page ${text.length} chars` : "no watch page"].join(", ") };
    }
    case "species": {                                                    // the field the score reads, on real actors (read only)
      const out = [];
      for (const a of game.actors.filter((x) => ["character", "npc", "creature"].includes(x.type)).slice(0, 400)) {
        if (out.filter((o) => o.type === a.type).length >= 4) continue;
        out.push({ type: a.type, name: a.name, species: a.system?.details?.species?.value ?? null });
      }
      for (const pack of game.packs.filter((p) => p.documentName === "Actor" && /wfrp4e-core/.test(p.collection))) {
        const idx = await pack.getIndex();
        for (const want of ["Goblin", "Clanrat", "Skaven Clanrat", "Human", "Wolf"]) {
          const e = idx.find((x) => x.name === want);
          if (!e) continue;
          const d = await pack.getDocument(e._id);
          out.push({ type: `${d.type} (${pack.collection})`, name: d.name, species: d.system?.details?.species?.value ?? null });
        }
      }
      return out;
    }
    case "make-actors": {                                                // arg {run, list: [{name, species}]}
      const timer = setInterval(answerDialogs, 200);
      try {
        const made = await Actor.createDocuments(arg.list.map((x) => ({
          name: `${PREFIX} ${x.name}`, type: "creature", flags: { world: { musicFitTest: arg.run } },
          system: { details: { species: { value: x.species } } }, prototypeToken: { name: x.name, actorLink: false, disposition: -1 },
        })), { renderSheet: false });
        await sleep(500);
        const one = (a) => a && ({ id: a.id, name: a.name, species: a.system?.details?.species?.value ?? null });
        return arg.list.map((x) => one(made.find((a) => a.name === `${PREFIX} ${x.name}`)) ?? null);   // in the order asked, not the order made
      } finally { clearInterval(timer); }
    }
    case "make-scene": {                                                 // arg {run}: a bare scene that is never activated
      const s = await Scene.create({ name: `${PREFIX} fights`, width: 2000, height: 1400, grid: { type: 0 }, flags: { world: { musicFitTest: arg.run } } });
      return s.id;
    }
    case "fight": {                                                      // arg {run, scene, foes: [{actor, n, disposition?}]}
      const scene = game.scenes.get(arg.scene);
      if (!ours(scene)) return { error: "not the test's scene" };
      const tokens = [];
      let x = 200;
      for (const f of arg.foes) {
        const a = game.actors.get(f.actor);
        if (!ours(a)) return { error: `not the test's actor ${f.actor}` };
        for (let i = 1; i <= (f.n ?? 1); i++) {
          const t = (await a.getTokenDocument({ x, y: 300, name: `${a.prototypeToken.name} ${i}`, disposition: f.disposition ?? -1, hidden: true })).toObject();
          tokens.push(t); x += 150;
        }
      }
      const made = await scene.createEmbeddedDocuments("Token", tokens);
      const combat = await Combat.create({ scene: scene.id, active: true, flags: { world: { musicFitTest: arg.run } } });
      await combat.createEmbeddedDocuments("Combatant", made.map((t) => ({ tokenId: t.id, sceneId: scene.id, actorId: t.actorId })));
      await combat.startCombat();
      return { combat: combat.id, tokens: made.map((t) => t.id) };
    }
    case "end-fight": {                                                  // arg {run, combat}
      const c = game.combats.get(arg.combat);
      if (!c || c.getFlag("world", "musicFitTest") !== arg.run) return false;
      await c.delete();
      return true;
    }
    case "copies": {                                                     // the sandbox's PC copies, and whether the score counts them as PCs
      const { isPC } = await import("/modules/malus-narrator/party.js");
      return game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialOf"))
        .map((a) => ({ id: a.id, name: a.name, corruption: Number(a.system?.status?.corruption?.value ?? 0), pc: isPC(a) }));
    }
    case "corruption": {                                                 // arg {id, value}: a sandbox copy only
      const a = game.actors.get(arg.id);
      if (!a?.getFlag("world", "tutorialOf")) return "refused: not a sandbox copy";
      await a.update({ "system.status.corruption.value": arg.value });
      return Number(a.system.status.corruption.value);
    }
    case "clip": {                                                       // a narrator clip already on the PC
      const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
      const walk = async (dir, depth) => {
        let r;
        try { r = await FP.browse("data", dir); } catch { return null; }
        const f = (r.files ?? []).find((x) => /\.(mp3|ogg|wav|webm|m4a)$/i.test(x));
        if (f) return f;
        if (depth <= 0) return null;
        for (const d of (r.dirs ?? []).slice(-6).reverse()) { const g = await walk(d, depth - 1); if (g) return g; }
        return null;
      };
      return (await walk("malus-narrator", 2)) ?? (await walk("malus-combat", 1));
    }
    case "play-clip": {                                                  // arg: src; plays on every client, as playAudio does
      // not awaited: in this headless login sound is locked, and the local play waits for a click that never comes
      // (the first PC step, 2026-11-19: a CDP timeout here). The broadcast to the other clients goes out at once.
      const AH = foundry.audio?.AudioHelper ?? AudioHelper;
      Promise.resolve().then(() => AH.play({ src: arg, volume: 0.6, loop: false }, true)).catch(() => {});
      await sleep(500);
      return true;
    }
    case "time": {                                                       // arg {advance?: seconds}
      if (arg?.advance) await game.time.advance(arg.advance);
      await sleep(300);
      let hour = null;
      try { const cal = globalThis.CALENDARIA?.api; if (cal?.timestampToDate) hour = Number(cal.timestampToDate(game.time.worldTime).hour); } catch {}
      if (!Number.isFinite(hour)) hour = Math.floor((((game.time.worldTime % 86400) + 86400) % 86400) / 3600);
      return { worldTime: game.time.worldTime, hour };
    }
    case "activate": { const s = game.scenes.get(arg); if (!s) return false; await s.activate(); return true; }
    case "scenes": return game.scenes.filter((s) => s.name.startsWith(PREFIX)).map((s) => ({ id: s.id, name: s.name, made: !!s.getFlag("world", "sceneMaker") }));
    case "mark": {                                                       // arg {run, scenes}: flag the places the Scene Maker made in this run
      for (const id of arg.scenes) { const s = game.scenes.get(id); if (s?.name.startsWith(PREFIX)) await s.setFlag("world", "musicFitTest", arg.run); }
      return true;
    }
    case "cleanup": {                                                    // arg {run, combats, actors, scenes}: only the test's own, by id
      const gone = [];
      for (const id of arg.combats ?? []) { const c = game.combats.get(id); if (c?.getFlag("world", "musicFitTest") === arg.run) { await c.delete(); gone.push(`combat ${id}`); } }
      for (const id of arg.scenes ?? []) { const s = game.scenes.get(id); if (ours(s) && !s.active) { await s.delete(); gone.push(`scene "${s.name}"`); } }
      for (const id of arg.actors ?? []) { const a = game.actors.get(id); if (ours(a)) { await a.delete(); gone.push(`actor "${a.name}"`); } }
      return gone;
    }
    default: return `unknown ${what}`;
  }
}
