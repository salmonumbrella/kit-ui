#!/usr/bin/env bash
set -euo pipefail

# Keep untouched legacy pages out of the check. With no paths kennlint
# scans every tracked page, even when -changed is set.
base=$(git rev-parse --verify --end-of-options "${1-HEAD}^{commit}")
paths=$(mktemp)
trap 'rm -f "$paths"' EXIT
git diff --name-only -z --diff-filter=ACMRT "$base" -- ':(icase)*.md' > "$paths"

files=()
while IFS= read -r -d '' file; do
  files+=("$file")
done < "$paths"
[[ -s $paths ]] || exit 0

if ! go run go.kenn.io/kit/cmd/kennlint@v0.71.0 frontmatter -changed "$base" -- "${files[@]}"; then
  echo 'Check the OKF header and update generated.at for substantive edits. See https://github.com/kenn-io/kit/blob/main/docs/adopting-docs.md' >&2
  exit 1
fi
