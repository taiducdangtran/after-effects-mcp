/**
 * Keyframe-related Script Generators
 *
 * Generates ES3-compatible ExtendScript for keyframe operations.
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  generatePropertyAccess,
  formatKeyframeValue,
  generateInterpolationType,
  wrapInUndoGroup,
  generateResultObject,
  arrayToES3
} from './helpers.js';

/**
 * Generate script to set a keyframe
 */
export function generateSetKeyframe(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  time: number;
  value: number | number[] | string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  script += 'var keyTime = ' + params.time + ';\n';
  script += 'var keyValue = ' + formatKeyframeValue(params.value) + ';\n';

  // Check if property can have keyframes
  script += 'if (!prop.canVaryOverTime) {\n';
  script += '  throw new Error("Property cannot have keyframes: ' + escapeString(params.property) + '");\n';
  script += '}\n';

  // Add or update keyframe
  script += 'var keyIndex = prop.addKey(keyTime);\n';
  script += 'prop.setValueAtKey(keyIndex, keyValue);\n';

  script += generateResultObject({
    keyIndex: 'keyIndex',
    time: 'keyTime',
    property: '"' + escapeString(params.property) + '"'
  });

  return wrapInUndoGroup(script, 'Set Keyframe');
}

/**
 * Generate script to set an advanced keyframe with easing
 */
export function generateSetKeyframeAdvanced(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  time: number;
  value: number | number[] | string;
  inType?: string;
  outType?: string;
  inEase?: { speed: number; influence: number };
  outEase?: { speed: number; influence: number };
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  script += 'var keyTime = ' + params.time + ';\n';
  script += 'var keyValue = ' + formatKeyframeValue(params.value) + ';\n';

  script += 'if (!prop.canVaryOverTime) {\n';
  script += '  throw new Error("Property cannot have keyframes: ' + escapeString(params.property) + '");\n';
  script += '}\n';

  script += 'var keyIndex = prop.addKey(keyTime);\n';
  script += 'prop.setValueAtKey(keyIndex, keyValue);\n';

  // Set interpolation types
  if (params.inType || params.outType) {
    const inType = params.inType || 'BEZIER';
    const outType = params.outType || 'BEZIER';
    script += 'prop.setInterpolationTypeAtKey(keyIndex, ';
    script += generateInterpolationType(inType) + ', ';
    script += generateInterpolationType(outType) + ');\n';
  }

  // Set temporal ease
  if (params.inEase || params.outEase) {
    // AE expects the temporal-ease array length to match what the property
    // actually uses: spatial props (position, anchor point) want exactly 1
    // KeyframeEase regardless of dimensions; non-spatial multi-dim props
    // (scale, color) want one per dimension. Read it back from the key AE
    // just created instead of guessing from propertyValueType.
    script += 'var numDims = prop.keyInTemporalEase(keyIndex).length;\n';

    script += 'var inEaseArr = [];\n';
    script += 'var outEaseArr = [];\n';
    script += 'for (var d = 0; d < numDims; d++) {\n';

    if (params.inEase) {
      script += '  inEaseArr.push(new KeyframeEase(' + params.inEase.speed + ', ' + params.inEase.influence + '));\n';
    } else {
      script += '  inEaseArr.push(new KeyframeEase(0, 33.33));\n';
    }

    if (params.outEase) {
      script += '  outEaseArr.push(new KeyframeEase(' + params.outEase.speed + ', ' + params.outEase.influence + '));\n';
    } else {
      script += '  outEaseArr.push(new KeyframeEase(0, 33.33));\n';
    }

    script += '}\n';
    script += 'prop.setTemporalEaseAtKey(keyIndex, inEaseArr, outEaseArr);\n';
  }

  script += generateResultObject({
    keyIndex: 'keyIndex',
    time: 'keyTime',
    property: '"' + escapeString(params.property) + '"'
  });

  return wrapInUndoGroup(script, 'Set Keyframe');
}

/**
 * Generate script to apply easy ease to keyframes
 */
