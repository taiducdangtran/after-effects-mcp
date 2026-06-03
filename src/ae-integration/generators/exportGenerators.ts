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

// ============================================================================
// 8.8 — render_h264_advanced (Phase 8)
// ============================================================================
//
// AE scripting cannot set an arbitrary H.264 bitrate. Instead we discover the
// installed H.264 output-module templates at runtime, parse the "<n> Mbps" from
// each template name, and apply the one nearest the requested targetBitrateMbps.
// This is robust to per-machine template-name variations (e.g. the double space
// in "H.264 - Match Render Settings -  5 Mbps"). The result lists every H.264
// template found and the estimated actual bitrate from the written file size, and
// documents that an exact custom bitrate needs a user-created OM template.

export function generateRenderH264Advanced(params: {
  compId?: number;
  compName?: string;
  outputFolder?: string;
  fileName?: string;
  targetBitrateMbps?: number;
  renderSettings?: string;
  timeSpan?: 'workArea' | 'full';
  overwrite?: boolean;
}): string {
  const outputFolder   = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const fileName       = params.fileName ? escapeString(params.fileName) : '';
  const renderSettings = escapeString(params.renderSettings || 'Best Settings');
  const target         = params.targetBitrateMbps !== undefined ? params.targetBitrateMbps : -1;
  const timeSpan       = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const overwrite      = params.overwrite === false ? 'false' : 'true';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    'var folderPath = "' + outputFolder + '";',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    '',
    'var baseName = "' + fileName + '";',
    'if (baseName === "") { baseName = sanitizeName(comp.name); }',
    'baseName = baseName.replace(/\\.(mp4|mov|m4v)$/i, "");',
    '',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) { qItem.render = false; unqueuedDuringRun.push(qi); }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    'var rsApplied = false;',
    'var rsName = "' + renderSettings + '";',
    'if (rsName !== "") { try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {} }',
    '',
    'var om = rqi.outputModule(1);',
    '',
    '// Discover H.264 OM templates and parse their Mbps from the name.',
    'var allTemplates = [];',
    'try { var t = om.templates; for (var ti = 0; ti < t.length; ti++) { allTemplates.push(t[ti]); } } catch (eT) {}',
    'var h264 = [];',
    'for (var hi = 0; hi < allTemplates.length; hi++) {',
    '  var nm = allTemplates[hi];',
    '  if (/h\\.?264/i.test(nm)) {',
    '    var mm = nm.match(/(\\d+(?:\\.\\d+)?)\\s*Mb/i);',
    '    h264.push({ name: nm, mbps: (mm ? parseFloat(mm[1]) : -1) });',
    '  }',
    '}',
    '',
    'if (h264.length === 0) {',
    '  try { rqi.remove(); } catch (e0) {}',
    '  for (var u0 = 0; u0 < unqueuedDuringRun.length; u0++) { try { var i0 = unqueuedDuringRun[u0]; if (i0 <= rq.numItems) { rq.item(i0).render = true; } } catch (e) {} }',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("No H.264 output-module template found. Create one in AE (Output Module > Format: H.264) and save it, then retry. Templates seen: " + allTemplates.join(", "));',
    '}',
    '',
    'var target = ' + target + ';',
    'var chosen = null;',
    'if (target > 0) {',
    '  var bestDiff = -1;',
    '  for (var ci = 0; ci < h264.length; ci++) {',
    '    var cand = h264[ci];',
    '    var diff = (cand.mbps >= 0) ? Math.abs(cand.mbps - target) : 999999;',
    '    if (bestDiff < 0 || diff < bestDiff) { bestDiff = diff; chosen = cand; }',
    '  }',
    '} else {',
    '  var withMbps = [];',
    '  for (var wi = 0; wi < h264.length; wi++) { if (h264[wi].mbps >= 0) { withMbps.push(h264[wi]); } }',
    '  if (withMbps.length > 0) { withMbps.sort(function(a,b){ return a.mbps - b.mbps; }); chosen = withMbps[Math.floor(withMbps.length / 2)]; }',
    '  else { chosen = h264[0]; }',
    '}',
    '',
    'var omApplied = false;',
    'try { om.applyTemplate(chosen.name); omApplied = true; } catch (eOM) {}',
    '',
    'var targetFile = new File(folder.fsName + "/" + baseName + ".mp4");',
    'var preDeleted = false;',
    'if (' + overwrite + ' && targetFile.exists) { try { targetFile.remove(); preDeleted = true; } catch (eDel) {} }',
    'try { om.file = targetFile; } catch (eFile) {}',
    '',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") { rqi.timeSpanStart = comp.workAreaStart; rqi.timeSpanDuration = comp.workAreaDuration; }',
    'else { rqi.timeSpanStart = 0; rqi.timeSpanDuration = comp.duration; }',
    'var spanSec = (ts === "workArea") ? comp.workAreaDuration : comp.duration;',
    '',
    'var startedAt = (new Date()).getTime();',
    'var renderErr = null;',
    'try { rq.render(); } catch (eRender) { renderErr = String(eRender); }',
    'var endedAt = (new Date()).getTime();',
    '',
    'var status = String(rqi.status);',
    'var done = (rqi.status === RQItemStatus.DONE);',
    'var writtenFile = om.file;',
    'var writtenPath = writtenFile ? writtenFile.fsName : null;',
    'var writtenExists = !!(writtenFile && writtenFile.exists);',
    'var writtenSize = writtenExists ? writtenFile.length : 0;',
    '',
    'try { rqi.remove(); } catch (eRm) {}',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) { try { var idx = unqueuedDuringRun[ui]; if (idx <= rq.numItems) { rq.item(idx).render = true; } } catch (eRe) {} }',
    '',
    'var estMbps = (writtenExists && spanSec > 0) ? Math.round((writtenSize * 8 / spanSec / 1000000) * 10) / 10 : null;',
    '',
    'var result = {',
    '  success: done && writtenExists,',
    '  status: status,',
    '  renderError: renderErr,',
    '  filePath: writtenPath,',
    '  fileExists: writtenExists,',
    '  fileSize: writtenSize,',
    '  chosenTemplate: chosen.name,',
    '  chosenBitrateMbps: chosen.mbps,',
    '  targetBitrateMbps: (target > 0 ? target : null),',
    '  availableH264Templates: h264,',
    '  estimatedActualMbps: estMbps,',
    '  appliedRenderSettings: rsApplied ? rsName : null,',
    '  outputModuleApplied: omApplied,',
    '  timeSpan: ts,',
    '  preDeleted: preDeleted,',
    '  renderMs: endedAt - startedAt,',
    '  note: "AE scripting cannot set an arbitrary H.264 bitrate; this picks the nearest installed H.264 template. For an exact bitrate, create a custom OM template in AE (Output Module > Format: H.264 > Bitrate) and pass its name to render_composition.",',
    '  otherQueuedRestored: unqueuedDuringRun.length',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}

