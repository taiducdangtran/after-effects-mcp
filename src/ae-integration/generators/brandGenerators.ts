/**
 * Brand-kit + Premiere-aware generators (Phase 3 of TGLT pipeline).
 *
 *   3.2 apply_brand_kit_tglt           — set fonts on text layers + fill on shapes
 *   3.3 match_premiere_sequence_settings — set comp w/h/fps/PAR from a Premiere seq
 *   3.4 set_default_font_tglt           — probe which brand fonts are actually installed
 *
 * All scripts ES3-compatible; no undo-group wrapping (host.jsx wraps eval).
 * The MCP tool wrappers live in stdio-server.ts and use localHandler to load
 * the brand kit before calling these generators.
 */

import { escapeString, generateProjectCheck, generateCompAccess } from './helpers.js';

// ============================================================================
// 3.4 — probe fonts
// ============================================================================
//
// AE's text-document round-trip (set then read) is UNRELIABLE for missing-font
// detection: setting a random string like "NonexistentFontXYZ" stores the string
// verbatim and reads back identical — false positive. A "Be Vietnam Pro" (display
// name, not PostScript) DOES silently substitute, but that's the only signal.
//
// Instead we enumerate app.fonts.allFonts — an Array<Array<FontObject>> where
// `String(fontObj)` coerces to the PostScript name. Build a name set once, then
// check each wanted name. AE 2024+ exposes app.fonts; this generator throws on
// older builds.

export function generateProbeFonts(params: { fonts: string[] }): string {
  const fontsArr =
    '[' + (params.fonts || []).map(f => '"' + escapeString(f) + '"').join(', ') + ']';

  return [
    'app.beginSuppressDialogs();',
    'if (!("fonts" in app)) {',
    '  throw new Error("app.fonts not available — this AE build is older than 2024. Cannot reliably detect missing fonts.");',
    '}',
    '',
    '// Build a set of MISSING/SUBSTITUTED PostScript names. AE keeps every font',
    '// ever referenced by ANY open project in app.fonts.allFonts (so a missing',
    '// "NonexistentFontXYZ" still shows up there) — so allFonts membership alone',
    '// is NOT enough to prove the font is installed. The authoritative signal is',
    '// app.fonts.missingOrSubstitutedFonts: a font in there is being faked.',
    'var missingSet = {};',
    'try {',
    '  var missList = app.fonts.missingOrSubstitutedFonts;',
    '  for (var mi = 0; mi < missList.length; mi++) missingSet[String(missList[mi])] = true;',
    '} catch (eM) {}',
    '',
    'var fonts = ' + fontsArr + ';',
    'var results = [];',
    'for (var k = 0; k < fonts.length; k++) {',
    '  var wanted = fonts[k];',
    '  var matches = null;',
    '  try { matches = app.fonts.getFontsByPostScriptName(wanted); } catch (eG) { matches = null; }',
    '  var matchLen = matches ? matches.length : 0;',
    '  var inMissing = !!missingSet[wanted];',
    '  // 3 outcomes:',
    '  //   matchLen===0                       → not even known to AE (never referenced)',
    '  //   matchLen>0 && !inMissing           → installed, no substitution',
    '  //   matchLen>0 &&  inMissing           → referenced but substituted (treat as missing)',
    '  var available = (matchLen > 0) && !inMissing;',
    '  var status = (matchLen === 0) ? "not_installed"',
    '             : (inMissing ? "substituted" : "installed");',
    '  results.push({ postScriptName: wanted, available: available, status: status });',
    '}',
    '',
    'var availCount = 0;',
    'for (var n = 0; n < results.length; n++) if (results[n].available) availCount++;',
    'app.endSuppressDialogs(false);',
    '({ probed: results.length, available: availCount, missing: results.length - availCount, fonts: results });'
  ].join('\n');
}

// ============================================================================
// 3.2 — apply brand kit
// ============================================================================
//
// Replace text-layer fonts with the brand kit heading/body font and snap
// shape-layer fill colours to the brand primary. We do NOT try to match
// existing colours by distance — TGLT comps are built fresh by the pipeline,
// so a blanket overwrite is what's wanted. Scope narrows to "fonts" or
// "colors" if the user only wants one slice.
//
// Heuristic for which font goes where:
//   - Text layer with fontSize >= 36 → headingFont (a Name/Title in TGLT comps)
//   - Otherwise                      → bodyFont (subtitle/caption)
// This matches the production-flow lower-third in Phase 1 (Name 56pt → SVN-Gilroy,
// Subtitle 28pt → BeVietnamPro-Regular).

