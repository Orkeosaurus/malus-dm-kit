---
name: vehicles-facts
description: Vehicle and boat facts from the books, the owned sheets and WFRP4e 10.1.2 (read 2026-12-23), for the vehicle builds
metadata:
  type: reference
---

For [[vehicles-design]]; the full fact tables are in the two briefs. Where to read: EiS Companion "Mounts and Vehicles"
(`foundry_wfrp4e-eis.txt`, pages "Driving And Riding", "Mounted Combat"); Core pp. 122 (Drive), 262 (fares, in pence),
306 (prices, drivers), 338 (Bestial: fire breaks a team animal); Up in Arms "Artillery and Damage to Structures" (cover
aboard, lengths); Death on the Reik Companion ch. 4-5 (rivers); Sea of Claws "Seafaring", "Sailing Larger Vessels",
"Extended Voyages"; Dwarfs "Vehicle Rules" (points to EiS for land, Sea of Claws for water), "Watercraft".

**Books disagree:** barge Move 8 (DotR p. 33 table, Core p. 262) against 3 (Sea of Claws); a Row Boat 4 against 3.
DotR p. 33 (an image, not in the text): Row Boat 6 GC c60 M4 T35 W10; Fishing Skiff 45 GC c120 M6 T40 W20; Typical Barge
225 GC c300 M8 T45 W60; Large Barge 445 GC c500 M6 T45 W90; Patrol Boat 655 GC c80 M9 T60 W120, 1 AP and a ram. Sea of
Claws says its small-boat rules are for the ocean and points to DotR for the fuller ones; without Sail nobody pilots a
sailing boat at sea. A steam engine steers by Trade (Engineer) there, a Dwarf ship by Sail (Dwarfs book).

**Owned sheets:** EiS land sheets have T, Wounds, Carries, price, motive power only: Length 0 or empty (the system reads
Size Tiny), no Move, no roles, grey stand-in picture, 1x1 token, unlinked. Sea of Claws boats carry Sail/Oars Move and
crew, Man, hit location table, roles, crew tests, a drawn ship picture, linked. Its Patrol Boat SHEET stores
W75 c125 390 GC, and its traits (Armoured 2, Sturdy 2) raise them to the printed W120 c80 655 GC by themselves: never write the
printed numbers on it (read on the PC 12-25). Its picture is a round badge, a ship from the side, so it shows no heading.

**Traps:** the Sea of Claws module, on ANY new vehicle actor: swaps the grey stand-in picture for a ship's
(`preCreateActor`), and in EVERY window opens a "add roles and tests?" dialog when the sheet has no role or test item
(`createActor`). So a made cart needs its own picture and one role item in the create data. WFRP4e 10.1.2: Size by
Length (<=10 Tiny, 21-35 Average, default 25); encumbrance counts people past the crew as 6 Enc (Average) by itself and
gives `status.encumbrance.penalty` = -1 per 10% over; `system.collision` = TB + Wounds/10; `status.morale`, `status.mood`
exist on vehicles; passengers.list {id, count, roleIds} by ACTOR id, drawn small on the token (off with token flag
`wfrp4e.hidePassengers`). The library's text of the Morale table stops at 11 (no row for 10 or less).

**Art:** Data\assets\fa-free has one Forgotten Adventures cart (`Cart_Wood_Ashen_Filled_A1_2x3.webp`), used by the Scene
Maker's `dress`. The free set was checked 12-24: wagons, rowboats and sailboats yes, a coach only as body and roof, no barge or ferry; the list and
the fetch are in [[vehicles-b1-build]].
