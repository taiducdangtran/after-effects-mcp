#!/usr/bin/env bash
#
# Push release lên GitHub Releases.
# Upload: macOS arm64 .pkg + Windows .exe
# Bỏ Intel macOS (không ai trong team dùng) + zip.
#
# Usage:
#   scripts/release-push.sh              # dùng version từ package.json
#   scripts/release-push.sh 1.0.8        # override version
#   scripts/release-push.sh --draft      # tạo draft, chưa publish
#
# Yêu cầu: gh CLI đã login (gh auth login)
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

command -v gh >/dev/null || { echo "ERROR: gh CLI not found. Install: brew install gh"; exit 1; }

# --- version & flags -------------------------------------------------------
DRAFT=0
VERSION=""
for arg in "$@"; do
  case "$arg" in
    --draft) DRAFT=1 ;;
    [0-9]*) VERSION="$arg" ;;
    *) echo "ERROR: unknown arg '$arg'"; exit 1 ;;
  esac
done
[ -z "$VERSION" ] && VERSION="$(node -p "require('./package.json').version")"
TAG="v${VERSION}"

echo "=== AfterEffects-MCP Release Push ==="
echo "Version : $VERSION"
echo "Tag     : $TAG"
echo "Draft   : $DRAFT"
echo ""

# --- files to upload -------------------------------------------------------
ARM64_PKG="release/AfterEffects-MCP-${VERSION}-macos-arm64.pkg"
WIN_EXE="release/AfterEffects-MCP-${VERSION}-windows-x64-setup.exe"

ASSETS=()
for f in "$ARM64_PKG" "$WIN_EXE"; do
  if [ -f "$f" ]; then
    ASSETS+=("$f")
    echo "  ✓ $(basename $f)  ($(du -sh "$f" | cut -f1))"
  else
    echo "  ✗ MISSING: $f"
  fi
done

[ ${#ASSETS[@]} -eq 0 ] && { echo "ERROR: no release files found. Run build-binary.sh + build-pkg.sh first."; exit 1; }
echo ""

# --- release notes ---------------------------------------------------------
NOTES_FILE="release/NOTES-v${VERSION}.md"
if [ -f "$NOTES_FILE" ]; then
  NOTES_BODY="$(cat "$NOTES_FILE")"
else
  NOTES_BODY="## AfterEffects MCP v${VERSION}

### Cài đặt
- **macOS (Apple Silicon):** Tải \`.pkg\` → double-click → chạy installer
- **Windows:** Tải \`-setup.exe\` → chạy installer

### Yêu cầu
- Adobe After Effects 2024+
- Claude Code (claude.ai/code) hoặc Claude Desktop"
fi

# --- create release --------------------------------------------------------
DRAFT_FLAG=""
[ $DRAFT -eq 1 ] && DRAFT_FLAG="--draft"

echo "Creating GitHub release $TAG..."

if gh release view "$TAG" --repo taiducdangtran/after-effects-mcp &>/dev/null; then
  echo "Tag $TAG đã tồn tại → xoá release cũ và tạo lại..."
  gh release delete "$TAG" --repo taiducdangtran/after-effects-mcp --yes --cleanup-tag 2>/dev/null || true
fi

gh release create "$TAG" \
  --repo taiducdangtran/after-effects-mcp \
  --title "AfterEffects MCP v${VERSION}" \
  --notes "$NOTES_BODY" \
  $DRAFT_FLAG \
  "${ASSETS[@]}"

echo ""
echo "=== Done ==="
if [ $DRAFT -eq 1 ]; then
  echo "Draft release tạo xong. Vào GitHub để review rồi publish."
else
  echo "Release $TAG đã publish:"
  echo "https://github.com/taiducdangtran/after-effects-mcp/releases/tag/$TAG"
fi
