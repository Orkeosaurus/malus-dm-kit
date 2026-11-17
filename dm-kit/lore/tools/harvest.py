"""Harvest DM-useful patterns across the novel texts (not omnibuses).
Usage: python -I harvest.py <lore dir>  -> tools/harvest.txt
"""
import os, re, sys, collections

LORE = sys.argv[1]
T = os.path.join(LORE, "text")
files = sorted(f for f in os.listdir(T) if f.endswith(".txt"))
SKIP = re.compile(r"Nagash|Sundering|Malekith|Caledor|Aenarion|Darkblade|Malus|Tyrion|Teclis|Ulthuan|Elves_Book|"
                  r"Neferata|Ghoul_King|War_of_Vengeance|Great_Betrayal|Master_of_Dragons|Phoenix_Crown|End_Times_Volume|"
                  r"Orion|Bretonnia_Book|Lustria|Florin|Chaos_Powers|Valkia|Sigvald|Archaon|Forged_by_Chaos|Karak_Eight", re.I)
emp = [f for f in files if not SKIP.search(f)]

pats = {
 "inns": re.compile(r"\b(?:the|The) ((?:[A-Z][a-z']+ ){0,3}(?:and|&) (?:[A-Z][a-z']+ ?){1,2}|(?:[A-Z][a-z']+ ){1,3}(?:Inn|Tavern|Arms|Head|Rest|Hound|Boar|Stag|Goose|Duck|Cat|Dog|Crow|Raven|Wolf|Bear|Barrel|Tankard|Anvil|Hammer|Crown|Swan|Horse|Pig|Hog|Bull|Ox|Rat|Lamp|Moon|Star|Sun|Bell|Gallows|Coach|Ferry))\b"),
 "oaths": re.compile(r"\b(?:(?:By|by) (?:the )?(?:Sigmar|Ranald|Morr|Ulric|Taal|Shallya|Verena|Manann|Myrmidia|Rhya|Handrich|the gods|all the gods)(?:'s [a-z]+(?: [a-z]+)?)?|(?:Sigmar|Ranald|Morr|Ulric|Taal|Shallya|Manann|Grungni|Grimnir)'s (?:teeth|blood|beard|hammer|bones|balls|mercy|breath|tits|eyes|grace|sake|luck|arse|wounds|gut|guts|fist|hairy)[a-z ]{0,10})"),
 "streets": re.compile(r"\b([A-Z][a-zäöü]+(?:strasse|platz|markt|gasse|weg|brücke|brucke|tor|hof|graben|ufer|kai))\b"),
 "money": re.compile(r"\b(gold crowns?|crowns|shillings?|silver shillings?|brass pennies|pennies|pfennigs?|guilders?|ducats?|karls?|marks)\b", re.I),
}
counts = {k: collections.Counter() for k in pats}
where = {k: collections.defaultdict(set) for k in pats}

themes = {
 "warrant/bounty/wanted": r"wanted poster|warrant for|price on (?:his|her|their) head|bounty on|reward for (?:the|his|her) capture",
 "road wardens/coaches/tolls": r"road warden|roadwarden|coaching inn|coach house|toll ?house|toll ?bridge|Imperial post",
 "unlicensed magic/hedge": r"hedge ?wizard|hedge ?witch|hedgewitch|unlicensed|unsanctioned|licence to practise|rogue wizard|witch-?burning|burned as a witch|burn the witch",
 "wood elves in the Empire": r"wood elf|wood elves|Asrai|Athel Loren",
 "thieves/fences/underworld": r"thieves'? guild|fence(?:d|s)? (?:the|it|stolen)|the fence|stolen goods|smuggler",
 "watch/law/courts": r"watch ?house|watchmen|the watch|magistrate|gallows|gibbet|stocks|assizes|hanging judge|thief-?taker",
 "beastmen": r"beastm[ae]n|gor\b|ungor|herdstone|bray-?shaman",
 "mutants/cults": r"mutant|cultist|cult of|secret society|sacrifice",
 "riverboats/barges/ferries": r"riverboat|barge|ferry(?:man)?|bargee|lock-?keeper|wharf|quay",
}
tcount = {k: collections.Counter() for k in themes}
tsample = {k: [] for k in themes}

for f in emp:
    lines = open(os.path.join(T, f), encoding="utf-8").read().split("\n")
    for i, line in enumerate(lines):
        for k, r in pats.items():
            for m in r.findall(line):
                m = m.strip() if isinstance(m, str) else m
                counts[k][m] += 1
                where[k][m].add(f)
        for k, r in themes.items():
            if re.search(r, line, re.I):
                tcount[k][f] += 1
                if len(tsample[k]) < 4000:
                    tsample[k].append((f, i + 1))

out = open(os.path.join(LORE, "tools", "harvest.txt"), "w", encoding="utf-8")
for k in pats:
    out.write(f"\n=== {k}\n")
    for m, c in counts[k].most_common(160 if k != "money" else 20):
        if len(where[k][m]) >= (1 if k == "oaths" else 1):
            out.write(f"{c:5} {m}  [{len(where[k][m])} bks: {', '.join(sorted(where[k][m])[:3])}]\n")
for k in themes:
    out.write(f"\n=== theme: {k}\n")
    for f, c in tcount[k].most_common(15):
        out.write(f"{c:5} {f}\n")
print("ok", len(emp))