export function generateApplyEasyEase(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  keyframeIndex?: number;
  type?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  const easeType = params.type || 'BOTH';

  script += 'if (prop.numKeys === 0) {\n';
  script += '  throw new Error("Property has no keyframes");\n';
  script += '}\n';

  // Determine which keyframes to process
  if (params.keyframeIndex) {
    script += 'var startKey = ' + params.keyframeIndex + ';\n';
    script += 'var endKey = ' + params.keyframeIndex + ';\n';
  } else {
    script += 'var startKey = 1;\n';
    script += 'var endKey = prop.numKeys;\n';
  }

  // Guard against out-of-range keyframe indices before touching temporal ease,
  // so we throw a clean error instead of an opaque AE exception.
  script += 'if (endKey > prop.numKeys || startKey < 1) {\n';
  script += '  throw new Error("Keyframe index out of range");\n';
  script += '}\n';

  // Temporal-ease array length = what AE actually uses for this property
  // (spatial props use 1 regardless of dimensions). Read it from an existing
  // key instead of inferring from propertyValueType.
  script += 'var numDims = prop.keyInTemporalEase(startKey).length;\n';

  script += 'var easeValue = 33.33;\n';
  script += 'for (var k = startKey; k <= endKey; k++) {\n';
  script += '  var inEaseArr = [];\n';
  script += '  var outEaseArr = [];\n';
  script += '  for (var d = 0; d < numDims; d++) {\n';

  if (easeType === 'IN' || easeType === 'BOTH') {
    script += '    inEaseArr.push(new KeyframeEase(0, easeValue));\n';
  } else {
    script += '    inEaseArr.push(prop.keyInTemporalEase(k)[d]);\n';
  }

  if (easeType === 'OUT' || easeType === 'BOTH') {
    script += '    outEaseArr.push(new KeyframeEase(0, easeValue));\n';
  } else {
    script += '    outEaseArr.push(prop.keyOutTemporalEase(k)[d]);\n';
  }

  script += '  }\n';
  script += '  prop.setTemporalEaseAtKey(k, inEaseArr, outEaseArr);\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    keyframesModified: 'endKey - startKey + 1'
  });

  return wrapInUndoGroup(script, 'Apply Easy Ease');
}

/**
 * Generate script to set temporal ease on a keyframe
 */
export function generateSetTemporalEase(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  keyframeIndex: number;
  inSpeed?: number;
  inInfluence?: number;
  outSpeed?: number;
  outInfluence?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  script += 'var keyIndex = ' + params.keyframeIndex + ';\n';
  script += 'if (keyIndex < 1 || keyIndex > prop.numKeys) {\n';
  script += '  throw new Error("Keyframe index out of range");\n';
  script += '}\n';

  script += 'var currentInEase = prop.keyInTemporalEase(keyIndex);\n';
  script += 'var currentOutEase = prop.keyOutTemporalEase(keyIndex);\n';

  // Ease array length must match what AE uses for this property: spatial
  // props (position, anchor point) use 1 regardless of dimensions. The
  // existing ease array already has the correct length.
  script += 'var numDims = currentInEase.length;\n';

  script += 'var inEaseArr = [];\n';
  script += 'var outEaseArr = [];\n';

  const inSpeed = params.inSpeed !== undefined ? params.inSpeed : 'currentInEase[d].speed';
  const inInfluence = params.inInfluence !== undefined ? params.inInfluence : 'currentInEase[d].influence';
  const outSpeed = params.outSpeed !== undefined ? params.outSpeed : 'currentOutEase[d].speed';
  const outInfluence = params.outInfluence !== undefined ? params.outInfluence : 'currentOutEase[d].influence';

  script += 'for (var d = 0; d < numDims; d++) {\n';
  script += '  inEaseArr.push(new KeyframeEase(' + inSpeed + ', ' + inInfluence + '));\n';
  script += '  outEaseArr.push(new KeyframeEase(' + outSpeed + ', ' + outInfluence + '));\n';
  script += '}\n';

  script += 'prop.setTemporalEaseAtKey(keyIndex, inEaseArr, outEaseArr);\n';

  script += generateResultObject({
    success: 'true',
    keyIndex: 'keyIndex'
  });

  return wrapInUndoGroup(script, 'Set Temporal Ease');
}

/**
 * Generate script to offset keyframes in time
 */
