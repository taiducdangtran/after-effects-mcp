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

// ============================================================================
// PHASE 6 — MOGRT controls (Expression Controls effects)
// ============================================================================

/**
 * Generate script to add a Dropdown Menu Control (Expression Controls effect)
 * to a layer, populate its menu items, optionally select a default item, and
 * optionally expose it to the Essential Graphics panel.
 *
 * AE 16.0 (CC 2019) added `Property.setPropertyParameters([item1, item2, …])`
 * which is the only way to set dropdown items via scripting. Older AE versions
 * cannot populate items programmatically and throw "Function
 * setPropertyParameters is undefined".
 *
 * The dropdown's value is a 1-based index into the items array.
 *
 * MOGRT mapping: when exposed via Essential Graphics, the editor in Premiere
 * sees a dropdown with the same item labels and can switch between them.
 * Expressions on other properties can read this dropdown via
 * `effect("Dropdown Name")("Menu")` to drive preset logic.
 */
export function generateAddMogrtDropdownControl(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectName?: string;            // display name for the effect (defaults to AE default)
  items: string[];                // dropdown items (≥ 1 required, recommended ≥ 2)
  defaultIndex?: number;          // 1-based default selected index (default 1)
  exposeToEssentialGraphics?: boolean; // default true — auto-expose to MOGRT
  egDisplayName?: string;         // optional display name when exposed
}): string {
  if (!params.items || params.items.length < 1) {
    return 'throw new Error("items required: array of at least 1 dropdown item label");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var dbgStep = "add-effect";\n';
  script += 'try {\n';

  // Add the Dropdown Control effect
  script += 'var effects = layer.property("ADBE Effect Parade");\n';
  script += 'if (!effects) throw new Error("Layer has no Effect Parade — non-effectable layer?");\n';
  script += 'var dropdownEffect = effects.addProperty("ADBE Dropdown Control");\n';
  script += 'if (!dropdownEffect) throw new Error("Failed to add Dropdown Menu Control effect — AE < 16.0?");\n';

  // Rename effect is deferred until AFTER setPropertyParameters + re-resolve
  // — that call resets the effect ref and apparently the display name too
  // (verified: rename before setPropertyParameters does not stick).

  // Capture effect index BEFORE setPropertyParameters — that call invalidates
  // BOTH the effect reference AND the menu property reference. Need to
  // re-resolve via effects.property(effectIndex).property(1) afterwards.
  script += 'dbgStep = "capture-effect-index";\n';
  script += 'var effectIndex = dropdownEffect.propertyIndex;\n';

  // The Menu property is the FIRST property of the effect.
  const itemsLiteral = '[' + params.items.map(s => '"' + escapeString(s) + '"').join(', ') + ']';
  script += 'dbgStep = "get-menu-prop";\n';
  script += 'var menuProp = dropdownEffect.property(1);\n';
  script += 'if (!menuProp) throw new Error("Dropdown effect first property not found");\n';
  script += 'dbgStep = "setPropertyParameters";\n';
  script += 'try {\n';
  script += '  menuProp.setPropertyParameters(' + itemsLiteral + ');\n';
  script += '} catch (e) {\n';
  script += '  throw new Error("setPropertyParameters failed (AE < 16.0 unsupported): " + (e.message || e));\n';
  script += '}\n';

  // Re-resolve BOTH effect and menuProp via effects (the Parade) — setPropertyParameters
  // invalidates child refs (verified live AE 2026). Parade itself stays valid.
  script += 'dbgStep = "re-resolve-effect-and-menu";\n';
  script += 'dropdownEffect = effects.property(effectIndex);\n';
  script += 'if (!dropdownEffect) throw new Error("Effect ref lost after setPropertyParameters");\n';
  script += 'menuProp = dropdownEffect.property(1);\n';
  script += 'if (!menuProp) throw new Error("Menu prop lost after re-resolve");\n';

  // Apply rename NOW, after re-resolve — rename before setPropertyParameters
  // gets reset to the default "Dropdown Menu Control N" name (verified live).
  if (params.effectName) {
    script += 'dbgStep = "rename-effect";\n';
    script += 'try { dropdownEffect.name = "' + escapeString(params.effectName) + '"; } catch (e) {}\n';
  }

  // Set default selected index (1-based)
  const defaultIndex = params.defaultIndex && params.defaultIndex > 0 ? params.defaultIndex : 1;
  script += 'dbgStep = "setValue-default";\n';
  script += 'try { menuProp.setValue(' + defaultIndex + '); } catch (e) {}\n';

  // CAPTURE all readback values BEFORE addToMotionGraphicsTemplate.
  // That call invalidates property/effect/layer references just like
  // exportAsMotionGraphicsTemplate does at the comp level (verified bug from
  // Phase 1). Touching dropdownEffect.name or menuProp.value AFTER the
  // EG-add ends in "ReferenceError: Object is invalid".
  script += 'dbgStep = "snapshot-values";\n';
  script += 'var snapName = layer.name;\n';
  script += 'var snapIndex = layer.index;\n';
  script += 'var snapEffectName = dropdownEffect.name;\n';
  script += 'var snapEffectMatchName = dropdownEffect.matchName;\n';
  script += 'var snapSelectedIndex = menuProp.value;\n';
  script += 'var snapCompName = comp.name;\n';

  // Optionally expose to Essential Graphics panel.
  // After addToMotionGraphicsTemplate, the only safe operations are on `app`
  // and on freshly-relooked-up objects (comp by ID, layer by index, etc.).
  // We avoid touching the stored refs from here on.
  const exposeToEG = params.exposeToEssentialGraphics !== false;
  if (exposeToEG) {
    script += 'dbgStep = "addToMotionGraphicsTemplate";\n';
    script += 'var exposedOk = false;\n';
    script += 'var egCompId = comp.id;\n'; // remember comp ID to re-resolve after the call
    script += 'try {\n';
    script += '  exposedOk = menuProp.addToMotionGraphicsTemplate(comp);\n';
    script += '} catch (e) {}\n';
    if (params.egDisplayName) {
      // Re-resolve comp via its id (the prior `comp` ref is invalidated).
      script += 'try {\n';
      script += '  var compAfter = app.project.itemByID(egCompId);\n';
      script += '  if (compAfter && exposedOk) {\n';
      script += '    var n2 = compAfter.motionGraphicsTemplateControllerCount;\n';
      script += '    try { compAfter.setMotionGraphicsControllerName(n2, "' + escapeString(params.egDisplayName) + '"); } catch (e) {}\n';
      script += '  }\n';
      script += '} catch (e) {}\n';
    }
    // Read post-add controller count by re-resolving comp
    script += 'var egCountAfter = 0;\n';
    script += 'try {\n';
    script += '  var compFinal = app.project.itemByID(egCompId);\n';
    script += '  if (compFinal) egCountAfter = compFinal.motionGraphicsTemplateControllerCount;\n';
    script += '} catch (e) {}\n';
  } else {
    script += 'var exposedOk = false;\n';
    script += 'var egCountAfter = comp.motionGraphicsTemplateControllerCount;\n';
  }

  // Close the outer diagnostic try block
  script += '} catch (e) {\n';
  script += '  throw new Error("[add_mogrt_dropdown_control step:" + dbgStep + "] " + (e.message || e));\n';
  script += '}\n';

  script += 'var result = {};\n';
  script += 'result.success = true;\n';
  script += 'result.layerName = snapName;\n';
  script += 'result.layerIndex = snapIndex;\n';
  script += 'result.effectName = snapEffectName;\n';
  script += 'result.effectMatchName = snapEffectMatchName;\n';
  script += 'result.itemCount = ' + params.items.length + ';\n';
  script += 'result.selectedIndex = snapSelectedIndex;\n';
  script += 'result.exposedToEG = ' + (exposeToEG ? 'exposedOk' : 'false') + ';\n';
  script += 'result.egControllerCount = egCountAfter;\n';
  script += 'result;\n';

  return script;
}

/**
 * Shared scaffold for "single-property" Expression Controls (Slider/Color/
 * Checkbox). Unlike Dropdown, these don't use setPropertyParameters — adding
 * the effect via effects.addProperty(matchName) directly produces a usable
 * single-property effect, so refs stay valid through the lifecycle (except
 * addToMotionGraphicsTemplate which still invalidates the comp).
 *
 * Caller supplies:
 *   - effectMatchName: the AE matchName (e.g. "ADBE Slider Control")
 *   - propertyIndex: which property of the effect carries the value (1 for all
 *     Expression Controls so far)
 *   - valueLiteral: ES3 code that, when interpolated into the script, becomes
 *     the value passed to setValue() — e.g. "42" or "[1, 0, 0]" or "1"
 *   - propLabel: a short label used in result.propValue, e.g. "slider"
 */
function generateSinglePropertyExpressionControl(
  scriptParams: {
    compId?: number; compName?: string;
    layerIndex?: number; layerName?: string;
    effectName?: string;
    exposeToEssentialGraphics?: boolean;
    egDisplayName?: string;
  },
  effectMatchName: string,
  toolName: string,
  valueLiteral: string | null,
  propLabel: string
): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(scriptParams.compId, scriptParams.compName);
  script += generateLayerAccess('comp', scriptParams.layerIndex, scriptParams.layerName);

  script += 'var dbgStep = "add-effect";\n';
  script += 'try {\n';
  script += 'var effects = layer.property("ADBE Effect Parade");\n';
  script += 'if (!effects) throw new Error("Layer has no Effect Parade");\n';
  script += 'var fx = effects.addProperty("' + escapeString(effectMatchName) + '");\n';
  script += 'if (!fx) throw new Error("Failed to add ' + escapeString(effectMatchName) + ' — matchName wrong or AE too old?");\n';

  if (scriptParams.effectName) {
    script += 'dbgStep = "rename-effect";\n';
    script += 'try { fx.name = "' + escapeString(scriptParams.effectName) + '"; } catch (e) {}\n';
  }

  // Property #1 is the value
  script += 'dbgStep = "get-value-prop";\n';
  script += 'var valProp = fx.property(1);\n';
  script += 'if (!valProp) throw new Error("Effect first property not found");\n';

  if (valueLiteral !== null) {
    script += 'dbgStep = "setValue";\n';
    script += 'try { valProp.setValue(' + valueLiteral + '); } catch (e) {}\n';
  }

  // Snapshot before EG expose (which invalidates refs)
  script += 'dbgStep = "snapshot-values";\n';
  script += 'var snapName = layer.name;\n';
  script += 'var snapIndex = layer.index;\n';
  script += 'var snapEffectName = fx.name;\n';
  script += 'var snapEffectMatchName = fx.matchName;\n';
  script += 'var snapValue = null;\n';
  script += 'try { snapValue = valProp.value; } catch (e) {}\n';

  const exposeToEG = scriptParams.exposeToEssentialGraphics !== false;
  if (exposeToEG) {
    script += 'dbgStep = "addToMotionGraphicsTemplate";\n';
    script += 'var exposedOk = false;\n';
    script += 'var egCompId = comp.id;\n';
    script += 'try { exposedOk = valProp.addToMotionGraphicsTemplate(comp); } catch (e) {}\n';
    if (scriptParams.egDisplayName) {
      script += 'try {\n';
      script += '  var compAfter = app.project.itemByID(egCompId);\n';
      script += '  if (compAfter && exposedOk) {\n';
      script += '    var n2 = compAfter.motionGraphicsTemplateControllerCount;\n';
      script += '    try { compAfter.setMotionGraphicsControllerName(n2, "' + escapeString(scriptParams.egDisplayName) + '"); } catch (e) {}\n';
      script += '  }\n';
      script += '} catch (e) {}\n';
    }
    script += 'var egCountAfter = 0;\n';
    script += 'try {\n';
    script += '  var compFinal = app.project.itemByID(egCompId);\n';
    script += '  if (compFinal) egCountAfter = compFinal.motionGraphicsTemplateControllerCount;\n';
    script += '} catch (e) {}\n';
  } else {
    script += 'var exposedOk = false;\n';
    script += 'var egCountAfter = comp.motionGraphicsTemplateControllerCount;\n';
  }

  script += '} catch (e) {\n';
  script += '  throw new Error("[' + toolName + ' step:" + dbgStep + "] " + (e.message || e));\n';
  script += '}\n';

  script += 'var result = {};\n';
  script += 'result.success = true;\n';
  script += 'result.layerName = snapName;\n';
  script += 'result.layerIndex = snapIndex;\n';
  script += 'result.effectName = snapEffectName;\n';
  script += 'result.effectMatchName = snapEffectMatchName;\n';
  script += 'result["' + escapeString(propLabel) + 'Value"] = snapValue;\n';
  script += 'result.exposedToEG = ' + (exposeToEG ? 'exposedOk' : 'false') + ';\n';
  script += 'result.egControllerCount = egCountAfter;\n';
  script += 'result;\n';

  return script;
}

