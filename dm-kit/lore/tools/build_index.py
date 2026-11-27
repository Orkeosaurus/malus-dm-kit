"""Build lore/INDEX.md from tools/analysis.json plus hand-written series notes.
Usage: python -I build_index.py <lore dir>
"""
import json, os, re, sys, collections

LORE = sys.argv[1]
A = json.load(open(os.path.join(LORE, "tools", "analysis.json"), encoding="utf-8"))

# folder name -> (group label, era, DM relevance 1-3, note). Relevance: 3 = street-level Empire,
# great for a Reikland WFRP game; 2 = Empire/Old World but epic or far from the Reik; 1 = other lands/ages.
S = {
 "Blood on the Reik": ("Blood on the Reik (Rudi)", "c. 2520 IC", 3, "**Closest thing to a WFRP campaign in prose.** Rudi, a young forester from the Reikland village of Kohlstadt, and Hanna, a girl with untrained magic, fall foul of Chaos and the witch hunter Gerhard and go on the road, down the Reik into Marienburg's underworld (a Halfling fixer, card-sharping, canals). An untrained wizard hiding from witch hunters is a direct model for Lambert; a youngster hunted by the law fits *The Runner's Warrant*."),
 "Mathias Thulmann": ("Mathias Thulmann, Witch Hunter", "c. 2510 IC", 3, "Templar of Sigmar hunting witches, vampires and the necromancer Sibbechai across Stirland/Reikland with his thug Streng. The best source for how witch hunters talk, interrogate and think, and for village superstition."),
 "Mathias Thulmann Witch Hunter": ("Mathias Thulmann (short stories)", "c. 2510 IC", 3, "Short Thulmann cases. Same voice, small self-contained investigations: good one-session models."),
 "Marks of Chaos": ("Mark of Chaos / Marks of Chaos (Wallis, Reynolds)", "c. 2522 IC", 3, "James Wallis (a WFRP writer) on Altdorf and the Reikland: Untersuchung witch hunters, the Knights Panther, a cursed town (Braubach), heresy at the Sigmarite cathedral. Very WFRP in tone. *Mark of Chaos* (Reynolds) is a war novel in Ostermark/Talabecland."),
 "Zavant": ("Zavant Konniger", "c. 2510 IC", 3, "A Sherlock Holmes in Altdorf: the sage-detective Zavant Konniger and his Halfling servant Vido (a former cutpurse) solve murders. Altdorf streets, watchmen, guild politics. Excellent investigation models."),
 "Marienburg": ("Marienburg (Kurt the watchman)", "c. 2515 IC", 3, "Watch captain in Marienburg's Suiddock. Corrupt watch, smugglers, merchant houses, river and docks. Good for urban crime and the law."),
 "Angelika Fleischer": ("Angelika Fleischer", "c. 2515 IC", 3, "A battlefield corpse-robber and a disgraced Bretonnian squire in Averland/Stirland. Low-life, mercenary, grubby and funny: pure WFRP player-character energy."),
 "Blackhearts": ("Blackhearts", "c. 2515 IC", 3, "Condemned criminals forced into suicide missions for the Empire. Classic WFRP party dynamics: rogues, thieves, a reluctant officer."),
 "Brunner The Bounty Hunter": ("Brunner the Bounty Hunter", "c. 2510 IC", 3, "A cold-blooded bounty hunter in the Reikland, Tilea and Bretonnia. Bounty work, warrants, law on the edges: very relevant to a wanted-poster plot."),
 "Gotrek and Felix": ("Gotrek & Felix", "c. 2500–2525 IC", 3, "The great Old World road series: a Dwarf Slayer and a poet who follows him. Early books (King) are full of Reikland/Altdorf inns, cults, skaven under Nuln, the Drakwald, Kislev. Later books range wider."),
 "Short Stories": ("Gotrek & Felix (short stories)", "c. 2500 IC", 3, "Short Gotrek and Felix adventures, many in small Empire towns: ideal one-session hooks."),
 "Gotrek & Felix Anthology": ("Gotrek & Felix Anthology (stories)", "c. 2500 IC", 3, "Short G&F stories by various writers."),
 "Empire Army": ("Empire Army series", "c. 2500–2522 IC", 2, "State troops on campaign: Reiksguard knights, Hochland mercenaries, a Hochland militia call-up, Reikland greatswords (Grimblades), a Sigmarite warrior priest. Soldiers' voices, army camp life, recruitment."),
 "Daemon Gates": ("Daemon Gates", "c. 2510 IC", 2, "A small band (wizard, knight, rogue) closes daemon gates around the Empire and Border Princes. Reads like a D&D-ish WFRP party."),
 "Konrad": ("Konrad", "c. 2500 IC", 2, "Older (1990) trilogy: an orphan from a village in the Middle Mountains/Reikland becomes a warrior. Early Warhammer flavour."),
 "Stefan Kumansky": ("Stefan Kumansky", "c. 2510 IC", 2, "A Reiklander warrior and friends fight Chaos cults in Kislev and the Empire (Erengrad, Altdorf). Cult conspiracy plots."),
 "Badenov's Band": ("Badenov's Band", "c. 2520 IC", 2, "Kislevite/Ostermark mercenaries hunting vampires and plague in Ostermark. Grim and gothic."),
 "Ambassador Chronicles": ("Ambassador Chronicles", "c. 2520 IC", 2, "An Empire general becomes ambassador to Kislev. Court intrigue, the Tzarina, Kislev city underworld (Chekatilo)."),
 "Ulrika The Vampire": ("Ulrika the Vampire", "c. 2525 IC", 2, "Ulrika (from G&F) turned Lahmian vampire; spies in Nuln and Sylvania. Nuln high society and vampire courts."),
 "Vampire Wars [Von Carstein]": ("Vampire Wars (Von Carsteins)", "1797–2145 IC", 2, "The rise and fall of Vlad, Konrad and Mannfred von Carstein. Sylvania, the Vampire Wars, Hel Fenn."),
 "Vampires": ("Vampires (misc)", "various", 2, "Vampire novels and stories: Strigany wanderers, a Necrarch in Middenland, Kislev vampire hunters."),
 "Knight of the Blazing Sun": ("Knight of the Blazing Sun", "c. 2522 IC", 2, "A knight of the Order of the Blazing Sun in Middenland/Talabecland; sardonic, beastmen and Chaos."),
 "Knights of Manaan": ("Knights of Manann (Dubnitz)", "c. 2520 IC", 2, "A boisterous Knight of Manann in Marienburg: sea-cults, Stromfels wreckers, marsh folk."),
 "Heroes": ("Warhammer Heroes", "c. 2520 IC", 2, "Named characters: Schwarzhelm and Helborg (Averland succession crisis), Luthor Huss, Van Horstmann, the Red Duke, Wulfrik, Sigvald, Valkia."),
 "Golgfag Maneater": ("Golgfag (Ogre mercenary)", "c. 2500 IC", 2, "An Ogre mercenary captain in Empire wars."),
 "Magestorm": ("Magestorm", "c. 2500 IC", 2, "Wizards of the Colleges vs Chaos in Ostland."),
 "Slaves to Darkness": ("Slaves to Darkness", "c. 2520 IC", 2, "An Ostermark man's fall to Chaos. Good on how cults recruit and how corruption feels from inside."),
 "Warhammer Online Age of Reckoning": ("Warhammer Online tie-ins", "c. 2520s IC", 2, "Chaos invasion of Ostland/Ostermark, Empire vs Chaos, Dwarfs vs Greenskins, Elves."),
 "Archaon": ("Archaon", "spans to End Times", 1, "Archaon's origin as a Templar of Sigmar and his fall. Some Empire material in the first book."),
 "Thanquol & Boneripper": ("Thanquol & Boneripper", "c. 2520 IC", 2, "Skaven Grey Seer schemes, partly in Nuln/Reikland. The voice of Skaven at their funniest."),
 "Warlords of Karak Eight Peaks": ("Warlords of Karak Eight Peaks", "c. 2500–2525 IC", 1, "Goblins (Skarsnik), Skaven (Queek) and Dwarfs (Belegar) fighting over a ruined hold."),
 "Queek Headtaker": ("Queek (short stories)", "c. 2520 IC", 1, "Skaven warlord stories."),
 "Dwarfs": ("Dwarfs", "various", 1, "Dwarf grudges, holds, honour. *Grudge Bearer* is the Dwarf mindset."),
 "Dwarves": ("Dwarfs (misc)", "various", 1, "Dwarf stories."),
 "Elves": ("Elves (McNeill)", "c. 2520 IC", 1, "Athel Loren (book 1, with a Bretonnian knight) and Ulthuan. Book 1 is the best Wood Elf source here, useful for Miri."),
 "Orion [Wood Elf]": ("Orion (Wood Elves)", "c. 2520 IC", 1, "Athel Loren and the Wood Elf king Orion; book 2 travels into the Empire. Wood Elf culture and voice, useful for Miri."),
 "Tyrion & Teclis": ("Tyrion & Teclis", "c. 2500 IC", 1, "High Elf twins, Ulthuan. Book 1 has Teclis visiting the Empire (the founding of the Colleges of Magic era is elsewhere)."),
 "Knights of Bretonnia": ("Knights of Bretonnia", "c. 2520 IC", 1, "A Bretonnian noble's rise from Knight Errant to Grail Knight. Chivalry and peasants."),
 "Florin and Lorenzo": ("Florin & Lorenzo", "c. 2515 IC", 1, "Two rogues adventuring in Lustria, the Far East and Tilea; light-hearted."),
 "Gilead": ("Gilead (Elf)", "ancient & c. 2500 IC", 1, "A wandering High Elf avenger. Book 1 extract is a fragment: read it in the *Knights of the Empire* omnibus."),
 "Darkblade (The Chronicles of Malus Darkblade)": ("Malus Darkblade", "before 2500 IC", 1, "Dark Elf anti-hero in Naggaroth. Not Empire material (the campaign shares only the name 'Malus')."),
 "Storm of Magic": ("Storm of Magic", "c. 2520 IC", 1, "Novellas: Empire wizards in Ostland/Reikland (Razumov's Tomb), High Elf dragonmage, Skaven in Athel Loren."),
 "Warriors of the Chaos Wastes": ("Warriors of the Chaos Wastes", "c. 2500 IC", 1, "Norscan and Kurgan champions (Wulfrik, Einarr, Skulltaker). Norse culture and Chaos worship."),
 "Valkia the Bloody": ("Valkia (short stories)", "various", 1, "Khorne's daemon queen."),
 "Tales of Orfeo": ("Tales of Orfeo (Brian Craig)", "c. 2500 IC", 1, "A storyteller's tales from Estalia, the Border Princes and Albion. Literary, philosophical."),
 "The End Times": ("The End Times", "2522–2528 IC", 1, "The world-ending event. Here its dates come from the world timeline (the DM guide\'s \"The world moves on\"), not from the novels. Use the novels for NPC names and lore only. The *Lore* PDFs are army-book background text."),
 "Time of Legends": ("Time of Legends", "ancient", 1, "Ancient history."),
 "Age of Legend Anthology": ("Age of Legend (anthology)", "various ancient", 1, "Short stories from the Old World's history."),
 "Blood of Nagash": ("Blood of Nagash", "c. -1000 IC", 1, "Neferata and the first vampires, Lahmia and Mourkain."),
 "Legend of Sigmar": ("Legend of Sigmar", "-30 to 50 IC", 2, "Sigmar unites the tribes and founds the Empire. The source for the tribes (Unberogen, Teutogen...), Reikdorf (future Altdorf), Ghal Maraz, and every 'Sigmar did this here' local legend."),
 "Masters of Stone and Steel": ("Masters of Stone and Steel", "ancient", 1, "Dwarf history."),
 "The Black Plague": ("The Black Plague", "1111–1124 IC", 2, "**The Empire at its worst**: the Skaven plague of 1111 IC, Emperor Boris Goldgather's corrupt court, plague doctors, flagellants, burning villages. Great for grim Empire peasants, plague and Skaven conspiracy, Mandred Ratslayer."),
 "The Rise of Nagash": ("Rise of Nagash", "c. -2500 IC", 1, "Nehekhara, Nagash."),
 "The Sundering": ("The Sundering", "c. -2750 IC", 1, "Elf civil war."),
 "Vorag Blodytooth Ghoul King": ("Ghoul King", "ancient", 1, "Strigoi vampire novellas."),
 "War of Vengeance": ("War of Vengeance", "c. -1500 IC", 1, "Elves vs Dwarfs, the War of the Beard."),
 "# Short Stories & Miscellaneous": ("Standalone novels & stories", "c. 2500 IC unless noted", 2, "A mixed shelf. Standouts for an Empire game: *The Wine of Dreams* (Reikland drug-cult conspiracy), *The Enemy Within* (Byers, the classic WFRP campaign novelised), *The Corrupted* (Robert Earl, a WFRP-branded novel), *Runefang*, *Necromancer*, *Forged in Battle*, *Vermintide*, *Broken Honour*."),
 "Anthologies and Omnibus": ("Anthologies (Hammer & Bolter, Inferno! and classic GW anthologies)", "c. 2500 IC", 3, "Short stories: the old GW anthologies (*Ignorant Armies*, *Wolf Riders*, *Red Thirst*, *Laughter of Dark Gods*, *Realm of Chaos*, *Lords of Valour*, *Tales of the Old World*) plus Hammer and Bolter issues. Many are tight Empire-town horror or crime stories that make perfect one-session adventures."),
 "Death and Dishonour": ("Death & Dishonour (stories)", "c. 2500 IC", 2, "Short stories."),
 "Way of the Dead": ("Way of the Dead (stories)", "c. 2500 IC", 2, "Short stories about death and the dead."),
 "Cold Hand of Betrayal": ("Cold Hand of Betrayal (stories)", "c. 2500 IC", 2, "Short stories about betrayal."),
}
for k in ("Hammer and Bolter", "Ignorant Armies", "Invasion!", "Laughter of Dark Gods", "Lords of Valour",
          "Realm of Chaos", "Red Thirst", "Tales of the Old World", "Wolf Riders"):
    S[k] = S["Anthologies and Omnibus"]

