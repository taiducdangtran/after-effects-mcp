/**
 * Template Cards Generators — Phase 2.5 of the TGLT MOGRT pipeline.
 *
 *   2.5 create_end_card_mogrt   — outro/end-card with title + subtitle +
 *                                  channel name + CTA button shape.
 *   2.5 create_logo_reveal_mogrt — logo reveal with scale-up + fade-in
 *                                  animation and a brand tagline.
 *
 * Audit_library_coverage (mogrtOnly:true) showed these two categories at 0
 * MOGRT in the TGLT catalog (intro_outro = 1406 files but 0 MOGRT;
 * logo_reveal = 13 files, 0 MOGRT). These generators close that gap.
 *
 * Each tool BUILDS the comp + AUTO-EXPOSES editable EG properties + (if
 * autoExport=true) calls exportAsMotionGraphicsTemplate inline. End-to-end
 * convenience — one call from "idea" to ".mogrt on disk".
 *
 * Same ES3 / no-undo-wrap / suppress-dialogs conventions as Phase 0–3.
 * Same exportAsMotionGraphicsTemplate gotchas: path=folder, set
 * motionGraphicsTemplateName first, capture comp scalars BEFORE export.
 */

import { escapeString } from './helpers.js';

const DEFAULT_MOGRT_FOLDER = '~/Documents/ae-mcp-output/mogrt';

function rgb01Array(c: [number, number, number]): string {
  return '[' + c[0] + ', ' + c[1] + ', ' + c[2] + ', 1]';
}

// ============================================================================
// 2.5a — create_end_card_mogrt
// ============================================================================

