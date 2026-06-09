/**
 * Project-related Script Generators
 *
 * Generates ES3-compatible ExtendScript for project operations.
 */

import {
  escapeString,
  generateProjectCheck,
  wrapInUndoGroup,
  generateResultObject
} from './helpers.js';

/**
 * Generate script to create a new project
 */
export function generateCreateProject(params: { name?: string }): string {
  let script = '';
  script += 'if (app.project) {\n';
  script += '  app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);\n';
  script += '}\n';
  script += 'app.newProject();\n';

  if (params.name) {
    script += 'var projectName = "' + escapeString(params.name) + '";\n';
  }

  script += generateResultObject({
    success: 'true',
    message: '"New project created"'
  });

  return script;
}

/**
 * Generate script to open an existing project
 */
export function generateOpenProject(params: { path: string }): string {
  let script = '';
  script += 'var projectFile = new File("' + escapeString(params.path) + '");\n';
  script += 'if (!projectFile.exists) {\n';
  script += '  throw new Error("Project file not found: ' + escapeString(params.path) + '");\n';
  script += '}\n';
  script += 'var opened = app.open(projectFile);\n';
  script += 'if (!opened) {\n';
  script += '  throw new Error("Failed to open project");\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    name: 'app.project.file ? app.project.file.name : "Untitled"',
    path: 'app.project.file ? app.project.file.fsName : ""'
  });

  return script;
}

/**
 * Generate script to save current project
 */
export function generateSaveProject(params: { path?: string }): string {
  let script = '';
  script += generateProjectCheck();

  if (params.path) {
    script += 'var saveFile = new File("' + escapeString(params.path) + '");\n';
    script += 'var saveDir = saveFile.parent;\n';
    script += 'if (saveDir && !saveDir.exists) { saveDir.create(); }\n';
    script += 'app.project.save(saveFile);\n';
  } else {
    script += 'if (app.project.file) {\n';
    script += '  app.project.save();\n';
    script += '} else {\n';
    // Auto-generate a path so the first save on an Untitled project doesn't throw.
    // Uses ~/Documents/ae-mcp-output/<timestamp>.aep as fallback.
    script += '  var _ts = new Date();\n';
    script += '  var _stamp = _ts.getFullYear() + "" + ("0"+((_ts.getMonth()+1))).slice(-2) + "" + ("0"+_ts.getDate()).slice(-2) + "_" + ("0"+_ts.getHours()).slice(-2) + ("0"+_ts.getMinutes()).slice(-2) + ("0"+_ts.getSeconds()).slice(-2);\n';
    script += '  var _dir = new Folder(Folder.myDocuments.fsName + "/ae-mcp-output");\n';
    script += '  if (!_dir.exists) { _dir.create(); }\n';
    script += '  var _fallback = new File(_dir.fsName + "/Untitled_" + _stamp + ".aep");\n';
    script += '  app.project.save(_fallback);\n';
    script += '}\n';
  }

  script += generateResultObject({
    success: 'true',
    path: 'app.project.file ? app.project.file.fsName : ""'
  });

  return script;
}

/**
 * Generate script to close current project.
 *
 * Bug #10 guard: `save:true` on an Untitled project triggers AE's native
 * Save-As file picker. `app.beginSuppressDialogs()` does NOT suppress
 * native file pickers (Adobe quirk), so the CEP polling thread hangs
 * until someone dismisses the dialog by hand. Same class as bug #1
 * (save_project no-path on Untitled) and bug #11 (apply_lut standalone).
 * Throw early with the same actionable message as save_project.
 */
export function generateCloseProject(params: { save?: boolean }): string {
  let script = '';
  script += generateProjectCheck();

  if (params.save) {
    script += 'if (!app.project.file) {\n';
    script += '  throw new Error("Cannot save Untitled project on close — call save_project with explicit path first");\n';
    script += '}\n';
    script += 'app.project.close(CloseOptions.SAVE_CHANGES);\n';
  } else {
    script += 'app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);\n';
  }

  script += generateResultObject({
    success: 'true',
    message: '"Project closed"'
  });

  return script;
}

