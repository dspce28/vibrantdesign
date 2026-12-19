#!/bin/sh
# usage: ./run.sh <name> [args...]   bundles <name>.ts with the site's own gesture code and runs it
# Give file arguments as absolute paths: the script runs from this folder.
cd "$(dirname "$0")" || exit 1
[ -x ./node_modules/.bin/esbuild ] || npm install --no-audit --no-fund --silent >&2 || exit 1
n="$1"; shift
mkdir -p out
./node_modules/.bin/esbuild "$n.ts" --bundle --platform=node --format=esm --outfile="out/$n.mjs" --log-level=warning && node "out/$n.mjs" "$@"
