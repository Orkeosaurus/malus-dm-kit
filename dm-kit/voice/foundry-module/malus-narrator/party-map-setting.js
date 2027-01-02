// Malus Narrator: the world switch of the party's own map (bad maps #188). It stands alone, with no import, so the
// init hook can make it whatever becomes of the travel code; party-map.js does the work.
export function registerPartyMapSettings() {
  globalThis.game.settings.register("malus-narrator", "partyMapWrong", {
    name: "The party's map can be wrong",
    hint: "The travel maps show what the party's own map says: a cheap one has small places missing, a village drawn miles from where it is, a road that is not there. A better map is wrong less often, a visit puts a spot right, and only the DM has the true map. Off: every travel map shows as printed.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: () => { try { globalThis.MalusPartyMap?.switched?.(); } catch (e) { console.error("Malus DM | party map", e); } },
  });
  // the places read off each travel map's picture by eye ({<map id>: [{name, e, b, town?}]}): the map's own content, kept in the world
  globalThis.game.settings.register("malus-narrator", "partyMapPlaces", { scope: "world", config: false, type: Object, default: {},
    onChange: () => { try { globalThis.MalusPartyMap?.switched?.(); } catch (e) { console.error("Malus DM | party map", e); } } });
}