/**
 * Generate script to get project info
 */
export function generateGetProjectInfo(): string {
  let script = '';
  script += generateProjectCheck();

  script += 'var projectInfo = {\n';
  script += '  name: app.project.file ? app.project.file.name : "Untitled",\n';
  script += '  path: app.project.file ? app.project.file.fsName : "",\n';
  script += '  numItems: app.project.numItems,\n';
  script += '  bitsPerChannel: app.project.bitsPerChannel,\n';
  script += '  timeDisplayType: app.project.timeDisplayType,\n';
  script += '  gpuAccelType: app.project.gpuAccelType ? app.project.gpuAccelType.toString() : "Unknown"\n';
  script += '};\n';

  // Count compositions
  script += 'var compCount = 0;\n';
  script += 'var footageCount = 0;\n';
  script += 'var folderCount = 0;\n';
  script += 'for (var i = 1; i <= app.project.numItems; i++) {\n';
  script += '  var item = app.project.item(i);\n';
  script += '  if (item instanceof CompItem) compCount++;\n';
  script += '  else if (item instanceof FootageItem) footageCount++;\n';
  script += '  else if (item instanceof FolderItem) folderCount++;\n';
  script += '}\n';
  script += 'projectInfo.compositions = compCount;\n';
  script += 'projectInfo.footageItems = footageCount;\n';
  script += 'projectInfo.folders = folderCount;\n';

  script += 'projectInfo;\n';

  return script;
}

/**
 * Generate script to import footage
 */
export function generateImportFootage(params: {
  path: string;
  name?: string;
  sequence?: boolean;
  forceAlphabetical?: boolean;
}): string {
  let script = '';
  script += generateProjectCheck();

  script += 'var importFile = new File("' + escapeString(params.path) + '");\n';
  script += 'if (!importFile.exists) {\n';
  script += '  throw new Error("File not found: ' + escapeString(params.path) + '");\n';
  script += '}\n';

  script += 'var importOptions = new ImportOptions(importFile);\n';

  if (params.sequence) {
    script += 'importOptions.sequence = true;\n';
    if (params.forceAlphabetical) {
      script += 'importOptions.forceAlphabetical = true;\n';
    }
  }

  script += 'var imported = app.project.importFile(importOptions);\n';

  if (params.name) {
    script += 'imported.name = "' + escapeString(params.name) + '";\n';
  }

  script += generateResultObject({
    id: 'imported.id',
    name: 'imported.name',
    width: 'imported.width || 0',
    height: 'imported.height || 0',
    duration: 'imported.duration || 0',
    frameRate: 'imported.frameRate || 0'
  });

  return wrapInUndoGroup(script, 'Import Footage');
}

/**
 * Generate script to list all project items
 */
export function generateListProjectItems(params: { type?: string }): string {
  let script = '';
  script += generateProjectCheck();

  script += 'var items = [];\n';
  script += 'for (var i = 1; i <= app.project.numItems; i++) {\n';
  script += '  var item = app.project.item(i);\n';
  script += '  var itemType = "unknown";\n';
  script += '  if (item instanceof CompItem) itemType = "composition";\n';
  script += '  else if (item instanceof FootageItem) itemType = "footage";\n';
  script += '  else if (item instanceof FolderItem) itemType = "folder";\n';

  if (params.type) {
    script += '  if (itemType !== "' + escapeString(params.type) + '") continue;\n';
  }

  script += '  var itemInfo = {\n';
  script += '    id: item.id,\n';
  script += '    name: item.name,\n';
  script += '    type: itemType,\n';
  script += '    parentFolder: item.parentFolder ? item.parentFolder.name : null\n';
  script += '  };\n';
  script += '  if (item instanceof CompItem || item instanceof FootageItem) {\n';
  script += '    itemInfo.width = item.width;\n';
  script += '    itemInfo.height = item.height;\n';
  script += '    itemInfo.duration = item.duration;\n';
  script += '  }\n';
  script += '  items.push(itemInfo);\n';
  script += '}\n';
  script += 'items;\n';

  return script;
}

