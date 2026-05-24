/**
 * Effects-related Script Generators
 *
 * Generates ES3-compatible ExtendScript for effect operations.
 */

import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  wrapInUndoGroup,
  generateResultObject,
  colorToES3,
  arrayToES3
} from './helpers.js';
import { EFFECT_MATCH_NAMES } from '../../types/aeTypes.js';

// Effect templates with preset configurations
const EFFECT_TEMPLATES: Record<string, {
  effects: Array<{
    matchName: string;
    properties: Record<string, any>;
  }>;
  description: string;
}> = {
  // Blur effects
  gaussianBlur: {
    effects: [{
      matchName: 'ADBE Gaussian Blur 2',
      properties: { 'Blurriness': 10 }
    }],
    description: 'Gaussian blur effect'
  },
  directionalBlur: {
    effects: [{
      matchName: 'ADBE Motion Blur',
      properties: { 'Direction': 0, 'Blur Length': 20 }
    }],
    description: 'Directional/motion blur'
  },
  glassBlur: {
    effects: [
      { matchName: 'ADBE Gaussian Blur 2', properties: { 'Blurriness': 50 } },
      { matchName: 'ADBE HUE SATURATION', properties: { 'Saturation': -20 } }
    ],
    description: 'Frosted glass effect'
  },

  // Color effects
  curves: {
    effects: [{
      matchName: 'ADBE CurvesCustom',
      properties: {}
    }],
    description: 'Curves color correction'
  },
  colorBalance: {
    effects: [{
      matchName: 'ADBE Color Balance 2',
      properties: {}
    }],
    description: 'Color balance adjustment'
  },
  brightnessContrast: {
    effects: [{
      matchName: 'ADBE Brightness & Contrast 2',
      properties: { 'Brightness': 0, 'Contrast': 0 }
    }],
    description: 'Brightness and contrast'
  },
  vibrance: {
    effects: [{
      matchName: 'ADBE Vibrance',
      properties: { 'Vibrance': 30, 'Saturation': 0 }
    }],
    description: 'Vibrance color enhancement'
  },

  // Stylistic effects
  glow: {
    effects: [{
      matchName: 'ADBE Glo2',
      properties: { 'Glow Threshold': 60, 'Glow Radius': 25, 'Glow Intensity': 1 }
    }],
    description: 'Glow effect'
  },
  dropShadow: {
    effects: [{
      matchName: 'ADBE Drop Shadow',
      properties: {
        'Opacity': 75,
        'Direction': 135,
        'Distance': 10,
        'Softness': 10
      }
    }],
    description: 'Drop shadow effect'
  },
  vignette: {
    effects: [{
      matchName: 'ADBE Ramp',
      properties: {
        'Start of Ramp': [0.5, 0.5],
        'End of Ramp': [0.5, 0],
        'Start Color': [0, 0, 0, 0],
        'End Color': [0, 0, 0, 1],
        'Ramp Shape': 2 // Radial
      }
    }],
    description: 'Vignette effect'
  },

  // Creative looks
  cinematicLook: {
    effects: [
      {
        matchName: 'ADBE CurvesCustom',
        properties: {}
      },
      {
        matchName: 'ADBE Vibrance',
        properties: { 'Vibrance': -15, 'Saturation': -10 }
      },
      {
        matchName: 'ADBE Brightness & Contrast 2',
        properties: { 'Brightness': -5, 'Contrast': 15 }
      }
    ],
    description: 'Cinematic film look'
  },
  vhsRetro: {
    effects: [
      {
        matchName: 'ADBE Noise',
        properties: { 'Amount of Noise': 8 }
      },
      {
        matchName: 'ADBE HUE SATURATION',
        properties: { 'Saturation': -30 }
      },
      {
        matchName: 'ADBE Brightness & Contrast 2',
        properties: { 'Contrast': -10 }
      }
    ],
    description: 'VHS retro look'
  },
  neonGlow: {
    effects: [
      {
        matchName: 'ADBE Glo2',
        properties: {
          'Glow Threshold': 40,
          'Glow Radius': 50,
          'Glow Intensity': 2
        }
      },
      {
        matchName: 'ADBE Vibrance',
        properties: { 'Vibrance': 50 }
      }
    ],
    description: 'Neon glow effect'
  },
  filmGrain: {
    effects: [{
      matchName: 'ADBE Add Grain',
      properties: {
        'Intensity': 0.5,
        'Size': 1.5
      }
    }],
    description: 'Film grain texture'
  },
  chromaticAberration: {
    effects: [
      // Simulated using channel shift (requires CC effects)
      {
        matchName: 'ADBE HUE SATURATION',
        properties: {}
      }
    ],
    description: 'Chromatic aberration effect'
  },
  duotone: {
    effects: [
      {
        matchName: 'ADBE Tritone',
        properties: {
          'Highlights': [1, 0.9, 0.8],
          'Midtones': [0.5, 0.3, 0.2],
          'Shadows': [0.1, 0.05, 0.1]
        }
      }
    ],
    description: 'Duotone color effect'
  }
};

