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
// Phase 5b — Keylight (Foundry plugin bundled with AE, the recommended
// chroma keyer for AE). Display name "Keylight (1.2)", matchName "Keylight
// 906". Verified live on AE 2026 with /Applications/Adobe After Effects
// 2026/Plug-ins/Effects/Keylight/KeylightPro.plugin.
//
// IMPORTANT: We initially targeted Ultra Key (ADBE Ultra2 Key) here, but that
// effect is PREMIERE PRO ONLY — AE 2026 does NOT ship Ultra Key. Keylight is
// AE's industry-standard chroma keyer (and gives a better matte for hair/
// translucents anyway).
//
// Property reference (verified live via probe 2026-05-24):
//   - "Screen Colour"     RGB array, the colour to key out
//   - "Screen Gain"       0..200, default 100 — overall matte strength
//   - "Screen Balance"    0..100, default 50 — colour-channel balance
//   - "Despill Bias"      RGB, the spill colour
//   - "Alpha Bias"        RGB
//   - "View"              popup 1..11 (1=Final Result, 2=Source, ...)
//   - "Screen Pre-blur"   0..10
//   - "Screen Matte" group, sub-properties Clip Black, Clip White, Screen
//     Shrink/Grow, Screen Softness, Screen Despot Black/White
//   - "Inside Mask" / "Outside Mask" groups (mask-based key cleanup)
//   - "Foreground Colour Correction" group
//   - "Edge Colour Correction" group
//   - "Source Crops" group
// ============================================

// View popup map — values match the dropdown in AE
const KEYLIGHT_VIEW_MAP: Record<string, number> = {
  FINAL_RESULT: 1,
  SOURCE: 2,
  SOURCE_ALPHA: 3,
  CORRECTED_SOURCE: 4,
  CORRECTED_SOURCE_ALPHA: 5,
  COLOUR_CORRECTION_EDGES: 6,
  SCREEN_MATTE: 7,
  INSIDE_MASK: 8,
  OUTSIDE_MASK: 9,
  COMBINED_MATTE: 10,
  STATUS: 11
};

/**
 * Apply Keylight chroma key — for Style C green-screen product shots and any
 * other chroma keying need in AE.
 *
 * Common preset for typical green screen:
 *   keyColor: {r:0, g:1, b:0}  // bright green
 *   screenGain: 100, screenBalance: 50
 *   view: FINAL_RESULT
 *   matte: { clipBlack: 10, clipWhite: 90, screenShrinkGrow: -1, screenSoftness: 1 }
 *
 * `extras` is a power-user escape hatch for any flat sub-property — useful
 * because Keylight has 50+ properties across nested groups (Inside Mask,
 * Outside Mask, Foreground Colour Correction, etc.) we don't surface here.
 */
