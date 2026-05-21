/**
 * MOGRT Validation & Essential Graphics Generators
 *
 * Phase 0 tools for the TGLT pipeline.
 *
 * Three tools live here:
 *   1. validate_for_mogrt_export — pre-flight check against 6 known MOGRT limitations
 *   2. inspect_essential_graphics_panel — list properties already exposed on the EG panel
 *   3. add_property_to_essential_graphics — expose a layer property to the EG panel
 *
 * The 6 MOGRT limitations (from deep research 2026-05-22):
 *   L1. Plugin 3rd-party — non-Adobe effects fail on other machines unless pre-rendered
 *   L2. Blending mode — MOGRT receives a single blending mode in Premiere, layers inside
 *       that rely on inter-layer blending will render incorrectly
 *   L3. Cross-comp expression — expressions referencing comp("OtherComp") break when
 *       AE flattens the comp into project.aegraphic
 *   L4. Local font — MOGRT carries Adobe Fonts references reliably; locally-installed
 *       fonts need "Enable Custom Font Selection" in AE Preferences
 *   L5. Audio + Responsive Design Time — when editor stretches the MOGRT in Premiere,
 *       audio drifts out of sync with animation
 *   L6. Version compat — Premiere version must be >= AE version that exported the MOGRT
 *
 * All scripts are ES3-compatible (no const/let/arrow/template literals).
 */

import {
  escapeString,
  generateCompAccess,
  generateLayerAccess,
  generateProjectCheck
} from './helpers.js';
// NOTE: host.jsx already wraps every eval in app.beginUndoGroup/endUndoGroup.
// Do NOT call wrapInUndoGroup here — the nested wrapper's trailing endUndoGroup()
// becomes the last expression eval'd, which swallows the result object.

// ============================================================================
// 0.1 — validate_for_mogrt_export
// ============================================================================

