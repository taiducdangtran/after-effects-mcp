/**
 * Mask + Track Matte Script Generators
 *
 * Generates ES3-compatible ExtendScript for mask creation and track matte assignment.
 *
 * Coverage (Phase 5a):
 *   - add_mask: rectangle / ellipse / bezier path with feather, mode, inverted, opacity
 *   - set_track_matte: alpha / alpha_inverted / luma / luma_inverted on a layer
 *
 * Reference: AE Scripting Guide — MaskPropertyGroup, Shape object, TrackMatteType enum.
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  wrapInUndoGroup,
  generateResultObject,
  arrayToES3
} from './helpers.js';

type Vec2 = [number, number];

const ELLIPSE_KAPPA = 0.5522847498;

const MASK_MODE_MAP: Record<string, string> = {
  'NONE': 'MaskMode.NONE',
  'ADD': 'MaskMode.ADD',
  'SUBTRACT': 'MaskMode.SUBTRACT',
  'INTERSECT': 'MaskMode.INTERSECT',
  'LIGHTEN': 'MaskMode.LIGHTEN',
  'DARKEN': 'MaskMode.DARKEN',
  'DIFFERENCE': 'MaskMode.DIFFERENCE'
};

const TRACK_MATTE_MAP: Record<string, string> = {
  'NONE': 'TrackMatteType.NO_TRACK_MATTE',
  'NO_TRACK_MATTE': 'TrackMatteType.NO_TRACK_MATTE',
  'ALPHA': 'TrackMatteType.ALPHA',
  'ALPHA_INVERTED': 'TrackMatteType.ALPHA_INVERTED',
  'LUMA': 'TrackMatteType.LUMA',
  'LUMA_INVERTED': 'TrackMatteType.LUMA_INVERTED'
};

/**
 * Compute rectangle mask vertices in clockwise order starting from top-left.
 * No bezier tangents needed.
 */
function rectVertices(x: number, y: number, width: number, height: number): {
  vertices: Vec2[];
  inTangents: Vec2[];
  outTangents: Vec2[];
} {
  const vertices: Vec2[] = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height]
  ];
  const zero: Vec2[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  return { vertices, inTangents: zero, outTangents: [[0, 0], [0, 0], [0, 0], [0, 0]] };
}

/**
 * Compute ellipse mask using 4 cardinal points with kappa bezier handles.
 * Bounds = (x, y, width, height) bounding box.
 */
function ellipseVertices(x: number, y: number, width: number, height: number): {
  vertices: Vec2[];
  inTangents: Vec2[];
  outTangents: Vec2[];
} {
  const rx = width / 2;
  const ry = height / 2;
  const cx = x + rx;
  const cy = y + ry;
  const hx = rx * ELLIPSE_KAPPA;
  const hy = ry * ELLIPSE_KAPPA;

  // Top, Right, Bottom, Left (clockwise)
  const vertices: Vec2[] = [
    [cx, cy - ry],
    [cx + rx, cy],
    [cx, cy + ry],
    [cx - rx, cy]
  ];
  const inTangents: Vec2[] = [
    [-hx, 0],
    [0, -hy],
    [hx, 0],
    [0, hy]
  ];
  const outTangents: Vec2[] = [
    [hx, 0],
    [0, hy],
    [-hx, 0],
    [0, -hy]
  ];
  return { vertices, inTangents, outTangents };
}

/**
 * Generate ES3 to set a Shape value on a maskShape property.
 */
function setShapeScript(
  shapeVar: string,
  vertices: Vec2[],
  inTangents: Vec2[],
  outTangents: Vec2[],
  closed: boolean
): string {
  let s = '';
  s += 'var ' + shapeVar + ' = new Shape();\n';
  s += shapeVar + '.vertices = ' + arrayToES3(vertices) + ';\n';
  s += shapeVar + '.inTangents = ' + arrayToES3(inTangents) + ';\n';
  s += shapeVar + '.outTangents = ' + arrayToES3(outTangents) + ';\n';
  s += shapeVar + '.closed = ' + (closed ? 'true' : 'false') + ';\n';
  return s;
}

/**
 * generateAddMask — add a rectangle / ellipse / path mask to a layer.
 *
 * shape:
 *   - 'rect'    → uses bounds { x, y, width, height }
 *   - 'ellipse' → uses bounds { x, y, width, height } (bounding box)
 *   - 'path'    → uses points: [[x,y], ...] (closed by default)
 *
 * coords: layer-space pixels. AE layer 0,0 is top-left of layer source.
 */
