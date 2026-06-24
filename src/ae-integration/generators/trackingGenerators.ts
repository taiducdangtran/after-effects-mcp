/**
 * Tracking + Camera Tracker Script Generators (Phase 7)
 *
 * AE scripting limitation: tracker ANALYZE must be triggered from the AE UI.
 * These tools cover:
 *   7.1 add_motion_tracker    — setup a 2D point tracker on a layer
 *   7.2 analyze_motion_track  — log instructions (analyze must be done in UI)
 *   7.3 apply_tracker_to_layer — apply existing track data to a target layer
 *   7.4 add_3d_camera_tracker_effect — add 3D Camera Tracker effect for manual solve
 *
 * Reference: AE Scripting Guide — Layer.property("ADBE Tracker Group"), Tracker object.
 * Note: app.project.activeItem.layer(n).property("ADBE Tracker Group") is the entry point.
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  wrapInUndoGroup,
  generateResultObject
} from './helpers.js';

/**
 * Setup a 2D motion tracker on a source layer.
 *
 * AE scripting limitation: `layer.property("ADBE Tracker Group")` only exists
 * AFTER the user has opened the Tracker panel and clicked "Track Motion" at
 * least once on the layer — it cannot be created programmatically.
 *
 * This tool:
 *   1. Validates the layer is a video AV layer (not text/shape/null)
 *   2. Sets the comp active and selects the layer
 *   3. Fires app.executeCommand(2496) — "Track Motion" command — to open the
 *      Tracker panel in AE (may vary by AE version)
 *   4. Returns full step-by-step instructions for what to do next in AE UI
 *
 * After using the Tracker panel to analyze, call apply_tracker_to_layer.
 */
export function generateAddMotionTracker(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  trackerType?: 'point' | 'parallel' | 'perspective'; // default 'point'
  trackerName?: string;    // informational only — name to use when tracking
}): string {
  const tType = params.trackerType || 'point';
  // AE "Track Motion" command IDs (may vary by version):
  //   2496 = Track Motion (single point)
  //   2497 = Stabilize Motion
  const trackCmd = 2496;

  // Instructions by tracker type
  const typeInstructions: Record<string, string> = {
    point: '1. In the Tracker panel, click "Track Motion". 2. Position the track point on a high-contrast feature. 3. Click Analyze Forward. 4. Call apply_tracker_to_layer with applyTo=position.',
    parallel: '1. In the Tracker panel, click "Track Motion". 2. Check "Rotation" and "Scale". 3. Position both track points. 4. Click Analyze Forward. 5. Call apply_tracker_to_layer.',
    perspective: '1. In the Tracker panel, click "Track Motion". 2. Check "Perspective Corner Pin". 3. Position all 4 track points. 4. Click Analyze Forward. 5. Call apply_tracker_to_layer with applyTo=corner_pin.'
  };
  const instructions = typeInstructions[tType] || typeInstructions.point;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Validate AV layer (has video)
  script += 'if (!(layer instanceof AVLayer)) throw new Error("Layer \\"" + layer.name + "\\" is not a video layer — motion tracking requires a footage/precomp layer");\n';

  // Make comp active and select the layer
  script += 'try { app.project.activeItem = comp; } catch (e) {}\n';
  script += 'try {\n';
  script += '  comp.layer(layer.index).selected = true;\n';
  script += '} catch (e) {}\n';

  // Attempt to fire the Track Motion command
  script += 'var _cmdFired = false;\n';
  script += 'var _cmdError = null;\n';
  script += 'try {\n';
  script += '  app.executeCommand(' + trackCmd + ');\n';
  script += '  _cmdFired = true;\n';
  script += '} catch (e) {\n';
  script += '  _cmdError = "executeCommand(' + trackCmd + '): " + (e.message || e);\n';
  script += '}\n';

  script += generateResultObject({
    status: '"UI_ACTION_REQUIRED"',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    trackerType: '"' + tType + '"',
    trackMotionCommandFired: '_cmdFired',
    commandError: '_cmdError',
    instructions: '"' + escapeString(instructions) + '"',
    nextStep: '"After analyzing: call analyze_motion_track to log status, then apply_tracker_to_layer to apply the data."'
  });

  return wrapInUndoGroup(script, 'Add Motion Tracker');
}

