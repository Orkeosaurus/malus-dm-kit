"""Per-book stats for the lore index: top recurring names and Old World places.
Usage: python -I analyze.py <lore dir>   -> writes tools/analysis.json and tools/places.json
"""
import json, os, re, sys, collections

LORE = sys.argv[1]
cat = json.load(open(os.path.join(LORE, "tools", "catalog.json"), encoding="utf-8"))

PLACES = {
 # Reikland
 "Altdorf": "Reikland", "Ubersreik": "Reikland", "Bögenhafen": "Reikland", "Bogenhafen": "Reikland",
 "Auerswald": "Reikland", "Grünburg": "Reikland", "Kemperbad": "Reikland", "Weissbruck": "Reikland",
 "Dunkelburg": "Reikland", "Helmgart": "Reikland", "Eilhart": "Reikland", "Carroburg": "Reikland",
 "Reikland": "Reikland", "Reikwald": "Reikland", "Weiherbad": "Reikland", "Holthusen": "Reikland",
 "Frederheim": "Reikland", "Unterbaum": "Reikland", "Hochsleben": "Reikland",
 # rivers
 "Reik": "River Reik", "Talabec": "River Talabec", "Stir": "River Stir", "Aver": "River Aver",
 # Middenland/Nordland
 "Middenheim": "Middenland", "Middenland": "Middenland", "Drakwald": "Middenland",
 "Ulricsberg": "Middenland", "Delberz": "Middenland", "Nordland": "Nordland", "Salzenmund": "Nordland",
 "Laurelorn": "Nordland", "Neues Emskrank": "Nordland",
 # Wissenland/Nuln/Averland/Moot
 "Nuln": "Wissenland", "Wissenland": "Wissenland", "Wissenburg": "Wissenland", "Pfeildorf": "Wissenland",
 "Averheim": "Averland", "Averland": "Averland", "Streissen": "Averland", "Black Fire Pass": "Averland",
 "Blackfire Pass": "Averland", "Moot": "Moot", "Mootland": "Moot", "Eicheschatten": "Moot",
 # Stirland/Sylvania/Ostermark/Talabecland/Ostland/Hochland
 "Wurtbad": "Stirland", "Stirland": "Stirland", "Sylvania": "Sylvania", "Drakenhof": "Sylvania",
 "Castle Templehof": "Sylvania", "Templehof": "Sylvania", "Vanhaldenschlosse": "Sylvania",
 "Waldenhof": "Sylvania", "Mordheim": "Ostermark", "Ostermark": "Ostermark", "Bechafen": "Ostermark",
 "Talabheim": "Talabecland", "Talabecland": "Talabecland", "Kusel": "Talabecland",
 "Ostland": "Ostland", "Wolfenburg": "Ostland", "Hochland": "Hochland", "Hergig": "Hochland",
 "Middle Mountains": "Middle Mountains", "Great Forest": "Empire (forests)", "Brunmarl": "Middle Mountains",
 # wider Old World
 "Marienburg": "Wasteland/Marienburg", "Wasteland": "Wasteland/Marienburg",
 "Kislev": "Kislev", "Praag": "Kislev", "Erengrad": "Kislev",
 "Bretonnia": "Bretonnia", "Couronne": "Bretonnia", "Parravon": "Bretonnia", "Quenelles": "Bretonnia",
 "Mousillon": "Bretonnia", "L'Anguille": "Bretonnia", "Brionne": "Bretonnia", "Gisoreux": "Bretonnia",
 "Athel Loren": "Athel Loren", "Tilea": "Tilea", "Miragliano": "Tilea", "Remas": "Tilea",
 "Luccini": "Tilea", "Sartosa": "Tilea/Sartosa", "Estalia": "Estalia", "Magritta": "Estalia",
 "Border Princes": "Border Princes", "Barak Varr": "Dwarf holds", "Karaz-a-Karak": "Dwarf holds",
 "Karak Kadrin": "Dwarf holds", "Karak Azul": "Dwarf holds", "Karak Eight Peaks": "Dwarf holds",
 "Karak Izor": "Dwarf holds", "Zhufbar": "Dwarf holds", "Worlds Edge Mountains": "Worlds Edge Mts",
 "Grey Mountains": "Grey Mountains", "Black Mountains": "Black Mountains", "Badlands": "Badlands",
 "Skavenblight": "Skaven", "Norsca": "Norsca", "Chaos Wastes": "Chaos Wastes", "Ulthuan": "Ulthuan",
 "Lothern": "Ulthuan", "Naggaroth": "Naggaroth", "Naggarond": "Naggaroth", "Hag Graef": "Naggaroth",
 "Lustria": "Lustria", "Araby": "Araby", "Nehekhara": "Nehekhara", "Khemri": "Nehekhara",
 "Lahmia": "Nehekhara", "Cathay": "Far East", "Ind": "Far East", "Albion": "Albion",
 "Mourkain": "Badlands", "Sudenland": "Wissenland", "Solland": "Wissenland",
}

STOP = set("""The A An And But Or If When Then There This That These Those He She It They We You I His Her Its
Their Our Your My Me Him Them Us What Who Why How Where Which While As At By For From In Into Of On To With
Without After Before Over Under Up Down Out Not No Yes Now Here One Two Three All Some Each Every Even Still
Yet So Just Only Mr Mrs Sir Lord Lady Captain Chapter Part Book Black Library Warhammer Games Workshop
Empire Chaos Old World God Gods Oh Ah Well Do Did Don't Let Let's Perhaps Maybe Once Too Very More Most
Such Many Much Other Another Is Was Were Be Been Being Have Has Had Can Could Would Should Will Shall May
Might Must Are Am Ja Nein Aye Come Go Look See Behind Beside Around Through Against Across Along Between
Within Beyond Despite Except Because Since Until Unless Though Although Whatever Whoever First Last Next
Day Night Morning Evening Again Never Always Sometimes Something Nothing Everything Anything Someone
No-one Nobody Everyone His Hers Yours Ours Theirs Instead Already Enough Soon Later Today Tonight Tomorrow
Above Below Inside Outside Get Give Take Make Stay Wait Stop Good Bad Great Little Old New Kill Run""".split())

cap_re = re.compile(r"(?<=[a-z,;] )([A-Z][a-zäöüé'\-]+(?: (?:von|van|der|de|la|le) [A-Z][a-zäöüé\-]+| [A-Z][a-zäöüé\-]+)?)")
place_res = {p: re.compile(r"\b" + re.escape(p) + r"\b") for p in PLACES}

analysis, place_books = [], collections.defaultdict(list)
for b in cat:
    if "file" not in b:
        continue
    t = open(os.path.join(LORE, b["file"]), encoding="utf-8").read()
    names = collections.Counter(m for m in cap_re.findall(t) if m.split()[0] not in STOP and m not in PLACES)
    places = {}
    for p, r in place_res.items():
        n = len(r.findall(t))
        if n >= 3:
            places[p] = n
            place_books[p].append((n, b["file"]))
    regions = collections.Counter()
    for p, n in places.items():
        regions[PLACES[p]] += n
    analysis.append({**b, "names": names.most_common(14),
                     "places": sorted(places.items(), key=lambda x: -x[1])[:10],
                     "regions": regions.most_common(4)})

json.dump(analysis, open(os.path.join(LORE, "tools", "analysis.json"), "w", encoding="utf-8"), indent=0, ensure_ascii=False)
json.dump({p: sorted(v, reverse=True) for p, v in place_books.items()},
          open(os.path.join(LORE, "tools", "places.json"), "w", encoding="utf-8"), indent=0, ensure_ascii=False)
print("ok", len(analysis))
