When: a journey of a day or more (the travel check, or Stages).
# DM Helper: journeys (from the guide)
| What | Call | When |
|---|---|---|
| Travel check | `args: {action: "travel", days: 3, region: "<name>", hours: 6}` | Any journey of a day or more. Core p.262: 1d10 per day, an event on an 8, then the Core Travel Events table. Days with no event get one line of narration. `hours` over 6 adds the Endurance/Fatigued reminder. `pressure: 1` (or more) makes events likelier for this trip. |
| Travel Stages | `args: {action: "travel", stages: 2, days: 5}` (plan); `{stage: 1, of: 2, roll?}` (Weather and targets); `{stage: 1, encounter: "harmful"}` | A journey that matters (`procedures/travel.md`). Halved by itself when everyone rides at Move 6+ (`mounted: true` still forces it); `shift: 20` for the north. |
| Riding pace | `args: {action: "travel", pace: "walk" \| "trot" \| "canter", hours: 9, rests?: 1}` | A long or hard ride: Enemy in Shadows limits per animal, pushed hours and the Riding Mishap table by code (`guide/mounts/riding.md`). |