export function generateOffsetKeyframes(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  offset: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  script += 'var offset = ' + params.offset + ';\n';

  script += 'if (prop.numKeys === 0) {\n';
  script += '  throw new Error("Property has no keyframes");\n';
  script += '}\n';

  // Store keyframe data
  script += 'var keyData = [];\n';
  script += 'for (var i = 1; i <= prop.numKeys; i++) {\n';
  script += '  keyData.push({\n';
  script += '    time: prop.keyTime(i),\n';
  script += '    value: prop.keyValue(i),\n';
  script += '    inType: prop.keyInInterpolationType(i),\n';
  script += '    outType: prop.keyOutInterpolationType(i),\n';
  script += '    inEase: prop.keyInTemporalEase(i),\n';
  script += '    outEase: prop.keyOutTemporalEase(i)\n';
  script += '  });\n';
  script += '}\n';

  // Remove all keyframes
  script += 'while (prop.numKeys > 0) {\n';
  script += '  prop.removeKey(1);\n';
  script += '}\n';

  // Re-add keyframes at new times
  script += 'for (var i = 0; i < keyData.length; i++) {\n';
  script += '  var newTime = keyData[i].time + offset;\n';
  script += '  if (newTime >= 0) {\n';
  script += '    var keyIndex = prop.addKey(newTime);\n';
  script += '    prop.setValueAtKey(keyIndex, keyData[i].value);\n';
  script += '    prop.setInterpolationTypeAtKey(keyIndex, keyData[i].inType, keyData[i].outType);\n';
  script += '    prop.setTemporalEaseAtKey(keyIndex, keyData[i].inEase, keyData[i].outEase);\n';
  script += '  }\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    keyframesMoved: 'keyData.length',
    offset: 'offset'
  });

  return wrapInUndoGroup(script, 'Offset Keyframes');
}

/**
 * Generate script to scale keyframe timing
 */
export function generateScaleKeyframeTiming(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  scale: number;
  anchorTime?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  const anchor = params.anchorTime !== undefined ? params.anchorTime : 0;
  script += 'var scaleFactor = ' + params.scale + ';\n';
  script += 'var anchorTime = ' + anchor + ';\n';

  script += 'if (prop.numKeys === 0) {\n';
  script += '  throw new Error("Property has no keyframes");\n';
  script += '}\n';

  // Store keyframe data
  script += 'var keyData = [];\n';
  script += 'for (var i = 1; i <= prop.numKeys; i++) {\n';
  script += '  keyData.push({\n';
  script += '    time: prop.keyTime(i),\n';
  script += '    value: prop.keyValue(i),\n';
  script += '    inType: prop.keyInInterpolationType(i),\n';
  script += '    outType: prop.keyOutInterpolationType(i),\n';
  script += '    inEase: prop.keyInTemporalEase(i),\n';
  script += '    outEase: prop.keyOutTemporalEase(i)\n';
  script += '  });\n';
  script += '}\n';

  // Remove all keyframes
  script += 'while (prop.numKeys > 0) {\n';
  script += '  prop.removeKey(1);\n';
  script += '}\n';

  // Re-add keyframes at scaled times
  script += 'for (var i = 0; i < keyData.length; i++) {\n';
  script += '  var newTime = anchorTime + (keyData[i].time - anchorTime) * scaleFactor;\n';
  script += '  if (newTime >= 0) {\n';
  script += '    var keyIndex = prop.addKey(newTime);\n';
  script += '    prop.setValueAtKey(keyIndex, keyData[i].value);\n';
  script += '    prop.setInterpolationTypeAtKey(keyIndex, keyData[i].inType, keyData[i].outType);\n';
  script += '    prop.setTemporalEaseAtKey(keyIndex, keyData[i].inEase, keyData[i].outEase);\n';
  script += '  }\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    keyframesScaled: 'keyData.length',
    scale: 'scaleFactor'
  });

  return wrapInUndoGroup(script, 'Scale Keyframe Timing');
}

/**
 * Generate script to reverse keyframes
 */
export function generateReverseKeyframes(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  script += 'if (prop.numKeys < 2) {\n';
  script += '  throw new Error("Need at least 2 keyframes to reverse");\n';
  script += '}\n';

  // Store keyframe data
  script += 'var keyData = [];\n';
  script += 'var firstTime = prop.keyTime(1);\n';
  script += 'var lastTime = prop.keyTime(prop.numKeys);\n';
  script += 'for (var i = 1; i <= prop.numKeys; i++) {\n';
  script += '  keyData.push({\n';
  script += '    time: prop.keyTime(i),\n';
  script += '    value: prop.keyValue(i),\n';
  script += '    inType: prop.keyInInterpolationType(i),\n';
  script += '    outType: prop.keyOutInterpolationType(i),\n';
  script += '    inEase: prop.keyInTemporalEase(i),\n';
  script += '    outEase: prop.keyOutTemporalEase(i)\n';
  script += '  });\n';
  script += '}\n';

  // Remove all keyframes
  script += 'while (prop.numKeys > 0) {\n';
  script += '  prop.removeKey(1);\n';
  script += '}\n';

  // Re-add keyframes in reverse order with reversed times
  script += 'for (var i = keyData.length - 1; i >= 0; i--) {\n';
  script += '  var newTime = firstTime + (lastTime - keyData[i].time);\n';
  script += '  var keyIndex = prop.addKey(newTime);\n';
  script += '  prop.setValueAtKey(keyIndex, keyData[i].value);\n';
  // Swap in/out types
  script += '  prop.setInterpolationTypeAtKey(keyIndex, keyData[i].outType, keyData[i].inType);\n';
  // Swap in/out ease
  script += '  prop.setTemporalEaseAtKey(keyIndex, keyData[i].outEase, keyData[i].inEase);\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    keyframesReversed: 'keyData.length'
  });

  return wrapInUndoGroup(script, 'Reverse Keyframes');
}

