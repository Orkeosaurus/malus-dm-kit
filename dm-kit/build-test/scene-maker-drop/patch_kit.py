"""Applies the Scene Maker edits to copies of the live DM kit files (CLAUDE.md, campaign-log.md).
Usage: python3 -I patch_kit.py CLAUDE.md campaign-log.md dm-kit-section.md
Each edit is matched with whitespace (line wraps) ignored; a missing anchor is reported, not guessed.
Safe to run twice: an edit already present is skipped."""
import re, sys

claude_p, log_p, section_p = sys.argv[1:4]
claude = open(claude_p, encoding="utf8").read()
log = open(log_p, encoding="utf8").read()
section = open(section_p, encoding="utf8").read().strip() + "\n"
report = []

def loose(s):  # regex for s with any run of whitespace matching any run of whitespace
    return r"\s+".join(re.escape(w) for w in s.split())

def sub_once(text, old, new, label):
    if " ".join(new.split()) in " ".join(text.split()):
        report.append(f"skip (already done): {label}"); return text
    m = list(re.finditer(loose(old), text))
    if len(m) != 1:
        report.append(f"NOT FOUND ({len(m)} matches): {label}"); return text
    report.append(f"done: {label}")
    return text[:m[0].start()] + new + text[m[0].end():]

# 2. No dead air
claude = sub_once(claude,
    "Never build or dress a map during play: a place with no map is played in words, with a title card.",
    "Never piece-build a map during play. A ready map may go up with the Scene Maker (`open`), which\n"
    "  takes seconds; a place with no fitting map is played in words, with a title card.",
    "No dead air: ready maps allowed")
claude = sub_once(claude, "marks each likely scene `map ready` or `words only`.",
    "marks each likely scene `map ready`, `map on arrival` or `words only`.", "No dead air: map on arrival")
# 3. Skip dead time: one clause at the end of its first sentence
m = re.search(r"- \*\*Skip dead time\.\*\*[^\n]*", claude)
if m and "journey move" not in claude[m.start():m.start() + 1500]:
    end = claude.find(".", m.end() - len(m.group(0)) + len("- **Skip dead time.**"))
    claude = claude[:end] + "; on a journey played by Stages, move the party marker with the Scene Maker's `journey move`" + claude[end:]
    report.append("done: Skip dead time clause")
else:
    report.append("skip or NOT FOUND: Skip dead time clause" + ("" if m else " (heading missing)"))
# 4. the new section after "Using Foundry" (before the next "## " heading)
if "## Places on the fly (Scene Maker)" in claude:
    report.append("skip (already done): section")
else:
    m = re.search(r"^## Using Foundry[^\n]*\n", claude, re.M)
    if not m:
        report.append("NOT FOUND: ## Using Foundry")
    else:
        nxt = re.search(r"^## ", claude[m.end():], re.M)
        at = m.end() + (nxt.start() if nxt else len(claude) - m.end())
        claude = claude[:at] + section + "\n" + claude[at:]
        report.append("done: section inserted after Using Foundry")
        # 1. pointer in the first bullet of Using Foundry
        b = re.search(r"^- [^\n]*(\n  [^\n]*)*", claude[m.end():], re.M)
        if b and "Places on the fly" not in b.group(0):
            pos = m.end() + b.end()
            claude = claude[:pos] + " For a place with no scene yet, see Places on the fly." + claude[pos:]
            report.append("done: Using Foundry pointer")
# 5. campaign log
log = sub_once(log, "Likely scenes (map ready / words only):", "Likely scenes (map ready / map on arrival / words only):", "campaign-log line")

open(claude_p, "w", encoding="utf8").write(claude)
open(log_p, "w", encoding="utf8").write(log)
print("\n".join(report))
