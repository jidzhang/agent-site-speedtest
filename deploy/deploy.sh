#!/usr/bin/env bash
# Sync the page code to the web server's directory. Caddy is already configured and running;
# this script only copies the site files - it never touches Caddy.
#
# Run ON the server, from the project directory (sudo when the target directory is root-owned):
#   sudo bash deploy/deploy.sh                     # -> /opt/www/html/speed
#   sudo bash deploy/deploy.sh /some/other/dir     # -> that directory instead
#
# Files deployed: index.html, config.js and everything under assets/ - a new file there
# goes out without editing this script.
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${1:-/opt/www/html/speed}"

install -d -m 755 "$DEST/assets"
install -m 644 "$SRC/index.html" "$SRC/config.js" "$DEST/"
install -m 644 "$SRC"/assets/* "$DEST/assets/"

echo "---- deployed $(date '+%Y-%m-%d %H:%M:%S') ----"
echo "from: $SRC"
echo "to:   $DEST"
ls -l "$DEST" "$DEST/assets"
