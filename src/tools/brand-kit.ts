/**
 * Tool definitions — BRAND KIT + PREMIERE-AWARE (Phase 3).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';
import { loadBrandKit, getBrandKitPathOrHome } from '../library/brandKit.js';

export const brandKitTools: ToolDef[] = [
  // ============================================
  // PHASE 3 — BRAND KIT + PREMIERE-AWARE
  // ============================================
  {
    name: 'get_brand_kit',
    description: 'Load and return the TGLT brand-kit JSON (colors, fonts, logo paths, sub-brands). Default path is ~/tglt-brand-kit.json (override with TGLT_BRAND_KIT_PATH env var). Cached in-process; file mtime invalidates the cache. Local — does not touch After Effects.',
    inputSchema: { type: 'object', properties: {} },
    localHandler: async () => {
      const kit = loadBrandKit();
      return { sourcePath: getBrandKitPathOrHome(), brandKit: kit };
    }
  },
  {
    name: 'set_default_font_tglt',
    description: 'Probe whether the TGLT brand fonts (default: SVN-Gilroy heading, BeVietnamPro-Regular body) are actually installed on this machine. AE silently substitutes "MyriadPro-Regular" when a font is missing, so we set then read-back each name to detect availability. Pass a custom fonts list to probe arbitrary fonts. Reports which fonts can be used as-is and which need a fallback.',
    inputSchema: {
      type: 'object',
      properties: {
        fonts: { type: 'array', items: { type: 'string' }, description: 'Font PostScript names to probe. Defaults to brand-kit heading + body + mono.' }
      }
    },
    localHandler: async (args: any, ctx: any) => {
      let fonts: string[] = args.fonts;
      if (!fonts || fonts.length === 0) {
        const kit = loadBrandKit();
        fonts = Object.values(kit.fonts).map((f: any) => f.postScriptName);
      }
      const script = generators.generateProbeFonts({ fonts });
      const result = await ctx.communicator.executeScript(script);
      return result;
    }
  },
  {
    name: 'apply_brand_kit_tglt',
    description: 'Apply the TGLT brand kit to a composition: set every text-layer font (heading vs. body decided by fontSize >= headingMinSize, default 36) and snap every shape-layer first fill colour to the brand primary (#C81030 = [0.784,0.063,0.188]). scope="fonts" or "colors" narrows the action; "all" does both. Reads the brand-kit JSON locally then runs ES3 mutation in AE. NOTE: the default headingMinSize=36 is calibrated for HD (1920×1080). For 4K comps where body text is commonly ≥48pt, raise headingMinSize (e.g. 72) or the body text will be misclassified as heading.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        scope: { type: 'string', enum: ['fonts', 'colors', 'all'], description: 'Which slice of the brand kit to apply. Default "all".' },
        headingMinSize: { type: 'number', description: 'fontSize threshold above which a text layer is treated as "heading" (uses heading font). Default 36.' }
      }
    },
    localHandler: async (args: any, ctx: any) => {
      const kit = loadBrandKit();
      const heading = kit.fonts.heading?.postScriptName;
      const body = kit.fonts.body?.postScriptName;
      const primary = kit.colors.primary?.rgb01;
      if (!heading || !body) throw new Error('Brand kit missing fonts.heading.postScriptName or fonts.body.postScriptName');
      if (!primary || primary.length !== 3) throw new Error('Brand kit missing colors.primary.rgb01 [r,g,b] array');
      const script = generators.generateApplyBrandKit({
        compId: args.compId,
        compName: args.compName,
        headingFont: heading,
        bodyFont: body,
        primaryColor: primary as [number, number, number],
        scope: args.scope || 'all',
        headingMinSize: args.headingMinSize
      });
      return await ctx.communicator.executeScript(script);
    }
  },
  {
    name: 'match_premiere_sequence_settings',
    description: 'Set an AE composition\'s width/height/frameRate/pixelAspect/duration to match a Premiere sequence so a rendered comp drops into the timeline without scaling or frame-rate conversion. The orchestrator (Claude) is expected to fetch the values from premiere-pro-mcp first (e.g. get_sequence_settings) and pass them here. Pure mutation: no cross-MCP IPC inside the tool.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        width: { type: 'number', description: 'Pixels' },
        height: { type: 'number', description: 'Pixels' },
        frameRate: { type: 'number', description: 'fps (e.g. 30, 29.97, 60)' },
        pixelAspectRatio: { type: 'number', description: 'PAR (default 1.0)' },
        duration: { type: 'number', description: 'Seconds. If omitted, keep current duration.' }
      },
      required: ['width', 'height', 'frameRate']
    },
    generator: generators.generateMatchSequenceSettings
  },

];
