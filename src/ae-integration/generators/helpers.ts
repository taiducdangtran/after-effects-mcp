/**
 * ES3 Helper Functions for Script Generation
 *
 * These helpers ensure all generated ExtendScript code is ES3 compliant.
 * CRITICAL: Never use template literals, arrow functions, const/let, or modern array methods.
 */

import { AE_PROPERTY_PATHS } from '../../types/aeTypes.js';

/**
 * Escape a string for use in generated ES3 code
 */
export function escapeString(str: string): string {
  if (typeof str !== 'string') {
    return String(str);
  }
  return str
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

/**
 * Canonicalize the well-known macOS top-level symlinks (/tmp, /var, /etc all
 * point into /private). ExtendScript's Folder.create() cannot create
 * directories *under* a symlink, so a path like "/tmp/foo" silently fails to
 * build. Rewriting to the real "/private/tmp/foo" location makes it work.
 * No-op on any other path (including Windows paths).
 */
export function normalizeMacPath(path: string): string {
  if (typeof path !== 'string') {
    return path;
  }
  return path.replace(/^\/(tmp|var|etc)(\/|$)/, '/private/$1$2');
}

/**
 * Convert a JavaScript array to ES3 array literal string
 */
export function arrayToES3(arr: any[]): string {
  const items: string[] = [];
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (typeof item === 'string') {
      items.push('"' + escapeString(item) + '"');
    } else if (typeof item === 'number' || typeof item === 'boolean') {
      items.push(String(item));
    } else if (Array.isArray(item)) {
      items.push(arrayToES3(item));
    } else if (item === null) {
      items.push('null');
    } else if (typeof item === 'object') {
      items.push(objectToES3(item));
    } else {
      items.push(String(item));
    }
  }
  return '[' + items.join(', ') + ']';
}

/**
 * Convert a JavaScript object to ES3 object literal string
 */
export function objectToES3(obj: Record<string, any>): string {
  const pairs: string[] = [];
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const value = obj[key];
      let valueStr: string;
      if (typeof value === 'string') {
        valueStr = '"' + escapeString(value) + '"';
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        valueStr = String(value);
      } else if (Array.isArray(value)) {
        valueStr = arrayToES3(value);
      } else if (value === null) {
        valueStr = 'null';
      } else if (typeof value === 'object') {
        valueStr = objectToES3(value);
      } else {
        valueStr = String(value);
      }
      pairs.push('"' + escapeString(key) + '": ' + valueStr);
    }
  }
  return '{' + pairs.join(', ') + '}';
}

/**
 * Convert color object to AE color array [r, g, b] or [r, g, b, a]
 */
export function colorToES3(color: { r: number; g: number; b: number; a?: number }): string {
  // Coalesce each channel per-channel: a missing/non-numeric channel becomes 0
  // instead of emitting `undefined` (which yields a broken ES3 array).
  const r = (typeof color.r === 'number') ? color.r : 0;
  const g = (typeof color.g === 'number') ? color.g : 0;
  const b = (typeof color.b === 'number') ? color.b : 0;
  if (color.a !== undefined) {
    const a = (typeof color.a === 'number') ? color.a : 0;
    return '[' + r + ', ' + g + ', ' + b + ', ' + a + ']';
  }
  return '[' + r + ', ' + g + ', ' + b + ']';
}

/**
 * Convert position object to AE position array [x, y] or [x, y, z]
 */
export function positionToES3(pos: { x: number; y: number; z?: number }): string {
  if (pos.z !== undefined) {
    return '[' + pos.x + ', ' + pos.y + ', ' + pos.z + ']';
  }
  return '[' + pos.x + ', ' + pos.y + ']';
}

/**
 * Get the AE property path from a friendly name
 */
export function getPropertyPath(propertyName: string): string {
  // Check if it's a known property alias
  const knownPath = AE_PROPERTY_PATHS[propertyName];
  if (knownPath) {
    return knownPath;
  }
  // Return as-is (might be a direct path)
  return propertyName;
}

/**
 * Generate ES3 code to get a property by path
 */