BAD = set("""Slayer Slayers Emperor Imperial Sigmar Sigmar's Morr Order Council Count Duke Baron Graf Master Watch Bridge
Nottingham England Willow Road Chronicles Legends Omnibus Anthology Retail Story Short Herald Lake Land Sword Justice
Vampire Dead Death Blood Bloody Light Grand Magister Father Mother Sister Shallya Ulric Khaine Khorne Nurgle Tzeentch
Slaanesh Manann Kurgan Norscan Norscans Norse Northmen Bretonnian Bretonnians Tilean Tileans Kislevite Kislevites
Estalian Arabian Templar Templars Church Temple Guard Reiksguard Strigoi Skaven Horned One Horned Rat Wastes Witch King
Phoenix King High King Marauders Marauder Undead Chaos Dark Gods Blood God Trollslayer Beast Damned Bloodborn I'm I'd I've I'll
Mc Under- Tz Ska Arch- One- Ten- T' M' Cu- Coeth- Khagash- Dwarf- Karaz-a- God- Tey- Marsh- Three- Zu Wa Elf Elves Dwarf Dwarfs""".split())


def clean_names(b):
    auth = set(re.split(r"[ ,.]+", split_src(b)[1]))
    out = []
    for n, c in b["names"]:
        n = n.rstrip("'")
        w = n.split()
        if n in BAD or w[0] in BAD or w[-1] in auth or n.endswith("'s") or n.endswith("-") or len(n) < 3:
            continue
        if any(n != o and n in o.split() for o in out):
            continue
        out.append(n)
        if len(out) == 6:
            break
    return out


