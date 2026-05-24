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

// ============================================================================
// 2.4 — create_lower_third_v2
// ============================================================================
//
// Lower-third with slide-in animation. Wraps the manual scaffold used in the
// Phase 1 production-flow test into a one-shot tool. Default layout is the
// TGLT lower-third pattern (background bar + name + subtitle), positioned in
// the lower-left third of the frame.

export function generateCreateLowerThirdV2(params: {
  compName?: string;
  width?: number;
  height?: number;
  frameRate?: number;
  duration?: number;
  nameText?: string;
  subtitleText?: string;
  backgroundColor?: [number, number, number]; // bar fill, default brand primary
  textColor?: [number, number, number];        // name + subtitle fill, default white
  headingFont?: string;
  bodyFont?: string;
  autoExport?: boolean;
  outputFolder?: string;
  templateName?: string;
}): string {
  const compName     = escapeString(params.compName     || 'TGLT_LowerThird');
  const w            = Math.round(params.width  || 1920);
  const h            = Math.round(params.height || 1080);
  const fps          = params.frameRate || 30;
  const dur          = params.duration || 5;
  const nameText     = escapeString(params.nameText     || 'Nguyễn Văn A');
  const subtitleText = escapeString(params.subtitleText || 'Chuyên gia');
  const bgCol        = rgb01Array(params.backgroundColor || [0.784, 0.063, 0.188]);
  const txCol        = rgb01Array(params.textColor       || [1, 1, 1]);
  const headingFont  = escapeString(params.headingFont || 'SVN-Gilroy');
  const bodyFont     = escapeString(params.bodyFont    || 'BeVietnamPro-Regular');
  const autoExport   = params.autoExport !== false ? 'true' : 'false';
  const outputFolder = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const templateName = escapeString(params.templateName || params.compName || 'TGLT Lower Third');

  return [
    'app.beginSuppressDialogs();',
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
    '// ─── BG bar shape (rounded rect) ────────────────────────────────────────',
    'var bgCol = ' + bgCol + ';',
    'var bar = comp.layers.addShape();',
    'bar.name = "BG Bar";',
    'var barGroup = bar.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");',
    'barGroup.name = "BarShape";',
    'var barGc = barGroup.property("ADBE Vectors Group");',
    'var barRect = barGc.addProperty("ADBE Vector Shape - Rect");',
    'var barW = Math.round(comp.width * 0.42);',
    'var barH = Math.round(comp.height * 0.13);',
    'barRect.property("ADBE Vector Rect Size").setValue([barW, barH]);',
    'try { barRect.property("ADBE Vector Rect Roundness").setValue(Math.min(20, barH / 4)); } catch (eR) {}',
    'var barFill = barGc.addProperty("ADBE Vector Graphic - Fill");',
    'barFill.property("ADBE Vector Fill Color").setValue([bgCol[0], bgCol[1], bgCol[2], 1]);',
    '',
    '// Position + slide-in (left → settle in lower-left third)',
    'var barPos = bar.property("ADBE Transform Group").property("ADBE Position");',
    'var barX = Math.round(comp.width * 0.30);',
    'var barY = Math.round(comp.height * 0.83);',
    'barPos.setValueAtTime(0,   [-barW, barY]);',
    'barPos.setValueAtTime(0.6, [barX, barY]);',
    '',
    '// ─── Name text (heading) ────────────────────────────────────────────────',
    'var nameLayer = comp.layers.addText("' + nameText + '");',
    'nameLayer.name = "Name";',
    'var nameDoc = nameLayer.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { nameDoc.font = "' + headingFont + '"; } catch (eF1) {}',
    'nameDoc.fontSize = Math.round(comp.height * 0.05);',
    'var txCol = ' + txCol + ';',
    'nameDoc.fillColor = [txCol[0], txCol[1], txCol[2]];',
    'nameDoc.justification = ParagraphJustification.LEFT_JUSTIFY;',
    'nameLayer.property("ADBE Text Properties").property("ADBE Text Document").setValue(nameDoc);',
    'var namePos = nameLayer.property("ADBE Transform Group").property("ADBE Position");',
    'var nameX = barX - barW * 0.45;',
    'var nameY = barY - barH * 0.20;',
    'namePos.setValueAtTime(0,   [-barW, nameY]);',
    'namePos.setValueAtTime(0.6, [nameX, nameY]);',
    '',
    '// ─── Subtitle text (body) ───────────────────────────────────────────────',
    'var subLayer = comp.layers.addText("' + subtitleText + '");',
    'subLayer.name = "Subtitle";',
    'var subDoc = subLayer.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { subDoc.font = "' + bodyFont + '"; } catch (eF2) {}',
    'subDoc.fontSize = Math.round(comp.height * 0.028);',
    'subDoc.fillColor = [txCol[0], txCol[1], txCol[2]];',
    'subDoc.justification = ParagraphJustification.LEFT_JUSTIFY;',
    'subLayer.property("ADBE Text Properties").property("ADBE Text Document").setValue(subDoc);',
    'var subPos = subLayer.property("ADBE Transform Group").property("ADBE Position");',
    'var subY = barY + barH * 0.20;',
    'subPos.setValueAtTime(0,   [-barW, subY]);',
    'subPos.setValueAtTime(0.6, [nameX, subY]);',
    '',
    '// Auto-expose 3 EG properties',
    'var exposed = [];',
    'var attempts = [',
    '  { p: nameLayer.property("ADBE Text Properties").property("ADBE Text Document"), label: "Name" },',
    '  { p: subLayer.property("ADBE Text Properties").property("ADBE Text Document"),  label: "Subtitle" },',
    '  { p: barFill.property("ADBE Vector Fill Color"),                                  label: "Bar Color" }',
    '];',
    'for (var ai = 0; ai < attempts.length; ai++) {',
    '  var a = attempts[ai]; var ca = false;',
    '  try { ca = a.p.canAddToMotionGraphicsTemplate(comp); } catch (eC) {}',
    '  if (ca) { try { a.p.addToMotionGraphicsTemplateAs(comp, a.label); exposed.push(a.label); } catch (eA) {} }',
    '}',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    '',
    'var exportResult = null;',
    'if (' + autoExport + ') {',
    '  var folder = new Folder("' + outputFolder + '");',
    '  if (!folder.exists) { folder.create(); }',
    '  if (folder.exists) {',
    '    var tmplName = sanitizeName("' + templateName + '");',
    '    try { comp.motionGraphicsTemplateName = tmplName; } catch (eN) {}',
    '    var ok = false;',
    '    try { ok = comp.exportAsMotionGraphicsTemplate(true, folder.fsName); } catch (eE) {}',
    '    var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    '    exportResult = { exportReturned: !!ok, templateName: tmplName, filePath: outFile.fsName, fileExists: outFile.exists, fileSize: outFile.exists ? outFile.length : 0 };',
    '  }',
    '}',
    'app.endSuppressDialogs(false);',
    '({ compName: compNameStr, width: ' + w + ', height: ' + h + ', frameRate: ' + fps + ', duration: ' + dur + ', layers: 3, exposedCount: egCount, exposedProperties: exposed, autoExport: ' + autoExport + ', output: exportResult });'
  ].join('\n');
}