/**
 * Add a Slider Control to a layer. Slider value is a single number with
 * default AE-wide range -10000..10000. The MOGRT min/max range (the editable
 * range shown to the Premiere editor) must be set in AE's Essential Graphics
 * panel Edit Properties dialog — there is no ExtendScript API for it.
 */
export function generateAddMogrtSliderRange(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectName?: string;
  initialValue?: number;
  exposeToEssentialGraphics?: boolean;
  egDisplayName?: string;
}): string {
  const valueLiteral = params.initialValue !== undefined ? String(params.initialValue) : null;
  return generateSinglePropertyExpressionControl(
    params,
    'ADBE Slider Control',
    'add_mogrt_slider_range',
    valueLiteral,
    'slider'
  );
}

/**
 * Add a Color Control to a layer. Color value is an [r, g, b] array in 0..1
 * range (alpha is implied 1.0). AE will fall back to opaque color even if
 * a 4-element array is passed.
 */
export function generateAddMogrtColorPicker(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectName?: string;
  color?: { r: number; g: number; b: number };
  exposeToEssentialGraphics?: boolean;
  egDisplayName?: string;
}): string {
  let valueLiteral: string | null = null;
  if (params.color) {
    valueLiteral = '[' + params.color.r + ', ' + params.color.g + ', ' + params.color.b + ']';
  }
  return generateSinglePropertyExpressionControl(
    params,
    'ADBE Color Control',
    'add_mogrt_color_picker',
    valueLiteral,
    'color'
  );
}

