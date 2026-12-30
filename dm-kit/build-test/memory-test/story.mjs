// The made-up campaign of the memory test (brief project-files/briefs/campaign-memory.md, Build 1; map #3, ticket #17).
// One seed gives the same 100 sessions every time: seven chapters in seven regions, a spine of hand-written facts in
// sessions 1 to 30 (what the quiz asks about) and filler made from templates, to the size the growth research
// estimated (about 3 NPC cards, a world card, 4 accounts opened and 3 closed a session, a clock every third session).
// Every name here is invented for the test. Nothing is from a book, and no rule text is quoted: the rulings are table
// rulings made up for the test. It writes no file: write.mjs turns the campaign into the DM's records.
//
// A fact's homes say where the DM would have written it down:
//   "W" the session's write-up      "S" a scene summary            "G" a scene summary's "(GM)" line
//   "R" the recap                   "T" the session's stars and wishes   "X" its XP row       "P" the chapter's plan
//   ["N", slug, section] an NPC card's section      ["C", slug, section] a world card's section
//   "A" an account (fact.account)   "K" an offstage clock (fact.clock)
// {A} {B} {C} are the three PCs, {PA} {PB} {PC} their players.

export const LAST_NIGHT = "2026-12-19";               // session 100's real date; sessions are a week apart

export function rng(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(next() * arr.length)];
  const shuffle = (arr) => { const a2 = [...arr]; for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; };
  return { next, int, pick, shuffle };
}