// ============================================================================
// 2.5 — create_callout_v2
// ============================================================================
//
// Annotation callout: dim semi-transparent box with text, anchored above a
// point of interest. Pop-in via scale animation (no setTemporalEaseAtKey on
// Scale — bug #13 family — linear keyframes are fine for a 0.3 s pop).

export function generateCreateCalloutV2(params: {
  compName?: string;
  width?: number;
  height?: number;
  frameRate?: number;
  duration?: number;
  text?: string;
  boxColor?: [number, number, number]; // rgb, default near-black
  boxOpacity?: number;                  // 0..100, default 80
  textColor?: [number, number, number];
  bodyFont?: string;
  positionX?: number;                   // pixel x for the callout anchor; default centred
  positionY?: number;                   // pixel y; default 35% from top
  autoExport?: boolean;
  outputFolder?: string;
  templateName?: string;
}): string {
  const compName     = escapeString(params.compName     || 'TGLT_Callout');
  const w            = Math.round(params.width  || 1920);
  const h            = Math.round(params.height || 1080);
  const fps          = params.frameRate || 30;
  const dur          = params.duration || 3;
  const text         = escapeString(params.text         || 'Nhấn vào đây');
  const boxCol       = rgb01Array(params.boxColor       || [0.059, 0.067, 0.082]);
  const boxOpacity   = params.boxOpacity != null ? params.boxOpacity : 80;
  const txCol        = rgb01Array(params.textColor      || [1, 1, 1]);
  const bodyFont     = escapeString(params.bodyFont     || 'BeVietnamPro-Regular');
  const posX         = params.positionX != null ? Math.round(params.positionX) : Math.round((params.width || 1920) / 2);
  const posY         = params.positionY != null ? Math.round(params.positionY) : Math.round((params.height || 1080) * 0.35);
  const autoExport   = params.autoExport !== false ? 'true' : 'false';
  const outputFolder = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const templateName = escapeString(params.templateName || params.compName || 'TGLT Callout');

  return [
    'app.beginSuppressDialogs();',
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
    '// ─── Box shape (rounded rect) ────────────────────────────────────────────',
    'var boxCol = ' + boxCol + ';',
    'var box = comp.layers.addShape();',
    'box.name = "Callout Box";',
    'var bgGroup = box.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");',
    'bgGroup.name = "BoxShape";',
    'var bgGc = bgGroup.property("ADBE Vectors Group");',
    'var bgRect = bgGc.addProperty("ADBE Vector Shape - Rect");',
    'var boxW = Math.round(comp.width * 0.25);',
    'var boxH = Math.round(comp.height * 0.09);',
    'bgRect.property("ADBE Vector Rect Size").setValue([boxW, boxH]);',
    'try { bgRect.property("ADBE Vector Rect Roundness").setValue(Math.min(24, boxH / 3)); } catch (eR) {}',
    'var bgFill = bgGc.addProperty("ADBE Vector Graphic - Fill");',
    'bgFill.property("ADBE Vector Fill Color").setValue([boxCol[0], boxCol[1], boxCol[2], 1]);',
    'box.property("ADBE Transform Group").property("ADBE Position").setValue([' + posX + ', ' + posY + ']);',
    'box.property("ADBE Transform Group").property("ADBE Opacity").setValue(' + boxOpacity + ');',
    '',
    '// Pop-in: scale 0 → 100% in 0.3s (linear keyframes — see bug #13)',
    'var boxScale = box.property("ADBE Transform Group").property("ADBE Scale");',
    'boxScale.setValueAtTime(0,   [0,   0]);',
    'boxScale.setValueAtTime(0.3, [100, 100]);',
    '',
    '// ─── Text inside box ────────────────────────────────────────────────────',
    'var txCol = ' + txCol + ';',
    'var txt = comp.layers.addText("' + text + '");',
    'txt.name = "Callout Text";',
    'var tdoc = txt.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { tdoc.font = "' + bodyFont + '"; } catch (eF) {}',
    'tdoc.fontSize = Math.round(comp.height * 0.032);',
    'tdoc.fillColor = [txCol[0], txCol[1], txCol[2]];',
    'tdoc.justification = ParagraphJustification.CENTER_JUSTIFY;',
    'txt.property("ADBE Text Properties").property("ADBE Text Document").setValue(tdoc);',
    'txt.property("ADBE Transform Group").property("ADBE Position").setValue([' + posX + ', ' + posY + ' + 8]);',
    'var txtOpacity = txt.property("ADBE Transform Group").property("ADBE Opacity");',
    'txtOpacity.setValueAtTime(0,   0);',
    'txtOpacity.setValueAtTime(0.3, 100);',
    '',
    '// Auto-expose 2 EG properties',
    'var exposed = [];',
    'var att = [',
    '  { p: txt.property("ADBE Text Properties").property("ADBE Text Document"), label: "Callout Text" },',
    '  { p: bgFill.property("ADBE Vector Fill Color"),                            label: "Box Color" }',
    '];',
    'for (var ai = 0; ai < att.length; ai++) {',
    '  var a = att[ai]; var ca = false;',
    '  try { ca = a.p.canAddToMotionGraphicsTemplate(comp); } catch (eC) {}',
    '  if (ca) { try { a.p.addToMotionGraphicsTemplateAs(comp, a.label); exposed.push(a.label); } catch (eA) {} }',
    '}',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    '',
    'var exportResult = null;',
    'if (' + autoExport + ') {',
    '  var folder = new Folder("' + outputFolder + '");',
    '  if (!folder.exists) { folder.create(); }',
    '  if (folder.exists) {',
    '    var tmplName = sanitizeName("' + templateName + '");',
    '    try { comp.motionGraphicsTemplateName = tmplName; } catch (eN) {}',
    '    var ok = false;',
    '    try { ok = comp.exportAsMotionGraphicsTemplate(true, folder.fsName); } catch (eE) {}',
    '    var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    '    exportResult = { exportReturned: !!ok, templateName: tmplName, filePath: outFile.fsName, fileExists: outFile.exists, fileSize: outFile.exists ? outFile.length : 0 };',
    '  }',
    '}',
    'app.endSuppressDialogs(false);',
    '({ compName: compNameStr, width: ' + w + ', height: ' + h + ', frameRate: ' + fps + ', duration: ' + dur + ', layers: 2, exposedCount: egCount, exposedProperties: exposed, autoExport: ' + autoExport + ', output: exportResult });'
  ].join('\n');
}