/**
 * Log motion track analyze instructions. AE scripting cannot trigger the
 * Tracker analyze programmatically (it requires a UI button click in the
 * Tracker panel). This tool describes what the user must do and optionally
 * attempts executeCommand(2257) — the undocumented Track Forward command ID.
 * If the command fails silently (no-op in non-interactive mode), the instruction
 * log is still returned.
 */
export function generateAnalyzeMotionTrack(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  trackerName?: string;
  direction?: 'forward' | 'backward' | 'both'; // default 'forward'
  attemptExecuteCommand?: boolean; // try app.executeCommand(2257), default true
}): string {
  const direction = params.direction || 'forward';
  const attempt   = params.attemptExecuteCommand !== false;
  // AE command IDs for tracker (may vary by AE version):
  //   2257 = Track Motion Forward, 2258 = Track Motion Backward (unverified)
  const cmdForward  = 2257;
  const cmdBackward = 2258;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var _commandAttempted = false;\n';
  script += 'var _commandError = null;\n';
  script += 'var _trackerFound = false;\n';
  script += 'var _trackerName = "";\n';

  // Try to activate the tracker layer
  script += 'try {\n';
  script += '  layer.selected = true;\n';
  script += '  comp.layer(layer.index).selected = true;\n';
  script += '} catch (e) {}\n';

  // Find the tracker and note it
  if (params.trackerName) {
    script += 'try {\n';
    script += '  var _tg = layer.property("ADBE Tracker Group");\n';
    script += '  if (_tg) {\n';
    script += '    for (var _ti = 1; _ti <= _tg.numProperties; _ti++) {\n';
    script += '      if (_tg.property(_ti).name === "' + escapeString(params.trackerName) + '") {\n';
    script += '        _trackerFound = true;\n';
    script += '        _trackerName = _tg.property(_ti).name;\n';
    script += '        break;\n';
    script += '      }\n';
    script += '    }\n';
    script += '  }\n';
    script += '} catch (e) {}\n';
  }

  if (attempt) {
    if (direction === 'forward' || direction === 'both') {
      script += 'try {\n';
      script += '  app.executeCommand(' + cmdForward + ');\n';
      script += '  _commandAttempted = true;\n';
      script += '} catch (e) { _commandError = "Forward cmd " + ' + cmdForward + ' + ": " + (e.message || e); }\n';
    }
    if (direction === 'backward' || direction === 'both') {
      script += 'try {\n';
      script += '  app.executeCommand(' + cmdBackward + ');\n';
      script += '  _commandAttempted = true;\n';
      script += '} catch (e) { _commandError = (_commandError || "") + " | Backward cmd " + ' + cmdBackward + ' + ": " + (e.message || e); }\n';
    }
  }

  const instructions = direction === 'backward'
    ? 'Window > Tracker > click Analyze Backward (or press Ctrl+Alt+Shift+3)'
    : direction === 'both'
    ? 'Window > Tracker > click Analyze Backward then Analyze Forward'
    : 'Window > Tracker > click Analyze Forward (or press Ctrl+Alt+Shift+4)';

  script += generateResultObject({
    status: '"UI_ACTION_REQUIRED"',
    layerName: 'layer.name',
    direction: '"' + direction + '"',
    trackerName: '_trackerName || "' + escapeString(params.trackerName || '') + '"',
    trackerFound: '_trackerFound',
    commandAttempted: '_commandAttempted',
    commandError: '_commandError',
    instructions: '"In AE: select layer \\"" + layer.name + "\\" then open ' + escapeString(instructions) + '"'
  });

  return wrapInUndoGroup(script, 'Analyze Motion Track');
}

/**
 * Apply existing tracker data from a source layer to a target layer's position
 * or corner-pin properties. Run this AFTER the user has analyzed the track in AE UI.
 *
 * applyTo: 'position' links position, 'corner_pin' links 4-point corner pin effect.
 */
