# Keep World CLI paired

**Status: PASSED its PC step 2026-12-19 at 9c7e1fe** (06:44-06:48Z): the first read saved pairing f54968a4; a
hidden-login restart then deleted it and brought back the revoked 11-20 pairing, exactly as found below, and the
next read put f54968a4 back by itself (17 s, one reload); a read with nothing to do did not reload; an empty store
(World CLI's settings cleared in the page) was put back the same way.

Thread "Work on World CLI", 2026-12-19. Dustin: "work on world cli" (re-pair it, find why it keeps
coming unpaired, fix it). Decisions behind World CLI: `project-memory/world-cli-design.md`.

## Goal

World CLI stays paired with the hidden Claude login across restarts of that login, so a PC step no
longer finds it "paired no" and waits on Dustin's yes to re-pair.

## Why it came unpaired (proved on the PC, 2026-12-19)

- World CLI keeps its pairing (credential, client id) and its command policy only as client
  settings: the hidden login's browser storage, Edge profile `%LOCALAPPDATA%\MalusClaudeLogin`,
  `Default\Local Storage\leveldb`. Its helper keeps only a digest; it never dropped a pairing.
- At some starts that Edge does not use its stored database: it writes into a fresh one (a new
  `000003.log` beginning at sequence 1) that its real manifest never lists. The next start that
  opens the real database deletes that log as obsolete (`LOG.old`, 2026-12-17: "Delete type=0 #3").
  Everything written in between is gone.
- The real database still holds only the first pairing, from 2026-11-20 (revoked 2026-12-04).
  None of the re-pairs of 12-04, 12-06 and 12-13 reached it. So a restart brings back either an
  empty store ("paired no") or the revoked pairing ("credential or identity mismatch", 12-05).
  The 12-13 pairing was last seen by the helper at 01:41Z that day.
- Why Edge starts a throwaway store is not proved. Every restart closes the old Edge with
  `Stop-Process -Force` (`dm-kit/panel/claude-login.mjs`); the store has shown corruption since
  11-28. Not needed for this fix.

## Decisions

1. Keep a copy of the working pairing in `C:\Users\daldr\FoundryMCP\world-cli\malus-pairing.json`
   (next to the tool; `install.mjs remove` moves it aside with the tool). It holds a secret, as the
   browser store does: it never enters the repo, and nothing prints it.
2. Every World CLI start (`pc.startHelper`, so every `world-change.mjs` run, read, look, picture)
   checks the hidden login against World CLI's `auth list`:
   - its pairing works and the copy matches: nothing;
   - its pairing works and the copy differs or is missing: save it;
   - its pairing is gone or revoked, and the copy is listed: write the copy back (client id,
     credential, the command policy from `policy.json`, Connect automatically on, the
     helper-missing notice off: what `install.mjs enable` writes), reload the hidden login, connect;
   - neither works: stop at once with "World CLI is not paired: ... re-pair with install.mjs
     enable (needs Dustin's word)", instead of waiting two minutes for a bridge that cannot come.
3. Putting back the same pairing is not a new pairing: the helper still checks it against its own
   record, a revoked pairing is never listed so never put back, and only a copy made for the
   Claude login in Malus is used. No allow-list change.
4. `install.mjs enable` saves the copy right after pairing; `install.mjs check` reports it.

## Out of scope

- Why Edge throws its store away, and closing it gently. The rest of the hidden login's own
  browser settings are lost the same way; nothing seen so far depends on them. (Found and fixed
  the same day: `hidden-login-storage.md`. Two stores, one each side of the Claude app, and a
  forced close; the keeper stays as the guard for a lost or revoked pairing.)
- Dustin's Gamemaster window: never touched.
- "Works" means World CLI still lists the pairing; the secret itself is tested only by connecting. A
  page holding a listed pairing with an old secret (possible only if a re-pair kept the client id)
  still ends in "did not connect"; then re-pair. The copy is saved whenever the page's credential
  differs from it, secret included (code review, 2026-12-19).

## Touches

`tools/world-cli/keep-pairing.mjs` (new), `tools/world-cli/pc.mjs` (`startHelper`,
`keepHiddenLoginPairing`, `PAIRING_FILE`), `tools/world-cli/install.mjs` (enable, check),
`tools/test/world-cli-keep.test.mjs` (new), `docs/agents/world-change.md`.

## How to check it worked

1. `node --test tools/test/world-cli-keep.test.mjs`: all pass.
2. PC: after the sync brings it in, `node tools/world-change.mjs read actor.list` (any read) says
   "saved the hidden login's World CLI pairing ...", and `install.mjs check` shows the saved copy
   as the one the hidden login holds.
3. PC: restart the hidden login (`node dm-kit/panel/claude-login.mjs`). If `install.mjs check`
   then says "paired no" or names another pairing, a read must put the copy back by itself
   ("... put back the saved pairing ...; reloading its page"), connect, and `check` must show the
   pairing again. If the restart kept the pairing, clear the hidden login's World CLI settings in
   its page (what a lost store looks like) and do the same read.
