#!/usr/bin/env bash
# Write a fresh build version to js/version.js (baked into the code a player
# loaded) and version.json (what the server has now). The game compares the
# two; see js/update.js and DEC-009. Run by .githooks/pre-commit.
set -e
cd "$(git rev-parse --show-toplevel)"
v="$(date -u +%Y%m%d%H%M%S)"
# Every file the page loads, so "Update" can refresh each one in the cache.
files="$( { echo index.html; git ls-files css js assets; git diff --cached --name-only --diff-filter=A -- css js assets; } \
  | grep -vE '\.(md|DS_Store)$' | sort -u | sed 's/.*/"&"/' | paste -sd, - )"
printf 'export const VERSION = "%s";\n' "$v" > js/version.js
printf '{ "v": "%s",\n  "files": [%s] }\n' "$v" "$files" > version.json
echo "stamped build $v"
