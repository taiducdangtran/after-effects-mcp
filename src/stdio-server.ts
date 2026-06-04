/**
 * AE-MCP Stdio Server
 *
 * MCP server implementation using stdio transport.
 * Handles all tool definitions and communication with After Effects.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema
} from '@modelcontextprotocol/sdk/types.js';

import { FileCommunicator } from './ae-integration/file-communicator.js';
import * as generators from './ae-integration/scriptGenerator.js';
import { createErrorResponse } from './ae-integration/errorHandler.js';
import { queryAssets, auditCoverage } from './library/catalogQuery.js';
import { loadBrandKit, getBrandKitPathOrHome } from './library/brandKit.js';
import { Logger } from './types/mcpTypes.js';

// Create logger
const logger: Logger = {
  debug: (msg, meta) => console.error(`[DEBUG] ${msg}`, meta ? JSON.stringify(meta) : ''),
  info: (msg, meta) => console.error(`[INFO] ${msg}`, meta ? JSON.stringify(meta) : ''),
  warn: (msg, meta) => console.error(`[WARN] ${msg}`, meta ? JSON.stringify(meta) : ''),
  error: (msg, meta) => console.error(`[ERROR] ${msg}`, meta ? JSON.stringify(meta) : '')
};

// Tool definitions
const TOOLS = [
  // ============================================
  // PROJECT TOOLS
  // ============================================
  {
    name: 'create_project',
    description: 'Create a new After Effects project',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Optional project name' }
      }
    },
    generator: generators.generateCreateProject
  },
  {
    name: 'open_project',
    description: 'Open an existing After Effects project',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the project file' }
      },
      required: ['path']
    },
    generator: generators.generateOpenProject
  },
  {
    name: 'save_project',
    description: 'Save the current project. Pass path to Save As that location (parent folders are auto-created). Omit path to overwrite an already-saved project in place; if the project was never saved (Untitled) and no path is given, it auto-saves to ~/Documents/ae-mcp-output/Untitled_<timestamp>.aep instead of failing.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Filesystem path for the .aep file. Optional: omit to overwrite in place (or auto-save an Untitled project to ~/Documents/ae-mcp-output/). Parent folders are created automatically.' }
      }
    },
    generator: generators.generateSaveProject
  },
  {
    name: 'close_project',
    description: 'Close the current project',
    inputSchema: {
      type: 'object',
      properties: {
        save: { type: 'boolean', description: 'Save before closing' }
      }
    },
    generator: generators.generateCloseProject
  },
  {
    name: 'get_project_info',
    description: 'Get information about the current project',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateGetProjectInfo
  },
  {
    name: 'import_footage',
    description: 'Import footage file into the project',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the file to import' },
        name: { type: 'string', description: 'Optional name for the imported item' },
        sequence: { type: 'boolean', description: 'Import as image sequence' },
        forceAlphabetical: { type: 'boolean', description: 'Force alphabetical order for sequences' }
      },
      required: ['path']
    },
    generator: generators.generateImportFootage
  },

  // ============================================
  // COMPOSITION TOOLS
  // ============================================
  {
    name: 'create_composition',
    description: 'Create a new composition',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Composition name' },
        width: { type: 'number', description: 'Width in pixels' },
        height: { type: 'number', description: 'Height in pixels' },
        frameRate: { type: 'number', description: 'Frame rate' },
        duration: { type: 'number', description: 'Duration in seconds' },
        backgroundColor: {
          type: 'object',
          properties: {
            r: { type: 'number' },
            g: { type: 'number' },
            b: { type: 'number' }
          },
          description: 'Background color (0-1 range)'
        }
      },
      required: ['name', 'width', 'height', 'frameRate', 'duration']
    },
    generator: generators.generateCreateComposition
  },
  {
    name: 'modify_composition',
    description: 'Modify an existing composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        name: { type: 'string', description: 'New name' },
        width: { type: 'number', description: 'New width' },
        height: { type: 'number', description: 'New height' },
        frameRate: { type: 'number', description: 'New frame rate' },
        duration: { type: 'number', description: 'New duration' },
        backgroundColor: { type: 'object', description: 'New background color' }
      }
    },
    generator: generators.generateModifyComposition
  },
  {
    name: 'duplicate_composition',
    description: 'Duplicate a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name' },
        newName: { type: 'string', description: 'Name for the duplicate' }
      }
    },
    generator: generators.generateDuplicateComposition
  },
  {
    name: 'delete_composition',
    description: 'Delete a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name' }
      }
    },
    generator: generators.generateDeleteComposition
  },
  {
    name: 'list_compositions',
    description: 'List all compositions in the project',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateListCompositions
  },
  {
    name: 'get_composition_info',
    description: 'Get detailed information about a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name' }
      }
    },
    generator: generators.generateGetCompositionInfo
  },

  // ============================================
  // LAYER TOOLS
  // ============================================
  {
    name: 'add_solid_layer',
    description: 'Add a solid color layer to a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name' },
        name: { type: 'string', description: 'Layer name' },
        color: {
          type: 'object',
          properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } },
          description: 'Color (0-1 range)'
        },
        width: { type: 'number', description: 'Width (defaults to comp width)' },
        height: { type: 'number', description: 'Height (defaults to comp height)' },
        duration: { type: 'number', description: 'Duration in seconds' },
        startTime: { type: 'number', description: 'Start time in seconds' }
      },
      required: ['name', 'color']
    },
    generator: generators.generateAddSolidLayer
  },
  {
    name: 'add_text_layer',
    description: 'Add a text layer to a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name' },
        text: { type: 'string', description: 'Text content' },
        name: { type: 'string', description: 'Layer name' },
        position: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number' } } },
        fontSize: { type: 'number', description: 'Font size in pixels' },
        fontFamily: { type: 'string', description: 'Font family name' },
        color: { type: 'object', description: 'Text color (0-1 range)' },
        justification: { type: 'string', enum: ['LEFT', 'CENTER', 'RIGHT'] }
      },
      required: ['text']
    },
    generator: generators.generateAddTextLayer
  },
  {
    name: 'add_text_layer_advanced',
    description: 'Add a text layer with advanced styling options',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        text: { type: 'string', description: 'Text content' },
        name: { type: 'string' },
        position: { type: 'object' },
        fontSize: { type: 'number' },
        fontFamily: { type: 'string' },
        color: { type: 'object' },
        justification: { type: 'string' },
        tracking: { type: 'number', description: 'Letter spacing' },
        leading: { type: 'number', description: 'Line height' },
        baselineShift: { type: 'number' },
        strokeColor: { type: 'object' },
        strokeWidth: { type: 'number' },
        strokeOverFill: { type: 'boolean' }
      },
      required: ['text']
    },
    generator: generators.generateAddTextLayerAdvanced
  },
  {
    name: 'add_shape_layer',
    description: 'Add a shape layer to a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        name: { type: 'string', description: 'Layer name' },
        shape: { type: 'string', enum: ['rectangle', 'ellipse', 'polygon', 'star'], description: 'Shape type' },
        size: { type: 'object', properties: { width: { type: 'number' }, height: { type: 'number' } } },
        position: { type: 'object' },
        fillColor: { type: 'object', description: 'Fill color (0-1 range)' },
        strokeColor: { type: 'object', description: 'Stroke color (0-1 range)' },
        strokeWidth: { type: 'number' },
        points: { type: 'number', description: 'Number of points for polygon/star' },
        innerRadius: { type: 'number', description: 'Inner radius for star' },
        outerRadius: { type: 'number', description: 'Outer radius for polygon/star' }
      }
    },
    generator: generators.generateAddShapeLayer
  },
  {
    name: 'add_null_layer',
    description: 'Add a null object layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        name: { type: 'string', description: 'Layer name' }
      }
    },
    generator: generators.generateAddNullLayer
  },
  {
    name: 'add_adjustment_layer',
    description: 'Add an adjustment layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        name: { type: 'string', description: 'Layer name' }
      }
    },
    generator: generators.generateAddAdjustmentLayer
  },
  {
    name: 'add_camera_layer',
    description: 'Add a camera layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        name: { type: 'string' },
        type: { type: 'string', enum: ['ONE_NODE', 'TWO_NODE'] },
        zoom: { type: 'number' }
      }
    },
    generator: generators.generateAddCameraLayer
  },
  {
    name: 'add_light_layer',
    description: 'Add a light layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        name: { type: 'string' },
        type: { type: 'string', enum: ['PARALLEL', 'SPOT', 'POINT', 'AMBIENT'] },
        color: { type: 'object' },
        intensity: { type: 'number' }
      }
    },
    generator: generators.generateAddLightLayer
  },
  {
    name: 'add_av_layer',
    description: 'Add a footage item as a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        itemId: { type: 'number', description: 'Project item ID' },
        itemName: { type: 'string', description: 'Project item name' },
        startTime: { type: 'number' }
      }
    },
    generator: generators.generateAddAVLayer
  },
  {
    name: 'precompose_layers',
    description: 'Precompose selected layers into a new composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndices: { type: 'array', items: { type: 'number' }, description: 'Layer indices to precompose' },
        name: { type: 'string', description: 'Name for the new precomp' },
        moveAttributes: { type: 'boolean', description: 'Move attributes to new comp' }
      },
      required: ['layerIndices', 'name']
    },
    generator: generators.generatePrecomposeLayers
  },
  {
    name: 'modify_layer',
    description: 'Modify layer properties',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        name: { type: 'string' },
        enabled: { type: 'boolean' },
        solo: { type: 'boolean' },
        shy: { type: 'boolean' },
        locked: { type: 'boolean' },
        inPoint: { type: 'number' },
        outPoint: { type: 'number' },
        startTime: { type: 'number' },
        stretch: { type: 'number' },
        blendMode: { type: 'string' },
        parent: { type: 'number' },
        is3D: { type: 'boolean' },
        position: { type: 'object' },
        scale: { type: 'array', items: { type: 'number' } },
        rotation: { type: 'number' },
        opacity: { type: 'number' }
      }
    },
    generator: generators.generateModifyLayer
  },
  {
    name: 'delete_layer',
    description: 'Delete a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' }
      }
    },
    generator: generators.generateDeleteLayer
  },
  {
    name: 'list_layers',
    description: 'List all layers in a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' }
      }
    },
    generator: generators.generateListLayers
  },
  {
    name: 'get_layer_info',
    description: 'Get detailed information about a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' }
      }
    },
    generator: generators.generateGetLayerInfo
  },
  {
    name: 'get_shape_info',
    description: 'Read the shape contents of a shape layer: groups, primitives (polystar Type/Points/Inner Radius/Outer Radius, rectangle/ellipse Size, bezier path vertices), fills and strokes. Use to verify what add_shape_layer produced.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' }
      }
    },
    generator: generators.generateGetShapeInfo
  },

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

  // ============================================
  // EXPRESSION TOOLS
  // ============================================
  {
    name: 'set_expression',
    description: 'Set an expression on a property',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        expression: { type: 'string', description: 'JavaScript expression' }
      },
      required: ['property', 'expression']
    },
    generator: generators.generateSetExpression
  },
  {
    name: 'get_expression',
    description: 'Get the expression from a property',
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
    generator: generators.generateGetExpression
  },
  {
    name: 'remove_expression',
    description: 'Remove expression from a property',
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
    generator: generators.generateRemoveExpression
  },
  {
    name: 'enable_expression',
    description: 'Enable or disable an expression',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        enabled: { type: 'boolean' }
      },
      required: ['property', 'enabled']
    },
    generator: generators.generateEnableExpression
  },
  {
    name: 'add_expression_control',
    description: 'Add an expression control effect to a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        controlType: { type: 'string', enum: ['slider', 'color', 'point', 'checkbox', 'dropdown', 'angle', 'layer'] },
        controlName: { type: 'string' },
        defaultValue: {}
      },
      required: ['controlType', 'controlName']
    },
    generator: generators.generateAddExpressionControl
  },
  {
    name: 'apply_expression_template',
    description: 'Apply a pre-built expression template',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        property: { type: 'string' },
        template: {
          type: 'string',
          enum: [
            'wiggle', 'wiggleSmooth', 'wiggleFadeIn', 'wiggleFadeOut',
            'loopCycle', 'loopPingpong', 'loopOffset', 'loopContinue',
            'time', 'clock', 'countdown', 'frameNumber',
            'matchPosition', 'offsetPosition', 'inverseRotation', 'followPath',
            'bounce', 'inertia', 'overshoot', 'springy'
          ]
        },
        params: { type: 'object', description: 'Template parameters' }
      },
      required: ['property', 'template']
    },
    generator: generators.generateApplyExpressionTemplate
  },
  {
    name: 'link_properties',
    description: 'Link two properties with an expression',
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
        offset: { description: 'Offset value (number or array)' }
      },
      required: ['sourceProperty', 'targetProperty']
    },
    generator: generators.generateLinkProperties
  },

  // ============================================
  // EFFECT TOOLS
  // ============================================
  {
    name: 'apply_effect',
    description: 'Apply an effect to a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effect: { type: 'string', description: 'Effect name or match name' },
        properties: { type: 'object', description: 'Effect property values' }
      },
      required: ['effect']
    },
    generator: generators.generateApplyEffect
  },
  {
    name: 'apply_effect_template',
    description: 'Apply a pre-configured effect template',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        template: {
          type: 'string',
          enum: [
            'gaussianBlur', 'directionalBlur', 'glassBlur',
            'curves', 'colorBalance', 'brightnessContrast', 'vibrance',
            'glow', 'dropShadow', 'vignette',
            'cinematicLook', 'vhsRetro', 'neonGlow', 'filmGrain',
            'chromaticAberration', 'duotone'
          ]
        },
        intensity: { type: 'number', description: 'Effect intensity (0-100)' },
        customParams: { type: 'object', description: 'Custom effect parameters' }
      },
      required: ['template']
    },
    generator: generators.generateApplyEffectTemplate
  },
  {
    name: 'modify_effect_properties',
    description: 'Modify properties of an existing effect',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectIndex: { type: 'number' },
        effectName: { type: 'string' },
        properties: { type: 'object' }
      },
      required: ['properties']
    },
    generator: generators.generateModifyEffectProperties
  },
  {
    name: 'remove_effect',
    description: 'Remove an effect from a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectIndex: { type: 'number' },
        effectName: { type: 'string' }
      }
    },
    generator: generators.generateRemoveEffect
  },
  {
    name: 'reorder_effects',
    description: 'Reorder effects on a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectIndex: { type: 'number' },
        newIndex: { type: 'number' }
      },
      required: ['effectIndex', 'newIndex']
    },
    generator: generators.generateReorderEffects
  },
  {
    name: 'copy_effects',
    description: 'Copy effects from one layer to another',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        sourceLayerIndex: { type: 'number' },
        sourceLayerName: { type: 'string' },
        targetLayerIndex: { type: 'number' },
        targetLayerName: { type: 'string' },
        effectIndices: { type: 'array', items: { type: 'number' } }
      }
    },
    generator: generators.generateCopyEffects
  },
  {
    name: 'list_effects',
    description: 'List all effects on a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' }
      }
    },
    generator: generators.generateListEffects
  },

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

  // ============================================
  // PHASE 6 — MOTION GRAPHICS PRO
  // ============================================
  {
    name: 'time_remap_layer',
    description: 'Enable Time Remap on an AV layer (footage/comp) with one of 3 preset modes. `freeze` holds a single source frame (default frame 0) for the layer\'s timeline duration or a shorter `holdDuration`, both keyframes HOLD-interpolated. `reverse` plays the layer backwards over its existing timeline window. `speed_ramp` applies a uniform speed multiplier (>1 fast, <1 slow-mo); end source-time is clamped to source.duration. Returns kfPlan + key count for verification. Use case: Style A showcase freeze on product close-up, Style B reverse for "undo" gag, Style C slow-mo product reveal.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        mode: { type: 'string', enum: ['freeze', 'reverse', 'speed_ramp'], description: 'freeze=hold single frame · reverse=play backwards · speed_ramp=uniform speed multiplier' },
        freezeTime: { type: 'number', description: 'freeze mode only: source time in seconds to hold (default 0 = first frame); clamped to source.duration' },
        holdDuration: { type: 'number', description: 'freeze mode only: how long the hold lasts on timeline in seconds (default = full layer duration); clamped to layer outPoint' },
        speed: { type: 'number', description: 'speed_ramp mode only: multiplier (1.0=normal, 2.0=2× faster, 0.5=half-speed slow-mo). Must be > 0. End kf source-time clamped to source.duration if exceeded.' }
      },
      required: ['mode']
    },
    generator: generators.generateTimeRemapLayer
  },
  {
    name: 'add_speed_ramp',
    description: 'Add a multi-point speed ramp via Time Remap. Each point in `points` maps a timeline time → source time. Optional per-point easeIn/easeOut (KeyframeEase {speed, influence}) shape the acceleration into/out of each kf — leave omitted for linear segments. Auto-enables Time Remap by default (toggles off→on if already enabled to reset state). After adding user kfs, removes AE\'s 2 default kfs at layer.inPoint/outPoint unless they coincide with user points or removeDefaults:false. Always keeps ≥1 kf alive (AE hides Time Remap when 0 keys exist). Use for slow-mo segments, speed-up endings, hit-point holds (compare time_remap_layer which is single-mode preset).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        points: {
          type: 'array',
          description: 'Array of {time, sourceTime, easeIn?, easeOut?} keyframes',
          items: {
            type: 'object',
            properties: {
              time: { type: 'number', description: 'Timeline time in seconds' },
              sourceTime: { type: 'number', description: 'Source time in seconds (clamped to [0, source.duration])' },
              easeIn: {
                type: 'object',
                properties: {
                  speed: { type: 'number', description: 'Pixels/units per second' },
                  influence: { type: 'number', description: '0.1..100' }
                }
              },
              easeOut: {
                type: 'object',
                properties: {
                  speed: { type: 'number' },
                  influence: { type: 'number' }
                }
              }
            },
            required: ['time', 'sourceTime']
          }
        },
        autoEnable: { type: 'boolean', description: 'Enable Time Remap if not already (default true); toggles off→on to reset to known 2-default-kf state' },
        removeDefaults: { type: 'boolean', description: 'Remove AE\'s auto-created default kfs at layer.inPoint/outPoint after adding user points (default true). Never removes if it would leave 0 kfs (would trigger AE hidden-property state).' }
      },
      required: ['points']
    },
    generator: generators.generateAddSpeedRamp
  },
  {
    name: 'freeze_frame',
    description: 'Split an AV layer at `freezeAtTime` and insert a freeze-frame segment that holds the frame at that moment for `freezeDuration` seconds. By default (resumeAfter:true) playback resumes from the cut point after the freeze, shifted right by freezeDuration. The result is 3 layer pieces stacked top→bottom: pre-freeze (trimmed original) → freeze (duplicate with Time Remap HOLD) → post-freeze (duplicate, startTime offset by freezeDuration). Refuses layers with Time Remap already enabled or stretch ≠ 100 (would break sourceTime math). Use for "hit moment" emphasis, dramatic pause, freeze-on-product close-up.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        freezeAtTime: { type: 'number', description: 'Comp time in seconds where the freeze begins. Must be strictly inside layer\'s [inPoint, outPoint] range.' },
        freezeDuration: { type: 'number', description: 'How long the freeze lasts in seconds. Must be > 0.' },
        resumeAfter: { type: 'boolean', description: 'If true (default), insert a third "post" layer that resumes normal playback from the cut point, shifted right by freezeDuration. If false, only pre + freeze segments are kept (layer ends after freeze).' }
      },
      required: ['freezeAtTime', 'freezeDuration']
    },
    generator: generators.generateFreezeFrame
  },
  {
    name: 'set_3d_layer',
    description: 'Enable/disable 3D on a layer and set orientation + per-axis (X/Y/Z) rotation. Orientation is a 3D Euler vector [x,y,z] in degrees representing the layer\'s rest pose; xRotation/yRotation/zRotation are separate axis-aligned rotations stacked on top of orientation (independently keyframable). Most static 3D poses use orientation; animated spins use per-axis rotation. Camera/Light layers are intrinsically 3D — enable3D:false is rejected on them. enable3D defaults to true; pass false to disable 3D on solid/text/shape/AV layers.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        enable3D: { type: 'boolean', description: 'Toggle 3D layer flag. Default true. Rejected if false on Camera/Light layers.' },
        orientation: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description: '3D Euler rotation [x, y, z] in degrees (rest pose).' },
        xRotation: { type: 'number', description: 'X-axis rotation in degrees (stacks on orientation).' },
        yRotation: { type: 'number', description: 'Y-axis rotation in degrees.' },
        zRotation: { type: 'number', description: 'Z-axis rotation in degrees.' }
      }
    },
    generator: generators.generateSet3DLayer
  },
  {
    name: 'set_camera_depth_of_field',
    description: 'Set Depth of Field properties on a Camera layer (Camera Options group): enable DOF toggle, Focus Distance, Aperture, Blur Level. DOF only renders blur if (a) the toggle is on, (b) aperture > 0, (c) at least one 3D layer in the comp sits at a Z-depth different from focusDistance. Refuses non-camera layers. Defaults: dofEnabled=true; other params unchanged unless passed. Use for cinematic shallow-DOF look on Style C TVC.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        dofEnabled: { type: 'boolean', description: 'Toggle Depth of Field on/off (default true). Camera Options > Depth of Field is a 1=on/0=off number prop.' },
        focusDistance: { type: 'number', description: 'AE-camera-space distance to the focus plane (default AE = 1000). Layers at this Z stay sharp; further-away layers blur proportionally to aperture.' },
        aperture: { type: 'number', description: 'Lens aperture diameter (default AE ≈ 20). Larger = more blur. Real-world: F-stop smaller means aperture larger; AE uses absolute size.' },
        blurLevel: { type: 'number', description: '0..100, % of theoretical blur actually rendered (default AE = 100). Lower for subtle DOF without huge render cost.' }
      }
    },
    generator: generators.generateSetCameraDepthOfField
  },
  {
    name: 'add_text_on_path',
    description: 'Bind a text layer to a path so characters flow along it. AE quirk: text-on-path can ONLY reference a mask ON THE SAME TEXT LAYER (no cross-layer path reference). Workflow: 1) `add_mask` on the text layer first (draw the curve), 2) call this tool with maskIndex pointing at that mask. Sub-properties (all optional): reversePath, perpendicularToPath (each char rotates with tangent), forceAlignment (stretch to fit between margins), firstMargin/lastMargin (pixel offsets from path start/end). Refuses non-text layers.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        maskIndex: { type: 'number', description: '1-based index of the mask on the text layer to use as the path. Validated against text layer\'s Mask Parade — out-of-range throws.' },
        reversePath: { type: 'boolean', description: 'Reverse path direction so text flows from end → start.' },
        perpendicularToPath: { type: 'boolean', description: 'Each character rotates to stay perpendicular to the path tangent. Default false = characters stay upright.' },
        forceAlignment: { type: 'boolean', description: 'Stretch text to fit exactly between First Margin and Last Margin. Default false = text length preserved.' },
        firstMargin: { type: 'number', description: 'Pixel offset of first character from path start (0 = at first vertex, positive = pushed inward along path).' },
        lastMargin: { type: 'number', description: 'Pixel offset of last character from path end. Only effective when forceAlignment=true.' }
      },
      required: ['maskIndex']
    },
    generator: generators.generateAddTextOnPath
  },
  {
    name: 'animate_along_path',
    description: 'Animate a layer\'s Position along the bezier path of a mask. Samples the path at `sampleCount` evenly-distributed t-steps and writes one position keyframe per sample over `duration` seconds starting at `startTime`. Source layer (mask holder) defaults to the target layer; pass sourceLayerIndex/Name to use a mask on a different layer. v1 LIMITS: 2D layers only (3D refused), source layer must have scale [100,100] and rotation 0 (otherwise pixel→comp mapping breaks). Sampling uses uniform parameter t — fast and visually fine for most paths; gives slight speed variation across segments with unequal tangent magnitudes. clearExisting=true wipes the target\'s existing Position kfs first.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number', description: 'Target layer (the one whose Position will be keyframed).' },
        layerName: { type: 'string' },
        sourceLayerIndex: { type: 'number', description: 'Layer that holds the mask. Defaults to target layer.' },
        sourceLayerName: { type: 'string' },
        maskIndex: { type: 'number', description: '1-based index of the mask on the source layer providing the path.' },
        startTime: { type: 'number', description: 'Comp time in seconds where the first keyframe lands.' },
        duration: { type: 'number', description: 'Total seconds across all samples. Must be > 0.' },
        sampleCount: { type: 'number', description: 'Total number of position keyframes to generate. Default 30. Higher = smoother but more keyframes.' },
        clearExisting: { type: 'boolean', description: 'Wipe existing Position keyframes before writing new ones. Default false (additive).' }
      },
      required: ['maskIndex', 'startTime', 'duration']
    },
    generator: generators.generateAnimateAlongPath
  },
  {
    name: 'add_mogrt_dropdown_control',
    description: 'Add a Dropdown Menu Control (Expression Controls effect) to a layer with custom items, optionally expose it to Essential Graphics so the Premiere MOGRT editor sees it as a dropdown. items[] is the list of labels; defaultIndex (1-based) sets the initial selection; effectName renames the effect in the AE timeline. Requires AE 16.0+ (CC 2019) — uses Property.setPropertyParameters(). exposeToEssentialGraphics=true (default) auto-adds to MOGRT controller list; pass egDisplayName for a custom label. Expressions on other props can read selection via `effect("Name")("Menu")`.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        items: { type: 'array', items: { type: 'string' }, description: 'Dropdown item labels (≥ 1 required, recommend ≥ 2).' },
        effectName: { type: 'string', description: 'Optional rename of the effect in AE timeline (defaults to AE default "Dropdown Menu Control").' },
        defaultIndex: { type: 'number', description: '1-based initial selected index. Default 1.' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose the dropdown to Essential Graphics so MOGRT editor sees it. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in Essential Graphics panel (only effective when exposeToEssentialGraphics=true).' }
      },
      required: ['items']
    },
    generator: generators.generateAddMogrtDropdownControl
  },
  {
    name: 'add_mogrt_slider_range',
    description: 'Add a Slider Control (Expression Controls effect) to a layer with an optional initialValue, optionally expose to Essential Graphics for MOGRT editing. NOTE: MOGRT min/max range (the editable range Premiere shows) has no ExtendScript API — must be set in AE\'s Essential Graphics panel via right-click → Edit Properties. AE-wide default range is -10000..10000.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectName: { type: 'string', description: 'Optional rename of the effect in AE timeline.' },
        initialValue: { type: 'number', description: 'Initial slider value. Default 0.' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose the slider to EG panel. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in EG panel.' }
      }
    },
    generator: generators.generateAddMogrtSliderRange
  },
  {
    name: 'add_mogrt_color_picker',
    description: 'Add a Color Control (Expression Controls effect) to a layer with an optional initial color (RGB in 0..1 range), optionally expose to Essential Graphics. The Premiere MOGRT editor will see a color picker. AE Color Control returns a 4-element RGBA array on read; alpha is implied 1.0.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectName: { type: 'string', description: 'Optional rename.' },
        color: { type: 'object', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } }, description: 'Initial color in 0..1 range. Default AE = red [1, 0, 0].' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose to EG panel. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in EG panel.' }
      }
    },
    generator: generators.generateAddMogrtColorPicker
  },
  {
    name: 'add_mogrt_checkbox',
    description: 'Add a Checkbox Control (Expression Controls effect) to a layer with an optional initial state, optionally expose to Essential Graphics. Premiere MOGRT editor sees a checkbox. AE represents the toggle internally as a 0/1 number (no real boolean type for Expression Controls).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectName: { type: 'string', description: 'Optional rename.' },
        checked: { type: 'boolean', description: 'Initial checkbox state. Default unchecked (0).' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose to EG panel. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in EG panel.' }
      }
    },
    generator: generators.generateAddMogrtCheckbox
  },

  // ============================================
  // PHASE 6 — Remaining 5 tools
  // ============================================
  {
    name: 'group_mogrt_properties',
    description: 'Rename Essential Graphics controllers so they share a common group prefix ("GroupName — ControlName"), creating visual grouping in the Premiere MOGRT editor. AE has no scripting API for true EG panel group containers; this name-prefix approach is the reliable scriptable alternative. Uses comp.setMotionGraphicsControllerName() — re-reads the controller list before each rename to avoid stale-index issues.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:          { type: 'number' },
        compName:        { type: 'string' },
        groupName:       { type: 'string', description: 'Group label to prepend (e.g. "Text Controls").' },
        controllerNames: { type: 'array', items: { type: 'string' }, description: 'Current EG display names of the controllers to rename into this group.' },
        separator:       { type: 'string', description: 'String inserted between group and control name. Default " — " (em-dash with spaces).' }
      },
      required: ['groupName', 'controllerNames']
    },
    generator: generators.generateGroupMogrtProperties
  },
  {
    name: 'create_dual_aspect_mogrt',
    description: 'Take an existing comp (typically 16:9) and produce TWO MOGRT files: one in the original aspect and one resized to vertical (default 1080×1920 / 9:16). The vertical comp is a duplicate with its canvas resized and static layer positions scaled proportionally. Keyframed positions are not automatically scaled — review the vertical comp in AE after export. Both MOGRTs are written to the output folder; the vertical comp remains in the AE project for manual QC.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:       { type: 'number', description: 'Comp ID (leave blank to use active comp).' },
        compName:     { type: 'string', description: 'Comp name (leave blank to use active comp).' },
        vertWidth:    { type: 'number', description: 'Vertical canvas width. Default 1080.' },
        vertHeight:   { type: 'number', description: 'Vertical canvas height. Default 1920.' },
        vertSuffix:   { type: 'string', description: 'Suffix added to duplicate comp/template name. Default "— Vertical".' },
        outputFolder: { type: 'string', description: 'MOGRT output folder path. Default ~/Documents/ae-mcp-output/mogrt.' },
        overwrite:    { type: 'boolean', description: 'Overwrite existing .mogrt files. Default true.' }
      }
    },
    generator: generators.generateCreateDualAspectMogrt
  },
  {
    name: 'import_premiere_sequence',
    description: 'Import a Premiere Pro project file (.prproj) into the current AE project. AE converts each sequence to a CompItem. With dialogs suppressed, AE imports sequences without prompting (behaviour varies by AE version — may import all sequences or the first one). Snapshots project item IDs before/after to report exactly what was added. Optionally organises new items into a named folder and filters compositions by a partial name match.',
    inputSchema: {
      type: 'object',
      properties: {
        path:         { type: 'string', description: 'Absolute path to the .prproj file.' },
        sequenceName: { type: 'string', description: 'Partial name filter — returned in matchedSequences[].' },
        folderName:   { type: 'string', description: 'Project bin name to move imported items into (created if absent).' }
      },
      required: ['path']
    },
    generator: generators.generateImportPremiereSequence
  },
  {
    name: 'replace_layer_with_comp',
    description: 'Replace the source of an AV layer with another project item (composition or footage). Uses AVLayer.replaceSource(newItem, fixedDuration). fixedDuration=true (default) keeps the layer\'s existing duration in the timeline; fixedDuration=false adjusts the layer bar to match the new source duration. Source lookup order: sourceCompId → sourceCompName → sourceItemId → sourceItemName.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:         { type: 'number' },
        compName:       { type: 'string' },
        layerIndex:     { type: 'number', description: '1-based layer index in the comp.' },
        layerName:      { type: 'string', description: 'Layer name (used if layerIndex not provided).' },
        sourceCompId:   { type: 'number', description: 'ID of a CompItem to use as the new source.' },
        sourceCompName: { type: 'string', description: 'Name of a CompItem in the project.' },
        sourceItemId:   { type: 'number', description: 'ID of any project item (comp or footage).' },
        sourceItemName: { type: 'string', description: 'Name of any project item.' },
        fixedDuration:  { type: 'boolean', description: 'Keep original layer duration. Default true.' }
      }
    },
    generator: generators.generateReplaceLayerWithComp
  },
  {
    name: 'set_vietnamese_font_safe',
    description: 'Scan all text layers in a comp. For each layer whose font is missing/substituted (per app.fonts.missingOrSubstitutedFonts) or is in the optional unsafeList, replace it with a Vietnamese-safe fallback font. Default safe fonts: SVN-Gilroy (heading, fontSize ≥ headingMinSize) and BeVietnamPro-Regular (body). Both verified installed in TGLT pipeline. Use dryRun=true to preview changes without applying them.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:          { type: 'number' },
        compName:        { type: 'string' },
        safeBodyFont:    { type: 'string', description: 'PostScript name of safe body font. Default "BeVietnamPro-Regular".' },
        safeHeadingFont: { type: 'string', description: 'PostScript name of safe heading font. Default "SVN-Gilroy".' },
        headingMinSize:  { type: 'number', description: 'Font size threshold: layer ≥ this size uses heading font. Default 36.' },
        unsafeList:      { type: 'array', items: { type: 'string' }, description: 'Additional PostScript font names to replace regardless of install status.' },
        dryRun:          { type: 'boolean', description: 'Preview replacements without writing. Default false.' }
      }
    },
    generator: generators.generateSetVietnameseFontSafe
  },

  // ============================================
  // PHASE 7 — VFX Practical + Tracking
  // ============================================

  // 7.1 — add_motion_tracker
  {
    name: 'add_motion_tracker',
    description: 'Set up a 2D motion tracker on a layer. Tracker type: point (single-point position), parallel (rotation+scale), perspective (corner-pin 4-point). After calling this, open the Tracker panel in AE and click Analyze Forward. Then call apply_tracker_to_layer to apply the track data to a target layer.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:        { type: 'number', description: 'Comp ID' },
        compName:      { type: 'string', description: 'Comp name' },
        layerIndex:    { type: 'number', description: 'Layer to track (1-based)' },
        layerName:     { type: 'string', description: 'Layer name to track' },
        trackerType:   { type: 'string', enum: ['point','parallel','perspective'], description: 'Tracker type (default: point)' },
        trackerName:   { type: 'string', description: 'Tracker name (default: MCP Tracker)' },
        searchWidth:   { type: 'number', description: 'Search region width px (default 60)' },
        searchHeight:  { type: 'number', description: 'Search region height px' },
        featureWidth:  { type: 'number', description: 'Feature region width px (default 25)' },
        featureHeight: { type: 'number', description: 'Feature region height px' },
        attachPoint:   { type: 'array', items: { type: 'number' }, description: '[x,y] initial track point in comp coords (default: center)' }
      }
    },
    generator: generators.generateAddMotionTracker
  },

  // 7.2 — analyze_motion_track
  {
    name: 'analyze_motion_track',
    description: 'Attempt to trigger the AE Tracker analyze and log clear instructions for the user. AE scripting cannot reliably automate the Analyze button — this tool selects the layer, optionally fires app.executeCommand(2257) (Track Forward), and always returns instructions for what the user must do in the Tracker panel.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:                 { type: 'number', description: 'Comp ID' },
        compName:               { type: 'string', description: 'Comp name' },
        layerIndex:             { type: 'number', description: 'Layer with tracker (1-based)' },
        layerName:              { type: 'string', description: 'Layer name' },
        trackerName:            { type: 'string', description: 'Tracker name to look for' },
        direction:              { type: 'string', enum: ['forward','backward','both'], description: 'Analyze direction (default: forward)' },
        attemptExecuteCommand:  { type: 'boolean', description: 'Try app.executeCommand(2257) (default: true)' }
      }
    },
    generator: generators.generateAnalyzeMotionTrack
  },

  // 7.3 — apply_tracker_to_layer
  {
    name: 'apply_tracker_to_layer',
    description: 'Copy tracker keyframe data from a source layer to a target layer\'s position or corner-pin. Run this AFTER the user has analyzed the track in the AE Tracker panel. applyTo=position copies Feature Center X/Y to layer Position; applyTo=corner_pin uses a Corner Pin effect.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:            { type: 'number', description: 'Comp ID' },
        compName:          { type: 'string', description: 'Comp name' },
        sourceLayerIndex:  { type: 'number', description: 'Source layer index (has the tracker)' },
        sourceLayerName:   { type: 'string', description: 'Source layer name' },
        trackerName:       { type: 'string', description: 'Tracker name on source layer' },
        trackerIndex:      { type: 'number', description: 'Tracker 1-based index (default 1)' },
        targetLayerIndex:  { type: 'number', description: 'Target layer to apply track data to' },
        targetLayerName:   { type: 'string', description: 'Target layer name' },
        applyTo:           { type: 'string', enum: ['position','corner_pin'], description: 'What to drive (default: position)' },
        offset:            { type: 'array', items: { type: 'number' }, description: '[x,y] position offset to add to tracked values' }
      }
    },
    generator: generators.generateApplyTrackerToLayer
  },

  // 7.4 — add_3d_camera_tracker_effect
  {
    name: 'add_3d_camera_tracker_effect',
    description: 'Add the 3D Camera Tracker effect to a layer. The solve and camera creation are UI-only (click Analyze + Create Camera in Effect Controls). This tool adds and configures the effect parameters, then returns instructions for the user.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:         { type: 'number', description: 'Comp ID' },
        compName:       { type: 'string', description: 'Comp name' },
        layerIndex:     { type: 'number', description: 'Layer index (1-based)' },
        layerName:      { type: 'string', description: 'Layer name' },
        shotType:       { type: 'string', enum: ['fixed_angle','pan','tripod'], description: 'Camera shot type (default: fixed_angle)' },
        detailLevel:    { type: 'number', description: 'Analysis detail level 0-100 (default 50)' },
        deletionRadius: { type: 'number', description: 'Track point deletion radius (default 0)' }
      }
    },
    generator: generators.generateAdd3DCameraTracker
  },

  // 7.5 — apply_cc_particle_world
  {
    name: 'apply_cc_particle_world',
    description: 'Apply CC Particle World effect with a named preset (fireworks, rain, snow, sparkle). All preset values can be overridden. Note: matchName may differ across AE versions — use customMatchName to override if the effect is not found.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:          { type: 'number', description: 'Comp ID' },
        compName:        { type: 'string', description: 'Comp name' },
        layerIndex:      { type: 'number', description: 'Layer index (1-based)' },
        layerName:       { type: 'string', description: 'Layer name' },
        preset:          { type: 'string', enum: ['fireworks','rain','snow','sparkle'], description: 'Particle preset (default: sparkle)' },
        birthRate:       { type: 'number', description: 'Particles per second' },
        longevity:       { type: 'number', description: 'Particle lifetime in seconds' },
        velocity:        { type: 'number', description: 'Particle velocity' },
        gravity:         { type: 'number', description: 'Gravity (negative = float up)' },
        particleType:    { type: 'number', description: 'Particle shape enum 0-10' },
        birthColor:      { type: 'array', items: { type: 'number' }, description: '[r,g,b,a] 0-1 birth color' },
        deathColor:      { type: 'array', items: { type: 'number' }, description: '[r,g,b,a] 0-1 death color' },
        birthSize:       { type: 'number', description: 'Particle birth size' },
        deathSize:       { type: 'number', description: 'Particle death size' },
        customMatchName: { type: 'string', description: 'Override effect matchName if CC Particle World name differs on this AE version' }
      }
    },
    generator: generators.generateApplyCCParticleWorld
  },

  // 7.6 — apply_particle_systems_ii
  {
    name: 'apply_particle_systems_ii',
    description: 'Apply Particle Systems II (built-in AE effect, also tries CC Particle Systems II as fallback) with named presets: explosion, fountain, smoke, bubbles.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:      { type: 'number', description: 'Comp ID' },
        compName:    { type: 'string', description: 'Comp name' },
        layerIndex:  { type: 'number', description: 'Layer index (1-based)' },
        layerName:   { type: 'string', description: 'Layer name' },
        preset:      { type: 'string', enum: ['explosion','fountain','smoke','bubbles'], description: 'Particle preset (default: fountain)' },
        birthRate:   { type: 'number', description: 'Birth rate' },
        longevity:   { type: 'number', description: 'Lifetime seconds' },
        velocity:    { type: 'number', description: 'Velocity' },
        gravity:     { type: 'number', description: 'Gravity' },
        extraAngle:  { type: 'number', description: 'Spread angle degrees' },
        birthSize:   { type: 'number', description: 'Birth size' },
        deathSize:   { type: 'number', description: 'Death size' }
      }
    },
    generator: generators.generateApplyParticleSystemsII
  },

  // 7.7 — apply_light_wrap
  {
    name: 'apply_light_wrap',
    description: 'Apply a light-wrap composite rig: add Glow effect + set blend mode (screen/add/lighten) to simulate an element catching light from an underlying layer. Fast setup for compositing subjects onto bright backgrounds.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:         { type: 'number', description: 'Comp ID' },
        compName:       { type: 'string', description: 'Comp name' },
        layerIndex:     { type: 'number', description: 'Layer index (1-based)' },
        layerName:      { type: 'string', description: 'Layer name' },
        glowThreshold:  { type: 'number', description: 'Glow threshold 0-100 (default 50)' },
        glowRadius:     { type: 'number', description: 'Glow radius px (default 40)' },
        glowIntensity:  { type: 'number', description: 'Glow intensity (default 1.5)' },
        blendMode:      { type: 'string', enum: ['screen','add','lighten'], description: 'Layer blend mode (default: screen)' }
      }
    },
    generator: generators.generateApplyLightWrap
  },

  // 7.8 — apply_edge_feather_advanced
  {
    name: 'apply_edge_feather_advanced',
    description: 'Apply advanced edge feathering to an existing mask: set non-uniform [x,y] feather, expansion/choke, optional mask opacity, and optionally add a Channel Blur effect for directional edge softening.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:       { type: 'number', description: 'Comp ID' },
        compName:     { type: 'string', description: 'Comp name' },
        layerIndex:   { type: 'number', description: 'Layer index (1-based)' },
        layerName:    { type: 'string', description: 'Layer name' },
        maskIndex:    { type: 'number', description: 'Mask index 1-based (default 1)' },
        featherX:     { type: 'number', description: 'Horizontal feather px (default 10)' },
        featherY:     { type: 'number', description: 'Vertical feather px (equals featherX if omitted)' },
        expansion:    { type: 'number', description: 'Mask expansion px (negative=choke)' },
        maskOpacity:  { type: 'number', description: 'Mask opacity 0-100' },
        channelBlur:  {
          type: 'object',
          description: 'Optional Channel Blur effect for directional edge softening',
          properties: {
            blurRed:   { type: 'number' },
            blurGreen: { type: 'number' },
            blurBlue:  { type: 'number' },
            blurAlpha: { type: 'number' },
            edgesOnly: { type: 'boolean' }
          }
        }
      }
    },
    generator: generators.generateApplyEdgeFeatherAdvanced
  },

  // 7.9 — apply_voice_cleanup_chain
  {
    name: 'apply_voice_cleanup_chain',
    description: 'Apply a voice cleanup effect chain using built-in AE audio effects: High-Low Pass (rumble+hiss cut) + Parametric EQ (presence boost) + Bass & Treble (clarity lift). Note: AE has no native DeNoise — for full DeNoise use Premiere\'s finalize_audio_chain.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:           { type: 'number', description: 'Comp ID' },
        compName:         { type: 'string', description: 'Comp name' },
        layerIndex:       { type: 'number', description: 'Layer index (1-based)' },
        layerName:        { type: 'string', description: 'Layer name' },
        lowCutHz:         { type: 'number', description: 'High-pass cutoff Hz (default 80)' },
        highCutHz:        { type: 'number', description: 'Low-pass cutoff Hz (default 12000)' },
        presenceBoostDb:  { type: 'number', description: 'EQ boost at presence band dB (default 3)' },
        presenceHz:       { type: 'number', description: 'Presence band center Hz (default 3000)' },
        trebleBoostDb:    { type: 'number', description: 'Bass & Treble high shelf dB (default 5)' }
      }
    },
    generator: generators.generateApplyVoiceCleanupChain
  },

  // 7.10 — auto_color_match
  {
    name: 'auto_color_match',
    description: 'Auto color-match a layer by sampling its luminance via a 9-point grid and applying corrective Lumetri Exposure + Contrast. Since AE\'s Lumetri "Match" is UI-only, this uses sampleImage() for a histogram-based approximation. Pass targetLuminance (0-1) to set the desired mid-grey level.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:           { type: 'number', description: 'Comp ID' },
        compName:         { type: 'string', description: 'Comp name' },
        layerIndex:       { type: 'number', description: 'Layer index (1-based)' },
        layerName:        { type: 'string', description: 'Layer name' },
        targetLuminance:  { type: 'number', description: 'Target avg luminance 0-1 (default 0.45)' },
        targetContrast:   { type: 'number', description: 'Lumetri Contrast value to apply (default 10)' },
        saturation:       { type: 'number', description: 'Lumetri Saturation 0-200, 100=unchanged' },
        sampleTime:       { type: 'number', description: 'Comp time to sample (default = current time)' }
      }
    },
    generator: generators.generateAutoColorMatch
  },

  // 7.11 — apply_color_scopes_check
  {
    name: 'apply_color_scopes_check',
    description: 'Sample a dense pixel grid (32×32 = 1024 points default) on a layer and return a scope report: average luminance, clipped highlights %, crushed shadows %, 10-bucket histogram, and pass/fail. Fast alternative to PNG export — runs entirely in AE via sampleImage().',
    inputSchema: {
      type: 'object',
      properties: {
        compId:              { type: 'number', description: 'Comp ID' },
        compName:            { type: 'string', description: 'Comp name' },
        layerIndex:          { type: 'number', description: 'Layer index (1-based)' },
        layerName:           { type: 'string', description: 'Layer name' },
        sampleTime:          { type: 'number', description: 'Comp time to sample (default = current time)' },
        gridSize:            { type: 'number', description: 'Grid samples per axis (default 32, total = gridSize²)' },
        highlightThreshold:  { type: 'number', description: 'Luma threshold for clipping (default 0.9)' },
        shadowThreshold:     { type: 'number', description: 'Luma threshold for crushing (default 0.05)' },
        clipWarnPercent:     { type: 'number', description: 'Fail if clipped% > this (default 2)' },
        crushWarnPercent:    { type: 'number', description: 'Fail if crushed% > this (default 5)' }
      }
    },
    generator: generators.generateApplyColorScopesCheck
  },

  // 7.12 — apply_set_matte
  {
    name: 'apply_set_matte',
    description: 'Apply Set Matte effect (ADBE Set Matte3) to composite a layer using another layer\'s channel as the alpha matte. Equivalent to Effects > Channel > Set Matte. Specify matteLayerIndex or matteLayerName to choose the matte source.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:              { type: 'number', description: 'Comp ID' },
        compName:            { type: 'string', description: 'Comp name' },
        layerIndex:          { type: 'number', description: 'Target layer index (1-based)' },
        layerName:           { type: 'string', description: 'Target layer name' },
        matteLayerIndex:     { type: 'number', description: 'Matte source layer index (1-based within comp)' },
        matteLayerName:      { type: 'string', description: 'Matte source layer name' },
        useForMatte:         { type: 'string', enum: ['alpha','luma','red','green','blue','max','min'], description: 'Which channel to use as matte (default: alpha)' },
        invertMatte:         { type: 'boolean', description: 'Invert the matte (default false)' },
        composeWithOriginal: { type: 'boolean', description: 'Compose matte with original alpha' },
        stretchToFit:        { type: 'boolean', description: 'Stretch matte layer if sizes differ (default: center)' },
        premultiply:         { type: 'boolean', description: 'Premultiply matte layer' }
      }
    },
    generator: generators.generateApplySetMatte
  },

  // 7.13 — apply_color_finesse_workflow
  {
    name: 'apply_color_finesse_workflow',
    description: 'Apply a named color-grade preset via Lumetri Color: warm, cool, cinematic, vintage, desaturated. Manual Lumetri Basic params override the preset. Useful for quick one-shot color looks without building a full Lumetri setup.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:      { type: 'number', description: 'Comp ID' },
        compName:    { type: 'string', description: 'Comp name' },
        layerIndex:  { type: 'number', description: 'Layer index (1-based)' },
        layerName:   { type: 'string', description: 'Layer name' },
        preset:      { type: 'string', enum: ['warm','cool','cinematic','vintage','desaturated'], description: 'Color grade preset' },
        exposure:    { type: 'number', description: 'Lumetri Exposure override (-5 to +5)' },
        contrast:    { type: 'number', description: 'Lumetri Contrast override (-100 to +100)' },
        highlights:  { type: 'number', description: 'Lumetri Highlights override' },
        shadows:     { type: 'number', description: 'Lumetri Shadows override' },
        whites:      { type: 'number', description: 'Lumetri Whites override' },
        blacks:      { type: 'number', description: 'Lumetri Blacks override' },
        saturation:  { type: 'number', description: 'Lumetri Saturation 0-200 (100=unchanged)' },
        temperature: { type: 'number', description: 'Lumetri Temperature (-100 to +100)' },
        tint:        { type: 'number', description: 'Lumetri Tint (-100 to +100)' }
      }
    },
    generator: generators.generateApplyColorFinesse
  },

  // 7.14 — text_animator_per_character
  {
    name: 'text_animator_per_character',
    description: 'Add a Wiggly Selector text animator for per-character jitter/shake. Creates a new animator with a Wiggly Selector and property animators (position, rotation, opacity, scale) that independently randomize per-character over time. Classic "organic text" effect.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:             { type: 'number', description: 'Comp ID' },
        compName:           { type: 'string', description: 'Comp name' },
        layerIndex:         { type: 'number', description: 'Text layer index (1-based)' },
        layerName:          { type: 'string', description: 'Text layer name' },
        animatorName:       { type: 'string', description: 'Animator name (default: Wiggly Jitter)' },
        position:           { type: 'array', items: { type: 'number' }, description: '[x,y] jitter offset px, e.g. [5,5]' },
        rotation:           { type: 'number', description: 'Jitter rotation degrees, e.g. 5' },
        opacity:            { type: 'number', description: 'Jitter opacity range 0-100' },
        scale:              { type: 'number', description: 'Jitter scale percent, e.g. 10' },
        wigglesPerSecond:   { type: 'number', description: 'Wiggle speed (default 5)' },
        correlation:        { type: 'number', description: '0-100: 0=independent chars, 100=all move same (default 50)' },
        temporalPhase:      { type: 'number', description: 'Temporal phase offset degrees' },
        spatialPhase:       { type: 'number', description: 'Spatial phase offset degrees' },
        maxAmount:          { type: 'number', description: 'Selector max amount (default 100)' },
        minAmount:          { type: 'number', description: 'Selector min amount (default -100)' }
      }
    },
    generator: generators.generateTextAnimatorPerCharacter
  },

  // ============================================
  // TEMPLATE TOOLS (Motion Graphics)
  // ============================================
  {
    name: 'create_lower_third',
    description: 'Create a lower third graphic with animated text',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        style: { type: 'string', enum: ['modern', 'corporate', 'news', 'minimal', 'social'] },
        name: { type: 'string', description: 'Person/entity name' },
        title: { type: 'string', description: 'Title/role' },
        subtitle: { type: 'string', description: 'Optional subtitle' },
        duration: { type: 'number', description: 'Duration in seconds' },
        animateIn: { type: 'boolean' },
        animateOut: { type: 'boolean' },
        primaryColor: { type: 'object' },
        secondaryColor: { type: 'object' },
        textColor: { type: 'object' },
        position: { type: 'string', enum: ['bottomLeft', 'bottomRight', 'bottomCenter'] }
      },
      required: ['style', 'name', 'title']
    },
    generator: generators.generateCreateLowerThird
  },
  {
    name: 'create_title_card',
    description: 'Create a title card with animations',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        style: { type: 'string', enum: ['cinematic', 'documentary', 'social', 'minimal'] },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        duration: { type: 'number' },
        fontFamily: { type: 'string' },
        fontSize: { type: 'number' },
        color: { type: 'object' },
        backgroundColor: { type: 'object' }
      },
      required: ['style', 'title']
    },
    generator: generators.generateCreateTitleCard
  },
  {
    name: 'create_transition',
    description: 'Create a transition effect layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        type: { type: 'string', enum: ['wipe_left', 'wipe_right', 'wipe_up', 'wipe_down', 'dissolve', 'push', 'slide', 'zoom'] },
        duration: { type: 'number' },
        easing: { type: 'string', enum: ['linear', 'easeIn', 'easeOut', 'easeInOut'] },
        color: { type: 'object' }
      },
      required: ['type']
    },
    generator: generators.generateCreateTransition
  },
  {
    name: 'create_logo_reveal',
    description: 'Create an animated logo reveal',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        logoItemId: { type: 'number', description: 'Project item ID of logo' },
        logoItemName: { type: 'string', description: 'Project item name of logo' },
        style: { type: 'string', enum: ['fade', 'scale', 'slide', 'spin', 'glitch', 'particle'] },
        duration: { type: 'number' },
        backgroundColor: { type: 'object' }
      }
    },
    generator: generators.generateCreateLogoReveal
  },
  {
    name: 'create_text_animator',
    description: 'Add a text animator to a text layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        animatorType: { type: 'string', enum: ['typewriter', 'fadeInChars', 'scaleInChars', 'slideInChars', 'randomize', 'wave'] },
        duration: { type: 'number' },
        delay: { type: 'number', description: 'Delay between characters' }
      },
      required: ['animatorType']
    },
    generator: generators.generateCreateTextAnimator
  },

  // ============================================
  // ASSET TOOLS
  // ============================================
  {
    name: 'import_folder',
    description: 'Import all files from a folder',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Folder path' },
        recursive: { type: 'boolean', description: 'Include subfolders' }
      },
      required: ['path']
    },
    generator: generators.generateImportFolder
  },
  {
    name: 'replace_footage',
    description: 'Replace footage item with a new file',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: { type: 'number' },
        itemName: { type: 'string' },
        newPath: { type: 'string', description: 'Path to new footage file' }
      },
      required: ['newPath']
    },
    generator: generators.generateReplaceFootage
  },
  {
    name: 'organize_project_items',
    description: 'Organize project items into folders',
    inputSchema: {
      type: 'object',
      properties: {
        structure: { type: 'string', enum: ['type', 'usage', 'custom'] },
        customFolders: { type: 'array', items: { type: 'string' } }
      }
    },
    generator: generators.generateOrganizeProjectItems
  },
  {
    name: 'find_missing_footage',
    description: 'Find all missing footage items in the project',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateFindMissingFootage
  },
  {
    name: 'collect_files',
    description: 'Collect project files to a folder',
    inputSchema: {
      type: 'object',
      properties: {
        outputPath: { type: 'string', description: 'Output folder path' },
        includeFootage: { type: 'boolean' },
        includeFonts: { type: 'boolean' }
      },
      required: ['outputPath']
    },
    generator: generators.generateCollectFiles
  },
  {
    name: 'reduce_project',
    description: 'Remove unused items from project',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' }
      }
    },
    generator: generators.generateReduceProject
  },

  // ============================================
  // MARKER TOOLS
  // ============================================
  {
    name: 'add_composition_marker',
    description: 'Add a marker to a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        time: { type: 'number', description: 'Time in seconds' },
        comment: { type: 'string' },
        duration: { type: 'number' },
        chapter: { type: 'string' },
        url: { type: 'string' },
        frameTarget: { type: 'string' },
        cuePointName: { type: 'string' }
      },
      required: ['time']
    },
    generator: generators.generateAddCompositionMarker
  },
  {
    name: 'add_layer_marker',
    description: 'Add a marker to a layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        time: { type: 'number' },
        comment: { type: 'string' },
        duration: { type: 'number' }
      },
      required: ['time']
    },
    generator: generators.generateAddLayerMarker
  },
  {
    name: 'get_markers',
    description: 'Get all markers from a composition or layer',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' }
      }
    },
    generator: generators.generateGetMarkers
  },
  {
    name: 'delete_marker',
    description: 'Delete a marker',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        markerIndex: { type: 'number' }
      },
      required: ['markerIndex']
    },
    generator: generators.generateDeleteMarker
  },
  {
    name: 'set_work_area',
    description: 'Set the work area of a composition',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        start: { type: 'number', description: 'Start time in seconds' },
        duration: { type: 'number', description: 'Duration in seconds' }
      },
      required: ['start', 'duration']
    },
    generator: generators.generateSetWorkArea
  },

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

  // ============================================
  // PHASE 1 — EXPORT PIPELINE
  // ============================================
  {
    name: 'export_as_mogrt',
    description: 'Export a composition as a Motion Graphics Template (.mogrt) so Premiere (premiere-pro-mcp) can import it. Calls CompItem.exportAsMotionGraphicsTemplate with an explicit path (never the interactive dialog). Defaults output to ~/Documents/ae-mcp-output/mogrt/<compName>.mogrt. IMPORTANT: run validate_for_mogrt_export first to catch the 6 MOGRT-breaking conditions, and add_property_to_essential_graphics to expose editable properties — a comp with no exposed properties exports fine but is uneditable in Premiere (returned as egWarning).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputPath: { type: 'string', description: 'Full path including filename. Overrides outputFolder + fileName.' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/mogrt' },
        fileName: { type: 'string', description: 'Output filename base (with or without .mogrt). Used only when templateName is omitted — AE binds output filename to motionGraphicsTemplateName so they cannot diverge. Defaults to the comp name.' },
        templateName: { type: 'string', description: 'MOGRT template name shown in Premiere. AE writes the file as "<templateName>.mogrt", so this also overrides fileName for the on-disk name. Defaults to fileName (or the comp name).' },
        overwrite: { type: 'boolean', description: 'Overwrite if the file already exists. Default true.' }
      }
    },
    generator: generators.generateExportAsMogrt
  },
  {
    name: 'render_composition',
    description: 'Render a composition to a video/image file via the native AE render queue (no Adobe Media Encoder — queueInAME is broken on macOS AE 2025+). Output module template controls the codec (e.g. "Lossless", "H.264 - Match Render Settings - 15 Mbps", "PNG Sequence"). Defaults output to ~/Documents/ae-mcp-output/render/<compName>. This call is SYNCHRONOUS and blocks the CEP bridge until the render finishes — use small comps or raise the client timeout. Other queued items are unqueued for the duration and restored after, so only this comp renders.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputPath: { type: 'string', description: 'Full path including filename. Overrides outputFolder + fileName.' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename. AE appends the extension from the output module. Defaults to the comp name.' },
        outputModule: { type: 'string', description: 'Output module template name (run list_render_presets to enumerate). Defaults to the AE queue default (usually Lossless).' },
        renderSettings: { type: 'string', description: 'Render-settings template name (e.g. "Best Settings", "Draft Settings"). Defaults to the AE queue default.' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render the comp work area or its full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file at the target path before queuing. Default true.' }
      }
    },
    generator: generators.generateRenderComposition
  },
  {
    name: 'render_h264_advanced',
    description: 'Render a composition to H.264 (.mp4) targeting a bitrate. AE scripting cannot set an arbitrary H.264 bitrate, so this discovers the installed H.264 output-module templates, parses each one\'s Mbps, and applies the nearest match to targetBitrateMbps (omit to pick a mid template). The result lists availableH264Templates, the chosenTemplate, and estimatedActualMbps from the written file size. For an exact bitrate, create a custom H.264 OM template in AE and use render_composition. SYNCHRONOUS — blocks the bridge until done.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename (a .mp4/.mov suffix is stripped). Defaults to the comp name.' },
        targetBitrateMbps: { type: 'number', description: 'Desired bitrate in Mbps. The nearest installed H.264 template is chosen. Omit to pick a middle template.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file before queuing. Default true.' }
      }
    },
    generator: generators.generateRenderH264Advanced
  },
  {
    name: 'render_png_sequence_alpha',
    description: 'Render a composition to a PNG image sequence WITH an alpha channel (RGBA). AE 26 makes the output Format read-only via setSettings, so format comes from a template: a user-made PNG preset is used if present, otherwise AE\'s built-in hidden PNG frame-export template ("_HIDDEN X-Factor") which outputs PNG+alpha. Files are written as <base>_[#####].png and the real frame count is returned (result.chosenTemplate shows which template was used). SYNCHRONOUS — keep the comp/work area short or raise the client timeout (one PNG per frame).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename for the sequence (frame numbers are appended). Defaults to the comp name.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        straightAlpha: { type: 'boolean', description: 'Use Straight (Unmatted) alpha instead of Premultiplied (Matted). Default false (premultiplied).' },
        bitDepth: { type: 'number', enum: [8, 16, 32], description: 'PNG bit depth per channel when using the built-in template. Default 8 (standard 8-bit RGBA).' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete existing <base>_*.png frames before rendering. Default true.' }
      }
    },
    generator: generators.generateRenderPngSequenceAlpha
  },
  {
    name: 'render_prores',
    description: 'Render a composition to Apple ProRes (.mov) — macOS. AE 26 cannot set the ProRes codec via scripting, so this discovers installed ProRes output-module templates and applies the best match (bias with quality: 422/422HQ/4444/4444XQ/proxy/lt), or use template to force an exact name. If NO ProRes template is installed it throws a clear, actionable error explaining how to create one once in AE (Output Module > Format: QuickTime > Codec: Apple ProRes > Make Template). result.proresTemplatesFound lists what was available. SYNCHRONOUS.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename (a .mov/.mp4 suffix is stripped). Defaults to the comp name.' },
        quality: { type: 'string', enum: ['422', '422HQ', '4444', '4444XQ', 'proxy', 'lt'], description: 'Bias which installed ProRes template is chosen by matching its name.' },
        template: { type: 'string', description: 'Force an exact output-module template name (overrides quality). Errors if not installed.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file before queuing. Default true.' }
      }
    },
    generator: generators.generateRenderProRes
  },
  {
    name: 'render_dpx_exr',
    description: 'Render a composition to an OpenEXR or DPX/Cineon image sequence (VFX delivery). AE 26 cannot set these formats via scripting, so this discovers an installed EXR (or DPX) output-module template and applies it, or use template to force an exact name. If none is installed it throws a clear, actionable error explaining how to create one once in AE. Files are written <base>_[#####].<ext> and the frame count is returned. SYNCHRONOUS.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename for the sequence. Defaults to the comp name.' },
        format: { type: 'string', enum: ['exr', 'dpx'], description: 'Target sequence format. Default "exr".' },
        template: { type: 'string', description: 'Force an exact output-module template name. Errors if not installed.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete existing <base>_*.<ext> frames before rendering. Default true.' }
      }
    },
    generator: generators.generateRenderDpxExr
  },
  {
    name: 'send_to_ame',
    description: 'Send a composition to Adobe Media Encoder (AME). NOTE: renderQueue.queueInAME is broken on macOS AE 2025+ (Adobe bug). On Windows this queues the comp to AME (renderImmediately starts the render). On macOS it warns and — by default — falls back to a native AE render queue render so you still get output (set fallbackNativeRender:false to skip). The result reports platform, method ("ame" | "native-fallback" | "none"), and a warning. For straightforward output prefer render_composition / render_h264_advanced.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename. AE appends the extension from the output module. Defaults to the comp name.' },
        outputModule: { type: 'string', description: 'Output-module template name (run list_render_presets). Defaults to the AE queue default.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        renderImmediately: { type: 'boolean', description: 'Windows/AME only: start the AME render immediately instead of just queuing. Default false.' },
        fallbackNativeRender: { type: 'boolean', description: 'macOS only: render natively via the AE render queue when AME is unavailable. Default true.' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file before queuing. Default true.' }
      }
    },
    generator: generators.generateSendToAme
  },
  {
    name: 'apply_content_aware_fill_workflow',
    description: 'Rig a layer for Content-Aware Fill (object removal from footage). The "Generate Fill Layer" step is UI-only (no scripting API), so this verifies/sets up the prerequisite mask and returns the exact manual steps. Reports mask count and readiness; with createMaskIfNone:true it adds a starter rectangular mask you then reshape around the object. After this, open Window > Content-Aware Fill, set Fill Method + Range, and click Generate Fill Layer.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        layerIndex: { type: 'number', description: 'Layer index (1-based)' },
        layerName: { type: 'string', description: 'Layer name (alternative to index)' },
        fillMethod: { type: 'string', enum: ['object', 'surface', 'edgeBlending'], description: 'Documented for guidance; the actual choice is set in the CAF panel. Default "object".' },
        createMaskIfNone: { type: 'boolean', description: 'Add a starter rectangular mask if the layer has none. Default false (you usually draw your own around the object).' },
        maskInsetPercent: { type: 'number', description: 'Inset of the starter mask from the comp edges, in percent. Default 25.' }
      }
    },
    generator: generators.generateApplyContentAwareFillWorkflow
  },
  {
    name: 'apply_mocha_workflow',
    description: 'Set up a layer for Boris FX Mocha planar tracking. The Mocha tracker itself runs in an external UI that AE scripting cannot drive (the tracker effect is not addable via script), so this adds the scriptable "mocha shape" importer (matchName ISL MochaShapeImporter, opt out with addShapeImporter:false) and returns the manual steps: select the layer, AE menu Animation > Track in Boris FX Mocha, track, then paste the exported data onto a mask/Transform/Corner Pin.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        layerIndex: { type: 'number', description: 'Layer index (1-based)' },
        layerName: { type: 'string', description: 'Layer name (alternative to index)' },
        addShapeImporter: { type: 'boolean', description: 'Add the scriptable "mocha shape" importer effect. Default true.' }
      }
    },
    generator: generators.generateApplyMochaWorkflow
  },

  // ============================================
  // PHASE 9 — AI PREMIUM (lean / Claude-as-the-model)
  // ============================================
  {
    name: 'apply_motion_recipe',
    description: 'Apply a NAMED motion preset to a layer\'s Transform with proper keyframes + easing (or an expression for loop recipes). Lets Claude map a plain-language request ("bay vào từ trái, bounce nhẹ") onto a deterministic recipe. Recipes: slide_in, slide_out (use direction), pop_in, pop_out (scale overshoot), fade_up, fade_down (subtle rise + opacity), wiggle (Position wiggle expression), breathe (Scale pulse expression). intensity (0-100) controls overshoot for slide_in/pop_in and amplitude for wiggle/breathe. Built on the same keyframe+temporal-ease path as set_keyframe_advanced; safe for MOGRT export (keyframe recipes) — the wiggle/breathe expressions are self-contained.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        layerIndex: { type: 'number', description: 'Layer index (1-based)' },
        layerName: { type: 'string', description: 'Layer name (alternative to index)' },
        recipe: { type: 'string', enum: ['slide_in', 'slide_out', 'pop_in', 'pop_out', 'fade_up', 'fade_down', 'wiggle', 'breathe'], description: 'Which motion recipe to apply.' },
        direction: { type: 'string', enum: ['left', 'right', 'up', 'down'], description: 'Slide direction for slide_in/slide_out. Default "left".' },
        startTime: { type: 'number', description: 'Comp time (seconds) where the motion starts. Default 0.' },
        duration: { type: 'number', description: 'Length of the motion in seconds. Default 0.6.' },
        distance: { type: 'number', description: 'Offset distance in px for slides/fades. 0 = auto from comp size. Default 0.' },
        intensity: { type: 'number', description: '0-100. Overshoot strength for slide_in/pop_in; wiggle/breathe amplitude. Default 50.' }
      },
      required: ['recipe']
    },
    generator: generators.generateApplyMotionRecipe
  },
  {
    name: 'generate_subtitles_from_transcript',
    description: 'Turn a transcript into time-synced subtitle text layers in a comp. Speech-to-text is NOT done here (do it in Premiere via transcribe_sequence, or pass segments directly) — this renders the subtitles: one text layer per segment, trimmed to [start,end], opacity fade in/out, centered near the bottom, with optional size/color/font. Returns the created subtitle list. For guaranteed Vietnamese glyphs, follow up with set_vietnamese_font_safe. Point text does not wrap — keep each segment short.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        segments: {
          type: 'array',
          description: 'Transcript segments in order.',
          items: {
            type: 'object',
            properties: {
              text: { type: 'string', description: 'Subtitle line text.' },
              start: { type: 'number', description: 'Start time in seconds (comp time).' },
              end: { type: 'number', description: 'End time in seconds (comp time).' }
            },
            required: ['text', 'start', 'end']
          }
        },
        fontSize: { type: 'number', description: 'Font size in px. Default 60.' },
        fontFamily: { type: 'string', description: 'Font postScriptName (best-effort). Omit to use the comp default; fix later with set_vietnamese_font_safe.' },
        color: { type: 'object', description: 'Text color in 0-1 RGB, e.g. {"r":1,"g":1,"b":1}. Default white.', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } } },
        bottomMarginPercent: { type: 'number', description: 'Vertical position: percent of comp height up from the bottom. Default 12.' },
        fade: { type: 'number', description: 'Fade in/out duration in seconds (0 = no fade). Default 0.15.' },
        namePrefix: { type: 'string', description: 'Layer name prefix. Default "Sub".' }
      },
      required: ['segments']
    },
    generator: generators.generateSubtitlesFromTranscript
  },
  {
    name: 'suggest_color_grade',
    description: 'Set up an AI color-grade suggestion (Claude-in-the-loop). This does NOT grade by itself — it exports a reference frame to PNG so Claude can Read/SEE the actual image, plus lists the TGLT LUT catalog + comp info. WORKFLOW: 1) call this, 2) Read the returned framePath to view the frame, 3) judge exposure/white-balance/mood and apply a grade via apply_lumetri (+ optionally recommend a listed LUT; apply_lut is best-effort). Frame export prefers CompItem.saveFrameToPng, falling back to a single-frame render. Returns framePath, method, sampleTime, comp info, and luts[].',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        time: { type: 'number', description: 'Comp time (seconds) of the reference frame. Default = middle of the comp.' },
        outputFolder: { type: 'string', description: 'Where to write the reference PNG. Default ~/Documents/ae-mcp-output/grade.' },
        fileName: { type: 'string', description: 'Base filename for the frame. Default <comp>_t<ms>.' },
        lutFolder: { type: 'string', description: 'Folder to scan for .cube LUTs. Default the TGLT Sony S-Log3 catalog on /Volumes/Hi (best-effort if unmounted).' }
      }
    },
    generator: generators.generateSuggestColorGrade
  },
  {
    name: 'list_render_presets',
    description: 'List the render-settings and output-module template names available on this machine. Template names must match LOCAL presets exactly — render_composition will silently skip an apply if the name does not exist, so always call this first to discover what is installed.',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateListRenderPresets
  },
  {
    name: 'get_output_folder',
    description: 'Resolve the shared AE output folder (defaults to ~/Documents/ae-mcp-output) and list its contents. Premiere MCP reads from the same location so MOGRT/render handoffs do not need explicit paths. Optional subfolder narrows to a category (e.g. "mogrt", "render"). Creates the folder if missing.',
    inputSchema: {
      type: 'object',
      properties: {
        subfolder: { type: 'string', description: 'Subfolder under the output root (e.g. "mogrt", "render"). Empty returns the root.' },
        create: { type: 'boolean', description: 'Create the folder if it does not exist. Default true.' }
      }
    },
    generator: generators.generateGetOutputFolder
  },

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

  // ============================================
  // PHASE 2.5 — TEMPLATE CARDS (fill catalog gaps)
  // ============================================
  // Audit (mogrtOnly:true) showed end_card and logo_reveal categories had 0
  // MOGRTs across 144k assets. These two generators close that gap.
  {
    name: 'create_end_card_mogrt',
    description: 'Build a TGLT end-card / outro composition (background solid + title + subtitle + channel name + CTA button shape with rounded corners), auto-expose 4 editable Essential Graphics properties (Title, Subtitle, Channel, Button Color), and (if autoExport=true, the default) export as MOGRT in one call. Idempotent — removes a prior comp of the same name before building. Defaults are TGLT brand (black bg, primary red button, SVN-Gilroy heading + BeVietnamPro-Regular body).',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Composition name. Default "TGLT_EndCard".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 5.' },
        titleText: { type: 'string', description: 'Default "Cảm ơn đã xem"' },
        subtitleText: { type: 'string', description: 'Default "Subscribe để xem thêm video hay"' },
        channelText: { type: 'string', description: 'Default "Thế Giới Lọc Tổng"' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'RGB 0..1 triple. Default TGLT black [0.059,0.067,0.082].' },
        buttonColor: { type: 'array', items: { type: 'number' }, description: 'RGB 0..1 triple. Default TGLT primary red [0.784,0.063,0.188].' },
        headingFont: { type: 'string', description: 'PostScript name. Default "SVN-Gilroy".' },
        bodyFont: { type: 'string', description: 'PostScript name. Default "BeVietnamPro-Regular".' },
        autoExport: { type: 'boolean', description: 'Run exportAsMotionGraphicsTemplate inline after build. Default true.' },
        outputFolder: { type: 'string', description: 'Where the .mogrt is written. Default ~/Documents/ae-mcp-output/mogrt.' },
        templateName: { type: 'string', description: 'MOGRT template name shown in Premiere. Defaults to compName.' }
      }
    },
    generator: generators.generateCreateEndCardMogrt
  },
  {
    name: 'create_logo_reveal_mogrt',
    description: 'Build a TGLT logo-reveal composition with a scale-up + fade-in animation over the first 1 second and a brand tagline that fades in after 1.2s. If logoPath is provided and exists, imports the PNG/SVG as the logo layer; otherwise uses a "LOGO" text placeholder. Auto-exposes the Brand text Source Text as an Essential Graphics property and (if autoExport=true) exports as MOGRT in one call. Default duration 3s.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Composition name. Default "TGLT_LogoReveal".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 3.' },
        logoPath: { type: 'string', description: 'Absolute path to PNG/SVG logo. If missing/invalid, falls back to a text "LOGO" placeholder.' },
        brandText: { type: 'string', description: 'Default "THẾ GIỚI LỌC TỔNG".' },
        brandFont: { type: 'string', description: 'PostScript name. Default "SVN-Gilroy".' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'RGB 0..1 triple. Default TGLT black [0.059,0.067,0.082].' },
        autoExport: { type: 'boolean', description: 'Default true.' },
        outputFolder: { type: 'string', description: 'Default ~/Documents/ae-mcp-output/mogrt.' },
        templateName: { type: 'string', description: 'Default compName.' }
      }
    },
    generator: generators.generateCreateLogoRevealMogrt
  },
  {
    name: 'create_lower_third_v2',
    description: 'Build a TGLT-branded lower-third composition (background bar + name text + subtitle text) with slide-in animation from the left over the first 0.6s. Bar positioned in the lower-left third. Auto-exposes 3 Essential Graphics properties (Name, Subtitle, Bar Color) and (if autoExport=true) exports as MOGRT in one call. Defaults: TGLT primary red bar #C81030, SVN-Gilroy heading, BeVietnamPro-Regular body, 5s duration.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Default "TGLT_LowerThird".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 5.' },
        nameText: { type: 'string', description: 'Default "Nguyễn Văn A"' },
        subtitleText: { type: 'string', description: 'Default "Chuyên gia"' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'Bar fill rgb 0..1. Default TGLT primary red [0.784,0.063,0.188].' },
        textColor: { type: 'array', items: { type: 'number' }, description: 'Name + subtitle fill rgb 0..1. Default white [1,1,1].' },
        headingFont: { type: 'string', description: 'Default "SVN-Gilroy".' },
        bodyFont: { type: 'string', description: 'Default "BeVietnamPro-Regular".' },
        autoExport: { type: 'boolean', description: 'Default true.' },
        outputFolder: { type: 'string', description: 'Default ~/Documents/ae-mcp-output/mogrt.' },
        templateName: { type: 'string', description: 'Default compName.' }
      }
    },
    generator: generators.generateCreateLowerThirdV2
  },
  {
    name: 'create_callout_v2',
    description: 'Build a TGLT-branded annotation callout (semi-transparent rounded-rect box + text) that pops in via scale animation over 0.3s. Anchored at positionX/positionY (default centred at 35% from top of frame). Auto-exposes 2 Essential Graphics properties (Callout Text, Box Color). Defaults: near-black box #0F1115 at 80% opacity, white text, BeVietnamPro-Regular, 3s duration.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Default "TGLT_Callout".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 3.' },
        text: { type: 'string', description: 'Default "Nhấn vào đây".' },
        boxColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default near-black [0.059,0.067,0.082].' },
        boxOpacity: { type: 'number', description: '0..100. Default 80.' },
        textColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default white.' },
        bodyFont: { type: 'string', description: 'Default "BeVietnamPro-Regular".' },
        positionX: { type: 'number', description: 'Anchor X pixel. Default centred.' },
        positionY: { type: 'number', description: 'Anchor Y pixel. Default 35% from top.' },
        autoExport: { type: 'boolean' },
        outputFolder: { type: 'string' },
        templateName: { type: 'string' }
      }
    },
    generator: generators.generateCreateCalloutV2
  },
  {
    name: 'create_infographic_bar',
    description: 'Build a TGLT-branded animated infographic bar (single bar growing left-to-right over 1.2s, label above, value text appearing at the right end after the bar reaches 100%). Auto-exposes 3 Essential Graphics properties (Label, Value, Bar Color). The bar anchors at its LEFT edge so Scale.X grows rightwards correctly. Defaults: brand primary red bar, dark TGLT bg #0F1115, SVN-Gilroy label + BeVietnamPro-Regular value, 4s duration.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Default "TGLT_InfographicBar".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 4.' },
        labelText: { type: 'string', description: 'Default "Tiết kiệm điện".' },
        valueText: { type: 'string', description: 'Default "85%".' },
        barColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default TGLT primary red.' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default near-black.' },
        headingFont: { type: 'string', description: 'Default "SVN-Gilroy".' },
        bodyFont: { type: 'string', description: 'Default "BeVietnamPro-Regular".' },
        autoExport: { type: 'boolean' },
        outputFolder: { type: 'string' },
        templateName: { type: 'string' }
      }
    },
    generator: generators.generateCreateInfographicBar
  }
];

// Create tool lookup map
const toolMap = new Map<string, typeof TOOLS[0]>();
TOOLS.forEach(tool => toolMap.set(tool.name, tool));

// Create communicator
const communicator = new FileCommunicator({ logger });

// Create MCP server
const server = new Server(
  {
    name: 'ae-mcp',
    version: '1.0.0'
  },
  {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {}
    }
  }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOLS.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }))
  };
});

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  const tool = toolMap.get(name);
  if (!tool) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ success: false, error: `Unknown tool: ${name}` })
        }
      ],
      isError: true
    };
  }

  try {
    // Local handlers (e.g. Phase 2 catalog queries, Phase 3 brand-kit wrappers).
    // Pure-local tools (catalog) ignore ctx; hybrid tools (brand-kit) load config
    // locally then use ctx.communicator to execute a JSX script via the bridge.
    if ('localHandler' in tool && typeof (tool as any).localHandler === 'function') {
      const data = await (tool as any).localHandler(args as any || {}, { communicator });
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, data }) }],
        isError: false
      };
    }

    // Generate the script
    const script = (tool as any).generator(args as any || {});

    // Execute in After Effects
    const result = await communicator.executeScript(script);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result)
        }
      ],
      isError: !result.success
    };
  } catch (error) {
    const errorResponse = createErrorResponse(error instanceof Error ? error : String(error));
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(errorResponse)
        }
      ],
      isError: true
    };
  }
});

// List resources handler
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: 'ae://project/current',
        name: 'Current Project',
        description: 'Information about the current After Effects project',
        mimeType: 'application/json'
      },
      {
        uri: 'ae://compositions',
        name: 'Compositions',
        description: 'List of all compositions in the project',
        mimeType: 'application/json'
      }
    ]
  };
});

// Read resource handler
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  try {
    let script: string;

    if (uri === 'ae://project/current') {
      script = generators.generateGetProjectInfo();
    } else if (uri === 'ae://compositions') {
      script = generators.generateListCompositions();
    } else {
      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify({ error: 'Unknown resource' })
          }
        ]
      };
    }

    const result = await communicator.executeScript(script);

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(result.data || result)
        }
      ]
    };
  } catch (error) {
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify({ error: String(error) })
        }
      ]
    };
  }
});

// List prompts handler
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: 'create-animation',
        description: 'Create an animated composition with common motion graphics elements'
      },
      {
        name: 'setup-project',
        description: 'Set up a new project with standard folder structure'
      }
    ]
  };
});

// Get prompt handler
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  const { name } = request.params;

  if (name === 'create-animation') {
    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Help me create an animated composition. I want to add text with entrance animations, shapes, and smooth transitions.'
          }
        }
      ]
    };
  } else if (name === 'setup-project') {
    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Set up a new After Effects project with organized folders for footage, compositions, and precomps.'
          }
        }
      ]
    };
  }

  return {
    messages: []
  };
});

// Main entry point
async function main() {
  logger.info('Starting AE-MCP server...');

  const transport = new StdioServerTransport();

  await server.connect(transport);

  logger.info('AE-MCP server running');
}

main().catch((error) => {
  logger.error('Fatal error', { error: String(error) });
  process.exit(1);
});
