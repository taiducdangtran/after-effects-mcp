/**
 * Subtitle Generators — Phase 9 (AI Premium, lean / Claude-as-the-model).
 *
 * generate_subtitles_from_transcript turns a transcript (segments of text +
 * timing) into time-synced subtitle text layers in a composition. The
 * speech-to-text itself is NOT done here — it lives in Premiere
 * (transcribe_sequence) or the user provides segments; Claude orchestrates and
 * passes the segments in. This tool just renders the subtitles: one text layer
 * per segment, trimmed to the segment span, fade in/out, centered near the
 * bottom, with optional brand styling.
 *
 * Font note: setting TextDocument.font wants a postScriptName; we try/catch it.
 * For reliable Vietnamese glyphs, follow up with set_vietnamese_font_safe on the
 * comp (proven Phase 6 tool) — the default AE font already supports Vietnamese.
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

function segmentsToES3(segments: Array<{ text: string; start: number; end: number }>): string {
  const parts: string[] = [];
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const start = typeof s.start === 'number' ? s.start : 0;
    const end = typeof s.end === 'number' ? s.end : start + 2;
    parts.push('{ text: "' + escapeString(String(s.text == null ? '' : s.text)) +
      '", start: ' + start + ', end: ' + end + ' }');
  }
  return '[' + parts.join(', ') + ']';
}

export function generateSubtitlesFromTranscript(params: {
  compId?: number;
  compName?: string;
  segments: Array<{ text: string; start: number; end: number }>;
  fontSize?: number;
  fontFamily?: string;
  color?: { r: number; g: number; b: number };
  bottomMarginPercent?: number;
  fade?: number;
  namePrefix?: string;
}): string {
  if (!Array.isArray(params.segments) || params.segments.length === 0) {
    return 'throw new Error("segments[] required (at least 1 entry with text/start/end)");\n';
  }

  const fontSize    = params.fontSize !== undefined ? params.fontSize : 60;
  const fontFamily  = params.fontFamily ? escapeString(params.fontFamily) : '';
  const c           = params.color || { r: 1, g: 1, b: 1 };
  const colorArr    = '[' + (c.r != null ? c.r : 1) + ', ' + (c.g != null ? c.g : 1) + ', ' + (c.b != null ? c.b : 1) + ']';
  const bottomMargin = params.bottomMarginPercent !== undefined ? params.bottomMarginPercent : 12;
  const fade        = params.fade !== undefined ? Math.max(0, params.fade) : 0.15;
  const namePrefix  = params.namePrefix ? escapeString(params.namePrefix) : 'Sub';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += [
    '',
    'var segs = ' + segmentsToES3(params.segments) + ';',
    'var fontSize = ' + fontSize + ';',
    'var fontFamily = "' + fontFamily + '";',
    'var subColor = ' + colorArr + ';',
    'var bottomMargin = ' + bottomMargin + ';',
    'var fade = ' + fade + ';',
    'var prefix = "' + namePrefix + '";',
    '',
    'var posX = comp.width / 2;',
    'var posY = comp.height * (1 - (bottomMargin / 100));',
    'var created = [];',
    'var compDur = comp.duration;',
    '',
    'for (var i = 0; i < segs.length; i++) {',
    '  var seg = segs[i];',
    '  if (!seg.text || seg.text === "") { continue; }',
    '  var segStart = seg.start < 0 ? 0 : seg.start;',
    '  var segEnd = seg.end > compDur ? compDur : seg.end;',
    '  if (segEnd <= segStart) { segEnd = Math.min(compDur, segStart + 2); }',
    '',
    '  var tl = comp.layers.addText(seg.text);',
    '  tl.name = prefix + " " + (i + 1);',
    '',
    '  // Styling via TextDocument.',
    '  var textProp = tl.property("ADBE Text Properties").property("ADBE Text Document");',
    '  var td = textProp.value;',
    '  td.fontSize = fontSize;',
    '  try { td.applyFill = true; td.fillColor = subColor; } catch (eC) {}',
    '  try { td.justification = ParagraphJustification.CENTER_JUSTIFY; } catch (eJ) {}',
    '  if (fontFamily !== "") { try { td.font = fontFamily; } catch (eF) {} }',
    '  textProp.setValue(td);',
    '',
    '  // Position centered near the bottom.',
    '  var tg = tl.property("ADBE Transform Group");',
    '  tg.property("ADBE Position").setValue([posX, posY]);',
    '',
    '  // Trim layer to the segment span.',
    '  tl.inPoint = segStart;',
    '  tl.outPoint = segEnd;',
    '',
    '  // Fade in/out via Opacity keyframes (skip if fade is 0 or segment too short).',
    '  var opa = tg.property("ADBE Opacity");',
    '  var span = segEnd - segStart;',
    '  var f = fade;',
    '  if (f > 0 && span > f * 2) {',
    '    var k1 = opa.addKey(segStart); opa.setValueAtKey(k1, 0);',
    '    var k2 = opa.addKey(segStart + f); opa.setValueAtKey(k2, 100);',
    '    var k3 = opa.addKey(segEnd - f); opa.setValueAtKey(k3, 100);',
    '    var k4 = opa.addKey(segEnd); opa.setValueAtKey(k4, 0);',
    '  } else {',
    '    opa.setValue(100);',
    '  }',
    '',
    '  created.push({ index: i + 1, name: tl.name, text: seg.text, start: segStart, end: segEnd });',
    '}',
    '',
    generateResultObject({
      compName: 'comp.name',
      subtitleCount: 'created.length',
      segmentsRequested: 'segs.length',
      fontSize: 'fontSize',
      fontApplied: 'fontFamily !== "" ? fontFamily : "(comp default)"',
      bottomMarginPercent: 'bottomMargin',
      fadeSeconds: 'fade',
      subtitles: 'created',
      note: '"One text layer per segment, trimmed to its span with opacity fade. For guaranteed Vietnamese glyphs, run set_vietnamese_font_safe on this comp. Point text does not wrap — keep segments short (~42 chars/line)."'
    })
  ].join('\n');

  return wrapInUndoGroup(script, 'Generate Subtitles');
}