// ============================================================================
// 8.10 — render_png_sequence_alpha (Phase 8)
// ============================================================================
//
// AE 26 makes the OM Format/Channels/Depth keys READ-ONLY via setSettings (probed
// live 2026-06-03: "Invalid Value for key: <Format>. Property is read-only"), so
// the output format MUST come from applyTemplate, not setSettings. No plain "PNG
// Sequence" template ships by default, but AE's built-in frame-export templates
// "_HIDDEN X-Factor <8|16|32>[ Premul]" ARE PNG-with-alpha (verified: 16-bit RGBA
// PNG written, sips hasAlpha=yes). We prefer a user-made PNG template if present,
// else fall back to the matching hidden X-Factor template. Frames are named
// <base>_[#####].png and the real file count is returned.

export function generateRenderPngSequenceAlpha(params: {
  compId?: number;
  compName?: string;
  outputFolder?: string;
  fileName?: string;
  renderSettings?: string;
  timeSpan?: 'workArea' | 'full';
  straightAlpha?: boolean;
  bitDepth?: 8 | 16 | 32;
  overwrite?: boolean;
}): string {
  const outputFolder   = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const fileName       = params.fileName ? escapeString(params.fileName) : '';
  const renderSettings = escapeString(params.renderSettings || 'Best Settings');
  const timeSpan       = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const wantPremul     = params.straightAlpha === true ? 'false' : 'true';
  const depth          = (params.bitDepth === 16 || params.bitDepth === 32) ? params.bitDepth : 8;
  const alphaMode      = params.straightAlpha === true ? 'straight' : 'premultiplied';
  const overwrite      = params.overwrite === false ? 'false' : 'true';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    'function _getOM(o) {',
    '  var s = null;',
    '  try { s = o.getSettings(GetSettingsFormat.STRING); } catch (e1) { try { s = o.getSettings(); } catch (e2) { s = null; } }',
    '  return s;',
    '}',
    '',
    'var folderPath = "' + outputFolder + '";',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    '',
    'var baseName = "' + fileName + '";',
    'if (baseName === "") { baseName = sanitizeName(comp.name); }',
    'baseName = baseName.replace(/\\.(png)$/i, "").replace(/\\[#+\\]/g, "");',
    '',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) { qItem.render = false; unqueuedDuringRun.push(qi); }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    'var rsApplied = false;',
    'var rsName = "' + renderSettings + '";',
    'if (rsName !== "") { try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {} }',
    '',
    'var om = rqi.outputModule(1);',
    '',
    '// Format comes from a template (setSettings cannot change Format on AE 26).',
    'var depth = ' + depth + ';',
    'var wantPremul = ' + wantPremul + ';',
    'var allTemplates = [];',
    'try { var _t = om.templates; for (var _ti = 0; _ti < _t.length; _ti++) { allTemplates.push(_t[_ti]); } } catch (eT) {}',
    'var chosenTpl = null; var templateIsHidden = false;',
    '// 1) Prefer a user-made PNG template (one whose name mentions alpha wins).',
    'for (var _pi = 0; _pi < allTemplates.length; _pi++) { var _n = allTemplates[_pi]; if (/png/i.test(_n) && _n.indexOf("_HIDDEN") !== 0) { chosenTpl = _n; if (/alpha/i.test(_n)) { break; } } }',
    '// 2) Fall back to AE\\\'s built-in PNG-with-alpha frame-export template.',
    'if (!chosenTpl) {',
    '  var _cands = ["_HIDDEN X-Factor " + depth + (wantPremul ? " Premul" : ""), "_HIDDEN X-Factor " + depth, "_HIDDEN X-Factor 16" + (wantPremul ? " Premul" : ""), "_HIDDEN X-Factor 16", "_HIDDEN X-Factor 8" + (wantPremul ? " Premul" : ""), "_HIDDEN X-Factor 8"];',
    '  for (var _ci = 0; _ci < _cands.length && !chosenTpl; _ci++) {',
    '    for (var _xi = 0; _xi < allTemplates.length; _xi++) { if (allTemplates[_xi] === _cands[_ci]) { chosenTpl = _cands[_ci]; templateIsHidden = true; break; } }',
    '  }',
    '}',
    'if (!chosenTpl) {',
    '  try { rqi.remove(); } catch (e0) {}',
    '  for (var _u0 = 0; _u0 < unqueuedDuringRun.length; _u0++) { try { var _i0 = unqueuedDuringRun[_u0]; if (_i0 <= rq.numItems) { rq.item(_i0).render = true; } } catch (e) {} }',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("No PNG output-module template found. Create one in AE (Output Module > Format: PNG Sequence > Channels: RGB+Alpha > Make Template), then retry. Templates seen: " + allTemplates.join(", "));',
    '}',
    'var omApplied = false; var omApplyErr = null;',
    'try { om.applyTemplate(chosenTpl); omApplied = true; } catch (eOM) { omApplyErr = String(eOM); }',
    'var settingsAfter = _getOM(om);',
    '',
    'var targetFile = new File(folder.fsName + "/" + baseName + "_[#####].png");',
    'try { om.file = targetFile; } catch (eFile) {}',
    '',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") { rqi.timeSpanStart = comp.workAreaStart; rqi.timeSpanDuration = comp.workAreaDuration; }',
    'else { rqi.timeSpanStart = 0; rqi.timeSpanDuration = comp.duration; }',
    '',
    'if (' + overwrite + ') {',
    '  try { var existing = folder.getFiles(baseName + "_*.png"); for (var di = 0; di < existing.length; di++) { try { existing[di].remove(); } catch (eD) {} } } catch (eClean) {}',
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
    'var written = [];',
    'try { var files = folder.getFiles(baseName + "_*.png"); for (var fi = 0; fi < files.length; fi++) { written.push(files[fi].name); } } catch (eList) {}',
    '',
    'try { rqi.remove(); } catch (eRm) {}',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) { try { var idx = unqueuedDuringRun[ui]; if (idx <= rq.numItems) { rq.item(idx).render = true; } } catch (eRe) {} }',
    '',
    'var result = {',
    '  success: done && written.length > 0,',
    '  status: status,',
    '  renderError: renderErr,',
    '  frameCount: written.length,',
    '  sampleFiles: written.slice(0, 5),',
    '  outputFolder: folder.fsName,',
    '  filePattern: baseName + "_[#####].png",',
    '  chosenTemplate: chosenTpl,',
    '  templateIsHidden: templateIsHidden,',
    '  bitDepth: depth,',
    '  alphaMode: "' + alphaMode + '",',
    '  outputModuleApplied: omApplied,',
    '  outputModuleApplyError: omApplyErr,',
    '  settingsAfter: settingsAfter,',
    '  appliedRenderSettings: rsApplied ? rsName : null,',
    '  timeSpan: ts,',
    '  renderMs: endedAt - startedAt,',
    '  note: templateIsHidden ? "Used AE built-in hidden frame-export template (PNG + alpha). For a named/custom PNG preset, create one in AE and it will be preferred automatically." : null,',
    '  otherQueuedRestored: unqueuedDuringRun.length',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}