def split_src(b):
    base = os.path.splitext(os.path.basename(b["source"]))[0]
    base = re.sub(r"\s*[\[(](?:Retail|retail)[\])]|\s*\(\d\)|\s*\(20th Anniversary Edition\)", "", base)
    base = re.sub(r"^[\d.]+\s+", "", base).strip()
    if " - " in base:
        a, t = base.split(" - ", 1)
        return t.strip(), a.strip()
    return base, ""


def title_of(b):
    return split_src(b)[0]


present = set()
for root in ("text", "text/omnibus"):
    for f in os.listdir(os.path.join(LORE, root)):
        present.add(f"{root}/{f}")
HAM = "Dan_Abnett_James_Wallis_Hammers_of_Ulric_Knights_of_the_Empire_Book_0_20th_Anniversary_Edition.txt"

groups = collections.defaultdict(list)
omni = []
for b in A:
    f = b["file"]
    if f.endswith(HAM):
        f = b["file"] = "text/" + HAM
        b["omnibus"] = False
    if f not in present and "text/omnibus/" + os.path.basename(f) in present:
        f = b["file"] = "text/omnibus/" + os.path.basename(f)
        b["omnibus"] = True
    if f not in present:
        continue
    if b["omnibus"] or re.search(r"Volume_(One|Two)", f):
        omni.append(b)
        continue
    parts = b["series_dir"].split("\\")
    key = parts[-1]
    if key not in S:
        key = parts[0] if parts[0] in S else "# Short Stories & Miscellaneous"
    groups[S[key][0]].append(b)
    S[S[key][0]] = S[key]

