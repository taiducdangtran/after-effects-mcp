/**
 * Motion Recipe Generators — Phase 9 (AI Premium, lean / Claude-as-the-model).
 *
 * apply_motion_recipe applies a NAMED, deterministic motion preset to a layer's
 * Transform properties. Claude maps a natural-language request ("bay vào từ trái,
 * bounce nhẹ") onto a recipe name + params; this tool executes it with proper
 * keyframes + temporal easing (or an expression for loop/emphasis recipes).
 *
 * Built on the proven keyframe pattern (see keyframeGenerators):
 *   - prop.addKey(t) -> setValueAtKey -> setTemporalEaseAtKey
 *   - numDims read back from prop.keyInTemporalEase(ki).length (Bug #8 fix:
 *     spatial props like Position use 1 ease regardless of dimensions).
 *
 * Transform sub-properties are reached via "ADBE Transform Group" (Bug #3/#5:
 * top-level layer.property("ADBE Position") returns null for some layer types).
 *
 * All scripts are ES3-compatible (no const/let/arrow/template literals).
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  generateResultObject,
  wrapInUndoGroup
} from './helpers.js';

// Recipe catalog v1 — entrance / exit / emphasis.
export const MOTION_RECIPES = [
  'slide_in', 'slide_out',
  'pop_in', 'pop_out',
  'fade_up', 'fade_down',
  'wiggle', 'breathe'
] as const;

type MotionRecipe = (typeof MOTION_RECIPES)[number];

export function generateApplyMotionRecipe(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  recipe: MotionRecipe | string;
  direction?: 'left' | 'right' | 'up' | 'down';
  startTime?: number;
  duration?: number;
  distance?: number;   // px for slides / fades; 0 = auto from comp size
  intensity?: number;  // 0-100: overshoot for slide_in/pop_in, amplitude for wiggle/breathe
}): string {
  const recipe    = String(params.recipe || '');
  const direction = (['left', 'right', 'up', 'down'] as const).indexOf(params.direction as any) >= 0
    ? (params.direction as string) : 'left';
  const startTime = params.startTime !== undefined ? params.startTime : 0;
  const duration  = params.duration  !== undefined && params.duration > 0 ? params.duration : 0.6;
  const distance  = params.distance  !== undefined ? params.distance : 0;
  const intensity = params.intensity !== undefined ? Math.max(0, Math.min(100, params.intensity)) : 50;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += [
    '',
    'var _recipe = "' + escapeString(recipe) + '";',
    'var _dir = "' + direction + '";',
    'var t0 = ' + startTime + ';',
    'var dur = ' + duration + ';',
    'var t1 = t0 + dur;',
    'var intensity = ' + intensity + ';',
    'var distParam = ' + distance + ';',
    '',
    '// Transform sub-props via the Transform Group (top-level access is null on some layers).',
    'var tg = layer.property("ADBE Transform Group");',
    'if (!tg) { throw new Error("Layer has no Transform Group (unsupported layer type)."); }',
    'var posP = tg.property("ADBE Position");',
    'var sclP = tg.property("ADBE Scale");',
    'var opaP = tg.property("ADBE Opacity");',
    '',
    'var restPos = posP ? posP.value : [0,0];',
    'var restScale = sclP ? sclP.value : [100,100];',
    'var pos3d = (restPos.length === 3);',
    'var scl3d = (restScale.length === 3);',
    '',
    '// Keyframe helper: add key + bezier interp + influence-only temporal ease.',
    'function _setKey(prop, t, val, inInf, outInf) {',
    '  if (!prop || !prop.canVaryOverTime) { return; }',
    '  var ki = prop.addKey(t);',
    '  prop.setValueAtKey(ki, val);',
    '  try { prop.setInterpolationTypeAtKey(ki, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER); } catch (e) {}',
    '  var nd = prop.keyInTemporalEase(ki).length;',
    '  var ia = [], oa = [];',
    '  for (var d = 0; d < nd; d++) { ia.push(new KeyframeEase(0, inInf)); oa.push(new KeyframeEase(0, outInf)); }',
    '  prop.setTemporalEaseAtKey(ki, ia, oa);',
    '  return ki;',
    '}',
    'function _pos(x, y) { return pos3d ? [x, y, restPos[2]] : [x, y]; }',
    'function _scl(f) { return scl3d ? [restScale[0]*f, restScale[1]*f, restScale[2]*f] : [restScale[0]*f, restScale[1]*f]; }',
    '',
    'var applied = { recipe: _recipe, type: null, properties: [], keyframes: 0, expression: null };',
    '',
    '// Slide / fade offset.',
    'var horiz = (_dir === "left" || _dir === "right");',
    'var dist = distParam > 0 ? distParam : (horiz ? comp.width : comp.height);',
    'var offX = 0, offY = 0;',
    'if (_dir === "left") { offX = -dist; } else if (_dir === "right") { offX = dist; }',
    'else if (_dir === "up") { offY = -dist; } else if (_dir === "down") { offY = dist; }',
    '',
    'if (_recipe === "slide_in") {',
    '  applied.type = "keyframe"; applied.properties.push("Position", "Opacity");',
    '  _setKey(posP, t0, _pos(restPos[0]+offX, restPos[1]+offY), 33, 12);',
    '  if (intensity > 5) {',
    '    var ov = dist * (intensity/100) * 0.10;',
    '    var ovx = offX !== 0 ? (offX > 0 ? -ov : ov) : 0;',
    '    var ovy = offY !== 0 ? (offY > 0 ? -ov : ov) : 0;',
    '    _setKey(posP, t0 + dur*0.7, _pos(restPos[0]+ovx, restPos[1]+ovy), 55, 55);',
    '  }',
    '  _setKey(posP, t1, _pos(restPos[0], restPos[1]), 80, 33);',
    '  _setKey(opaP, t0, 0, 33, 12);',
    '  _setKey(opaP, t0 + dur*0.5, 100, 80, 33);',
    '} else if (_recipe === "slide_out") {',
    '  applied.type = "keyframe"; applied.properties.push("Position", "Opacity");',
    '  _setKey(posP, t0, _pos(restPos[0], restPos[1]), 33, 33);',
    '  _setKey(posP, t1, _pos(restPos[0]+offX, restPos[1]+offY), 12, 80);',
    '  _setKey(opaP, t0 + dur*0.5, 100, 33, 33);',
    '  _setKey(opaP, t1, 0, 12, 80);',
    '} else if (_recipe === "pop_in") {',
    '  applied.type = "keyframe"; applied.properties.push("Scale", "Opacity");',
    '  var overshoot = 1 + (intensity/100) * 0.25;',
    '  _setKey(sclP, t0, _scl(0), 33, 12);',
    '  _setKey(sclP, t0 + dur*0.65, _scl(overshoot), 60, 70);',
    '  _setKey(sclP, t1, _scl(1), 85, 33);',
    '  _setKey(opaP, t0, 0, 33, 12);',
    '  _setKey(opaP, t0 + dur*0.4, 100, 80, 33);',
    '} else if (_recipe === "pop_out") {',
    '  applied.type = "keyframe"; applied.properties.push("Scale", "Opacity");',
    '  _setKey(sclP, t0, _scl(1), 33, 33);',
    '  _setKey(sclP, t1, _scl(0), 12, 80);',
    '  _setKey(opaP, t0 + dur*0.5, 100, 33, 33);',
    '  _setKey(opaP, t1, 0, 12, 80);',
    '} else if (_recipe === "fade_up" || _recipe === "fade_down") {',
    '  applied.type = "keyframe"; applied.properties.push("Position", "Opacity");',
    '  var rise = distParam > 0 ? distParam : Math.max(20, comp.height * 0.03);',
    '  var sign = (_recipe === "fade_up") ? 1 : -1;  // up = come from below; down = come from above',
    '  _setKey(posP, t0, _pos(restPos[0], restPos[1] + sign*rise), 33, 15);',
    '  _setKey(posP, t1, _pos(restPos[0], restPos[1]), 75, 33);',
    '  _setKey(opaP, t0, 0, 33, 15);',
    '  _setKey(opaP, t1, 100, 75, 33);',
    '} else if (_recipe === "wiggle") {',
    '  applied.type = "expression"; applied.properties.push("Position");',
    '  var amp = Math.max(1, (intensity/100) * 24);',
    '  var freq = 2;',
    '  var wexpr = "wiggle(" + freq + ", " + amp + ")";',
    '  if (posP) { posP.expression = wexpr; applied.expression = wexpr; }',
    '} else if (_recipe === "breathe") {',
    '  applied.type = "expression"; applied.properties.push("Scale");',
    '  var bamp = Math.max(1, (intensity/100) * 6);',
    '  var bexpr = "s = value;\\nf = 0.5;\\nd = Math.sin(time * f * 2 * Math.PI) * " + bamp + ";\\n[s[0] + d, s[1] + d];";',
    '  if (sclP) { sclP.expression = bexpr; applied.expression = bexpr; }',
    '} else {',
    '  throw new Error("Unknown recipe \\"" + _recipe + "\\". Available: slide_in, slide_out, pop_in, pop_out, fade_up, fade_down, wiggle, breathe.");',
    '}',
    '',
    '// Count keyframes actually written across the touched props.',
    'var kfTotal = 0;',
    'if (posP) { kfTotal += posP.numKeys; }',
    'if (sclP) { kfTotal += sclP.numKeys; }',
    'if (opaP) { kfTotal += opaP.numKeys; }',
    'applied.keyframes = kfTotal;',
    '',
    generateResultObject({
      layerName: 'layer.name',
      recipe: 'applied.recipe',
      type: 'applied.type',
      properties: 'applied.properties',
      keyframesOnLayer: 'applied.keyframes',
      expression: 'applied.expression',
      startTime: 't0',
      duration: 'dur',
      direction: '_dir',
      intensity: 'intensity'
    })
  ].join('\n');

  return wrapInUndoGroup(script, 'Apply Motion Recipe');
}
