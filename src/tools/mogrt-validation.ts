/**
 * Tool definitions — MOGRT VALIDATION (Phase 0).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const mogrtValidationTools: ToolDef[] = [
  // ============================================
  // PHASE 0 — MOGRT VALIDATION & ESSENTIAL GRAPHICS
  // ============================================
  {
    name: 'validate_for_mogrt_export',
    description: 'Pre-flight check before exporting a composition as MOGRT. Scans the comp for 6 known MOGRT-breaking conditions: (L1) non-Adobe 3rd-party effects, (L2) non-Normal blending modes, (L3) cross-comp expressions, (L4) fonts in use (warn if not Adobe Fonts), (L5) audio + Responsive Design Time desync risk, (L6) AE version (Premiere must be >= AE version). Also warns if no properties are exposed to Essential Graphics.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' }
      }
    },
    generator: generators.generateValidateForMogrtExport
  },
  {
    name: 'inspect_essential_graphics_panel',
    description: 'List the properties currently exposed on the Essential Graphics panel for a composition. A MOGRT exported from a comp with zero exposed properties will be uneditable in Premiere.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' }
      }
    },
    generator: generators.generateInspectEssentialGraphicsPanel
  },
  {
    name: 'add_property_to_essential_graphics',
    description: 'Expose a layer property to the Essential Graphics panel so editors can change it in Premiere after the MOGRT is imported. Common properties: "Source Text", "Position", "Scale", "Rotation", "Opacity", "Anchor Point". You can also pass a full AE matchName path (e.g. "ADBE Effect Parade/ADBE Drop Shadow/ADBE Drop Shadow-0002").',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string', description: 'Property name or AE path (e.g. "Source Text", "Position", or a full matchName path)' },
        displayName: { type: 'string', description: 'Optional custom name shown in Essential Graphics' }
      },
      required: ['property']
    },
    generator: generators.generateAddPropertyToEssentialGraphics
  },

];
