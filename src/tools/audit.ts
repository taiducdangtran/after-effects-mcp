/**
 * Tool definitions — AUDIT (Phase 8).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const auditTools: ToolDef[] = [
  // ============================================
  // PHASE 8 — AUDIT (project health pre-delivery)
  // ============================================
  {
    name: 'audit_missing_fonts',
    description: 'Scan the WHOLE project for missing/substituted fonts. Tries the AE 24+ font API as a fast path, then falls back to walking every text layer and comparing its requested font against the installed-font list. Returns { method, hasFontsObject, haveInstalledFontList, missingFonts[], fontsInUse[], missingCount, pass }. If app.fonts is unavailable (older AE), missing-font detection is skipped and a warning is returned (only fonts-in-use are listed). No parameters — always scans the entire project.',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateAuditMissingFonts
  },
  {
    name: 'audit_missing_effects',
    description: 'Scan the WHOLE project for effects whose plugin may be missing. Lists suspectMissing (heuristic: effect.numProperties===0, the signature of an uninstalled plugin) and thirdPartyEffects (every non-Adobe matchName — the effects most likely to go missing on another machine). Returns { effectsScanned, suspectMissing[], thirdPartyEffects[], suspectMissingCount, thirdPartyCount, pass, note }. No parameters.',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateAuditMissingEffects
  },
  {
    name: 'audit_project_health',
    description: 'One-pass pre-delivery health check across the WHOLE project. Aggregates missing footage, missing fonts, suspect/3rd-party effects, expression errors, and broken comps (zero fps/duration/size) into a single report with counts, errorTotal, warningTotal, pass and deliveryReady flags. Run this before exporting/delivering a project. Expression-error scanning is bounded by maxPropertiesScanned (expressionScanTruncated flags if the cap was hit); set skipExpressionScan:true on very large projects to skip it.',
    inputSchema: {
      type: 'object',
      properties: {
        skipExpressionScan: { type: 'boolean', description: 'Skip the recursive expression-error walk (faster on huge projects). Default false.' },
        maxPropertiesScanned: { type: 'number', description: 'Cap on properties visited during the expression scan to stay under the bridge timeout. Default 4000.' }
      }
    },
    generator: generators.generateAuditProjectHealth
  },

];