/**
 * Generate script to apply an effect to a layer
 */
export function generateApplyEffect(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effect: string;
  properties?: Record<string, any>;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Resolve effect match name
  const matchName = EFFECT_MATCH_NAMES[params.effect] || params.effect;

  script += 'var effects = layer.property("Effects");\n';
  script += 'var effect = effects.addProperty("' + escapeString(matchName) + '");\n';
  script += 'if (!effect) {\n';
  script += '  throw new Error("Effect not found or not installed: ' + escapeString(params.effect) + '");\n';
  script += '}\n';

  // Apply properties if provided
  if (params.properties) {
    for (const propName in params.properties) {
      const value = params.properties[propName];
      script += 'try {\n';
      script += '  var propRef = effect.property("' + escapeString(propName) + '");\n';
      script += '  if (propRef) {\n';

      if (Array.isArray(value)) {
        script += '    propRef.setValue(' + arrayToES3(value) + ');\n';
      } else if (typeof value === 'object' && value.r !== undefined) {
        script += '    propRef.setValue(' + colorToES3(value) + ');\n';
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        script += '    propRef.setValue(' + value + ');\n';
      } else if (typeof value === 'string') {
        script += '    propRef.setValue("' + escapeString(value) + '");\n';
      }

      script += '  }\n';
      script += '} catch (e) { /* Property not found */ }\n';
    }
  }

  script += generateResultObject({
    effectName: 'effect.name',
    matchName: 'effect.matchName',
    effectIndex: 'effect.propertyIndex'
  });

  return wrapInUndoGroup(script, 'Apply Effect');
}

/**
 * Generate script to apply an effect template
 */
