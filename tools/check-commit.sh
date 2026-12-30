#!/usr/bin/env bash
# The repo's one safety check: blocks anything that must stay on the PC and off GitHub.
#   tools/check-commit.sh               check the staged files (the pre-commit hook runs this)
#   tools/check-commit.sh --range A..B  check the files changed from A to B, as they are at B
#                                       (the sync job runs this on incoming commits before merging)
# Blocks: a file over 5 MB; a path that stays off GitHub (book text, local models, logs, keys,
# runtime state, audio and video, backups, the players' taste notes); a file holding something that looks like a key.
# Exit 0 clean, 1 blocked (reasons on stderr), 2 usage or git error, 124 gave up at the time limit.
# Keep in step with .gitignore: a new kind of file that must stay out goes in both.
#
# git's output through files, and a time limit (2026-11-20, thread "Stop the repo sync's stuck
# processes"). The sync job had left 36 Git Bash processes of this script running on the PC. It read
# git's output through pipes (process substitution), the part of Git Bash most prone to hang with
# git.exe (the MSYS2 runtime in Git for Windows 2.49 had such a hang: the reader never got its end of
# file). Now each git command writes a file in a temp folder and the loops read the files, and the
# whole check runs under coreutils timeout (CHECK_COMMIT_SECONDS, default 120). Past the limit nothing
# is let through: exit 124. Keep it that way: no `<(...)`, no `$(git ...)`, no `|` between commands
# (tools/test/check-commit.test.mjs checks). dm-kit/build-test/sync-checks/stuck.mjs is its PC test.
set -u

# The time limit: this same script again under /usr/bin/timeout (Git Bash and Linux both have it).
if [[ -z "${CHECK_COMMIT_INNER:-}" && -x /usr/bin/timeout ]]; then
  limit=${CHECK_COMMIT_SECONDS:-120}                     # seconds; a fraction works too (the PC test uses one)
  [[ "$limit" =~ ^[0-9]+(\.[0-9]+)?$ && "$limit" =~ [1-9] ]] || limit=120
  CHECK_COMMIT_INNER=1 /usr/bin/timeout -k 10 "$limit" "$BASH" "$0" "$@"
  code=$?
  if (( code == 124 || code == 137 )); then
    echo "check-commit: gave up after $limit s, so nothing was let through; the next run tries again" >&2
    exit 124
  fi
  # 125-127: timeout itself could not run the check (the check exits only 0, 1 or 2): run it without the limit
  (( code >= 125 && code <= 127 )) && CHECK_COMMIT_INNER=1 exec "$BASH" "$0" "$@"
  exit "$code"
fi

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
PATH_RE+='|(^|/)panel/tone\.json(\.tmp)?$'                   # Dustin's Tone line (#114 B2), runtime state
PATH_RE+='|(^|/)compendium-details\.json$'                 # the bestiaries' own numbers (adventure loader)

# What each player enjoys and the spotlight sheets (dm-kit/players/): session zero tells the players their note is kept
# on the host's PC (review item 26, 2026-12-25). The folder's own README and template are the repo's.
NOTES_RE='^dm-kit/players/(practice/)?([^/]+\.md|spotlight-[^/]*\.json)(\.tmp)?$'
NOTES_KEEP_RE='/(README|_template)\.md$'

# Key patterns (the five the old sync scan used).
KEYS=(-e 'sk_[0-9a-f]{40,}' -e 'gh[pousr]_[A-Za-z0-9]{30,}' -e 'AKIA[0-9A-Z]{16}'
      -e '"api_key"[[:space:]]*:[[:space:]]*"[^"]+"' -e 'xi-api-key"[[:space:]]*=[[:space:]]*"[^$]')

usage() { echo "usage: $0 [--range A..B]" >&2; exit 2; }
if [[ "${1:-}" == "--range" ]]; then
  range="${2:-}"; from="${range%%..*}"; to="${range##*..}"
  [[ -z "$range" || "$from" == "$range" ]] && usage
elif [[ $# -ne 0 ]]; then
  usage
fi

# git's answers go to files here; removed at the end (by name, nothing recursive).
tmp=$(mktemp -d "${TMPDIR:-/tmp}/check-commit.XXXXXX") || { echo "check-commit: cannot make a temp folder" >&2; exit 2; }
trap 'rm -f -- "$tmp/tree" "$tmp/names" "$tmp/sizes" "$tmp/keys"; rmdir -- "$tmp" 2>/dev/null' EXIT

if [[ -n "${range:-}" ]]; then
  git rev-parse --verify -q "$to^{tree}" >"$tmp/tree" || { echo "check-commit: unknown revision $to" >&2; exit 2; }
  git rev-parse --verify -q "$from^{commit}" >/dev/null || { echo "check-commit: unknown revision $from" >&2; exit 2; }
  git diff --name-only -z --no-renames --diff-filter=ACMRT "$from" "$to" >"$tmp/names" \
    || { echo "check-commit: git diff failed" >&2; exit 2; }
else
  git write-tree >"$tmp/tree" || { echo "check-commit: cannot read the index" >&2; exit 2; }
  git diff --cached --name-only -z --no-renames --diff-filter=ACMRT >"$tmp/names" \
    || { echo "check-commit: git diff failed" >&2; exit 2; }
fi
read -r tree <"$tmp/tree"

declare -A changed=()
while IFS= read -r -d '' f; do changed["$f"]=1; done <"$tmp/names"
[[ ${#changed[@]} -eq 0 ]] && exit 0

fail=0
block() { echo "BLOCKED: $1: $2" >&2; fail=1; }

for f in "${!changed[@]}"; do
  [[ "$f" =~ $PATH_RE ]] && block "$f" "this kind of file stays on the PC (add it to .gitignore)"
  [[ "$f" =~ $NOTES_RE && ! "$f" =~ $NOTES_KEEP_RE ]] && block "$f" "a player's note or spotlight sheet stays on the PC"
done

# Sizes, from the tree being checked: "mode type object size<TAB>path".
git ls-tree -r -l -z "$tree" >"$tmp/sizes" || { echo "check-commit: git ls-tree failed" >&2; exit 2; }
while IFS= read -r -d '' line; do
  meta="${line%%$'\t'*}"; f="${line#*$'\t'}"
  [[ -n "${changed[$f]:-}" ]] || continue
  size="${meta##* }"
  [[ "$size" =~ ^[0-9]+$ ]] && (( size > LIMIT )) && block "$f" "$(( size / 1024 / 1024 )) MB is over the 5 MB limit"
done <"$tmp/sizes"

# Keys, in text files of the tree being checked ("tree:path" per hit; git grep exits 1 on no hit).
git grep -z -l -I -E "${KEYS[@]}" "$tree" -- >"$tmp/keys" 2>/dev/null
while IFS= read -r -d '' hit; do
  f="${hit#*:}"
  [[ -n "${changed[$f]:-}" ]] && block "$f" "looks like it holds a key or token"
done <"$tmp/keys"

if (( fail )); then
  echo "check-commit: nothing that must stay off GitHub was committed. Unstage with: git reset -q -- <path>" >&2
  exit 1
fi
exit 0