export function generatePropertyAccess(layerVar: string, propertyName: string): string {
  const path = getPropertyPath(propertyName);
  // Support both '/' and '.' as separators. AE matchNames never contain dots,
  // so dot-separated paths like "ADBE Mask Parade.1.ADBE Mask Shape" are safe to split.
  const parts = path.includes('/') ? path.split('/') : path.split('.');

  let script = '';
  script += 'var prop = ' + layerVar + ';\n';

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    script += 'if (prop) {\n';
    if (/^\d+$/.test(part)) {
      // Numeric segment = property index (e.g. mask 1 inside ADBE Mask Parade)
      script += '  prop = prop.property(' + parseInt(part, 10) + ');\n';
    } else {
      script += '  prop = prop.property("' + escapeString(part) + '");\n';
    }
    script += '}\n';
  }

  script += 'if (!prop) {\n';
  script += '  throw new Error("Property not found: ' + escapeString(propertyName) + '");\n';
  script += '}\n';

  return script;
}

/**
 * Generate ES3 code to get a layer by index or name
 */
export function generateLayerAccess(
  compVar: string,
  layerIndex?: number,
  layerName?: string
): string {
  let script = '';

  if (layerIndex !== undefined) {
    script += 'var layer = ' + compVar + '.layer(' + layerIndex + ');\n';
    script += 'if (!layer) {\n';
    script += '  throw new Error("Layer not found at index: ' + layerIndex + '");\n';
    script += '}\n';
  } else if (layerName !== undefined) {
    script += 'var layer = null;\n';
    script += 'for (var i = 1; i <= ' + compVar + '.numLayers; i++) {\n';
    script += '  if (' + compVar + '.layer(i).name === "' + escapeString(layerName) + '") {\n';
    script += '    layer = ' + compVar + '.layer(i);\n';
    script += '    break;\n';
    script += '  }\n';
    script += '}\n';
    script += 'if (!layer) {\n';
    script += '  throw new Error("Layer not found: ' + escapeString(layerName) + '");\n';
    script += '}\n';
  } else {
    script += 'throw new Error("Layer index or name must be provided");\n';
  }

  return script;
}

/**
 * Generate ES3 code to get a composition by ID or name
 */
export function generateCompAccess(compId?: number, compName?: string): string {
  let script = '';

  if (compId !== undefined) {
    script += 'var comp = app.project.itemByID(' + compId + ');\n';
    script += 'if (!comp || !(comp instanceof CompItem)) {\n';
    script += '  throw new Error("Composition not found with ID: ' + compId + '");\n';
    script += '}\n';
  } else if (compName !== undefined) {
    script += 'var comp = null;\n';
    script += 'for (var i = 1; i <= app.project.numItems; i++) {\n';
    script += '  var item = app.project.item(i);\n';
    script += '  if (item instanceof CompItem && item.name === "' + escapeString(compName) + '") {\n';
    script += '    comp = item;\n';
    script += '    break;\n';
    script += '  }\n';
    script += '}\n';
    script += 'if (!comp) {\n';
    script += '  throw new Error("Composition not found: ' + escapeString(compName) + '");\n';
    script += '}\n';
  } else {
    // Use active composition
    script += 'var comp = app.project.activeItem;\n';
    script += 'if (!comp || !(comp instanceof CompItem)) {\n';
    script += '  throw new Error("No active composition. Please select a composition or provide compId/compName.");\n';
    script += '}\n';
  }

  return script;
}

/**
 * Pass-through: do NOT wrap the script in an undo group.
 *
 * host.jsx already wraps every command's eval in a single
 * app.beginUndoGroup/endUndoGroup (and calls endUndoGroup in its own catch on
 * error). Wrapping again here was both redundant and harmful:
 *
 *   1. The nested `app.endUndoGroup();` became the LAST statement eval'd, so it
 *      — not the script's result object — was the eval completion value. Every
 *      tool using this helper silently returned `data: undefined` (this is why
 *      add_shape_layer's `innerRadiusApplied` never reached the dispatcher, so
 *      the polystar 2-pass follow-up never fired).
 *   2. AE only honors the outermost undo group, so the nested group's NAME was
 *      never visible to the user anyway — we lose nothing by not wrapping.
 *
 * Returning the body unchanged makes the script's trailing result expression
 * the eval completion value, restoring `data` for all tools. The `name` arg is
 * kept for call-site compatibility but intentionally unused. Aligns with the
 * Phase 0 rule ("generators must NOT wrap in app.beginUndoGroup").
 */
export function wrapInUndoGroup(script: string, name: string): string {
  void name;
  return script;
}

/**
 * Generate ES3 code to format a result object
 */
