// The tube window PC test: the part that runs inside the hidden Claude login's Foundry page.
// test-tube-window.mjs sends inPage's source text there over CDP. Plain browser JavaScript, no imports at the
// top (dynamic import() of the running narrator module only). It reads and sets the Foundry Tube player in the
// Gamemaster window through soundscape.js's relay (op "tube"); it changes nothing in the world.
export async function inPage(what, arg) {
  switch (what) {
    case "who": {
      const gm = game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
      return {
        world: game.world.id, self: game.user.name, tableGM: gm?.name ?? null,
        players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
        tube: !!game.modules.get("foundry-tube")?.active, narrator: !!game.modules.get("malus-narrator")?.active,
      };
    }
    case "gm-active": return !!game.users.find((u) => u.active && u.isGM && u.name !== "Claude");
    case "reload": game.socket.emit("reload"); return true;              // reloads every other client
    case "tube": {                                                       // arg: {} to read, or {show, minimized, top, left}
      const mod = await import("/modules/malus-narrator/soundscape.js");
      return String(await mod.request({ op: "tube", ...(arg ?? {}) }, 8000));
    }
    default: return `unknown ${what}`;
  }
}