/**
 * Add a Checkbox Control to a layer. Value is a number: 1 = checked, 0 =
 * unchecked. AE doesn't have a real boolean property type for expression
 * controls — the checkbox just toggles a 0/1 number.
 */
export function generateAddMogrtCheckbox(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectName?: string;
  checked?: boolean;
  exposeToEssentialGraphics?: boolean;
  egDisplayName?: string;
}): string {
  const valueLiteral = params.checked !== undefined ? (params.checked ? '1' : '0') : null;
  return generateSinglePropertyExpressionControl(
    params,
    'ADBE Checkbox Control',
    'add_mogrt_checkbox',
    valueLiteral,
    'checkbox'
  );
}

// ============================================================================
// PHASE 6 — group_mogrt_properties (6.12)
// ============================================================================
//
// Visual grouping in the EG panel has no ExtendScript API for creating group
// containers. What we CAN do reliably: rename EG controllers to share a common
// prefix ("GroupName — ControlName"), making them visually contiguous in the
// Premiere MOGRT editor once sorted.
//
// Strategy:
//  1. Build a map of current controller names by index
//  2. For each index matching a name in controllerNames[], rename it
//  3. Re-read after each rename (indices can shift if AE re-sorts internally)
//
// Known quirk (Phase 6 notes): setMotionGraphicsControllerName() is not 100%
// reliable when called many times in one script pass — AE sometimes ignores the
// call if the index is stale. We work around this by reading the full list fresh
// before each rename and using a name-lookup instead of a cached index.

