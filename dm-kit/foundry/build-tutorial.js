// Tutorial setup v3 (2026-11-15): "A Bad Day in Brennerhof".
// Run as a Script macro while logged in as a GM. EVERY run deletes the old tutorial (scenes
// flagged world.tutorial, the tutorial journal, everything in Actors > Tutorial) and builds a
// fresh one: copies of Gundrik and Miri from their current real sheets, new NPCs, two new
// gridless maps (market by day, cellar by night) with walls and lights, an Item Piles shop,
// and the lesson journal. Never touches the real characters or anything else.
(async () => {
  const MAPS = "worlds/malus/maps/tutorial-v3/";
  const JOURNAL = "Tutorial: A Bad Day in Brennerhof";
  const S_MARKET = "Tutorial 1: Brennerhof market";
  const S_CELLAR = "Tutorial 2: The chandlery cellar";
  const PCS = [
    { real: "Gundrik", copy: "Gundrik (Tutorial)", market: [1080, 900], cellar: [360, 330] },
    { real: "Miri", copy: "Miri (Tutorial)", market: [1200, 900], cellar: [460, 330], bow: true, player: "Sable" }
  ];
  const log = [];
  const say = m => { log.push(m); console.log("[Tutorial]", m); };
  const folder = async (type, name) =>
    game.folders.find(f => f.type === type && f.name === name) ?? await Folder.create({ type, name, color: "#2f5a2f" });
  const actorFolder = await folder("Actor", "Tutorial");
  const sceneFolder = await folder("Scene", "Tutorial");
  const journalFolder = await folder("JournalEntry", "Tutorial");

  // ---------- 1. delete the old tutorial ----------
  const oldScenes = game.scenes.filter(s => s.getFlag("world", "tutorial"));
  const wasActive = oldScenes.some(s => s.active);
  for (const s of oldScenes) await s.delete();
  for (const j of game.journal.filter(j => j.folder?.id === journalFolder.id || j.name.startsWith("Tutorial:"))) await j.delete();
  const oldActors = game.actors.filter(a => a.folder?.id === actorFolder.id || a.getFlag("world", "tutorialCopy") || a.getFlag("world", "tutorialNPC"));
  if (oldActors.length) await Actor.deleteDocuments(oldActors.map(a => a.id));
  say(`Deleted the old tutorial: ${oldScenes.length} scenes, ${oldActors.length} actors, journal.`);

  const items = game.packs.get("wfrp4e-core.items");
  const iIdx = await items.getIndex();
  const item = async (name) => { const e = iIdx.find(x => x.name === name); return e ? (await items.getDocument(e._id)).toObject() : null; };

  // ---------- 2. fresh copies of the player characters ----------
  const copies = {};
  for (const pc of PCS) {
    const real = game.actors.find(a => a.type === "character" && a.name.startsWith(pc.real) && !a.getFlag("world", "tutorialCopy"));
    if (!real) { say(`WARNING: no character named ${pc.real}.`); continue; }
    const d = real.toObject();
    delete d._id;
    d.name = pc.copy; d.folder = actorFolder.id;
    d.prototypeToken.name = pc.copy; d.prototypeToken.actorLink = true;
    d.flags.world = { tutorialCopy: true, tutorialOf: real.id };
    d.system.details.experience.total += 100;                 // practice XP
    const player = pc.player && game.users.getName(pc.player);
    if (player) d.ownership = { ...d.ownership, [player.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER };
    const a = await Actor.create(d);
    // a tutorial purse: 1 Gold Crown extra, so the shop lesson can buy something
    const gc = a.items.find(i => i.type === "money" && i.name === "Gold Crown");
    if (gc) await gc.update({ "system.quantity.value": (gc.system.quantity.value ?? 0) + 1 });
    if (pc.bow && !a.items.some(i => i.type === "weapon" && /bow/i.test(i.name))) {
      const bow = await item("Bow"), arrow = await item("Arrow");
      bow.system.equipped = { value: true }; arrow.system.quantity = { value: 12 };
      const [b, ar] = await a.createEmbeddedDocuments("Item", [bow, arrow]);
      await b.update({ "system.currentAmmo.value": ar.id });   // loaded, or the bow says "no ammo"
    }
    copies[pc.real] = a;
    say(`Copied ${real.name} to "${pc.copy}" (+100 practice XP, +1 GC${pc.bow ? ", bow and 12 arrows" : ""}).`);
  }

  // ---------- 3. NPCs (Core bestiary bases, one linked actor per token) ----------
  const bestiary = game.packs.get("wfrp4e-core.actors");
  const bIdx = await bestiary.getIndex();
  const T = "modules/wfrp4e-core/tokens/";
  async function npc(name, base, token, art, bio, extra = []) {
    const src = (await bestiary.getDocument(bIdx.find(e => e.name === base)._id)).toObject();
    delete src._id;
    src.name = name; src.folder = actorFolder.id;
    src.prototypeToken.name = token; src.prototypeToken.actorLink = true;
    src.flags.world = { tutorialNPC: true };
    src.system.details.biography = { value: bio };
    if (art) { src.img = art; src.prototypeToken.texture.src = art; }
    const a = await Actor.create(src);
    const add = (await Promise.all(extra.map(item))).filter(Boolean);
    for (const i of add) if (i.type === "weapon" || i.type === "armour") i.system.equipped = { value: true };
    if (add.length) await a.createEmbeddedDocuments("Item", add);
    return a;
  }
  const hedda = await npc("Hedda Kraus (tutorial chandler)", "Human", "Hedda", T + "merchant.webp",
    "<p>Brennerhof's chandler: candles, rope, lamp oil, bandages. Sharp, widowed, counts twice. Calls everyone \"dearie\" and means nothing kind by it. Haggle 45. Wants: her cellar emptied of whatever is living down there, and her stolen lamp oil back.</p>");
  const agathe = await npc("Agathe Lenz (tutorial watchwoman)", "Human", "Agathe", T + "watchman.webp",
    "<p>Brennerhof's only watchwoman: tall, tired, a cudgel and a cold. Speaks in short sentences, hates paperwork. Wants: the cutpurse Nils Faber caught, without having to run. Perception 45, Melee 40.</p>");
  const nils = await npc("Nils Faber (tutorial cutpurse)", "Human", "Nils", T + "thief.webp",
    "<p>Skinny lad of seventeen, quick hands, quicker excuses. Charm 45, Athletics 45, Sleight of Hand 50, Move 4. Steals purses in the market and hides in Hedda's cellar through the old drain. Not a killer: yields once hurt or cornered.</p>");
  const bruno = await npc("Bruno Faber (tutorial thug)", "Human", "Bruno", T + "brigand.webp",
    "<p>Nils's big brother: thick neck, a shield and a club, guards the stash in the cellar. Melee 40, Strength 40, Toughness 40. Fights to scare, yields at half Wounds or if Nils is caught.</p>",
    ["Shield", "Leather Jack"]);
  const rat1 = await npc("Cellar Rat 1 (tutorial)", "Giant Rat", "Cellar Rat 1", null,
    "<p>Giant cellar rat: Bestial (flees at half Wounds or from fire), Infected, Size Small.</p>");
  const rat2 = await npc("Cellar Rat 2 (tutorial)", "Giant Rat", "Cellar Rat 2", null,
    "<p>Giant cellar rat: Bestial (flees at half Wounds or from fire), Infected, Size Small.</p>");
  say("Created NPCs Hedda, Agathe, Nils, Bruno and two Cellar Rats.");
  // three stable horses with Forgotten Adventures top-down token art, standing at their troughs
  const FAT = "assets/fa-free/tokens/";
  const horses = [];
  for (const [name, tok, art, rot, y] of [
    ["Bessie (tutorial horse)", "Bessie", "Riding_Horse_A1_Large_Scale200_Beast_01.webp", 90, 495],
    ["Old Grau (tutorial horse)", "Old Grau", "Draft_Horse_A1_Large_Scale200_Beast_01.webp", 270, 632],
    ["Kessel (tutorial horse)", "Kessel", "Mount_Riding_Horse_A2_Large_Scale200_Beast_01.webp", 90, 925]]) {
    const h = await npc(name, "Horse", tok, null, "<p>One of the Drowned Goose's stable horses. Skittish around rats.</p>");
    await h.update({ "prototypeToken.texture.src": FAT + art, "prototypeToken.texture.scaleX": 1.4, "prototypeToken.texture.scaleY": 1.4,
      "prototypeToken.ring.enabled": false, "prototypeToken.rotation": rot, "prototypeToken.lockRotation": false, "prototypeToken.disposition": 0 });
    horses.push({ actor: h, x: 2295, y });
  }

  // Hedda's stock (Item Piles merchant)
  const stock = [["Lantern", 1], ["Lamp Oil", 4], ["Candle", 6], ["Tinderbox", 2], ["Rope, 10 yards", 2],
    ["Bandage", 6], ["Healing Draught", 2], ["Healing Poultice", 2], ["Chalk", 5], ["Crowbar", 1], ["Arrow", 24]];
  const wares = [];
  for (const [n, q] of stock) { const i = await item(n); if (i) { i.system.quantity = { value: q }; wares.push(i); } }
  await hedda.createEmbeddedDocuments("Item", wares);

  // ---------- 4. journal ----------
  const P = (name, html) => ({ name, type: "text", text: { content: html, format: 1 } });
  const journal = await JournalEntry.create({ name: JOURNAL, folder: journalFolder.id, pages: [
    P("0. How this tutorial works", `
<p><b>A Bad Day in Brennerhof.</b> A market morning in a small Reikland village goes wrong: a cutpurse, a chase through the lanes, and something nasty in the chandler's cellar. Nothing here happens in the real campaign. You play <b>Gundrik (Tutorial)</b> and <b>Miri (Tutorial)</b>, fresh copies of the real sheets with 100 practice XP and an extra Gold Crown each, so you can roll, buy, bleed and spend Fortune, Fate and XP freely.</p>
<h3>To start</h3>
<ol><li>Open the scene <b>Tutorial 1: Brennerhof market</b> (Scenes tab, Tutorial folder).</li>
<li>Open the green <b>Talk to the DM: Tutorial</b> panel and pick who you play in <b>Playing as</b>.</li>
<li>Press <b>Begin</b>.</li></ol>
<h3>How to talk and roll</h3>
<ul><li><b>The panel is in character:</b> say what your character does there.</li>
<li><b>Foundry's normal chat is out of character:</b> table talk and rules questions. The tutor answers rules questions there.</li>
<li><b>Gold Roll buttons:</b> the tutor sets every test; click the gold button in the panel. Rolling the same skill from the sheet opens the dialog already filled in.</li>
<li><b>Token Action HUD:</b> click your token and a bar of skills, weapons and conditions appears above it. Handy for quick rolls.</li></ul>
<h3>The lessons</h3>
<ol><li>Your sheet and the Token Action HUD</li><li>Tests and difficulty (the crowd)</li><li>Opposed tests (Nils's excuse)</li><li>Shopping (Hedda's chandlery, Item Piles)</li><li>Fortune and Resolve</li><li>Chases (Pursuits)</li><li>Night, light and Night Vision (the cellar)</li><li>Extended tests (searching in the dark)</li><li>Combat with shields (Bruno)</li><li>Wounds, Bleeding and Criticals (the rats)</li><li>Fate, healing and experience</li></ol>
<p>The last page is a cheat sheet.</p>`),
    P("1. Your sheet and the Token Action HUD", `
<p>Open your character from <b>Actors > Tutorial</b>. Tabs: <b>Main, Skills, Talents, Combat, Effects, Trappings, Notes</b>.</p>
<ul><li><b>Characteristics</b> are percentages; the <b>Bonus</b> is the tens digit (Toughness 49 → TB 4).</li>
<li><b>Wounds</b> are hit points; <b>Move</b> ×2 = walk, ×4 = run, in yards.</li>
<li><b>Fortune/Fate</b> and <b>Resolve/Resilience</b> are second chances (lessons 5 and 11).</li>
<li><b>Skills:</b> characteristic + Advances. Basic skills anyone can try; Advanced ones need training.</li></ul>
<table><tr><th></th><th>Gundrik</th><th>Miri</th></tr>
<tr><td>Wounds / TB / Move</td><td>14 / 4 / 3</td><td>12 / 2 / 5</td></tr>
<tr><td>Fortune / Fate</td><td>2 / 2</td><td>1 / 1</td></tr>
<tr><td>Strong at</td><td>Endurance, Evaluate, Cool, Trade (Gemcutter)</td><td>Perception, Athletics, Dodge, Ranged (Bow)</td></tr>
<tr><td>Weak at</td><td>Agility, Fellowship</td><td>Toughness, Fellowship</td></tr></table>
<p><b>Token Action HUD:</b> click your token on the map. The bar above it lists characteristics, skills, weapons and conditions: click one to roll it. When the tutor has set a test, the gold button is still the easiest.</p>`),
    P("2. Tests and difficulty", `
<p>Roll d100 and get <b>equal to or under</b> the number. 01–05 always succeeds, 96–00 always fails.</p>
<p>The GM sets the <b>difficulty</b>: Very Easy +60 · Easy +40 · Average +20 · <b>Challenging +0</b> · Difficult −10 · Hard −20 · Very Hard −30.</p>
<p><b>Success Levels:</b> tens of the target − tens of the roll. More SL, better result; in combat SL adds damage.</p>
<p><b>Practice:</b> market day is loud and crowded. Someone is working the crowd with quick fingers. Make a <b>Perception</b> test (Average +20) to spot him: Gundrik 50, Miri 85.</p>`),
    P("3. Opposed tests", `
<p>When two people work against each other, <b>both roll</b> and the higher SL wins; a tie goes to the higher skill.</p>
<p>The tutor rolls for NPCs and shows the result; you roll your side with the gold button.</p>
<p><b>Practice:</b> the lad, Nils, swears blind he was only looking. His <b>Charm</b> against your <b>Intuition</b>: Gundrik 30, Miri 50. Win and you know he's lying.</p>`),
    P("4. Shopping (Item Piles)", `
<p><b>Hedda's chandlery</b> is a real shop. Double-click Hedda's token (or ask the tutor) and her shop window opens: prices, stock, and a <b>Buy</b> button that takes the coins from your sheet and puts the item in your Trappings.</p>
<p><b>Money:</b> 1 Gold Crown (GC) = 20 silver shillings (ss) = 240 brass pennies (bp). You each have an extra GC for this.</p>
<p><b>Haggling:</b> before you buy, you can haggle: an opposed <b>Haggle</b> test against Hedda (45). Win, and she knocks 10% off per SL you win by; the tutor sets her price for you.</p>
<p><b>Practice:</b> you'll want light for later (hint: a <b>Lantern</b> and <b>Lamp Oil</b>), and bandages never hurt.</p>`),
    P("5. Fortune and Resolve", `
<h3>Fortune (Gundrik 2, Miri 1)</h3>
<p>Spend 1 to <b>reroll</b> a failed test, add <b>+1 SL</b>, or pick when you act in a round. <b>Right-click the roll's chat card</b> and choose the option. Fortune refills to your Fate each session. The same menu offers a <i>Dark Deal</i>: reroll for +1 Corruption.</p>
<h3>Resolve (Gundrik 2, Miri 1)</h3>
<p>Spend 1 to shrug off fear for a round, ignore a Critical's penalties for a round, or remove one Condition.</p>`),
    P("6. Chases (Pursuits)", `
<p>When someone runs, WFRP uses a <b>pursuit</b>: each round everyone rolls Athletics (or Ride/Drive), and the results close or open the <b>Distance</b>. Faster characters get bonus SL. Reach 0 and the quarry is caught; open it past the escape distance and they're gone (in a village, 7).</p>
<p><b>In Foundry:</b> the GM types <code>/pursuit complex</code> in chat. A pursuit card appears: the quarry and pursuers are added from tokens, then each participant clicks their roll button on the card in turn. The card shows positions and obstacles (the hay cart, the pig pen) that need tests to get past.</p>
<p><b>Practice:</b> Nils snatches a purse and bolts for the lanes. Miri (Move 5) is quick; Gundrik (Move 3) is not, and the card makes his tests harder.</p>`),
    P("7. Night, light and Night Vision", `
<p>The chandlery cellar is dark. In Foundry you only see what your token can see: walls block sight, and darkness hides the rest.</p>
<ul><li><b>Night Vision</b> (Gundrik and Miri both have it): you see in low light as if it were brighter, so long as there's <i>some</i> light, and you ignore the usual penalties. In total darkness you still see nothing.</li>
<li><b>Light sources:</b> a lantern or candle lights the area around you (bought in lesson 4).</li>
<li>Darkness makes sight-based tests harder and melee attacks −20 if you can't see.</li></ul>
<p><b>Practice:</b> go down the cellar hatch behind the shop. Light the lantern if you bought one.</p>`),
    P("8. Extended tests", `
<p>Some jobs take time: roll the same test again and again, <b>adding up SL</b> until you reach a target. Each roll takes a set time. A running total below 0 means you botched it and start over.</p>
<p><b>Practice:</b> somewhere down here is Nils's stash, including Hedda's lamp oil. Search: <b>Perception</b>, Challenging, <b>4 SL in total</b>, a few minutes per roll. Two searchers can help each other (+10).</p>`),
    P("9. Combat with shields", `
<h3>A round</h3>
<p>Everyone acts in <b>Initiative</b> order (Miri 50, Gundrik 30). On your turn: <b>one Move and one Action</b>. Foundry's <b>combat tracker</b> shows the order and a banner tells you whose turn it is.</p>
<h3>Melee</h3>
<p>An attack is an <b>opposed test</b>: Melee against the defender's Melee (parry) or Dodge. More SL wins. <b>Damage</b> = weapon + SL − (TB + armour at the hit location).</p>
<h3>Advantage</h3>
<p>+1 for winning an opposed test, charging, or wounding someone; +10 per point to combat tests; lost entirely when you lose a test, take damage or gain a Condition.</p>
<h3>Shields (Up in Arms rules, on in Malus)</h3>
<p>Whenever you defend with <b>Melee</b> (not Dodge), a shield adds its <b>Shield rating</b> as extra armour wherever you're hit. A shield of rating 2 or more can also be used to block arrows you can see coming. It does nothing while you're Surprised. Bruno has one: shooting him from the front is hard work.</p>
<p><b>Practice:</b> Bruno Faber, Nils's big brother, blocks the way with shield and club.</p>`),
    P("10. Wounds, Bleeding and Criticals", `
<p><b>Up in Arms injury rules are on in Malus:</b></p>
<ul><li>A successful attack that rolls a <b>double</b> is a <b>Critical</b>, even if you still have Wounds left: roll a hit location and the critical table.</li>
<li>At <b>0 Wounds</b>, <b>every</b> hit is a Critical, +10 on the crit roll for every Wound beyond 0.</li>
<li><b>Bleeding:</b> lose 1 Wound a round, ignoring armour. An Average Heal test, or a bandage, stops it.</li>
<li><b>Death:</b> Unconscious at 0 Wounds with more Critical Wounds than your Toughness Bonus = dead at the end of the round unless one is treated.</li></ul>
<p><b>Conditions</b> (Prone, Stunned, Bleeding, Fatigued, Broken...) show on your token. Spend Resolve to remove one.</p>
<p><b>Practice:</b> two giant rats come out of the broken drain. They're <b>Infected</b>: a bite that wounds you means an Endurance test or the wound festers.</p>`),
    P("11. Fate, healing and experience", `
<h3>Fate (Gundrik 2, Miri 1)</h3>
<p>Spending Fate is <b>permanent</b>: <b>Die Another Day</b> (you survive but are out of the scene) or <b>How Did That Miss?</b> (one attack or accident doesn't hurt you). <b>Resilience</b> is the same for body and mind.</p>
<h3>Healing</h3>
<p>After a night's sleep: Average Endurance, heal TB + SL. Bandages, healing draughts, the Heal skill and prayers speed it up.</p>
<h3>Experience</h3>
<p>XP comes at the end of a session. Raise a skill's <b>Advances</b> on the Skills tab and confirm: the first 5 skill advances cost 10 XP each, characteristics 25. You each have 100 practice XP.</p>`),
    P("12. Cheat sheet", `
<ul>
<li><b>Test:</b> d100 ≤ target; click the gold Roll button. <b>Difficulty</b> +60/+40/+20/<b>+0</b>/−10/−20/−30.</li>
<li><b>SL</b> = tens of target − tens of roll. <b>Opposed:</b> higher SL wins. <b>Extended:</b> add SL to a target. <b>Help:</b> +10.</li>
<li><b>Fortune:</b> right-click the chat card. <b>Resolve:</b> remove a Condition. <b>Fate:</b> permanent, survive death.</li>
<li><b>Round:</b> one Move + one Action. <b>Melee</b> opposed; <b>ranged</b> not opposed (Short range +20).</li>
<li><b>Damage</b> = weapon + SL − (TB + armour), min 1. Doubles on a hit = Critical. At 0 Wounds every hit is a Critical.</li>
<li><b>Advantage:</b> +10 per point; lose all when you lose, get hurt or get a Condition.</li>
<li><b>Chat</b> = out of character and rules questions. <b>Panel</b> = in character.</li>
<li><b>Money:</b> 1 GC = 20 ss = 240 bp.</li>
</ul>`)
  ]});
  const page = n => journal.pages.find(p => p.name.startsWith(n + "."))?.id ?? null;
  say(`Created journal "${JOURNAL}".`);

  // ---------- 5. scenes ----------
  const wallData = await (await fetch(MAPS + "walls.json?" + Date.now())).json();
  // Maps are built from Foundry's own Drawings and icon Tiles (tutorial-dress.js), not images.
  eval(await (await fetch(MAPS + "map-kit.js?" + Date.now())).text());          // labels and pins (MAP-CONVENTIONS.md)
  eval(await (await fetch(MAPS + "tutorial-dress.js?" + Date.now())).text());
  async function buildScene({ name, dress, w, h, dark, walls, tokens, lights, notes, navName, pageNo }) {
    const scene = await Scene.create({
      name, folder: sceneFolder.id, navigation: false, navName,
      width: w, height: h, padding: 0, backgroundColor: "#111111",
      levels: [{ name: "Ground" }],
      grid: { type: 0, size: 100, distance: 2, units: "yd" },
      tokenVision: true, fog: { exploration: true },
      environment: { darknessLevel: dark, globalLight: { enabled: dark < 0.5 } },
      journal: journal.id, journalEntryPage: page(pageNo),
      flags: { world: { tutorial: true } }
    });
    if (!scene.levels?.contents?.[0]) await scene.createEmbeddedDocuments("Level", [{ name: "Ground" }]);
    await window.malusDressTutorial(scene, dress);
    const levelId = scene.initialLevel?.id ?? scene.levels?.contents?.[0]?.id;
    const L = o => (levelId ? { ...o, level: levelId } : o);
    await scene.createEmbeddedDocuments("Wall", walls.map(([x1, y1, x2, y2, kind]) => L({
      c: [x1, y1, x2, y2],
      door: kind === "door" ? CONST.WALL_DOOR_TYPES.DOOR : CONST.WALL_DOOR_TYPES.NONE,
      sight: kind === "window" ? CONST.WALL_SENSE_TYPES.PROXIMITY : CONST.WALL_SENSE_TYPES.NORMAL,
      light: kind === "window" ? CONST.WALL_SENSE_TYPES.PROXIMITY : CONST.WALL_SENSE_TYPES.NORMAL,
      ...(kind === "window" ? { threshold: { sight: 0, light: 0, attenuation: false }, move: CONST.WALL_SENSE_TYPES.NORMAL } : {})
    })));
    const toks = [];
    for (const t of tokens) {
      if (!t.actor) continue;
      const half = 50 * (t.actor.prototypeToken.width || 1);   // tokens are placed by their top-left corner
      const o = (await t.actor.getTokenDocument({ x: t.x - half, y: t.y - half, hidden: !!t.hidden })).toObject();
      toks.push(L(o));
    }
    await scene.createEmbeddedDocuments("Token", toks);
    if (lights?.length) await scene.createEmbeddedDocuments("AmbientLight", lights.map(l => L({
      x: l.x, y: l.y, config: { bright: l.bright, dim: l.dim, color: l.color, alpha: 0.45, animation: { type: l.anim ?? "torch", speed: 3, intensity: 3 } }
    })));
    // map pins sit on the door threshold of the feature they belong to (map-kit.js), never at loose coordinates
    const feats = window.malusTutorialFeatures?.[dress] ?? {};
    if (notes?.length) await scene.createEmbeddedDocuments("Note", notes.filter(([f]) => feats[f]).map(([f, p, text, icon]) =>
      L(window.malusMapKit.pin(feats[f].rect, feats[f].door, { entryId: journal.id, pageId: page(p), text, icon }))));
    try { const t = await scene.createThumbnail(); await scene.update({ thumb: t.thumb }); } catch (e) {}
    return scene;
  }

  const pcTok = (where) => PCS.filter(p => copies[p.real]).map(p => ({ actor: copies[p.real], x: p[where][0], y: p[where][1] }));
  const market = await buildScene({
    name: S_MARKET, navName: "Brennerhof", dress: "market", w: 2400, h: 1600, dark: 0, pageNo: 0,
    walls: wallData.market,
    tokens: [...pcTok("market"),
      { actor: hedda, x: 1410, y: 140 },   // Hedda stands behind her counter, inside the chandlery
      { actor: agathe, x: 440, y: 770 }, { actor: nils, x: 1640, y: 960 }, ...horses],
    notes: [["Market stalls", 2, "1. The crowd", "eye"], ["Hedda's Chandlery", 4, "2. Shop", "item-bag"],
      ["The well", 3, "3. Opposed tests", "mystery-man"], ["The lanes", 6, "4. Chase", "wingfoot"],
      ["Cellar hatch", 7, "5. Cellar", "door-exit"]]
  });
  const cellar = await buildScene({
    name: S_CELLAR, navName: "Cellar", dress: "cellar", w: 1800, h: 1300, dark: 0.95, pageNo: 7,
    walls: wallData.cellar,
    tokens: [...pcTok("cellar").map(t => ({ ...t, hidden: false })),
      { actor: nils, x: 420, y: 1040, hidden: true }, { actor: bruno, x: 1120, y: 760, hidden: true },
      { actor: rat1, x: 1520, y: 900, hidden: true }, { actor: rat2, x: 1600, y: 980, hidden: true }],
    lights: [{ x: 1120, y: 920, bright: 0, dim: 3, color: "#4a6a8a", anim: "fog" }],   // a faint glow from the drain grate
    notes: [["Stairs up", 7, "Stairs up", "door-exit"], ["Store room", 8, "Search", "chest"],
      ["Old drain room", 9, "Fight", "combat"], ["Rat-run", 10, "Rats", "hazard"]]
  });
  // Nils appears in both scenes: one actor, so the cutpurse is the same person.
  // Hedda is a merchant (Item Piles): her market token opens a shop window
  try {
    const tok = market.tokens.find(t => t.actorId === hedda.id);
    await game.itempiles.API.turnTokensIntoItemPiles([tok], { pileSettings: { type: "merchant", infiniteQuantity: false, displayFreeMerchantItems: false, closed: false } });
    say("Hedda's token is an Item Piles merchant.");
  } catch (e) { say("WARNING: Item Piles merchant setup failed: " + e.message); }
  if (wasActive) await market.activate();
  say(`Built scenes "${S_MARKET}" and "${S_CELLAR}" (gridless, 2 yd per 100 px, walls, vision).`);

  say("IDS " + JSON.stringify({ market: market.id, cellar: cellar.id, journal: journal.id,
    ...Object.fromEntries(Object.entries(copies).map(([k, a]) => [k, a.id])) }));
  ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "Tutorial setup" }, content: "<ul>" + log.map(l => `<li>${l}</li>`).join("") + "</ul>" });
  ui.notifications.info("The Brennerhof tutorial has been built.");
  window._tutorialLog = log;
})();
