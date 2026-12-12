#!/usr/bin/env bash
# Deploy agent-site-speedtest (a pure static site) with Caddy on Ubuntu / Debian.
#
# Run ON the server, from the copied project directory:
#   sudo bash deploy/deploy.sh                     # serves on port 8080
#   sudo bash deploy/deploy.sh speed.example.com   # HTTPS for that domain (DNS must point here, ports 80/443 open)
#
# Steps:
#   1. install Caddy if missing
#   2. copy site files to /var/www/agent-site-speedtest
#   3. replace the marked site block in /etc/caddy/Caddyfile (a backup is kept until the config validates)
#   4. validate and reload Caddy
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
WEBROOT=/var/www/agent-site-speedtest
ADDR="${1:-:8080}"
MARK_BEGIN="# >>> agent-site-speedtest >>>"
MARK_END="# <<< agent-site-speedtest <<<"

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run with sudo: sudo bash deploy/deploy.sh" >&2
  exit 1
fi

if ! command -v caddy >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' -o /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

install -d -m 755 "$WEBROOT/assets"
install -m 644 "$SRC/index.html" "$WEBROOT/index.html"
install -m 644 "$SRC/config.js" "$WEBROOT/config.js"
install -m 644 "$SRC/assets/app.js" "$WEBROOT/assets/app.js"
install -m 644 "$SRC/assets/i18n.js" "$WEBROOT/assets/i18n.js"
install -m 644 "$SRC/assets/style.css" "$WEBROOT/assets/style.css"

touch /etc/caddy/Caddyfile
cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-agent-site-speedtest
sed -i "/^$(printf '%s' "$MARK_BEGIN" | sed 's/[&/]/\\&/g')$/,/^$(printf '%s' "$MARK_END" | sed 's/[&/]/\\&/g')$/d" /etc/caddy/Caddyfile
sed "s|^:8080 {|$ADDR {|" "$SRC/deploy/caddy-site-block.conf" >> /etc/caddy/Caddyfile

if caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
  rm -f /etc/caddy/Caddyfile.bak-agent-site-speedtest
else
  echo "Caddyfile validation failed - the previous config was restored, nothing changed" >&2
  mv /etc/caddy/Caddyfile.bak-agent-site-speedtest /etc/caddy/Caddyfile
  exit 1
fi

systemctl enable --now caddy >/dev/null 2>&1 || true
systemctl reload caddy 2>/dev/null || systemctl restart caddy

echo "---- deployed ----"
echo "site address: $ADDR"
echo "webroot: $WEBROOT"
case "$ADDR" in
  :*) curl -s -o /dev/null -w "local http check: %{http_code}\n" "http://127.0.0.1$ADDR/index.html" ;;
  *)  echo "domain mode: Caddy will fetch a certificate for $ADDR (needs DNS pointed here and ports 80/443 open)" ;;
esac