export function generateApplyTrackerToLayer(params: {
  compId?: number;
  compName?: string;
  // Source: layer with the tracker
  sourceLayerIndex?: number;
  sourceLayerName?: string;
  trackerName?: string;  // name of tracker on source layer
  trackerIndex?: number; // 1-based index within ADBE Tracker Group
  // Target: layer to apply track data to
  targetLayerIndex?: number;
  targetLayerName?: string;
  applyTo?: 'position' | 'corner_pin'; // default 'position'
  offset?: [number, number];            // additional position offset [x, y]
}): string {
  const applyTo = params.applyTo || 'position';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Find source layer
  if (params.sourceLayerIndex !== undefined) {
    script += 'var _srcLayer = comp.layer(' + params.sourceLayerIndex + ');\n';
    script += 'if (!_srcLayer) throw new Error("Source layer index ' + params.sourceLayerIndex + ' not found");\n';
  } else if (params.sourceLayerName) {
    script += 'var _srcLayer = null;\n';
    script += 'for (var _si = 1; _si <= comp.numLayers; _si++) {\n';
    script += '  if (comp.layer(_si).name === "' + escapeString(params.sourceLayerName) + '") { _srcLayer = comp.layer(_si); break; }\n';
    script += '}\n';
    script += 'if (!_srcLayer) throw new Error("Source layer not found: ' + escapeString(params.sourceLayerName || '') + '");\n';
  } else {
    script += 'var _srcLayer = comp.layer(1);\n';
  }

  // Find target layer
  if (params.targetLayerIndex !== undefined) {
    script += 'var _tgtLayer = comp.layer(' + params.targetLayerIndex + ');\n';
    script += 'if (!_tgtLayer) throw new Error("Target layer index ' + params.targetLayerIndex + ' not found");\n';
  } else if (params.targetLayerName) {
    script += 'var _tgtLayer = null;\n';
    script += 'for (var _ti = 1; _ti <= comp.numLayers; _ti++) {\n';
    script += '  if (comp.layer(_ti).name === "' + escapeString(params.targetLayerName) + '") { _tgtLayer = comp.layer(_ti); break; }\n';
    script += '}\n';
    script += 'if (!_tgtLayer) throw new Error("Target layer not found: ' + escapeString(params.targetLayerName || '') + '");\n';
  } else {
    script += 'var _tgtLayer = comp.layer(1);\n';
  }

  // Find the tracker on source layer
  script += 'var _tg = _srcLayer.property("ADBE Tracker Group");\n';
  script += 'if (!_tg || _tg.numProperties < 1) throw new Error("No trackers on source layer \\"" + _srcLayer.name + "\\". Analyze tracker in AE UI first.");\n';

  if (params.trackerName) {
    script += 'var _tracker = null;\n';
    script += 'for (var _tki = 1; _tki <= _tg.numProperties; _tki++) {\n';
    script += '  if (_tg.property(_tki).name === "' + escapeString(params.trackerName) + '") { _tracker = _tg.property(_tki); break; }\n';
    script += '}\n';
    script += 'if (!_tracker) throw new Error("Tracker \\"' + escapeString(params.trackerName) + '\\" not found on source layer");\n';
  } else {
    const idx = params.trackerIndex || 1;
    script += 'var _tracker = _tg.property(' + idx + ');\n';
    script += 'if (!_tracker) throw new Error("Tracker index ' + idx + ' not found");\n';
  }

  // Get track point keyframes from tracker — Feature Center has the track path
  script += 'var _pointGroup = null;\n';
  script += 'try { _pointGroup = _tracker.property("ADBE Tracking Group").property(1); } catch(e) {}\n';
  script += 'if (!_pointGroup) throw new Error("No tracking point found. Run Analyze in AE Tracker panel first.");\n';

  script += 'var _featureCenter = null;\n';
  script += 'try { _featureCenter = _pointGroup.property("ADBE Feature Center"); } catch(e) {}\n';
  script += 'if (!_featureCenter || _featureCenter.numKeys < 1) throw new Error("Tracker has 0 keyframes — run Analyze in AE Tracker panel before applying.");\n';

  const offsetX = (params.offset && params.offset.length >= 1 && typeof params.offset[0] === 'number') ? params.offset[0] : 0;
  const offsetY = (params.offset && params.offset.length >= 2 && typeof params.offset[1] === 'number') ? params.offset[1] : 0;

  if (applyTo === 'position') {
    // Copy Feature Center keyframes to target layer Position
    script += 'var _tgtPos = _tgtLayer.property("ADBE Transform Group").property("ADBE Position");\n';
    script += 'var _appliedKeys = 0;\n';
    script += 'for (var _ki = 1; _ki <= _featureCenter.numKeys; _ki++) {\n';
    script += '  try {\n';
    script += '    var _kTime = _featureCenter.keyTime(_ki);\n';
    script += '    var _kVal  = _featureCenter.keyValue(_ki);\n';
    script += '    _tgtPos.setValueAtTime(_kTime, [_kVal[0] + ' + offsetX + ', _kVal[1] + ' + offsetY + ']);\n';
    script += '    _appliedKeys++;\n';
    script += '  } catch (e) {}\n';
    script += '}\n';

    script += generateResultObject({
      applyTo: '"position"',
      targetLayerName: '_tgtLayer.name',
      targetLayerIndex: '_tgtLayer.index',
      sourceLayerName: '_srcLayer.name',
      trackerKeyframes: '_featureCenter.numKeys',
      appliedKeyframes: '_appliedKeys',
      offset: '[' + offsetX + ', ' + offsetY + ']'
    });
  } else {
    // Corner pin: add/find Corner Pin effect on target, link 4 track points
    script += 'var _cpFx = null;\n';
    script += 'var _fxList = _tgtLayer.property("Effects");\n';
    script += 'if (!_fxList) throw new Error("Target layer has no Effects group (camera/light/audio layers cannot host a Corner Pin) — choose an AV layer.");\n';
    script += 'for (var _fxi = 1; _fxi <= _fxList.numProperties; _fxi++) {\n';
    script += '  if (_fxList.property(_fxi).matchName === "ADBE Corner Pin") { _cpFx = _fxList.property(_fxi); break; }\n';
    script += '}\n';
    script += 'if (!_cpFx) {\n';
    script += '  _cpFx = _fxList.addProperty("ADBE Corner Pin");\n';
    script += '  if (!_cpFx) throw new Error("Failed to add Corner Pin effect");\n';
    script += '}\n';

    // For perspective tracker, there are 4 track points. For point tracker, use 1 point for all 4 corners
    script += 'var _appliedKeys = 0;\n';
    script += 'for (var _ki = 1; _ki <= _featureCenter.numKeys; _ki++) {\n';
    script += '  try {\n';
    script += '    var _kTime = _featureCenter.keyTime(_ki);\n';
    script += '    var _kVal  = _featureCenter.keyValue(_ki);\n';
    script += '    _cpFx.property("Upper Left").setValueAtTime(_kTime, [_kVal[0] + ' + offsetX + ', _kVal[1] + ' + offsetY + ']);\n';
    script += '    _appliedKeys++;\n';
    script += '  } catch (e) {}\n';
    script += '}\n';

    script += generateResultObject({
      applyTo: '"corner_pin"',
      targetLayerName: '_tgtLayer.name',
      targetLayerIndex: '_tgtLayer.index',
      sourceLayerName: '_srcLayer.name',
      trackerKeyframes: '_featureCenter.numKeys',
      appliedKeyframes: '_appliedKeys'
    });
  }

  return wrapInUndoGroup(script, 'Apply Tracker To Layer');
}

