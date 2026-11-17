# Player handouts

Letters, wanted posters, maps and notes the players get to keep. Each handout is one file,
`handouts/<id>.json`. While Foundry is open with a GM logged in, the "Talk to the DM" panel
picks it up within a few seconds and:

1. makes a journal entry in the **Handouts** folder (Journal tab),
2. lets only the players in `"for"` see it (everyone else, None),
3. pops it open on those players' screens (unless `"show": false`),
4. writes where it got to in `handouts/status.md`.

Change the file and the journal is rebuilt and shown again. Deleting the file leaves the
journal in Foundry (ask Dustin before deleting journals). Files starting with `_` are ignored.

## Fields

| Field | Meaning |
|---|---|
| `title` | Journal name, shown to players. Required. |
| `for` | Who gets it: PC names (`"Miri"`, `"Gundrik"`, `"Lambert"`), player names (`"Sable"`), or `["all"]`. Required. |
| `image` | A picture: a file under `handouts/` (e.g. `"art/letter.webp"`), or a Foundry path such as `"worlds/malus/maps/night-of-blood/hooded-man-grounds.webp"`. |
| `poster` | Instead of `image`: draw a woodcut bill (see below). |
| `caption` | Line under the image. |
| `text` | Written text: a letter, a note. Blank line = new paragraph; `*italic*`, `**bold**`. Shown on parchment. |
| `show` | `true` (default) pops it open for them; `false` only shares it quietly. |

A handout needs `image`, `poster` or `text` (or image and text together).

## Players and Foundry users

Dustin plays Gundrik from the Gamemaster login, which sees every handout, so Gundrik's handouts
pop up on the GM screen. Sable (Miri) and Riki (Lambert) need their own Foundry users. A user
counts as theirs if it is assigned their character, or is named Sable / Riki. Until such a user
exists, the handout waits; once it exists it is shared, and shown when they log in.

## Posters

`"poster"` draws a parchment bill in the campaign's woodcut style with
`foundry/draw-wanted-poster.py` (re-drawn whenever the JSON changes):

```json
{
  "title": "Reward for the road warden",
  "for": ["all"],
  "poster": {
    "headline": "REWARD",
    "for_lines": ["for news of the", "ROAD WARDEN", "last seen on the Altdorf road"],
    "called": "answering to the name",
    "name": "HANS JINKERST",
    "reward": "5 SILVER SHILLINGS",
    "terms": "~ NO QUESTIONS ~",
    "order": "Enquire of the Vogt at Frohnbach",
    "portrait": "assets/characters/ulli-portrait.webp",
    "seal": false
  }
}
```

All poster fields are optional. ALL-CAPS lines in `for_lines` print large. `portrait` is a
picture in the world folder (`assets/characters/...`) or under this DM folder; `crop` is
`[left, top, right, bottom]` in its pixels (default: a square from the upper middle). `seal`
stamps the Temple of Sigmar's hammer in red.

## Never put GM secrets in a handout

Players read everything in it. Write only what the paper itself says.