export function generateGroupMogrtProperties(params: {
  compId?: number;
  compName?: string;
  groupName: string;
  controllerNames: string[];   // EG display names to rename under this group
  separator?: string;          // default " — "
}): string {
  if (!params.groupName) {
    return 'throw new Error("group_mogrt_properties: groupName is required");\n';
  }
  if (!params.controllerNames || params.controllerNames.length === 0) {
    return 'throw new Error("group_mogrt_properties: controllerNames[] must have at least 1 entry");\n';
  }

  const sep     = escapeString(params.separator || ' — ');
  const grpName = escapeString(params.groupName);
  const wantedArr = '[' + params.controllerNames.map(n => '"' + escapeString(n) + '"').join(', ') + ']';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    '',
    'var _sep     = "' + sep + '";',
    'var _grp     = "' + grpName + '";',
    'var _wanted  = ' + wantedArr + ';',
    'var _renamed = [];',
    'var _notFound = [];',
    '',
    '// For each target name, scan the controller list fresh (to avoid stale indices)',
    'for (var _wi = 0; _wi < _wanted.length; _wi++) {',
    '  var _target = _wanted[_wi];',
    '  var _found  = false;',
    '  var _total  = comp.motionGraphicsTemplateControllerCount;',
    '  for (var _ci = 1; _ci <= _total; _ci++) {',
    '    var _cur = comp.getMotionGraphicsTemplateControllerName(_ci);',
    '    if (_cur === _target) {',
    '      var _newName = _grp + _sep + _target;',
    '      try {',
    '        comp.setMotionGraphicsControllerName(_ci, _newName);',
    '        // Verify the rename took (quirk: sometimes silently ignored)',
    '        var _verify = comp.getMotionGraphicsTemplateControllerName(_ci);',
    '        _renamed.push({ from: _target, to: _newName, verified: (_verify === _newName) });',
    '      } catch (eR) {',
    '        _renamed.push({ from: _target, to: _newName, verified: false, err: (eR.message || String(eR)) });',
    '      }',
    '      _found = true;',
    '      break;',
    '    }',
    '  }',
    '  if (!_found) _notFound.push(_target);',
    '}',
    '',
    '// Build current state of all controllers',
    'var _allControllers = [];',
    'var _tot2 = comp.motionGraphicsTemplateControllerCount;',
    'for (var _ai = 1; _ai <= _tot2; _ai++) {',
    '  _allControllers.push({ index: _ai, name: comp.getMotionGraphicsTemplateControllerName(_ai) });',
    '}',
    '',
    'app.endSuppressDialogs(false);',
    '({ compName: comp.name, groupName: _grp, separator: _sep, renamed: _renamed, notFound: _notFound, totalControllers: _tot2, controllers: _allControllers });'
  ].join('\n');

  return script;
}

// ─── Phase 7 ─────────────────────────────────────────────────────────────────

/**
 * Sample a dense pixel grid on a layer to compute luminance histogram and
 * flag highlight clipping / shadow crushing. Uses sampleImage() — no PNG export
 * needed. Targets a specific layer (not the full composite).
 *
 * Returns a scope report: avgLuminance, clippedHighlights%, crushedShadows%,
 * histogram (10 buckets), and pass/fail based on thresholds.
 *
 * Sampling: gridSize×gridSize grid (default 32×32 = 1024 points).
 */
