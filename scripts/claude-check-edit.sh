#!/usr/bin/env bash
# Claude Code PostToolUse hook (wired in .claude/settings.json).
# After Claude edits a TypeScript file, type-check the project and lint that file.
# Exit 2 sends the errors back to Claude so it fixes them in the same turn; the
# edit itself has already happened. Takes about 5 s. The full build is not run
# here: run `npm run build` once when a task is finished (see AGENTS.md).
set -uo pipefail

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null) || exit 0

case "$file" in
  "$root"/node_modules/* | "$root"/.next/*) exit 0 ;;
  "$root"/*.ts | "$root"/*.tsx) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0
cd "$root" || exit 0
[ -x node_modules/.bin/tsc ] || exit 0 # fresh clone, nothing installed yet

failed=0
if ! types=$(node_modules/.bin/tsc --noEmit 2>&1); then
  failed=1
  printf 'Type errors:\n%s\n' "$(head -n 30 <<<"$types")" >&2
fi
if ! lint=$(node_modules/.bin/eslint --quiet "$file" 2>&1); then
  failed=1
  printf 'Lint errors:\n%s\n' "$(head -n 30 <<<"$lint")" >&2
fi
[ "$failed" -eq 0 ] || exit 2