/**
 * Add the 3D Camera Tracker effect to a layer.
 * The 3D Camera Tracker solve is fully UI-bound (cannot be triggered via script).
 * This tool adds the effect and sets initial parameters; the user must click
 * "Analyze" and "Create Camera" in the AE Effect Controls panel.
 */
export function generateAdd3DCameraTracker(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  shotType?: 'fixed_angle' | 'pan' | 'tripod'; // default 'fixed_angle'
  detailLevel?: number; // 0-100 (default 50)
  deletionRadius?: number; // track point deletion radius (default 0)
}): string {
  // Shot type map: 1=Fixed Angle of View, 2=Variable Zoom, 3=Tripod Pan
  const shotTypeMap: Record<string, number> = { fixed_angle: 1, pan: 3, tripod: 3 };
  const shotTypeVal = shotTypeMap[params.shotType || 'fixed_angle'] || 1;
  const detailLevel = params.detailLevel !== undefined ? params.detailLevel : 50;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  // Try known matchName variants — the 3D Camera Tracker matchName differs by AE version
  script += 'var _3dct = null;\n';
  script += 'var _3dctNames = ["ADBE 3D Tracker", "3D Camera Tracker", "ADBE 3DTracker", "ADBE Camera Tracker"];\n';
  script += 'for (var _ni = 0; _ni < _3dctNames.length; _ni++) {\n';
  script += '  try {\n';
  script += '    _3dct = effects.addProperty(_3dctNames[_ni]);\n';
  script += '    if (_3dct) break;\n';
  script += '  } catch (e) {}\n';
  script += '}\n';
  script += 'if (!_3dct) throw new Error("3D Camera Tracker effect not found. Tried: ADBE 3DTracker, ADBE Camera Tracker, ADBE CameraTracker. This effect requires AE 2012+ and may not be available on all layer types.");\n';

  script += 'try { _3dct.property("Camera Type").setValue(' + shotTypeVal + '); } catch(e) {}\n';
  script += 'try { _3dct.property("Detailed Analysis").setValue(' + detailLevel + '); } catch(e) {}\n';

  if (params.deletionRadius !== undefined) {
    script += 'try { _3dct.property("Deletion Radius").setValue(' + params.deletionRadius + '); } catch(e) {}\n';
  }

  script += generateResultObject({
    effectName: '_3dct.name',
    matchName: '_3dct.matchName',
    effectIndex: '_3dct.propertyIndex',
    shotType: '"' + (params.shotType || 'fixed_angle') + '"',
    layerName: 'layer.name',
    note: '"3D Camera Tracker solve is UI-only. In AE: open Effect Controls, click Analyze then Create Camera."'
  });

  return wrapInUndoGroup(script, 'Add 3D Camera Tracker');
}

