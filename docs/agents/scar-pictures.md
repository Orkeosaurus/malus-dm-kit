# A character's picture after a scar (#181)

When a Critical Wound takes an eye, ear, nose, arm, hand or leg, or a player says a mutation shows, code notes that the
character **owes** a picture. Nothing on the sheet or the map changes until Dustin has drawn it: he makes the new pictures
in ChatGPT from our prompt, and a PC step puts them on. Brief: `project-files/briefs/scars-that-show.md`.

Everything is one tool, run in the PC step from the clone's top folder (allow-listed). `--list` and `--prompt` may run
at any time; `--wear`, `--undo` and `--side` back the world up and wait until no player is in the game.

1. **Who owes one?** `node dm-kit/build-test/scars/scar-pictures.mjs --list`
2. **The prompt.** `... --prompt "<who>"`. Give Dustin the whole text in a message to copy, unchanged: it is read off the
   sheet, so nothing is guessed. It names the two old pictures he gives ChatGPT with it.
   - It answers `ASK FIRST: which eye ...` when the sheet does not say a side: Foundry asks the player left or right as
     the wound lands, and that window was closed unanswered. It is the player's to say. Then `--prompt "<who>" --side left`
     (with `--part eye` when an ear waits for its side too); it is kept from then on, and said again it is put right.
   - An eye patch, a false eye or a hook is a further picture, only when the player wants it: `--aid "a black patch over
     the left eye"`.
3. **The pictures on.** They must be files on the PC, and never go through this repo. ChatGPT saves them there when he
   downloads them on it, as with the ship pictures: ask him where. Pictures he only sends in the thread do not reach the
   PC by themselves: ask him to save them there.
   `... --wear "<who>" --portrait "<file>" --token "<file>"` copies them into the world's `assets\characters` under new
   names and puts them on: the sheet, the prototype token, every token of theirs on every map. Look at one map after it.
4. **Back again.** `... --undo "<who>"`: the picture before it, everywhere. When the wound itself is undone, or the player
   hides the mutation, the fitting old picture comes back by itself.

`<who>` is the name on the sheet; a first name finds the real character, and a sandbox copy is `"<First> (Tutorial)"`.
A recurring NPC can have new pictures the same way with no scar on the sheet; if they have an NPC card, its `token:` line
decides what the party sees, so change that too. Hirelings are left out. Art, and the prompt's text, stay out of the repo.
