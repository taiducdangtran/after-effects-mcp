/**
 * Color Suggestion Generators — Phase 9 (AI Premium, lean / Claude-as-the-model).
 *
 * suggest_color_grade does NOT grade anything by itself. It "sets the table" for
 * Claude: it exports a reference frame to PNG (so Claude can Read the actual
 * image) and lists the TGLT LUT catalog + comp info. Claude then looks at the
 * frame, reasons about exposure / white balance / mood, and applies a grade via
 * apply_lumetri (auto) + recommends a LUT (apply_lut stays best-effort, P5c).
 *
 * Frame export: prefer CompItem.saveFrameToPng(time, file) (clean + fast); fall
 * back to a single-frame render-queue export using the built-in "_HIDDEN
 * X-Factor" PNG template (proven in Phase 8) if saveFrameToPng is unavailable.
 *
 * ES3-compatible (no const/let/arrow/template literals).
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateResultObject,
  wrapInUndoGroup
} from './helpers.js';

const DEFAULT_GRADE_FOLDER = '~/Documents/ae-mcp-output/grade';
// TGLT LUT catalog (verified live 2026-06-04: /Volumes/Hi/EDITOR/... not #EDITOR).
const DEFAULT_LUT_FOLDER = '/Volumes/Hi/EDITOR/Premiere Pro/TÀI NGUYÊN/Sony S-Log3 to Rec.709';

export function generateSuggestColorGrade(params: {
  compId?: number;
  compName?: string;
  time?: number;
  outputFolder?: string;
  fileName?: string;
  lutFolder?: string;
}): string {
  const time         = params.time !== undefined ? params.time : -1;
  const outputFolder = escapeString(params.outputFolder || DEFAULT_GRADE_FOLDER);
  const fileName     = params.fileName ? escapeString(params.fileName) : '';
  const lutFolder    = escapeString(params.lutFolder || DEFAULT_LUT_FOLDER);

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'app.beginSuppressDialogs();',
    'function sanitizeName(s) { return String(s).replace(/[\\/\\\\:\\*\\?"<>\\|]/g, "_"); }',
    '',
    'var fps = comp.frameRate > 0 ? comp.frameRate : 30;',
    'var t = ' + time + ';',
    'if (t < 0) { t = comp.duration / 2; }',
    'if (t >= comp.duration) { t = comp.duration - (1 / fps); }',
    'if (t < 0) { t = 0; }',
    '',
    'var folder = new Folder("' + outputFolder + '");',
    'if (!folder.exists) { folder.create(); }',
    'if (!folder.exists) { throw new Error("Could not create output folder: " + folder.fsName); }',
    '',
    'var baseName = "' + fileName + '";',
    'if (baseName === "") { baseName = sanitizeName(comp.name) + "_t" + Math.round(t * 1000); }',
    'baseName = baseName.replace(/\\.(png)$/i, "");',
    '',
    'var framePath = null; var method = null; var frameErr = null;',
    '',
    '// Primary: CompItem.saveFrameToPng.',
    'var pngFile = new File(folder.fsName + "/" + baseName + ".png");',
    'if (pngFile.exists) { try { pngFile.remove(); } catch (e) {} }',
    'if (typeof comp.saveFrameToPng === "function") {',
    '  try { comp.saveFrameToPng(t, pngFile); if (pngFile.exists) { framePath = pngFile.fsName; method = "saveFrameToPng"; } }',
    '  catch (eS) { frameErr = "saveFrameToPng: " + String(eS); }',
    '} else { frameErr = "saveFrameToPng not available on this AE version"; }',
    '',
    '// Fallback: single-frame render via the built-in _HIDDEN X-Factor PNG template.',
    'if (method === null) {',
    '  var rq = app.project.renderQueue;',
    '  var unq = [];',
    '  for (var qi = 1; qi <= rq.numItems; qi++) { var qit = rq.item(qi); if (qit.status === RQItemStatus.QUEUED) { qit.render = false; unq.push(qi); } }',
    '  var rqi = rq.items.add(comp);',
    '  try { rqi.applyTemplate("Best Settings"); } catch (eR) {}',
    '  var om = rqi.outputModule(1);',
    '  var tpls = []; try { var tt = om.templates; for (var k = 0; k < tt.length; k++) { tpls.push(tt[k]); } } catch (eT) {}',
    '  var xf = null; var want = ["_HIDDEN X-Factor 8", "_HIDDEN X-Factor 16", "_HIDDEN X-Factor 8 Premul"];',
    '  for (var w = 0; w < want.length && !xf; w++) { for (var z = 0; z < tpls.length; z++) { if (tpls[z] === want[w]) { xf = want[w]; break; } } }',
    '  if (xf) {',
    '    try { om.applyTemplate(xf); } catch (eX) {}',
    '    try { var existing = folder.getFiles(baseName + "_*.png"); for (var di = 0; di < existing.length; di++) { try { existing[di].remove(); } catch (eD) {} } } catch (eC) {}',
    '    try { om.file = new File(folder.fsName + "/" + baseName + "_[#####].png"); } catch (eF) {}',
    '    rqi.timeSpanStart = t; rqi.timeSpanDuration = 1 / fps;',
    '    try { rq.render(); } catch (eRen) { frameErr = (frameErr ? frameErr + " | " : "") + "render: " + String(eRen); }',
    '    try { var ff = folder.getFiles(baseName + "_*.png"); if (ff.length > 0) { framePath = ff[0].fsName; method = "renderQueue"; } } catch (eL) {}',
    '  } else {',
    '    frameErr = (frameErr ? frameErr + " | " : "") + "no _HIDDEN X-Factor PNG template for fallback";',
    '  }',
    '  try { rqi.remove(); } catch (eRm) {}',
    '  for (var u = 0; u < unq.length; u++) { try { var ix = unq[u]; if (ix <= rq.numItems) { rq.item(ix).render = true; } } catch (eRe) {} }',
    '}',
    '',
    '// LUT catalog (best-effort; drive may be unmounted).',
    'var lutFolderPath = "' + lutFolder + '";',
    'var lf = new Folder(lutFolderPath);',
    'var lutMounted = lf.exists;',
    'var luts = [];',
    'if (lutMounted) {',
    '  try {',
    '    var cubes = lf.getFiles("*.cube");',
    '    for (var ci = 0; ci < cubes.length; ci++) { luts.push({ name: cubes[ci].name, path: cubes[ci].fsName }); }',
    '    // one sub-folder level',
    '    var subs = lf.getFiles(function (f) { return f instanceof Folder; });',
    '    for (var si = 0; si < subs.length; si++) {',
    '      try { var sc = subs[si].getFiles("*.cube"); for (var sj = 0; sj < sc.length; sj++) { luts.push({ name: sc[sj].name, path: sc[sj].fsName }); } } catch (eSub) {}',
    '    }',
    '  } catch (eLut) {}',
    '}',
    '',
    'app.endSuppressDialogs(false);',
    generateResultObject({
      framePath: 'framePath',
      frameExists: 'framePath !== null',
      method: 'method',
      frameError: 'frameErr',
      sampleTime: 't',
      comp: '({ name: comp.name, width: comp.width, height: comp.height, duration: comp.duration, frameRate: fps })',
      lutFolder: 'lutFolderPath',
      lutFolderMounted: 'lutMounted',
      luts: 'luts',
      lutCount: 'luts.length',
      instructions: '"NEXT (Claude): Read framePath to SEE the frame, judge exposure/white-balance/mood, then call apply_lumetri to grade and (optionally) recommend one of the listed LUTs. apply_lut is best-effort — the editor loads the .cube in AE UI."'
    })
  ].join('\n');

  return wrapInUndoGroup(script, 'Suggest Color Grade');
}
