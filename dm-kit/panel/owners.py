"""Whether the login that asks may do what only the game's owner does: approve XP (awards.py), set the Tone (tone.py).
Issue #168, brief project-files/briefs/one-window-player.md, decisions 3 to 5.

The owner is at a person's Gamemaster login or at the owner's seat, a player login that is one of the table's own. The
bridge finds that out itself, from the login's id: login is what hand.js reported of it (bridge hand_user), owner what
is_owner makes of it. What a request says of itself ("gm", the name) opens nothing. Over the players' relay nobody may,
and the hidden Claude login never may: these are a person's words.

Pure: no Foundry, no bridge. test_owners.py.
"""
HIDDEN = "claude"


def why_not(data, login, owner):
    """None: they may. Else which it is: "relay", "nobody" (no id), "claude", "unknown" (the bridge has not heard of that
    login), "player". Each file says it in its own words."""
    data, login = data or {}, login or {}
    if str(data.get("via") or "") == "relay":
        return "relay"
    if HIDDEN in (str(x or "").strip().lower() for x in (login.get("name"), data.get("user"))):
        return "claude"
    if not str(data.get("user_id") or "").strip():
        return "nobody"
    if owner:
        return None
    return "player" if login else "unknown"


UNKNOWN = "the bridge does not know this login yet: try again in a few seconds"
