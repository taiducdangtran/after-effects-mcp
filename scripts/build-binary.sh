#!/usr/bin/env bash
#
# Build a closed-source, self-contained distribution of the After Effects MCP
# server: the TypeScript source is compiled into a single bun executable (the
# code is opaque — no .ts/.js shipped), then assembled next to the assets the
# binary loads at runtime (cep-extension/, scripts/install-cep.sh).
#
# Usage:
#   scripts/build-binary.sh                              # host platform (macOS arm64 here)
#   BUN_TARGET=bun-windows-x64 scripts/build-binary.sh   # cross-compile
#   SKIP_OBFUSCATE=1 scripts/build-binary.sh             # fast dev build (strings readable!)
#
# Optional license gate (see src/license.ts) — baked at build time:
#   LICENSE_URL=https://ppmcp-license.<acct>.workers.dev LICENSE_ENFORCE=1 scripts/build-binary.sh
#   Defaults: no URL, enforcement OFF → the gate is inert (internal builds).
#
# Output: release/AfterEffects-MCP-<os>-<arch>/
# See docs/plans/distribution-packaging.md.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

command -v bun >/dev/null || { echo "ERROR: bun not found. Install from https://bun.sh"; exit 1; }

VER="$(node -p "require('./package.json').version")"

# --- resolve platform label + bun --target -----------------------------------
HOST_OS="$(uname -s)"; HOST_ARCH="$(uname -m)"
case "${BUN_TARGET:-}" in
  bun-windows-x64) OSLABEL="windows"; ARCHLABEL="x64"; BIN="ae-mcp.exe" ;;
  bun-linux-x64)   OSLABEL="linux";   ARCHLABEL="x64"; BIN="ae-mcp" ;;
  bun-linux-arm64) OSLABEL="linux";   ARCHLABEL="arm64"; BIN="ae-mcp" ;;
  bun-darwin-x64)  OSLABEL="macos";   ARCHLABEL="x64"; BIN="ae-mcp" ;;
  bun-darwin-arm64)OSLABEL="macos";   ARCHLABEL="arm64"; BIN="ae-mcp" ;;
  "")  # host
    case "$HOST_OS" in Darwin) OSLABEL="macos";; Linux) OSLABEL="linux";; *) OSLABEL="$HOST_OS";; esac
    case "$HOST_ARCH" in arm64|aarch64) ARCHLABEL="arm64";; x86_64) ARCHLABEL="x64";; *) ARCHLABEL="$HOST_ARCH";; esac
    BIN="ae-mcp" ;;
  *) echo "ERROR: unknown BUN_TARGET '$BUN_TARGET'"; exit 1 ;;
esac

OUT="release/AfterEffects-MCP-${OSLABEL}-${ARCHLABEL}"
echo "=== Building After Effects MCP v${VER} → ${OUT} (${BUN_TARGET:-host}) ==="

rm -rf "$OUT"
mkdir -p "$OUT"

# --- compile the server into a single opaque binary --------------------------
TARGET_ARG=()
[ -n "${BUN_TARGET:-}" ] && TARGET_ARG=(--target "$BUN_TARGET")

# Optional license gate baked at build time (see src/license.ts).
# LICENSE_CACHE_SECRET signs the local activation cache so it can't be hand-edited
# to forge a fresh timestamp. MUST stay stable across releases. Resolution order:
# env var → committed .license-cache-secret file → auto-generate once (enforced
# builds). The file is committed to this PRIVATE repo so git is the backup.
SECRET_FILE="$REPO_ROOT/.license-cache-secret"
if [ -z "${LICENSE_CACHE_SECRET:-}" ] && [ -f "$SECRET_FILE" ]; then
  LICENSE_CACHE_SECRET="$(cat "$SECRET_FILE")"
  echo "Using license cache secret from $SECRET_FILE"
fi
if [ -z "${LICENSE_CACHE_SECRET:-}" ] && [ "${LICENSE_ENFORCE:-0}" = "1" ]; then
  command -v openssl >/dev/null || { echo "ERROR: openssl needed to generate a cache secret"; exit 1; }
  LICENSE_CACHE_SECRET="$(openssl rand -hex 32)"
  printf '%s' "$LICENSE_CACHE_SECRET" > "$SECRET_FILE"
  chmod 600 "$SECRET_FILE"
  echo "Generated a new license cache secret → $SECRET_FILE (KEEP it; reuse for all releases)."
fi
LIC_DEFINE=(
  --define "__LICENSE_URL__=\"${LICENSE_URL:-}\""
  --define "__LICENSE_ENFORCE__=\"${LICENSE_ENFORCE:-0}\""
  --define "__LICENSE_CACHE_SECRET__=\"${LICENSE_CACHE_SECRET:-}\""
)