export function generateValidateForMogrtExport(params: {
  compId?: number;
  compName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'var report = {',
    '  comp: { id: comp.id, name: comp.name, width: comp.width, height: comp.height, duration: comp.duration },',
    '  aeVersion: app.version,',
    '  errors: [],',
    '  warnings: [],',
    '  info: [],',
    '  checks: {}',
    '};',
    '',
    '// ----------------------------------------------------------------------',
    '// L1 — Plugin 3rd-party scan',
    '// Built-in Adobe effects all have matchNames starting with "ADBE".',
    '// Anything else (e.g. "VC ..." Video Copilot, "RG ..." Red Giant, "Pyro4D",',
    '// "Plexus", "Trapcode") is 3rd-party and will fail on machines that lack',
    '// the plugin. Best practice: pre-render that layer to PNG sequence.',
    '// ----------------------------------------------------------------------',
    'var thirdPartyEffects = [];',
    'for (var li = 1; li <= comp.numLayers; li++) {',
    '  var layer = comp.layer(li);',
    '  var effects = layer.property("ADBE Effect Parade");',
    '  if (effects && effects.numProperties > 0) {',
    '    for (var ei = 1; ei <= effects.numProperties; ei++) {',
    '      var fx = effects.property(ei);',
    '      var mn = fx.matchName;',
    '      // ADBE = built-in Adobe. AE.ADBE.* also Adobe internal.',
    '      if (mn.indexOf("ADBE") !== 0 && mn.indexOf("AE.ADBE") !== 0) {',
    '        thirdPartyEffects.push({',
    '          layerIndex: li,',
    '          layerName: layer.name,',
    '          effectName: fx.name,',
    '          matchName: mn',
    '        });',
    '      }',
    '    }',
    '  }',
    '}',
    'report.checks.thirdPartyEffects = thirdPartyEffects.length;',
    'if (thirdPartyEffects.length > 0) {',
    '  report.errors.push({',
    '    rule: "L1_THIRD_PARTY_PLUGIN",',
    '    message: "Found " + thirdPartyEffects.length + " 3rd-party effect(s). MOGRT will fail on machines without these plugins. Pre-render or replace with built-in effects.",',
    '    details: thirdPartyEffects',
    '  });',
    '}',
    '',
    '// ----------------------------------------------------------------------',
    '// L2 — Blending mode cross-layer',
    '// Premiere applies one blending mode to the whole MOGRT clip; inner',
    '// blending modes other than Normal/Add/Multiply/Screen may render',
    '// differently from what the editor sees in AE.',
    '// ----------------------------------------------------------------------',
    'var nonNormalBlend = [];',
    'for (var li2 = 1; li2 <= comp.numLayers; li2++) {',
    '  var layer2 = comp.layer(li2);',
    '  // BlendingMode.NORMAL == 5212 in some builds; safer to compare via the',
    '  // property value vs the enum.',
    '  if (layer2.blendingMode !== BlendingMode.NORMAL) {',
    '    nonNormalBlend.push({',
    '      layerIndex: li2,',
    '      layerName: layer2.name,',
    '      blendingMode: layer2.blendingMode.toString()',
    '    });',
    '  }',
    '}',
    'report.checks.nonNormalBlend = nonNormalBlend.length;',
    'if (nonNormalBlend.length > 0) {',
    '  report.warnings.push({',
    '    rule: "L2_BLENDING_MODE",',
    '    message: "Found " + nonNormalBlend.length + " layer(s) with non-Normal blending mode. May render differently inside Premiere.",',
    '    details: nonNormalBlend',
    '  });',
    '}',
    '',
    '// ----------------------------------------------------------------------',
    '// L3 — Cross-comp expression scan',
    '// Expressions like comp("OtherComp").layer("foo") break when the comp is',
    '// flattened into project.aegraphic on MOGRT export.',
    '// ----------------------------------------------------------------------',
    'var crossCompExpr = [];',
    'function scanExpressionsRecursive(prop, layerIdx, layerName, breadcrumb) {',
    '  try {',
    '    if (prop.canSetExpression && prop.expression && prop.expression.length > 0) {',
    '      var expr = prop.expression;',
    '      // Pattern: comp("...") or thisComp.layer().source.comp("...")',
    '      if (expr.indexOf("comp(") !== -1 || expr.indexOf("comp (") !== -1) {',
    '        crossCompExpr.push({',
    '          layerIndex: layerIdx,',
    '          layerName: layerName,',
    '          propertyPath: breadcrumb,',
    '          expressionPreview: expr.substring(0, 120)',
    '        });',
    '      }',
    '    }',
    '  } catch (eExpr) { /* property does not support expressions */ }',
    '  if (prop.numProperties && prop.numProperties > 0) {',
    '    for (var pi = 1; pi <= prop.numProperties; pi++) {',
    '      var child = prop.property(pi);',
    '      scanExpressionsRecursive(child, layerIdx, layerName, breadcrumb + "/" + child.name);',
    '    }',
    '  }',
    '}',
    'for (var li3 = 1; li3 <= comp.numLayers; li3++) {',
    '  var layer3 = comp.layer(li3);',
    '  scanExpressionsRecursive(layer3, li3, layer3.name, layer3.name);',
    '}',
    'report.checks.crossCompExpressions = crossCompExpr.length;',
    'if (crossCompExpr.length > 0) {',
    '  report.errors.push({',
    '    rule: "L3_CROSS_COMP_EXPRESSION",',
    '    message: "Found " + crossCompExpr.length + " expression(s) referencing other comps. These break on MOGRT export. Convert to thisComp or pre-bake values.",',
    '    details: crossCompExpr',
    '  });',
    '}',
    '',
    '// ----------------------------------------------------------------------',
    '// L4 — Local font scan',
    '// We cannot reliably tell which fonts are Adobe Fonts vs local. We list',
    '// all unique font families used by text layers so the human can decide.',
    '// Premiere 24.1+ + "Enable Custom Font Selection" allows local fonts.',
    '// ----------------------------------------------------------------------',
    'var fonts = {};',
    'for (var li4 = 1; li4 <= comp.numLayers; li4++) {',
    '  var layer4 = comp.layer(li4);',
    '  if (layer4 instanceof TextLayer) {',
    '    try {',
    '      var srcText = layer4.property("Source Text");',
    '      if (srcText) {',
    '        var td = srcText.value;',
    '        if (td && td.font) {',
    '          if (!fonts[td.font]) fonts[td.font] = [];',
    '          fonts[td.font].push({ layerIndex: li4, layerName: layer4.name });',
    '        }',
    '      }',
    '    } catch (eTxt) { /* ignore */ }',
    '  }',
    '}',
    'var fontList = [];',
    'for (var fk in fonts) {',
    '  if (fonts.hasOwnProperty(fk)) {',
    '    fontList.push({ font: fk, usedBy: fonts[fk] });',
    '  }',
    '}',
    'report.checks.fontsUsed = fontList.length;',
    'if (fontList.length > 0) {',
    '  report.info.push({',
    '    rule: "L4_FONT_AUDIT",',
    '    message: "MOGRT carries Adobe Fonts reliably. Local fonts need \\"Enable Custom Font Selection\\" in AE Preferences and Premiere 24.1+.",',
    '    details: fontList',
    '  });',
    '}',
    '',
    '// ----------------------------------------------------------------------',
    '// L5 — Audio + Responsive Design Time',
    '// If the comp has audio layers, warn that stretching in Premiere via',
    '// Responsive Design Time will desync audio.',
    '// ----------------------------------------------------------------------',
    'var audioLayers = [];',
    'for (var li5 = 1; li5 <= comp.numLayers; li5++) {',
    '  var layer5 = comp.layer(li5);',
    '  if (layer5.hasAudio) {',
    '    audioLayers.push({ layerIndex: li5, layerName: layer5.name });',
    '  }',
    '}',
    'report.checks.audioLayers = audioLayers.length;',
    'if (audioLayers.length > 0) {',
    '  report.warnings.push({',
    '    rule: "L5_AUDIO_RESPONSIVE_DESIGN",',
    '    message: "Comp contains " + audioLayers.length + " audio layer(s). Editors using Responsive Design Time to stretch the MOGRT will see audio drift. Consider removing audio or marking the MOGRT as fixed-duration.",',
    '    details: audioLayers',
    '  });',
    '}',
    '',
    '// ----------------------------------------------------------------------',
    '// L6 — Version compatibility info',
    '// Cannot validate target Premiere version from AE side. Report AE version',
    '// so the caller can warn editors who run older Premiere.',
    '// ----------------------------------------------------------------------',
    'report.checks.aeVersion = app.version;',
    'report.info.push({',
    '  rule: "L6_VERSION_COMPAT",',
    '  message: "Premiere must be >= the AE version that exported this MOGRT. This export was made by AE " + app.version + ". Verify the target editor runs Premiere with a build number >= the AE major version.",',
    '  details: { aeVersion: app.version }',
    '});',
    '',
    '// ----------------------------------------------------------------------',
    '// EG panel readiness — companion check.',
    '// A MOGRT without any property exposed to Essential Graphics is a "frozen"',
    '// MOGRT — editor cannot change text or color. Almost always undesired.',
    '// ----------------------------------------------------------------------',
    'var egCount = 0;',
    'try {',
    '  egCount = comp.motionGraphicsTemplateControllerCount;',
    '} catch (eEG) { egCount = 0; }',
    'report.checks.essentialGraphicsExposedCount = egCount;',
    'if (egCount === 0) {',
    '  report.warnings.push({',
    '    rule: "EG_PANEL_EMPTY",',
    '    message: "No properties exposed to Essential Graphics panel. The exported MOGRT will be uneditable in Premiere. Run add_property_to_essential_graphics on at least the text/color you want editors to change.",',
    '    details: { count: 0 }',
    '  });',
    '}',
    '',
    '// ----------------------------------------------------------------------',
    'report.valid = (report.errors.length === 0);',
    'report.summary = report.valid',
    '  ? "OK — " + report.warnings.length + " warning(s), " + report.info.length + " info."',
    '  : "BLOCKED — " + report.errors.length + " error(s), " + report.warnings.length + " warning(s).";',
    'app.endSuppressDialogs(false);',
    'report;'
  ].join('\n');

  return script;
}

