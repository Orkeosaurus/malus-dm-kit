#!/usr/bin/env bash
# Mirrors memory into project-memory/ and commits it as "Memory mirror". Memory stays the master.
# Two separate copies, never mixed:
#   project-memory/      the Claude project's memory (the MEMORY.md cloud threads load). Cloud threads
#                        mirror this one:  tools/mirror-memory.sh <project-memory-dir> [--push]
#   project-memory/pc/   Claude Code's own notes from sessions on the PC
#                        (C:\Users\daldr\.claude\projects\J--warhammer-fantasy-roleplay\memory).
#                        PC sessions mirror only this one:  tools/mirror-memory.sh --pc <that folder> [--push]
# Where the two disagree on a decision of Dustin's, the top level wins.
# It copies the folder's .md files, drops mirror files gone from memory, runs tools/check-commit.sh, commits.
# --push: push too (stops if origin/main is ahead: in a cloud clone pull --rebase first; on the PC the
# sync job merges and pushes). Exit 0 done or no change, 1 refused, 2 usage.
set -u
dst=project-memory
if [[ "${1:-}" == "--pc" ]]; then dst=project-memory/pc; shift; fi
src="${1:-}"
[[ -n "$src" && -f "$src/MEMORY.md" ]] || { echo "usage: $0 [--pc] <memory-dir with MEMORY.md> [--push]" >&2; exit 2; }
src="$(cd "$src" && pwd)"
# Claude Code's own memory on a PC must never land on the top level (it would replace the project's memory).
if [[ "$dst" == project-memory && "$src" == */.claude/projects/* ]]; then
  echo "This looks like Claude Code's own notes on a PC ($src). Mirror them with --pc, into project-memory/pc/." >&2
  exit 2
fi
cd "$(dirname "$0")/.." || exit 2
mkdir -p "$dst"

# Drop mirror files that are gone from memory (README.md is the mirror's own note; subfolders are left alone).
shopt -s nullglob
for f in "$dst"/*.md; do
  b="$(basename "$f")"
  [[ "$b" == README.md || -f "$src/$b" ]] || rm -f -- "$f"
done
for f in "$src"/*.md; do cp -f -- "$f" "$dst/$(basename "$f")"; done

git add -A -- "$dst"
if git diff --cached --quiet -- "$dst"; then echo "Memory mirror ($dst): no change"; exit 0; fi
if ! bash tools/check-commit.sh; then
  git reset -q -- "$dst"
  echo "Memory mirror: refused by tools/check-commit.sh, nothing committed" >&2
  exit 1
fi
label="Memory mirror"; [[ "$dst" == project-memory/pc ]] && label="Memory mirror (PC notes)"
git commit -q -m "$label" -- "$dst" || { echo "Memory mirror: commit failed" >&2; exit 1; }
echo "$label: committed $(git diff --name-only HEAD~1 HEAD -- "$dst" | wc -l) file(s) in $dst"

if [[ "${2:-}" == "--push" ]]; then
  git fetch -q origin main || { echo "Memory mirror: offline, not pushed" >&2; exit 0; }
  if [[ "$(git rev-list --count HEAD..origin/main)" != "0" ]]; then
    echo "Memory mirror: origin/main is ahead, not pushed (cloud: git pull --rebase, then push; PC: the sync job pushes)" >&2
    exit 0
  fi
  git push -q origin main && echo "Memory mirror: pushed"
fi
exit 0