export function generateResultObject(properties: Record<string, string>): string {
  let script = 'var result = {};\n';
  for (const key in properties) {
    if (properties.hasOwnProperty(key)) {
      script += 'result["' + escapeString(key) + '"] = ' + properties[key] + ';\n';
    }
  }
  script += 'result;\n';
  return script;
}

/**
 * Generate ES3 code for a conditional block
 */
export function generateConditional(
  condition: string,
  thenBlock: string,
  elseBlock?: string
): string {
  let script = '';
  script += 'if (' + condition + ') {\n';
  const thenLines = thenBlock.split('\n');
  for (let i = 0; i < thenLines.length; i++) {
    if (thenLines[i].trim()) {
      script += '  ' + thenLines[i] + '\n';
    }
  }
  script += '}';
  if (elseBlock) {
    script += ' else {\n';
    const elseLines = elseBlock.split('\n');
    for (let i = 0; i < elseLines.length; i++) {
      if (elseLines[i].trim()) {
        script += '  ' + elseLines[i] + '\n';
      }
    }
    script += '}';
  }
  script += '\n';
  return script;
}

/**
 * Generate ES3 code for a for loop
 */
export function generateForLoop(
  iterVar: string,
  start: string,
  end: string,
  body: string
): string {
  let script = '';
  script += 'for (var ' + iterVar + ' = ' + start + '; ' + iterVar + ' < ' + end + '; ' + iterVar + '++) {\n';
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim()) {
      script += '  ' + lines[i] + '\n';
    }
  }
  script += '}\n';
  return script;
}

/**
 * Validate that a value can be used as a keyframe value
 */
export function formatKeyframeValue(value: number | number[] | string): string {
  if (typeof value === 'number') {
    return String(value);
  } else if (Array.isArray(value)) {
    return arrayToES3(value);
  } else if (typeof value === 'string') {
    // Defensive: some MCP clients serialize array values as a JSON string
    // (e.g. "[100,100]"). Coerce those back to a real array so position/scale
    // keyframes round-trip correctly instead of reaching AE as a string.
    const trimmed = value.trim();
    if (trimmed.charAt(0) === '[' && trimmed.charAt(trimmed.length - 1) === ']') {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return arrayToES3(parsed);
        }
      } catch (e) {
        // Not valid JSON — fall through and treat as a literal string.
      }
    }
    return '"' + escapeString(value) + '"';
  }
  throw new Error('Invalid keyframe value type');
}

/**
 * Generate ES3 code to check if project exists
 */
export function generateProjectCheck(): string {
  let script = '';
  script += 'if (!app.project) {\n';
  script += '  throw new Error("No project is open");\n';
  script += '}\n';
  return script;
}

/**
 * Generate ES3 code for keyframe interpolation type
 */
export function generateInterpolationType(type: string): string {
  const typeMap: Record<string, string> = {
    'LINEAR': 'KeyframeInterpolationType.LINEAR',
    'BEZIER': 'KeyframeInterpolationType.BEZIER',
    'HOLD': 'KeyframeInterpolationType.HOLD'
  };
  return typeMap[type] || 'KeyframeInterpolationType.LINEAR';
}

/**
 * Generate ES3 code for blend mode
 *
 * Resolves the requested mode through an allow-list of valid AE BlendingMode
 * constants so an invalid/odd user value can't produce a broken ExtendScript
 * reference or be used for injection. Falls back to NORMAL. Input keys are
 * normalized (uppercased, spaces/hyphens → underscore) to accept friendly
 * forms like "soft light" or "color-dodge".
 */