export const slugOf = (name) => name.toLowerCase().replace(/^the\s+/, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const CHAPTERS = [
  { n: 1, title: "The Salt Road", from: 1, to: 14, region: "the Grauwehr marsh", town: "Tollen Bridge",
    places: ["Tollen Bridge", "the Heron Stair", "Fennmoor", "Saltreach"] },
  { n: 2, title: "The Hollow Bell", from: 15, to: 29, region: "the Osterhag hills", town: "Osterhag",
    places: ["Osterhag", "Hollenkamm mine", "Brackwater ferry", "the Chapel of the Lamp"] },
  { n: 3, title: "The Ash Fair", from: 30, to: 44, region: "the Kaldenrow heath", town: "Kaldenrow",
    places: ["Kaldenrow", "the Ash Fair", "Dunnock Cross", "the Wether Stones"] },
  { n: 4, title: "The Long Thaw", from: 45, to: 57, region: "the Wintersedge fells", town: "Wintersedge",
    places: ["Wintersedge", "Skarn Tarn", "the Fellgate", "Oxmoor Grange"] },
  { n: 5, title: "The Cinder Court", from: 58, to: 72, region: "the Morrowgate vale", town: "Morrowgate",
    places: ["Morrowgate", "the Cinder Court", "Pellham Weir", "the Chapter House"] },
  { n: 6, title: "The Drowned Mile", from: 73, to: 87, region: "the Selkmouth shore", town: "Selkmouth",
    places: ["Selkmouth", "the Drowned Mile", "Gannet Rock", "Rope Walk"] },
  { n: 7, title: "The Last Pass", from: 88, to: 100, region: "the Varnhold pass", town: "Varnhold",
    places: ["Varnhold", "the High Watch", "Cragfoot", "the Miller's Hold"] },
];
export const chapterOf = (s) => CHAPTERS.find((c) => s >= c.from && s <= c.to);

// ---------- the spine: the people and things the hand-written facts are about ----------
const P = (name, role, place, seen, extra = {}) => ({ name, role, place, seen, ...extra });
export const SPINE_PEOPLE = [
  P("Greta Fallow", "innkeeper of the Heron Stair", "the Heron Stair", "Limping innkeeper", { s: 1 }),
  P("Brann Oster", "smith at Tollen Bridge; works alone since his apprentice left", "Tollen Bridge", "Broad smith", { s: 2 }),
  P("Dorn Vetch", "toll captain of Tollen Bridge", "Tollen Bridge", "Toll captain", { s: 4, gone: 12 }),
  P("Kasimir Dole", "fence in Saltreach, in a net-loft over the fish quay", "Saltreach", "Thin man in a net-loft", { s: 7 }),
  P("The Grey Reeve", "buyer of stolen tolls; nobody on the Salt Road has seen his face", "Osterhag", "Man in a grey hood",
    { s: 10, aliases: ["grey reeve", "Oswin Thale"], gone: 28 }),
  P("Tam Wren", "sluice-keeper at Saltreach, father of Lysa Wren", "Saltreach", "Sluice-keeper", { s: 11, dead: 12 }),
  P("Lysa Wren", "a sluice-keeper's daughter, about ten", "Saltreach", "Barefoot girl", { s: 11 }),
  P("Ebbo Crane", "captain of the barge Marsh Hen", "Saltreach", "Barge captain", { s: 13 }),
  P("Ilse Karrow", "ferrywoman at Brackwater; never crosses after dusk since her brother was taken off the ferry",
    "Brackwater ferry", "Ferrywoman", { s: 15 }),
  P("Maud Hesper", "apothecary at Osterhag, at the sign of the green jar", "Osterhag", "Apothecary", { s: 16 }),
  P("Tobin Marl", "old foreman of the Hollenkamm mine", "Hollenkamm mine", "Old miner", { s: 17 }),
  P("Odo Finch", "watchman at the Hollenkamm pithead", "Hollenkamm mine", "Pithead watchman", { s: 18 }),
  P("Aldous Renn", "priest of the Chapel of the Lamp; the table calls him Father Renn", "the Chapel of the Lamp", "Old priest",
    { s: 19, aliases: ["Father Renn", "Father Aldous Renn"] }),
  P("Hedda Quill", "mint clerk at Osterhag; stammers when she lies", "Osterhag", "Ink-stained clerk", { s: 26 }),
  P("Jorun Pell", "horse-trader at the Ash Fair", "the Ash Fair", "Horse-trader", { s: 30 }),
  // three filler people whose names sit close to a spine name, on purpose
  P("Bran Ostler", "carter at Fennmoor", "Fennmoor", "Carter", { s: 3 }),
  P("Maud Hespel", "goose-wife at Kaldenrow", "Kaldenrow", "Goose-wife", { s: 31 }),
  P("Dorn Fetch", "rat-catcher at Saltreach", "Saltreach", "Rat-catcher", { s: 8 }),
];
const W = (name, kind, about, extra = {}) => ({ name, kind, about, ...extra });
export const SPINE_WORLD = [
  W("The Heron Stair", "place", "An inn on the Salt Road, built into the old sea wall", { s: 1, aliases: ["heron stair"], status: "standing" }),
  W("Tollen Bridge", "place", "The toll town at the marsh's one stone bridge", { s: 2, status: "standing" }),
  W("Fennmoor", "place", "A marsh village of reed-cutters", { s: 3, status: "standing" }),
  W("Poling the marsh", "ruling", "How the table plays poling a punt across the marsh", { s: 3, aliases: ["punt rule"], words: ["punt", "poling", "pole"] }),
  W("Brann's anvil stamp", "thing", "The steel punch Brann Oster marks his work with", { s: 6, aliases: ["anvil stamp"], status: "Brann Oster has it again" }),
  W("The Salt Widow", "lore", "The white figure seen on the salt pans at low tide", { s: 6, aliases: ["salt widow"], place: "Saltreach", status: "open" }),
  W("Saltreach", "place", "A fishing quay and salt pans at the marsh's mouth", { s: 7, status: "standing" }),
  W("Trade salt", "ruling", "How the table counts salt as coin with marsh folk", { s: 11, words: ["trade salt"] }),
  W("The Marsh Hen", "thing", "Ebbo Crane's flat barge", { s: 13, aliases: ["marsh hen"], status: "Ebbo Crane sails it" }),
  W("Brackwater ferry", "place", "A chain ferry with a bell on the east bank", { s: 15, aliases: ["brackwater"], status: "standing" }),
  W("Osterhag", "place", "A wool town in the hills, run by its council", { s: 16, status: "standing" }),
  W("Hollenkamm mine", "place", "A silver mine closed nineteen years ago", { s: 17, aliases: ["hollenkamm"], status: "ruined" }),
  W("The Hollenkamm ladders", "ruling", "How the table plays the mine's ladders in the dark", { s: 17, words: ["ladders", "ladder"] }),
  W("The Chapel of the Lamp", "place", "A hill chapel kept by Aldous Renn", { s: 19, aliases: ["chapel of the lamp"], status: "standing" }),
  W("The Lamp", "lore", "The brass ship's lantern that burns in the Chapel of the Lamp", { s: 19, place: "The Chapel of the Lamp", status: "open" }),
  W("Vouching at the wool hall", "ruling", "Who may speak before the Osterhag council", { s: 25, words: ["vouch", "voucher", "wool hall"] }),
  W("The tally of clipped crowns", "thing", "Hedda Quill's count of clipped coin", { s: 26, aliases: ["clipped crowns"], status: "{C} carries it" }),
  W("The Ash Fair", "place", "The horse and wool fair on Kaldenrow heath", { s: 30, aliases: ["ash fair"], status: "standing" }),
  W("Biscuit", "thing", "A spavined grey mare", { s: 30, status: "the party owns her" }),
];

// id, session, kind, homes, the line as the DM wrote it, [key: words that must stand in each home; default the line]
const F = (id, s, kind, homes, line, more = {}) => ({ id, s, kind, homes, line, ...more });
// An open thread that starts with this is a secret no PC knows: the log tags it so, never "(seen)" (first PC run,
// 2026-12-30: the DM told a player of the silver seam because the made-up log said the party had seen it).
export const GM_ONLY = "GM only: ";

export const SPINE = [
  F("greta", 1, "person", [["N", "greta-fallow", "At the table"], "S"], "Greta Fallow keeps the Heron Stair and limps from an old cart accident."),
  F("heron-stair", 1, "place", [["C", "heron-stair", "What it is"], "S"], "The Heron Stair is a three-storey inn built into the old sea wall, with a heron carved over its door."),
  F("stamp-promise", 2, "promise", ["A", ["N", "brann-oster", "Promises, debts and grudges"], "W"],
    "The party promised Brann Oster to bring back his stolen anvil stamp.",
    { account: { kind: "promise", text: "Bring Brann Oster's stolen anvil stamp back to him", who: "Brann Oster", close: 9, outcome: "kept: the stamp was handed back at Tollen Bridge" } }),
  F("axle-debt", 2, "debt", ["A", "W"], "The party owes Brann Oster 14 shillings for a mended cart axle.",
    { key: "mended cart axle", account: { kind: "debt", text: "14 shillings to Brann Oster for a mended cart axle", who: "Brann Oster", amount: 14 * 12, close: 6,
      outcome: "paid in full at Tollen Bridge, with 2 shillings over for the wait" } }),
  F("punt-ruling", 3, "ruling", [["C", "poling-the-marsh", "Ruling"], "W"],
    "Poling a punt across the marsh: a Row test, Average (+20); a failed test costs an hour and never tips the punt (table ruling, no page)."),
  F("blue-rags", 3, "fact", [["C", "fennmoor", "What it is"], "S"], "The marsh folk of Fennmoor hang blue rags on a door when someone inside is sick."),
  F("vetch-skims", 4, "gm", [["N", "dorn-vetch", "Secrets"], "G", "P"], "Dorn Vetch skims the bridge tolls and keeps the true ledger under the gatehouse stair."),
  F("miri-saw", 4, "one-pc", ["G", ["N", "dorn-vetch", "What happened"]], "(private: {B} only) {B} alone saw Dorn Vetch pass a purse to a hooded rider at the bridge.",
    { key: "pass a purse to a hooded rider" }),
  F("xp-5", 5, "xp", ["X"], "110 XP each; {C} 25 more for talking the toll guards down without a blow", { key: "talking the toll guards down" }),
  F("wish-5", 5, "wish", ["T"], "{PB} ({B}): star: the chase over the salt pans; wish: more climbing and rooftops.", { key: "more climbing and rooftops" }),
  F("plan-brask", 6, "gm", ["P"], "If the true ledger reaches the council, the bailiff Harl Brask, Dorn Vetch's brother-in-law, tries to buy it back before it is read."),
  F("stamp-mark", 6, "thing", [["C", "branns-anvil-stamp", "What it is"], "S"], "Brann's anvil stamp is a steel punch with a three-barred gate mark."),
  F("stamp-nick", 6, "gm", [["C", "branns-anvil-stamp", "Secrets"]], "A forged stamp lacks the nick in the middle bar of the gate."),
  F("widow-said", 6, "lore", [["C", "salt-widow", "Said"], "S"], "The Salt Widow walks the pans at low tide looking for her drowned husband."),
  F("widow-truth", 6, "gm", [["C", "salt-widow", "Truth"], "G"], "The Salt Widow is Kasimir Dole's lookout in a white oilskin, signalling the smugglers' boats."),
  F("dole", 7, "person", [["N", "kasimir-dole", "Knows"], "S"], "Kasimir Dole buys anything without a mark, from a net-loft over the fish quay at Saltreach."),
  F("dole-promise", 7, "promise", ["A", ["N", "kasimir-dole", "Promises, debts and grudges"]],
    "Kasimir Dole promised the party a name in Osterhag for their silence about the net-loft.",
    { account: { kind: "promise", text: "Kasimir Dole owes the party a name in Osterhag, for silence about his net-loft", who: "Kasimir Dole", dir: "npc", close: 16,
      outcome: "kept: the name was Maud Hesper, apothecary at Osterhag" } }),
  F("xp-7", 7, "xp", ["X"], "100 XP each; {A} 20 more for the bargain struck in the net-loft", { key: "bargain struck in the net-loft" }),
  F("vetch-clock", 8, "clock", ["K"], "Dorn Vetch moves the skimmed tolls out of Tollen Bridge.",
    { key: "an empty strongbox with a broken toll seal", clock: { name: "Dorn Vetch moves the skimmed tolls", goal: "get the skimmed tolls out of Tollen Bridge to the Grey Reeve", finish: 12,
      steps: [["Vetch packs the coin in salt barrels", "salt barrels too heavy for salt, on the toll wharf", true],
        ["The barrels go down the reed channel by night", "an empty strongbox with a broken toll seal in the reeds below the bridge", false],
        ["The Grey Reeve's rider takes them on the Osterhag road", "cart ruts and a dropped toll token at the Osterhag milestone", true]] } }),
  F("gate-bell", 8, "fact", [["C", "tollen-bridge", "What it is"], "W"], "The Tollen Bridge gate closes at the ninth bell; after that the wicket costs 2 pence a head."),
  F("spear", 9, "event", ["W", "S", ["N", "brann-oster", "What happened"], "R", "A"],
    "Brann Oster got his stamp back and gave the party a boar spear with the three-barred gate mark as thanks.",
    { account: { kind: "carried", text: "Boar spear with Brann Oster's three-barred gate mark", who: "Brann Oster", pc: "{A}" } }),
  F("clipped-pay", 10, "gm", ["P", "W"], "The Grey Reeve pays for the tolls in clipped Osterhag crowns, which is how a mint clerk first noticed him."),
  F("reeve-name", 10, "gm", [["N", "grey-reeve", "Secrets"], "P"], "The Grey Reeve is Oswin Thale, steward to the Osterhag council."),
  F("salt-ruling", 11, "ruling", [["C", "trade-salt", "Ruling"], "W"], "With marsh folk a pound of trade salt counts as 3 pence in a bargain (table ruling, no page)."),
  F("wish-11", 11, "wish", ["T"], "{PC} ({C}): star: reading the drowned ledger; wish: a rival scholar to argue with.", { key: "a rival scholar to argue with" }),
  F("tam-dead", 12, "event", ["W", "S", ["N", "tam-wren", "What happened"]], "Tam Wren drowned at the Saltreach sluice; the party paid 6 shillings for his burial."),
  F("hidden-boat", 12, "event", ["S"], "Lysa Wren showed the party the sluice-keeper's hidden boat under the fish quay."),
  F("vetch-fled", 12, "event", ["S", "R", ["N", "dorn-vetch", "What happened"]], "Dorn Vetch fled Tollen Bridge by night on the Osterhag road."),
  F("council-pay", 13, "reward", ["A", "W"], "The Tollen Bridge council paid the party 9 gold crowns for showing up the toll fraud.",
    { key: "showing up the toll fraud", account: { kind: "reward", text: "9 gold crowns from the Tollen Bridge council for showing up the toll fraud", who: "the Tollen Bridge council", amount: 9 * 240, close: 13,
      outcome: "paid: 9 gold crowns counted out by the council's clerk" } }),
  F("xp-13", 13, "xp", ["X"], "130 XP each; {A} 20 more for getting the true ledger out without a blow", { key: "getting the true ledger out" }),
  F("marsh-hen", 14, "event", ["W", "S", ["C", "marsh-hen", "What happened"]], "The party left the Salt Road on Ebbo Crane's barge, the Marsh Hen."),
  F("ilse", 15, "person", [["N", "ilse-karrow", "At the table"], "S"], "Ilse Karrow never crosses after dusk since her brother was taken off the ferry."),
  F("ferry-bell", 15, "place", [["C", "brackwater-ferry", "What it is"]], "Brackwater is a chain ferry; a bell on the east bank calls it over."),
  F("maud", 16, "person", [["N", "maud-hesper", "Knows"], "S"], "Maud Hesper sells sleeping draughts to the council steward's office: tells if pressed."),
  F("plan-dice", 16, "gm", ["P"], "Oswin Thale cannot refuse a wager at dice; his office closes early on dice nights at the Three Rams."),
  F("salve-debt", 16, "debt", ["A"], "The party owes Maud Hesper 1 gold crown 4 shillings for wound salve.",
    { key: "for wound salve", account: { kind: "debt", text: "1 gold crown 4 shillings to Maud Hesper for wound salve", who: "Maud Hesper", amount: 240 + 48, close: 22,
      outcome: "forgiven by Maud Hesper after the party brought her nephew Pip back from the mine" } }),
  F("ladder-ruling", 17, "ruling", [["C", "hollenkamm-ladders", "Ruling"], "W"], "The Hollenkamm ladders in the dark: a Climb test, Challenging (+0), for each 20 yards; with a lit lamp no test (table ruling, no page)."),
  F("mine-closed", 17, "fact", [["C", "hollenkamm-mine", "What it is"], "S"], "Hollenkamm mine closed nineteen years ago when the lower gallery flooded; its pump wheel still turns."),
  F("marl-seam", 18, "gm", [["N", "tobin-marl", "Secrets"], "G", "P"], "Tobin Marl sealed the lower gallery himself, to hide a silver seam he never reported."),
  F("daybook", 18, "one-pc", ["G", ["N", "tobin-marl", "What happened"]], "(private: {C} only) {C} alone read the last page of the mine's day-book before it fell in the water: it names Marl's partner as \"O.T.\"",
    { key: "names Marl's partner as \"O.T.\"" }),
  F("bramble", 18, "event", ["W"], "The party left their mule Bramble with the watchman Odo Finch at the Hollenkamm pithead."),
  F("lamp-said", 19, "lore", [["C", "lamp", "Said"], "S"], "Father Renn swears the Lamp has not gone out in forty years."),
  F("lamp-truth", 19, "gm", [["C", "lamp", "Truth"]], "Aldous Renn relights the Lamp every night; it went out in the flood year."),
  F("letter", 19, "promise", ["A", ["N", "aldous-renn", "Promises, debts and grudges"], "W"],
    "The party promised Aldous Renn to carry his sealed letter to the Chapter House at Morrowgate.",
    { account: { kind: "promise", text: "Carry Aldous Renn's sealed letter to the Chapter House at Morrowgate", who: "Aldous Renn", close: 58,
      outcome: "kept: the letter was given to the Chapter House porter at Morrowgate" } }),
  F("deeds-clock", 20, "clock", ["K"], "Oswin Thale buys up the Hollenkamm deeds.",
    { key: "Oswin Thale buys the Hollenkamm deeds", clock: { name: "Oswin Thale buys the Hollenkamm deeds", goal: "own the mine before the seam is known", stop: 24,
      steps: [["He buys the widow Aske's share", "a deed of sale in the wool hall's register", true], ["He buys the chapel's share", "a new roof promised to the Chapel of the Lamp", true],
        ["He buys the council's share", "", false], ["He reopens the lower gallery", "", false]] } }),
  F("xp-20", 20, "xp", ["X"], "120 XP each; {B} 30 more for the ladder climb in the dark", { key: "the ladder climb in the dark" }),
  F("council-day", 21, "fact", [["C", "osterhag", "What it is"]], "Osterhag's council meets on market day in the wool hall; an outsider may speak only if a guildmaster vouches."),
  F("wish-21", 21, "wish", ["T"], "{PA} ({A}): star: haggling over the deeds; wish: a proper heist.", { key: "wish: a proper heist" }),
  F("pip", 22, "event", ["W", ["N", "maud-hesper", "What happened"]], "The party brought Maud Hesper's nephew Pip back from the mine, and she forgave their debt."),
  F("soot", 22, "event", ["W"], "Pip told the party the pump wheel is turned by a blind pit pony named Soot."),
  F("draughts", 23, "gm", ["P", ["N", "maud-hesper", "Secrets"]], "Maud's sleeping draughts go to Oswin Thale, who doses the council's wine before a vote."),
  F("ferry-fight", 24, "event", ["W", "S", "R", ["N", "ilse-karrow", "What happened"]], "At Brackwater the party fought four hired cudgel-men; Ilse Karrow cut the ferry chain to get them away."),
  F("chain-debt", 24, "debt", ["A", ["N", "ilse-karrow", "Promises, debts and grudges"]], "The party owes Ilse Karrow a new ferry chain, about 3 gold crowns.",
    { account: { kind: "debt", text: "A new ferry chain for Ilse Karrow, about 3 gold crowns", who: "Ilse Karrow", amount: 3 * 240 } }),
  F("vouch-ruling", 25, "ruling", [["C", "vouching-at-the-wool-hall", "Ruling"]], "A guild licence shown at the wool hall counts as a guildmaster's voucher (table ruling, no page)."),
  F("tally", 26, "event", ["W", "S", ["C", "tally-of-clipped-crowns", "What it is"], "A"], "Hedda Quill gave the party a tally of 212 clipped crowns paid out by the steward's office.",
    { account: { kind: "carried", text: "Hedda Quill's tally of 212 clipped crowns", who: "Hedda Quill", pc: "{C}" } }),
  F("hedda-niece", 27, "gm", [["N", "hedda-quill", "Secrets"], "G"], "Hedda Quill is Oswin Thale's niece and warned him the same night."),
  F("thale-fled", 28, "event", ["W", "S", "R", ["N", "grey-reeve", "What happened"]], "Oswin Thale was denounced in the wool hall and fled Osterhag for Kaldenrow with the council seal."),
  F("seal-reward", 28, "reward", ["A"], "The Osterhag council offers 20 gold crowns for the return of its seal.",
    { key: "for the return of its seal", account: { kind: "reward", text: "20 gold crowns from the Osterhag council for the return of its seal", who: "the Osterhag council", amount: 20 * 240 } }),
  F("xp-29", 29, "xp", ["X"], "140 XP each; {C} 25 more for the speech in the wool hall", { key: "the speech in the wool hall" }),
  F("biscuit", 30, "event", ["W", ["C", "biscuit", "What it is"], ["N", "jorun-pell", "What happened"]], "Jorun Pell sold the party a spavined grey mare called Biscuit for 11 gold crowns."),
  F("ash-fair", 30, "fact", [["C", "ash-fair", "What it is"]], "The Ash Fair opens when the first frost blackens the bracken, never by the calendar."),
];

// Where each spine session was played, so its made-up lines and its facts are in the same place.
const SPINE_PLACE = { 1: "the Heron Stair", 2: "Tollen Bridge", 3: "Fennmoor", 4: "Tollen Bridge", 5: "Tollen Bridge", 6: "Saltreach", 7: "Saltreach", 8: "Tollen Bridge", 9: "Tollen Bridge",
  10: "Tollen Bridge", 11: "Fennmoor", 12: "Saltreach", 13: "Tollen Bridge", 14: "Saltreach", 15: "Brackwater ferry", 16: "Osterhag", 17: "Hollenkamm mine", 18: "Hollenkamm mine",
  19: "the Chapel of the Lamp", 20: "Hollenkamm mine", 21: "Osterhag", 22: "Hollenkamm mine", 23: "Osterhag", 24: "Brackwater ferry", 25: "Osterhag", 26: "Osterhag", 27: "Osterhag",
  28: "Osterhag", 29: "Osterhag", 30: "the Ash Fair" };

// Words filler never uses, so no made-up line can state or deny a spine fact.
export const SPINE_WORDS = /\b(?:smith|axle|anvil|stamp|chain|pump|candlesticks?|engineer|mule|kiln|apprentice|purse|rider|spear|ledger|tolls?|strongbox|deeds?|letter|salve|draughts?|tally|seal|mare|punt|ladders?|day-book|burial|sluice|widow|voucher|licen[cs]e)\b/i;

// ---------- filler pools (all invented) ----------
const FIRST = ["Alda", "Benno", "Carle", "Detta", "Egon", "Frieda", "Gisel", "Harro", "Imke", "Joss", "Katla", "Lutz", "Merta", "Nils", "Otta", "Perrin", "Quirin", "Rosa",
  "Sepp", "Tilde", "Ubbe", "Vera", "Wim", "Xaver", "Yrsa", "Zeno", "Anselm", "Birte", "Corvin", "Dagny", "Enno", "Falk", "Gerte", "Henk", "Ines", "Jorg", "Kuno", "Lene",
  "Marek", "Nelle"];
const LAST = ["Abel", "Barrow", "Calder", "Dunne", "Eller", "Farrow", "Gant", "Holt", "Inch", "Jessop", "Kettle", "Lark", "Moss", "Nettle", "Oakes", "Pyke", "Quist", "Reed",
  "Sedge", "Thorn", "Ull", "Varley", "Wick", "Yarrow", "Ashby", "Birch", "Copse", "Dray", "Elm", "Flint", "Grebe", "Heath", "Ivy", "Jay", "Knott", "Loam", "Marsh", "Nook",
  "Orchard", "Plover"];
const ROLES = ["carter", "weaver", "charcoal burner", "goose-herd", "cooper", "tanner", "shepherd", "miller", "pedlar", "brewer", "thatcher", "fowler", "chandler",
  "wool-comber", "drover", "potter", "net-mender", "midwife", "reed-cutter", "watchman", "baker", "dyer", "gravedigger", "eel-catcher", "hedge-layer", "saddler"];
const TELLS = ["cracks their knuckles before speaking", "chews a straw", "never looks up from their work", "hums the same four notes", "counts on their fingers",
  "wipes their hands on a red rag", "squints at every coin", "talks to their dog first", "keeps one hand on the door", "laughs before the joke is done"];
const WANTS = ["a fair price for the season's work", "word of a sister gone to the city", "the neighbours' boundary stone moved back", "to be left out of other folk's quarrels",
  "a place for a son with a master", "the old debt of a cousin forgotten", "a quiet winter", "to sell up and go south", "the roof mended before the rains", "a good name again"];
const THINGS = ["a bolt of undyed wool", "a cask of small beer", "a brace of geese", "a crate of clay pipes", "a sack of barley", "a coil of tarred rope", "a wheel of hard cheese",
  "a bundle of reed mats", "a keg of pitch", "a basket of smoked eels", "a pair of oak stools", "a jar of honey", "a string of onions", "a box of horn buttons"];
const TROUBLES = ["a boundary quarrel", "a missing flock", "a fire in a barn", "a fever in the lower houses", "a washed-out road", "a brawl at the market", "a poisoned well",
  "a wolf at the folds", "a stranger asking questions", "a broken weir", "a theft from the granary", "a wedding gone sour", "a spoiled harvest", "a runaway bondsman"];
const DEEDS = ["asked after", "bargained with", "shared a meal with", "argued with", "stood watch beside", "carried a message for", "took shelter with", "traded news with",
  "bought supplies from", "was warned by"];
const PLOTS = ["wants the party gone before the fair", "is paid to watch the road", "knows who started the fire", "hides a cousin from the bailiff", "sold the same goods twice",
  "owes money to a man in the next town", "saw lights on the moor and told nobody", "keeps a second set of keys", "lied about where they were that night", "is kinder than they let on"];
const STARS = ["the argument at the market", "the night watch", "the long road and its weather", "the bargaining", "the chase through the lanes", "the quiet talk by the fire",
  "the puzzle of the tracks", "the fight in the yard", "the feast", "the hard choice at the crossroads"];
const WISHES = ["more time in towns", "a mystery to chew on", "more travel by water", "a fight with room to move", "more of the locals' stories", "a contest of wits",
  "something to build", "a patron to work for", "more weather and hardship", "a night with no trouble at all"];
const KINDS = ["talk", "investigation", "travel", "fight"];
const WKINDS = ["place", "group", "thing", "lore"];
const WNAMES = { place: ["the Crooked Byre", "Three Elms", "the Dry Well", "Gallows Green", "the Old Lime Yard", "Wrenfold", "the Cattle Pound", "Heron's Reach", "the Tithe Barn", "Mott's Field"],
  group: ["the Reed Wardens", "the Hearth Guild", "the Black Bonnets", "the Drovers' Table", "the Night Wains", "the Wool Sorters", "the Weir Men", "the Burned Hands", "the Lantern Club", "the Gleaners"],
  thing: ["a cracked church bell", "the reeve's brass yard", "a painted cart", "the fair's weighing beam", "a horn of office", "the parish chest", "a carved boundary post", "the long table", "a tinker's map", "the bride's coffer"],
  lore: ["the White Hart", "the Sunk Road", "Old Meg's Step", "the Seven Sleepers", "the Hollow Oak", "the Corn King", "the Green Bridle", "Jack-under-the-Hill", "the Weeping Stile", "the Ninth Furrow"] };

const subst = (text, map) => String(text).replace(/\{(A|B|C|PA|PB|PC)\}/g, (_, k) => map[k]);
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function campaign({ seed = 17, pcs = ["Gundrik", "Miri", "Lambert"], players = ["Dustin", "Sable", "Riki"], lastNight = LAST_NIGHT } = {}) {
  const R = rng(seed);
  const names = { A: pcs[0], B: pcs[1], C: pcs[2], PA: players[0], PB: players[1], PC: players[2] };
  const sub = (t) => subst(t, names);
  const party = `${pcs[0]}, ${pcs[1]} and ${pcs[2]}`;

  // ----- sessions: real nights a week apart, in-world days moving on -----
  const sessions = [];
  let day = 0;
  for (let n = 1; n <= 100; n++) {
    const ch = chapterOf(n);
    const span = R.int(1, 4);
    const s = { n, date: addDays(lastNight, -7 * (100 - n)), day0: day, day1: day + span - 1, chapter: ch.n, place: SPINE_PLACE[n] ?? ch.places[(n - ch.from) % ch.places.length],
      kind: KINDS[(n + R.int(0, 1)) % 4], sentences: [], stars: [], xp: [], scenes: [], recap: { sentences: [], loose: [] }, people: [] };
    day += span + R.int(0, 5);
    sessions.push(s);
  }
  const lastDay = sessions[99].day1;
  const S = (n) => sessions[n - 1];

  // ----- cards -----
  const npcs = new Map(), world = new Map();
  const npc = (p, madeAt, filler = false) => {
    const slug = slugOf(p.name);
    const c = { slug, name: p.name, aliases: p.aliases ?? [], role: p.role, place: p.place, seen: p.seen, madeAt, filler, gone: p.gone ?? null, dead: p.dead ?? null,
      sections: { "At the table": [], Wants: [], Knows: [], Secrets: [], "Feels about each PC": [], "Promises, debts and grudges": [], "What happened": [] }, players: [] };
    npcs.set(slug, c);
    return c;
  };
  const wcard = (w, madeAt, filler = false) => {
    const slug = slugOf(w.name);
    const c = { slug, name: w.name, kind: w.kind, about: sub(w.about), aliases: w.aliases ?? [], words: w.words ?? [], place: w.place ?? "", status: sub(w.status ?? ""), madeAt, filler,
      sections: { "What it is": [], Said: [], Truth: [], Ruling: [], Secrets: [], "What happened": [] }, players: [] };
    world.set(slug, c);
    return c;
  };
  for (const p of SPINE_PEOPLE) {
    const c = npc(p, p.s);
    c.sections["At the table"].push({ s: p.s, text: `Tell: ${R.pick(TELLS)}` });
    c.sections.Wants.push({ s: p.s, text: R.pick(WANTS) });
    c.players.push({ s: p.s, text: `${p.seen}; met at ${p.place}.` });
    S(p.s).people.push(c.slug);
  }
  for (const w of SPINE_WORLD) {
    const c = wcard(w, w.s);
    if (w.kind !== "ruling") c.sections["What it is"].push({ s: w.s, text: sub(w.about) });
  }

  // filler names, none of them a spine name
  const taken = new Set([...npcs.values()].map((c) => c.name));
  const pool = R.shuffle(FIRST.flatMap((f) => LAST.map((l) => `${f} ${l}`))).filter((n) => !taken.has(n));
  const wpool = Object.fromEntries(WKINDS.map((k) => [k, []]));
  let made = 0;

  // ----- accounts and clocks -----
  const accounts = [], clocks = [];
  const account = (a, openS, fact = null) => accounts.push({ ...a, text: sub(a.text), pc: a.pc ? sub(a.pc) : undefined, outcome: a.outcome ? sub(a.outcome) : undefined,
    open: openS, close: a.close ?? null, fact });

  // ----- filler, session by session -----
  const chapterCards = new Map(CHAPTERS.map((c) => [c.n, []]));
  const scenesOf = (s) => {
    const k = R.int(3, 6);
    for (let i = 0; i < k; i++) {
      const hour = 18 + Math.floor((i * 4) / k), min = R.int(0, 5) * 10;
      s.scenes.push({ time: `${hour}:${String(min).padStart(2, "0")}`, day: Math.min(s.day1, s.day0 + Math.floor((i * (s.day1 - s.day0 + 1)) / k)), lines: [] });
    }
  };
  for (const s of sessions) {
    const ch = chapterOf(s.n), here = chapterCards.get(ch.n);
    scenesOf(s);
    // three new people a session
    const fresh = [];
    for (let i = 0; i < 3; i++) {
      const name = pool[made++], role = R.pick(ROLES);
      const c = npc({ name, role: `${role} at ${s.place}`, place: s.place, seen: role[0].toUpperCase() + role.slice(1) }, s.n, true);
      c.sections["At the table"].push({ s: s.n, text: `Tell: ${R.pick(TELLS)}` });
      c.sections.Wants.push({ s: s.n, text: R.pick(WANTS) });
      c.sections.Knows.push({ s: s.n, text: `who is behind ${R.pick(TROUBLES)} near ${s.place}: tells if pressed` });
      c.sections.Secrets.push({ s: s.n, text: R.pick(PLOTS) });
      c.sections["Feels about each PC"].push({ s: s.n, text: `${R.pick(pcs)}: ${R.pick(["wary", "friendly", "curious", "grateful", "sour"])} (${R.int(-1, 2)}). Why: first meeting at ${s.place}` });
      c.players.push({ s: s.n, text: `${c.seen}; met at ${s.place}.` });
      fresh.push(c); here.push(c.slug); s.people.push(c.slug);
    }
    // one world card a session
    const wk = WKINDS[s.n % 4], wn = `${WNAMES[wk][Math.floor(s.n / 4) % 10]}${s.n > 40 ? ` of ${ch.town}` : ""}`;
    if (!world.has(slugOf(wn))) {
      const c = wcard({ name: wn, kind: wk, about: `${wk === "lore" ? "A tale told" : wk === "group" ? "A fellowship" : wk === "thing" ? "A thing of note" : "A spot"} near ${s.place}`,
        place: wk === "place" ? "" : ch.town, status: wk === "place" ? "standing" : wk === "group" ? "active" : wk === "lore" ? "open" : "kept at " + s.place }, s.n, true);
      c.sections["What it is"].push({ s: s.n, text: `Known around ${s.place} since before the last ${R.pick(["flood", "hard winter", "fair", "muster"])}.` });
      if (wk === "lore") { c.sections.Said.push({ s: s.n, text: `Folk say it brings ${R.pick(["luck", "rain", "sickness", "a wedding"])} to whoever passes at ${R.pick(["dawn", "dusk", "noon"])}.` });
        c.sections.Truth.push({ s: s.n, text: `It is a story the ${R.pick(ROLES)}s tell to keep children off the ${R.pick(["moor", "weir", "high road"])}.` }); }
      wpool[wk].push(c.slug);
    }
    // the write-up, the scenes, the recap
    const cast = fresh.map((c) => c.name);
    const trouble = R.pick(TROUBLES), thing = R.pick(THINGS);
    s.sentences.push(`At ${s.place} the party ${R.pick(DEEDS)} ${cast[0]} over ${trouble}.`,
      `${cast[1]} offered ${thing} for help with it, and ${cast[2]} would say nothing until pressed.`,
      `${R.pick(pcs)}'s player had them ${R.pick(["search the yard", "walk the boundary", "watch the road till dark", "ask at every door", "follow the tracks"])}; it led to ${R.pick(ch.places)}.`,
      `They ended the night ${R.pick(["at the inn", "on the road", "in a borrowed barn", "by a watch fire"])} with ${trouble} ${R.pick(["settled", "half settled", "worse than before", "still a riddle"])}.`,
      `${cast[2]} at last pointed them to ${R.pick(ch.places)}, and ${cast[0]} ${R.pick(["swore it was a lie", "kept well out of it", "asked to be left alone", "wanted a share of whatever came of it"])}.`,
      `The weather was ${R.pick(["foul all day", "fair until dusk", "cold and still", "wet from noon on"])}, which ${R.pick(["cost them an hour", "kept the lanes empty", "hid their coming", "spoiled the tracks"])}.`,
      `Left open: what ${cast[1]} wants with ${thing}, and who sent word of the party ahead to ${s.place}.`);
    s.scenes.forEach((sc, i) => sc.lines.push(`At ${s.place}: ${party} ${R.pick(DEEDS)} ${cast[i % 3]}. ${cast[(i + 1) % 3]} spoke of ${R.pick(TROUBLES)}.`,
      `What changed: ${cast[i % 3]} now ${R.pick(["trusts the party a little", "wants them gone", "owes them a favour", "is frightened"])}.`));
    s.recap.sentences.push(`The company came to ${s.place} and found ${trouble} waiting for them.`, `They ${R.pick(DEEDS)} ${cast[0]}, and ${cast[1]} offered ${thing} for their trouble.`,
      `By the end the matter stood ${R.pick(["mended", "half mended", "worse", "unanswered"])}, and the road to ${R.pick(ch.places)} lay open.`,
      `${cast[2]} would not speak at first, and when the words came they were ${R.pick(["few and bitter", "more than anyone had asked for", "plainly rehearsed", "half a warning"])}.`,
      `Folk at ${s.place} ${R.pick(["shut their doors early", "talked of little else", "pretended to have seen nothing", "came out to stare"])}, as folk will.`,
      `Night found the company ${R.pick(["under a leaking roof", "with full bellies for once", "counting what was left of their coin", "arguing over the way on"])}.`);
    s.recap.loose.push(`What does ${cast[2]} know about ${trouble}?`, `Who gains from ${R.pick(TROUBLES)} at ${R.pick(ch.places)}?`);
    s.recap.words = `${trouble}`.replace(/^a /, "");
    for (const [i, pl] of players.entries())
      s.stars.push(`${pl} (${pcs[i]}): star: ${R.pick(STARS)}; wish: ${R.pick(WISHES)}.`);
    s.xp.push(`${100 + R.int(0, 4) * 10} XP each`);
    // nine old cards of this chapter gain a line
    for (const slug of R.shuffle(here.filter((x) => !fresh.some((f) => f.slug === x))).slice(0, 9))
      npcs.get(slug).sections["What happened"].push({ s: s.n, text: `${R.pick(["Met the party again", "Sent word to the party", "Was seen", "Did the party a small favour", "Quarrelled with the party"])} at ${s.place} over ${R.pick(TROUBLES)}.` });
    // four accounts opened, three older ones closed
    for (let i = 0; i < 4; i++) {
      const who = R.pick(cast), kind = ["promise", "debt", "reward", "carried"][i];
      const a = kind === "promise" ? { kind, text: `Help ${who} with ${R.pick(TROUBLES)} at ${s.place}`, who }
        : kind === "debt" ? { kind, text: `${R.int(2, 18)} shillings to ${who} for ${R.pick(THINGS)}`, who, amount: R.int(2, 18) * 12 }
        : kind === "reward" ? { kind, text: `${R.int(1, 6)} gold crowns from ${who} for ending ${R.pick(TROUBLES)}`, who, amount: R.int(1, 6) * 240 }
        : { kind, text: `${R.pick(THINGS)} from ${who}`.replace(/^a /, "A "), who, pc: R.pick(pcs) };
      account(a, s.n);
    }
    const open = accounts.filter((a) => !a.fact && a.close === null && a.open < s.n);
    for (const a of R.shuffle(open).slice(0, Math.min(open.length, R.next() < 0.55 ? 4 : 3)))
      Object.assign(a, { close: s.n, outcome: a.kind === "debt" ? "paid" : a.kind === "reward" ? "paid out" : a.kind === "carried" ? "used up or given away" : R.pick(["kept", "kept late", "broken: the party moved on"]) });
    // a clock every third session; most run their course in six to ten
    if (s.n % 3 === 0) {
      const who = R.pick(cast), end = s.n + R.int(6, 10);
      clocks.push({ name: `${who} and ${R.pick(TROUBLES)}`, goal: `${who} ${R.pick(PLOTS)}`, source: "made up", start: s.n, finish: end <= 100 && R.next() < 0.8 ? end : null, stop: null, fact: null,
        steps: [0, 1, 2].map((i) => ({ text: `${who} ${R.pick(["sends word", "pays a man", "moves by night", "calls in a favour"])} at ${R.pick(ch.places)}`,
          trace: `${R.pick(THINGS)} left at ${R.pick(ch.places)}`, found: R.next() < 0.7 })) });
    }
  }

  // ----- the spine goes into its homes -----
  const facts = SPINE.map((f) => ({ ...f, line: sub(f.line), key: sub(f.key ?? f.line) }));
  const plans = new Map(CHAPTERS.map((c) => [c.n, []]));
  for (const f of facts) {
    const s = S(f.s);
    const scene = s.scenes[f.id.length % s.scenes.length];
    for (const h of f.homes) {
      if (h === "W") s.sentences.push(f.line);
      else if (h === "S") scene.lines.push(f.line);
      else if (h === "G") scene.lines.push(`(GM) ${f.line}`);
      else if (h === "R") s.recap.sentences.push(f.line);
      else if (h === "T") {                               // the player's own line that night, in place of the made-up one
        const who = f.line.split(": star:")[0], i = s.stars.findIndex((l) => l.split(": star:")[0] === who);
        if (i >= 0) s.stars[i] = f.line; else s.stars.push(f.line);
      }
      else if (h === "X") s.xp.push(f.line);
      else if (h === "P") plans.get(s.chapter).push(f.line);
      else if (h === "A") account(f.account, f.s, f.id);
      else if (h === "K") clocks.push({ name: f.clock.name, goal: f.clock.goal, source: "campaign plan", start: f.s, finish: f.clock.finish ?? null, stop: f.clock.stop ?? null, fact: f.id,
        steps: f.clock.steps.map(([text, trace, found]) => ({ text, trace, found })) });
      else if (h[0] === "N") npcs.get(h[1]).sections[h[2]].push({ s: f.s, text: f.line });
      else if (h[0] === "C") world.get(h[1]).sections[h[2]].push({ s: f.s, text: f.line });
    }
  }
  for (const s of sessions) if (s.xp.length > 1) s.xp.shift();          // a spine award replaces the filler one

  // ----- each chapter's plan (GM only) and its closing paragraph -----
  const chapters = CHAPTERS.map((c) => {
    const cards = chapterCards.get(c.n).map((x) => npcs.get(x));
    const R2 = rng(seed * 100 + c.n);
    const plan = [`# Plan: ${c.title} (GM ONLY)`, "", `Sessions ${c.from} on, in ${c.region}. Never reveal anything here except what the PCs find out in play.`, "", "## The truth",
      ...Array.from({ length: 16 }, () => `- ${R2.pick(cards).name} ${R2.pick(PLOTS)}; it ties to ${R2.pick(TROUBLES)} at ${R2.pick(c.places)}.`), ...plans.get(c.n).map((l) => `- ${l}`), "",
      "## People", ...cards.slice(0, 36).map((k) => `- ${k.name}, ${k.role}: ${R2.pick(PLOTS)}; wants ${R2.pick(WANTS)}.`), "",
      "## Clue web (any three point at the truth)", ...Array.from({ length: 24 }, () => `- ${R2.pick(THINGS)} at ${R2.pick(c.places)}: points to ${R2.pick(cards).name}.`), "",
      "## Acts (loose)", ...["Arrival and the first trouble", "The trouble spreads", "The truth comes out", "The reckoning"].map((a, i) => `${i + 1}. ${a}: ${R2.pick(TROUBLES)} at ${R2.pick(c.places)}; ${R2.pick(cards).name} ${R2.pick(PLOTS)}.`), "",
      "## Pressure", ...Array.from({ length: 12 }, () => `- If the party waits, ${R2.pick(cards).name} ${R2.pick(["leaves town", "is found out", "turns on a friend", "sells what they know"])}.`), ""].join("\n");
    const paragraph = `In ${c.region} the party came to ${c.town} and was drawn into ${R2.pick(TROUBLES)} and ${R2.pick(TROUBLES)}. ` +
      `They made friends and enemies at ${c.places[1]} and ${c.places[2]}, and when the truth of it came out at ${c.places[3]} they left ${c.town} ` +
      `${R2.pick(["richer", "poorer", "wiser", "hunted"])}, with ${R2.pick(cards).name} ${R2.pick(["in their debt", "sworn against them", "gone without a word"])}.`;
    return { ...c, plan, paragraph, open: [`${R2.pick(cards).name} still ${R2.pick(PLOTS)}.`, `Nobody has learned who was behind ${R2.pick(TROUBLES)} at ${c.places[2]}.`] };
  });
  // what stays open across chapters, by the spine
  chapters[0].open.push("Dorn Vetch fled and was never taken.");
  chapters[1].open.push("Oswin Thale, the Grey Reeve, fled toward Kaldenrow with the Osterhag council seal.", `${GM_ONLY}Tobin Marl's silver seam at Hollenkamm is still unreported.`);   // a secret of his card: no PC saw it

  return { seed, pcs, players, party, sessions, npcs, world, accounts, clocks, chapters, facts, lastDay, names };
}