// ============================================================================
// 8.9 — render_prores (Phase 8) — discover-or-guide
// ============================================================================
//
// ProRes is a QuickTime codec. AE 26 cannot set the output Format/codec via
// setSettings (read-only), and no ProRes OM template ships by default, so this
// tool DISCOVERS installed ProRes templates and applies the best match. If none
// exists (or the named one is absent) it throws a clear, actionable error telling
// the user how to create the template once in AE — rather than failing silently.
// Pass quality (422 / 422HQ / 4444 / 4444XQ / proxy / lt) to bias template choice,
// or template to force an exact OM template name. macOS only for ProRes.

export function generateRenderProRes(params: {
  compId?: number;
  compName?: string;
  outputFolder?: string;
  fileName?: string;
  quality?: '422' | '422HQ' | '4444' | '4444XQ' | 'proxy' | 'lt';
  template?: string;
  renderSettings?: string;
  timeSpan?: 'workArea' | 'full';
  overwrite?: boolean;
}): string {
  const outputFolder   = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const fileName       = params.fileName ? escapeString(params.fileName) : '';
  const renderSettings = escapeString(params.renderSettings || 'Best Settings');
  const explicitTpl    = params.template ? escapeString(params.template) : '';
  const timeSpan       = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const overwrite      = params.overwrite === false ? 'false' : 'true';

  const qualityMap: Record<string, string> = {
    '422': '422', '422HQ': '422 HQ', '4444': '4444', '4444XQ': '4444 XQ', 'proxy': 'proxy', 'lt': ' LT'
  };
  const qualityToken = params.quality && qualityMap[params.quality] ? escapeString(qualityMap[params.quality]) : '';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    'function _lc(s) { return String(s).toLowerCase(); }',
    '',
    'var folderPath = "' + outputFolder + '";',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    '',
    'var baseName = "' + fileName + '";',
    'if (baseName === "") { baseName = sanitizeName(comp.name); }',
    'baseName = baseName.replace(/\\.(mov|mp4)$/i, "");',
    '',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) { qItem.render = false; unqueuedDuringRun.push(qi); }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    'var rsApplied = false;',
    'var rsName = "' + renderSettings + '";',
    'if (rsName !== "") { try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {} }',
    '',
    'var om = rqi.outputModule(1);',
    'var allTemplates = [];',
    'try { var _t = om.templates; for (var _ti = 0; _ti < _t.length; _ti++) { allTemplates.push(_t[_ti]); } } catch (eT) {}',
    '',
    'var explicitTpl = "' + explicitTpl + '";',
    'var qualityToken = "' + qualityToken + '";',
    'var proresTemplates = [];',
    'for (var _pi = 0; _pi < allTemplates.length; _pi++) { var _n = allTemplates[_pi]; if (/pro\\s*res|apple pro/i.test(_n)) { proresTemplates.push(_n); } }',
    '',
    'var chosenTpl = null;',
    'if (explicitTpl !== "") {',
    '  for (var _ei = 0; _ei < allTemplates.length; _ei++) { if (allTemplates[_ei] === explicitTpl) { chosenTpl = explicitTpl; break; } }',
    '  if (!chosenTpl) {',
    '    try { rqi.remove(); } catch (e0) {}',
    '    for (var _u0 = 0; _u0 < unqueuedDuringRun.length; _u0++) { try { var _i0 = unqueuedDuringRun[_u0]; if (_i0 <= rq.numItems) { rq.item(_i0).render = true; } } catch (e) {} }',
    '    app.endSuppressDialogs(false);',
    '    throw new Error("Output-module template \\"" + explicitTpl + "\\" not found. Templates seen: " + allTemplates.join(", "));',
    '  }',
    '} else {',
    '  if (qualityToken !== "") { for (var _qi = 0; _qi < proresTemplates.length; _qi++) { if (_lc(proresTemplates[_qi]).indexOf(_lc(qualityToken)) !== -1) { chosenTpl = proresTemplates[_qi]; break; } } }',
    '  if (!chosenTpl && proresTemplates.length > 0) { chosenTpl = proresTemplates[0]; }',
    '}',
    '',
    'if (!chosenTpl) {',
    '  try { rqi.remove(); } catch (e1) {}',
    '  for (var _u1 = 0; _u1 < unqueuedDuringRun.length; _u1++) { try { var _i1 = unqueuedDuringRun[_u1]; if (_i1 <= rq.numItems) { rq.item(_i1).render = true; } } catch (e) {} }',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("No ProRes output-module template installed (AE scripting cannot set the QuickTime/ProRes codec directly). Create one ONCE in AE: add the comp to the Render Queue, open Output Module Settings > Format: QuickTime > Video Codec: Apple ProRes 4444 (or 422 HQ) > OK, then the gear menu > Make Template, name it e.g. \\"ProRes 4444\\". Re-run with template=\\"ProRes 4444\\". Templates seen: " + allTemplates.join(", "));',
    '}',
    '',
    'var omApplied = false; var omApplyErr = null;',
    'try { om.applyTemplate(chosenTpl); omApplied = true; } catch (eOM) { omApplyErr = String(eOM); }',
    '',
    'var targetFile = new File(folder.fsName + "/" + baseName + ".mov");',
    'var preDeleted = false;',
    'if (' + overwrite + ' && targetFile.exists) { try { targetFile.remove(); preDeleted = true; } catch (eDel) {} }',
    'try { om.file = targetFile; } catch (eFile) {}',
    '',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") { rqi.timeSpanStart = comp.workAreaStart; rqi.timeSpanDuration = comp.workAreaDuration; }',
    'else { rqi.timeSpanStart = 0; rqi.timeSpanDuration = comp.duration; }',
    '',
    'var startedAt = (new Date()).getTime();',
    'var renderErr = null;',
    'try { rq.render(); } catch (eRender) { renderErr = String(eRender); }',
    'var endedAt = (new Date()).getTime();',
    '',
    'var status = String(rqi.status);',
    'var done = (rqi.status === RQItemStatus.DONE);',
    'var writtenFile = om.file;',
    'var writtenPath = writtenFile ? writtenFile.fsName : null;',
    'var writtenExists = !!(writtenFile && writtenFile.exists);',
    'var writtenSize = writtenExists ? writtenFile.length : 0;',
    '',
    'try { rqi.remove(); } catch (eRm) {}',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) { try { var idx = unqueuedDuringRun[ui]; if (idx <= rq.numItems) { rq.item(idx).render = true; } } catch (eRe) {} }',
    '',
    'var result = {',
    '  success: done && writtenExists,',
    '  status: status,',
    '  renderError: renderErr,',
    '  filePath: writtenPath,',
    '  fileExists: writtenExists,',
    '  fileSize: writtenSize,',
    '  chosenTemplate: chosenTpl,',
    '  proresTemplatesFound: proresTemplates,',
    '  outputModuleApplied: omApplied,',
    '  outputModuleApplyError: omApplyErr,',
    '  appliedRenderSettings: rsApplied ? rsName : null,',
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
// 8.11 — render_dpx_exr (Phase 8) — discover-or-guide
// ============================================================================
//
// OpenEXR / DPX are VFX delivery sequence formats. Same constraint as ProRes:
// AE 26 cannot set the format via setSettings and ships no EXR/DPX template, so
// this discovers an installed EXR (or DPX/Cineon) template and applies it, else
// throws clear guidance to create one. Writes <base>_[#####].<ext> and counts the
// frames actually written.

