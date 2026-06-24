/**
 * Audio Script Generators (Phase 5b)
 *
 * BGM control on top of voice tracks — duck music under voiceover, ramp
 * levels in/out, set a target dBFS for the whole comp. Two tools cover the
 * 80% case for TGLT-style video editing:
 *
 *   - set_audio_levels_keyframes  : raw level keyframes (dB) on a layer
 *   - apply_audio_ducking         : detect voice presence on a "voice" layer
 *                                   and auto-duck a "music" layer down N dB
 *                                   over a ramp window, then back up
 *
 * Import of audio files reuses the existing `import_footage` tool (AE
 * auto-detects audio extensions: .wav .mp3 .aif .aiff .m4a). No separate
 * import_audio generator needed.
 *
 * Audio Levels in AE:
 *   - Property path:  layer.property("ADBE Audio Group").property("ADBE Audio Levels")
 *   - Value type:     2-element array [leftDb, rightDb], stereo
 *   - Range:          -96 to +24 dB (per Adobe scripting guide)
 *   - 0 dB = unity gain; -inf is the AE "mute" affordance but we use -96 as
 *     a safe floor since exactly -inf isn't representable in a Number.
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  wrapInUndoGroup,
  generateResultObject,
  arrayToES3
} from './helpers.js';

const AUDIO_LEVELS_FLOOR_DB = -96;

/**
 * generateSetAudioLevelsKeyframes — set keyframes on the Audio Levels of a
 * single AV layer.
 *
 * `keyframes`: array of { time, db }. `db` is a single number (mono) → both
 * channels get the same value; or [leftDb, rightDb] for stereo split. We
 * always emit AE's stereo array form internally.
 */
