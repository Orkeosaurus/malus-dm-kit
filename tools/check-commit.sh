#!/usr/bin/env bash
# The repo's one safety check: blocks anything that must stay on the PC and off GitHub.
#   tools/check-commit.sh               check the staged files (the pre-commit hook runs this)
#   tools/check-commit.sh --range A..B  check the files changed from A to B, as they are at B
#                                       (the sync job runs this on incoming commits before merging)
# Blocks: a file over 5 MB; a path that stays off GitHub (book text, local models, logs, keys,
# runtime state, audio and video, backups); a file holding something that looks like a key.
# Exit 0 clean, 1 blocked (reasons on stderr), 2 usage or git error.
# Keep in step with .gitignore: a new kind of file that must stay out goes in both.
set -u
shopt -s nocasematch
cd "$(dirname "$0")/.." || exit 2   # the repo's top, whatever folder it was started from
LIMIT=$((5 * 1024 * 1024))

# Paths. Folder rules apply inside the game folders (dm-kit/, rules-clerk/); books/ applies anywhere.
PATH_RE='(^|/)books/'
PATH_RE+='|^(dm-kit|rules-clerk)/(.*/)?(lore/text|local-model|panel/logs|panel/scribe|panel/handover)/'
PATH_RE+='|^dm-kit/sandbox/handover\.md$'
PATH_RE+='|\.(pdf|epub|zip|gguf|mp3|wav|ogg|flac|m4a|aac|opus|wma|mp4|m4v|webm|mov|mkv|avi)$'
PATH_RE+='|(^|/)(elevenlabs\.json|settings\.local\.json|\.env|whispers\.json)$'
PATH_RE+='|\.key$|(^|/)state[^/]*\.json$|(^|/)panel/rules\.json$|\.bak[^/]*$'

# Key patterns (the five the old sync scan used).
KEYS=(-e 'sk_[0-9a-f]{40,}' -e 'gh[pousr]_[A-Za-z0-9]{30,}' -e 'AKIA[0-9A-Z]{16}'
      -e '"api_key"[[:space:]]*:[[:space:]]*"[^"]+"' -e 'xi-api-key"[[:space:]]*=[[:space:]]*"[^$]')

fail=0
block() { echo "BLOCKED: $1: $2" >&2; fail=1; }

if [[ "${1:-}" == "--range" ]]; then
  range="${2:-}"; from="${range%%..*}"; to="${range##*..}"
  if [[ -z "$range" || "$from" == "$range" ]]; then echo "usage: $0 --range A..B" >&2; exit 2; fi
  tree=$(git rev-parse --verify -q "$to^{tree}") || { echo "check-commit: unknown revision $to" >&2; exit 2; }
  git rev-parse --verify -q "$from^{commit}" >/dev/null || { echo "check-commit: unknown revision $from" >&2; exit 2; }
  list=(git diff --name-only -z --no-renames --diff-filter=ACMRT "$from" "$to")
elif [[ $# -eq 0 ]]; then
  tree=$(git write-tree) || { echo "check-commit: cannot read the index" >&2; exit 2; }
  list=(git diff --cached --name-only -z --no-renames --diff-filter=ACMRT)
else
  echo "usage: $0 [--range A..B]" >&2; exit 2
fi

declare -A changed=()
while IFS= read -r -d '' f; do changed["$f"]=1; done < <("${list[@]}")
[[ ${#changed[@]} -eq 0 ]] && exit 0

for f in "${!changed[@]}"; do
  [[ "$f" =~ $PATH_RE ]] && block "$f" "this kind of file stays on the PC (add it to .gitignore)"
done

# Sizes, from the tree being checked: "mode type object size<TAB>path".
while IFS= read -r -d '' line; do
  meta="${line%%$'\t'*}"; f="${line#*$'\t'}"
  [[ -n "${changed[$f]:-}" ]] || continue
  size="${meta##* }"
  [[ "$size" =~ ^[0-9]+$ ]] && (( size > LIMIT )) && block "$f" "$(( size / 1024 / 1024 )) MB is over the 5 MB limit"
done < <(git ls-tree -r -l -z "$tree")

# Keys, in text files of the tree being checked.
while IFS= read -r -d '' hit; do
  f="${hit#*:}"
  [[ -n "${changed[$f]:-}" ]] && block "$f" "looks like it holds a key or token"
done < <(git grep -z -l -I -E "${KEYS[@]}" "$tree" -- 2>/dev/null)

if (( fail )); then
  echo "check-commit: nothing that must stay off GitHub was committed. Unstage with: git reset -q -- <path>" >&2
  exit 1
fi
exit 0
