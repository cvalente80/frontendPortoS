#!/usr/bin/env bash
set -euo pipefail

SITEMAP_FILE="${1:-dist/sitemap.xml}"
ROBOTS_FILE="${2:-dist/robots.txt}"
SITE_URL="${SITE_URL:-}"
CUSTOM_DOMAIN="${CUSTOM_DOMAIN:-}"

if [ -z "$SITE_URL" ]; then
  if [ -z "$CUSTOM_DOMAIN" ]; then
    echo "SITE_URL or CUSTOM_DOMAIN must be set" >&2
    exit 1
  fi

  case "$CUSTOM_DOMAIN" in
    http://*|https://*) SITE_URL="$CUSTOM_DOMAIN" ;;
    *) SITE_URL="https://$CUSTOM_DOMAIN" ;;
  esac
fi

# Remove trailing slash from SITE_URL to avoid double slashes
SITE_URL="${SITE_URL%/}"

# Use a portable approach instead of sed -i (BSD/macOS vs GNU differences)
for file in "$SITEMAP_FILE" "$ROBOTS_FILE"; do
  if [ ! -f "$file" ]; then
    echo "SEO file not found at $file; skipping update"
    continue
  fi

  tmp_file="${file}.tmp"
  sed "s|__SITE_URL__|$SITE_URL|g" "$file" > "$tmp_file"
  mv "$tmp_file" "$file"
done
