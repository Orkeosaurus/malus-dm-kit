#!/usr/bin/env bash
# Mirrors the Claude project's memory folder into project-memory/ and commits it as "Memory mirror".
# The project's memory stays the master; this copy lets Claude Code on the PC read the same decisions.
#   tools/mirror-memory.sh <memory-dir>          copy, drop mirror files gone from memory, check, commit
#   tools/mirror-memory.sh <memory-dir> --push   also push (stops if origin/main is ahead: pull first
#                                                in a cloud clone; on the PC the sync job merges and pushes)
# Run it from any thread after it changes project memory. Exit 0 done or no change, 1 refused, 2 usage.
set -u
src="${1:-}"
[[ -n "$src" && -f "$src/MEMORY.md" ]] || { echo "usage: $0 <memory-dir with MEMORY.md> [--push]" >&2; exit 2; }
src="$(cd "$src" && pwd)"
cd "$(dirname "$0")/.." || exit 2
dst=project-memory
mkdir -p "$dst"

# Drop mirror files that are gone from memory (README.md is the mirror's own note).
shopt -s nullglob
for f in "$dst"/*.md; do
  b="$(basename "$f")"
  [[ "$b" == README.md || -f "$src/$b" ]] || rm -f -- "$f"
done
# Copy the memory files (flat folder of .md files).
for f in "$src"/*.md; do cp -f -- "$f" "$dst/$(basename "$f")"; done

git add -A -- "$dst"
if git diff --cached --quiet -- "$dst"; then echo "Memory mirror: no change"; exit 0; fi
if ! bash tools/check-commit.sh; then
  git reset -q -- "$dst"
  echo "Memory mirror: refused by tools/check-commit.sh, nothing committed" >&2
  exit 1
fi
git commit -q -m "Memory mirror" -- "$dst" || { echo "Memory mirror: commit failed" >&2; exit 1; }
echo "Memory mirror: committed $(git diff --name-only HEAD~1 HEAD -- "$dst" | wc -l) file(s)"

if [[ "${2:-}" == "--push" ]]; then
  git fetch -q origin main || { echo "Memory mirror: offline, not pushed" >&2; exit 0; }
  if [[ "$(git rev-list --count HEAD..origin/main)" != "0" ]]; then
    echo "Memory mirror: origin/main is ahead, not pushed (cloud: git pull --rebase, then push; PC: the sync job pushes)" >&2
    exit 0
  fi
  git push -q origin main && echo "Memory mirror: pushed"
fi
exit 0