// ============================================================================
// PHASE 6 — import_premiere_sequence (6.14)
// ============================================================================
//
// Import a .prproj file into the current AE project. AE can import Premiere Pro
// project files — sequences appear as CompItems in the project panel.
//
// Behaviour with beginSuppressDialogs:
//   AE shows a "Choose Sequences" dialog when importing .prproj. When dialogs
//   are suppressed, AE silently imports the FIRST sequence (or all, depending on
//   AE version). The tool snapshots item IDs before/after to detect what was added.
//
// folderName: after import, moves new items into a named folder (creates if absent).
// sequenceName: partial-match filter to identify the target composition name.

export function generateImportPremiereSequence(params: {
  path: string;
  sequenceName?: string;
  folderName?: string;
}): string {
  const seqFilter  = params.sequenceName ? '"' + escapeString(params.sequenceName) + '"' : 'null';
  const folderName = params.folderName   ? '"' + escapeString(params.folderName)   + '"' : 'null';

  let script = '';
  script += generateProjectCheck();

  script += [
    'app.beginSuppressDialogs();',
    '',
    'var _ppPath = "' + escapeString(params.path) + '";',
    'var _ppFile = new File(_ppPath);',
    'if (!_ppFile.exists) {',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("File not found: " + _ppPath);',
    '}',
    '',
    '// Snapshot existing item IDs before import',
    'var _beforeIds = {};',
    'for (var _bi = 1; _bi <= app.project.numItems; _bi++) {',
    '  _beforeIds[app.project.item(_bi).id] = true;',
    '}',
    '',
    'var _importOpts = new ImportOptions(_ppFile);',
    '// A .prproj defaults to ImportAsType.FOOTAGE — AE brings the picked sequence',
    '// in as ONE merged footage clip named "sequence/file.prproj" (same shape as a',
    '// flattened .psd/.ai layer). Force COMP so each selected sequence imports as an',
    '// editable composition (with its layers) instead. Guarded: canImportAs first.',
    'try { if (_importOpts.canImportAs(ImportAsType.COMP)) { _importOpts.importAs = ImportAsType.COMP; } } catch (eCfg) {}',
    'try {',
    '  app.project.importFile(_importOpts);',
    '} catch (eImp) {',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("Import failed: " + (eImp.message || String(eImp)));',
    '}',
    '',
    '// Find destination folder (create if needed)',
    'var _destFolder = null;',
    'if (' + folderName + ') {',
    '  for (var _fi = 1; _fi <= app.project.numItems; _fi++) {',
    '    var _fChk = app.project.item(_fi);',
    '    if (_fChk instanceof FolderItem && _fChk.name === ' + folderName + ') { _destFolder = _fChk; break; }',
    '  }',
    '  if (!_destFolder) _destFolder = app.project.items.addFolder(' + folderName + ');',
    '}',
    '',
    '// Collect new items; move to folder if requested',
    'var _newItems = [];',
    'for (var _ni = 1; _ni <= app.project.numItems; _ni++) {',
    '  var _nit = app.project.item(_ni);',
    '  if (_beforeIds[_nit.id]) continue;',
    '  var _nInfo = { id: _nit.id, name: _nit.name, type: "unknown", width: 0, height: 0, frameRate: 0, duration: 0 };',
    '  if (_nit instanceof CompItem) {',
    '    _nInfo.type = "composition";',
    '    _nInfo.width = _nit.width; _nInfo.height = _nit.height;',
    '    _nInfo.frameRate = _nit.frameRate; _nInfo.duration = _nit.duration;',
    '  } else if (_nit instanceof FootageItem) { _nInfo.type = "footage"; }',
    '  else if (_nit instanceof FolderItem)  { _nInfo.type = "folder"; }',
    '  _newItems.push(_nInfo);',
    '  if (_destFolder) { try { _nit.parentFolder = _destFolder; } catch (eMv) {} }',
    '}',
    '',
    '// Filter by sequenceName if requested',
    'var _seqFilter = ' + seqFilter + ';',
    'var _matchedSeqs = [];',
    'for (var _si2 = 0; _si2 < _newItems.length; _si2++) {',
    '  var _nit2 = _newItems[_si2];',
    '  if (_nit2.type === "composition" && (_seqFilter === null || _nit2.name.indexOf(_seqFilter) !== -1)) {',
    '    _matchedSeqs.push(_nit2);',
    '  }',
    '}',
    '',
    'app.endSuppressDialogs(false);',
    '({ path: _ppPath, importedCount: _newItems.length, imported: _newItems, matchedSequences: _matchedSeqs, folderCreated: !!_destFolder });'
  ].join('\n');

  return wrapInUndoGroup(script, 'Import Premiere Sequence');
}

