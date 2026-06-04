/**
 * Tool definitions — EDITOR-GRADE P1/P2 (Phase 5b/5c).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const editorGradeTools: ToolDef[] = [
  // ============================================
  // PHASE 5b — EDITOR-GRADE P1
  // ============================================
  {
    name: 'apply_keylight',
    description: 'Apply Keylight (Foundry plugin, AE-bundled) chroma keyer for Style C green-screen product shots. Display name "Keylight (1.2)", matchName "Keylight 906". Common preset: keyColor={r:0,g:1,b:0}, screenGain=100, screenBalance=50, view=FINAL_RESULT, matte={clipBlack:10, clipWhite:90, screenShrinkGrow:-1, screenSoftness:1}. Note: AE does NOT have Ultra Key (that\'s Premiere-only) — Keylight is the AE keyer and gives a better matte for hair/translucents.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        keyColor: {
          type: 'object',
          description: 'Screen Colour — chroma key color in 0..1 RGB (e.g. green screen ≈ {r:0,g:1,b:0})',
          properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } }
        },
        screenGain: { type: 'number', description: '0..200, default 100 — overall matte strength' },
        screenBalance: { type: 'number', description: '0..100, default 50 — colour-channel balance' },
        despillBias: { type: 'object', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } } },
        alphaBias: { type: 'object', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } } },
        view: { type: 'string', enum: ['FINAL_RESULT', 'SOURCE', 'SOURCE_ALPHA', 'CORRECTED_SOURCE', 'CORRECTED_SOURCE_ALPHA', 'COLOUR_CORRECTION_EDGES', 'SCREEN_MATTE', 'INSIDE_MASK', 'OUTSIDE_MASK', 'COMBINED_MATTE', 'STATUS'] },
        screenPreBlur: { type: 'number', description: '0..10' },
        matte: {
          type: 'object',
          description: 'Screen Matte sub-group cleanup controls',
          properties: {
            clipBlack: { type: 'number', description: '0..100' },
            clipWhite: { type: 'number', description: '0..100' },
            clipRollback: { type: 'number', description: '0..100' },
            screenShrinkGrow: { type: 'number', description: '-10..+10' },
            screenSoftness: { type: 'number', description: '0..10' },
            screenDespotBlack: { type: 'number', description: '0..10' },
            screenDespotWhite: { type: 'number', description: '0..10' }
          }
        },
        extras: {
          type: 'object',
          description: 'Power-user escape hatch: {propertyName: value} for any top-level Keylight property',
          additionalProperties: true
        }
      }
    },
    generator: generators.generateApplyKeylight
  },
  {
    name: 'apply_warp_stabilizer',
    description: 'Apply Warp Stabilizer VFX to a layer. IMPORTANT: AE analyzes ASYNC in background — script returns immediately; the layer will show Analyzing → Stabilizing banner for 30s to several minutes. Render/preview after analysis completes will see the stabilized result. Common config: result=SMOOTH_MOTION + smoothness 50 + method=SUBSPACE_WARP + borderFraming=STABILIZE_CROP_AUTO_SCALE.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        result: { type: 'string', enum: ['SMOOTH_MOTION', 'NO_MOTION'] },
        smoothness: { type: 'number', description: '0..100, percent of motion to smooth' },
        method: { type: 'string', enum: ['POSITION', 'POSITION_SCALE_ROTATION', 'PERSPECTIVE', 'SUBSPACE_WARP'] },
        borderFraming: { type: 'string', enum: ['STABILIZE_ONLY', 'STABILIZE_CROP', 'STABILIZE_CROP_AUTO_SCALE', 'STABILIZE_SYNTHESIZE_EDGES'] },
        autoScale: {
          type: 'object',
          properties: {
            maximumScale: { type: 'number', description: '0..1000' },
            actionSafeMargin: { type: 'number', description: 'percent' }
          }
        },
        rollingShutterRipple: { type: 'string', enum: ['AUTOMATIC_REDUCTION', 'ENHANCED_REDUCTION'] }
      }
    },
    generator: generators.generateApplyWarpStabilizer
  },
  {
    name: 'set_text_animator_range',
    description: 'Create or update a Text Animator + Range Selector on a text layer with fine control. Adds any combination of property animators (opacity/position/scale/rotation/fillColor/skew/blur/tracking). Range Selector config: start/end/offset (percent), shape/easeHigh/easeLow/basedOn/units, randomizeOrder. autoStagger=keyframes Start from 0→100 over `duration` seconds → classic wipe-in. Use for animated quotes, news chyrons, staggered titles.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        animatorName: { type: 'string', description: 'If matches an existing animator on the layer, reuse it; else create new with this name' },
        properties: {
          type: 'array',
          description: 'Array of {type, value} per-character properties to animate',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['opacity', 'position', 'scale', 'rotation', 'fillColor', 'fill_color', 'fill', 'skew', 'blur', 'tracking'] },
              value: { description: 'Number for scalar properties; [x,y] or [x,y,z] for position/scale; [r,g,b] or [r,g,b,a] for fillColor' }
            },
            required: ['type', 'value']
          }
        },
        range: {
          type: 'object',
          properties: {
            start: { type: 'number' },
            end: { type: 'number' },
            offset: { type: 'number' },
            shape: { type: 'string', enum: ['SQUARE', 'RAMP_UP', 'RAMP_DOWN', 'TRIANGLE', 'ROUND', 'SMOOTH'] },
            basedOn: { type: 'string', enum: ['CHARACTERS', 'CHARACTERS_EXCL_SPACES', 'WORDS', 'LINES'] },
            units: { type: 'string', enum: ['PERCENT', 'INDEX'] },
            easeHigh: { type: 'number', description: '-100..+100' },
            easeLow: { type: 'number', description: '-100..+100' },
            randomizeOrder: { type: 'boolean' }
          }
        },
        autoStagger: {
          type: 'object',
          properties: {
            duration: { type: 'number', description: 'Seconds for Start to ramp 0→100' },
            startTime: { type: 'number', description: 'When to begin stagger (default 0)' }
          },
          required: ['duration']
        }
      },
      required: ['properties']
    },
    generator: generators.generateSetTextAnimatorRange
  },
  {
    name: 'set_audio_levels_keyframes',
    description: 'Set Audio Levels keyframes (dB) on an AV layer. Each keyframe: {time, db}. db can be a single number (mono → applied to both channels) or [leftDb, rightDb] for stereo split. Range -96..+24 dB (0 = unity). Set clearExisting=true to wipe existing keyframes first.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        keyframes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              time: { type: 'number' },
              db: { description: 'Number (mono) or [leftDb, rightDb] for stereo' }
            },
            required: ['time', 'db']
          }
        },
        clearExisting: { type: 'boolean' }
      },
      required: ['keyframes']
    },
    generator: generators.generateSetAudioLevelsKeyframes
  },
  {
    name: 'apply_audio_ducking',
    description: 'Automatically duck a music layer under a voice layer by writing 4 Audio Levels keyframes per voice region (ramp down → hold → ramp up). Defaults: normalLevelDb=0, duckedLevelDb=-12, rampSeconds=0.3. Treats voice layer as one continuous in→out region; for multi-take voice, split into separate layers or call this tool per take. AE has no waveform-based VAD — true voice activity needs Premiere Auto Ducking.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        voiceLayerIndex: { type: 'number' },
        voiceLayerName: { type: 'string' },
        musicLayerIndex: { type: 'number' },
        musicLayerName: { type: 'string' },
        normalLevelDb: { type: 'number', description: 'Music level when voice silent, default 0' },
        duckedLevelDb: { type: 'number', description: 'Music level under voice, default -12' },
        rampSeconds: { type: 'number', description: 'Fade in/out time, default 0.3' },
        clearExisting: { type: 'boolean' }
      }
    },
    generator: generators.generateApplyAudioDucking
  },

  // ============================================
  // PHASE 5c — EDITOR-GRADE P2
  // ============================================
  {
    name: 'add_shape_trim_paths',
    description: 'Add Trim Paths filter (ADBE Vector Filter - Trim) to a shape group for stroke draw-on animation (infographic lines, animated icons). Properties: start/end (0..100), offset deg, trimMultipleShapes (SIMULTANEOUSLY | INDIVIDUALLY). Pass `animate` to auto-keyframe End from fromEnd→toEnd over duration seconds — produces classic draw-on effect.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        groupIndex: { type: 'number', description: '1-based shape group index, default 1 (matches "Group 1" from add_shape_layer)' },
        start: { type: 'number', description: '0..100' },
        end: { type: 'number', description: '0..100' },
        offset: { type: 'number', description: '-360..+360 degrees' },
        trimMultipleShapes: { type: 'string', enum: ['SIMULTANEOUSLY', 'INDIVIDUALLY'] },
        animate: {
          type: 'object',
          description: 'Auto-keyframe End property for stroke draw-on. fromEnd→toEnd over duration seconds starting at startTime.',
          properties: {
            startTime: { type: 'number' },
            duration: { type: 'number' },
            fromEnd: { type: 'number', description: 'Default 0' },
            toEnd: { type: 'number', description: 'Default 100' }
          },
          required: ['startTime', 'duration']
        }
      }
    },
    generator: generators.generateAddShapeTrimPaths
  },
  {
    name: 'add_shape_repeater',
    description: 'Add Repeater filter (ADBE Vector Filter - Repeater) to a shape group for pattern instancing. Multiplies the group N times with a transform delta per copy (radial patterns, grids, etc.). transform sub-group: anchorPoint/position/scale [x,y], rotation deg, startOpacity/endOpacity 0..100. composite=ABOVE|BELOW controls stacking order.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        groupIndex: { type: 'number', description: '1-based shape group index, default 1' },
        copies: { type: 'number', description: '1..50' },
        offset: { type: 'number' },
        composite: { type: 'string', enum: ['ABOVE', 'BELOW'] },
        transform: {
          type: 'object',
          description: 'Per-copy transform delta',
          properties: {
            anchorPoint: { type: 'array', items: { type: 'number' }, description: '[x, y]' },
            position: { type: 'array', items: { type: 'number' }, description: '[x, y]' },
            scale: { type: 'array', items: { type: 'number' }, description: '[sx, sy]' },
            rotation: { type: 'number', description: 'degrees' },
            startOpacity: { type: 'number', description: '0..100' },
            endOpacity: { type: 'number', description: '0..100' }
          }
        }
      }
    },
    generator: generators.generateAddShapeRepeater
  },
  {
    name: 'render_queue_batch',
    description: 'Render a single comp with N output modules in one rq.render() call. Use for TGLT pattern: ProRes master + H264 16:9 + H264 9:16 in one go (3 files, single render). outputs[] = [{fileName, outputModule, renderSettings?}]. renderSettings from outputs[0] applies to entire rqi (AE limitation: no per-OM render settings). Blocks until all outputs done.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        outputFolder: { type: 'string', description: 'Default ~/Documents/ae-mcp-output/render' },
        outputs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              fileName: { type: 'string', description: 'Base name; AE appends extension from OM template' },
              outputModule: { type: 'string', description: 'OM template name (Lossless, H.264 - ..., etc.)' },
              renderSettings: { type: 'string', description: 'Only outputs[0] is honored (AE limitation)' }
            },
            required: ['fileName', 'outputModule']
          }
        },
        timeSpan: { type: 'string', enum: ['workArea', 'full'] },
        overwrite: { type: 'boolean' }
      },
      required: ['outputs']
    },
    generator: generators.generateRenderQueueBatch
  },
  {
    name: 'apply_lut',
    description: 'BEST-EFFORT PREP for a 3D LUT (.cube/.3dl/.look) on a layer. ⚠️ AE LIMITATION: AE does NOT permit programmatic loading of a custom LUT file from ExtendScript (verified via 3 attempts, all hang on file picker dialogs that beginSuppressDialogs cannot catch, or fail with type errors). This tool applies Lumetri Color to give the editor a ready slot, then returns the LUT file path + step-by-step manualSteps instruction for the editor to load the LUT via AE UI manually. Style C TVC color grade pipeline. Returns `prepDone:true` + `status:"manual-load-required"`.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        lutPath: { type: 'string', description: 'Absolute path to LUT file (.cube/.3dl/.look)' },
        standalone: { type: 'boolean', description: 'RETIRED (bug #11): throws if true. The standalone Apply Color LUT effect pops a native file picker that beginSuppressDialogs cannot suppress and that does NOT auto-dismiss after CEP timeout — bridge stays frozen until manual Cancel in AE. Use the default Lumetri path.' }
      },
      required: ['lutPath']
    },
    generator: generators.generateApplyLut
  },

];
