/**
 * Tool definitions — ASSET LIBRARY INTEGRATION (Phase 2).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';
import { queryAssets, auditCoverage } from '../library/catalogQuery.js';

export const libraryTools: ToolDef[] = [
  // ============================================
  // PHASE 2 — ASSET LIBRARY INTEGRATION
  // ============================================
  {
    name: 'query_tglt_asset_library',
    description: 'Search the TGLT asset catalog (144k assets indexed at /Volumes/Hi/.../MOGRT and Library/catalog/). Filter by category (lower_third, callout_popup, transition, infographic, intro_outro, logo_reveal, title, overlay_vfx, sfx, mogrt_generic, ...), type (mogrt, ae_project, ae_graphic, video, audio, image, lut, font), keyword (matches name/path/tags), owner (ĐỨC, HUY DƯƠNG, PVH, TGLT, EDITOR), or extension. Most TGLT assets live on /Volumes/TGDG* drives that may be unmounted, so includeOffline defaults to true and each result carries an `online` flag. Local — does not touch After Effects.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Asset category (e.g. "lower_third", "transition", "callout_popup")' },
        type: { type: 'string', description: 'Technical type (e.g. "mogrt", "ae_project", "video")' },
        keyword: { type: 'string', description: 'Substring search across name, path, and tags (case-insensitive)' },
        owner: { type: 'string', description: 'Owner/editor: ĐỨC, HUY DƯƠNG, PVH, TGLT, EDITOR' },
        ext: { type: 'string', description: 'File extension without dot (e.g. "mogrt", "aep", "mp4")' },
        limit: { type: 'number', description: 'Max results (1-50). Default 10.' },
        includeOffline: { type: 'boolean', description: 'Include matches whose path is not currently reachable. Default true.' },
        sortBy: { type: 'string', enum: ['mtime', 'name', 'size'], description: 'Sort order. Default "mtime" (newest first).' }
      }
    },
    localHandler: queryAssets
  },
  {
    name: 'audit_library_coverage',
    description: 'Audit how well the TGLT catalog covers the 10 common video-edit elements (lower_third, callout, infographic, transition, end_card, logo_reveal, subscribe, quote, divider, animated_bg). Returns ok/thin/missing per element + recommendations for which generators to build. Pass mogrtOnly=true to restrict counts to type=mogrt across the catalog. Local — does not touch After Effects.',
    inputSchema: {
      type: 'object',
      properties: {
        okThreshold: { type: 'number', description: 'Count >= this is considered well-covered. Default 10.' },
        thinThreshold: { type: 'number', description: 'Count >= this but < okThreshold = "thin". Default 1.' },
        mogrtOnly: { type: 'boolean', description: 'Count only type=mogrt assets (drops .aep, .aegraphic, etc.). Default false.' },
        elements: {
          type: 'array',
          description: 'Custom element list overriding the 10 defaults. Each item: {element, categories[], description?}.',
          items: { type: 'object' }
        }
      }
    },
    localHandler: auditCoverage
  },
  {
    name: 'mogrtify_existing_aep',
    description: 'Open an existing .aep file, auto-expose default editable properties (text Source Text + shape fill colours) on the chosen comp, export as MOGRT, then close the source project without saving and restore the previously-open project. SAFETY: refuses to run if the current project has unsaved changes (pass force=true to override and discard them). Output defaults to ~/Documents/ae-mcp-output/mogrt with filename "<aepBase>__<compName>.mogrt". Inherits all export_as_mogrt gotchas (path is folder, comp invalidated after export, etc.).',
    inputSchema: {
      type: 'object',
      properties: {
        aepPath: { type: 'string', description: 'Full filesystem path to the .aep file' },
        compIndex: { type: 'number', description: '1-based index of the CompItem in the opened project. Default 1 (first comp).' },
        compName: { type: 'string', description: 'Comp name to mogrtify. Overrides compIndex.' },
        outputFolder: { type: 'string', description: 'MOGRT output folder. Default ~/Documents/ae-mcp-output/mogrt' },
        fileName: { type: 'string', description: 'Base filename. Defaults to "<aepBase>__<compName>". (Same constraint as export_as_mogrt: templateName overrides this for the on-disk name.)' },
        templateName: { type: 'string', description: 'MOGRT template name shown in Premiere. Defaults to the file base name.' },
        autoExposeProperties: { type: 'boolean', description: 'Auto-expose every text Source Text + first shape fill color on each layer. Default true.' },
        force: { type: 'boolean', description: 'Proceed even if the current project has unsaved changes (discards them). Default false.' },
        closeWithoutRestore: { type: 'boolean', description: 'After mogrtify, don’t reopen the prior project. Default false (= reopen).' }
      },
      required: ['aepPath']
    },
    generator: generators.generateMogrtifyExistingAep
  },

];
