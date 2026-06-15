#!/usr/bin/env bash
#
# Wrap the macOS payload from build-binary.sh into a native .pkg installer.
#
# Usage:
#   scripts/build-binary.sh            # produce release/AfterEffects-MCP-macos-arm64/ first
#   scripts/build-pkg.sh [arch]        # arch defaults to arm64
#
# Output: release/AfterEffects-MCP-<ver>-macos-<arch>.pkg
#
# The payload installs to /Library/Application Support/AfterEffects-MCP (a fixed,
# stable path so the MCP-client registration written by `ae-mcp --install`
# points at a binary that won't move). A postinstall script clears Gatekeeper
# quarantine and runs the binary's own installer AS THE LOGGED-IN USER (pkg
# scripts run as root; CEP + client config must land in the user's home).
#
# Unsigned (no Developer ID) → Gatekeeper blocks with "Apple cannot verify...".
# On macOS 15 (Sequoia) / 26 (Tahoe) the old "right-click > Open" trick does NOT
# work for .pkg files. Install via one of:
#   • System Settings → Privacy & Security → "Open Anyway", or
#   • xattr -dr com.apple.quarantine <file>.pkg   (then double-click), or
#   • sudo installer -pkg <file> -target /        (CLI bypasses Gatekeeper)
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

command -v pkgbuild   >/dev/null || { echo "ERROR: pkgbuild not found (need macOS)"; exit 1; }
command -v productbuild >/dev/null || { echo "ERROR: productbuild not found (need macOS)"; exit 1; }

VER="$(node -p "require('./package.json').version")"
ARCH="${1:-arm64}"
PAYLOAD="release/AfterEffects-MCP-macos-${ARCH}"
[ -d "$PAYLOAD" ] || { echo "ERROR: $PAYLOAD not found — run scripts/build-binary.sh first."; exit 1; }

IDENT="com.aemcp.installer"
INSTALL_LOCATION="/Library/Application Support/AfterEffects-MCP"
PKG_OUT="release/AfterEffects-MCP-${VER}-macos-${ARCH}.pkg"

echo "=== Building .pkg v${VER} (${ARCH}) → ${PKG_OUT} ==="

WORK="$(mktemp -d)"
SCRIPTS="$WORK/scripts"
mkdir -p "$SCRIPTS"

# postinstall: runs as root. Clear quarantine, then register as the console user.
cat > "$SCRIPTS/postinstall" <<'POST'
#!/bin/bash
set -u
DEST="/Library/Application Support/AfterEffects-MCP"
BIN="$DEST/ae-mcp"
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null || true
chmod +x "$BIN" 2>/dev/null || true

# pkg scripts run as root; install CEP + register the MCP client for the user
# who is actually logged in at the console (not root).
CONSOLE_USER="$(stat -f%Su /dev/console 2>/dev/null || true)"
if [ -n "$CONSOLE_USER" ] && [ "$CONSOLE_USER" != "root" ] && [ -x "$BIN" ]; then
  CONSOLE_UID="$(id -u "$CONSOLE_USER" 2>/dev/null || echo)"
  if [ -n "$CONSOLE_UID" ]; then
    launchctl asuser "$CONSOLE_UID" sudo -u "$CONSOLE_USER" "$BIN" --install \
      >"/tmp/aemcp-postinstall.log" 2>&1 || true
  fi
fi
exit 0
POST
chmod +x "$SCRIPTS/postinstall"

# preinstall: wipe any previous install so the new version fully replaces it
# (removes stale files). Fixed path; user data lives in ~/.ae-mcp (untouched).
cat > "$SCRIPTS/preinstall" <<'PRE'
#!/bin/bash
DEST="/Library/Application Support/AfterEffects-MCP"
[ -d "$DEST" ] && /bin/rm -rf "$DEST"
exit 0
PRE
chmod +x "$SCRIPTS/preinstall"

# Component package (payload + scripts).
pkgbuild \
  --root "$PAYLOAD" \
  --identifier "$IDENT" \
  --version "$VER" \
  --install-location "$INSTALL_LOCATION" \
  --scripts "$SCRIPTS" \
  "$WORK/component.pkg"

# Distribution wrapper (nicer installer window + title).
cat > "$WORK/distribution.xml" <<DIST
<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
  <title>After Effects MCP v${VER}</title>
  <welcome mime-type="text/plain">Cài After Effects MCP (server + CEP bridge). Sau khi cài: mở After Effects > Window > Extensions > After Effects MCP, rồi khởi động lại MCP client.</welcome>
  <options customize="never" require-scripts="true"/>
  <choices-outline><line choice="default"/></choices-outline>
  <choice id="default"><pkg-ref id="${IDENT}"/></choice>
  <pkg-ref id="${IDENT}" version="${VER}">component.pkg</pkg-ref>
</installer-gui-script>
DIST

productbuild \
  --distribution "$WORK/distribution.xml" \
  --package-path "$WORK" \
  "$PKG_OUT"

rm -rf "$WORK"
echo "=== Done: ${PKG_OUT} ($(du -h "$PKG_OUT" | cut -f1)) ==="
echo "NOTE: unsigned. On macOS 15/26 'right-click > Open' does NOT work for .pkg. Install via:"
echo "  • System Settings → Privacy & Security → 'Open Anyway', or"
echo "  • xattr -dr com.apple.quarantine \"${PKG_OUT}\"   (then double-click), or"
echo "  • sudo installer -pkg \"${PKG_OUT}\" -target /    (CLI bypasses Gatekeeper)"