/**
 * Generate script to copy keyframes between properties
 */
export function generateCopyKeyframes(params: {
  compId?: number;
  compName?: string;
  sourceLayerIndex?: number;
  sourceLayerName?: string;
  sourceProperty: string;
  targetLayerIndex?: number;
  targetLayerName?: string;
  targetProperty?: string;
  timeOffset?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Get source layer and property
  script += generateLayerAccess('comp', params.sourceLayerIndex, params.sourceLayerName);
  script += 'var sourceLayer = layer;\n';
  script += generatePropertyAccess('sourceLayer', params.sourceProperty);
  script += 'var sourceProp = prop;\n';

  // Get target layer and property
  if (params.targetLayerIndex || params.targetLayerName) {
    script += generateLayerAccess('comp', params.targetLayerIndex, params.targetLayerName);
  } else {
    script += 'layer = sourceLayer;\n';
  }
  const targetProp = params.targetProperty || params.sourceProperty;
  script += generatePropertyAccess('layer', targetProp);
  script += 'var targetProp = prop;\n';

  const timeOffset = params.timeOffset || 0;

  script += 'if (sourceProp.numKeys === 0) {\n';
  script += '  throw new Error("Source property has no keyframes");\n';
  script += '}\n';

  // Copy keyframes
  script += 'var keysCopied = 0;\n';
  script += 'for (var i = 1; i <= sourceProp.numKeys; i++) {\n';
  script += '  var newTime = sourceProp.keyTime(i) + ' + timeOffset + ';\n';
  script += '  if (newTime >= 0) {\n';
  script += '    var keyIndex = targetProp.addKey(newTime);\n';
  script += '    targetProp.setValueAtKey(keyIndex, sourceProp.keyValue(i));\n';
  script += '    targetProp.setInterpolationTypeAtKey(keyIndex, sourceProp.keyInInterpolationType(i), sourceProp.keyOutInterpolationType(i));\n';
  script += '    targetProp.setTemporalEaseAtKey(keyIndex, sourceProp.keyInTemporalEase(i), sourceProp.keyOutTemporalEase(i));\n';
  script += '    keysCopied++;\n';
  script += '  }\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    keyframesCopied: 'keysCopied'
  });

  return wrapInUndoGroup(script, 'Copy Keyframes');
}

/**
 * Generate script to get keyframes from a property
 */
export function generateGetKeyframes(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += generatePropertyAccess('layer', params.property);

  script += 'var keyframes = [];\n';
  script += 'for (var i = 1; i <= prop.numKeys; i++) {\n';
  script += '  var kf = {};\n';
  script += '  kf.index = i;\n';
  script += '  kf.time = prop.keyTime(i);\n';
  script += '  kf.value = prop.keyValue(i);\n';
  script += '  kf.inInterpolation = prop.keyInInterpolationType(i).toString();\n';
  script += '  kf.outInterpolation = prop.keyOutInterpolationType(i).toString();\n';
  script += '  keyframes.push(kf);\n';
  script += '}\n';

  script += 'var result = {};\n';
  script += 'result.property = "' + escapeString(params.property) + '";\n';
  script += 'result.numKeys = prop.numKeys;\n';
  script += 'result.keyframes = keyframes;\n';
  script += 'result;\n';

  return script;
}

// ============================================
// PHASE 6 — Motion Graphics Pro
// ============================================

/**
 * Generate script to add a multi-point speed ramp to an AV layer via Time Remap.
 *
 * Each point maps a timeline time → source time. Adjacent points form linear
 * segments by default (constant speed within); per-point easeIn/easeOut shape
 * the acceleration into/out of each kf.
 *
 * Common patterns:
 *   - Slow-mo segment: kf 0→0, kf 2→0.5 (very slow), kf 4→2 (back to normal speed)
 *   - Hit point: kf 0→0, kf 1→0.4, kf 1.05→0.4 (HOLD), kf 1.05→0.4 (resume)
 *   - Speed-up ending: kf 0→0, kf 4→4 (normal), kf 5→10 (2× speed for last 1s)
 *
 * If the layer has time remap NOT enabled and autoEnable=true (default), we
 * toggle off→on to force AE to create its 2 default kfs at layer.inPoint and
 * layer.outPoint. After adding user points, if removeDefaults=true (default)
 * we remove those defaults (when their times don't collide with user points)
 * — but always keep ≥1 kf alive to avoid AE's "property hidden" state.
 */
