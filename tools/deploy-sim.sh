#!/usr/bin/env bash
# Try deploy/deploy.sh on this machine, without a server: deploy into a sandbox directory
# and check that every file of the site lands there, byte for byte. Nothing touches /opt.
#
#   bash tools/deploy-sim.sh
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SIM="$REPO/.verify/deploy-sim"
failed=0

check() { # check <name> <command...>: passes when the command succeeds
  local name="$1"
  shift
  if "$@" >/dev/null 2>&1; then echo "PASS $name"; else echo "FAIL $name"; failed=$((failed + 1)); fi
}

rm -rf "$SIM" "$SIM.out"
bash "$REPO/deploy/deploy.sh" "$SIM" > "$SIM.out" 2>&1
echo "PASS deploy exits 0"
check "index.html is installed" cmp -s "$REPO/index.html" "$SIM/index.html"
check "config.js is installed" cmp -s "$REPO/config.js" "$SIM/config.js"
for f in "$REPO"/assets/*; do
  check "assets/$(basename "$f") is installed" cmp -s "$f" "$SIM/assets/$(basename "$f")"
done
check "nothing extra, nothing missing" [ "$(find "$SIM" -type f | wc -l)" -eq "$(find "$REPO/index.html" "$REPO/config.js" "$REPO/assets" -type f | wc -l)" ]

echo
if [ "$failed" -eq 0 ]; then echo "RESULT: ALL PASSED"; else echo "RESULT: $failed FAILED"; exit 1; fi
