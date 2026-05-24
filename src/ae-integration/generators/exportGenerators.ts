/**
 * Export Generators — Phase 1 of the TGLT MOGRT pipeline.
 *
 * Tools here turn a finished AE composition into a deliverable that Premiere
 * (via premiere-pro-mcp) can consume.
 *
 *   1.1 export_as_mogrt — CompItem.exportAsMotionGraphicsTemplate(overwrite, folder)
 *
 * Hard-won behavior of exportAsMotionGraphicsTemplate (verified live on AE 26.2.1,
 * 2026-05-22):
 *   - The path argument is a DESTINATION FOLDER, not a file path. AE creates it
 *     if missing and writes "<comp.motionGraphicsTemplateName>.mogrt" inside it.
 *     Passing a file path like ".../foo.mogrt" makes AE create a *folder* named
 *     "foo.mogrt" and drop "Untitled.mogrt" inside — surprising and wrong.
 *   - The output filename comes from comp.motionGraphicsTemplateName (defaults to
 *     "Untitled"). We set it explicitly so the file is named predictably.
 *   - The call flattens/duplicates the comp internally, which INVALIDATES the
 *     comp ExtendScript reference. Any comp.* access AFTER the call throws
 *     "ReferenceError: Object is invalid". Capture comp scalars beforehand.
 *   - With no file_path it opens an interactive dialog (freezes the CEP bridge),
 *     so we always pass an explicit folder.
 *   - A comp with zero exposed Essential Graphics properties makes AE return
 *     false (export refused) when dialogs are suppressed. We surface egWarning.
 *
 * Conventions: host.jsx already wraps eval in beginUndoGroup/endUndoGroup — do
 * NOT wrap. All scripts are ES3-compatible (no const/let/arrow/template literals).
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess
} from './helpers.js';

// Default shared output folder Premiere MCP knows to read from.
// ExtendScript expands "~" to the user home on macOS and Windows.
const DEFAULT_OUTPUT_ROOT   = '~/Documents/ae-mcp-output';
const DEFAULT_MOGRT_FOLDER  = DEFAULT_OUTPUT_ROOT + '/mogrt';
const DEFAULT_RENDER_FOLDER = DEFAULT_OUTPUT_ROOT + '/render';

// ============================================================================
// 1.1 — export_as_mogrt
// ============================================================================

export function generateExportAsMogrt(params: {
  compId?: number;
  compName?: string;
  outputPath?: string;    // full path incl. filename; folder + base name derived from it
  outputFolder?: string;  // folder only; defaults to DEFAULT_MOGRT_FOLDER
  fileName?: string;      // output base name (with or without .mogrt); defaults to comp name
  templateName?: string;  // MOGRT name shown in Premiere; defaults to the file base name
  overwrite?: boolean;    // default true
}): string {
  const overwrite = params.overwrite === false ? 'false' : 'true';
  const outputPath = params.outputPath ? escapeString(params.outputPath) : '';
  const outputFolder = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const fileName = params.fileName ? escapeString(params.fileName) : '';
  const templateName = params.templateName ? escapeString(params.templateName) : '';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    '',
    '// Keep Unicode (Vietnamese names are fine); only strip path-illegal chars.',
    'function sanitizeName(s) {',
    '  return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_");',
    '}',
    'function stripMogrtExt(s) {',
    '  if (s.length >= 6 && s.substring(s.length - 6).toLowerCase() === ".mogrt") {',
    '    return s.substring(0, s.length - 6);',
    '  }',
    '  return s;',
    '}',
    '',
    '// Resolve destination folder + base name.',
    'var explicitPath = "' + outputPath + '";',
    'var folderPath, baseName;',
    'if (explicitPath !== "") {',
    '  var ef = new File(explicitPath);',
    '  folderPath = ef.parent.fsName;',
    '  baseName = stripMogrtExt(ef.name);',
    '} else {',
    '  folderPath = "' + outputFolder + '";',
    '  baseName = stripMogrtExt("' + fileName + '");',
    '}',
    'if (baseName === "") { baseName = comp.name; }',
    '',
    '// Template name (shown in Premiere) drives the output filename.',
    'var explicitTemplateName = "' + templateName + '";',
    'var tmplName = sanitizeName(explicitTemplateName !== "" ? explicitTemplateName : baseName);',
    '',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) {',
    '  throw new Error("Could not create output folder: " + folder.fsName);',
    '}',
    '',
    '// Capture comp scalars NOW — exportAsMotionGraphicsTemplate invalidates the',
    '// comp reference, so any comp.* access afterwards throws "Object is invalid".',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    'var compNameStr = comp.name;',
    '',
    '// Default output name is "Untitled"; set it so the file is named predictably.',
    'try { comp.motionGraphicsTemplateName = tmplName; } catch (eName) {}',
    '',
    '// AE treats the path arg as the destination FOLDER and names the file after',
    '// comp.motionGraphicsTemplateName. Pass the folder, never a file path.',
    'var overwrite = ' + overwrite + ';',
    'var exportReturned = comp.exportAsMotionGraphicsTemplate(overwrite, folder.fsName);',
    '',
    'var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    'var result = {',
    '  success: (!!exportReturned) && outFile.exists,',
    '  exportReturned: !!exportReturned,',
    '  compName: compNameStr,',
    '  templateName: tmplName,',
    '  filePath: outFile.fsName,',
    '  outputFolder: folder.fsName,',
    '  fileExists: outFile.exists,',
    '  fileSize: outFile.exists ? outFile.length : 0,',
    '  exposedProperties: egCount,',
    '  egWarning: (egCount === 0)',
    '    ? "No properties exposed to Essential Graphics — AE refuses to export the MOGRT (export returns false). Run add_property_to_essential_graphics first."',
    '    : null',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}

// ============================================================================
// 1.2 — render_composition
// ============================================================================
//
// Native renderQueue.render() — never AME (queueInAME is broken on macOS AE 2025+).
// renderQueue.render() is synchronous in ExtendScript and renders EVERY queued
// item, so we snapshot which items were QUEUED, set their .render = false, queue
// ours, render, then restore the others. Output file path goes on outputModule(1).
//
// IMPORTANT: renderQueue.render() blocks the CEP bridge for the duration of the
// render. The default bridge timeout is 60s — long renders MUST be tested with
// raised timeouts or chunked output. We keep the tool synchronous (waitForRender
// default true) because async needs a post-completion notification we don't have.

export function generateRenderComposition(params: {
  compId?: number;
  compName?: string;
  outputPath?: string;     // full path incl. filename; folder + name derived
  outputFolder?: string;   // folder only; defaults to DEFAULT_RENDER_FOLDER
  fileName?: string;       // base filename (with or without extension)
  outputModule?: string;   // OM template name (e.g. "Lossless", "H.264 - ...", "PNG Sequence")
  renderSettings?: string; // render settings template (e.g. "Best Settings", "Draft Settings")
  timeSpan?: 'workArea' | 'full'; // default 'full'
  overwrite?: boolean;     // default true — pre-deletes file at path before queue
}): string {
  const outputPath    = params.outputPath    ? escapeString(params.outputPath)    : '';
  const outputFolder  = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const fileName      = params.fileName      ? escapeString(params.fileName)      : '';
  const outputModule  = params.outputModule  ? escapeString(params.outputModule)  : '';
  const renderSettings= params.renderSettings? escapeString(params.renderSettings): '';
  const timeSpan      = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const overwrite     = params.overwrite === false ? 'false' : 'true';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    '',
    'function sanitizeName(s) {',
    '  return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_");',
    '}',
    '',
    '// Resolve destination folder + base name.',
    'var explicitPath = "' + outputPath + '";',
    'var folderPath, baseName;',
    'if (explicitPath !== "") {',
    '  var ef = new File(explicitPath);',
    '  folderPath = ef.parent.fsName;',
    '  baseName = ef.name;',
    '} else {',
    '  folderPath = "' + outputFolder + '";',
    '  baseName = "' + fileName + '";',
    '  if (baseName === "") { baseName = sanitizeName(comp.name); }',
    '}',
    '',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) {',
    '  throw new Error("Could not create output folder: " + folder.fsName);',
    '}',
    '',
    '// Snapshot currently-queued items so the user\\\'s other items don\\\'t render.',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) {',
    '    qItem.render = false;',
    '    unqueuedDuringRun.push(qi);',
    '  }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    '',
    '// Apply render-settings template if given (Best Settings, Draft, etc.).',
    'var rsApplied = false;',
    'var rsName = "' + renderSettings + '";',
    'if (rsName !== "") {',
    '  try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {}',
    '}',
    '',
    'var om = rqi.outputModule(1);',
    'var omApplied = false;',
    'var omName = "' + outputModule + '";',
    'if (omName !== "") {',
    '  try { om.applyTemplate(omName); omApplied = true; } catch (eOM) {}',
    '}',
    '',
    '// AE picks the file extension from the active OM template; we keep the base',
    '// name from the user but let AE append the right extension. Setting',
    '// outputModule.file with a bare base name nudges AE to use its OM extension.',
    'var targetFile = new File(folder.fsName + "/" + baseName);',
    'var preDeleted = false;',
    'if (' + overwrite + ' && targetFile.exists) {',
    '  try { targetFile.remove(); preDeleted = true; } catch (eDel) {}',
    '}',
    'om.file = targetFile;',
    '',
    '// Time span: workArea uses the comp\\\'s work area in/out; full = whole comp.',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") {',
    '  rqi.timeSpanStart = comp.workAreaStart;',
    '  rqi.timeSpanDuration = comp.workAreaDuration;',
    '} else {',
    '  rqi.timeSpanStart = 0;',
    '  rqi.timeSpanDuration = comp.duration;',
    '}',
    '',
    'var startedAt = (new Date()).getTime();',
    'var renderErr = null;',
    'try { rq.render(); } catch (eRender) { renderErr = String(eRender); }',
    'var endedAt = (new Date()).getTime();',
    '',
    'var status = String(rqi.status);',
    'var done = (rqi.status === RQItemStatus.DONE);',
    '',
    '// Read the actual file AE wrote (extension may have changed after OM apply).',
    'var writtenFile = om.file;',
    'var writtenPath = writtenFile ? writtenFile.fsName : null;',
    'var writtenSize = (writtenFile && writtenFile.exists) ? writtenFile.length : 0;',
    'var writtenExists = !!(writtenFile && writtenFile.exists);',
    '',
    '// Cleanup: remove our item and restore the items we unqueued.',
    'try { rqi.remove(); } catch (eRm) {}',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) {',
    '  try {',
    '    var idx = unqueuedDuringRun[ui];',
    '    if (idx <= rq.numItems) { rq.item(idx).render = true; }',
    '  } catch (eRe) {}',
    '}',
    '',
    'var result = {',
    '  success: done && writtenExists,',
    '  status: status,',
    '  renderError: renderErr,',
    '  filePath: writtenPath,',
    '  fileExists: writtenExists,',
    '  fileSize: writtenSize,',
    '  outputFolder: folder.fsName,',
    '  appliedRenderSettings: rsApplied ? rsName : null,',
    '  appliedOutputModule: omApplied ? omName : null,',
    '  timeSpan: ts,',
    '  preDeleted: preDeleted,',
    '  renderMs: endedAt - startedAt,',
    '  otherQueuedRestored: unqueuedDuringRun.length',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}

// ============================================================================
// 1.3 — list_render_presets
// ============================================================================
//
// AE exposes the local render-settings and output-module template lists only
// through a RenderQueueItem (rqi.templates and rqi.outputModule(1).templates).
// To enumerate without polluting the user\'s render queue we add a throwaway
// item, read both lists, then remove it. If no CompItem is available we also
// create a tiny temp comp; both get cleaned up.

export function generateListRenderPresets(): string {
  let script = '';
  script += generateProjectCheck();

  script += [
    '',
    'app.beginSuppressDialogs();',
    '',
    '// Need a CompItem to seed a temp render-queue item.',
    'var probeComp = null;',
    'var tempCompCreated = false;',
    'if (app.project.activeItem instanceof CompItem) {',
    '  probeComp = app.project.activeItem;',
    '} else {',
    '  for (var i = 1; i <= app.project.numItems; i++) {',
    '    var it = app.project.item(i);',
    '    if (it instanceof CompItem) { probeComp = it; break; }',
    '  }',
    '}',
    'if (!probeComp) {',
    '  probeComp = app.project.items.addComp("__mcp_preset_probe", 16, 16, 1, 0.05, 24);',
    '  tempCompCreated = true;',
    '}',
    '',
    'var rqi = app.project.renderQueue.items.add(probeComp);',
    'rqi.render = false; // never let our probe run',
    '',
    'var rsTemplates = [];',
    'try {',
    '  var rs = rqi.templates;',
    '  for (var ri = 0; ri < rs.length; ri++) { rsTemplates.push(rs[ri]); }',
    '} catch (eRS) {}',
    '',
    'var omTemplates = [];',
    'try {',
    '  var oms = rqi.outputModule(1).templates;',
    '  for (var oi = 0; oi < oms.length; oi++) { omTemplates.push(oms[oi]); }',
    '} catch (eOM) {}',
    '',
    'try { rqi.remove(); } catch (eRm) {}',
    'if (tempCompCreated) { try { probeComp.remove(); } catch (eRc) {} }',
    '',
    'var result = {',
    '  renderSettingsTemplates: rsTemplates,',
    '  outputModuleTemplates: omTemplates,',
    '  renderSettingsCount: rsTemplates.length,',
    '  outputModuleCount: omTemplates.length',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}

// ============================================================================
// 1.4 — get_output_folder
// ============================================================================
//
// Returns the shared output folder Premiere MCP reads from. Creates the folder
// if missing and lists existing artifacts so a Claude orchestrator can see what
// is already on disk before deciding whether to re-export. Subfolder narrows it
// to a category (e.g. "mogrt", "render").

export function generateGetOutputFolder(params: {
  subfolder?: string; // e.g. "mogrt" or "render"; empty = output root
  create?: boolean;   // default true
}): string {
  const subfolder = params.subfolder ? escapeString(params.subfolder) : '';
  const create = params.create === false ? 'false' : 'true';

  return [
    'app.beginSuppressDialogs();',
    'var root = "' + DEFAULT_OUTPUT_ROOT + '";',
    'var sub = "' + subfolder + '";',
    'var path = (sub === "") ? root : (root + "/" + sub);',
    'var folder = new Folder(path);',
    'var created = false;',
    'if (!folder.exists && ' + create + ') { created = folder.create(); }',
    'var files = [];',
    'if (folder.exists) {',
    '  var items = folder.getFiles();',
    '  for (var i = 0; i < items.length; i++) {',
    '    var f = items[i];',
    '    var isDir = (f instanceof Folder);',
    '    files.push({',
    '      name: f.name,',
    '      isDir: isDir,',
    '      size: isDir ? 0 : (f.length >= 0 ? f.length : 0),',
    '      modified: f.modified ? f.modified.getTime() : 0',
    '    });',
    '  }',
    '}',
    'var result = {',
    '  folderPath: folder.fsName,',
    '  exists: folder.exists,',
    '  created: created,',
    '  subfolder: sub,',
    '  fileCount: files.length,',
    '  files: files',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');
}

// ============================================================================
// Phase 5c — render_queue_batch
// ============================================================================
//
// Multi-output module render: queue ONE comp with N output modules in a single
// rq.render() call. Common TGLT pattern: ProRes master + H264 16:9 + H264 9:16
// in one go, instead of 3 sequential render_composition calls.
//
// Strategy:
//   1. Snapshot user's QUEUED items (set render=false to skip them)
//   2. Add ONE RenderQueueItem for the target comp
//   3. For each output in `outputs[]`: apply RS template, add output module
//      via rqi.outputModules.add(), apply OM template, set file path
//   4. rq.render() — blocks until all our outputs done
//   5. Read all written files + sizes
//   6. Cleanup: remove our rqi + restore unqueued items
//
// AE caveat: the FIRST output module is auto-created when rqi is added; we
// reuse it for outputs[0], then call outputModules.add() for outputs[1..N-1].

export function generateRenderQueueBatch(params: {
  compId?: number;
  compName?: string;
  outputFolder?: string;
  outputs: Array<{
    fileName: string;          // base name (with or without extension); AE appends from OM
    outputModule: string;      // OM template, e.g. "Lossless", "H.264 - Match Render Settings - 15 Mbps"
    renderSettings?: string;   // RS template, e.g. "Best Settings"; applies to ENTIRE rqi (not per-OM)
  }>;
  timeSpan?: 'workArea' | 'full';
  overwrite?: boolean;
}): string {
  if (!Array.isArray(params.outputs) || params.outputs.length === 0) {
    return 'throw new Error("outputs[] required (at least 1 entry)");\n';
  }

  const outputFolder = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const timeSpan = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const overwrite = params.overwrite === false ? 'false' : 'true';

  // The renderSettings template applies to the rqi, not per-OM. Use the FIRST
  // output's renderSettings if any; warn in result if outputs[1..N] specify
  // different ones (AE doesn't support per-OM render settings).
  const firstRS = params.outputs[0].renderSettings || '';

  // Serialize outputs array into ES3
  const outputsLit = arrayToES3Outputs(params.outputs);

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    '',
    'function sanitizeName(s) {',
    '  return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_");',
    '}',
    '',
    'var folderPath = "' + outputFolder + '";',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    '',
    'var outputs = ' + outputsLit + ';',
    '',
    '// Snapshot queued items (skip during our render).',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) {',
    '    qItem.render = false;',
    '    unqueuedDuringRun.push(qi);',
    '  }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    '',
    '// Apply render-settings template (rqi-level, not per-OM)',
    'var rsApplied = false;',
    'var rsName = "' + escapeString(firstRS) + '";',
    'if (rsName !== "") { try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {} }',
    '',
    '// Time span',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") {',
    '  rqi.timeSpanStart = comp.workAreaStart;',
    '  rqi.timeSpanDuration = comp.workAreaDuration;',
    '} else {',
    '  rqi.timeSpanStart = 0;',
    '  rqi.timeSpanDuration = comp.duration;',
    '}',
    '',
    '// Configure N output modules. The 1st is auto-created on rqi.add(); add (N-1) more.',
    'var omRefs = [];',
    'var omResults = [];',
    'for (var oi = 0; oi < outputs.length; oi++) {',
    '  var spec = outputs[oi];',
    '  var om;',
    '  if (oi === 0) {',
    '    om = rqi.outputModule(1);',
    '  } else {',
    '    om = rqi.outputModules.add();',
    '  }',
    '  var omApplied = false;',
    '  try { om.applyTemplate(spec.outputModule); omApplied = true; } catch (eOM) {}',
    '  var targetFile = new File(folder.fsName + "/" + sanitizeName(spec.fileName));',
    '  var preDeleted = false;',
    '  if (' + overwrite + ' && targetFile.exists) {',
    '    try { targetFile.remove(); preDeleted = true; } catch (eDel) {}',
    '  }',
    '  try { om.file = targetFile; } catch (eFile) {}',
    '  omRefs.push(om);',
    '  omResults.push({',
    '    index: oi + 1,',
    '    outputModule: spec.outputModule,',
    '    omApplied: omApplied,',
    '    preDeleted: preDeleted',
    '  });',
    '}',
    '',
    'var startedAt = (new Date()).getTime();',
    'var renderErr = null;',
    'try { rq.render(); } catch (eRender) { renderErr = String(eRender); }',
    'var endedAt = (new Date()).getTime();',
    '',
    'var status = String(rqi.status);',
    'var done = (rqi.status === RQItemStatus.DONE);',
    '',
    '// Capture per-OM result',
    'for (var ri = 0; ri < omRefs.length; ri++) {',
    '  try {',
    '    var omF = omRefs[ri].file;',
    '    omResults[ri].filePath = omF ? omF.fsName : null;',
    '    omResults[ri].fileExists = !!(omF && omF.exists);',
    '    omResults[ri].fileSize = (omF && omF.exists) ? omF.length : 0;',
    '  } catch (eRead) { omResults[ri].readError = String(eRead); }',
    '}',
    '',
    '// Cleanup',
    'try { rqi.remove(); } catch (eRm) {}',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) {',
    '  try {',
    '    var idx = unqueuedDuringRun[ui];',
    '    if (idx <= rq.numItems) { rq.item(idx).render = true; }',
    '  } catch (eRe) {}',
    '}',
    '',
    'var result = {',
    '  success: done,',
    '  status: status,',
    '  renderError: renderErr,',
    '  outputCount: omResults.length,',
    '  outputs: omResults,',
    '  outputFolder: folder.fsName,',
    '  appliedRenderSettings: rsApplied ? rsName : null,',
    '  timeSpan: ts,',
    '  renderMs: endedAt - startedAt,',
    '  otherQueuedRestored: unqueuedDuringRun.length',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}

// Local serializer for outputs[] — keep the function body readable.
function arrayToES3Outputs(outputs: Array<{ fileName: string; outputModule: string; renderSettings?: string }>): string {
  const parts: string[] = [];
  for (let i = 0; i < outputs.length; i++) {
    const o = outputs[i];
    parts.push(
      '{ fileName: "' + escapeString(o.fileName) +
      '", outputModule: "' + escapeString(o.outputModule) +
      '", renderSettings: "' + escapeString(o.renderSettings || '') + '" }'
    );
  }
  return '[' + parts.join(', ') + ']';
}
