"""Adds the dungeon maker (make, light, theme) to the live scene-maker.js.
Usage: python -I apply_make.py <scene-maker.js> <make-section.js>
Writes <scene-maker.js>.pre-make.bak first (once). Each edit is checked; a missing anchor stops it
with nothing written. Safe to run twice: an edit already present is skipped."""
import sys, shutil, os

sm_p, sec_p = sys.argv[1:3]
src = open(sm_p, encoding="utf8").read()
section = open(sec_p, encoding="utf8").read().rstrip() + "\n\n"
out = src
report = []

def edit(old, new, label):
    global out
    if new in out:
        report.append(f"skip (already done): {label}"); return
    n = out.count(old)
    if n != 1:
        print(f"STOP: anchor for '{label}' found {n} times; nothing written"); sys.exit(1)
    out = out.replace(old, new); report.append(f"done: {label}")

# 1. a place made from scratch keeps its own record in the scene flag
edit('const recOf = (cat, scene) => entryById(cat, scene?.getFlag("world", FLAG)?.map ?? "");',
     'const recOf = (cat, scene) => entryById(cat, scene?.getFlag("world", FLAG)?.map ?? "") ?? scene?.getFlag("world", FLAG)?.rec ?? null;',
     "recOf reads a made place's record")
# 2. underground is dark at every hour
edit('function darknessFor(rec, part, wantIndoor) {\n',
     'function darknessFor(rec, part, wantIndoor) {\n  if (rec?.underground) return 1;            // underground: dark at every hour; only carried and set lights\n',
     "darkness 1 underground")
# 3. the engine loader, picture and scene code, before the switch
if "async function makePlace(a)" in out:
    report.append("skip (already done): make section")
else:
    if out.count("\nswitch (act) {") != 1:
        print("STOP: 'switch (act) {' not found once; nothing written"); sys.exit(1)
    out = out.replace("\nswitch (act) {", "\n" + section + "switch (act) {")
    report.append("done: make section")
# 4. the three actions
cases = '''  case "make": {
    const name = String(a.place ?? "").trim();
    let text;
    if (name && placeScene(name)) text = `"${placeScene(name).name}" already exists: reopened as it was left (make with a new name for a new place).`;
    else {
      const r = await makePlace(a);
      if (typeof r === "string") return r;
      text = r.text;
    }
    if (a.go === false) return `${text}\\nNot shown yet: open {place: "${name}"} when the party gets there.`;
    const opened = await game.macros.getName("Scene Maker").execute({ args: { ...a, action: "open", place: name } });
    return `${text}\\n${opened}`;
  }

  case "light": return await carriedLight(a);

  case "theme": {
    const themes = await themesFile();
    const lands = Object.keys(themes.lands ?? {});
    if (!a.land) return `Land now: ${await currentLand(themes)}. Lands: ${lands.join(", ")}.`;
    const land = lc(a.land);
    if (!themes.lands?.[land]) return `No land "${a.land}". Lands: ${lands.join(", ")}.`;
    await (await placesFolder()).setFlag("world", `${FLAG}.land`, land);
    return `Land set to ${land}: every new place uses it until it is changed.`;
  }

  case "build": return await buildPlace(a);'''
edit('  case "build": return await buildPlace(a);', cases, "make, light and theme actions")
# 5. help line and header
edit('"build {place, kind: room|yard, rooms?, w?, h?, buildings?, ground?, props?} (ahead of time or in a break only)";',
     '"build {place, kind: room|yard, rooms?, w?, h?, buildings?, ground?, props?} (ahead of time or in a break only) | " +\n'
     '      "make {place, kind: cave|tunnel|dungeon, by?, purpose?, folk?, rooms?: [name | {name, use?, off?, side?, size?, locked?, secret?}], only?, size?, state?, land?, lit?, go?} | " +\n'
     '      "light {who, source: candle|lantern|storm lantern|torch|davrich lamp|none, aimed?} | theme {land?}";',
     "help line")
edit("//   build     {place, kind: room | yard, rooms?, w?, h?, buildings?, ground?, props?}   a piece-built map, made\n",
     "//   make      {place, kind, by?, purpose?, folk?, rooms?, only?, size?, state?, land?, lit?, go?}   a place drawn\n"
     "//             from scratch by scene-maker-dungeon.js with the looks in scene-maker-themes.json; allowed in play\n"
     "//   light     {who, source, aimed?}                       a PC's carried light, at the book's distance\n"
     "//   theme     {land?}                                     the land new places are made in (kislev, reikland...)\n"
     "//   build     {place, kind: room | yard, rooms?, w?, h?, buildings?, ground?, props?}   a piece-built map, made\n",
     "header comment")

bak = sm_p + ".pre-make.bak"
if not os.path.exists(bak):
    shutil.copy2(sm_p, bak); report.append(f"backup: {bak}")
open(sm_p, "w", encoding="utf8", newline="\n").write(out)
print("\n".join(report))