// ============================================================================
// 0.2 — inspect_essential_graphics_panel
// ============================================================================

export function generateInspectEssentialGraphicsPanel(params: {
  compId?: number;
  compName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Wrap the entire body in beginSuppressDialogs/endSuppressDialogs so any
  // AE warning ("This mogrt controller index is invalid") becomes a silent
  // exception caught by our try/catch — otherwise a modal pops and freezes
  // the CEP bridge polling thread.
  script += [
    '',
    'app.beginSuppressDialogs();',
    'var egReport = {',
    '  comp: { id: comp.id, name: comp.name },',
    '  exposedCount: 0,',
    '  properties: [],',
    '  ready: false,',
    '  hint: ""',
    '};',
    '',
    'try {',
    '  egReport.exposedCount = comp.motionGraphicsTemplateControllerCount;',
    '} catch (eC) {',
    '  egReport.exposedCount = 0;',
    '  egReport.hint = "AE build does not expose motionGraphicsTemplateControllerCount — upgrade AE 24+";',
    '}',
    '',
    '// AE indexing for getMotionGraphicsTemplateControllerName is 1-based',
    '// (matches the rest of AE\'s scripting API: layer(1), item(1), etc.).',
    '// Defensive: try 1-based first, fall back to 0-based if that yields',
    '// fewer valid names. This survives Adobe quietly changing convention.',
    'function readControllers(comp, count, base) {',
    '  var found = [];',
    '  for (var i = 0; i < count; i++) {',
    '    var idx = i + base;',
    '    try {',
    '      var ctrlName = comp.getMotionGraphicsTemplateControllerName(idx);',
    '      if (ctrlName && ctrlName.length > 0) {',
    '        found.push({ index: idx, displayName: ctrlName });',
    '      }',
    '    } catch (eC2) { /* invalid index for this base */ }',
    '  }',
    '  return found;',
    '}',
    'if (egReport.exposedCount > 0) {',
    '  var oneBased = readControllers(comp, egReport.exposedCount, 1);',
    '  var zeroBased = readControllers(comp, egReport.exposedCount, 0);',
    '  egReport.properties = (oneBased.length >= zeroBased.length) ? oneBased : zeroBased;',
    '}',
    '',
    'egReport.ready = (egReport.exposedCount > 0);',
    'if (!egReport.ready) {',
    '  egReport.hint = "EG panel is empty. Call add_property_to_essential_graphics(layerName, property) before exporting MOGRT, or editors cannot edit text/color/transform in Premiere.";',
    '}',
    'app.endSuppressDialogs(false);',
    'egReport;'
  ].join('\n');

  return script;
}

// ============================================================================
// 0.3 — add_property_to_essential_graphics
// ============================================================================

export function generateAddPropertyToEssentialGraphics(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  property: string;
  displayName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Resolve the property either by friendly name (Source Text, Position) or
  // by AE matchName ("ADBE Text Properties/ADBE Text Document"). We try the
  // direct property() first, then fall back to common shortcuts.
  script += [
    '',
    'app.beginSuppressDialogs();',
    'var propPath = "' + escapeString(params.property) + '";',
    'var prop = null;',
    '// Try direct lookup',
    'try { prop = layer.property(propPath); } catch (eDirect) { prop = null; }',
    '',
    '// Common shortcuts → AE-style property paths',
    'if (!prop) {',
    '  var shortcuts = {',
    '    "Source Text": "ADBE Text Properties/ADBE Text Document",',
    '    "Text": "ADBE Text Properties/ADBE Text Document",',
    '    "Position": "ADBE Transform Group/ADBE Position",',
    '    "Scale": "ADBE Transform Group/ADBE Scale",',
    '    "Rotation": "ADBE Transform Group/ADBE Rotate Z",',
    '    "Opacity": "ADBE Transform Group/ADBE Opacity",',
    '    "Anchor Point": "ADBE Transform Group/ADBE Anchor Point"',
    '  };',
    '  if (shortcuts[propPath]) {',
    '    var parts = shortcuts[propPath].split("/");',
    '    var cur = layer;',
    '    for (var pi = 0; pi < parts.length; pi++) {',
    '      try { cur = cur.property(parts[pi]); } catch (eS) { cur = null; }',
    '      if (!cur) break;',
    '    }',
    '    if (cur) prop = cur;',
    '  }',
    '}',
    '',
    'if (!prop) {',
    '  throw new Error("Property not found: " + propPath + ". Try a known shortcut (Source Text, Position, Scale, Rotation, Opacity, Anchor Point) or the full AE matchName path.");',
    '}',
    '',
    '// canAddToMotionGraphicsTemplate may throw on properties that are not',
    '// eligible (group containers, scripted properties). We surface the reason.',
    'var canAdd = false;',
    'try { canAdd = prop.canAddToMotionGraphicsTemplate(comp); } catch (eCan) { canAdd = false; }',
    'if (!canAdd) {',
    '  throw new Error("Property \\"" + propPath + "\\" cannot be added to Essential Graphics. Possible reasons: property is a group/container, depends on an expression that disqualifies it, or is locked. Try a child property such as Source Text (not the Text group).");',
    '}',
    '',
    'var added = false;',
    'var displayName = ' + (params.displayName ? '"' + escapeString(params.displayName) + '"' : 'null') + ';',
    'if (displayName) {',
    '  added = prop.addToMotionGraphicsTemplateAs(comp, displayName);',
    '} else {',
    '  added = prop.addToMotionGraphicsTemplate(comp);',
    '}',
    '',
    'var result = {',
    '  success: !!added,',
    '  compName: comp.name,',
    '  layerName: layer.name,',
    '  property: propPath,',
    '  displayName: displayName,',
    '  totalExposedAfter: comp.motionGraphicsTemplateControllerCount',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}