order = sorted(groups, key=lambda k: (-S[k][2], S[k][0]))
L = ["# Old World novel library: index", "",
     "Dustin's Warhammer Fantasy (Old World) novels, extracted to plain text for the DM. **Private use only; never upload or quote at length.**",
     "Source (read-only): `G:\\Warhammer Universe\\Warhammer Fantasy`. Extracted 2026-11-14 by `tools/extract_novels.py`.",
     "",
     "**How to use:** don't read these whole. Grep across `text/` for a place, NPC type or theme, then read ~40 lines around a hit:",
     "`grep -n -i -l \"bogenhafen\" text/*.txt` (which books), then `grep -n -i \"bogenhafen\" text/<file>`.",
     "Start with [DIGEST.md](DIGEST.md) (places, factions, NPC types, voice), and [PLACES.md](PLACES.md) (which books mention which Empire town).",
     "`text/omnibus/` repeats books already in `text/`; leave it out of searches (use `text/*.txt`, not `-r`).",
     "",
     "**Canon note:** WFRP 4e is set c. 2512 IC under Karl Franz. Novels are inspiration, not rules: where they disagree with the 4e books, the 4e books win. What happens in the world and when, the End Times included, is the world timeline's (the DM guide\'s \"The world moves on\"), not a novel's: a novel gives colour, names and how people talk.",
     "",
     "Relevance: ★★★ street-level Empire, steal freely · ★★ Empire/Old World but epic or far from the Reik · ★ other lands or ancient history.",
     "Key characters and regions are auto-detected from name frequency (good, not perfect).", ""]
