#!/usr/bin/env bash
# Internal installer for After Effects MCP (macOS).
# Double-click in Finder, or run: ./install.command [--client claude|cursor|windsurf|antigravity]
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN="$DIR/ae-mcp"

[ -x "$BIN" ] || chmod +x "$BIN" 2>/dev/null || true

# Unsigned internal build — clear Gatekeeper quarantine on the whole folder
# (binary + cep-extension) so everything will run.
xattr -dr com.apple.quarantine "$DIR" 2>/dev/null || true

echo "=== After Effects MCP installer ==="
echo "Binary: $BIN"
echo
exec "$BIN" --install "$@"
