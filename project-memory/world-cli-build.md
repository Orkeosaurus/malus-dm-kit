---
name: world-cli-build
description: World CLI build status (thread "Build World CLI world changes", 2026-11-20): facts read from the 1.4.0 release, what is built, PC steps pending
metadata:
  type: project
  modified: 2026-11-20T00:50:03.586Z
---

Build thread "Build World CLI world changes" (Opus, started 2026-11-20 00:40 UTC from the brief at main e9a34b6). Decisions: [[world-cli-design]].

**Read from the 1.4.0 release (2026-11-20):** manifest compatibility minimum 13, verified 14 (covers 14.370). Release tag is `1.4.0` (no v); zip `https://github.com/DroiD16/fvtt-world-cli/releases/download/1.4.0/fvtt-world-cli.zip`, pinned by sha256 in `tools/world-cli/pin.json`. npm integrity matches the brief. The command policy is the client setting `fvtt-world-cli.commandPolicy` = `{version:1, overrides}` in the hidden login's Edge profile, written through the page (World CLI refuses writes to its own settings). Pairing: the page's own `requestPairing(label)` from `/modules/fvtt-world-cli/scripts/authorization.js`, then `auth approve <code> --yes` after checking origin, world, GM and label.

**Status:** being built in the cloud. NOTHING installed on the PC yet. Two PC steps to come (install, then sandbox trial), queued behind the other pending PC steps.

Related: [[pc-step]]