export function generateApplyColorScopesCheck(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  sampleTime?: number;         // comp time to sample (default = current time)
  gridSize?: number;           // samples per axis, default 32 (total = gridSize²)
  highlightThreshold?: number; // luma >= this = clipped, default 0.9
  shadowThreshold?: number;    // luma <= this = crushed, default 0.05
  clipWarnPercent?: number;    // fail if clipped% > this, default 2
  crushWarnPercent?: number;   // fail if crushed% > this, default 5
}): string {
  const gridSize     = params.gridSize          !== undefined ? params.gridSize          : 32;
  const highlightT   = params.highlightThreshold !== undefined ? params.highlightThreshold : 0.9;
  const shadowT      = params.shadowThreshold    !== undefined ? params.shadowThreshold    : 0.05;
  const clipWarnPct  = params.clipWarnPercent    !== undefined ? params.clipWarnPercent    : 2;
  const crushWarnPct = params.crushWarnPercent   !== undefined ? params.crushWarnPercent   : 5;

  const lines: string[] = [
    'app.beginSuppressDialogs();',
    'var _result = null;',
    'try {',
    generateProjectCheck(),
    generateCompAccess(params.compId, params.compName),
    generateLayerAccess('comp', params.layerIndex, params.layerName),

    'var _sampleT = ' + (params.sampleTime !== undefined ? params.sampleTime : 'comp.time') + ';',
    'var _cw = comp.width;',
    'var _ch = comp.height;',
    'var _gridN = ' + gridSize + ';',
    'var _stepX = _cw / (_gridN + 1);',
    'var _stepY = _ch / (_gridN + 1);',
    'var _hiThresh = ' + highlightT + ';',
    'var _shThresh = ' + shadowT + ';',

    'var _totalLum = 0;',
    'var _clippedN = 0;',
    'var _crushedN = 0;',
    'var _sampleCount = 0;',
    'var _hist = [0,0,0,0,0,0,0,0,0,0];',

    'for (var _xi = 1; _xi <= _gridN; _xi++) {',
    '  for (var _yi = 1; _yi <= _gridN; _yi++) {',
    '    try {',
    '      var _px = layer.sampleImage([Math.floor(_xi*_stepX), Math.floor(_yi*_stepY)], [0.5,0.5], true, _sampleT);',
    '      var _lum = 0.2126*_px[0] + 0.7152*_px[1] + 0.0722*_px[2];',
    '      _totalLum += _lum;',
    '      _sampleCount++;',
    '      if (_lum >= _hiThresh) _clippedN++;',
    '      if (_lum <= _shThresh) _crushedN++;',
    '      var _bucket = Math.min(9, Math.floor(_lum * 10));',
    '      _hist[_bucket]++;',
    '    } catch (e) {}',
    '  }',
    '}',

    'var _avgLum   = _sampleCount > 0 ? _totalLum / _sampleCount : 0;',
    'var _clipPct  = _sampleCount > 0 ? (_clippedN / _sampleCount) * 100 : 0;',
    'var _crushPct = _sampleCount > 0 ? (_crushedN / _sampleCount) * 100 : 0;',
    'var _clipFail  = _clipPct  > ' + clipWarnPct + ';',
    'var _crushFail = _crushPct > ' + crushWarnPct + ';',
    'var _pass = !_clipFail && !_crushFail;',

    'var _histPct = [];',
    'for (var _bi = 0; _bi < 10; _bi++) {',
    '  _histPct.push(_sampleCount > 0 ? Math.round(_hist[_bi] / _sampleCount * 1000) / 10 : 0);',
    '}',

    // Store result in _result so it survives the try..catch structure and is
    // the last expression after app.endSuppressDialogs(false).
    'var _result = ({',
    '  pass: _pass,',
    '  layerName: layer.name,',
    '  layerIndex: layer.index,',
    '  sampleTime: _sampleT,',
    '  sampleCount: _sampleCount,',
    '  avgLuminance: Math.round(_avgLum * 1000) / 1000,',
    '  clippedHighlights: { percent: Math.round(_clipPct * 10) / 10, threshold: _hiThresh, fail: _clipFail },',
    '  crushedShadows: { percent: Math.round(_crushPct * 10) / 10, threshold: _shThresh, fail: _crushFail },',
    '  histogramPct: _histPct,',
    '  histogramLabels: ["0-10%","10-20%","20-30%","30-40%","40-50%","50-60%","60-70%","70-80%","80-90%","90-100%"]',
    '});',

    '} catch (e) {',
    '  app.endSuppressDialogs(false);',
    '  throw e;',
    '}',
    'app.endSuppressDialogs(false);',
    '_result;'
  ];

  return lines.join('\n');
}

// ============================================================================
// 8.5 — audit_missing_fonts (Phase 8)
// ============================================================================
//
// Detecting "missing fonts" via AE scripting is version-dependent. AE 24.0+
// exposes app.fonts (a Fonts object); older versions do not. We do NOT assume
// the undocumented app.fonts.missingOrSubstitutedFonts property exists — we try
// it opportunistically as a fast path, then fall back to walking every text
// layer and comparing its requested font (TextDocument.font = postScriptName)
// against the installed-font list (app.fonts.allFonts). The report self-reports
// which method ran and whether the installed-font list was obtainable, so the
// caller never gets a silent false "all good".
// ============================================================================

