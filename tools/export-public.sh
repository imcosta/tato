#!/usr/bin/env bash
# Copies the tree as it is committed (and nothing git ignores) into an empty
# folder, to start a public repository with a history of its own, and checks
# that nothing private went along.
#
#   tools/export-public.sh <empty folder> [git ref, default HEAD]
set -euo pipefail

dest=${1:?usage: tools/export-public.sh <empty folder> [ref]}
ref=${2:-HEAD}
root=$(git rev-parse --show-toplevel)

mkdir -p "$dest"
if [ -n "$(ls -A "$dest")" ]; then
  echo "The folder is not empty: $dest" >&2
  exit 1
fi

git -C "$root" archive "$ref" | tar -x -C "$dest"

# Words that would mean a private note about a person slipped in. The studies
# in docs/evidence.md describe their own populations and are left out of the check.
pattern='papá|\bfather\b|\bdad\b|\bmy son\b|\bhis son\b|\bhijo\b|year-old|\btherap|\bterap|neurolog|fonoaud|psic[oó]log|psycholog|\bdiagnos(is|ed|tic[oa]s?)\b|autis|\bTEA\b|\bO-[0-9]|\bR-[0-9]|perfil/|gato-voz|/home/'
if grep -rnEiI --exclude-dir=node_modules --exclude=evidence.md --exclude=export-public.sh --exclude=package-lock.json --exclude=.gitignore "$pattern" "$dest"; then
  echo >&2
  echo "Review the lines above before publishing." >&2
  exit 2
fi
echo "Exported $(git -C "$root" rev-parse --short "$ref") to $dest: $(find "$dest" -type f | wc -l) files, nothing private found."
