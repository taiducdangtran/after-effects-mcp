#!/usr/bin/env bash
#
# Wrap the Windows payload from build-binary.sh into a native .exe installer (NSIS).
# Cross-builds on macOS via `makensis` (brew install makensis).
#
# Usage:
#   BUN_TARGET=bun-windows-x64 scripts/build-binary.sh   # produce the payload first
#   scripts/build-exe.sh
#
# Output: release/AfterEffects-MCP-<ver>-windows-x64-setup.exe
#
# Per-user install (RequestExecutionLevel user → no admin): payload to
# %LOCALAPPDATA%\Programs\AfterEffects-MCP, CEP extension to %APPDATA%\Adobe\CEP,
# PlayerDebugMode under HKCU, then `ae-mcp.exe --install --skip-cep` registers
# the MCP client. Unsigned → Windows SmartScreen may warn ("More info > Run anyway").
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

command -v makensis >/dev/null || { echo "ERROR: makensis not found (brew install makensis)"; exit 1; }

VER="$(node -p "require('./package.json').version")"
PAYLOAD="$REPO_ROOT/release/AfterEffects-MCP-windows-x64"
[ -d "$PAYLOAD" ] || { echo "ERROR: $PAYLOAD not found — run BUN_TARGET=bun-windows-x64 scripts/build-binary.sh first."; exit 1; }
EXE_OUT="$REPO_ROOT/release/AfterEffects-MCP-${VER}-windows-x64-setup.exe"

echo "=== Building .exe v${VER} → ${EXE_OUT} ==="

WORK="$(mktemp -d)"
NSI="$WORK/installer.nsi"

cat > "$NSI" <<NSIS
Unicode True
!define APPNAME "After Effects MCP"
!define VERSION "${VER}"
Name "\${APPNAME} \${VERSION}"
OutFile "${EXE_OUT}"
RequestExecutionLevel user
InstallDir "\$LOCALAPPDATA\\Programs\\AfterEffects-MCP"
ShowInstDetails show
ShowUninstDetails show

Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Section "Install"
  ; Stop any running server first — a previous version keeps ae-mcp.exe RUNNING
  ; (launched + held open by Claude Desktop / Claude Code). Windows locks a
  ; running executable's file, so the RMDir/File below would fail on upgrade
  ; with "Error opening file for writing". Kill it, then let the OS release the
  ; lock before overwriting.
  DetailPrint "Dong server cu dang chay (neu co)..."
  nsExec::ExecToLog 'taskkill /F /T /IM ae-mcp.exe'
  Pop \$0
  Sleep 1500

  ; Wipe any previous install so the new version fully replaces it (no stale
  ; files). User data lives in ~/.ae-mcp, not here, so this is safe.
  RMDir /r "\$INSTDIR"
  SetOutPath "\$INSTDIR"
  File /r "${PAYLOAD}/*"

  ; --- CEP bridge extension ---
  DetailPrint "Cai CEP extension..."
  RMDir /r "\$APPDATA\\Adobe\\CEP\\extensions\\com.aemcp.panel"
  SetOutPath "\$APPDATA\\Adobe\\CEP\\extensions\\com.aemcp.panel"
  File /r "${PAYLOAD}/cep-extension/*"

  ; --- PlayerDebugMode so the unsigned extension loads (CSXS 8..16) ---
  WriteRegStr HKCU "Software\\Adobe\\CSXS.8"  "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.9"  "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.10" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.11" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.12" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.13" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.14" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.15" "PlayerDebugMode" "1"
  WriteRegStr HKCU "Software\\Adobe\\CSXS.16" "PlayerDebugMode" "1"

  ; --- Register the binary with the MCP client (CEP already installed above) ---
  SetOutPath "\$INSTDIR"
  DetailPrint "Dang ky MCP client..."
  nsExec::ExecToLog '"\$INSTDIR\\ae-mcp.exe" --install --skip-cep'

  ; --- Uninstaller + per-user Add/Remove Programs entry ---
  WriteUninstaller "\$INSTDIR\\uninstall.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AfterEffectsMCP" "DisplayName" "\${APPNAME}"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AfterEffectsMCP" "DisplayVersion" "\${VERSION}"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AfterEffectsMCP" "UninstallString" "\$INSTDIR\\uninstall.exe"
  WriteRegStr HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AfterEffectsMCP" "Publisher" "TGLT"

  DetailPrint "Xong. Mo After Effects > Window > Extensions > After Effects MCP, roi khoi dong lai MCP client."
SectionEnd

Section "Uninstall"
  RMDir /r "\$APPDATA\\Adobe\\CEP\\extensions\\com.aemcp.panel"
  RMDir /r "\$INSTDIR"
  DeleteRegKey HKCU "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AfterEffectsMCP"
SectionEnd
NSIS

makensis -V2 "$NSI"
rm -rf "$WORK"
echo "=== Done: ${EXE_OUT} ($(du -h "$EXE_OUT" | cut -f1)) ==="