export function generateRenderDpxExr(params: {
  compId?: number;
  compName?: string;
  outputFolder?: string;
  fileName?: string;
  format?: 'exr' | 'dpx';
  template?: string;
  renderSettings?: string;
  timeSpan?: 'workArea' | 'full';
  overwrite?: boolean;
}): string {
  const outputFolder   = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const fileName       = params.fileName ? escapeString(params.fileName) : '';
  const renderSettings = escapeString(params.renderSettings || 'Best Settings');
  const explicitTpl    = params.template ? escapeString(params.template) : '';
  const format         = params.format === 'dpx' ? 'dpx' : 'exr';
  const ext            = format === 'dpx' ? 'dpx' : 'exr';
  const timeSpan       = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const overwrite      = params.overwrite === false ? 'false' : 'true';
  const matchRe        = format === 'dpx' ? '/dpx|cineon/i' : '/exr|openexr/i';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    'var folderPath = "' + outputFolder + '";',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    '',
    'var ext = "' + ext + '";',
    'var fmt = "' + format + '";',
    'var baseName = "' + fileName + '";',
    'if (baseName === "") { baseName = sanitizeName(comp.name); }',
    'baseName = baseName.replace(/\\.(exr|dpx)$/i, "").replace(/\\[#+\\]/g, "");',
    '',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) { qItem.render = false; unqueuedDuringRun.push(qi); }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    'var rsApplied = false;',
    'var rsName = "' + renderSettings + '";',
    'if (rsName !== "") { try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {} }',
    '',
    'var om = rqi.outputModule(1);',
    'var allTemplates = [];',
    'try { var _t = om.templates; for (var _ti = 0; _ti < _t.length; _ti++) { allTemplates.push(_t[_ti]); } } catch (eT) {}',
    '',
    'var explicitTpl = "' + explicitTpl + '";',
    'var fmtRe = ' + matchRe + ';',
    'var fmtTemplates = [];',
    'for (var _pi = 0; _pi < allTemplates.length; _pi++) { if (fmtRe.test(allTemplates[_pi])) { fmtTemplates.push(allTemplates[_pi]); } }',
    '',
    'var chosenTpl = null;',
    'if (explicitTpl !== "") {',
    '  for (var _ei = 0; _ei < allTemplates.length; _ei++) { if (allTemplates[_ei] === explicitTpl) { chosenTpl = explicitTpl; break; } }',
    '  if (!chosenTpl) {',
    '    try { rqi.remove(); } catch (e0) {}',
    '    for (var _u0 = 0; _u0 < unqueuedDuringRun.length; _u0++) { try { var _i0 = unqueuedDuringRun[_u0]; if (_i0 <= rq.numItems) { rq.item(_i0).render = true; } } catch (e) {} }',
    '    app.endSuppressDialogs(false);',
    '    throw new Error("Output-module template \\"" + explicitTpl + "\\" not found. Templates seen: " + allTemplates.join(", "));',
    '  }',
    '} else if (fmtTemplates.length > 0) { chosenTpl = fmtTemplates[0]; }',
    '',
    'if (!chosenTpl) {',
    '  try { rqi.remove(); } catch (e1) {}',
    '  for (var _u1 = 0; _u1 < unqueuedDuringRun.length; _u1++) { try { var _i1 = unqueuedDuringRun[_u1]; if (_i1 <= rq.numItems) { rq.item(_i1).render = true; } } catch (e) {} }',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("No " + fmt.toUpperCase() + " output-module template installed (AE scripting cannot set the sequence format directly). Create one ONCE in AE: add the comp to the Render Queue, Output Module Settings > Format: " + (fmt === "dpx" ? "DPX/Cineon Sequence" : "OpenEXR Sequence") + " > OK, gear menu > Make Template, name it. Re-run with template=\\"...\\". Templates seen: " + allTemplates.join(", "));',
    '}',
    '',
    'var omApplied = false; var omApplyErr = null;',
    'try { om.applyTemplate(chosenTpl); omApplied = true; } catch (eOM) { omApplyErr = String(eOM); }',
    '',
    'var targetFile = new File(folder.fsName + "/" + baseName + "_[#####]." + ext);',
    'try { om.file = targetFile; } catch (eFile) {}',
    '',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") { rqi.timeSpanStart = comp.workAreaStart; rqi.timeSpanDuration = comp.workAreaDuration; }',
    'else { rqi.timeSpanStart = 0; rqi.timeSpanDuration = comp.duration; }',
    '',
    'if (' + overwrite + ') {',
    '  try { var existing = folder.getFiles(baseName + "_*." + ext); for (var di = 0; di < existing.length; di++) { try { existing[di].remove(); } catch (eD) {} } } catch (eClean) {}',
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
    'var written = [];',
    'try { var files = folder.getFiles(baseName + "_*." + ext); for (var fi = 0; fi < files.length; fi++) { written.push(files[fi].name); } } catch (eList) {}',
    '',
    'try { rqi.remove(); } catch (eRm) {}',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) { try { var idx = unqueuedDuringRun[ui]; if (idx <= rq.numItems) { rq.item(idx).render = true; } } catch (eRe) {} }',
    '',
    'var result = {',
    '  success: done && written.length > 0,',
    '  status: status,',
    '  renderError: renderErr,',
    '  format: fmt,',
    '  frameCount: written.length,',
    '  sampleFiles: written.slice(0, 5),',
    '  outputFolder: folder.fsName,',
    '  filePattern: baseName + "_[#####]." + ext,',
    '  chosenTemplate: chosenTpl,',
    '  formatTemplatesFound: fmtTemplates,',
    '  outputModuleApplied: omApplied,',
    '  outputModuleApplyError: omApplyErr,',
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

