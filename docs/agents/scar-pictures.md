# A character's picture after a scar (#181)

When a Critical Wound takes an eye, ear, nose, arm, hand or leg, or a player says a mutation shows, code notes that the
character **owes** a picture. Nothing on the sheet or the map changes until Dustin has drawn it: he makes the new pictures
in ChatGPT from our prompt, and a PC step puts them on. Brief: `project-files/briefs/scars-that-show.md`.

Everything is one tool, run in the PC step from the clone's top folder (allow-listed). `--list` and `--prompt` may run
at any time; `--wear` and `--undo` back the world up and wait until no player is in the game.

1. **Who owes one?** `node dm-kit/build-test/scars/scar-pictures.mjs --list`
2. **The prompt.** `... --prompt "<who>"`. Give Dustin the whole text in a message to copy, unchanged: it is read off the
   sheet, so nothing is guessed. It names the two old pictures he gives ChatGPT with it.
   - It answers `ASK FIRST: which eye ...` when the sheet does not say a side (a blow to the head has none). That is the
     player's to say. Then `--prompt "<who>" --side left`; the side is kept from then on.
   - An eye patch, a false eye or a hook is a further picture, only when the player wants it: `--aid "a black patch over
     the left eye"`.
3. **The pictures on.** Dustin names the two files where he saved them on the PC (he may send them in the thread too:
   then they must reach the PC first, and never through this repo).
   `... --wear "<who>" --portrait "<file>" --token "<file>"` copies them into the world's `assets\characters` under new
   names and puts them on: the sheet, the prototype token, every token of theirs on every map. Look at one map after it.
4. **Back again.** `... --undo "<who>"`: the picture before it, everywhere. When the wound itself is undone, or the player
   hides the mutation, the fitting old picture comes back by itself.

`<who>` is the name on the sheet; a first name finds the real character, and a sandbox copy is `"<First> (Tutorial)"`.
A recurring NPC can have new pictures the same way with no scar on the sheet; if they have an NPC card, its `token:` line
decides what the party sees, so change that too. Hirelings are left out. Art, and the prompt's text, stay out of the repo.