export function generateApplyKeylight(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  keyColor?: { r: number; g: number; b: number };  // Screen Colour
  screenGain?: number;       // 0..200, default 100
  screenBalance?: number;    // 0..100, default 50
  despillBias?: { r: number; g: number; b: number };
  alphaBias?: { r: number; g: number; b: number };
  view?: string;             // FINAL_RESULT | SOURCE | SCREEN_MATTE | ...
  screenPreBlur?: number;    // 0..10
  matte?: {
    clipBlack?: number;      // 0..100
    clipWhite?: number;      // 0..100
    clipRollback?: number;   // 0..100
    screenShrinkGrow?: number;  // -10..+10
    screenSoftness?: number;    // 0..10
    screenDespotBlack?: number; // 0..10
    screenDespotWhite?: number; // 0..10
  };
  extras?: Record<string, number | number[]>;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  // Use display name — apply_effect-style resolution. matchName "Keylight 906"
  // can also be used directly; the display name route is friendlier if the
  // matchName drifts between Keylight builds.
  script += 'var keylight = effects.addProperty("Keylight (1.2)");\n';
  script += 'if (!keylight) {\n';
  script += '  throw new Error("Failed to add Keylight. Plugin missing — check /Applications/Adobe After Effects */Plug-ins/Effects/Keylight/");\n';
  script += '}\n';

  script += 'var appliedProps = [];\n';
  script += 'var errors = [];\n';

  // Keylight property tree is FLAT — section headers like "Screen Matte"
  // exist as labels but are NOT PropertyGroups (verified live 2026-05-24).
  // Children (Clip Black, Clip White, Screen Shrink/Grow, ...) are reachable
  // directly at top level via keylight.property(name). This matches the
  // Lumetri pattern from Phase 5a (same Adobe convention).
  const setTop = (propName: string, valueLiteral: string): string => {
    let s = '';
    s += 'try {\n';
    s += '  var p_ = keylight.property("' + escapeString(propName) + '");\n';
    s += '  if (!p_) { errors.push("' + escapeString(propName) + ':not-found"); }\n';
    s += '  else { p_.setValue(' + valueLiteral + '); appliedProps.push("' + escapeString(propName) + '"); }\n';
    s += '} catch (e) { errors.push("' + escapeString(propName) + ':" + (e.message || String(e))); }\n';
    return s;
  };

  if (params.keyColor) {
    script += setTop('Screen Colour', colorToES3(params.keyColor));
  }
  if (typeof params.screenGain === 'number') {
    script += setTop('Screen Gain', String(params.screenGain));
  }
  if (typeof params.screenBalance === 'number') {
    script += setTop('Screen Balance', String(params.screenBalance));
  }
  if (params.despillBias) {
    script += setTop('Despill Bias', colorToES3(params.despillBias));
  }
  if (params.alphaBias) {
    script += setTop('Alpha Bias', colorToES3(params.alphaBias));
  }
  if (params.view) {
    const code = KEYLIGHT_VIEW_MAP[String(params.view).toUpperCase()];
    if (code !== undefined) {
      script += setTop('View', String(code));
    }
  }
  if (typeof params.screenPreBlur === 'number') {
    script += setTop('Screen Pre-blur', String(params.screenPreBlur));
  }

  if (params.matte) {
    const m = params.matte;
    // FLAT tree: all Screen Matte children are top-level on the Keylight
    // effect (verified live AE 2026), reachable via keylight.property(name).
    if (typeof m.clipBlack === 'number')         script += setTop('Clip Black', String(m.clipBlack));
    if (typeof m.clipWhite === 'number')         script += setTop('Clip White', String(m.clipWhite));
    if (typeof m.clipRollback === 'number')      script += setTop('Clip Rollback', String(m.clipRollback));
    if (typeof m.screenShrinkGrow === 'number')  script += setTop('Screen Shrink/Grow', String(m.screenShrinkGrow));
    if (typeof m.screenSoftness === 'number')    script += setTop('Screen Softness', String(m.screenSoftness));
    if (typeof m.screenDespotBlack === 'number') script += setTop('Screen Despot Black', String(m.screenDespotBlack));
    if (typeof m.screenDespotWhite === 'number') script += setTop('Screen Despot White', String(m.screenDespotWhite));
  }

  if (params.extras) {
    for (const k in params.extras) {
      if (Object.prototype.hasOwnProperty.call(params.extras, k)) {
        const v = params.extras[k];
        const lit = Array.isArray(v) ? arrayToES3(v) : String(v);
        script += setTop(k, lit);
      }
    }
  }

  script += generateResultObject({
    effectName: 'keylight.name',
    effectIndex: 'keylight.propertyIndex',
    appliedProperties: 'appliedProps',
    appliedCount: 'appliedProps.length',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Apply Keylight');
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
  // matchName verified live AE 2026: "ADBE SubspaceStabilizer" (NOT "ADBE
  // Warp Stabilizer VFX" which I initially guessed). The display name is
  // "Warp Stabilizer" but Adobe's internal matchName retains the original
  // Subspace name from when this plugin was introduced (AE CS5.5).
  script += 'var stab = effects.addProperty("ADBE SubspaceStabilizer");\n';
  script += 'if (!stab) {\n';
  script += '  throw new Error("Failed to add Warp Stabilizer (ADBE SubspaceStabilizer). AE may be missing the plugin.");\n';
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

// ============================================
// Phase 5c — Apply LUT (3D LUT file → layer)
// ============================================

/**
 * generateApplyLut — prepare a layer for 3D LUT application.
 *
 * **AE LIMITATION (verified live 2026-05-24, multi-attempt):** AE does NOT
 * permit programmatic loading of a custom .cube/.3dl LUT file from
 * ExtendScript. Three routes were tried and ALL hang or fail:
 *
 *   1. Standalone "Apply Color LUT" (`ADBE Apply Color LUT2`) — pops a modal
 *      FILE PICKER at addProperty time that `beginSuppressDialogs` cannot
 *      catch. AE hangs until user Cancels.
 *   2. Lumetri "Basic Correction > Input LUT" — popup (1D number), not a
 *      File property. setValue(File) throws "File is not a number".
 *   3. Setting Input LUT popup to value 2 ("Custom...") — triggers ANOTHER
 *      file picker, AE hangs.
 *
 * **THEREFORE this tool is best-effort PREP, not full automation:**
 *   - Applies Lumetri Color (or Apply Color LUT if `standalone=true`) to
 *     the layer so the editor has a ready slot
 *   - Returns the LUT file path + clear instruction telling the editor to
 *     drag/load the LUT manually via the AE Effects panel
 *   - status="manual-load-required" + manualSteps array with exact UI
 *     instructions
 *
 * Future workaround: if editor exports LUT as a .look preset and saves it
 * to AE's standard Looks directory, Lumetri "Creative > Look" popup may
 * accept setValue(File) since .look files are AE-native presets. Not
 * implemented here — preprocessing burden.
 */
export function generateApplyLut(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  lutPath: string;
  standalone?: boolean;     // default false (uses Lumetri); true = standalone Apply Color LUT (still requires manual load)
}): string {
  if (!params.lutPath) {
    return 'throw new Error("lutPath required");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Verify LUT file exists
  script += 'var lutFile = new File("' + escapeString(params.lutPath) + '");\n';
  script += 'if (!lutFile.exists) {\n';
  script += '  throw new Error("LUT file not found: ' + escapeString(params.lutPath) + '");\n';
  script += '}\n';

  script += 'app.beginSuppressDialogs();\n';
  script += 'var effects = layer.property("Effects");\n';
  script += 'var lutEffect = null;\n';
  script += 'var lutMatchName = "";\n';
  script += 'var errors = [];\n';

  const useStandalone = params.standalone === true;

  if (useStandalone) {
    // Note: this WILL hang on a file picker dialog. We add the effect anyway
    // for editors who want to manually pick the LUT in the UI; this saves
    // them clicking Effects > Color Correction > Apply Color LUT.
    script += 'try {\n';
    script += '  lutEffect = effects.addProperty("ADBE Apply Color LUT2");\n';
    script += '  lutMatchName = "ADBE Apply Color LUT2";\n';
    script += '} catch (e) { errors.push("standalone fail (likely file dialog hang): " + (e.message || String(e))); }\n';
  } else {
    // Lumetri Color — safe, no dialogs
    script += 'try {\n';
    script += '  lutEffect = effects.addProperty("ADBE Lumetri");\n';
    script += '  lutMatchName = "ADBE Lumetri";\n';
    script += '} catch (e) { errors.push("addLumetri:" + (e.message || String(e))); }\n';
  }

  script += 'app.endSuppressDialogs(false);\n';

  const manualStepsLumetri =
    '"1. Select the layer in AE timeline", ' +
    '"2. In Effect Controls panel, find \\"Lumetri Color\\" effect", ' +
    '"3. Expand \\"Basic Correction\\" section", ' +
    '"4. Click the \\"Input LUT\\" dropdown → Browse...", ' +
    '"5. Navigate to and select: " + lutFile.fsName';

  const manualStepsStandalone =
    '"1. Select the layer in AE timeline", ' +
    '"2. The file picker dialog should already be open (or click \\"Apply Color LUT\\" effect)", ' +
    '"3. Select: " + lutFile.fsName';

  script += 'var manualSteps = ' + (useStandalone
    ? '[' + manualStepsStandalone + ']'
    : '[' + manualStepsLumetri + ']') + ';\n';

  script += generateResultObject({
    success: 'lutEffect !== null',
    status: '"manual-load-required"',
    effectName: 'lutEffect ? lutEffect.name : null',
    matchName: 'lutMatchName',
    lutPath: 'lutFile.fsName',
    manualSteps: 'manualSteps',
    note: '"AE does not permit programmatic LUT file loading from ExtendScript. The effect is applied; the LUT file must be loaded manually via AE Effects panel. See manualSteps."',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Apply LUT (prep)');
}
