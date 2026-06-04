/**
 * Tool definitions — MASK + TRACK MATTE + LUMETRI.
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const maskTools: ToolDef[] = [
  // ============================================
  // MASK + TRACK MATTE TOOLS (Phase 5a)
  // ============================================
  {
    name: 'add_mask',
    description: 'Add a rectangle / ellipse / bezier path mask to a layer with optional feather, mode, inverted, opacity. Use for lower-third blur edges, reveal mask, vignette callout. Coords are in layer-source pixels (top-left = 0,0).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        shape: {
          type: 'string',
          enum: ['rect', 'ellipse', 'path'],
          description: 'rect/ellipse use bounds; path uses points array'
        },
        bounds: {
          type: 'object',
          description: 'Required for rect/ellipse. {x,y,width,height} in layer pixels.',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number' },
            height: { type: 'number' }
          }
        },
        points: {
          type: 'array',
          description: 'Required for shape=path. Array of [x,y] vertices.',
          items: { type: 'array', items: { type: 'number' } }
        },
        closed: { type: 'boolean', description: 'Default true' },
        feather: { type: 'number', description: 'Feather radius in pixels (uniform x/y)' },
        mode: {
          type: 'string',
          enum: ['NONE', 'ADD', 'SUBTRACT', 'INTERSECT', 'LIGHTEN', 'DARKEN', 'DIFFERENCE'],
          description: 'Mask blending mode. Default ADD.'
        },
        inverted: { type: 'boolean' },
        opacity: { type: 'number', description: '0-100, default 100' },
        name: { type: 'string', description: 'Optional mask name' }
      },
      required: ['shape']
    },
    generator: generators.generateAddMask
  },
  {
    name: 'set_track_matte',
    description: 'Set track matte type on a layer; matte source is the layer immediately above in the stack (classic AE semantics). Use ALPHA for masking by transparency, LUMA for masking by brightness. Inverted variants reverse the matte.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        type: {
          type: 'string',
          enum: ['NONE', 'ALPHA', 'ALPHA_INVERTED', 'LUMA', 'LUMA_INVERTED'],
          description: 'Track matte type. NONE removes the matte.'
        }
      },
      required: ['type']
    },
    generator: generators.generateSetTrackMatte
  },
  {
    name: 'apply_lumetri',
    description: 'Apply Lumetri Color (ADBE SynthAperture) with structured Basic/Creative/Vignette params. Style B presenter skin grade, Style C brand-tone TVC, Style A cinematic look. Omit a param to keep AE default. Each setter is fault-tolerant if a sub-property name shifts between AE versions.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        basic: {
          type: 'object',
          description: 'Basic Correction section',
          properties: {
            exposure: { type: 'number', description: 'Stops, -5 to +5' },
            contrast: { type: 'number', description: '-100 to +100' },
            highlights: { type: 'number' },
            shadows: { type: 'number' },
            whites: { type: 'number' },
            blacks: { type: 'number' },
            saturation: { type: 'number', description: '0-200, 100 = unchanged' },
            temperature: { type: 'number', description: '-100 to +100' },
            tint: { type: 'number', description: '-100 to +100' }
          }
        },
        creative: {
          type: 'object',
          description: 'Creative section',
          properties: {
            intensity: { type: 'number', description: 'Look intensity 0-200' },
            sharpen: { type: 'number' },
            vibrance: { type: 'number' },
            fadedFilm: { type: 'number', description: '0-100' }
          }
        },
        vignette: {
          type: 'object',
          description: 'Vignette section. NOTE: In AE Lumetri the Vignette Amount range is -5..+5 stops (NOT -100..+100 like Premiere).',
          properties: {
            amount: { type: 'number', description: 'STOPS, -5 to +5 (negative = darker)' },
            midpoint: { type: 'number', description: '0-100' },
            roundness: { type: 'number', description: '-100 to +100' },
            feather: { type: 'number', description: '0-100' }
          }
        }
      }
    },
    generator: generators.generateApplyLumetri
  },

];