// ============================================================================
// 2.6 — create_infographic_bar
// ============================================================================
//
// Animated bar chart: a single bar grows left → right from 0 to 100% width
// over 1 second, with a label above and a value/percentage on the right side
// of the bar. We animate the bar's Scale.X (Scale[0]) from 0 to 100 — Scale
// is multi-dim spatial, so per bug #13 we use linear keyframes only.

export function generateCreateInfographicBar(params: {
  compName?: string;
  width?: number;
  height?: number;
  frameRate?: number;
  duration?: number;
  labelText?: string;
  valueText?: string;
  barColor?: [number, number, number];
  backgroundColor?: [number, number, number];
  headingFont?: string;
  bodyFont?: string;
  autoExport?: boolean;
  outputFolder?: string;
  templateName?: string;
}): string {
  const compName     = escapeString(params.compName     || 'TGLT_InfographicBar');
  const w            = Math.round(params.width  || 1920);
  const h            = Math.round(params.height || 1080);
  const fps          = params.frameRate || 30;
  const dur          = params.duration || 4;
  const labelText    = escapeString(params.labelText    || 'Tiết kiệm điện');
  const valueText    = escapeString(params.valueText    || '85%');
  const barCol       = rgb01Array(params.barColor       || [0.784, 0.063, 0.188]);
  const bgCol        = rgb01Array(params.backgroundColor || [0.059, 0.067, 0.082]);
  const headingFont  = escapeString(params.headingFont || 'SVN-Gilroy');
  const bodyFont     = escapeString(params.bodyFont    || 'BeVietnamPro-Regular');
  const autoExport   = params.autoExport !== false ? 'true' : 'false';
  const outputFolder = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const templateName = escapeString(params.templateName || params.compName || 'TGLT Infographic Bar');

  return [
    'app.beginSuppressDialogs();',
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
    '// Background solid',
    'var bgCol = ' + bgCol + ';',
    'comp.layers.addSolid([bgCol[0], bgCol[1], bgCol[2]], "Background", comp.width, comp.height, 1);',
    '',
    '// ─── Bar shape: anchor at left edge so Scale.X grows from there ─────────',
    'var barCol = ' + barCol + ';',
    'var barW = Math.round(comp.width * 0.55);',
    'var barH = Math.round(comp.height * 0.08);',
    'var bar = comp.layers.addShape();',
    'bar.name = "Bar";',
    'var bGroup = bar.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");',
    'bGroup.name = "BarShape";',
    'var bGc = bGroup.property("ADBE Vectors Group");',
    'var bRect = bGc.addProperty("ADBE Vector Shape - Rect");',
    'bRect.property("ADBE Vector Rect Size").setValue([barW, barH]);',
    '// Shift the rect right by half its width so the layer\\\'s anchor sits at',
    '// the LEFT edge of the rect — scaling X from 0 then grows rightwards.',
    'bRect.property("ADBE Vector Rect Position").setValue([barW / 2, 0]);',
    'try { bRect.property("ADBE Vector Rect Roundness").setValue(Math.min(8, barH / 4)); } catch (eR) {}',
    'var bFill = bGc.addProperty("ADBE Vector Graphic - Fill");',
    'bFill.property("ADBE Vector Fill Color").setValue([barCol[0], barCol[1], barCol[2], 1]);',
    '',
    'var barX = Math.round(comp.width * 0.20);',
    'var barY = Math.round(comp.height * 0.55);',
    'bar.property("ADBE Transform Group").property("ADBE Position").setValue([barX, barY]);',
    '',
    '// Grow: scale.x 0 → 100 over first 1.2s; scale.y stays 100.',
    'var barScale = bar.property("ADBE Transform Group").property("ADBE Scale");',
    'barScale.setValueAtTime(0,   [0,   100]);',
    'barScale.setValueAtTime(1.2, [100, 100]);',
    '',
    '// ─── Label text above the bar ───────────────────────────────────────────',
    'var label = comp.layers.addText("' + labelText + '");',
    'label.name = "Label";',
    'var ldoc = label.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { ldoc.font = "' + headingFont + '"; } catch (eF1) {}',
    'ldoc.fontSize = Math.round(comp.height * 0.05);',
    'ldoc.fillColor = [1, 1, 1];',
    'ldoc.justification = ParagraphJustification.LEFT_JUSTIFY;',
    'label.property("ADBE Text Properties").property("ADBE Text Document").setValue(ldoc);',
    'label.property("ADBE Transform Group").property("ADBE Position").setValue([barX, barY - barH * 1.8]);',
    '',
    '// ─── Value text at the right end of the bar ─────────────────────────────',
    'var value = comp.layers.addText("' + valueText + '");',
    'value.name = "Value";',
    'var vdoc = value.property("ADBE Text Properties").property("ADBE Text Document").value;',
    'try { vdoc.font = "' + bodyFont + '"; } catch (eF2) {}',
    'vdoc.fontSize = Math.round(comp.height * 0.06);',
    'vdoc.fillColor = [1, 1, 1];',
    'vdoc.justification = ParagraphJustification.RIGHT_JUSTIFY;',
    'value.property("ADBE Text Properties").property("ADBE Text Document").setValue(vdoc);',
    'value.property("ADBE Transform Group").property("ADBE Position").setValue([barX + barW + 40, barY + barH * 0.35]);',
    'var valOpacity = value.property("ADBE Transform Group").property("ADBE Opacity");',
    'valOpacity.setValueAtTime(0,   0);',
    'valOpacity.setValueAtTime(1.2, 0);',
    'valOpacity.setValueAtTime(1.5, 100);',
    '',
    '// Auto-expose 3 EG properties',
    'var exposed = [];',
    'var att = [',
    '  { p: label.property("ADBE Text Properties").property("ADBE Text Document"), label: "Label" },',
    '  { p: value.property("ADBE Text Properties").property("ADBE Text Document"), label: "Value" },',
    '  { p: bFill.property("ADBE Vector Fill Color"),                                label: "Bar Color" }',
    '];',
    'for (var ai = 0; ai < att.length; ai++) {',
    '  var a = att[ai]; var ca = false;',
    '  try { ca = a.p.canAddToMotionGraphicsTemplate(comp); } catch (eC) {}',
    '  if (ca) { try { a.p.addToMotionGraphicsTemplateAs(comp, a.label); exposed.push(a.label); } catch (eA) {} }',
    '}',
    'var egCount = comp.motionGraphicsTemplateControllerCount;',
    '',
    'var exportResult = null;',
    'if (' + autoExport + ') {',
    '  var folder = new Folder("' + outputFolder + '");',
    '  if (!folder.exists) { folder.create(); }',
    '  if (folder.exists) {',
    '    var tmplName = sanitizeName("' + templateName + '");',
    '    try { comp.motionGraphicsTemplateName = tmplName; } catch (eN) {}',
    '    var ok = false;',
    '    try { ok = comp.exportAsMotionGraphicsTemplate(true, folder.fsName); } catch (eE) {}',
    '    var outFile = new File(folder.fsName + "/" + tmplName + ".mogrt");',
    '    exportResult = { exportReturned: !!ok, templateName: tmplName, filePath: outFile.fsName, fileExists: outFile.exists, fileSize: outFile.exists ? outFile.length : 0 };',
    '  }',
    '}',
    'app.endSuppressDialogs(false);',
    '({ compName: compNameStr, width: ' + w + ', height: ' + h + ', frameRate: ' + fps + ', duration: ' + dur + ', layers: 4, exposedCount: egCount, exposedProperties: exposed, autoExport: ' + autoExport + ', output: exportResult });'
  ].join('\n');
}

