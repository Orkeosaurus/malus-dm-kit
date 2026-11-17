// Malus map kit: shared helpers for labelling Foundry maps the same way every time.
// Loaded with eval(await (await fetch(".../map-kit.js")).text()) by build macros; defines
// window.malusMapKit. Convention (see MAP-CONVENTIONS.md next to this file):
//   * every building, room or feature is described ONCE as data: { name, rect: [x0,y0,x1,y1],
//     door: [side, pos] } (side n|s|e|w, pos = px along that side). Labels and map pins are
//     computed from that footprint, never typed in as loose coordinates, so moving or resizing
//     a building moves its label and pin with it.
//   * a nameplate sits INSIDE the footprint, centred on the door side, set back from the wall by
//     half its own depth + 25 px (so it clears the door control): it reads as a sign over the
//     door and can never drift into the street.
//   * a lesson/map pin sits on the doorstep just outside (35 px), under the sign, so the two
//     never overlap and clicking at the door opens the right journal page.
//   * nameplates are drawn above fading roofs (elevation 11) in one style: dark banner, gold
//     rim, cream text, size scaled to the footprint.
window.malusMapKit = {
  // where the door side's midpoint sits, pulled `inset` px inside the footprint
  doorPoint(rect, door, inset = 45) {
    const [x0, y0, x1, y1] = rect;
    const [side, pos] = door ?? ["s", null];
    const cx = pos ?? (x0 + x1) / 2, cy = pos ?? (y0 + y1) / 2;
    if (side === "n") return [cx, y0 + inset];
    if (side === "s") return [cx, y1 - inset];
    if (side === "w") return [x0 + inset, cy];
    return [x1 - inset, cy];
  },
  // a nameplate drawing for a footprint (returns drawing data; caller adds level and creates it)
  nameplate(rect, door, text, opts = {}) {
    const [x0, y0, x1, y1] = rect;
    const span = Math.min(x1 - x0, y1 - y0);
    const fontSize = opts.fontSize ?? Math.max(18, Math.min(28, Math.round(span / 12)));
    const w = Math.min(x1 - x0 - 20, Math.round(text.length * fontSize * 0.55) + 30), h = fontSize + 16;
    // keep clear of the wall and its door control: half the plate's depth from the wall, plus 25 px
    const side = (door ?? ["s"])[0];
    const inset = opts.inset ?? ((side === "n" || side === "s") ? h / 2 + 25 : w / 2 + 25);
    const [px, py] = this.doorPoint(rect, door, inset);
    return {
      shape: { type: "r", width: w, height: h }, x: Math.round(px - w / 2), y: Math.round(py - h / 2),
      elevation: opts.elevation ?? 11, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: "#140d08", fillAlpha: 0.72,
      strokeWidth: 2, strokeColor: "#c9a86a", strokeAlpha: 0.9, text, fontSize, fontFamily: "Signika",
      textColor: "#f3e6c4", textAlpha: 1, locked: true, flags: { world: { malusLabel: true } }
    };
  },
  // a map pin (Note) for a footprint, on the doorstep just outside, so it never sits under the nameplate
  pin(rect, door, { entryId, pageId, text, icon = "book", inset = -35 }) {
    const [x, y] = this.doorPoint(rect, door, inset);
    return { x: Math.round(x), y: Math.round(y), entryId, pageId, text, fontSize: 20, iconSize: 36,
      textAnchor: CONST.TEXT_ANCHOR_POINTS.BOTTOM, texture: { src: `icons/svg/${icon}.svg`, tint: "#e8d9b0" } };
  }
};