// ============================================================================
// 8.12 — send_to_ame (Phase 8)
// ============================================================================
//
// renderQueue.queueInAME() hands the render queue to Adobe Media Encoder. It is
// BROKEN on macOS AE 2025+ (Adobe bug, logged in bugs.md) but works on Windows.
// So: on Windows we queue to AME; on macOS we warn and (by default) fall back to
// a native AE render queue render so the user still gets output. The platform,
// method used, and a clear warning are always returned.

export function generateSendToAme(params: {
  compId?: number;
  compName?: string;
  outputFolder?: string;
  fileName?: string;
  outputModule?: string;
  renderSettings?: string;
  renderImmediately?: boolean;
  fallbackNativeRender?: boolean;
  timeSpan?: 'workArea' | 'full';
  overwrite?: boolean;
}): string {
  const outputFolder   = escapeString(params.outputFolder || DEFAULT_RENDER_FOLDER);
  const fileName       = params.fileName ? escapeString(params.fileName) : '';
  const outputModule   = params.outputModule ? escapeString(params.outputModule) : '';
  const renderSettings = escapeString(params.renderSettings || 'Best Settings');
  const renderNow      = params.renderImmediately === true ? 'true' : 'false';
  const fallbackRender = params.fallbackNativeRender === false ? 'false' : 'true';
  const timeSpan       = params.timeSpan === 'workArea' ? 'workArea' : 'full';
  const overwrite      = params.overwrite === false ? 'false' : 'true';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    'var _isMac = (String($.os).indexOf("Mac") !== -1 || String($.os).indexOf("Macintosh") !== -1);',
    '',
    'var folderPath = "' + outputFolder + '";',
    'var folder = new Folder(folderPath);',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    'var baseName = "' + fileName + '";',
    'if (baseName === "") { baseName = sanitizeName(comp.name); }',
    '',
    'var rq = app.project.renderQueue;',
    'var unqueuedDuringRun = [];',
    'for (var qi = 1; qi <= rq.numItems; qi++) {',
    '  var qItem = rq.item(qi);',
    '  if (qItem.status === RQItemStatus.QUEUED) { qItem.render = false; unqueuedDuringRun.push(qi); }',
    '}',
    '',
    'var rqi = rq.items.add(comp);',
    'var rsApplied = false; var rsName = "' + renderSettings + '";',
    'if (rsName !== "") { try { rqi.applyTemplate(rsName); rsApplied = true; } catch (eRS) {} }',
    'var om = rqi.outputModule(1);',
    'var omApplied = false; var omName = "' + outputModule + '";',
    'if (omName !== "") { try { om.applyTemplate(omName); omApplied = true; } catch (eOM) {} }',
    'var targetFile = new File(folder.fsName + "/" + baseName);',
    'var preDeleted = false;',
    'if (' + overwrite + ' && targetFile.exists) { try { targetFile.remove(); preDeleted = true; } catch (eDel) {} }',
    'try { om.file = targetFile; } catch (eFile) {}',
    'var ts = "' + timeSpan + '";',
    'if (ts === "workArea") { rqi.timeSpanStart = comp.workAreaStart; rqi.timeSpanDuration = comp.workAreaDuration; }',
    'else { rqi.timeSpanStart = 0; rqi.timeSpanDuration = comp.duration; }',
    '',
    'var method = null; var ameQueued = false; var ameError = null; var renderErr = null;',
    'var done = false; var status = null; var writtenPath = null; var writtenExists = false; var writtenSize = 0;',
    'var warning = null; var renderMs = 0;',
    '',
    'if (!_isMac) {',
    '  method = "ame";',
    '  try { rq.queueInAME(' + renderNow + '); ameQueued = true; } catch (eAme) { ameError = String(eAme); }',
    '  status = String(rqi.status);',
    '} else {',
    '  warning = "queueInAME is broken on macOS AE 2025+ (Adobe bug). ";',
    '  if (' + fallbackRender + ') {',
    '    method = "native-fallback";',
    '    warning = warning + "Rendered natively via the AE render queue instead.";',
    '    var startedAt = (new Date()).getTime();',
    '    try { rq.render(); } catch (eR) { renderErr = String(eR); }',
    '    renderMs = (new Date()).getTime() - startedAt;',
    '    status = String(rqi.status);',
    '    done = (rqi.status === RQItemStatus.DONE);',
    '    var wf = om.file; writtenPath = wf ? wf.fsName : null; writtenExists = !!(wf && wf.exists); writtenSize = writtenExists ? wf.length : 0;',
    '    try { rqi.remove(); } catch (eRm) {}',
    '  } else {',
    '    method = "none";',
    '    warning = warning + "No render performed (fallbackNativeRender=false). Use render_composition / render_h264_advanced for output, or in AE: File > Export > Add to Adobe Media Encoder Queue manually.";',
    '    try { rqi.remove(); } catch (eRm2) {}',
    '  }',
    '}',
    '',
    'for (var ui = 0; ui < unqueuedDuringRun.length; ui++) { try { var idx = unqueuedDuringRun[ui]; if (idx <= rq.numItems) { rq.item(idx).render = true; } } catch (eRe) {} }',
    '',
    'var result = {',
    '  success: (method === "ame" ? ameQueued : (method === "native-fallback" ? (done && writtenExists) : false)),',
    '  platform: (_isMac ? "macos" : "windows"),',
    '  method: method,',
    '  ameQueued: ameQueued,',
    '  ameError: ameError,',
    '  renderError: renderErr,',
    '  status: status,',
    '  filePath: writtenPath,',
    '  fileExists: writtenExists,',
    '  fileSize: writtenSize,',
    '  renderMs: renderMs,',
    '  appliedRenderSettings: rsApplied ? rsName : null,',
    '  appliedOutputModule: omApplied ? omName : null,',
    '  preDeleted: preDeleted,',
    '  warning: warning,',
    '  otherQueuedRestored: unqueuedDuringRun.length',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');

  return script;
}
