// Single source of truth for "where do bundled assets live" — so the code works
// both in dev/npm (running from dist/) and inside a `bun --compile` single-file
// binary.
//
// In a compiled binary, import.meta.url points into bun's virtual filesystem
// (file:///$bunfs/root/...), so the usual resolve(dirname(import.meta.url), "..")
// yields a path that does not exist on disk. In that mode we anchor to the
// directory holding the executable, so assets (cep-extension/, scripts/,
// license.key) are shipped *next to* the binary.
//
// NOTE for After Effects: unlike Premiere, ae-mcp resolves almost nothing via
// ASSET_ROOT at runtime — presets/ are .ts (bundled into the binary), the TGLT
// catalog + brand-kit read user data (external volume / homedir), and the
// file-bridge uses os.homedir(). ASSET_ROOT is needed only by (a) the --install
// flow (to find cep-extension/ beside the binary) and (b) the license.key lookup.
// See docs/plans/distribution-packaging.md.

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

/** True only inside a bun single-file executable. */
export const isCompiled: boolean =
  import.meta.url.includes("$bunfs") || import.meta.url.includes("~BUN");

/**
 * Root directory under which bundled assets are found.
 * - dev / npm: the package root (one level above dist/, where this file lands).
 * - compiled binary: the directory containing the executable.
 */
export const ASSET_ROOT: string = isCompiled
  ? dirname(process.execPath)
  : resolve(dirname(fileURLToPath(import.meta.url)), "..");