// ============================================================================
// PHASE 6 — create_dual_aspect_mogrt (6.13)
// ============================================================================
//
// Takes an existing comp (16:9 or any aspect) and produces TWO MOGRT files:
//   (a) the original aspect — exported as-is
//   (b) a vertical 9:16 version — comp duplicated, canvas resized to vertW×vertH,
//       layer positions scaled proportionally (x * vertW/origW, y * vertH/origH)
//
// Limitation: only static Position values are scaled (keyframed positions keep
// their original keyframe data). Recommend reviewing the vertical version in AE
// after export. This mirrors Adobe's own auto-reframe which also needs manual QC.
//
// Export uses exportAsMotionGraphicsTemplate which INVALIDATES comp references.
// We capture the vertical comp ID before any export to re-lookup it after.

export function generateCreateDualAspectMogrt(params: {
  compId?: number;
  compName?: string;
  vertWidth?: number;         // default 1080
  vertHeight?: number;        // default 1920
  vertSuffix?: string;        // suffix for vertical comp/MOGRT name, default "— Vertical"
  outputFolder?: string;
  overwrite?: boolean;        // default true
}): string {
  const vertW      = params.vertWidth  || 1080;
  const vertH      = params.vertHeight || 1920;
  const vertSuffix = escapeString(params.vertSuffix || '— Vertical');
  const outFolder  = escapeString(params.outputFolder || DEFAULT_MOGRT_FOLDER);
  const overwrite  = params.overwrite !== false ? 'true' : 'false';

  // Comp lookup code: find source comp by ID or name
  let compLookup = '';
  if (params.compId !== undefined) {
    compLookup = [
      'var _srcComp = null;',
      'for (var _ci = 1; _ci <= app.project.numItems; _ci++) {',
      '  var _cit = app.project.item(_ci);',
      '  if (_cit instanceof CompItem && _cit.id === ' + params.compId + ') { _srcComp = _cit; break; }',
      '}'
    ].join('\n');
  } else if (params.compName) {
    const cn = escapeString(params.compName);
    compLookup = [
      'var _srcComp = null;',
      'for (var _ci = 1; _ci <= app.project.numItems; _ci++) {',
      '  var _cit = app.project.item(_ci);',
      '  if (_cit instanceof CompItem && _cit.name === "' + cn + '") { _srcComp = _cit; break; }',
      '}'
    ].join('\n');
  } else {
    compLookup = 'var _srcComp = app.project.activeItem instanceof CompItem ? app.project.activeItem : null;';
  }

  return [
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    compLookup,
    'if (!_srcComp) {',
    '  app.endSuppressDialogs(false);',
    '  throw new Error("create_dual_aspect_mogrt: source comp not found");',
    '}',
    '',
    '// Capture scalars BEFORE export (export invalidates comp reference)',
    'var _origW    = _srcComp.width;',
    'var _origH    = _srcComp.height;',
    'var _origFps  = _srcComp.frameRate;',
    'var _origDur  = _srcComp.duration;',
    'var _origName = _srcComp.name;',
    'var _origId   = _srcComp.id;',
    'var _vertW    = ' + vertW + ';',
    'var _vertH    = ' + vertH + ';',
    '',
    '// ── Step 1: Duplicate source comp → vertical version ──────────────────────',
    'var _vertComp = _srcComp.duplicate();',
    'var _vertId   = _vertComp.id;',
    'var _vertName = _origName + " ' + vertSuffix + '";',
    '_vertComp.name = _vertName;',
    '',
    '// Resize duplicate canvas to vertical dimensions',
    '_vertComp.width  = _vertW;',
    '_vertComp.height = _vertH;',
    '',
    '// Scale static layer positions proportionally to new canvas size',
    'var _scaleX = _vertW / _origW;',
    'var _scaleY = _vertH / _origH;',
    'var _posAdjusted = [];',
    'for (var _li = 1; _li <= _vertComp.numLayers; _li++) {',
    '  var _vl = _vertComp.layer(_li);',
    '  if (!(_vl instanceof AVLayer)) continue;',
    '  try {',
    '    var _tg = _vl.property("ADBE Transform Group");',
    '    if (!_tg) continue;',
    '    var _posProp = _tg.property("ADBE Position");',
    '    if (!_posProp || _posProp.numKeys > 0) continue;', // skip keyframed positions
    '    var _pos = _posProp.value;',
    '    var _nx = _pos[0] * _scaleX;',
    '    var _ny = _pos[1] * _scaleY;',
    '    _posProp.setValue([_nx, _ny]);',
    '    _posAdjusted.push({ layer: _vl.name, from: [_pos[0], _pos[1]], to: [_nx, _ny] });',
    '  } catch (ePL) {}',
    '}',
    '',
    '// ── Step 2: Export original (source aspect) as MOGRT ─────────────────────',
    'var _outDir = new Folder("' + outFolder + '");',
    'if (!_outDir.exists) _outDir.create();',
    'var _hName = sanitizeName(_origName);',
    'var _vNameSafe = sanitizeName(_vertName);',
    '',
    'try { _srcComp.motionGraphicsTemplateName = _hName; } catch (eN) {}',
    'var _hOk = false;',
    'try { _hOk = _srcComp.exportAsMotionGraphicsTemplate(' + overwrite + ', _outDir.fsName); } catch (eH) {}',
    '// _srcComp reference is now INVALID after export',
    '',
    '// ── Step 3: Re-find vertical comp by ID, then export ─────────────────────',
    'var _vComp2 = null;',
    'for (var _pi = 1; _pi <= app.project.numItems; _pi++) {',
    '  if (app.project.item(_pi).id === _vertId) { _vComp2 = app.project.item(_pi); break; }',
    '}',
    'var _vOk = false;',
    'if (_vComp2) {',
    '  try { _vComp2.motionGraphicsTemplateName = _vNameSafe; } catch (eVN) {}',
    '  try { _vOk = _vComp2.exportAsMotionGraphicsTemplate(' + overwrite + ', _outDir.fsName); } catch (eV) {}',
    '  // _vComp2 now invalid too',
    '}',
    '',
    'var _hFile = new File(_outDir.fsName + "/" + _hName + ".mogrt");',
    'var _vFile = new File(_outDir.fsName + "/" + _vNameSafe + ".mogrt");',
    '',
    'app.endSuppressDialogs(false);',
    '({',
    '  sourceCompName: _origName,',
    '  original: { templateName: _hName, width: _origW, height: _origH, exportOk: !!_hOk, filePath: _hFile.fsName, fileExists: _hFile.exists, fileSize: _hFile.exists ? _hFile.length : 0 },',
    '  vertical: { templateName: _vNameSafe, width: _vertW, height: _vertH, exportOk: !!_vOk, filePath: _vFile.fsName, fileExists: _vFile.exists, fileSize: _vFile.exists ? _vFile.length : 0 },',
    '  positionsAdjusted: _posAdjusted.length,',
    '  positionDetails: _posAdjusted,',
    '  note: "Keyframed positions not auto-scaled — review vertical comp in AE if layers use animated Position."',
    '});'
  ].join('\n');
}
