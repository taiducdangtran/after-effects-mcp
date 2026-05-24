/**
 * Shape Filter Generators (Phase 5c)
 *
 * Trim Paths + Repeater — the two shape-layer filters editors actually use
 * day-to-day:
 *   - Trim Paths: stroke draw-on for infographic lines, animated icons
 *   - Repeater: instance a shape N times with offset, for pattern background
 *
 * Both attach to a shape Group (ADBE Vector Group) inside Contents. Existing
 * `add_shape_layer` always creates "Group 1" as the only group, so by default
 * we target that group. Override via `groupIndex` (1-based) if multiple
 * groups exist.
 *
 * Reference matchNames (standard AE):
 *   ADBE Vector Filter - Trim
 *   ADBE Vector Filter - Repeater
 *
 * Trim Paths properties:
 *   "Start"   0..100
 *   "End"     0..100
 *   "Offset"  -360..+360 deg
 *   "Trim Multiple Shapes"  1 (Simultaneously) | 2 (Individually)
 *
 * Repeater properties:
 *   "Copies"  1..50
 *   "Offset"  0..N
 *   "Composite" 1 (Above) | 2 (Below)
 *   "Transform: Repeater" sub-group:
 *     "Anchor Point", "Position", "Scale", "Rotation", "Start Opacity",
 *     "End Opacity"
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

const TRIM_MULTIPLE_MAP: Record<string, number> = {
  SIMULTANEOUSLY: 1,
  INDIVIDUALLY: 2
};

const REPEATER_COMPOSITE_MAP: Record<string, number> = {
  ABOVE: 1,
  BELOW: 2
};

/**
 * generateAddShapeTrimPaths — add a Trim Paths filter to a shape group.
 *
 * Common animation pattern (stroke draw-on):
 *   start=0, end=0 at t=0  →  end=100 at t=2  (over 2 seconds the stroke
 *   draws on from start to end)
 *
 * `animate` param schedules End keyframes automatically:
 *   animate: { startTime: 0, duration: 2, fromEnd: 0, toEnd: 100 }
 */