export function generateAuditMissingFonts(): string {
  const lines: string[] = [
    'app.beginSuppressDialogs();',
    'var _result = null;',
    'try {',
    generateProjectCheck(),
    'var report = {',
    '  aeVersion: app.version,',
    '  method: null,',
    '  hasFontsObject: (typeof app.fonts !== "undefined" && app.fonts !== null),',
    '  haveInstalledFontList: false,',
    '  textLayersScanned: 0,',
    '  missingFonts: [],',
    '  fontsInUse: []',
    '};',
    // Fast path: app.fonts.missingOrSubstitutedFonts (may not exist on this version)
    'var _usedFast = false;',
    'if (report.hasFontsObject) {',
    '  try {',
    '    var _msf = app.fonts.missingOrSubstitutedFonts;',
    '    if (_msf && typeof _msf.length === "number") {',
    '      report.method = "app.fonts.missingOrSubstitutedFonts";',
    '      for (var _mi = 0; _mi < _msf.length; _mi++) {',
    '        var _f = _msf[_mi];',
    '        report.missingFonts.push({',
    '          postScriptName: (_f && _f.postScriptName !== undefined) ? _f.postScriptName : String(_f),',
    '          familyName: (_f && _f.familyName !== undefined) ? _f.familyName : "",',
    '          styleName: (_f && _f.styleName !== undefined) ? _f.styleName : ""',
    '        });',
    '      }',
    '      _usedFast = true;',
    '    }',
    '  } catch (_e1) {}',
    '}',
    // Build installed-font lookup (postScriptName -> true) when available
    'var _installed = {};',
    'if (report.hasFontsObject) {',
    '  try {',
    '    var _all = app.fonts.allFonts;',
    '    if (_all && _all.length) {',
    '      for (var _ai = 0; _ai < _all.length; _ai++) {',
    '        var _psn = _all[_ai].postScriptName;',
    '        if (_psn) { _installed[_psn] = true; }',
    '      }',
    '      report.haveInstalledFontList = true;',
    '    }',
    '  } catch (_e2) {}',
    '}',
    // Always walk text layers: report fonts-in-use + fallback missing detection
    'if (!_usedFast) { report.method = "textLayerScan"; }',
    'var _seenFont = {};',
    'for (var _pi = 1; _pi <= app.project.numItems; _pi++) {',
    '  var _it = app.project.item(_pi);',
    '  if (!(_it instanceof CompItem)) { continue; }',
    '  for (var _li = 1; _li <= _it.numLayers; _li++) {',
    '    var _lyr = _it.layer(_li);',
    '    var _srcText = null;',
    '    try { _srcText = _lyr.property("ADBE Text Properties").property("ADBE Text Document"); } catch (_eT) {}',
    '    if (!_srcText) { continue; }',
    '    report.textLayersScanned++;',
    '    var _td = null;',
    '    try { _td = _srcText.value; } catch (_eV) {}',
    '    if (!_td) { continue; }',
    '    var _fontName = null; var _fam = "";',
    '    try { _fontName = _td.font; } catch (_eF) {}',
    '    try { _fam = _td.fontFamily; } catch (_eFF) {}',
    '    if (!_fontName) { continue; }',
    '    if (!_seenFont[_fontName]) {',
    '      _seenFont[_fontName] = true;',
    '      report.fontsInUse.push({ font: _fontName, fontFamily: _fam });',
    '    }',
    '    if (!_usedFast && report.haveInstalledFontList && !_installed[_fontName]) {',
    '      report.missingFonts.push({ postScriptName: _fontName, familyName: _fam, comp: _it.name, layerIndex: _li, layerName: _lyr.name });',
    '    }',
    '  }',
    '}',
    'report.missingCount = report.missingFonts.length;',
    'report.fontsInUseCount = report.fontsInUse.length;',
    'report.pass = (report.missingCount === 0);',
    'if (!report.haveInstalledFontList && !_usedFast) {',
    '  report.warning = "Could not enumerate installed fonts (app.fonts unavailable on this AE version) — missing-font detection skipped; only fonts-in-use are reported.";',
    '}',
    '_result = report;',
    '} catch (e) {',
    '  app.endSuppressDialogs(false);',
    '  throw e;',
    '}',
    'app.endSuppressDialogs(false);',
    '_result;'
  ];
  return lines.join('\n');
}

// ============================================================================
// 8.6 — audit_missing_effects (Phase 8)
// ============================================================================
//
// AE has no documented effect.missing flag. The reliable signal is that an
// installed effect always exposes >=1 sub-property (at minimum Compositing
// Options), whereas an effect whose plugin is absent collapses to a stub with
// numProperties===0. We flag those as suspectMissing (clearly labelled as a
// heuristic) and separately list every non-Adobe (3rd-party) effect, since
// those are the ones that go missing when the project moves to another machine.
// ============================================================================