// ============================================================================
// PHASE 9 — roundtrip_from_premiere
// ============================================================================
//
// One-call "into AE" half of the Premiere ↔ AE round-trip: import a .prproj,
// pick the target sequence-as-comp, (optionally) force its settings to match the
// Premiere sequence, and open it in the viewer so the editor can mask/VFX right
// away. The "back to Premiere" half stays file-based: render the comp (ProRes
// 4444 / PNG-alpha) then import_ae_comps on the Premiere MCP side. There is no
// live Dynamic Link — AE/ExtendScript cannot script it cleanly.
//
// Settings are forced only when width + height + frameRate are all supplied
// (the orchestrator fetches them from premiere-pro-mcp get_sequence_settings).
// AE usually imports a .prproj at the right size already, so match is opt-in.

export function generateRoundtripFromPremiere(params: {
  path: string;
  sequenceName?: string;
  folderName?: string;
  openComp?: boolean;        // default true
  wrapInComp?: boolean;      // default true — wrap a footage-imported sequence in a new comp
  width?: number;
  height?: number;
  frameRate?: number;
  pixelAspectRatio?: number; // default 1.0
  duration?: number;         // seconds; only applied when match is active
}): string {
  const seqFilter  = params.sequenceName ? '"' + escapeString(params.sequenceName) + '"' : 'null';
  const folderName = params.folderName   ? '"' + escapeString(params.folderName)   + '"' : 'null';
  const openComp   = params.openComp === false ? 'false' : 'true';
  const wrapInComp = params.wrapInComp === false ? 'false' : 'true';

  // Force comp settings only when the three core values are present.
  const doMatch     = params.width != null && params.height != null && params.frameRate != null;
  const mW          = doMatch ? Math.round(params.width as number) : 0;
  const mH          = doMatch ? Math.round(params.height as number) : 0;
  const mFps        = doMatch ? (params.frameRate as number) : 0;
  const mPar        = params.pixelAspectRatio != null ? params.pixelAspectRatio : 1.0;
  const setDuration = doMatch && params.duration != null ? 'true' : 'false';
  const mDur        = params.duration != null ? params.duration : 0;

  // Values handed to the wrapper comp when AE imports the sequence as footage.
  // 0 = "not provided" → ES3 falls back to the footage's own size, then 1920x1080.
  const provW   = doMatch ? mW : 0;
  const provH   = doMatch ? mH : 0;
  const provFps = doMatch ? mFps : 0;
  const provDur = params.duration != null ? mDur : 0;

  let script = '';
  script += generateProjectCheck();

  script += [
    'app.beginSuppressDialogs();',
    '',
    'var _ppPath = "' + escapeString(params.path) + '";',
    'var _ppFile = new File(_ppPath);',
    'if (!_ppFile.exists) {',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("File not found: " + _ppPath);',
    '}',
    '',
    '// Snapshot existing item IDs before import',
    'var _beforeIds = {};',
    'for (var _bi = 1; _bi <= app.project.numItems; _bi++) {',
    '  _beforeIds[app.project.item(_bi).id] = true;',
    '}',
    '',
    'var _importOpts = new ImportOptions(_ppFile);',
    '// A .prproj defaults to ImportAsType.FOOTAGE — AE brings the picked sequence',
    '// in as ONE merged footage clip named "sequence/file.prproj" (same shape as a',
    '// flattened .psd/.ai layer). Force COMP so each selected sequence imports as an',
    '// editable composition (with its layers) instead. Guarded: canImportAs first.',
    'try { if (_importOpts.canImportAs(ImportAsType.COMP)) { _importOpts.importAs = ImportAsType.COMP; } } catch (eCfg) {}',
    'try {',
    '  app.project.importFile(_importOpts);',
    '} catch (eImp) {',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("Import failed: " + (eImp.message || String(eImp)));',
    '}',
    '',
    '// Destination folder (create if requested)',
    'var _destFolder = null;',
    'if (' + folderName + ') {',
    '  for (var _fi = 1; _fi <= app.project.numItems; _fi++) {',
    '    var _fChk = app.project.item(_fi);',
    '    if (_fChk instanceof FolderItem && _fChk.name === ' + folderName + ') { _destFolder = _fChk; break; }',
    '  }',
    '  if (!_destFolder) _destFolder = app.project.items.addFolder(' + folderName + ');',
    '}',
    '',
    '// Collect new items + new comps',
    'var _newItems = [];',
    'var _newComps = [];',
    'for (var _ni = 1; _ni <= app.project.numItems; _ni++) {',
    '  var _nit = app.project.item(_ni);',
    '  if (_beforeIds[_nit.id]) continue;',
    '  var _nInfo = { id: _nit.id, name: _nit.name, type: "unknown", width: 0, height: 0, frameRate: 0, duration: 0 };',
    '  if (_nit instanceof CompItem) {',
    '    _nInfo.type = "composition";',
    '    _nInfo.width = _nit.width; _nInfo.height = _nit.height;',
    '    _nInfo.frameRate = _nit.frameRate; _nInfo.duration = _nit.duration;',
    '    _newComps.push(_nit);',
    '  } else if (_nit instanceof FootageItem) { _nInfo.type = "footage"; }',
    '  else if (_nit instanceof FolderItem)  { _nInfo.type = "folder"; }',
    '  _newItems.push(_nInfo);',
    '  if (_destFolder) { try { _nit.parentFolder = _destFolder; } catch (eMv) {} }',
    '}',
    '',
    '// Target comp = first matching sequenceName, else first new comp',
    'var _seqFilter = ' + seqFilter + ';',
    'var _matchedSeqs = [];',
    'var _target = null;',
    'for (var _ci = 0; _ci < _newComps.length; _ci++) {',
    '  var _c = _newComps[_ci];',
    '  if (_seqFilter === null || _c.name.indexOf(_seqFilter) !== -1) {',
    '    _matchedSeqs.push({ id: _c.id, name: _c.name, width: _c.width, height: _c.height, frameRate: _c.frameRate, duration: _c.duration });',
    '    if (!_target) _target = _c;',
    '  }',
    '}',
    'if (!_target && _newComps.length > 0) { _target = _newComps[0]; }',
    '',
    '// AE brings a Premiere sequence in as a single linked FOOTAGE item (not a',
    '// comp). When no comp was imported, wrap that footage in a fresh comp so the',
    '// editor has a composition to mask/VFX. Dimensions: provided match values win,',
    '// else the footage\'s own size, else a 1920x1080@30 fallback (flagged).',
    'var _wrappedFromFootage = false;',
    'var _wrapInfo = null;',
    'if (!_target && ' + wrapInComp + ') {',
    '  var _seqFoot = null;',
    '  for (var _wi = 1; _wi <= app.project.numItems; _wi++) {',
    '    var _wit = app.project.item(_wi);',
    '    if (_beforeIds[_wit.id]) continue;',
    '    if (_wit instanceof FootageItem) {',
    '      if (_seqFilter !== null && _wit.name.indexOf(_seqFilter) !== -1) { _seqFoot = _wit; break; }',
    '      if (!_seqFoot && _wit.name.indexOf(".prproj") !== -1) { _seqFoot = _wit; }',
    '      if (!_seqFoot) { _seqFoot = _wit; }',
    '    }',
    '  }',
    '  if (_seqFoot) {',
    '    var _cw = ' + provW + '; var _ch = ' + provH + '; var _cfps = ' + provFps + '; var _cdur = ' + provDur + ';',
    '    var _usedFallback = false;',
    '    if (_cw <= 0)   { if (_seqFoot.width  > 0) { _cw = _seqFoot.width;  } else { _cw = 1920; _usedFallback = true; } }',
    '    if (_ch <= 0)   { if (_seqFoot.height > 0) { _ch = _seqFoot.height; } else { _ch = 1080; _usedFallback = true; } }',
    '    if (_cfps <= 0) { _cfps = (_seqFoot.frameRate > 0) ? _seqFoot.frameRate : 30; }',
    '    if (_cdur <= 0) { _cdur = (_seqFoot.duration  > 0) ? _seqFoot.duration  : 10; }',
    '    var _baseName = String(_seqFoot.name).split("/")[0];',
    '    if (!_baseName || _baseName.length === 0) { _baseName = "Imported Sequence"; }',
    '    var _wrapComp = app.project.items.addComp(_baseName + " [VFX]", Math.round(_cw), Math.round(_ch), ' + mPar + ', _cdur, _cfps);',
    '    try { _wrapComp.layers.add(_seqFoot); } catch (eAdd) {}',
    '    if (_destFolder) { try { _wrapComp.parentFolder = _destFolder; } catch (eMv2) {} }',
    '    _target = _wrapComp;',
    '    _wrappedFromFootage = true;',
    '    _wrapInfo = { footageId: _seqFoot.id, footageName: _seqFoot.name, compId: _wrapComp.id, width: _wrapComp.width, height: _wrapComp.height, frameRate: _wrapComp.frameRate, duration: _wrapComp.duration, usedFallbackDims: _usedFallback };',
    '  }',
    '}',
    '',
    '// Optionally force comp settings to match the Premiere sequence',
    'var _settingsApplied = false;',
    'if (_target && ' + (doMatch ? 'true' : 'false') + ') {',
    '  _target.width = ' + mW + ';',
    '  _target.height = ' + mH + ';',
    '  _target.frameRate = ' + mFps + ';',
    '  _target.pixelAspect = ' + mPar + ';',
    '  if (' + setDuration + ') { _target.duration = ' + mDur + '; }',
    '  _settingsApplied = true;',
    '}',
    '',
    '// Optionally open the target comp in the viewer (also makes it active)',
    'var _opened = false;',
    'if (_target && ' + openComp + ') {',
    '  try { _target.openInViewer(); _opened = true; } catch (eOpen) { _opened = false; }',
    '}',
    '',
    'var _targetInfo = _target ? { id: _target.id, name: _target.name, width: _target.width, height: _target.height, frameRate: _target.frameRate, duration: _target.duration } : null;',
    '',
    'app.endSuppressDialogs(false);',
    '({ path: _ppPath, importedCount: _newItems.length, imported: _newItems, matchedSequences: _matchedSeqs, targetComp: _targetInfo, settingsApplied: _settingsApplied, opened: _opened, folderCreated: !!_destFolder, wrappedFromFootage: _wrappedFromFootage, wrapInfo: _wrapInfo });'
  ].join('\n');

  return wrapInUndoGroup(script, 'Round-Trip From Premiere');
}
