// Malus Narrator: which parts of the DM conversation each login may see (thread "Keep private messages to the
// DM private", 2026-11-20). The Talk to the DM panel shows one history for the whole table (bridge.py /state),
// and two kinds of entry in it are secret:
//   - a player's private message to the DM (the panel's Private button): {role: "player", private: true,
//     by: <the sender's user id>, who: "<player> (<PC>)"};
//   - the line "The DM sent <PC> a private note." ({role: "note", secret: true}; older ones are known by their words).
// The sender sees their own message. A GM login sees the others folded away, as whispers.js folds them in the
// chat, because someone may play a PC from the Gamemaster window; "Show" opens one. Every other login gets an
// empty placeholder in its place, so the indexes the panel replays by stay the same.
// The GM client filters what it relays to players on their own computers (panel.js initRelay), and every panel
// filters what it reads from the bridge itself. Test: tools/test/private.test.mjs.
export const SECRET_NOTE = /^The DM sent .+ a private note\.$/;
// fights by code (fight.js) tells the DM what an attack did, an NPC's Wounds included: for GM logins only
export const FIGHT_LINE = /^\[Fight, from the DM Helper\./;

const placeholder = (e) => ({ role: "hidden", text: "", t: e?.t });

export const isSecret = (e) => !!e && typeof e === "object"
  && (!!e.private || (e.role === "note" && (!!e.secret || SECRET_NOTE.test(String(e.text ?? ""))))
    || (e.role === "roll" && FIGHT_LINE.test(String(e.text ?? ""))));

// The history as `viewer` (a Foundry User, or {id, isGM}) may see it. No viewer: nothing secret is shown.
export function forViewer(history, viewer) {
  const id = viewer?.id ?? null, gm = !!viewer?.isGM;
  return (Array.isArray(history) ? history : []).map((e) => {
    if (!isSecret(e)) return e;
    if (e.private) {
      if (id && e.by === id) return e;               // the sender's own message
      return gm ? { ...e, folded: true } : placeholder(e);
    }
    return gm ? e : placeholder(e);                    // the DM's "sent <PC> a private note" line, a fight line
  });
}

// A /state answer with its history filtered for `viewer` (anything else in it is left as it is).
export function stateForViewer(state, viewer) {
  if (!state || typeof state !== "object" || !Array.isArray(state.history)) return state;
  return { ...state, history: forViewer(state.history, viewer) };
}