export function generateAuditMissingEffects(): string {
  const lines: string[] = [
    'app.beginSuppressDialogs();',
    'var _result = null;',
    'try {',
    generateProjectCheck(),
    'var report = {',
    '  aeVersion: app.version,',
    '  effectsScanned: 0,',
    '  layersWithEffects: 0,',
    '  suspectMissing: [],',
    '  thirdPartyEffects: []',
    '};',
    'for (var _pi = 1; _pi <= app.project.numItems; _pi++) {',
    '  var _it = app.project.item(_pi);',
    '  if (!(_it instanceof CompItem)) { continue; }',
    '  for (var _li = 1; _li <= _it.numLayers; _li++) {',
    '    var _lyr = _it.layer(_li);',
    '    var _fxGroup = null;',
    '    try { _fxGroup = _lyr.property("ADBE Effect Parade"); } catch (_eG) {}',
    '    if (!_fxGroup || _fxGroup.numProperties === 0) { continue; }',
    '    report.layersWithEffects++;',
    '    for (var _ei = 1; _ei <= _fxGroup.numProperties; _ei++) {',
    '      var _fx = _fxGroup.property(_ei);',
    '      report.effectsScanned++;',
    '      var _mn = ""; try { _mn = _fx.matchName; } catch (_eM) {}',
    '      var _nm = ""; try { _nm = _fx.name; } catch (_eN) {}',
    '      var _np = -1; try { _np = _fx.numProperties; } catch (_eP) {}',
    '      var _entry = { comp: _it.name, layerIndex: _li, layerName: _lyr.name, effectName: _nm, matchName: _mn, numProperties: _np };',
    '      if (_mn.indexOf("ADBE") !== 0 && _mn.indexOf("AE.ADBE") !== 0) { report.thirdPartyEffects.push(_entry); }',
    '      if (_np === 0) { report.suspectMissing.push(_entry); }',
    '    }',
    '  }',
    '}',
    'report.suspectMissingCount = report.suspectMissing.length;',
    'report.thirdPartyCount = report.thirdPartyEffects.length;',
    'report.pass = (report.suspectMissingCount === 0);',
    'report.note = "suspectMissing is heuristic (effect.numProperties===0). thirdPartyEffects lists non-Adobe plugins that may be missing on another machine — pre-render those layers before sharing the project or exporting MOGRT.";',
    '_result = report;',
    '} catch (e) {',
    '  app.endSuppressDialogs(false);',
    '  throw e;',
    '}',
    'app.endSuppressDialogs(false);',
    '_result;'
  ];
  return lines.join('\n');
}

// ============================================================================
// 8.7 — audit_project_health (Phase 8)
// ============================================================================
//
// One-pass pre-delivery health check that aggregates: missing footage, missing
// fonts, suspect/3rd-party effects, expression errors, and broken comps
// (zero fps / duration / size). Expression-error detection recursively walks
// each layer's property tree, bounded by maxPropertiesScanned to stay well
// under the 60s bridge timeout on large projects (expressionScanTruncated flags
// when the cap was hit).
// ============================================================================