export function generateApplyBrandKit(params: {
  compId?: number;
  compName?: string;
  headingFont: string;
  bodyFont: string;
  primaryColor: [number, number, number]; // rgb 0..1
  scope: 'fonts' | 'colors' | 'all';
  headingMinSize?: number; // default 36
}): string {
  const headingFont = escapeString(params.headingFont);
  const bodyFont = escapeString(params.bodyFont);
  const pr = params.primaryColor;
  const primaryArr = '[' + pr[0] + ', ' + pr[1] + ', ' + pr[2] + ', 1]';
  const scope = params.scope || 'all';
  const minSize = params.headingMinSize || 36;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'var changes = [];',
    'var doColors = (' + JSON.stringify(scope) + ' === "all" || ' + JSON.stringify(scope) + ' === "colors");',
    'var doFonts  = (' + JSON.stringify(scope) + ' === "all" || ' + JSON.stringify(scope) + ' === "fonts");',
    'var headingMin = ' + minSize + ';',
    'var headingFont = "' + headingFont + '";',
    'var bodyFont    = "' + bodyFont + '";',
    'var primaryRGB  = ' + primaryArr + ';',
    '',
    'for (var li = 1; li <= comp.numLayers; li++) {',
    '  var layer = comp.layer(li);',
    '',
    '  // Text layer → set font based on size heuristic',
    '  if (doFonts && layer.matchName === "ADBE Text Layer") {',
    '    var docProp = layer.property("ADBE Text Properties").property("ADBE Text Document");',
    '    var doc = docProp.value;',
    '    var prev = doc.font;',
    '    var wanted = (doc.fontSize >= headingMin) ? headingFont : bodyFont;',
    '    if (prev !== wanted) {',
    '      try { doc.font = wanted; docProp.setValue(doc); } catch (eF) {}',
    '      var actualAfter = docProp.value.font;',
    '      changes.push({ layer: layer.name, kind: "font", from: prev, to: wanted, actualAfter: actualAfter, fontApplied: (actualAfter === wanted) });',
    '    }',
    '  }',
    '',
    '  // Shape layer → snap first fill colour to primary',
    '  if (doColors && layer.matchName === "ADBE Vector Layer") {',
    '    try {',
    '      var rootGroup = layer.property("ADBE Root Vectors Group");',
    '      var firstGroup = rootGroup && rootGroup.numProperties > 0 ? rootGroup.property(1) : null;',
    '      var inner = firstGroup ? firstGroup.property("ADBE Vectors Group") : null;',
    '      if (inner) {',
    '        for (var ii = 1; ii <= inner.numProperties; ii++) {',
    '          var sub = inner.property(ii);',
    '          if (sub && sub.matchName === "ADBE Vector Graphic - Fill") {',
    '            var fc = sub.property("ADBE Vector Fill Color");',
    '            if (fc) {',
    '              var prevCol = fc.value;',
    '              fc.setValue(primaryRGB);',
    '              changes.push({ layer: layer.name, kind: "color", from: prevCol, to: primaryRGB });',
    '            }',
    '            break;',
    '          }',
    '        }',
    '      }',
    '    } catch (eS) {}',
    '  }',
    '}',
    '',
    'app.endSuppressDialogs(false);',
    '({ compName: comp.name, scope: ' + JSON.stringify(scope) + ', changeCount: changes.length, changes: changes });'
  ].join('\n');

  return script;
}

// ============================================================================
// 3.3 — match Premiere sequence settings
// ============================================================================
//
// The CompItem properties we can set scripting-side are width, height, frameRate,
// pixelAspect, duration. The orchestrator (Claude) fetches the sequence settings
// from premiere-pro-mcp and passes the values in — this generator does the AE-side
// mutation only, no cross-MCP IPC.

// ============================================================================
// 6.16 — set_vietnamese_font_safe
// ============================================================================
//
// Scan all text layers in a comp. For each layer, check if the current font:
//   (a) is in app.fonts.missingOrSubstitutedFonts → definitely broken, replace
//   (b) is in the caller-supplied unsafeList → replace regardless of install status
// Leave other fonts untouched (editor's deliberate choice).
//
// Default safe fallback: BeVietnamPro-Regular (body) and SVN-Gilroy (heading ≥ headingMinSize).
// Both verified installed in Phase 3 TGLT smoke tests.