export function generateAddMask(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  shape: 'rect' | 'ellipse' | 'path';
  bounds?: { x: number; y: number; width: number; height: number };
  points?: Array<[number, number]>;
  closed?: boolean;
  feather?: number;
  mode?: string;
  inverted?: boolean;
  opacity?: number;
  name?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Resolve geometry
  let geom: { vertices: Vec2[]; inTangents: Vec2[]; outTangents: Vec2[] };
  let closed = params.closed !== false; // default true
  if (params.shape === 'rect') {
    if (!params.bounds) {
      return 'throw new Error("shape=rect requires bounds {x,y,width,height}");\n';
    }
    geom = rectVertices(
      params.bounds.x,
      params.bounds.y,
      params.bounds.width,
      params.bounds.height
    );
  } else if (params.shape === 'ellipse') {
    if (!params.bounds) {
      return 'throw new Error("shape=ellipse requires bounds {x,y,width,height}");\n';
    }
    geom = ellipseVertices(
      params.bounds.x,
      params.bounds.y,
      params.bounds.width,
      params.bounds.height
    );
  } else if (params.shape === 'path') {
    if (!params.points || params.points.length < 2) {
      return 'throw new Error("shape=path requires at least 2 points");\n';
    }
    const n = params.points.length;
    const zero: Vec2[] = [];
    for (let i = 0; i < n; i++) {
      zero.push([0, 0]);
    }
    geom = {
      vertices: params.points as Vec2[],
      inTangents: zero,
      outTangents: zero
    };
  } else {
    return 'throw new Error("Unknown shape: ' + escapeString(String(params.shape)) + '");\n';
  }

  script += 'var maskGroup = layer.property("ADBE Mask Parade");\n';
  script += 'if (!maskGroup) {\n';
  script += '  throw new Error("Layer does not support masks");\n';
  script += '}\n';
  script += 'var newMask = maskGroup.addProperty("ADBE Mask Atom");\n';

  if (params.name) {
    script += 'newMask.name = "' + escapeString(params.name) + '";\n';
  }

  // Mask mode
  if (params.mode) {
    const modeKey = String(params.mode).toUpperCase();
    const modeEnum = MASK_MODE_MAP[modeKey];
    if (modeEnum) {
      script += 'newMask.maskMode = ' + modeEnum + ';\n';
    }
  }

  // Inverted
  if (params.inverted === true) {
    script += 'newMask.inverted = true;\n';
  }

  // Shape
  script += setShapeScript('maskShape', geom.vertices, geom.inTangents, geom.outTangents, closed);
  script += 'newMask.property("ADBE Mask Shape").setValue(maskShape);\n';

  // Feather
  if (typeof params.feather === 'number' && params.feather > 0) {
    script += 'try {\n';
    script += '  newMask.property("ADBE Mask Feather").setValue([' +
      params.feather + ', ' + params.feather + ']);\n';
    script += '} catch (e) {}\n';
  }

  // Opacity (0-100)
  if (typeof params.opacity === 'number') {
    script += 'try {\n';
    script += '  newMask.property("ADBE Mask Opacity").setValue(' + params.opacity + ');\n';
    script += '} catch (e) {}\n';
  }

  script += generateResultObject({
    maskName: 'newMask.name',
    maskIndex: 'newMask.propertyIndex',
    layerName: 'layer.name',
    shape: '"' + escapeString(params.shape) + '"'
  });

  return wrapInUndoGroup(script, 'Add Mask');
}

/**
 * generateSetTrackMatte — set track matte type on a layer.
 *
 * The matte source is the layer immediately ABOVE the target layer in the
 * stacking order (classic AE behavior). AE 24+ added per-layer matte source
 * API; we keep the classic semantics for simplicity.
 *
 * type: NONE | ALPHA | ALPHA_INVERTED | LUMA | LUMA_INVERTED
 */
export function generateSetTrackMatte(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  type: string;
}): string {
  const typeKey = String(params.type || '').toUpperCase();
  const typeEnum = TRACK_MATTE_MAP[typeKey];
  if (!typeEnum) {
    return 'throw new Error("Unknown track matte type: ' + escapeString(String(params.type)) + '. Use NONE/ALPHA/ALPHA_INVERTED/LUMA/LUMA_INVERTED");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Sanity: matte layer must exist above
  script += 'if (layer.index <= 1 && ' + (typeEnum === 'TrackMatteType.NO_TRACK_MATTE' ? 'false' : 'true') + ') {\n';
  script += '  throw new Error("Track matte requires a layer above the target. Current layer is at top of stack.");\n';
  script += '}\n';

  script += 'layer.trackMatteType = ' + typeEnum + ';\n';

  script += generateResultObject({
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    trackMatteType: '"' + typeKey + '"',
    matteSourceLayer: 'layer.index > 1 ? comp.layer(layer.index - 1).name : null'
  });

  return wrapInUndoGroup(script, 'Set Track Matte');
}