if [ "${SKIP_OBFUSCATE:-0}" = "1" ]; then
  # Fast path (dev iteration): minify only. NOTE: --minify mangles identifiers
  # but NOT string contents, so the embedded ExtendScript/JSX + comments stay
  # readable via `strings`. Do NOT ship this build to outsiders.
  echo "(SKIP_OBFUSCATE=1 → minify-only, strings readable)"
  bun build ./src/index.ts \
    --compile --minify \
    ${TARGET_ARG[@]+"${TARGET_ARG[@]}"} \
    --define "__APP_VERSION__=\"$VER\"" \
    "${LIC_DEFINE[@]}" \
    --outfile "$OUT/$BIN"
else
  # Distribution path: bundle → obfuscate → compile. The obfuscator base64-encodes
  # every string literal into a string array, so the embedded ExtendScript, tool
  # logic and dev comments do NOT appear in `strings` on the shipped binary.
  # (string-array encoding only; control-flow-flattening/dead-code OFF to avoid
  # runtime breakage + bloat. bunx fetches the pinned tool on first run.)
  echo "(obfuscating — encodes ExtendScript/strings; ~12s)"
  WORK="$(mktemp -d)"
  bun build ./src/index.ts --target=bun \
    --define "__APP_VERSION__=\"$VER\"" \
    "${LIC_DEFINE[@]}" \
    --outfile "$WORK/bundle.js"
  bunx javascript-obfuscator@5.4.3 "$WORK/bundle.js" \
    --output "$WORK/bundle.obf.js" \
    --compact true \
    --string-array true --string-array-encoding base64 --string-array-threshold 1 \
    --split-strings true --split-strings-chunk-length 10 \
    --identifier-names-generator hexadecimal \
    --control-flow-flattening false --dead-code-injection false \
    --self-defending false --rename-globals false
  bun build "$WORK/bundle.obf.js" \
    --compile \
    ${TARGET_ARG[@]+"${TARGET_ARG[@]}"} \
    --outfile "$OUT/$BIN"
  rm -rf "$WORK"
fi

# --- assemble runtime assets next to the binary ------------------------------
# The binary resolves these via ASSET_ROOT = dirname(execPath) (see
# src/runtime-paths.ts), so they MUST sit beside the executable.
cp -R cep-extension "$OUT/cep-extension"
mkdir -p "$OUT/scripts"
cp scripts/install-cep.sh "$OUT/scripts/install-cep.sh"

# AE skills → bundled so `--install` can drop them into ~/.claude/skills (see
# installSkills() in src/install-client.ts). Source is .claude/skills/ (Claude
# Code project-scoped location, same convention as premiere-pro-mcp); bundled
# output stays `skills/` beside the binary. Drop .DS_Store + any symlinks so
# only real skill folders travel; harmless if the source dir is absent.
if [ -d .claude/skills ]; then
  cp -R .claude/skills "$OUT/skills"
  find "$OUT/skills" -name ".DS_Store" -delete 2>/dev/null || true
  find "$OUT/skills" -type l -delete 2>/dev/null || true
fi

# User-facing installer — pick the script that matches the target OS.
case "$OSLABEL" in
  windows)
    cp scripts/dist-install.bat "$OUT/install.bat"
    cp scripts/dist-HUONG-DAN-windows.txt "$OUT/HUONG-DAN-CAI-DAT.txt"
    INSTALLER="install.bat (double-click in Explorer)" ;;
  macos)
    cp scripts/dist-install.command "$OUT/install.command"
    chmod +x "$OUT/install.command"
    cp scripts/dist-HUONG-DAN-macos.txt "$OUT/HUONG-DAN-CAI-DAT.txt"
    INSTALLER="./install.command (double-click in Finder or run in Terminal)" ;;
  *)  # linux / other — reuse the bash installer + macOS guide
    cp scripts/dist-install.command "$OUT/install.sh"
    chmod +x "$OUT/install.sh"
    cp scripts/dist-HUONG-DAN-macos.txt "$OUT/HUONG-DAN-CAI-DAT.txt"
    INSTALLER="./install.sh" ;;
esac

cat > "$OUT/README-INTERNAL.txt" <<EOF
After Effects MCP v${VER} — internal build (${OSLABEL}-${ARCHLABEL})

Install:
  ${INSTALLER}

What it does:
  - Installs the CEP bridge extension into After Effects (enables debug mode).
  - Registers this binary with your MCP client (Claude Desktop by default).
    Pick another client: append  --client cursor  ,  --client windsurf  or  --client antigravity.

After install:
  1. Restart After Effects > Window > Extensions > After Effects MCP.
  2. Restart your MCP client. The server appears as "ae-mcp" (143 tools).

The ${BIN} binary is self-contained (no Node needed). Do not move it out of
this folder during install — it loads cep-extension/ and scripts/ from beside
itself. (After install, the CEP extension is copied into After Effects' own
dir and the binary is registered by absolute path, so it no longer needs its
siblings at runtime.)
EOF

echo
echo "=== Done. Contents: ==="
ls -lhR "$OUT" | head -40
echo
echo "Binary size: $(du -h "$OUT/$BIN" | cut -f1)"