for k in order:
    label, era, rel, note = S[k]
    L += [f"## {label}  {'★' * rel}", f"*Era: {era}.* {note}", "",
          "| Title | Author | Words | Regions | Key characters | File |", "|---|---|---|---|---|---|"]
    for b in sorted(groups[k], key=lambda b: b["file"]):
        regs = ", ".join(r for r, _ in b["regions"][:3]) or "?"
        L.append(f"| {title_of(b)} | {split_src(b)[1]} | {max(1, b['words'] // 1000)}k | {regs} | "
                 f"{', '.join(clean_names(b))} | `{b['file'][5:]}` |")
    L.append("")
L += ["## Omnibus files (duplicates, skip in searches)", "", "| Omnibus | File |", "|---|---|"]
for b in sorted(omni, key=lambda b: b["file"]):
    L.append(f"| {title_of(b)} | `{b['file'][5:]}` |")
L += ["", "## Not extracted", "",
      "- Kindle-only copies (.mobi/.azw3, no converter on this PC): *Wind of Change* (Werner), *Tomb of the Golden Idol* 1–2 (Hoare), *Haute Cuisine* (Earl), *Into the Valley of Death* (Cavallo), *The Contest* (Reynolds), *Kinstrife* (McNeill). Everything else in .mobi/.azw3 also exists as epub and was extracted.",
      "- Three End Times omnibus entries in the source are placeholder `[Missing]` files.",
      "- *Gilead's Blood* standalone epub is only a fragment; the full novel is inside the *Knights of the Empire* omnibus.",
      "- *Wrath of the Everchosen* (Age of Sigmar lore) was skipped as not Old World.", ""]
open(os.path.join(LORE, "INDEX.md"), "w", encoding="utf-8").write("\n".join(L))
print("books", sum(len(v) for v in groups.values()), "omni", len(omni))
