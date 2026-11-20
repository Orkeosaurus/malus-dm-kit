# Doors and lights, per scene (Malus world)

Read from Foundry on 2026-11-16 (Night of Blood door states then set to match the book). States are as stored then; check with
`list-canvas-elements {sceneIdentifier, doorsOnly: true}` before relying on one.
x,y are Foundry scene coordinates (they include the scene's padding, so on the Night of
Blood maps they are 400 px (grounds) / 200 px (upstairs, cellar) right and down of the
picture's own pixels). "(?)" = label is a guess. Room numbers are the printed map numbers.

Doors: `set-door-state {sceneIdentifier, wallIds: [id], state: "open"|"closed"|"locked"}`.
Lights: `update-canvas-elements {sceneIdentifier, elementType: "light", updates: [{id, changes: {hidden: true}}]}`.
No secret doors exist anywhere in the world yet (all are ordinary "door").

## Night of Blood 2: The Hooded Man [Fdum366qdx5w3g9m]
Pins: Bar room, Kitchen, Stables, Coach house, Ferry.

| Door wall id | State | x,y | Where |
|---|---|---|---|
| fjHq0mvQFrQbPwzP | locked | 870,1862 | Main gate, west wall of the yard (barred inside) |
| MiRqeyHTmSVJjPc8 | open | 2052,2125 | Ferry gate, south wall of the yard by the coach house |
| eqkVuEEDv6q6XH0f | locked | 1290,1728 | Inn front door, bar room (4) onto the yard |
| 9CJamMZibuKlNwIo | closed | 1406,1119 | Bar room (4) to the back passage / stairs up |
| g02Aq6N18qj3A5fM | closed | 1704,1330 | Kitchen (6) to the cellar-stairs room (5) |
| eTIVFJ1i4N3s0O8I | closed | 1837,1117 | Kitchen (6) to the back passage (?) |
| aOiZkfwOH3ODYctQ | closed | 1951,1524 | Kitchen yard door, kitchen (6) south wall |
| SttVpvdxwg1ULqYk | closed | 2557,1395 | Stables (8) door |
| y3Pl5i52ZdNnMj45 | locked | 2217,1891 | Coach house (9) doors, west side |
| GqCCsCQ8LrTiUBT0 | open | 973,3196 | Ferry house (3) door |

| Light id | x,y | dim/bright | Colour | Where |
|---|---|---|---|---|
| pw7ITySMvQtvkcYw | 1250,1185 | 9/3 | #ff8a3d | Bar room hearth (4) |
| osTY9HTUPs9qsR7v | 1175,1230 | 3/0.5 | #ffc874 | Bar room table candle, north table |
| on5wl5Df4cGjlJ6F | 1175,1360 | 3/0.5 | #ffc874 | Bar room table candle, middle table |
| jBjAkxdLj7vMN6SS | 1230,1495 | 3/0.5 | #ffc874 | Bar room table candle, south table |
| dF5j05twFtKrN4S2 | 1570,1220 | 4/1 | #ffc874 | Lamp at the cellar stairs (5) |
| XJir37m63uvZ3i6X | 1730,1210 | 7/2 | #ff8a3d | Kitchen hearth (6) |
| yyBcm9vMrNVRpzQ4 | 1285,1795 | 5/1 | #ffc874 | Lamp over the inn front door |
| CjTKdBq3Qtfzh4Tg | 2560,1260 | 3/0.5 | #ffc874 | Stables lantern (8) |

## Night of Blood 3: Upstairs [noWPcCMDdunSC9ME]
Pins: Common room (locked in), Bloody bedroom, Servants' quarters.

| Door wall id | State | x,y | Where |
|---|---|---|---|
| KFGfv3FO6enmeiPd | locked | 389,538 | Bedroom 10, door off the west landing |
| IsUfzdI9THJ3l4bm | locked | 390,674 | Bedroom 11 ("Bloody bedroom"), door off the west landing |
| oDBjCxLbhhs8f6aU | locked | 656,917 | Bedroom 12, south door |
| MwfxX1vCMD4Foh1K | locked | 837,709 | Room 13 (landlord's room?) door from the passage |
| QDOE4bp7aCtc6J9h | closed | 956,762 | Common room (14) door, where the PCs are put (?) |
| pNO6lq6u14ffx2EH | closed | 1794,1019 | Servants' quarters (16), top of the outside stair |

| Light id | x,y | dim/bright | Colour | Where |
|---|---|---|---|---|
| n2S138yYgzLMfsbp | 450,360 | 4/0.5 | #ffc874 | Lamp at the top of the stairs |
| Q6FqYie5F2yyiMoo | 940,475 | 5/1 | #ff8a3d | Fireplace between rooms 13 and 14 |

## Night of Blood 4: Cellar and shrine [44naW2dkARycFeG9]
No doors (the loose slab and trapdoors aren't door walls). Pins: Loose slab, Statue of Tzeentch.

| Light id | x,y | dim/bright | Colour | Where |
|---|---|---|---|---|
| hj1GTsmsWWDCAPV6 | 1025,600 | 4/1 | #ffc874 | Lantern at the foot of the cellar stairs (17) |
| FAVAwhgfU0o20wFQ | 1138,1450 | 8/2 | #e24bff | Shrine altar glow, magenta (18) |
| O8Cm888DQivL0vvT | 1138,1450 | 5/0 | #3d7bff | Shrine altar glow, blue, same spot (18) |

## Tutorial 1: Brennerhof market [XJCVQ6sAEjDgK5ew]
Daylight, no lights. The cellar hatch (pin "5. Cellar") is a drawing, not a door.

| Door wall id | State | x,y | Where |
|---|---|---|---|
| dWJ1cyQKgcdbyQfB | closed | 300,300 | Cooper's house |
| Md8GF7prsLgSh4g4 | closed | 840,280 | Baker |
| sje3mCaK7vx2U0OI | closed | 1410,360 | Hedda's Chandlery (pin "2. Shop") |
| DTdVJrPnVMXIiNcD | closed | 2080,260 | Houses, north-east |
| soBRDzp9rKSLsNvY | closed | 330,700 | Watch house, east side |
| f2vYuHfhyUKIVbsv | closed | 320,1180 | Houses, south-west |
| GHLkbfgGRd88SlMk | closed | 1100,1240 | Houses, south |
| w2Zm5veiu8QnzeVD | closed | 1800,1200 | The Drowned Goose |
| mR1xqMaOpq6YHQRi | closed | 2060,700 | Stables, west side |

## Tutorial 2: The chandlery cellar [sYUT0BGOSwpugM0k]

| Door wall id | State | x,y | Where |
|---|---|---|---|
| bHpOngptaBPbdz4t | closed | 860,350 | Stair room to Store room (pin "Search") |
| G1hSKpKFM7pqO2bo | closed | 1150,660 | Store room to Old drain room (pin "Fight") |

| Light id | x,y | dim/bright | Colour | Where |
|---|---|---|---|---|
| SxUOBdmNs7WuCgPo | 1120,920 | 3/0 | #4a6a8a | Faint glow from the drain grate (Old drain room) |

## Scenes with no doors or lights
Night of Blood 1: Reikwald road, Barony of Böhrn, Reikland, Grand Duchy of Middenheim,
Middenheim, Middenball, GM Screen, GM Screen (player side). "Foundry Virtual Tabletop" (the default splash scene)
has 5 decorative lights and no doors; not used in play.
