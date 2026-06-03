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