export function generateSetVietnameseFontSafe(params: {
  compId?: number;
  compName?: string;
  safeBodyFont?: string;       // default "BeVietnamPro-Regular"
  safeHeadingFont?: string;    // default "SVN-Gilroy"
  headingMinSize?: number;     // default 36
  unsafeList?: string[];       // additional fonts to forcibly replace (PostScript names)
  dryRun?: boolean;
}): string {
  const safeBody    = escapeString(params.safeBodyFont    || 'BeVietnamPro-Regular');
  const safeHeading = escapeString(params.safeHeadingFont || 'SVN-Gilroy');
  const minSize     = params.headingMinSize !== undefined ? params.headingMinSize : 36;
  const dryRun      = params.dryRun ? 'true' : 'false';
  const extraUnsafe = (params.unsafeList || []).map(f => '"' + escapeString(f) + '"').join(', ');

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'if (!("fonts" in app)) {',
    '  throw new Error("app.fonts not available — AE build older than 2024. Cannot detect missing fonts.");',
    '}',
    '',
    'var missingSet = {};',
    'try {',
    '  var _ml = app.fonts.missingOrSubstitutedFonts;',
    '  for (var _mi = 0; _mi < _ml.length; _mi++) missingSet[String(_ml[_mi])] = true;',
    '} catch (eM) {}',
    '',
    'var extraUnsafe = [' + extraUnsafe + '];',
    'var extraSet = {};',
    'for (var _ei = 0; _ei < extraUnsafe.length; _ei++) extraSet[extraUnsafe[_ei]] = true;',
    '',
    'var safeBody    = "' + safeBody + '";',
    'var safeHeading = "' + safeHeading + '";',
    'var headingMin  = ' + minSize + ';',
    'var doDryRun    = ' + dryRun + ';',
    '',
    'var scanned = [], replaced = [], skipped = [], errors = [];',
    '',
    'for (var li = 1; li <= comp.numLayers; li++) {',
    '  var _layer = comp.layer(li);',
    '  if (_layer.matchName !== "ADBE Text Layer") continue;',
    '  var _docProp = null;',
    '  try { _docProp = _layer.property("ADBE Text Properties").property("ADBE Text Document"); } catch (e) {}',
    '  if (!_docProp) { errors.push({ layer: _layer.name, err: "ADBE Text Document not found" }); continue; }',
    '',
    '  var _doc = null;',
    '  try { _doc = _docProp.value; } catch (e) { errors.push({ layer: _layer.name, err: "getValue failed" }); continue; }',
    '',
    '  var _curFont = _doc.font;',
    '  var _needsReplace = missingSet[_curFont] || extraSet[_curFont];',
    '  scanned.push({ layer: _layer.name, font: _curFont, missing: !!missingSet[_curFont], inExtraList: !!extraSet[_curFont] });',
    '',
    '  if (!_needsReplace) { skipped.push(_layer.name); continue; }',
    '',
    '  var _targetFont = (_doc.fontSize >= headingMin) ? safeHeading : safeBody;',
    '',
    '  if (doDryRun) {',
    '    replaced.push({ layer: _layer.name, from: _curFont, to: _targetFont, dryRun: true });',
    '    continue;',
    '  }',
    '',
    '  try {',
    '    _doc.font = _targetFont;',
    '    _docProp.setValue(_doc);',
    '    var _afterFont = _docProp.value.font;',
    '    replaced.push({ layer: _layer.name, from: _curFont, to: _targetFont, actual: _afterFont, ok: (_afterFont === _targetFont) });',
    '  } catch (eR) {',
    '    errors.push({ layer: _layer.name, err: "setValue failed: " + (eR.message || eR) });',
    '  }',
    '}',
    '',
    'app.endSuppressDialogs(false);',
    '({ compName: comp.name, layersScanned: scanned.length, replacedCount: replaced.length, replaced: replaced, skipped: skipped, errors: errors, scanned: scanned });'
  ].join('\n');

  return script;
}

export function generateMatchSequenceSettings(params: {
  compId?: number;
  compName?: string;
  width: number;
  height: number;
  frameRate: number;
  pixelAspectRatio?: number; // default 1.0
  duration?: number;         // seconds; default = keep current
}): string {
  const par = params.pixelAspectRatio != null ? params.pixelAspectRatio : 1.0;
  const setDuration = params.duration != null ? 'true' : 'false';
  const duration = params.duration != null ? params.duration : 0;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Epsilon tolerance for fps/PAR/duration comparison: AE stores frameRate as
  // float32 (59.94 round-trips as 59.9400024...) and duration snaps to frame
  // boundaries (2.0 s at 59.94 → 2.002 s = 120 frames). Strict equality on a
  // float that the engine just rounded is misleading; report "match" if the
  // user-passed value is within one frame of the actual.
  script += [
    '',
    'app.beginSuppressDialogs();',
    'var before = { width: comp.width, height: comp.height, frameRate: comp.frameRate, pixelAspect: comp.pixelAspect, duration: comp.duration };',
    'comp.width = ' + Math.round(params.width) + ';',
    'comp.height = ' + Math.round(params.height) + ';',
    'comp.frameRate = ' + params.frameRate + ';',
    'comp.pixelAspect = ' + par + ';',
    'if (' + setDuration + ') { comp.duration = ' + duration + '; }',
    'var after  = { width: comp.width, height: comp.height, frameRate: comp.frameRate, pixelAspect: comp.pixelAspect, duration: comp.duration };',
    '',
    'var widthOK  = (after.width  === ' + Math.round(params.width) + ');',
    'var heightOK = (after.height === ' + Math.round(params.height) + ');',
    'var fpsOK    = Math.abs(after.frameRate  - ' + params.frameRate + ') < 0.01;',
    'var parOK    = Math.abs(after.pixelAspect - ' + par + ') < 0.001;',
    '// duration: tolerate snap to nearest whole frame at the new frameRate',
    'var durTol   = (1 / after.frameRate) + 0.001;',
    'var durOK    = ' + setDuration + ' ? Math.abs(after.duration - ' + duration + ') < durTol : true;',
    '',
    'app.endSuppressDialogs(false);',
    '({ compName: comp.name, before: before, after: after,',
    '   allMatch: widthOK && heightOK && fpsOK && parOK && durOK,',
    '   match: { width: widthOK, height: heightOK, frameRate: fpsOK, pixelAspect: parOK, duration: durOK } });'
  ].join('\n');

  return script;
}