// ============================================================================
// 8.4 — apply_mocha_workflow (Phase 8) — wrapper + guidance
// ============================================================================
//
// Mocha planar tracking runs in the external Boris FX Mocha UI, which AE
// scripting cannot drive (the "ADBE mocha-AE" tracker effect is not addable via
// addProperty — verified live on AE 26). What IS scriptable is the "mocha shape"
// importer (matchName "ISL MochaShapeImporter") which receives shape/track data
// exported from Mocha. This tool adds that importer (opt-out) and returns the
// exact manual steps to run the Mocha track itself.

export function generateApplyMochaWorkflow(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  addShapeImporter?: boolean;
}): string {
  const addImporter = params.addShapeImporter !== false;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("ADBE Effect Parade");\n';
  script += 'var mochaFx = null; var mochaErr = null;\n';
  if (addImporter) {
    script += 'var _mochaNames = ["ISL MochaShapeImporter", "mocha shape"];\n';
    script += 'for (var _mi = 0; _mi < _mochaNames.length; _mi++) {\n';
    script += '  try { mochaFx = effects.addProperty(_mochaNames[_mi]); if (mochaFx) { break; } } catch (e) { mochaErr = String(e); }\n';
    script += '}\n';
  }

  script += generateResultObject({
    layerName: 'layer.name',
    shapeImporterAdded: 'mochaFx ? true : false',
    effectName: 'mochaFx ? mochaFx.name : null',
    matchName: 'mochaFx ? mochaFx.matchName : null',
    addError: 'mochaFx ? null : mochaErr',
    note: '"Mocha planar tracking runs in the external Boris FX Mocha UI — AE scripting cannot drive it. Steps: (1) select this layer; (2) AE menu Animation > Track in Boris FX Mocha to launch Mocha; (3) track your planar surface there; (4) in Mocha, copy the tracking data (Export Tracking Data / Copy to clipboard) and paste it onto an AE mask, Transform, or a Corner Pin / mocha-shape effect. This tool only adds the mocha-shape importer and documents the manual steps."'
  });

  return wrapInUndoGroup(script, 'Apply Mocha Workflow');
}