export function generateSetAudioLevelsKeyframes(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  keyframes: Array<{ time: number; db: number | [number, number] }>;
  clearExisting?: boolean;
}): string {
  if (!Array.isArray(params.keyframes) || params.keyframes.length === 0) {
    return 'throw new Error("keyframes array required (at least 1 entry)");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!layer.hasAudio) {\n';
  script += '  throw new Error("Layer has no audio track");\n';
  script += '}\n';

  script += 'var audioGroup = layer.property("ADBE Audio Group");\n';
  script += 'if (!audioGroup) {\n';
  script += '  throw new Error("ADBE Audio Group not found on layer");\n';
  script += '}\n';
  script += 'var levelsProp = audioGroup.property("ADBE Audio Levels");\n';
  script += 'if (!levelsProp) {\n';
  script += '  throw new Error("ADBE Audio Levels not found on layer");\n';
  script += '}\n';

  if (params.clearExisting === true) {
    script += 'try {\n';
    script += '  while (levelsProp.numKeys > 0) { levelsProp.removeKey(1); }\n';
    script += '} catch (e) {}\n';
  }

  script += 'var setKeys = [];\n';
  script += 'var errors = [];\n';

  for (let i = 0; i < params.keyframes.length; i++) {
    const k = params.keyframes[i];
    let valueArray: [number, number];
    if (Array.isArray(k.db)) {
      valueArray = [
        Math.max(AUDIO_LEVELS_FLOOR_DB, k.db[0]),
        Math.max(AUDIO_LEVELS_FLOOR_DB, k.db[1])
      ];
    } else {
      const v = Math.max(AUDIO_LEVELS_FLOOR_DB, k.db);
      valueArray = [v, v];
    }
    script += 'try {\n';
    script += '  levelsProp.setValueAtTime(' + k.time + ', ' + arrayToES3(valueArray) + ');\n';
    script += '  setKeys.push({ time: ' + k.time + ', dbL: ' + valueArray[0] + ', dbR: ' + valueArray[1] + ' });\n';
    script += '} catch (e) { errors.push("t=' + k.time + ':" + (e.message || String(e))); }\n';
  }

  script += generateResultObject({
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    keyframesSet: 'setKeys',
    keyframeCount: 'setKeys.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Set Audio Levels Keyframes');
}

/**
 * generateApplyAudioDucking — automatically duck a "music" layer under a
 * "voice" layer by writing Audio Levels keyframes on the music layer at the
 * voice layer's in/out timing.
 *
 * Approach:
 *   1. Read voice layer's `inPoint` and `outPoint` (when voice is audible).
 *   2. On music layer, write 4 keyframes per voice region:
 *        t = voiceIn - ramp          → normalLevel
 *        t = voiceIn                 → duckedLevel
 *        t = voiceOut                → duckedLevel
 *        t = voiceOut + ramp         → normalLevel
 *      → smooth ramp down, hold during voice, smooth ramp up after.
 *
 * Limitations:
 *   - This treats the voice layer as a single continuous region (in→out).
 *     Multi-take voice tracks should be split into separate layers OR call
 *     this tool per take.
 *   - We do NOT analyze audio waveform for true VAD (voice activity
 *     detection) — that needs an offline pass via Adobe Sensei / Pp Auto
 *     Ducking, which isn't scriptable from AE.
 */
export function generateApplyAudioDucking(params: {
  compId?: number;
  compName?: string;
  voiceLayerIndex?: number;
  voiceLayerName?: string;
  musicLayerIndex?: number;
  musicLayerName?: string;
  normalLevelDb?: number;   // music level when voice is silent, default 0
  duckedLevelDb?: number;   // music level under voice, default -12
  rampSeconds?: number;     // fade in/out time, default 0.3
  clearExisting?: boolean;
}): string {
  const normalLevel = typeof params.normalLevelDb === 'number' ? params.normalLevelDb : 0;
  const duckedLevel = typeof params.duckedLevelDb === 'number' ? params.duckedLevelDb : -12;
  const ramp = typeof params.rampSeconds === 'number' ? params.rampSeconds : 0.3;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Resolve voice layer
  script += generateLayerAccess('comp', params.voiceLayerIndex, params.voiceLayerName);
  script += 'var voiceLayer = layer;\n';
  script += 'if (!voiceLayer.hasAudio) {\n';
  script += '  throw new Error("Voice layer has no audio track");\n';
  script += '}\n';
  script += 'var voiceIn = voiceLayer.inPoint;\n';
  script += 'var voiceOut = voiceLayer.outPoint;\n';

  // Resolve music layer
  script += generateLayerAccess('comp', params.musicLayerIndex, params.musicLayerName);
  script += 'var musicLayer = layer;\n';
  script += 'if (!musicLayer.hasAudio) {\n';
  script += '  throw new Error("Music layer has no audio track");\n';
  script += '}\n';

  script += 'var audioGroup = musicLayer.property("ADBE Audio Group");\n';
  script += 'if (!audioGroup) { throw new Error("ADBE Audio Group not found on music layer"); }\n';
  script += 'var levelsProp = audioGroup.property("ADBE Audio Levels");\n';
  script += 'if (!levelsProp) { throw new Error("ADBE Audio Levels not found on music layer"); }\n';

  if (params.clearExisting === true) {
    script += 'try { while (levelsProp.numKeys > 0) { levelsProp.removeKey(1); } } catch (e) {}\n';
  }

  // Clamp ramp times against music layer bounds
  script += 'var musicIn = musicLayer.inPoint;\n';
  script += 'var musicOut = musicLayer.outPoint;\n';
  script += 'function _clamp(t) { if (t < musicIn) return musicIn; if (t > musicOut) return musicOut; return t; }\n';

  const normalArr = '[' + normalLevel + ', ' + normalLevel + ']';
  const duckedArr = '[' + duckedLevel + ', ' + duckedLevel + ']';

  script += 'var setKeys = [];\n';
  script += 'var errors = [];\n';

  script += 'try {\n';
  script += '  var t1 = _clamp(voiceIn - ' + ramp + ');\n';
  script += '  var t2 = _clamp(voiceIn);\n';
  script += '  var t3 = _clamp(voiceOut);\n';
  script += '  var t4 = _clamp(voiceOut + ' + ramp + ');\n';
  script += '  if (t1 < t2) { levelsProp.setValueAtTime(t1, ' + normalArr + '); setKeys.push({ time: t1, db: ' + normalLevel + ' }); }\n';
  script += '  levelsProp.setValueAtTime(t2, ' + duckedArr + '); setKeys.push({ time: t2, db: ' + duckedLevel + ' });\n';
  script += '  if (t3 > t2) { levelsProp.setValueAtTime(t3, ' + duckedArr + '); setKeys.push({ time: t3, db: ' + duckedLevel + ' }); }\n';
  script += '  if (t4 > t3) { levelsProp.setValueAtTime(t4, ' + normalArr + '); setKeys.push({ time: t4, db: ' + normalLevel + ' }); }\n';
  script += '} catch (e) { errors.push(e.message || String(e)); }\n';

  script += generateResultObject({
    voiceLayer: 'voiceLayer.name',
    musicLayer: 'musicLayer.name',
    voiceIn: 'voiceIn',
    voiceOut: 'voiceOut',
    normalDb: String(normalLevel),
    duckedDb: String(duckedLevel),
    rampSeconds: String(ramp),
    keyframesSet: 'setKeys',
    keyframeCount: 'setKeys.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Apply Audio Ducking');
}

// ─── Phase 7 ─────────────────────────────────────────────────────────────────

/**
 * Apply a voice cleanup effect chain using built-in AE audio effects:
 *   1. High-Low Pass — cut rumble below lowCutHz (80) and hiss above highCutHz (12000)
 *   2. Parametric EQ — boost presence band (2-4 kHz by default)
 *   3. Bass & Treble — gentle high-shelf presence lift
 *
 * Note: AE does not have a native DeNoise or Hard Limiter effect in ExtendScript.
 * This chain approximates the result using available built-in effects.
 * For true DeNoise, use Premiere's `finalize_audio_chain` tool which has dedicated
 * audio processing effects.
 */
export function generateApplyVoiceCleanupChain(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  lowCutHz?: number;     // high-pass cutoff (default 80)
  highCutHz?: number;    // low-pass cutoff (default 12000)
  presenceBoostDb?: number;  // EQ boost at presence band (default 3)
  presenceHz?: number;       // EQ center for presence boost (default 3000)
  trebleBoostDb?: number;    // Bass & Treble high shelf (default 5)
}): string {
  const lowCut  = params.lowCutHz       !== undefined ? params.lowCutHz       : 80;
  const highCut = params.highCutHz      !== undefined ? params.highCutHz      : 12000;
  const presence = params.presenceBoostDb !== undefined ? params.presenceBoostDb : 3;
  const presHz  = params.presenceHz     !== undefined ? params.presenceHz     : 3000;
  const treble  = params.trebleBoostDb  !== undefined ? params.trebleBoostDb  : 5;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!layer.hasAudio) throw new Error("Layer \\"" + layer.name + "\\" has no audio");\n';
  script += 'var effects = layer.property("Effects");\n';
  script += 'var appliedEffects = [];\n';
  script += 'var errors = [];\n';

  // 1a. High-Low Pass — High Pass (cut low rumble below lowCut)
  script += 'try {\n';
  script += '  var hlp = effects.addProperty("ADBE HighLowPass");\n';
  script += '  if (hlp) {\n';
  // Filter Options: 1=High Pass, 2=Low Pass, 3=Band Pass, 4=Band Stop.
  // A single ADBE HighLowPass can only do one end, so we stack two instances:
  // this one high-passes the low rumble, the next low-passes the high hiss.
  script += '    try { hlp.property("Filter Options").setValue(1); } catch(e) {}\n'; // High Pass (cut low rumble)
  script += '    try { hlp.property("Cutoff Frequency").setValue(' + lowCut + '); } catch(e) {}\n';
  script += '    appliedEffects.push({ name: hlp.name, matchName: hlp.matchName, index: hlp.propertyIndex });\n';
  script += '  }\n';
  script += '} catch (e) { errors.push("HighLowPass: " + (e.message || e)); }\n';

  // 1b. High-Low Pass — Low Pass (cut high hiss above highCut)
  script += 'try {\n';
  script += '  var hlp2 = effects.addProperty("ADBE HighLowPass");\n';
  script += '  if (hlp2) {\n';
  script += '    try { hlp2.property("Filter Options").setValue(2); } catch(e) {}\n'; // Low Pass (cut high hiss)
  script += '    try { hlp2.property("Cutoff Frequency").setValue(' + highCut + '); } catch(e) {}\n';
  script += '    appliedEffects.push({ name: hlp2.name, matchName: hlp2.matchName, index: hlp2.propertyIndex });\n';
  script += '  }\n';
  script += '} catch (e) { errors.push("HighLowPass(LowPass): " + (e.message || e)); }\n';

  // 2. Parametric EQ — presence boost
  script += 'try {\n';
  script += '  var peq = effects.addProperty("ADBE Param EQ");\n';
  script += '  if (peq) {\n';
  // Band 2 center around presence frequency
  script += '    try { peq.property("Frequency 2").setValue(' + presHz + '); } catch(e) {}\n';
  script += '    try { peq.property("Gain 2").setValue(' + presence + '); } catch(e) {}\n';
  // Widen Q slightly for natural sound
  script += '    try { peq.property("Bandwidth 2").setValue(0.8); } catch(e) {}\n';
  script += '    appliedEffects.push({ name: peq.name, matchName: peq.matchName, index: peq.propertyIndex });\n';
  script += '  }\n';
  script += '} catch (e) { errors.push("ParamEQ: " + (e.message || e)); }\n';

  // 3. Bass & Treble — gentle treble lift for clarity
  script += 'try {\n';
  script += '  var bt = effects.addProperty("ADBE BassAndTreble");\n';
  script += '  if (bt) {\n';
  script += '    try { bt.property("Treble").setValue(' + treble + '); } catch(e) {}\n';
  script += '    appliedEffects.push({ name: bt.name, matchName: bt.matchName, index: bt.propertyIndex });\n';
  script += '  }\n';
  script += '} catch (e) { errors.push("BassAndTreble: " + (e.message || e)); }\n';

  script += generateResultObject({
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    effectsApplied: 'appliedEffects',
    effectCount: 'appliedEffects.length',
    errors: 'errors',
    note: '"Built-in AE chain only — for DeNoise use Premiere finalize_audio_chain"'
  });

  return wrapInUndoGroup(script, 'Apply Voice Cleanup Chain');
}