export function generateAddShapeTrimPaths(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  groupIndex?: number;     // 1-based, default 1
  start?: number;          // 0..100
  end?: number;            // 0..100
  offset?: number;         // -360..+360 deg
  trimMultipleShapes?: string;  // SIMULTANEOUSLY | INDIVIDUALLY
  animate?: {
    startTime: number;
    duration: number;
    fromEnd?: number;      // default 0
    toEnd?: number;        // default 100
  };
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Verify shape layer
  script += 'if (!(layer instanceof ShapeLayer)) {\n';
  script += '  throw new Error("Layer is not a shape layer");\n';
  script += '}\n';

  const groupIdx = typeof params.groupIndex === 'number' ? params.groupIndex : 1;
  script += 'var contents = layer.property("ADBE Root Vectors Group");\n';
  script += 'if (!contents) { throw new Error("Layer has no Contents group"); }\n';
  script += 'var group = contents.property(' + groupIdx + ');\n';
  script += 'if (!group) { throw new Error("Group not found at index ' + groupIdx + '"); }\n';
  script += 'var groupContents = group.property("ADBE Vectors Group");\n';
  script += 'if (!groupContents) { throw new Error("Group has no Contents"); }\n';

  script += 'var trim = groupContents.addProperty("ADBE Vector Filter - Trim");\n';
  script += 'if (!trim) { throw new Error("Failed to add Trim Paths (ADBE Vector Filter - Trim)"); }\n';

  script += 'var appliedProps = [];\n';
  script += 'var errors = [];\n';

  const setProp = (name: string, valueLiteral: string): string => {
    let s = '';
    s += 'try {\n';
    s += '  var p_ = trim.property("' + escapeString(name) + '");\n';
    s += '  if (!p_) { errors.push("' + escapeString(name) + ':not-found"); }\n';
    s += '  else { p_.setValue(' + valueLiteral + '); appliedProps.push("' + escapeString(name) + '"); }\n';
    s += '} catch (e) { errors.push("' + escapeString(name) + ':" + (e.message || String(e))); }\n';
    return s;
  };

  if (typeof params.start === 'number') script += setProp('Start', String(params.start));
  if (typeof params.end === 'number')   script += setProp('End', String(params.end));
  if (typeof params.offset === 'number') script += setProp('Offset', String(params.offset));
  if (params.trimMultipleShapes) {
    const code = TRIM_MULTIPLE_MAP[String(params.trimMultipleShapes).toUpperCase()];
    if (code !== undefined) script += setProp('Trim Multiple Shapes', String(code));
  }

  // Auto-animate End property
  if (params.animate) {
    const a = params.animate;
    const fromEnd = typeof a.fromEnd === 'number' ? a.fromEnd : 0;
    const toEnd = typeof a.toEnd === 'number' ? a.toEnd : 100;
    script += 'try {\n';
    script += '  var endProp = trim.property("End");\n';
    script += '  endProp.setValueAtTime(' + a.startTime + ', ' + fromEnd + ');\n';
    script += '  endProp.setValueAtTime(' + (a.startTime + a.duration) + ', ' + toEnd + ');\n';
    script += '  appliedProps.push("End:keyframed");\n';
    script += '} catch (e) { errors.push("End:animate:" + (e.message || String(e))); }\n';
  }

  script += generateResultObject({
    trimName: 'trim.name',
    trimIndex: 'trim.propertyIndex',
    groupIndex: String(groupIdx),
    appliedProperties: 'appliedProps',
    appliedCount: 'appliedProps.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Add Trim Paths');
}

/**
 * generateAddShapeRepeater — add a Repeater filter to a shape group.
 *
 * Repeater multiplies the group N times, applying a transform delta per
 * copy. Common pattern (radial pattern):
 *   copies: 8, transform: { rotation: 45, position: [0,0] }
 *   → 8 copies rotated by 45° each = full circle
 *
 * Transform: Repeater sub-group props (`transform` param keys):
 *   anchorPoint [x,y], position [x,y], scale [sx,sy], rotation deg,
 *   startOpacity 0..100, endOpacity 0..100
 */
export function generateAddShapeRepeater(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  groupIndex?: number;     // 1-based, default 1
  copies?: number;         // 1..50
  offset?: number;         // 0..N
  composite?: string;      // ABOVE | BELOW
  transform?: {
    anchorPoint?: [number, number];
    position?: [number, number];
    scale?: [number, number];
    rotation?: number;
    startOpacity?: number;
    endOpacity?: number;
  };
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!(layer instanceof ShapeLayer)) {\n';
  script += '  throw new Error("Layer is not a shape layer");\n';
  script += '}\n';

  const groupIdx = typeof params.groupIndex === 'number' ? params.groupIndex : 1;
  script += 'var contents = layer.property("ADBE Root Vectors Group");\n';
  script += 'if (!contents) { throw new Error("Layer has no Contents group"); }\n';
  script += 'var group = contents.property(' + groupIdx + ');\n';
  script += 'if (!group) { throw new Error("Group not found at index ' + groupIdx + '"); }\n';
  script += 'var groupContents = group.property("ADBE Vectors Group");\n';
  script += 'if (!groupContents) { throw new Error("Group has no Contents"); }\n';

  script += 'var rep = groupContents.addProperty("ADBE Vector Filter - Repeater");\n';
  script += 'if (!rep) { throw new Error("Failed to add Repeater (ADBE Vector Filter - Repeater)"); }\n';

  script += 'var appliedProps = [];\n';
  script += 'var errors = [];\n';

  const setProp = (name: string, valueLiteral: string): string => {
    let s = '';
    s += 'try {\n';
    s += '  var p_ = rep.property("' + escapeString(name) + '");\n';
    s += '  if (!p_) { errors.push("' + escapeString(name) + ':not-found"); }\n';
    s += '  else { p_.setValue(' + valueLiteral + '); appliedProps.push("' + escapeString(name) + '"); }\n';
    s += '} catch (e) { errors.push("' + escapeString(name) + ':" + (e.message || String(e))); }\n';
    return s;
  };

  const setTransform = (name: string, valueLiteral: string): string => {
    const key = 'Transform/' + name;
    let s = '';
    s += 'try {\n';
    s += '  var t_ = rep.property("ADBE Vector Repeater Transform");\n';
    s += '  if (!t_) { errors.push("' + escapeString(key) + ':no-transform"); }\n';
    s += '  else {\n';
    s += '    var p_ = t_.property("' + escapeString(name) + '");\n';
    s += '    if (!p_) { errors.push("' + escapeString(key) + ':not-found"); }\n';
    s += '    else { p_.setValue(' + valueLiteral + '); appliedProps.push("' + escapeString(key) + '"); }\n';
    s += '  }\n';
    s += '} catch (e) { errors.push("' + escapeString(key) + ':" + (e.message || String(e))); }\n';
    return s;
  };

  if (typeof params.copies === 'number') script += setProp('Copies', String(params.copies));
  if (typeof params.offset === 'number') script += setProp('Offset', String(params.offset));
  if (params.composite) {
    const code = REPEATER_COMPOSITE_MAP[String(params.composite).toUpperCase()];
    if (code !== undefined) script += setProp('Composite', String(code));
  }

  if (params.transform) {
    const t = params.transform;
    if (t.anchorPoint)  script += setTransform('Anchor Point', arrayToES3(t.anchorPoint));
    if (t.position)     script += setTransform('Position', arrayToES3(t.position));
    if (t.scale)        script += setTransform('Scale', arrayToES3(t.scale));
    if (typeof t.rotation === 'number')      script += setTransform('Rotation', String(t.rotation));
    if (typeof t.startOpacity === 'number')  script += setTransform('Start Opacity', String(t.startOpacity));
    if (typeof t.endOpacity === 'number')    script += setTransform('End Opacity', String(t.endOpacity));
  }

  script += generateResultObject({
    repeaterName: 'rep.name',
    repeaterIndex: 'rep.propertyIndex',
    groupIndex: String(groupIdx),
    appliedProperties: 'appliedProps',
    appliedCount: 'appliedProps.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Add Repeater');
}
