#!/bin/bash
#
# After Effects MCP — CEP extension installer.
#
# Default: symlink the repo's cep-extension/ into the CEP extensions dir (dev).
#   --copy : copy the files instead (self-contained — used by the distribution
#            installer so the extension does not depend on the repo staying put).
#
set -e

EXTENSION_NAME="com.aemcp.panel"
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXTENSION_DIR="$PROJECT_DIR/cep-extension"

# Detect OS → CEP extensions directory
if [[ "$OSTYPE" == "darwin"* ]]; then
  CEP_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" || "$OSTYPE" == "cygwin" ]]; then
  CEP_DIR="$APPDATA/Adobe/CEP/extensions"
else
  echo "Unsupported OS: $OSTYPE"
  exit 1
fi
INSTALL_DIR="$CEP_DIR/$EXTENSION_NAME"

echo "After Effects MCP — CEP Extension Installer"
echo "==========================================="
echo "Source:      $EXTENSION_DIR"
echo "Destination: $INSTALL_DIR"
echo ""

if [ ! -d "$EXTENSION_DIR" ]; then
  echo "Error: Extension directory not found: $EXTENSION_DIR"
  exit 1
fi

# Enable unsigned extensions (CEP reads PlayerDebugMode per CSXS major version).
if [[ "$OSTYPE" == "darwin"* ]]; then
  echo "Enabling CEP debug mode (CSXS 8-16)..."
  for v in 8 9 10 11 12 13 14 15 16; do
    defaults write com.adobe.CSXS.$v PlayerDebugMode 1 2>/dev/null || true
  done
fi

mkdir -p "$CEP_DIR"

# Remove any existing install (dir or symlink)
if [ -e "$INSTALL_DIR" ] || [ -L "$INSTALL_DIR" ]; then
  echo "Removing existing installation..."
  rm -rf "$INSTALL_DIR"
fi

if [ "$1" == "--copy" ]; then
  echo "Copying extension files (self-contained)..."
  cp -R "$EXTENSION_DIR" "$INSTALL_DIR"
  # Unsigned internal build — clear Gatekeeper quarantine so the panel loads.
  [[ "$OSTYPE" == "darwin"* ]] && xattr -dr com.apple.quarantine "$INSTALL_DIR" 2>/dev/null || true
else
  echo "Creating symlink (development mode)..."
  ln -s "$EXTENSION_DIR" "$INSTALL_DIR"
fi

echo ""
echo "✓ Installation complete!"
echo ""
echo "To use the extension:"
echo "  1. Start (or restart) After Effects 2024 or later"
echo "  2. Go to Window > Extensions > After Effects MCP"
echo "  3. The panel auto-starts and begins listening for commands"
echo ""
