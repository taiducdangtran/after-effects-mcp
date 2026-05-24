/**
 * Library Generators — Phase 2 of the TGLT MOGRT pipeline.
 *
 *   2.2 mogrtify_existing_aep — open an existing .aep, expose default props on
 *       the chosen comp, export it as MOGRT, close the project.
 *
 * Safety contract (the trade-off was deliberate, not accidental):
 *   - Refuses to run if the current project has unsaved changes (app.project.dirty),
 *     unless force=true is set. Opening a new project would otherwise discard
 *     the user's in-progress work.
 *   - Always closes WITHOUT saving — we never mutate the source .aep on disk.
 *   - Restores the previously-open project at the end (if it had a file path).
 *
 * Auto-expose strategy: when autoExposeProperties is true, walks the chosen
 * comp's layers and exposes (a) every text layer's Source Text, (b) every
 * shape-layer fill colour. This produces a usable but coarse MOGRT — finer
 * control should use add_property_to_essential_graphics manually and skip auto.
 *
 * Same ES3 / no-undo-wrap / suppress-dialogs conventions as Phase 0–1.
 */

import { escapeString } from './helpers.js';

export function generateMogrtifyExistingAep(params: {
  aepPath: string;                // full filesystem path to the .aep
  compIndex?: number;             // 1-based comp index in the opened project
  compName?: string;              // alternative to compIndex
  outputFolder?: string;          // defaults to ~/Documents/ae-mcp-output/mogrt
  fileName?: string;              // base name; defaults to "<aepBaseName>__<compName>"
  templateName?: string;          // MOGRT display name; defaults to fileName
  autoExposeProperties?: boolean; // default true
  force?: boolean;                // proceed even if current project is dirty. default false
  closeWithoutRestore?: boolean;  // don't reopen the prior project. default false
}): string {
  const aepPath = escapeString(params.aepPath);
  const compIndex = params.compIndex ?? 0;
  const compName = params.compName ? escapeString(params.compName) : '';
  const outputFolder = escapeString(params.outputFolder || '~/Documents/ae-mcp-output/mogrt');
  const fileName = params.fileName ? escapeString(params.fileName) : '';
  const templateName = params.templateName ? escapeString(params.templateName) : '';
  const autoExpose = params.autoExposeProperties !== false ? 'true' : 'false';
  const force = params.force ? 'true' : 'false';
  const restorePrior = params.closeWithoutRestore ? 'false' : 'true';

  return [
    'app.beginSuppressDialogs();',
    '',
    '// Sanitize a filename component (Unicode-safe, only strip path-illegal chars).',
    'function sanitizeName(s) {',
    '  return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_");',
    '}',
    '',
    '// ─── Safety: refuse if current project is dirty (and force is false) ──────',
    'var priorProjectPath = null;',
    'if (app.project) {',
    '  if (app.project.dirty && !' + force + ') {',
    '    throw new Error("Current project has unsaved changes. Save it or pass force=true to discard.");',
    '  }',
    '  if (app.project.file) { priorProjectPath = app.project.file.fsName; }',
    '}',
    '',
    '// ─── Open the source .aep ─────────────────────────────────────────────────',
    'var aepFile = new File("' + aepPath + '");',
    'if (!aepFile.exists) {',
    '  throw new Error("AEP file not found: " + aepFile.fsName);',
    '}',
    'app.open(aepFile);',
    'if (!app.project) {',
    '  throw new Error("app.open did not produce a project (file may be corrupt or AE busy).");',
    '}',
    '',
    '// ─── Find the target comp ─────────────────────────────────────────────────',
    'var targetCompIndex = ' + compIndex + ';',
    'var targetCompName = "' + compName + '";',
    'var comp = null;',
    'if (targetCompName !== "") {',
    '  for (var i = 1; i <= app.project.numItems; i++) {',
    '    var it = app.project.item(i);',
    '    if (it instanceof CompItem && it.name === targetCompName) { comp = it; break; }',
    '  }',
    '  if (!comp) throw new Error("Comp not found by name in AEP: " + targetCompName);',
    '} else if (targetCompIndex > 0) {',
    '  // Walk items and pick the Nth CompItem.',
    '  var cIdx = 0;',
    '  for (var i2 = 1; i2 <= app.project.numItems; i2++) {',
    '    var it2 = app.project.item(i2);',
    '    if (it2 instanceof CompItem) {',
    '      cIdx++;',
    '      if (cIdx === targetCompIndex) { comp = it2; break; }',
    '    }',
    '  }',
    '  if (!comp) throw new Error("Comp index out of range: " + targetCompIndex);',
    '} else {',
    '  // Default: first CompItem encountered.',
    '  for (var i3 = 1; i3 <= app.project.numItems; i3++) {',
    '    var it3 = app.project.item(i3);',
    '    if (it3 instanceof CompItem) { comp = it3; break; }',
    '  }',
    '  if (!comp) throw new Error("AEP has no CompItem to mogrtify.");',
    '}',
    '',
    'comp.openInViewer();',
    'var compNameStr = comp.name;',
    'var preExposed = comp.motionGraphicsTemplateControllerCount;',
    '',
    '// ─── Auto-expose default properties ───────────────────────────────────────',
    'var exposed = [];',
    'if (' + autoExpose + ') {',
    '  for (var li = 1; li <= comp.numLayers; li++) {',
    '    var layer = comp.layer(li);',
    '    // (a) text layers → Source Text',
    '    if (layer.matchName === "ADBE Text Layer") {',
    '      var txtProp = layer.property("ADBE Text Properties").property("ADBE Text Document");',
    '      var ca = false;',
    '      try { ca = txtProp.canAddToMotionGraphicsTemplate(comp); } catch (eA) {}',
    '      if (ca) {',
    '        try { txtProp.addToMotionGraphicsTemplateAs(comp, layer.name); exposed.push({ layer: layer.name, prop: "Source Text" }); } catch (eB) {}',
    '      }',
    '    }',
    '    // (b) shape layers → first fill colour, if any',
    '    if (layer.matchName === "ADBE Vector Layer") {',
    '      try {',
    '        var rootGroup = layer.property("ADBE Root Vectors Group");',
    '        if (rootGroup && rootGroup.numProperties > 0) {',
    '          var firstGroup = rootGroup.property(1);',
    '          if (firstGroup && firstGroup.property("ADBE Vectors Group")) {',
    '            var inner = firstGroup.property("ADBE Vectors Group");',
    '            for (var ii = 1; ii <= inner.numProperties; ii++) {',
    '              var sub = inner.property(ii);',
    '              if (sub && sub.matchName === "ADBE Vector Graphic - Fill") {',
    '                var fillCol = sub.property("ADBE Vector Fill Color");',
    '                if (fillCol) {',
    '                  var cb = false; try { cb = fillCol.canAddToMotionGraphicsTemplate(comp); } catch (eC) {}',
    '                  if (cb) {',
    '                    try { fillCol.addToMotionGraphicsTemplateAs(comp, layer.name + " Color"); exposed.push({ layer: layer.name, prop: "Fill Color" }); } catch (eD) {}',
    '                  }',
    '                }',
    '                break;',
    '              }',
    '            }',
    '          }',
    '        }',
    '      } catch (eE) {}',
    '    }',
    '  }',
    '}',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    '',
    '// ─── Resolve output path + template name ──────────────────────────────────',
    '// Default fileName = "<aepBaseName>__<compName>" so multiple comps in one AEP',
    '// stay distinguishable on disk.',
    'var aepBase = aepFile.name.replace(/\\.[aA][eE][pP]$/, "");',
    'var rawFileName = "' + fileName + '";',
    'var rawTemplateName = "' + templateName + '";',
    'var baseName = sanitizeName(rawFileName !== "" ? rawFileName : (aepBase + "__" + compNameStr));',
    'if (baseName.length >= 6 && baseName.substring(baseName.length - 6).toLowerCase() === ".mogrt") {',
    '  baseName = baseName.substring(0, baseName.length - 6);',
    '}',
    'var tmplName = sanitizeName(rawTemplateName !== "" ? rawTemplateName : baseName);',
    '',
    'var folder = new Folder("' + outputFolder + '");',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) {',
    '  throw new Error("Could not create output folder: " + folder.fsName);',
    '}',
    '',
    '// ─── Export MOGRT ─────────────────────────────────────────────────────────',
    '// Same gotchas as export_as_mogrt: path is a FOLDER, set template name first,',
    '// capture scalars BEFORE the call (it invalidates the comp reference).',
    'try { comp.motionGraphicsTemplateName = tmplName; } catch (eName) {}',
    '',
    'var exportReturned = false;',
    'var exportErr = null;',
    'if (egCount === 0) {',
    '  exportErr = "egCount=0: AE refuses to export a MOGRT with no exposed properties. Re-run with autoExposeProperties=true or expose properties manually first.";',
    '} else {',
    '  try {',
    '    exportReturned = comp.exportAsMotionGraphicsTemplate(true, folder.fsName);',
    '  } catch (eExp) {',
    '    exportErr = String(eExp);',
    '  }',
    '}',
    '',
    'var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    'var fileExists = outFile.exists;',
    'var fileSize = fileExists ? outFile.length : 0;',
    '',
    '// ─── Close project; restore prior if applicable ───────────────────────────',
    'var closedOK = false;',
    'try {',
    '  app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);',
    '  closedOK = true;',
    '} catch (eClose) {}',
    '',
    'var restoredPrior = false;',
    'if (' + restorePrior + ' && priorProjectPath) {',
    '  try {',
    '    var priorFile = new File(priorProjectPath);',
    '    if (priorFile.exists) { app.open(priorFile); restoredPrior = true; }',
    '  } catch (eReopen) {}',
    '}',
    '',
    'var result = {',
    '  success: exportReturned && fileExists && !exportErr,',
    '  exportReturned: exportReturned,',
    '  exportError: exportErr,',
    '  aepPath: aepFile.fsName,',
    '  compName: compNameStr,',
    '  templateName: tmplName,',
    '  filePath: outFile.fsName,',
    '  fileExists: fileExists,',
    '  fileSize: fileSize,',
    '  preExposed: preExposed,',
    '  exposedNow: egCount,',
    '  exposedAdded: exposed,',
    '  closedSource: closedOK,',
    '  priorProjectPath: priorProjectPath,',
    '  restoredPrior: restoredPrior',
    '};',
    'app.endSuppressDialogs(false);',
    'result;'
  ].join('\n');
}