export function generateBlendMode(mode: string): string {
  const blendMap: Record<string, string> = {
    'NORMAL': 'BlendingMode.NORMAL',
    'DISSOLVE': 'BlendingMode.DISSOLVE',
    'DANCING_DISSOLVE': 'BlendingMode.DANCING_DISSOLVE',
    'DARKEN': 'BlendingMode.DARKEN',
    'MULTIPLY': 'BlendingMode.MULTIPLY',
    'COLOR_BURN': 'BlendingMode.COLOR_BURN',
    'CLASSIC_COLOR_BURN': 'BlendingMode.CLASSIC_COLOR_BURN',
    'LINEAR_BURN': 'BlendingMode.LINEAR_BURN',
    'DARKER_COLOR': 'BlendingMode.DARKER_COLOR',
    'LIGHTEN': 'BlendingMode.LIGHTEN',
    'SCREEN': 'BlendingMode.SCREEN',
    'COLOR_DODGE': 'BlendingMode.COLOR_DODGE',
    'CLASSIC_COLOR_DODGE': 'BlendingMode.CLASSIC_COLOR_DODGE',
    'LINEAR_DODGE': 'BlendingMode.LINEAR_DODGE',
    'ADD': 'BlendingMode.ADD',
    'LIGHTER_COLOR': 'BlendingMode.LIGHTER_COLOR',
    'OVERLAY': 'BlendingMode.OVERLAY',
    'SOFT_LIGHT': 'BlendingMode.SOFT_LIGHT',
    'HARD_LIGHT': 'BlendingMode.HARD_LIGHT',
    'LINEAR_LIGHT': 'BlendingMode.LINEAR_LIGHT',
    'VIVID_LIGHT': 'BlendingMode.VIVID_LIGHT',
    'PIN_LIGHT': 'BlendingMode.PIN_LIGHT',
    'HARD_MIX': 'BlendingMode.HARD_MIX',
    'DIFFERENCE': 'BlendingMode.DIFFERENCE',
    'CLASSIC_DIFFERENCE': 'BlendingMode.CLASSIC_DIFFERENCE',
    'EXCLUSION': 'BlendingMode.EXCLUSION',
    'SUBTRACT': 'BlendingMode.SUBTRACT',
    'DIVIDE': 'BlendingMode.DIVIDE',
    'HUE': 'BlendingMode.HUE',
    'SATURATION': 'BlendingMode.SATURATION',
    'COLOR': 'BlendingMode.COLOR',
    'LUMINOSITY': 'BlendingMode.LUMINOSITY',
    'STENCIL_ALPHA': 'BlendingMode.STENCIL_ALPHA',
    'STENCIL_LUMA': 'BlendingMode.STENCIL_LUMA',
    'SILHOUETTE_ALPHA': 'BlendingMode.SILHOUETTE_ALPHA',
    'SILHOUETTE_LUMA': 'BlendingMode.SILHOUETTE_LUMA',
    'ALPHA_ADD': 'BlendingMode.ALPHA_ADD',
    'LUMINESCENT_PREMUL': 'BlendingMode.LUMINESCENT_PREMUL'
  };
  const key = typeof mode === 'string' ? mode.toUpperCase().replace(/[\s-]+/g, '_') : '';
  return blendMap[key] || 'BlendingMode.NORMAL';
}

/**
 * Generate ES3 code for text justification
 */
export function generateJustification(just: string): string {
  const justMap: Record<string, string> = {
    'LEFT': 'ParagraphJustification.LEFT_JUSTIFY',
    'CENTER': 'ParagraphJustification.CENTER_JUSTIFY',
    'RIGHT': 'ParagraphJustification.RIGHT_JUSTIFY',
    'FULL_JUSTIFY_LASTLINE_LEFT': 'ParagraphJustification.FULL_JUSTIFY_LASTLINE_LEFT',
    'FULL_JUSTIFY_LASTLINE_CENTER': 'ParagraphJustification.FULL_JUSTIFY_LASTLINE_CENTER',
    'FULL_JUSTIFY_LASTLINE_RIGHT': 'ParagraphJustification.FULL_JUSTIFY_LASTLINE_RIGHT',
    'FULL_JUSTIFY_LASTLINE_FULL': 'ParagraphJustification.FULL_JUSTIFY_LASTLINE_FULL'
  };
  return justMap[just] || 'ParagraphJustification.LEFT_JUSTIFY';
}

/**
 * Generate ES3 code for light type
 */
export function generateLightType(type: string): string {
  const typeMap: Record<string, string> = {
    'PARALLEL': 'LightType.PARALLEL',
    'SPOT': 'LightType.SPOT',
    'POINT': 'LightType.POINT',
    'AMBIENT': 'LightType.AMBIENT'
  };
  return typeMap[type] || 'LightType.POINT';
}

/**
 * Generate ES3 code for camera type
 */
export function generateCameraType(type: string): string {
  const typeMap: Record<string, string> = {
    'ONE_NODE': 'CameraType.ONE_NODE',
    'TWO_NODE': 'CameraType.TWO_NODE'
  };
  return typeMap[type] || 'CameraType.ONE_NODE';
}
