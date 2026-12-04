When: writing a paper (a letter, poster, note, ledger, a book's own handout), in prep or in play.
# Making and preparing papers (from the guide)
- **The book's own handout first.** Before writing a paper for a published adventure, look in
  `handouts/book-handouts.json` (every owned module's handout pictures, with where the adventure gives
  each). The book's own handout is given, unchanged, at the moment the book gives it:
  `{ "title": "...", "book": "<its id>" }`. Write your own only when the book has none.
- **Prepare papers in prep.** In prep (with the Write tool), write the file
  with NO `"for"`: it is prepared, and nothing of it exists in Foundry, so nobody can find it early.
  "Next up" marks each likely scene's papers `paper ready: <id>`.
- `image` for a picture, `poster` for a new woodcut bill, `text` for writing. Only what is on the paper:
  never GM secrets, never anything from `campaign-arc.md` beyond what the paper itself says.
- **Looks (2026-11-27).** `"style"`: `letter` (default, in a hand) for letters and summons; `note` for a torn
  scrap in a hurried hand; `bill` for an official printed notice (`headline`, `signed`); `ledger` for a ruled
  account page (`rows`); `page` for a leaf torn from a printed book (`number`). `"hand": "neat" | "rough"` and
  `"seal": "red" | "black" | "green"` (or a Foundry icon path) for any of them. Examples: `handouts/README.md`.
