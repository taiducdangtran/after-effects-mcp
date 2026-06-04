/**
 * Validation generators — QC scopes + Audit (tách từ validationGenerators.ts, Phase 9 cleanup)
 *
 * apply_color_scopes_check (Phase 7), audit_missing_fonts / audit_missing_effects /
 * audit_project_health (Phase 8). ES3-compatible. Barrel gốc: ./validationGenerators.ts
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
