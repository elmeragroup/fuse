#!/usr/bin/env bash
# The current checkout owns the probes, so the same measurements work before their introduction.
set -euo pipefail
base=$(git merge-base "${1:-origin/main}" "${2:-HEAD}")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
root=$PWD
head=$root

pack() {
  pnpm exec turbo run pack --filter=@elmeragroup/fuse --filter=@elmeragroup/fuse-effect \
    --cache-dir="$root/.turbo/cache" --output-logs=errors-only
}

archive() {
  mkdir "$2"
  git archive "$1" | tar -xf - -C "$2"
  (
    cd "$2"
    pnpm --filter . --filter '@elmeragroup/fuse...' --filter '@elmeragroup/fuse-effect...' \
      install --frozen-lockfile --no-runtime
    # The checks job prunes hashes absent from its summaries before saving the shared cache.
    if [[ "${GITHUB_ACTIONS:-}" == true && -d "$root/.turbo/runs" ]]; then
      TURBO_RUN_SUMMARY=true pack
      cp .turbo/runs/*.json "$root/.turbo/runs/"
    else
      pack
    fi
  )
}

echo "Packed base $base"
archive "$base" "$work/base"
# On GitHub HEAD is a synthetic merge. Reuse the checks job's packs when its tree matches the PR.
if [[ -n "${2:-}" ]] && ! git diff --quiet HEAD "$2"; then
  head=$work/head
  archive "$2" "$head"
else
  pack
fi
# A budget failure still leaves head.json. Keep the PR report independent of the merge result.
if [[ -n "${2:-}" ]]; then
  node packages/fuse/scripts/size-limit.ts "$work/base"
  if [[ "$head" == "$root" && -f packages/fuse/.cache/size/head.json ]]; then
    cp packages/fuse/.cache/size/{head,pr}.json
  else
    node packages/fuse/scripts/size-limit.ts "$head" head
  fi
fi
NODE_ENV=production TZ=UTC node scripts/packed-compare.ts "$work/base" "$head"
