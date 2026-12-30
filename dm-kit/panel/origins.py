"""Who the bridge answers (review item 24, 2026-12-25; brief project-files/briefs/game-night-safety.md).

The bridge listens on this PC only (127.0.0.1), but any web page open in a browser on this PC can call that address.
Until this it answered every one of them ("Access-Control-Allow-Origin: *"), so a page from anywhere could read the
DM's state and post lines to it. Now a request is served only when it comes from

  - the game's own pages: Foundry on this PC, under each name the PC has for itself (localhost, 127.0.0.1, [::1]) on the
    port of `foundry_url` in check-config.json. Dustin's Gamemaster window, the hidden Claude login, his player window and
    the practice windows all open Foundry at http://localhost:30000;
  - the bridge's own pages (/sandbox-check-page, /practice-page);
  - a program on the PC that is not a browser page (the tests, Check Malus, the MAGI board's curl, PC-step scripts): it
    sends no Origin, and no web page can make a browser leave the Origin off a call it can read.

Everything else gets 403 before anything is read or run, and no CORS header, so in a player's window opened by another
address the panel's direct call fails the way it does on a player's own computer and it relays through the GM's window
(malus-narrator/panel.js). Each refusal is one line in logs\\refused-origins.log.

Nothing of one campaign is in here."""
import json
from urllib.parse import urlsplit

OWN_NAMES = ("localhost", "127.0.0.1", "[::1]")
PAGES = ("/sandbox-check-page", "/practice-page")     # what a link from another page may open: they only show
DEFAULT_GAME = "http://localhost:30000"


def _host_name(host):
    """The name in a Host header, without its port: "[::1]:30777" -> "[::1]"."""
    host = (host or "").strip().lower()
    if host.startswith("["):
        return host[:host.find("]") + 1]
    return host.rsplit(":", 1)[0] if ":" in host else host


class Rule:
    def __init__(self, game_url=DEFAULT_GAME, bridge_port=30777):
        u = urlsplit(game_url or DEFAULT_GAME)
        port = u.port or (443 if u.scheme == "https" else 80)
        self.allowed = {f"{u.scheme}://{n}:{port}" for n in OWN_NAMES} | {f"http://{n}:{bridge_port}" for n in OWN_NAMES}

    def check(self, method, path, headers):
        """(True, the origin to name in the answer or None) or (False, why). `headers` is any mapping with .get."""
        host = headers.get("Host")
        if host and _host_name(host) not in OWN_NAMES:
            return False, f"host {host!r} is not this PC"
        origin = headers.get("Origin")
        if origin is not None:
            if origin.strip().lower().rstrip("/") in self.allowed:
                return True, origin
            return False, f"origin {origin!r} is not the game"
        site = (headers.get("Sec-Fetch-Site") or "").lower()
        if site in ("", "same-origin", "none"):
            return True, None
        # a link clicked or an address opened, never a frame inside another site's page
        opens_a_page = (method == "GET" and (headers.get("Sec-Fetch-Mode") or "").lower() == "navigate"
                        and (headers.get("Sec-Fetch-Dest") or "document").lower() == "document"
                        and path.split("?", 1)[0] in PAGES)
        if opens_a_page:
            return True, None
        return False, f"a {site} page sent it with no origin"


def from_config(path, bridge_port):
    """The rule for the Foundry address Check Malus is told (check-config.json `foundry_url`)."""
    try:
        with open(path, encoding="utf-8") as f:
            url = json.load(f).get("foundry_url")
    except (OSError, ValueError, AttributeError):
        url = None
    return Rule(url or DEFAULT_GAME, bridge_port)
