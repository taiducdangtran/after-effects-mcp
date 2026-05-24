/**
 * TGLT brand-kit loader (Phase 3 of the MOGRT pipeline).
 *
 * The brand-kit JSON is intentionally outside the repo (default: ~/tglt-brand-kit.json)
 * because brand assets — logos, sub-brand mappings, custom font names — are
 * user/machine-specific and should NOT be committed to a public fork. Override
 * the path with the env var TGLT_BRAND_KIT_PATH if needed.
 *
 * The schema is hand-crafted (no JSON-schema validator dep); we just check the
 * minimum fields callers depend on and surface a clear error if missing.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export interface BrandColor {
  hex: string;
  rgb01: [number, number, number];
  note?: string;
}

export interface BrandFont {
  postScriptName: string;
  fallback: string;
  note?: string;
}

export interface BrandKit {
  brand: string;
  fullName?: string;
  version?: number;
  colors: Record<string, BrandColor>;
  fonts: Record<string, BrandFont>;
  logo?: { primary: string | null; white: string | null; note?: string };
  templates?: { intro: string | null; outro: string | null; note?: string };
  subBrands?: Record<string, { logoPath?: string | null; note?: string }>;
}

function getBrandKitPath(): string {
  return process.env.TGLT_BRAND_KIT_PATH || path.join(os.homedir(), 'tglt-brand-kit.json');
}

let cache: { kit: BrandKit; loadedAtMs: number; sourcePath: string; mtimeMs: number } | null = null;

export function loadBrandKit(): BrandKit {
  const p = getBrandKitPath();
  if (!fs.existsSync(p)) {
    throw new Error(
      `Brand kit not found: ${p}. ` +
        `Create one (see plans.md Phase 3 schema) or set TGLT_BRAND_KIT_PATH.`
    );
  }
  const stat = fs.statSync(p);
  if (cache && cache.sourcePath === p && cache.mtimeMs === stat.mtimeMs) return cache.kit;

  const raw = fs.readFileSync(p, 'utf8');
  const parsed = JSON.parse(raw) as BrandKit;

  if (!parsed.colors || typeof parsed.colors !== 'object') {
    throw new Error(`Brand kit at ${p} missing required "colors" object.`);
  }
  if (!parsed.fonts || typeof parsed.fonts !== 'object') {
    throw new Error(`Brand kit at ${p} missing required "fonts" object.`);
  }

  cache = { kit: parsed, loadedAtMs: Date.now(), sourcePath: p, mtimeMs: stat.mtimeMs };
  return parsed;
}

export function getBrandKitPathOrHome(): string {
  return getBrandKitPath();
}
