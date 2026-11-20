# Keep private messages to the DM private (quick fix, 2026-11-20)

Thread "Keep private messages to the DM private". Dustin, mid-playtest with Riki and Sable:
"players are able to see private messages sent to the dm. fix that". A quick fix, so no design round.

## What was wrong

- **The panel's Private button (the leak).** The bridge put every Private message into the panel log,
  which is one history for the whole table, with nothing to say whose it was. Every panel shows that
  log: players on their own computers get it through the Gamemaster window's relay, the "Dustin
  (Player)" login reads it straight from the bridge. So each Private message showed on every panel as
  "(privately) ...", and the Gamemaster window showed them unfolded to whoever plays from it.
- **"The DM sent <PC> a private note."** showed on every panel too (no content, but it tells the others).
- **A gap, not seen yet:** the answer to a player's whisper went to the whole table, read aloud, if the
  DM forgot the `[whisper <PC>]` block, and its first beat could be shown early (before the DM's tool
  calls) before the reply was finished.
- Not a leak: `/w gm` in Foundry's chat and the purple box's "Reply privately" (Foundry whispers to the
  GM logins; whispers.js forwards them and they never enter the panel log), the DM's own whispers to a
  player (Foundry chat whispers to that player alone), Polyglot (only changes what a chat line reads as).

## What changed

- `malus-narrator/private.js` (new): which entries a login may see. The sender sees their own Private
  message; a GM login sees the others folded away with "Show" (as whispers.js folds them in the chat);
  any other login gets an empty placeholder (the panel's indexes stay the same). The note line shows on
  GM logins only. An entry from before the fix has no sender: GM logins see it folded, nobody else at all.
- `panel.js`: every panel filters what it reads; the Gamemaster window filters what it relays to each
  player before it leaves over the socket (which every window receives), and stamps a relayed `/say`
  with the socket's sender. A Private message carries `user_id`. `whispers.js`: the GM-login whisper too.
- `panel/bridge.py`: a Private message is stored with `by` (user id) and `who`; the note line with
  `secret: true`. The answer to a whisper is never shown early, and an answer with no `[whisper]` block
  at all goes to the whisperer alone. An answer that has a block is the DM's own split, left as it is.
- The DM's instructions are unchanged.

## Going live

The narrator module is a link: a reload (F5) of a window runs the new panel there. The Gamemaster
window's reload matters most (it relays for Sable and Riki); "Dustin (Player)" needs one too. The bridge
part (sender kept, the answer guard) needs a bridge restart:
`node dm-kit/build-test/resume-rule/restart-bridge.mjs` (allow-listed; refuses mid-turn, keeps the
conversation). Until then every Private message shows on no player's panel, the sender's included.

## How to check it worked

Cloud (done before the push): `python3 -m unittest discover -s dm-kit/panel -p "test_*.py"` (`test_private.py`),
`node --test tools/test/*.test.mjs` (`private.test.mjs`, `panel-relay.test.mjs`).

PC step, after the game, once the push is in (docs/agents/pc-step.md steps 1-3):
1. `node dm-kit/build-test/resume-rule/restart-bridge.mjs`
2. Dustin presses F5 in the Gamemaster window.
3. `node dm-kit/build-test/private-whispers/test-private-whispers.mjs --send`: sends one test whisper to the
   sandbox DM as "Dustin (Player)", then checks the bridge recorded its sender, the answer came back
   privately, each player's relayed panel holds no secret entry but their own, and a fresh "Dustin
   (Player)" browser's panel shows none of the others'. Without `--send` it checks what is there already.