export function generateCreateEndCardMogrt(params: {
  compName?: string;
  width?: number;
  height?: number;
  frameRate?: number;
  duration?: number;
  titleText?: string;
  subtitleText?: string;
  channelText?: string;
  backgroundColor?: [number, number, number]; // rgb 0..1
  buttonColor?: [number, number, number];     // rgb 0..1
  headingFont?: string;                       // PostScript name
  bodyFont?: string;
  autoExport?: boolean;                       // default true
  outputFolder?: string;
  templateName?: string;                      // MOGRT name shown in Premiere
}): string {
  const compName     = escapeString(params.compName     || 'TGLT_EndCard');
  const w            = Math.round(params.width  || 1920);
  const h            = Math.round(params.height || 1080);
  const fps          = params.frameRate || 30;
  const dur          = params.duration || 5;
  const titleText    = escapeString(params.titleText    || 'Cảm ơn đã xem');
  const subtitleText = escapeString(params.subtitleText || 'Subscribe để xem thêm video hay');
  const channelText  = escapeString(params.channelText  || 'Thế Giới Lọc Tổng');
  const bgCol        = rgb01Array(params.backgroundColor || [0.059, 0.067, 0.082]);
  const btCol        = rgb01Array(params.buttonColor     || [0.784, 0.063, 0.188]);
  const headingFont  = escapeString(params.headingFont || 'SVN-Gilroy');
  const bodyFont     = escapeString(params.bodyFont    || 'BeVietnamPro-Regular');
  const autoExport   = params.autoExport !== false ? 'true' : 'false';
  const outputFolder = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const templateName = escapeString(params.templateName || params.compName || 'TGLT End Card');

  return [
    'app.beginSuppressDialogs();',
    '',
    '// Helper to sanitize filename component',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    '// ─── Build comp ──────────────────────────────────────────────────────────',
    'var compNameStr = "' + compName + '";',
    '// Remove pre-existing comp of same name to make idempotent',
    'for (var i = app.project.numItems; i >= 1; i--) {',
    '  var it = app.project.item(i);',
    '  if (it instanceof CompItem && it.name === compNameStr) it.remove();',
    '}',
    'var comp = app.project.items.addComp(compNameStr, ' + w + ', ' + h + ', 1, ' + dur + ', ' + fps + ');',
    'comp.openInViewer();',
    '',
    '// ─── Layer: background solid ─────────────────────────────────────────────',
    'var bgCol = ' + bgCol + ';',
    'var bg = comp.layers.addSolid([bgCol[0], bgCol[1], bgCol[2]], "Background", comp.width, comp.height, 1);',
    '',
    '// ─── Layer: CTA button shape (rounded rect placed below subtitle) ────────',
    'var btCol = ' + btCol + ';',
    'var button = comp.layers.addShape();',
    'button.name = "CTA Button";',
    'var btnContents = button.property("ADBE Root Vectors Group");',
    'var btnGroup = btnContents.addProperty("ADBE Vector Group");',
    'btnGroup.name = "ButtonShape";',
    'var btnGc = btnGroup.property("ADBE Vectors Group");',
    'var btnRect = btnGc.addProperty("ADBE Vector Shape - Rect");',
    'var buttonW = Math.round(comp.width * 0.28);',
    'var buttonH = Math.round(comp.height * 0.08);',
    'btnRect.property("ADBE Vector Rect Size").setValue([buttonW, buttonH]);',
    'try { btnRect.property("ADBE Vector Rect Roundness").setValue(Math.min(40, buttonH/2)); } catch (eRound) {}',
    'var btnFill = btnGc.addProperty("ADBE Vector Graphic - Fill");',
    'btnFill.property("ADBE Vector Fill Color").setValue([btCol[0], btCol[1], btCol[2], 1]);',
    'button.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width/2, comp.height * 0.62]);',
    '',
    '// ─── Layer: title text ───────────────────────────────────────────────────',
    'var title = comp.layers.addText("' + titleText + '");',
    'title.name = "Title";',
    'var titleDoc = title.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { titleDoc.font = "' + headingFont + '"; } catch (eF1) {}',
    'titleDoc.fontSize = Math.round(comp.height * 0.10);',
    'titleDoc.fillColor = [1, 1, 1];',
    'titleDoc.justification = ParagraphJustification.CENTER_JUSTIFY;',
    'title.property("ADBE Text Properties").property("ADBE Text Document").setValue(titleDoc);',
    'title.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width/2, comp.height * 0.30]);',
    '',
    '// ─── Layer: subtitle text ────────────────────────────────────────────────',
    'var subtitle = comp.layers.addText("' + subtitleText + '");',
    'subtitle.name = "Subtitle";',
    'var subDoc = subtitle.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { subDoc.font = "' + bodyFont + '"; } catch (eF2) {}',
    'subDoc.fontSize = Math.round(comp.height * 0.045);',
    'subDoc.fillColor = [0.95, 0.95, 0.95];',
    'subDoc.justification = ParagraphJustification.CENTER_JUSTIFY;',
    'subtitle.property("ADBE Text Properties").property("ADBE Text Document").setValue(subDoc);',
    'subtitle.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width/2, comp.height * 0.46]);',
    '',
    '// ─── Layer: channel name text (centered inside button) ───────────────────',
    'var channel = comp.layers.addText("' + channelText + '");',
    'channel.name = "Channel";',
    'var chDoc = channel.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { chDoc.font = "' + headingFont + '"; } catch (eF3) {}',
    'chDoc.fontSize = Math.round(comp.height * 0.035);',
    'chDoc.fillColor = [1, 1, 1];',
    'chDoc.justification = ParagraphJustification.CENTER_JUSTIFY;',
    'channel.property("ADBE Text Properties").property("ADBE Text Document").setValue(chDoc);',
    'channel.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width/2, comp.height * 0.625]);',
    '',
    '// ─── Auto-expose 4 properties to Essential Graphics ──────────────────────',
    'var exposeAttempts = [',
    '  { layer: title,    prop: title.property("ADBE Text Properties").property("ADBE Text Document"),    label: "Title" },',
    '  { layer: subtitle, prop: subtitle.property("ADBE Text Properties").property("ADBE Text Document"), label: "Subtitle" },',
    '  { layer: channel,  prop: channel.property("ADBE Text Properties").property("ADBE Text Document"),  label: "Channel" },',
    '  { layer: button,   prop: btnFill.property("ADBE Vector Fill Color"),                                label: "Button Color" }',
    '];',
    'var exposed = [];',
    'for (var ei = 0; ei < exposeAttempts.length; ei++) {',
    '  var a = exposeAttempts[ei];',
    '  var canAdd = false;',
    '  try { canAdd = a.prop.canAddToMotionGraphicsTemplate(comp); } catch (eCA) {}',
    '  if (canAdd) {',
    '    try { a.prop.addToMotionGraphicsTemplateAs(comp, a.label); exposed.push(a.label); } catch (eAdd) {}',
    '  }',
    '}',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    '',
    '// ─── Optional: auto-export to .mogrt ─────────────────────────────────────',
    'var exportResult = null;',
    'if (' + autoExport + ') {',
    '  var folder = new Folder("' + outputFolder + '");',
    '  if (!folder.exists) { folder.create(); }',
    '  if (folder.exists) {',
    '    var tmplName = sanitizeName("' + templateName + '");',
    '    try { comp.motionGraphicsTemplateName = tmplName; } catch (eName) {}',
    '    var exportReturned = false;',
    '    try { exportReturned = comp.exportAsMotionGraphicsTemplate(true, folder.fsName); } catch (eExp) {}',
    '    // Capture comp scalars BEFORE the post-export read (comp reference is now invalid)',
    '    var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    '    exportResult = {',
    '      exportReturned: !!exportReturned,',
    '      templateName: tmplName,',
    '      filePath: outFile.fsName,',
    '      fileExists: outFile.exists,',
    '      fileSize: outFile.exists ? outFile.length : 0',
    '    };',
    '  } else {',
    '    exportResult = { exportReturned: false, error: "Could not create output folder: " + folder.fsName };',
    '  }',
    '}',
    'app.endSuppressDialogs(false);',
    '',
    '({',
    '  compName: compNameStr,',
    '  width: ' + w + ', height: ' + h + ', frameRate: ' + fps + ', duration: ' + dur + ',',
    '  layers: 5,',
    '  exposedCount: egCount,',
    '  exposedProperties: exposed,',
    '  autoExport: ' + autoExport + ',',
    '  output: exportResult',
    '});'
  ].join('\n');
}

// ============================================================================
// 2.5b — create_logo_reveal_mogrt
// ============================================================================

export function generateCreateLogoRevealMogrt(params: {
  compName?: string;
  width?: number;
  height?: number;
  frameRate?: number;
  duration?: number;
  logoPath?: string;             // absolute path to PNG/SVG; if null/missing, uses text placeholder
  brandText?: string;            // tagline shown after logo reveal
  brandFont?: string;
  backgroundColor?: [number, number, number];
  autoExport?: boolean;
  outputFolder?: string;
  templateName?: string;
}): string {
  const compName    = escapeString(params.compName    || 'TGLT_LogoReveal');
  const w           = Math.round(params.width  || 1920);
  const h           = Math.round(params.height || 1080);
  const fps         = params.frameRate || 30;
  const dur         = params.duration || 3;
  const logoPath    = params.logoPath ? escapeString(params.logoPath) : '';
  const brandText   = escapeString(params.brandText   || 'THẾ GIỚI LỌC TỔNG');
  const brandFont   = escapeString(params.brandFont   || 'SVN-Gilroy');
  const bgCol       = rgb01Array(params.backgroundColor || [0.059, 0.067, 0.082]);
  const autoExport  = params.autoExport !== false ? 'true' : 'false';
  const outputFolder = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const templateName = escapeString(params.templateName || params.compName || 'TGLT Logo Reveal');

  return [
    'app.beginSuppressDialogs();',
    '',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    'var compNameStr = "' + compName + '";',
    'for (var i = app.project.numItems; i >= 1; i--) {',
    '  var it = app.project.item(i);',
    '  if (it instanceof CompItem && it.name === compNameStr) it.remove();',
    '}',
    'var comp = app.project.items.addComp(compNameStr, ' + w + ', ' + h + ', 1, ' + dur + ', ' + fps + ');',
    'comp.openInViewer();',
    '',
    '// Background',
    'var bgCol = ' + bgCol + ';',
    'var bg = comp.layers.addSolid([bgCol[0], bgCol[1], bgCol[2]], "Background", comp.width, comp.height, 1);',
    '',
    '// Logo layer — either imported PNG/SVG or a TEXT placeholder',
    'var logoLayer = null;',
    'var logoSourceUsed = "text";',
    'var logoPath = "' + logoPath + '";',
    'if (logoPath !== "") {',
    '  try {',
    '    var logoFile = new File(logoPath);',
    '    if (logoFile.exists) {',
    '      var importOpts = new ImportOptions(logoFile);',
    '      var logoItem = app.project.importFile(importOpts);',
    '      logoLayer = comp.layers.add(logoItem);',
    '      logoLayer.name = "Logo";',
    '      logoSourceUsed = "file";',
    '    }',
    '  } catch (eImp) {}',
    '}',
    'if (!logoLayer) {',
    '  // Fallback: text "LOGO" placeholder',
    '  logoLayer = comp.layers.addText("LOGO");',
    '  logoLayer.name = "Logo";',
    '  var ldoc = logoLayer.property("ADBE Text Properties").property("ADBE Text Document").value;',
    '  try { ldoc.font = "' + brandFont + '"; } catch (eF) {}',
    '  ldoc.fontSize = Math.round(comp.height * 0.20);',
    '  ldoc.fillColor = [1, 1, 1];',
    '  ldoc.justification = ParagraphJustification.CENTER_JUSTIFY;',
    '  logoLayer.property("ADBE Text Properties").property("ADBE Text Document").setValue(ldoc);',
    '}',
    'logoLayer.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width/2, comp.height * 0.42]);',
    '',
    '// Reveal animation: scale 0 → 100% + opacity 0 → 100 over first 1 second.',
    '// We skip setTemporalEaseAtKey here because spatial-property ease array',
    '// dimensionality varies across AE 3D-toggle states (caused setTemporalEase',
    '// crashes in early Phase 0 testing — see bug #8 in commit 79eaaef). Linear',
    '// keyframes are visually acceptable for a 1-second reveal.',
    'var scaleProp = logoLayer.property("ADBE Transform Group").property("ADBE Scale");',
    'scaleProp.setValueAtTime(0,   [0,   0]);',
    'scaleProp.setValueAtTime(1.0, [100, 100]);',
    'var opacityProp = logoLayer.property("ADBE Transform Group").property("ADBE Opacity");',
    'opacityProp.setValueAtTime(0,    0);',
    'opacityProp.setValueAtTime(0.5,  100);',
    '',
    '// Brand tagline — appears after 1.2s with fade-in',
    'var brand = comp.layers.addText("' + brandText + '");',
    'brand.name = "Brand";',
    'var bdoc = brand.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { bdoc.font = "' + brandFont + '"; } catch (eFB) {}',
    'bdoc.fontSize = Math.round(comp.height * 0.05);',
    'bdoc.fillColor = [1, 1, 1];',
    'bdoc.justification = ParagraphJustification.CENTER_JUSTIFY;',
    'brand.property("ADBE Text Properties").property("ADBE Text Document").setValue(bdoc);',
    'brand.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width/2, comp.height * 0.62]);',
    'var brandOpacity = brand.property("ADBE Transform Group").property("ADBE Opacity");',
    'brandOpacity.setValueAtTime(1.2, 0);',
    'brandOpacity.setValueAtTime(2.0, 100);',
    '',
    '// Auto-expose 2 properties: Brand text + Background color',
    'var exposed = [];',
    'var brandProp = brand.property("ADBE Text Properties").property("ADBE Text Document");',
    'try {',
    '  if (brandProp.canAddToMotionGraphicsTemplate(comp)) {',
    '    brandProp.addToMotionGraphicsTemplateAs(comp, "Brand"); exposed.push("Brand");',
    '  }',
    '} catch (eE1) {}',
    '// Background fill color is on a Solid — expose via the "Color" property of the AVLayer source isn\\\'t straightforward.',
    '// Skip BG expose; user can re-color by replacing solid manually if needed.',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    '',
    'var exportResult = null;',
    'if (' + autoExport + ') {',
    '  var folder = new Folder("' + outputFolder + '");',
    '  if (!folder.exists) { folder.create(); }',
    '  if (folder.exists) {',
    '    var tmplName = sanitizeName("' + templateName + '");',
    '    try { comp.motionGraphicsTemplateName = tmplName; } catch (eName) {}',
    '    var exportReturned = false;',
    '    try { exportReturned = comp.exportAsMotionGraphicsTemplate(true, folder.fsName); } catch (eExp) {}',
    '    var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    '    exportResult = {',
    '      exportReturned: !!exportReturned,',
    '      templateName: tmplName,',
    '      filePath: outFile.fsName,',
    '      fileExists: outFile.exists,',
    '      fileSize: outFile.exists ? outFile.length : 0',
    '    };',
    '  } else {',
    '    exportResult = { exportReturned: false, error: "Could not create output folder: " + folder.fsName };',
    '  }',
    '}',
    'app.endSuppressDialogs(false);',
    '',
    '({',
    '  compName: compNameStr,',
    '  width: ' + w + ', height: ' + h + ', frameRate: ' + fps + ', duration: ' + dur + ',',
    '  logoSource: logoSourceUsed,',
    '  exposedCount: egCount,',
    '  exposedProperties: exposed,',
    '  autoExport: ' + autoExport + ',',
    '  output: exportResult',
    '});'
  ].join('\n');
}
