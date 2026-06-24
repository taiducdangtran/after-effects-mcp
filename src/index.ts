#!/usr/bin/env node
/**
 * After Effects MCP - After Effects Model Context Protocol Server
 *
 * Entry point. Handles CLI flags (--version / --install / --help) BEFORE the
 * server loads, then hands off to ./stdio-server.js (which starts the MCP server
 * as an import side-effect). The flag handling must run before that import,
 * hence the dynamic import on the server path. See docs/plans/distribution-packaging.md.
 */

import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { ASSET_ROOT } from './runtime-paths.js';
import { registerMcpClient, installSkills, type McpClient } from './install-client.js';

// Injected at build time via `bun --define __APP_VERSION__`; falls back to the
// package version when running under tsc/dev (no define).
declare const __APP_VERSION__: string | undefined;
const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
ae-mcp — MCP server for Adobe After Effects (141 tools)

Usage:
  ae-mcp                       Start the MCP server (stdio transport)
  ae-mcp --install             Install CEP extension + register with MCP client(s)
                               (Claude Desktop + Claude Code + Antigravity auto-detected)
  ae-mcp --install --client cursor    (claude | claude-code | cursor | windsurf | antigravity)
  ae-mcp --install --skip-cep  Register the client only (leave CEP install as-is)
  ae-mcp --install-cep         Install only the CEP extension into After Effects
  ae-mcp --activate KEY        Save + validate a license key (one time)
  ae-mcp --version             Show version
  ae-mcp --help                Show this help message

More info: https://github.com/taiducdangtran/after-effects-mcp
`);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  console.log(VERSION);
  process.exit(0);
}

if (args.includes('--install-cep')) {
  installCep();
  process.exit(0);
}

if (args.includes('--activate')) {
  const ai = args.indexOf('--activate');
  const { activateLicense } = await import('./license.js');
  await activateLicense(args[ai + 1] || ''); // writes the key, validates, then exits
}

if (args.includes('--install')) {
  // Step 1 — install the CEP bridge extension (copies it into After Effects'
  // extensions dir and enables PlayerDebugMode for unsigned internal use).
  // --skip-cep re-registers the client only (e.g. when the Windows .bat already
  // copied the extension, or a dev symlink should be left untouched).
  if (!args.includes('--skip-cep')) installCep();

  // Step 2 — register this binary with the chosen MCP client(s).
  const ci = args.indexOf('--client');
  const explicit = ci >= 0 ? (args[ci + 1] as McpClient) : undefined;
  if (
    explicit &&
    !['claude', 'claude-code', 'cursor', 'windsurf', 'antigravity'].includes(explicit)
  ) {
    console.error(
      `Unknown --client "${explicit}". Use: claude | claude-code | cursor | windsurf | antigravity.`,
    );
    process.exit(1);
  }

  // No --client given → register every agentic client this product targets,
  // UNCONDITIONALLY, so a fresh machine works no matter the install ORDER.
  // Gating on "the client's config already exists" silently skipped testers who
  // installed before first-launching the client — Claude Code (~/.claude.json)
  // and Claude Code running inside Google's Antigravity IDE (~/.gemini), both
  // hit on Windows June 2026. registerOne only MERGES an mcpServers entry (and
  // creates the file if absent); if a client isn't actually installed nothing
  // reads its config, so writing it is harmless. --client targets just one.
  const clients: McpClient[] = explicit
    ? [explicit]
    : (['claude', 'claude-code', 'antigravity'] as McpClient[]);

  const registrationFailed: string[] = [];
  for (const client of clients) {
    console.log(`\n→ Registering with ${client}...`);
    try {
      const results = registerMcpClient(client, process.execPath);
      for (const r of results) {
        console.log(`  ${r.created ? 'Created' : 'Updated'} ${r.configPath}`);
        if (r.backupPath) console.log(`  Backup of previous config: ${r.backupPath}`);
      }
    } catch (e) {
      // A single client's bad/locked config must NOT abort the whole install —
      // process.exit(1) here silently skipped Step 3 (skills) AND every client
      // after this one. Worst on Windows: Antigravity writes 2–3 mcp_config.json
      // files there (vs a single symlink on macOS) and ~/.claude.json can be
      // mid-rewrite, so the odds one is malformed/locked are higher. Keep going.
      registrationFailed.push(client);
      console.error(`  Skipped ${client}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // Step 3 — install the bundled AE skills into ~/.claude/skills so they're ready
  // in Claude Code immediately. Best-effort: never fail install.
  let skillsInstalled = 0;
  try {
    const { installed, targets } = installSkills(ASSET_ROOT);
    skillsInstalled = installed.length;
    if (installed.length) {
      console.log(`\n→ Installed ${installed.length} AE skills → ${targets.join(", ")}`);
    }
  } catch (e) {
    console.error(`  Skill install skipped: ${e instanceof Error ? e.message : String(e)}`);
  }

  console.log(`
✓ Install complete.

Next steps:
  1. Restart After Effects → Window > Extensions > After Effects MCP.
  2. FULLY QUIT and reopen ${clients.join(' + ')} — don't just close the window;
     quit from the system tray / menu so it reloads its config (the app rewrites
     config on exit, so a half-closed app can clobber what was just installed).
     The server appears as "ae-mcp".${skillsInstalled ? `
  3. ${skillsInstalled} AE skills are installed — in Claude Code type
     /tglt-ae-onboarding to start.` : ""}${registrationFailed.length ? `

⚠ Could not register: ${registrationFailed.join(', ')} (config missing/locked/invalid
   JSON). Skills + the other clients were still installed. Fix or delete that
   client's config, then re-run:  ae-mcp --install --skip-cep` : ""}
`);
  process.exit(0);
}

// No CLI flag → validate license, then start the MCP server. Dynamic imports so
// the heavy server module (and its main() side-effect) loads only on this path,
// after flags + the license gate. checkLicense is inert for internal builds
// (no key + enforcement off → returns instantly, no network).
const { checkLicense } = await import('./license.js');
await checkLicense();
import('./stdio-server.js').catch((err) => {
  console.error('[ae-mcp] Fatal error:', err);
  process.exit(1);
});

/** Run scripts/install-cep.sh in --copy mode (self-contained CEP install). */
function installCep(): void {
  const script = join(ASSET_ROOT, 'scripts', 'install-cep.sh');
  console.log('→ Installing CEP extension...\n');
  try {
    execSync(`bash "${script}" --copy`, { stdio: 'inherit', cwd: ASSET_ROOT });
  } catch {
    console.error(`CEP install failed. Run manually: bash "${script}" --copy`);
  }
}
