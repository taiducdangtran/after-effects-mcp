/**
 * Tool definitions — KEYFRAME.
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const keyframeTools: ToolDef[] = [
  // ============================================
  // KEYFRAME TOOLS
  // ============================================
  {
    name: 'set_keyframe',
    description: 'Set a keyframe on a property',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string', description: 'Property name (e.g., "position", "scale", "opacity")' },
        time: { type: 'number', description: 'Time in seconds' },
        value: {
          description: 'Property value: a number (scalar like opacity/rotation), an array of numbers (e.g. [x,y] or [x,y,z] for position/scale/anchor), or a string',
          oneOf: [
            { type: 'number' },
            { type: 'string' },
            { type: 'array', items: { type: 'number' } }
          ]
        }
      },
      required: ['property', 'time', 'value']
    },
    generator: generators.generateSetKeyframe
  },
  {
    name: 'set_keyframe_advanced',
    description: 'Set a keyframe with easing options',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        time: { type: 'number' },
        value: {
          description: 'Property value: a number, an array of numbers (e.g. [x,y]), or a string',
          oneOf: [
            { type: 'number' },
            { type: 'string' },
            { type: 'array', items: { type: 'number' } }
          ]
        },
        inType: { type: 'string', enum: ['LINEAR', 'BEZIER', 'HOLD'] },
        outType: { type: 'string', enum: ['LINEAR', 'BEZIER', 'HOLD'] },
        inEase: { type: 'object', properties: { speed: { type: 'number' }, influence: { type: 'number' } } },
        outEase: { type: 'object', properties: { speed: { type: 'number' }, influence: { type: 'number' } } }
      },
      required: ['property', 'time', 'value']
    },
    generator: generators.generateSetKeyframeAdvanced
  },
  {
    name: 'apply_easy_ease',
    description: 'Apply easy ease to keyframes',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        keyframeIndex: { type: 'number', description: 'Specific keyframe (optional, applies to all if omitted)' },
        type: { type: 'string', enum: ['IN', 'OUT', 'BOTH'] }
      },
      required: ['property']
    },
    generator: generators.generateApplyEasyEase
  },
  {
    name: 'set_temporal_ease',
    description: 'Set temporal ease on a keyframe',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        keyframeIndex: { type: 'number' },
        inSpeed: { type: 'number' },
        inInfluence: { type: 'number' },
        outSpeed: { type: 'number' },
        outInfluence: { type: 'number' }
      },
      required: ['property', 'keyframeIndex']
    },
    generator: generators.generateSetTemporalEase
  },
  {
    name: 'offset_keyframes',
    description: 'Offset all keyframes in time',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        offset: { type: 'number', description: 'Time offset in seconds' }
      },
      required: ['property', 'offset']
    },
    generator: generators.generateOffsetKeyframes
  },
  {
    name: 'scale_keyframe_timing',
    description: 'Scale keyframe timing (speed up or slow down)',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        scale: { type: 'number', description: 'Scale factor (2 = twice as slow, 0.5 = twice as fast)' },
        anchorTime: { type: 'number', description: 'Anchor point for scaling' }
      },
      required: ['property', 'scale']
    },
    generator: generators.generateScaleKeyframeTiming
  },
  {
    name: 'reverse_keyframes',
    description: 'Reverse keyframe order',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' }
      },
      required: ['property']
    },
    generator: generators.generateReverseKeyframes
  },
  {
    name: 'copy_keyframes',
    description: 'Copy keyframes from one property to another',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        sourceLayerIndex: { type: 'number' },
        sourceLayerName: { type: 'string' },
        sourceProperty: { type: 'string' },
        targetLayerIndex: { type: 'number' },
        targetLayerName: { type: 'string' },
        targetProperty: { type: 'string' },
        timeOffset: { type: 'number' }
      },
      required: ['sourceProperty']
    },
    generator: generators.generateCopyKeyframes
  },
  {
    name: 'get_keyframes',
    description: 'Get all keyframes from a property',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' }
      },
      required: ['property']
    },
    generator: generators.generateGetKeyframes
  },

];