export function generateAuditProjectHealth(params: {
  skipExpressionScan?: boolean;
  maxPropertiesScanned?: number;
}): string {
  const maxProps = params.maxPropertiesScanned !== undefined ? params.maxPropertiesScanned : 4000;
  const skipExpr = params.skipExpressionScan === true;

  const lines: string[] = [
    'app.beginSuppressDialogs();',
    'var _result = null;',
    'try {',
    generateProjectCheck(),
    'var _maxProps = ' + maxProps + ';',
    'var _propCount = 0;',
    'var _skipExpr = ' + (skipExpr ? 'true' : 'false') + ';',
    // Recursive expression-error walker (bounded by _maxProps)
    'function _walkExpr(grp, compName, layerName, out) {',
    '  if (_propCount >= _maxProps) { return; }',
    '  var _n = 0;',
    '  try { _n = grp.numProperties; } catch (e) { return; }',
    '  for (var _k = 1; _k <= _n; _k++) {',
    '    if (_propCount >= _maxProps) { return; }',
    '    var _p = null;',
    '    try { _p = grp.property(_k); } catch (e) { continue; }',
    '    if (!_p) { continue; }',
    '    _propCount++;',
    '    if (_p.propertyType === PropertyType.PROPERTY) {',
    '      try {',
    '        if (_p.canSetExpression && _p.expressionEnabled && _p.expressionError && _p.expressionError !== "") {',
    '          out.push({ comp: compName, layer: layerName, property: _p.name, error: _p.expressionError });',
    '        }',
    '      } catch (e) {}',
    '    } else {',
    '      _walkExpr(_p, compName, layerName, out);',
    '    }',
    '  }',
    '}',
    'var report = {',
    '  aeVersion: app.version,',
    '  projectName: (app.project.file ? app.project.file.name : "Untitled"),',
    '  numItems: app.project.numItems,',
    '  missingFootage: [],',
    '  missingFonts: [],',
    '  suspectMissingEffects: [],',
    '  thirdPartyEffects: [],',
    '  expressionErrors: [],',
    '  problemComps: []',
    '};',
    // Missing-font detection: prefer the authoritative app.fonts.missingOrSubstitutedFonts
    // (AE 24+). The installed-list (allFonts) comparison is only a last-resort fallback for
    // very old AE versions — it produces false positives for Adobe Fonts whose document
    // postScriptName does not exactly match the allFonts entry (e.g. MyriadPro-Regular),
    // which is why we must not use it when the authoritative API is present.
    'var _missSet = {}; var _haveMissApi = false; var _installed = {}; var _haveFonts = false;',
    'if (typeof app.fonts !== "undefined" && app.fonts !== null) {',
    '  try {',
    '    var _msf = app.fonts.missingOrSubstitutedFonts;',
    '    if (_msf && typeof _msf.length === "number") {',
    '      _haveMissApi = true;',
    '      for (var _mi = 0; _mi < _msf.length; _mi++) { var _mf = _msf[_mi]; var _mpsn = (_mf && _mf.postScriptName !== undefined) ? _mf.postScriptName : String(_mf); if (_mpsn) { _missSet[_mpsn] = true; } }',
    '    }',
    '  } catch (e) {}',
    '  if (!_haveMissApi) {',
    '    try {',
    '      var _all = app.fonts.allFonts;',
    '      if (_all && _all.length) { for (var _ai = 0; _ai < _all.length; _ai++) { var _psn = _all[_ai].postScriptName; if (_psn) { _installed[_psn] = true; } } _haveFonts = true; }',
    '    } catch (e2) {}',
    '  }',
    '}',
    'report.fontMethod = _haveMissApi ? "app.fonts.missingOrSubstitutedFonts" : (_haveFonts ? "installed-list-heuristic" : "unavailable");',
    'report.haveInstalledFontList = _haveFonts;',
    'var _seenMissFont = {};',
    // Single project walk
    'for (var _pi = 1; _pi <= app.project.numItems; _pi++) {',
    '  var _it = app.project.item(_pi);',
    '  if (_it instanceof FootageItem) {',
    '    if (_it.footageMissing) {',
    '      var _ftg = { id: _it.id, name: _it.name };',
    '      if (_it.file) { _ftg.path = _it.file.fsName; }',
    '      report.missingFootage.push(_ftg);',
    '    }',
    '    continue;',
    '  }',
    '  if (!(_it instanceof CompItem)) { continue; }',
    '  if (_it.frameRate <= 0 || _it.duration <= 0 || _it.width <= 0 || _it.height <= 0) {',
    '    report.problemComps.push({ name: _it.name, frameRate: _it.frameRate, duration: _it.duration, width: _it.width, height: _it.height });',
    '  }',
    '  for (var _li = 1; _li <= _it.numLayers; _li++) {',
    '    var _lyr = _it.layer(_li);',
    // Fonts
    '    var _srcText = null;',
    '    try { _srcText = _lyr.property("ADBE Text Properties").property("ADBE Text Document"); } catch (eT) {}',
    '    if (_srcText) {',
    '      var _td = null; try { _td = _srcText.value; } catch (eV) {}',
    '      if (_td) {',
    '        var _fn = null; try { _fn = _td.font; } catch (eF) {}',
    '        if (_fn) {',
    '          var _isMiss = false;',
    '          if (_haveMissApi) { _isMiss = (_missSet[_fn] === true); }',
    '          else if (_haveFonts) { _isMiss = !_installed[_fn]; }',
    '          var _key = _fn + "|" + _it.name + "|" + _li;',
    '          if (_isMiss && !_seenMissFont[_key]) {',
    '            _seenMissFont[_key] = true;',
    '            report.missingFonts.push({ postScriptName: _fn, comp: _it.name, layerIndex: _li, layerName: _lyr.name });',
    '          }',
    '        }',
    '      }',
    '    }',
    // Effects
    '    var _fxGroup = null;',
    '    try { _fxGroup = _lyr.property("ADBE Effect Parade"); } catch (eG) {}',
    '    if (_fxGroup && _fxGroup.numProperties > 0) {',
    '      for (var _ei = 1; _ei <= _fxGroup.numProperties; _ei++) {',
    '        var _fx = _fxGroup.property(_ei);',
    '        var _mn = ""; try { _mn = _fx.matchName; } catch (eM) {}',
    '        var _nm = ""; try { _nm = _fx.name; } catch (eNm) {}',
    '        var _np = -1; try { _np = _fx.numProperties; } catch (eP) {}',
    '        if (_mn.indexOf("ADBE") !== 0 && _mn.indexOf("AE.ADBE") !== 0) { report.thirdPartyEffects.push({ comp: _it.name, layerIndex: _li, effectName: _nm, matchName: _mn }); }',
    '        if (_np === 0) { report.suspectMissingEffects.push({ comp: _it.name, layerIndex: _li, effectName: _nm, matchName: _mn }); }',
    '      }',
    '    }',
    // Expressions
    '    if (!_skipExpr && _propCount < _maxProps) { _walkExpr(_lyr, _it.name, _lyr.name, report.expressionErrors); }',
    '  }',
    '}',
    'report.expressionScanTruncated = (!_skipExpr && _propCount >= _maxProps);',
    'report.propertiesScanned = _propCount;',
    'report.counts = {',
    '  missingFootage: report.missingFootage.length,',
    '  missingFonts: report.missingFonts.length,',
    '  suspectMissingEffects: report.suspectMissingEffects.length,',
    '  thirdPartyEffects: report.thirdPartyEffects.length,',
    '  expressionErrors: report.expressionErrors.length,',
    '  problemComps: report.problemComps.length',
    '};',
    'var _errCount = report.counts.missingFootage + report.counts.missingFonts + report.counts.suspectMissingEffects + report.counts.expressionErrors + report.counts.problemComps;',
    'report.errorTotal = _errCount;',
    'report.warningTotal = report.counts.thirdPartyEffects;',
    'report.pass = (_errCount === 0);',
    'report.deliveryReady = (_errCount === 0);',
    '_result = report;',
    '} catch (e) {',
    '  app.endSuppressDialogs(false);',
    '  throw e;',
    '}',
    'app.endSuppressDialogs(false);',
    '_result;'
  ];
  return lines.join('\n');
}
