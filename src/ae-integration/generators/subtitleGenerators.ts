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

import { readFileSync } from 'fs';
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

/**
 * Parse an .srt/.vtt subtitle file's text into ordered cues.
 * Runs in Node (the generator layer), so regex parsing is fine. Handles:
 * HH:MM:SS,mmm and MM:SS.mmm forms, optional ms, optional WEBVTT header, BOM,
 * CRLF, multi-line cue text, and strips simple <tags>.
 */
function parseSrtCues(content: string): Array<{ text: string; start: number; end: number }> {
  const text = content.replace(/^﻿/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const cues: Array<{ text: string; start: number; end: number }> = [];
  const reTime = /(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?/;
  const tc = (h: string | undefined, m: string, s: string, ms: string | undefined): number => {
    const hh = h ? parseInt(h, 10) : 0;
    const frac = ms ? parseInt(ms, 10) / Math.pow(10, ms.length) : 0;
    return hh * 3600 + parseInt(m, 10) * 60 + parseInt(s, 10) + frac;
  };
  const blocks = text.split(/\n\s*\n/);
  for (let b = 0; b < blocks.length; b++) {
    const lines = blocks[b].split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (!lines.length) continue;
    let timeIdx = -1;
    let m: RegExpMatchArray | null = null;
    for (let i = 0; i < lines.length; i++) {
      const mm = lines[i].match(reTime);
      if (mm) { timeIdx = i; m = mm; break; }
    }
    if (!m || timeIdx < 0) continue;
    const start = tc(m[1], m[2], m[3], m[4]);
    const end = tc(m[5], m[6], m[7], m[8]);
    const cueText = lines.slice(timeIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (cueText && end > start) cues.push({ text: cueText, start, end });
  }
  return cues;
}

/**
 * import_srt_as_text_layers — read an .srt/.vtt file, parse its cues, and render
 * one trimmed+faded text layer per cue. Convenience wrapper over
 * generate_subtitles_from_transcript: same rendering, but the caller passes a
 * FILE PATH instead of a segments[] array (so Claude doesn't have to parse it).
 * File read + parse happen in Node; on failure it returns an ES3 throw so the
 * error surfaces through the normal tool path.
 */
export function generateImportSrtAsTextLayers(params: {
  compId?: number;
  compName?: string;
  srtPath: string;
  fontSize?: number;
  fontFamily?: string;
  color?: { r: number; g: number; b: number };
  bottomMarginPercent?: number;
  fade?: number;
  namePrefix?: string;
  timeOffset?: number;
}): string {
  if (!params.srtPath || typeof params.srtPath !== 'string') {
    return 'throw new Error("srtPath required (path to a .srt or .vtt file)");\n';
  }
  let content: string;
  try {
    content = readFileSync(params.srtPath, 'utf8');
  } catch (e: any) {
    const msg = e && e.message ? String(e.message) : String(e);
    return 'throw new Error("import_srt: cannot read file: ' + escapeString(params.srtPath) +
      ' (' + escapeString(msg) + ')");\n';
  }
  const cues = parseSrtCues(content);
  if (!cues.length) {
    return 'throw new Error("import_srt: no cues parsed from ' + escapeString(params.srtPath) +
      ' — is it a valid .srt/.vtt file?");\n';
  }
  const offset = typeof params.timeOffset === 'number' ? params.timeOffset : 0;
  const segments = offset
    ? cues.map(c => ({ text: c.text, start: c.start + offset, end: c.end + offset }))
    : cues;

  return generateSubtitlesFromTranscript({
    compId: params.compId,
    compName: params.compName,
    segments,
    fontSize: params.fontSize,
    fontFamily: params.fontFamily,
    color: params.color,
    bottomMarginPercent: params.bottomMarginPercent,
    fade: params.fade,
    namePrefix: params.namePrefix || 'Sub'
  });
}
