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
const DEFAULT_MOGRT_FOLDER = '~/Documents/ae-mcp-output/mogrt';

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
