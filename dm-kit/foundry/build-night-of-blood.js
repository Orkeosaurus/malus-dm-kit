// Night of Blood: one-click table setup for the Malus world (Foundry v14, WFRP4e).
// Run as a Script macro while logged in as Gamemaster. Safe to re-run: it skips
// scenes, journal and actors that already exist (delete a scene to rebuild it).
// NOTE (12 Nov 2026): the live journal and scenes were retuned for solo play after this
// script ran (Solo lines on each GM-notes page; spare tokens renamed [2+ players] /
// [3+ players]). The journal text below is the original pre-solo version.
(async () => {
  const MAPS = "worlds/malus/maps/night-of-blood/";
  const log = [];
  const say = m => { log.push(m); console.log("[Night of Blood]", m); };

  // ---------- folders ----------
  const folder = async (type, name) =>
    game.folders.find(f => f.type === type && f.name === name) ??
    await Folder.create({ type, name, color: "#5a1010" });
  const sceneFolder = await folder("Scene", "Night of Blood");
  const journalFolder = await folder("JournalEntry", "Night of Blood");

  // ---------- actors ----------
  const actors = game.actors.contents;
  const find = re => actors.find(a => re.test(a.name));
  const findAll = re => actors.filter(a => re.test(a.name));

  // Ulli Brandauer (invented carter) was dropped on 12 Nov 2026; his actor is kept in the
  // world but no longer placed. Set PLACE_ULLI = true to bring him back.
  const PLACE_ULLI = false;
  let ulli = find(/^Ulli Brandauer/i);
  if (!ulli && PLACE_ULLI) {
    const c = {};
    for (const k of ["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"]) c[k] = { initial: 30 };
    c.ag.initial = 35; c.fel.initial = 32;
    ulli = await Actor.create({
      name: "Ulli Brandauer (carter, hireling)", type: "npc",
      system: { characteristics: c, details: { biography: { value:
        "<p>Human carter hired by Gundrik for the trip. Thin, nervous, chews liquorice root, calls everyone \"master\". Can Drive. Gundrik directs him in fights.</p>" } } }
    });
    say("Created actor Ulli Brandauer (carter).");
  }

  const A = {
    gundrik: find(/^Gundrik/i),
    ulli,
    hans: find(/^Hans Jinkerst/i),
    otto: find(/^Otto/i),
    fagor: find(/^Fagor/i),
    grat: find(/^Grat/i),
    wilhem: find(/^Wil+h?elm|^Wilhem/i),
    horror: find(/^(Pink )?Horror of Tzeentch|^Pink Horror/i),
    blue: find(/^Blue Horror/i),
    warden: find(/^Road Warden/i)
  };
  const innIds = new Set(Object.values(A).filter(Boolean).map(a => a.id));
  // The hunting party: both Beastmen and the four hunt mutants.
  const hunters = findAll(/beast|forest|eye ?stalk|tentacle|fur|hunt/i).filter(a => !innIds.has(a.id) && a.type !== "character");
  for (const [k, v] of Object.entries(A)) if (!v) say(`WARNING: no actor found for "${k}", skipped.`);
  say(`Hunting party actors found: ${hunters.map(a => a.name).join(", ") || "none"}`);

  // ---------- journal ----------
  const P = (name, html) => ({ name, type: "text", text: { content: html, format: 1 } });
  let journal = game.journal.find(j => j.name === "Night of Blood - GM notes");
  if (!journal) {
    journal = await JournalEntry.create({ name: "Night of Blood - GM notes", folder: journalFolder.id, pages: [
      P("1. Overview and timeline", `
<p><b>One stormy night at the Hooded Man, a road inn and river ferry.</b> Cultist Hans Jinkerst (Writhers in the Dark, a Tzeentch cult) has taken the inn with four mutants. He drugged the evening meal with <i>kurts</i>, let the mutants in, and locked the survivors in a hidden shrine under the cellar. Tonight they sacrifice two captives to wake the shrine's guardian.</p>
<ol><li>Dusk: storm breaks on the road. Beastmen and mutants are hunting a stag nearby.</li>
<li>Roads flood; lightning shows the inn. Main gate barred, ferry gate open.</li>
<li>Ferry house wrecked, blood trail. Stables: Grat feeding on the stable boy.</li>
<li>Otto opens up, Hans questions the PCs, drugged stew, locked in the common room.</li>
<li>Ceremony in the shrine; the statue becomes a Horror that turns on the cult.</li>
<li>Dawn: four road wardens arrive and assume the worst.</li></ol>
<p><b>XP:</b> 50-75 roleplay, +30 dealing with the mutants, +50 statue or daemon, +25 handling the road wardens.</p>`),
      P("2. The hunt (forest road)", `
<p>Baying draws closer for about half an hour if the PCs stop, then falls silent as the hunters pull down their stag. If they stay, shapes lurk at the edge of vision, then surround and rush them. Fleeing: Challenging (+0) Drive/Ride/Sail, failure means a fight. Attacks repeat through the night while they stay put.</p>
<ul><li><b>Bull-headed Beastman:</b> scaly hide (Armour 2), Horns +6, sword +7, Frenzy. Bellows and charges, fights to the death.</li>
<li><b>Dog-headed Beastman:</b> long legs (Move 6), claws +6, Bite +6.</li>
<li><b>Four mutants:</b> eyestalks (I 40); twin hand-tentacles; two thick-furred (Armour 1). Two daggers, two clubs.</li></ul>
<p>If both Beastmen fall, the mutants flee on a failed Challenging (+0) Willpower test. <b>Solo scaling:</b> use morale freely; one PC and Ulli should not face all six at once.</p>
<p>Afterwards the road is a bog: more Challenging (+0) Drive tests or the cart sticks or the mule goes lame.</p>`),
      P("3. Ferry and outer wall", `
<p>12-foot wooden wall; main gate locked and barred inside, the small ferry gate is open. Raft on this bank, winch ropes cut. Ferry house door open, furniture overturned, keeper gone. Search: bag with 12/42. Blood trail: Challenging (+0) Perception shows a body was dragged out; the rain has erased the rest.</p>`),
      P("4. Stables, coach house", `
<p>Horses restless. <b>Grat</b> (spider legs with suckers, Wallcrawler) is in the hayloft eating a stable boy and doesn't hear the PCs until the door opens. The six horses bolt: Average (+20) Animal Training (Horse) or Challenging (+0) Charm Animal stops them; otherwise Average (+20) Dodge or 1d10+4 damage to a leg. Getting them back in: Hard (-20) Charm Animal.</p>
<p>Grat climbs out onto the roof. Hayloft: stable boy killed by a sword blow to the head, bite marks on his arm. Wet bloody ladder to the roof trapdoor; roof needs Challenging (+0) Athletics (slip, then another to catch the trapdoor, else fall 5 yards). Spot Grat on the roof: Challenging (+0) Perception, he fights to the death. Undiscovered, he returns to his meal until Otto fetches him.</p>
<p><b>Coach house:</b> locked, Challenging (+0) SL 2. A Cartak Lines (Altdorf) coach; its passengers are dead or in the shrine.</p>`),
      P("5. Bar room: Otto and Hans", `
<p>Door bolted, curtains drawn, merriment that stops dead at a knock. <b>Otto</b>, enormously fat, plays landlord: twists his apron, claims the inn is full of a coach party, wants no riff-raff, serves in dirty tankards. <b>Hans</b> sits by the fire in a stolen road warden's uniform with a bloodstain low on the back (Average (+20) Perception to notice; he claims bandits stabbed him and won't show the wound). He questions the PCs as suspected bandits and says bandits took the ferryman. <b>Fagor</b> (bulging eyes) comes up from the cellar and mops the floor behind the bar, then takes the bloody bucket to the kitchen.</p>
<p>Told of Grat or the body, Hans feigns surprise ("the boy ran off"); Otto panics and looks to Hans. Someone at the bar overhears the kitchen: Hans tells Otto not to panic, Tzeentch will take these souls too, use the kurts. Sneaking toward the kitchen: Hans comes back and shuts the door firmly.</p>`),
      P("6. Kurts (the drugged stew)", `
<p>Each bowl holds 2 doses. Very Hard (-30) Perception to taste it (Acute Sense (Taste) passes automatically); identify with Challenging (+0) Lore (Herbs) or Easy (+40) Lore (Poison).</p>
<p>1 dose: Fatigued. 2 doses: Unconscious. Takes effect in 2d10 + TB minutes, lasts 1d10 hours (-1 hour on a Challenging (+0) Endurance test, -1 more per SL, minimum 1 hour). Hans carries a phial of 18 doses; Otto holds it after the kitchen talk.</p>`),
      P("7. Upstairs", `
<p>After the meal Otto shows the PCs to the common room (14): hallway wet, carpet torn up and floor mopped, bedding soiled. He locks them in (Challenging (+0) SL 2). From there they hear the horses if Grat is still in the stables. Bedrooms locked (Challenging (+0) SL 3): one has two bloodstained beds, drag marks that stop at the sill. Landlord's room and the others are empty.</p>
<p><b>Kitchen:</b> very low counters (the dead Halfling cook's), Fagor and the bloody bucket, unlocked yard door.</p>`),
      P("8. Cellar and shrine", `
<p><b>Cellar (17):</b> beer, wine, spirits. Blood trail (unless Fagor mopped it) to a loose slab: Challenging (+0) Perception or follow the blood. Closed at first, opened for the ceremony.</p>
<p><b>Shrine (18):</b> alive and bound: the real landlord, his wife, two servants, one coachman, all still drugged. Dead in a corner: a coachman, three artisan passengers, the Halfling cook. A two-foot statue of Tzeentch in green stone on a floor pattern that shifts between a sinuous Tzeentch sign and an octagon: Challenging (+0) Cool or 1 Corruption. Statue T 5, W 5; unless destroyed in a single round, the guardian appears. Locked box (Difficult (-10) SL 3): 10 GC 29/15. Average (+20) Perception finds a loose stone with a Potion of Strength (+20 S for 2d10 rounds, then 1d10 - TB Poisoned). <b>Wilhem</b> (skull face, Fear 1) is here at the ceremony or lurking at the foot of the stairs.</p>`),
      P("9. The ceremony and the Horror", `
<p>Kurts takes hold; half an hour later Otto fetches Grat from the stables (visible from the common room window). All gather in the shrine; faint discordant chanting for half an hour while Hans sacrifices two captives. Fagor first listens at the PCs' door: Average (+20) Perception (if not drugged) hears him. If suspicious he warns the others, who close the slab; given the chance he hides and attacks a lone PC from behind.</p>
<p>Unchecked, the statue becomes a <b>Pink Horror</b> (Fear 2: Challenging (+0) Cool needing +2 SL to approach). Hans doesn't know the binding, so it attacks him and the mutants first, then anyone in sight, and pursues the fleeing. Ignores Unstable inside the shrine. On a Critical Wound or 0 Wounds it <b>splits into two Blue Horrors</b> (Fear 1). Once the daemon is gone the statue breaks easily and the pattern fades.</p>`),
      P("10. Dawn: the road wardens", `
<p>Four road wardens arrive at first light and take the worst view of what they find. Without mutant bodies, captives or other proof, they suspect the PCs of murdering the landlord and others, and may pin other open cases on them too. Even if convinced, they insist the PCs come to the nearest town so the matter is dealt with properly.</p>`)
    ]});
    say("Created journal: Night of Blood - GM notes.");
  }
  const page = n => journal.pages.find(p => p.name.startsWith(n + "."));

  // ---------- scene builder ----------
  async function buildScene(def) {
    if (game.scenes.find(s => s.name === def.name)) { say(`Scene "${def.name}" already exists, skipped.`); return; }
    const src = MAPS + def.img;
    const scene = await Scene.create({
      name: def.name, folder: sceneFolder.id, navigation: true, navName: def.nav,
      width: def.w, height: def.h, padding: 0.1, backgroundColor: "#1a1a1a",
      levels: [{ name: "Ground", background: { src } }],
      grid: { type: 1, size: 100, distance: 2, units: "yd", color: "#000000", alpha: 0.15 },
      tokenVision: false,
      environment: { darknessLevel: def.dark ?? 0 },
      weather: def.weather ?? "",
      journal: journal.id, journalEntryPage: page(def.page)?.id ?? null
    });
    // v14 keeps the background on a Level document; make sure it took.
    const lvl = scene.levels?.contents?.[0];
    if (!lvl) await scene.createEmbeddedDocuments("Level", [{ name: "Ground", background: { src } }]);
    else if (lvl.background?.src !== src) await lvl.update({ background: { src } });

    const tokens = [];
    for (const t of def.tokens ?? []) {
      if (!t.actor) continue;
      const td = await t.actor.getTokenDocument({ x: t.x - 50, y: t.y - 50, hidden: !!t.hidden });
      const o = td.toObject();
      if (t.name) o.name = t.name;
      tokens.push(o);
    }
    if (tokens.length) await scene.createEmbeddedDocuments("Token", tokens);

    if (def.lights?.length) await scene.createEmbeddedDocuments("AmbientLight", def.lights.map(l => ({
      x: l.x, y: l.y,
      config: { bright: l.bright, dim: l.dim, color: l.color, alpha: l.alpha ?? 0.5,
        animation: { type: l.anim ?? null, speed: 3, intensity: 4 } }
    })));

    if (def.notes?.length) await scene.createEmbeddedDocuments("Note", def.notes.map(n => ({
      x: n.x, y: n.y, entryId: journal.id, pageId: page(n.page)?.id ?? null,
      text: n.text, fontSize: 32, iconSize: 48, textAnchor: 1
    })));

    try { const t = await scene.createThumbnail(); await scene.update({ thumb: t.thumb }); } catch (e) {}
    say(`Built scene "${def.name}" with ${tokens.length} tokens.`);
    return scene;
  }

  // Forest road: the road's centreline matches the drawn map.
  const roadY = x => 2000 * 0.55 + Math.sin(x / 420) * 170 + Math.sin(x / 170) * 35;
  const hunterSpots = [[2250, 380], [2420, 640], [1650, 560], [2700, 820], [1350, 1500], [2000, 1550], [1100, 600], [2600, 1450]];

  const forest = await buildScene({
    name: "Night of Blood 1: Reikwald road", nav: "Forest road", img: "reikwald-forest-road.webp",
    w: 3000, h: 2000, dark: 0.55, weather: "rainStorm", page: 2,
    tokens: [
      { actor: A.gundrik, x: 600, y: roadY(600) - 40 },
      ...(PLACE_ULLI ? [{ actor: A.ulli, x: 500, y: roadY(500) + 40 }] : []),
      ...hunters.map((a, i) => ({ actor: a, x: hunterSpots[i % 8][0], y: hunterSpots[i % 8][1], hidden: true }))
    ],
    notes: [{ x: 2300, y: 470, page: 2, text: "The hunters' stag" }]
  });

  await buildScene({
    name: "Night of Blood 2: The Hooded Man", nav: "The Hooded Man", img: "hooded-man-grounds.webp",
    w: 3100, h: 3500, dark: 0.6, weather: "rainStorm", page: 1,
    tokens: [
      { actor: A.gundrik, x: 990, y: 2820 },
      ...(PLACE_ULLI ? [{ actor: A.ulli, x: 1090, y: 2820 }] : []),
      { actor: A.otto, x: 900, y: 1200, hidden: true },
      { actor: A.hans, x: 900, y: 870, hidden: true },
      { actor: A.fagor, x: 1185, y: 960, hidden: true },
      { actor: A.grat, x: 2160, y: 900, hidden: true },
      ...[0, 1, 2, 3].map(i => ({ actor: A.warden, x: 100 + (i % 2) * 100, y: 1420 + Math.floor(i / 2) * 100, hidden: true, name: `Road Warden ${i + 1}` }))
    ],
    lights: [
      { x: 834, y: 760, bright: 3, dim: 7, color: "#ff9a3c", anim: "torch" },   // bar room fire
      { x: 1500, y: 860, bright: 2, dim: 5, color: "#ff9a3c", anim: "torch" },  // kitchen hearth
      { x: 870, y: 1330, bright: 1, dim: 4, color: "#ffcf7a", anim: "torch" }   // lamp over the inn door
    ],
    notes: [
      { x: 470, y: 2900, page: 3, text: "Ferry" },
      { x: 2180, y: 760, page: 4, text: "Stables" },
      { x: 2070, y: 1490, page: 4, text: "Coach house" },
      { x: 960, y: 1040, page: 5, text: "Bar room" },
      { x: 1500, y: 1000, page: 7, text: "Kitchen" }
    ]
  });

  await buildScene({
    name: "Night of Blood 3: Upstairs", nav: "Upstairs", img: "hooded-man-upstairs.webp",
    w: 1900, h: 1300, dark: 0.4, page: 7,
    lights: [{ x: 930, y: 420, bright: 1, dim: 3, color: "#ffcf7a", anim: "torch" }],
    notes: [
      { x: 930, y: 300, page: 7, text: "Common room (locked in)" },
      { x: 300, y: 600, page: 7, text: "Bloody bedroom" },
      { x: 1470, y: 1000, page: 7, text: "Servants' quarters" }
    ]
  });

  await buildScene({
    name: "Night of Blood 4: Cellar and shrine", nav: "Cellar & shrine", img: "hooded-man-cellar-shrine.webp",
    w: 1300, h: 1700, dark: 0.85, page: 8,
    tokens: [
      { actor: A.wilhem, x: 330, y: 1230, hidden: true },
      { actor: A.horror, x: 900, y: 1230, hidden: true },
      { actor: A.blue, x: 1000, y: 1130, hidden: true, name: "Blue Horror 1" },
      { actor: A.blue, x: 1000, y: 1330, hidden: true, name: "Blue Horror 2" }
    ],
    lights: [
      { x: 480, y: 360, bright: 1, dim: 4, color: "#ffcf7a", anim: "torch" },
      { x: 900, y: 1230, bright: 2, dim: 6, color: "#d052ff", anim: "pulse" }
    ],
    notes: [
      { x: 645, y: 470, page: 8, text: "Loose slab" },
      { x: 900, y: 1100, page: 9, text: "Statue of Tzeentch" }
    ]
  });

  if (forest) await forest.view();
  ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Night of Blood setup" },
    content: "<ul>" + log.map(l => `<li>${l}</li>`).join("") + "</ul>" });
  ui.notifications.info("Night of Blood is set up. See the whispered chat message for details.");
})();