export function generateAddSpeedRamp(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  points: Array<{
    time: number;
    sourceTime: number;
    easeIn?: { speed: number; influence: number };
    easeOut?: { speed: number; influence: number };
  }>;
  autoEnable?: boolean;        // default true: enable time remap if not enabled
  removeDefaults?: boolean;    // default true: remove AE's 2 auto-created default kfs after adding user points
}): string {
  if (!params.points || params.points.length === 0) {
    return 'throw new Error("points required: at least 1 {time, sourceTime} point");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // AVLayer guard — Time Remap requires AV layer with source
  script += 'if (!(layer instanceof AVLayer)) {\n';
  script += '  throw new Error("add_speed_ramp requires an AV layer (footage or composition)");\n';
  script += '}\n';
  script += 'if (!layer.source) {\n';
  script += '  throw new Error("Layer has no source");\n';
  script += '}\n';

  script += 'var layerStart = layer.inPoint;\n';
  script += 'var layerEnd = layer.outPoint;\n';
  script += 'var srcDur = layer.source.duration;\n';

  // Auto-enable (toggle off→on to guarantee 2 default kfs)
  const autoEnable = params.autoEnable !== false;
  if (autoEnable) {
    script += 'if (layer.timeRemapEnabled) {\n';
    script += '  layer.timeRemapEnabled = false;\n';
    script += '}\n';
    script += 'layer.timeRemapEnabled = true;\n';
  } else {
    script += 'if (!layer.timeRemapEnabled) {\n';
    script += '  throw new Error("Time Remap is not enabled on this layer and autoEnable=false. Enable manually or pass autoEnable:true.");\n';
    script += '}\n';
  }

  script += 'var trp = layer.property("ADBE Time Remapping");\n';
  script += 'if (!trp) {\n';
  script += '  throw new Error("Failed to access Time Remap property after enabling");\n';
  script += '}\n';

  // Snapshot the original default kf times (so we can remove them later if requested)
  script += 'var defaultTimes = [];\n';
  script += 'for (var i = 1; i <= trp.numKeys; i++) {\n';
  script += '  defaultTimes.push(trp.keyTime(i));\n';
  script += '}\n';

  // Add user points one by one
  script += 'var addedKfs = [];\n';
  script += 'var userTimes = [];\n';

  for (let i = 0; i < params.points.length; i++) {
    const pt = params.points[i];
    script += '// Point ' + (i + 1) + ' @ time=' + pt.time + ' sourceTime=' + pt.sourceTime + '\n';
    script += 'var ptTime' + i + ' = ' + pt.time + ';\n';
    script += 'var ptSrc' + i + ' = ' + pt.sourceTime + ';\n';
    // Clamp sourceTime to [0, srcDur]
    script += 'if (ptSrc' + i + ' < 0) ptSrc' + i + ' = 0;\n';
    script += 'if (ptSrc' + i + ' > srcDur) ptSrc' + i + ' = srcDur;\n';
    // addKey: if a key exists at this time, returns existing index (no-op insertion)
    script += 'var idx' + i + ' = trp.addKey(ptTime' + i + ');\n';
    script += 'trp.setValueAtKey(idx' + i + ', ptSrc' + i + ');\n';
    script += 'userTimes.push(ptTime' + i + ');\n';

    // Per-point ease (Time Remap is 1-D scalar so numDims = 1)
    if (pt.easeIn || pt.easeOut) {
      script += 'var inEase' + i + ' = [];\n';
      script += 'var outEase' + i + ' = [];\n';
      if (pt.easeIn) {
        script += 'inEase' + i + '.push(new KeyframeEase(' + pt.easeIn.speed + ', ' + pt.easeIn.influence + '));\n';
      } else {
        script += 'inEase' + i + '.push(trp.keyInTemporalEase(idx' + i + ')[0]);\n';
      }
      if (pt.easeOut) {
        script += 'outEase' + i + '.push(new KeyframeEase(' + pt.easeOut.speed + ', ' + pt.easeOut.influence + '));\n';
      } else {
        script += 'outEase' + i + '.push(trp.keyOutTemporalEase(idx' + i + ')[0]);\n';
      }
      script += 'trp.setTemporalEaseAtKey(idx' + i + ', inEase' + i + ', outEase' + i + ');\n';
    }

    script += 'addedKfs.push({ time: ptTime' + i + ', sourceTime: ptSrc' + i + ', easeIn: ';
    script += pt.easeIn ? '"custom"' : '"default"';
    script += ', easeOut: ';
    script += pt.easeOut ? '"custom"' : '"default"';
    script += ' });\n';
  }

  // Remove the original default kfs IF requested AND they're not user kf times
  const removeDefaults = params.removeDefaults !== false;
  if (removeDefaults) {
    script += 'var removed = [];\n';
    // Walk defaultTimes; for each, find a kf still at that time AND not in userTimes; remove
    script += 'for (var d = 0; d < defaultTimes.length; d++) {\n';
    script += '  var dt = defaultTimes[d];\n';
    // Skip if user explicitly added a point at this time (collided with default)
    script += '  var collides = false;\n';
    script += '  for (var u = 0; u < userTimes.length; u++) {\n';
    script += '    if (Math.abs(userTimes[u] - dt) < 0.0001) { collides = true; break; }\n';
    script += '  }\n';
    script += '  if (collides) continue;\n';
    // Don't remove if it would leave < 1 kf (avoid hidden state)
    script += '  if (trp.numKeys <= 1) break;\n';
    // Scan kfs to find one still at dt
    script += '  for (var k = trp.numKeys; k >= 1; k--) {\n';
    script += '    if (Math.abs(trp.keyTime(k) - dt) < 0.0001) {\n';
    script += '      trp.removeKey(k);\n';
    script += '      removed.push(dt);\n';
    script += '      break;\n';
    script += '    }\n';
    script += '  }\n';
    script += '}\n';
  } else {
    script += 'var removed = [];\n';
  }

  script += generateResultObject({
    success: 'true',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    timeRemapEnabled: 'layer.timeRemapEnabled',
    pointsAdded: 'addedKfs',
    defaultsRemoved: 'removed',
    finalKeyCount: 'trp.numKeys',
    sourceDuration: 'srcDur'
  });

  return wrapInUndoGroup(script, 'Add Speed Ramp');
}

/**
 * Generate script to animate a layer's Position along the bezier path of a
 * mask. Samples the mask at N evenly-distributed parameter steps, then writes
 * one position keyframe per sample over the given duration.
 *
 * Coordinate handling:
 *   - Mask vertices live in the OWNING layer's source-pixel space.
 *   - Target layer's Position is in COMP space.
 *   - We convert: compPoint = sourceLayer.position + (vertex - sourceLayer.anchorPoint)
 *     (valid only when sourceLayer.scale == [100,100], rotation == 0, and the
 *     layer is not 3D — refused otherwise to keep math sane).
 *
 * Limitations (v1):
 *   - 2D only. 3D source/target layers refused.
 *   - Source layer must have scale [100,100] and rotation 0.
 *   - Cubic bezier sampling uses uniform parameter t — visually fine for most
 *     paths; gives slight speed variation on segments with very different
 *     tangent magnitudes. Arc-length re-parameterization deferred.
 *   - clearExisting=true wipes existing Position kfs first; default keeps them.
 */
export function generateAnimateAlongPath(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;             // target layer (to animate)
  layerName?: string;
  sourceLayerIndex?: number;       // layer that holds the mask (defaults to target layer)
  sourceLayerName?: string;
  maskIndex: number;               // 1-based mask index on the source layer
  startTime: number;
  duration: number;
  sampleCount?: number;            // default 30
  clearExisting?: boolean;         // default false
}): string {
  if (params.maskIndex === undefined || params.maskIndex < 1) {
    return 'throw new Error("maskIndex required and must be >= 1");\n';
  }
  if (params.startTime === undefined || params.duration === undefined || params.duration <= 0) {
    return 'throw new Error("startTime + duration (> 0) required");\n';
  }

  const sampleCount = params.sampleCount && params.sampleCount > 1 ? Math.floor(params.sampleCount) : 30;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  // Target layer (the one whose Position will be keyframed).
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);
  script += 'var targetLayer = layer;\n';

  // Source layer (mask holder). Defaults to target layer if not given.
  const hasSeparateSource = params.sourceLayerIndex !== undefined || params.sourceLayerName !== undefined;
  if (hasSeparateSource) {
    script += 'var srcLayer = null;\n';
    if (params.sourceLayerIndex !== undefined) {
      script += 'srcLayer = comp.layer(' + params.sourceLayerIndex + ');\n';
      script += 'if (!srcLayer) throw new Error("sourceLayerIndex not found: ' + params.sourceLayerIndex + '");\n';
    } else {
      script += 'for (var si = 1; si <= comp.numLayers; si++) {\n';
      script += '  if (comp.layer(si).name === "' + escapeString(params.sourceLayerName!) + '") { srcLayer = comp.layer(si); break; }\n';
      script += '}\n';
      script += 'if (!srcLayer) throw new Error("sourceLayerName not found: ' + escapeString(params.sourceLayerName!) + '");\n';
    }
  } else {
    script += 'var srcLayer = targetLayer;\n';
  }

  // Wrap the rest in a top-level diagnostic try so we know which step fails.
  script += 'var dbgStep = "guard-3d";\n';
  script += 'try {\n';

  // Refuse 3D layers (math handles 2D only)
  script += 'if (targetLayer.threeDLayer || srcLayer.threeDLayer) {\n';
  script += '  throw new Error("animate_along_path v1 requires 2D layers. Disable 3D on target + source layer first.");\n';
  script += '}\n';

  script += 'dbgStep = "get-transform-group";\n';
  // Refuse non-default transform on source (would break source-pixel → comp-pixel mapping)
  // Use property-path lookup (works on every layer type) instead of `.transform.scale`
  // shortcut, which can be undefined on some layer kinds (TextLayer in some AE versions,
  // shape layer with custom transforms, etc.).
  script += 'var txGroup = srcLayer.property("ADBE Transform Group");\n';
  script += 'if (!txGroup) throw new Error("Source layer Transform group not found");\n';
  script += 'var srcScale = txGroup.property("ADBE Scale").value;\n';
  script += 'var srcRot = txGroup.property("ADBE Rotate Z").value;\n';
  script += 'if (Math.abs(srcScale[0] - 100) > 0.01 || Math.abs(srcScale[1] - 100) > 0.01) {\n';
  script += '  throw new Error("Source layer must have scale [100,100]. Got [" + srcScale[0] + "," + srcScale[1] + "]. Reset scale or precompose to bake the transform.");\n';
  script += '}\n';
  script += 'if (Math.abs(srcRot) > 0.01) {\n';
  script += '  throw new Error("Source layer must have rotation 0. Got " + srcRot + "°.");\n';
  script += '}\n';

  script += 'dbgStep = "get-mask-parade";\n';
  script += '  var masks = srcLayer.property("ADBE Mask Parade");\n';
  script += '  if (!masks || masks.numProperties < ' + params.maskIndex + ') {\n';
  script += '    throw new Error("Mask index ' + params.maskIndex + ' out of range on source layer (has " + (masks ? masks.numProperties : 0) + " mask).");\n';
  script += '  }\n';
  script += '  dbgStep = "get-mask-N";\n';
  script += '  var mask = masks.property(' + params.maskIndex + ');\n';
  script += '  dbgStep = "get-mask-shape-prop";\n';
  script += '  var shapeProp = mask.property("ADBE Mask Shape");\n';
  script += '  if (!shapeProp) throw new Error("Mask Shape property is null");\n';
  script += '  dbgStep = "get-shape-value";\n';
  script += '  var shape = shapeProp.value;\n';
  script += '  if (!shape) throw new Error("Mask Shape value is null");\n';
  script += '  dbgStep = "read-vertices";\n';
  script += '  var verts = shape.vertices;\n';
  script += '  var inTans = shape.inTangents;\n';
  script += '  var outTans = shape.outTangents;\n';
  script += '  var closed = shape.closed;\n';
  script += '  if (!verts || !inTans || !outTans) throw new Error("Shape arrays missing: verts=" + (!!verts) + " in=" + (!!inTans) + " out=" + (!!outTans));\n';
  script += '  var numVerts = verts.length;\n';
  script += '  if (numVerts < 2) throw new Error("Mask path needs ≥ 2 vertices, got " + numVerts);\n';

  script += 'dbgStep = "read-srcPos-anchor";\n';
  // Source-pixel → comp-pixel offset
  script += 'var srcPos = txGroup.property("ADBE Position").value;\n';
  script += 'var srcAnchor = txGroup.property("ADBE Anchor Point").value;\n';
  script += 'var offX = srcPos[0] - srcAnchor[0];\n';
  script += 'var offY = srcPos[1] - srcAnchor[1];\n';

  script += 'dbgStep = "bezier-sample";\n';
  // Sample the bezier path. Distribute sampleCount across segments evenly.
  script += 'var totalSamples = ' + sampleCount + ';\n';
  script += 'var numSeg = closed ? numVerts : numVerts - 1;\n';
  script += 'var samples = [];\n';
  // For closed paths, last sample = first sample (loop). For open, last = end vertex.
  // We compute samples per segment as round((i+1)*total/numSeg) - round(i*total/numSeg) to spread evenly.
  script += 'for (var si = 0; si < numSeg; si++) {\n';
  script += '  var samplesThisSeg = Math.round((si + 1) * totalSamples / numSeg) - Math.round(si * totalSamples / numSeg);\n';
  script += '  if (samplesThisSeg < 1) samplesThisSeg = 1;\n';
  script += '  var p0 = verts[si];\n';
  script += '  var nextIdx = (si + 1) % numVerts;\n';
  script += '  var p1 = verts[nextIdx];\n';
  script += '  var c0x = p0[0] + outTans[si][0];\n';
  script += '  var c0y = p0[1] + outTans[si][1];\n';
  script += '  var c1x = p1[0] + inTans[nextIdx][0];\n';
  script += '  var c1y = p1[1] + inTans[nextIdx][1];\n';
  // Sample t = 0, 1/samplesThisSeg, 2/samplesThisSeg, ... excluding 1 (which is the next segment's t=0)
  // ... except for the LAST segment, we include t=1 so the path ends exactly on the last vertex.
  script += '  var endInclusive = (si === numSeg - 1) ? samplesThisSeg : samplesThisSeg - 1;\n';
  script += '  for (var sj = 0; sj <= endInclusive; sj++) {\n';
  script += '    var t = sj / samplesThisSeg;\n';
  script += '    var mt = 1 - t;\n';
  script += '    var mt2 = mt * mt;\n';
  script += '    var mt3 = mt2 * mt;\n';
  script += '    var t2 = t * t;\n';
  script += '    var t3 = t2 * t;\n';
  script += '    var x = mt3 * p0[0] + 3 * mt2 * t * c0x + 3 * mt * t2 * c1x + t3 * p1[0];\n';
  script += '    var y = mt3 * p0[1] + 3 * mt2 * t * c0y + 3 * mt * t2 * c1y + t3 * p1[1];\n';
  script += '    samples.push([x + offX, y + offY]);\n';
  script += '  }\n';
  script += '}\n';

  // Optionally clear existing Position keyframes. Position lives inside the
  // Transform Group on every layer kind — top-level `layer.property("ADBE Position")`
  // returns null on Null layers (and is unreliable on TextLayer in some AE versions),
  // so always walk Transform Group → Position.
  script += 'dbgStep = "get-target-position";\n';
  script += 'var tgtTx = targetLayer.property("ADBE Transform Group");\n';
  script += 'if (!tgtTx) throw new Error("Target layer Transform group not found");\n';
  script += 'var posProp = tgtTx.property("ADBE Position");\n';
  script += 'if (!posProp) throw new Error("Target layer has no ADBE Position property");\n';
  const clearExisting = params.clearExisting === true;
  if (clearExisting) {
    script += 'while (posProp.numKeys > 0) { posProp.removeKey(posProp.numKeys); }\n';
  }

  script += 'dbgStep = "write-position-kfs";\n';
  script += 'var n = samples.length;\n';
  script += 'if (n < 2) throw new Error("Sampling produced < 2 points (n=" + n + ") — path too short?");\n';
  script += 'var startT = ' + params.startTime + ';\n';
  script += 'var dur = ' + params.duration + ';\n';
  script += 'for (var k = 0; k < n; k++) {\n';
  script += '  var time = startT + (k / (n - 1)) * dur;\n';
  script += '  posProp.setValueAtTime(time, samples[k]);\n';
  script += '}\n';

  // Close outer diagnostic try
  script += '} catch (e) {\n';
  script += '  throw new Error("[animate_along_path step:" + dbgStep + "] " + (e.message || e));\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    targetLayer: 'targetLayer.name',
    sourceLayer: 'srcLayer.name',
    maskIndex: String(params.maskIndex),
    pathClosed: 'closed',
    pathVertices: 'numVerts',
    samplesGenerated: 'n',
    startTime: 'startT',
    endTime: 'startT + dur',
    firstSample: 'samples[0]',
    lastSample: 'samples[n - 1]',
    positionKeyCount: 'posProp.numKeys'
  });

  return wrapInUndoGroup(script, 'Animate Along Path');
}