export function generateApplyEffectTemplate(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  template: string;
  intensity?: number;
  customParams?: Record<string, any>;
}): string {
  const templateDef = EFFECT_TEMPLATES[params.template];
  if (!templateDef) {
    let script = 'throw new Error("Unknown effect template: ' + escapeString(params.template) + '");\n';
    return script;
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  const intensity = params.intensity !== undefined ? params.intensity / 100 : 1;

  script += 'var effects = layer.property("Effects");\n';
  script += 'var addedEffects = [];\n';

  for (let i = 0; i < templateDef.effects.length; i++) {
    const effectDef = templateDef.effects[i];
    script += '// Effect ' + (i + 1) + ': ' + effectDef.matchName + '\n';
    script += 'var effect' + i + ' = effects.addProperty("' + escapeString(effectDef.matchName) + '");\n';
    script += 'if (effect' + i + ') {\n';

    // Apply default properties scaled by intensity where applicable
    for (const propName in effectDef.properties) {
      let value = effectDef.properties[propName];

      // Apply custom params if provided
      if (params.customParams && params.customParams[propName] !== undefined) {
        value = params.customParams[propName];
      }

      // Scale numeric values by intensity
      if (typeof value === 'number' && intensity !== 1) {
        value = value * intensity;
      }

      script += '  try {\n';
      script += '    var propRef = effect' + i + '.property("' + escapeString(propName) + '");\n';
      script += '    if (propRef) {\n';

      if (Array.isArray(value)) {
        script += '      propRef.setValue(' + arrayToES3(value) + ');\n';
      } else {
        script += '      propRef.setValue(' + value + ');\n';
      }

      script += '    }\n';
      script += '  } catch (e) {}\n';
    }

    script += '  addedEffects.push({ name: effect' + i + '.name, index: effect' + i + '.propertyIndex });\n';
    script += '}\n';
  }

  script += 'var result = {};\n';
  script += 'result.template = "' + escapeString(params.template) + '";\n';
  script += 'result.effects = addedEffects;\n';
  script += 'result;\n';

  return wrapInUndoGroup(script, 'Apply Effect Template');
}

/**
 * Generate script to modify effect properties
 */
export function generateModifyEffectProperties(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectIndex?: number;
  effectName?: string;
  properties: Record<string, any>;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';

  if (params.effectIndex) {
    script += 'var effect = effects(' + params.effectIndex + ');\n';
  } else if (params.effectName) {
    script += 'var effect = effects.property("' + escapeString(params.effectName) + '");\n';
  } else {
    script += 'throw new Error("effectIndex or effectName must be provided");\n';
    return script;
  }

  script += 'if (!effect) {\n';
  script += '  throw new Error("Effect not found");\n';
  script += '}\n';

  // Modify properties
  script += 'var modifiedProps = [];\n';
  for (const propName in params.properties) {
    const value = params.properties[propName];
    script += 'try {\n';
    script += '  var propRef = effect.property("' + escapeString(propName) + '");\n';
    script += '  if (propRef) {\n';

    if (Array.isArray(value)) {
      script += '    propRef.setValue(' + arrayToES3(value) + ');\n';
    } else if (typeof value === 'object' && value.r !== undefined) {
      script += '    propRef.setValue(' + colorToES3(value) + ');\n';
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      script += '    propRef.setValue(' + value + ');\n';
    } else if (typeof value === 'string') {
      script += '    propRef.setValue("' + escapeString(value) + '");\n';
    }

    script += '    modifiedProps.push("' + escapeString(propName) + '");\n';
    script += '  }\n';
    script += '} catch (e) {}\n';
  }

  script += generateResultObject({
    effectName: 'effect.name',
    modifiedProperties: 'modifiedProps'
  });

  return wrapInUndoGroup(script, 'Modify Effect Properties');
}

/**
 * Generate script to remove an effect
 */
export function generateRemoveEffect(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectIndex?: number;
  effectName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';

  if (params.effectIndex) {
    script += 'var effect = effects(' + params.effectIndex + ');\n';
  } else if (params.effectName) {
    script += 'var effect = effects.property("' + escapeString(params.effectName) + '");\n';
  } else {
    script += 'throw new Error("effectIndex or effectName must be provided");\n';
    return script;
  }

  script += 'if (!effect) {\n';
  script += '  throw new Error("Effect not found");\n';
  script += '}\n';

  script += 'var removedName = effect.name;\n';
  script += 'effect.remove();\n';

  script += generateResultObject({
    success: 'true',
    removedEffect: 'removedName'
  });

  return wrapInUndoGroup(script, 'Remove Effect');
}

/**
 * Generate script to reorder effects
 */
export function generateReorderEffects(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  effectIndex: number;
  newIndex: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  script += 'var effect = effects(' + params.effectIndex + ');\n';
  script += 'if (!effect) {\n';
  script += '  throw new Error("Effect not found at index: ' + params.effectIndex + '");\n';
  script += '}\n';

  // Capture the name BEFORE moveTo: reordering invalidates the old property
  // reference, so reading effect.name afterward throws "Object is invalid".
  script += 'var effectName = effect.name;\n';
  script += 'effect.moveTo(' + params.newIndex + ');\n';

  script += generateResultObject({
    success: 'true',
    effectName: 'effectName',
    newIndex: String(params.newIndex)
  });

  return wrapInUndoGroup(script, 'Reorder Effects');
}

/**
 * Generate script to copy effects between layers
 */
export function generateCopyEffects(params: {
  compId?: number;
  compName?: string;
  sourceLayerIndex?: number;
  sourceLayerName?: string;
  targetLayerIndex?: number;
  targetLayerName?: string;
  effectIndices?: number[];
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Get source layer
  script += generateLayerAccess('comp', params.sourceLayerIndex, params.sourceLayerName);
  script += 'var sourceLayer = layer;\n';

  // Get target layer
  script += generateLayerAccess('comp', params.targetLayerIndex, params.targetLayerName);
  script += 'var targetLayer = layer;\n';

  script += 'var sourceEffects = sourceLayer.property("Effects");\n';
  script += 'var targetEffects = targetLayer.property("Effects");\n';

  script += 'var copiedEffects = [];\n';

  if (params.effectIndices && params.effectIndices.length > 0) {
    script += 'var indices = ' + arrayToES3(params.effectIndices) + ';\n';
    script += 'for (var i = 0; i < indices.length; i++) {\n';
    script += '  var srcEffect = sourceEffects(indices[i]);\n';
  } else {
    script += 'for (var i = 1; i <= sourceEffects.numProperties; i++) {\n';
    script += '  var srcEffect = sourceEffects(i);\n';
  }

  script += '  if (srcEffect) {\n';
  script += '    var newEffect = targetEffects.addProperty(srcEffect.matchName);\n';
  script += '    if (newEffect) {\n';
  script += '      newEffect.name = srcEffect.name;\n';
  // Copy property values
  script += '      for (var p = 1; p <= srcEffect.numProperties; p++) {\n';
  script += '        try {\n';
  script += '          var srcProp = srcEffect(p);\n';
  script += '          var tgtProp = newEffect.property(srcProp.name);\n';
  script += '          if (tgtProp && srcProp.canSetValue) {\n';
  script += '            tgtProp.setValue(srcProp.value);\n';
  script += '          }\n';
  script += '        } catch (e) {}\n';
  script += '      }\n';
  script += '      copiedEffects.push(newEffect.name);\n';
  script += '    }\n';
  script += '  }\n';
  script += '}\n';

  script += generateResultObject({
    copiedEffects: 'copiedEffects',
    count: 'copiedEffects.length'
  });

  return wrapInUndoGroup(script, 'Copy Effects');
}

/**
 * Generate script to list effects on a layer
 */
export function generateListEffects(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  script += 'var effectList = [];\n';

  script += 'for (var i = 1; i <= effects.numProperties; i++) {\n';
  script += '  var effect = effects(i);\n';
  script += '  effectList.push({\n';
  script += '    index: i,\n';
  script += '    name: effect.name,\n';
  script += '    matchName: effect.matchName,\n';
  script += '    enabled: effect.enabled\n';
  script += '  });\n';
  script += '}\n';

  script += 'effectList;\n';

  return script;
}

/**
 * Get available effect templates
 */
export function getEffectTemplates(): Record<string, string> {
  const templates: Record<string, string> = {};
  for (const name in EFFECT_TEMPLATES) {
    templates[name] = EFFECT_TEMPLATES[name].description;
  }
  return templates;
}

// ============================================
// Phase 5a — Lumetri Color (matchName: ADBE Lumetri in AE)
// ============================================

/**
 * Apply Lumetri Color effect with structured params per section:
 *   - basic:    exposure, contrast, highlights, shadows, whites, blacks,
 *               saturation, temperature, tint
 *   - creative: intensity, sharpen, vibrance, fadedFilm
 *   - vignette: amount, midpoint, roundness, feather
 *
 * MatchName in AE 24+ is "ADBE Lumetri" (NOT "ADBE SynthAperture" — that's
 * Premiere's internal name). Smoke-verified 2026-05-23 on AE 26.x.
 *
 * Each setter is wrapped in try/catch so a name mismatch degrades gracefully
 * instead of throwing the whole script. Result includes `appliedProperties`
 * array — empty array = none of the property names matched (probe needed).
 *
 * Defaults — when a param is omitted, that property is NOT set, preserving
 * AE's default. Only explicitly passed values are pushed to AE.
 */
export function generateApplyLumetri(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  basic?: {
    exposure?: number;       // stops, -5 to +5
    contrast?: number;       // -100 to +100
    highlights?: number;
    shadows?: number;
    whites?: number;
    blacks?: number;
    saturation?: number;     // 0 to 200, 100 = unchanged
    temperature?: number;    // -100 to +100
    tint?: number;           // -100 to +100
  };
  creative?: {
    intensity?: number;      // 0 to 200, 100 = unchanged
    sharpen?: number;        // -100 to +100
    vibrance?: number;       // -100 to +100
    fadedFilm?: number;      // 0 to 100
  };
  vignette?: {
    amount?: number;         // -100 to +100
    midpoint?: number;       // 0 to 100
    roundness?: number;      // -100 to +100
    feather?: number;        // 0 to 100
  };
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  script += 'var lumetri = effects.addProperty("ADBE Lumetri");\n';
  script += 'if (!lumetri) {\n';
  script += '  throw new Error("Failed to add Lumetri Color (ADBE Lumetri). AE may be missing the plugin.");\n';
  script += '}\n';

  // AE Lumetri has a FLAT property tree — sections like "Basic Correction"
  // and "Creative" are dummy header properties at the same level as the real
  // controls (Exposure, Contrast, ...). To disambiguate duplicate names
  // (Saturation/Temperature/Tint appear in multiple sections), we walk the
  // properties once, track the current section header, and build a
  // (section|name) → 1-based index map.
  script += 'var SECTION_HEADERS = { "Basic Correction":1, "Creative":1, "Curves":1, "Color Wheels":1, "HSL Secondary":1, "Vignette":1, "SpeedGrade Custom":1, "Legacy Tone And Saturation":1, "Embedded LUTs":1 };\n';
  script += 'var sectionMap = {};\n';
  script += 'var currentSection = "";\n';
  script += 'for (var gi = 1; gi <= lumetri.numProperties; gi++) {\n';
  script += '  try {\n';
  script += '    var pn = lumetri(gi).name;\n';
  script += '    if (SECTION_HEADERS[pn]) {\n';
  script += '      currentSection = pn;\n';
  script += '    } else if (currentSection !== "" && pn !== "" && pn !== " ") {\n';
  script += '      var k = currentSection + "|" + pn;\n';
  // First occurrence wins — later duplicates within the same section are
  // distinct controls we don't expose yet.
  script += '      if (sectionMap[k] === undefined) sectionMap[k] = gi;\n';
  script += '    }\n';
  script += '  } catch (e) {}\n';
  script += '}\n';

  // Helper inline: set a property by (section, name) via the index map.
  const setNested = (sectionName: string, propName: string, value: number): string => {
    const key = sectionName + '|' + propName;
    let s = '';
    s += 'try {\n';
    s += '  var idx = sectionMap["' + escapeString(key) + '"];\n';
    s += '  if (idx === undefined) { errors.push("' + escapeString(key) + ':no-map"); }\n';
    s += '  else {\n';
    s += '    var p = lumetri(idx);\n';
    s += '    if (!p) { errors.push("' + escapeString(key) + ':null-prop@" + idx); }\n';
    s += '    else {\n';
    s += '      p.setValue(' + value + ');\n';
    s += '      appliedProps.push("' + escapeString(key) + '");\n';
    s += '    }\n';
    s += '  }\n';
    s += '} catch (e) { errors.push("' + escapeString(key) + ':" + (e.message || String(e))); }\n';
    return s;
  };

  script += 'var appliedProps = [];\n';
  script += 'var errors = [];\n';

  if (params.basic) {
    const b = params.basic;
    if (typeof b.exposure === 'number')    script += setNested('Basic Correction', 'Exposure', b.exposure);
    if (typeof b.contrast === 'number')    script += setNested('Basic Correction', 'Contrast', b.contrast);
    if (typeof b.highlights === 'number')  script += setNested('Basic Correction', 'Highlights', b.highlights);
    if (typeof b.shadows === 'number')     script += setNested('Basic Correction', 'Shadows', b.shadows);
    if (typeof b.whites === 'number')      script += setNested('Basic Correction', 'Whites', b.whites);
    if (typeof b.blacks === 'number')      script += setNested('Basic Correction', 'Blacks', b.blacks);
    if (typeof b.saturation === 'number')  script += setNested('Basic Correction', 'Saturation', b.saturation);
    if (typeof b.temperature === 'number') script += setNested('Basic Correction', 'Temperature', b.temperature);
    if (typeof b.tint === 'number')        script += setNested('Basic Correction', 'Tint', b.tint);
  }

  if (params.creative) {
    const c = params.creative;
    if (typeof c.intensity === 'number')   script += setNested('Creative', 'Intensity', c.intensity);
    if (typeof c.sharpen === 'number')     script += setNested('Creative', 'Sharpen', c.sharpen);
    if (typeof c.vibrance === 'number')    script += setNested('Creative', 'Vibrance', c.vibrance);
    if (typeof c.fadedFilm === 'number')   script += setNested('Creative', 'Faded Film', c.fadedFilm);
  }

  if (params.vignette) {
    const v = params.vignette;
    if (typeof v.amount === 'number')      script += setNested('Vignette', 'Amount', v.amount);
    if (typeof v.midpoint === 'number')    script += setNested('Vignette', 'Midpoint', v.midpoint);
    if (typeof v.roundness === 'number')   script += setNested('Vignette', 'Roundness', v.roundness);
    if (typeof v.feather === 'number')     script += setNested('Vignette', 'Feather', v.feather);
  }

  script += generateResultObject({
    effectName: 'lumetri.name',
    effectIndex: 'lumetri.propertyIndex',
    appliedProperties: 'appliedProps',
    appliedCount: 'appliedProps.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Apply Lumetri Color');
}

// ============================================
// Phase 5b — Ultra Key (Keylight is 3rd-party; Ultra Key is the built-in
// Premiere keyer also bundled with AE since 24.x as "ADBE Ultra Key").
// MatchName verified: "ADBE Ultra2 Key" in AE 26.x (note the "Ultra2").
// ============================================

const ULTRA_KEY_OUTPUT_MAP: Record<string, number> = {
  COMPOSITE: 0,
  ALPHA_CHANNEL: 1,
  COLOR_CHANNEL: 2
};

const ULTRA_KEY_SETTING_MAP: Record<string, number> = {
  DEFAULT: 0,
  RELAXED: 1,
  AGGRESSIVE: 2
};

/**
 * Apply Ultra Key (chroma key) — primarily for Style C green-screen product
 * shots. The 4 main controls editors touch:
 *   - keyColor (RGB 0..1)
 *   - setting (Default | Relaxed | Aggressive)
 *   - output  (Composite | Alpha Channel | Color Channel)
 *   - matte cleanup: shrink/grow (Choke), soften (Soften), tolerance
 *
 * For finer controls (Spill Suppression, Color Correction sub-section) we
 * surface a `extras` map: `{propertyName: value}` mirroring apply_effect so
 * power users can poke any sub-property without us hard-coding every one.
 */
export function generateApplyUltraKey(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  keyColor?: { r: number; g: number; b: number };
  setting?: string;          // DEFAULT | RELAXED | AGGRESSIVE
  output?: string;           // COMPOSITE | ALPHA_CHANNEL | COLOR_CHANNEL
  matteShrinkGrow?: number;  // Choke matte, -100..+100
  matteSoften?: number;      // 0..100
  matteContrast?: number;    // 0..100
  transparency?: number;     // 0..100
  highlight?: number;        // 0..100
  shadow?: number;           // 0..100
  spillSuppression?: number; // 0..100 (Spill Suppression > Strength)
  extras?: Record<string, number | number[]>;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  script += 'var ultraKey = effects.addProperty("ADBE Ultra2 Key");\n';
  script += 'if (!ultraKey) {\n';
  script += '  throw new Error("Failed to add Ultra Key (ADBE Ultra2 Key). AE may be too old (need 24+).");\n';
  script += '}\n';

  script += 'var appliedProps = [];\n';
  script += 'var errors = [];\n';

  // Helper: walk top-level props once + build name→index map so sub-section
  // children (Matte Generation, Matte Cleanup, Spill Suppression, Color
  // Correction) become reachable. Ultra Key is FLAT like Lumetri, not nested.
  script += 'var indexMap = {};\n';
  script += 'for (var ui = 1; ui <= ultraKey.numProperties; ui++) {\n';
  script += '  try {\n';
  script += '    var un = ultraKey(ui).name;\n';
  script += '    if (un && indexMap[un] === undefined) indexMap[un] = ui;\n';
  script += '  } catch (e) {}\n';
  script += '}\n';

  // Helper inline: setByName
  const setByName = (name: string, valueLiteral: string, ranged: string = ''): string => {
    let s = '';
    s += 'try {\n';
    s += '  var i_ = indexMap["' + escapeString(name) + '"];\n';
    s += '  if (i_ === undefined) { errors.push("' + escapeString(name) + ':no-map"); }\n';
    s += '  else { ultraKey(i_).setValue(' + valueLiteral + '); appliedProps.push("' + escapeString(name) + '"); }\n';
    s += '} catch (e' + ranged + ') { errors.push("' + escapeString(name) + ':" + (e' + ranged + '.message || String(e' + ranged + '))); }\n';
    return s;
  };

  if (params.keyColor) {
    script += setByName('Key Color', colorToES3(params.keyColor));
  }
  if (params.output) {
    const code = ULTRA_KEY_OUTPUT_MAP[String(params.output).toUpperCase()];
    if (code !== undefined) {
      // Output is a popup (1-based in AE), map: 0→1, 1→2, 2→3
      script += setByName('Output', String(code + 1));
    }
  }
  if (params.setting) {
    const code = ULTRA_KEY_SETTING_MAP[String(params.setting).toUpperCase()];
    if (code !== undefined) {
      script += setByName('Setting', String(code + 1));
    }
  }
  if (typeof params.transparency === 'number') {
    script += setByName('Transparency', String(params.transparency));
  }
  if (typeof params.highlight === 'number') {
    script += setByName('Highlight', String(params.highlight));
  }
  if (typeof params.shadow === 'number') {
    script += setByName('Shadow', String(params.shadow));
  }
  if (typeof params.matteShrinkGrow === 'number') {
    // Matte Cleanup > Choke
    script += setByName('Choke', String(params.matteShrinkGrow));
  }
  if (typeof params.matteSoften === 'number') {
    script += setByName('Soften', String(params.matteSoften));
  }
  if (typeof params.matteContrast === 'number') {
    script += setByName('Contrast', String(params.matteContrast));
  }
  if (typeof params.spillSuppression === 'number') {
    // The Spill Suppression header has a Strength child also named "Strength"
    // in some AE versions; setByName will pick the first match.
    script += setByName('Range', String(params.spillSuppression));
  }

  if (params.extras) {
    for (const k in params.extras) {
      if (Object.prototype.hasOwnProperty.call(params.extras, k)) {
        const v = params.extras[k];
        const lit = Array.isArray(v) ? arrayToES3(v) : String(v);
        script += setByName(k, lit);
      }
    }
  }

  script += generateResultObject({
    effectName: 'ultraKey.name',
    effectIndex: 'ultraKey.propertyIndex',
    appliedProperties: 'appliedProps',
    appliedCount: 'appliedProps.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Apply Ultra Key');
}

// ============================================
// Phase 5b — Warp Stabilizer (ADBE Warp Stabilizer VFX in AE 24+)
// ============================================

const WARP_METHOD_MAP: Record<string, number> = {
  POSITION: 1,
  POSITION_SCALE_ROTATION: 2,
  PERSPECTIVE: 3,
  SUBSPACE_WARP: 4
};

const WARP_BORDER_FRAMING_MAP: Record<string, number> = {
  STABILIZE_ONLY: 1,
  STABILIZE_CROP: 2,
  STABILIZE_CROP_AUTO_SCALE: 3,
  STABILIZE_SYNTHESIZE_EDGES: 4
};

const WARP_RESULT_MAP: Record<string, number> = {
  SMOOTH_MOTION: 1,
  NO_MOTION: 2
};

/**
 * Apply Warp Stabilizer VFX to a layer.
 *
 * IMPORTANT: AE runs the stabilization analysis ASYNCHRONOUSLY on a background
 * thread after the effect is added. The script returns immediately — the
 * effect will spend 30s–several minutes "Analyzing" then "Stabilizing" while
 * the editor watches the layer's status banner. We do NOT block waiting; this
 * tool only schedules + configures, and a follow-up render/render-preview
 * call will see the stabilized footage.
 */
export function generateApplyWarpStabilizer(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  result?: string;           // SMOOTH_MOTION | NO_MOTION
  smoothness?: number;       // 0..100 (% of motion to smooth)
  method?: string;           // POSITION | POSITION_SCALE_ROTATION | PERSPECTIVE | SUBSPACE_WARP
  borderFraming?: string;    // STABILIZE_ONLY | STABILIZE_CROP | STABILIZE_CROP_AUTO_SCALE | STABILIZE_SYNTHESIZE_EDGES
  autoScale?: { maximumScale?: number; actionSafeMargin?: number };
  rollingShutterRipple?: string; // AUTOMATIC_REDUCTION | ENHANCED_REDUCTION
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  script += 'var stab = effects.addProperty("ADBE Warp Stabilizer VFX");\n';
  script += 'if (!stab) {\n';
  script += '  throw new Error("Failed to add Warp Stabilizer (ADBE Warp Stabilizer VFX). AE may be missing the plugin.");\n';
  script += '}\n';

  script += 'var appliedProps = [];\n';
  script += 'var errors = [];\n';

  // Walk top-level to build name map (Warp Stabilizer has nested groups but
  // most controls are reachable by name at top level).
  script += 'var indexMap = {};\n';
  script += 'for (var wi = 1; wi <= stab.numProperties; wi++) {\n';
  script += '  try {\n';
  script += '    var wn = stab(wi).name;\n';
  script += '    if (wn && indexMap[wn] === undefined) indexMap[wn] = wi;\n';
  script += '  } catch (e) {}\n';
  script += '}\n';

  const setByName = (name: string, valueLiteral: string): string => {
    let s = '';
    s += 'try {\n';
    s += '  var ix = indexMap["' + escapeString(name) + '"];\n';
    s += '  if (ix === undefined) { errors.push("' + escapeString(name) + ':no-map"); }\n';
    s += '  else { stab(ix).setValue(' + valueLiteral + '); appliedProps.push("' + escapeString(name) + '"); }\n';
    s += '} catch (e) { errors.push("' + escapeString(name) + ':" + (e.message || String(e))); }\n';
    return s;
  };

  if (params.result) {
    const code = WARP_RESULT_MAP[String(params.result).toUpperCase()];
    if (code !== undefined) script += setByName('Result', String(code));
  }
  if (typeof params.smoothness === 'number') {
    script += setByName('Smoothness', String(params.smoothness));
  }
  if (params.method) {
    const code = WARP_METHOD_MAP[String(params.method).toUpperCase()];
    if (code !== undefined) script += setByName('Method', String(code));
  }
  if (params.borderFraming) {
    const code = WARP_BORDER_FRAMING_MAP[String(params.borderFraming).toUpperCase()];
    if (code !== undefined) script += setByName('Framing', String(code));
  }
  if (params.autoScale) {
    if (typeof params.autoScale.maximumScale === 'number') {
      script += setByName('Maximum Scale', String(params.autoScale.maximumScale));
    }
    if (typeof params.autoScale.actionSafeMargin === 'number') {
      script += setByName('Action-Safe Margin', String(params.autoScale.actionSafeMargin));
    }
  }
  if (params.rollingShutterRipple) {
    const code = params.rollingShutterRipple.toUpperCase() === 'ENHANCED_REDUCTION' ? 2 : 1;
    script += setByName('Rolling Shutter Ripple', String(code));
  }

  script += generateResultObject({
    effectName: 'stab.name',
    effectIndex: 'stab.propertyIndex',
    appliedProperties: 'appliedProps',
    appliedCount: 'appliedProps.length',
    errors: 'errors',
    note: '"Stabilizer analysis runs ASYNC in AE background — editor will see Analyzing → Stabilizing banner. Render/preview will use stabilized result once analysis completes."'
  });

  return wrapInUndoGroup(script, 'Apply Warp Stabilizer');
}
