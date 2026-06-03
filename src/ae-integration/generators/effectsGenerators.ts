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
 *   - Applies Lumetri Color to the layer so the editor has a ready slot
 *   - Returns the LUT file path + clear instruction telling the editor to
 *     drag/load the LUT manually via the AE Effects panel
 *   - status="manual-load-required" + manualSteps array with exact UI
 *     instructions
 *
 * **Bug #11 (retired `standalone` param):** Originally exposed a `standalone`
 * flag that added "ADBE Apply Color LUT2" instead of Lumetri. That branch
 * is now hard-blocked because the file picker it triggers cannot be
 * dismissed by `app.beginSuppressDialogs()` AND does NOT auto-dismiss after
 * the CEP timeout (verified 2026-05-24) — bridge stays frozen until a
 * human clicks Cancel in AE. Param is accepted for backwards-compat schema
 * stability but rejected at runtime when set to `true`.
 */
export function generateApplyLut(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  lutPath: string;
  standalone?: boolean;     // RETIRED (bug #11): throws if true; only Lumetri path is supported
}): string {
  if (!params.lutPath) {
    return 'throw new Error("lutPath required");\n';
  }

  // Bug #11 guard: reject standalone=true at generator time so the file
  // picker never opens. Same hard-block pattern as save_project no-path
  // (bug #1) and close_project save:true on Untitled (bug #10).
  if (params.standalone === true) {
    return 'throw new Error("apply_lut(standalone:true) is disabled (bug #11) — AE pops a native file picker that beginSuppressDialogs cannot suppress and that does not auto-dismiss after timeout. Use the default Lumetri path and load the LUT manually via the AE Effects panel.");\n';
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

  script += 'var effects = layer.property("Effects");\n';
  script += 'var lutEffect = null;\n';
  script += 'var errors = [];\n';

  // Lumetri Color — safe, no dialogs. host.jsx already wraps the whole
  // script in beginSuppressDialogs/endSuppressDialogs, so no per-tool
  // suppress is needed here.
  script += 'try {\n';
  script += '  lutEffect = effects.addProperty("ADBE Lumetri");\n';
  script += '} catch (e) { errors.push("addLumetri:" + (e.message || String(e))); }\n';

  const manualStepsLumetri =
    '"1. Select the layer in AE timeline", ' +
    '"2. In Effect Controls panel, find \\"Lumetri Color\\" effect", ' +
    '"3. Expand \\"Basic Correction\\" section", ' +
    '"4. Click the \\"Input LUT\\" dropdown → Browse...", ' +
    '"5. Navigate to and select: " + lutFile.fsName';

  script += 'var manualSteps = [' + manualStepsLumetri + '];\n';

  // prepDone replaces the old `success` field, which conflicted with
  // `status:"manual-load-required"` (effect prep succeeded but the LUT
  // still needs manual load — calling this "success" misled automation).
  script += generateResultObject({
    prepDone: 'lutEffect !== null',
    status: '"manual-load-required"',
    effectName: 'lutEffect ? lutEffect.name : null',
    matchName: '"ADBE Lumetri"',
    lutPath: 'lutFile.fsName',
    manualSteps: 'manualSteps',
    note: '"AE does not permit programmatic LUT file loading from ExtendScript. The Lumetri Color effect is applied; the LUT file must be loaded manually via AE Effects panel. See manualSteps."',
    errors: 'errors'
  });

  return wrapInUndoGroup(script, 'Apply LUT (prep)');
}

// ============================================
// PHASE 6 — Motion Graphics Pro
// ============================================

/**
 * Generate script to enable Time Remap on an AV layer with one of 3 preset modes.
 *
 * - `freeze`: hold a single source frame (default first frame) for the layer's
 *   timeline duration (or a shorter `holdDuration`). Both keyframes use HOLD
 *   interpolation so playback stays locked to that frame.
 * - `reverse`: layer plays backwards over its existing timeline duration
 *   (start kf = source.duration, end kf = 0).
 * - `speed_ramp`: uniform speed multiplier within the layer's timeline window.
 *   `speed` > 1 = faster than source (consumes more source per timeline second),
 *   `speed` < 1 = slow-mo. Source-time at end kf is clamped to source.duration.
 *
 * Time Remap requires an AVLayer with a footage/comp source — text/null/light/
 * camera layers throw.
 */
export function generateTimeRemapLayer(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  mode: 'freeze' | 'reverse' | 'speed_ramp';
  freezeTime?: number;       // freeze mode: source time (sec) to hold (default 0)
  holdDuration?: number;     // freeze mode: how long the hold lasts on timeline (default = layer duration)
  speed?: number;            // speed_ramp mode: multiplier (default 1.0)
}): string {
  if (!params.mode) {
    return 'throw new Error("mode required: freeze | reverse | speed_ramp");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // AV-layer guard — Time Remap doesn't apply to text/null/shape/light/camera
  script += 'if (!(layer instanceof AVLayer)) {\n';
  script += '  throw new Error("Time Remap requires an AV layer (footage or composition). Got: " + (layer ? layer.constructor.name : "null"));\n';
  script += '}\n';
  script += 'if (!layer.source) {\n';
  script += '  throw new Error("Layer has no source — Time Remap needs a footage/comp source");\n';
  script += '}\n';

  // Capture layer + source timing
  script += 'var layerStart = layer.inPoint;\n';
  script += 'var layerEnd = layer.outPoint;\n';
  script += 'var layerDur = layerEnd - layerStart;\n';
  script += 'var srcDur = layer.source.duration;\n';
  script += 'if (!srcDur || srcDur <= 0) {\n';
  script += '  throw new Error("Source duration is zero — cannot Time Remap a still-only source meaningfully");\n';
  script += '}\n';

  // Reset to a known state: AE auto-creates 2 keys at inPoint/outPoint with
  // values 0 and srcDur on a FRESH timeRemap enable. If the layer was already
  // enabled (e.g. from a prior failed run), we toggle off→on to force AE to
  // recreate those defaults — otherwise re-enabling is a no-op and the key
  // state is unpredictable.
  // CRITICAL: we MUST keep at least one keyframe alive — wiping all keys via
  // removeKey() puts the property into a "hidden" state and subsequent
  // setValueAtTime() throws "property or parent property is hidden"
  // (verified live on AE 2026 with precomp source, 2026-05-24).
  script += 'if (layer.timeRemapEnabled) {\n';
  script += '  layer.timeRemapEnabled = false;\n';
  script += '}\n';
  script += 'layer.timeRemapEnabled = true;\n';
  script += 'var trp = layer.property("ADBE Time Remapping");\n';
  script += 'if (!trp) {\n';
  script += '  throw new Error("Failed to access Time Remap property after enabling");\n';
  script += '}\n';

  // AE creates kf 1 at layer.inPoint and kf 2 at layer.outPoint by default.
  script += 'if (trp.numKeys < 2) {\n';
  script += '  throw new Error("Expected 2 default Time Remap keyframes after enable, got " + trp.numKeys);\n';
  script += '}\n';

  script += 'var modeResult = "";\n';
  script += 'var kfPlan = [];\n';

  if (params.mode === 'freeze') {
    const freezeTime = params.freezeTime !== undefined ? params.freezeTime : 0;
    script += 'var freezeT = ' + freezeTime + ';\n';
    script += 'if (freezeT < 0) freezeT = 0;\n';
    script += 'if (freezeT > srcDur) freezeT = srcDur;\n';

    if (params.holdDuration !== undefined) {
      script += 'var holdEnd = layerStart + ' + params.holdDuration + ';\n';
      script += 'if (holdEnd > layerEnd) holdEnd = layerEnd;\n';
      script += 'if (holdEnd <= layerStart) holdEnd = layerStart + (1 / comp.frameRate);\n'; // at least 1 frame
    } else {
      script += 'var holdEnd = layerEnd;\n';
    }

    // Modify kf 1 (at layer.inPoint) in place — value → freezeT.
    script += 'trp.setValueAtKey(1, freezeT);\n';
    // For kf 2: if holdEnd === layerEnd, modify in place. Else add a NEW key
    // at holdEnd and remove the original kf at layerEnd. ExtendScript's
    // Property has no setTimeAtKey — addKey+removeKey is the only way to
    // relocate a keyframe.
    script += 'if (holdEnd === layerEnd) {\n';
    script += '  trp.setValueAtKey(2, freezeT);\n';
    script += '} else {\n';
    script += '  var newIdx = trp.addKey(holdEnd);\n';
    script += '  trp.setValueAtKey(newIdx, freezeT);\n';
    // Remove the now-stale key at layerEnd. addKey may renumber, so re-scan.
    script += '  for (var k = trp.numKeys; k >= 1; k--) {\n';
    script += '    if (k !== newIdx && Math.abs(trp.keyTime(k) - layerEnd) < 0.0001) {\n';
    script += '      trp.removeKey(k);\n';
    script += '      break;\n';
    script += '    }\n';
    script += '  }\n';
    script += '}\n';
    // HOLD interpolation locks the frame on every remaining key.
    script += 'for (var k = 1; k <= trp.numKeys; k++) {\n';
    script += '  trp.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);\n';
    script += '}\n';
    script += 'modeResult = "freeze";\n';
    script += 'kfPlan.push({ time: layerStart, sourceTime: freezeT, interp: "HOLD" });\n';
    script += 'kfPlan.push({ time: holdEnd, sourceTime: freezeT, interp: "HOLD" });\n';
  } else if (params.mode === 'reverse') {
    // kf 1 (at inPoint): value → srcDur (end of source)
    // kf 2 (at outPoint): value → 0 (start of source)
    script += 'trp.setValueAtKey(1, srcDur);\n';
    script += 'trp.setValueAtKey(2, 0);\n';
    script += 'modeResult = "reverse";\n';
    script += 'kfPlan.push({ time: layerStart, sourceTime: srcDur, interp: "LINEAR" });\n';
    script += 'kfPlan.push({ time: layerEnd, sourceTime: 0, interp: "LINEAR" });\n';
  } else if (params.mode === 'speed_ramp') {
    const speed = params.speed !== undefined ? params.speed : 1.0;
    if (speed <= 0) {
      return 'throw new Error("speed must be > 0");\n';
    }
    script += 'var spd = ' + speed + ';\n';
    // value at layer end = layerDur * spd, clamped to source duration
    script += 'var endSrc = layerDur * spd;\n';
    script += 'var clamped = false;\n';
    script += 'if (endSrc > srcDur) { endSrc = srcDur; clamped = true; }\n';
    // kf 1 (at inPoint): value → 0
    // kf 2 (at outPoint): value → endSrc
    script += 'trp.setValueAtKey(1, 0);\n';
    script += 'trp.setValueAtKey(2, endSrc);\n';
    script += 'modeResult = "speed_ramp";\n';
    script += 'kfPlan.push({ time: layerStart, sourceTime: 0, interp: "LINEAR" });\n';
    script += 'kfPlan.push({ time: layerEnd, sourceTime: endSrc, interp: "LINEAR", clamped: clamped });\n';
  } else {
    return 'throw new Error("Unknown mode: ' + escapeString(params.mode) + ' (expected freeze | reverse | speed_ramp)");\n';
  }

  script += generateResultObject({
    success: 'true',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    mode: 'modeResult',
    timeRemapEnabled: 'layer.timeRemapEnabled',
    layerInPoint: 'layerStart',
    layerOutPoint: 'layerEnd',
    sourceDuration: 'srcDur',
    keyframes: 'kfPlan',
    keyCount: 'trp.numKeys'
  });

  return wrapInUndoGroup(script, 'Time Remap Layer');
}

// ─── Phase 7 effects ────────────────────────────────────────────────────────

/**
 * Apply Set Matte effect — composite one layer using another layer's channel
 * as the alpha matte. Equivalent to AE Effects > Channel > Set Matte.
 */
export function generateApplySetMatte(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  matteLayerIndex?: number;
  matteLayerName?: string;
  useForMatte?: 'alpha' | 'luma' | 'red' | 'green' | 'blue' | 'max' | 'min';
  invertMatte?: boolean;
  composeWithOriginal?: boolean;
  stretchToFit?: boolean;
  premultiply?: boolean;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Resolve matte layer index (1-based within comp)
  script += 'var matteLayerIdx = 0;\n';
  if (params.matteLayerIndex !== undefined) {
    script += 'matteLayerIdx = ' + params.matteLayerIndex + ';\n';
  } else if (params.matteLayerName !== undefined) {
    script += 'for (var mi = 1; mi <= comp.numLayers; mi++) {\n';
    script += '  if (comp.layer(mi).name === "' + escapeString(params.matteLayerName) + '") {\n';
    script += '    matteLayerIdx = mi;\n';
    script += '    break;\n';
    script += '  }\n';
    script += '}\n';
    script += 'if (matteLayerIdx === 0) throw new Error("Matte layer not found: ' + escapeString(params.matteLayerName || '') + '");\n';
  }

  script += 'var effects = layer.property("Effects");\n';
  script += 'var sfx = effects.addProperty("ADBE Set Matte3");\n';
  script += 'if (!sfx) throw new Error("Failed to add Set Matte effect (ADBE Set Matte3)");\n';

  // "Take Matte From Layer" popup — 1-based layer index within comp
  if (params.matteLayerIndex !== undefined || params.matteLayerName !== undefined) {
    script += 'try {\n';
    script += '  var matteProp = sfx.property("Take Matte From Layer");\n';
    script += '  if (matteProp && matteLayerIdx > 0) matteProp.setValue(matteLayerIdx);\n';
    script += '} catch (e) {}\n';
  }

  // "Use For Matte" — popup enum values (1-based in AE):
  //   1=Alpha Channel, 2=Color Channel (all), 3=Red, 4=Green, 5=Blue,
  //   6=Luminance, 7=Hue, 8=Lightness, 9=Saturation, 10=Max Channel, 11=Min Channel
  const matteChannelMap: Record<string, number> = {
    alpha: 1, luma: 6, red: 3, green: 4, blue: 5, max: 10, min: 11
  };
  const matteChannel = matteChannelMap[params.useForMatte || 'alpha'] || 1;
  script += 'try {\n';
  script += '  var useProp = sfx.property("Use For Matte");\n';
  script += '  if (useProp) useProp.setValue(' + matteChannel + ');\n';
  script += '} catch (e) {}\n';

  if (params.invertMatte !== undefined) {
    script += 'try {\n';
    script += '  var invProp = sfx.property("Invert Matte");\n';
    script += '  if (invProp) invProp.setValue(' + (params.invertMatte ? 'true' : 'false') + ');\n';
    script += '} catch (e) {}\n';
  }
  if (params.stretchToFit !== undefined) {
    script += 'try {\n';
    script += '  var stfProp = sfx.property("If Layer Sizes Differ");\n';
    // 1=Center, 2=Stretch To Fit
    script += '  if (stfProp) stfProp.setValue(' + (params.stretchToFit ? '2' : '1') + ');\n';
    script += '} catch (e) {}\n';
  }
  if (params.composeWithOriginal !== undefined) {
    script += 'try {\n';
    script += '  var cmpProp = sfx.property("Compose Matte with Original");\n';
    script += '  if (cmpProp) cmpProp.setValue(' + (params.composeWithOriginal ? 'true' : 'false') + ');\n';
    script += '} catch (e) {}\n';
  }
  if (params.premultiply !== undefined) {
    script += 'try {\n';
    script += '  var pmProp = sfx.property("Premultiply Matte Layer");\n';
    script += '  if (pmProp) pmProp.setValue(' + (params.premultiply ? 'true' : 'false') + ');\n';
    script += '} catch (e) {}\n';
  }

  script += generateResultObject({
    effectName: 'sfx.name',
    matchName: 'sfx.matchName',
    effectIndex: 'sfx.propertyIndex',
    matteLayerIndex: 'matteLayerIdx',
    useForMatte: '"' + (params.useForMatte || 'alpha') + '"',
    invertMatte: String(params.invertMatte || false)
  });

  return wrapInUndoGroup(script, 'Apply Set Matte');
}

/**
 * Apply a named color-grade preset via Lumetri Color.
 * Presets: warm | cool | cinematic | vintage | desaturated
 * Manual values (basic Lumetri params) override the preset when provided.
 */
export function generateApplyColorFinesse(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  preset?: 'warm' | 'cool' | 'cinematic' | 'vintage' | 'desaturated';
  // Manual overrides (Lumetri Basic)
  exposure?: number;
  contrast?: number;
  highlights?: number;
  shadows?: number;
  whites?: number;
  blacks?: number;
  saturation?: number;
  temperature?: number;
  tint?: number;
}): string {
  // Preset → Lumetri Basic values
  type BasicPreset = { exposure?: number; contrast?: number; highlights?: number; shadows?: number; whites?: number; blacks?: number; saturation?: number; temperature?: number; tint?: number };
  const PRESETS: Record<string, BasicPreset> = {
    warm:        { temperature: 25, tint: 8, saturation: 110, highlights: -10 },
    cool:        { temperature: -25, tint: -8, saturation: 95, highlights: -5 },
    cinematic:   { contrast: 20, saturation: 80, shadows: -10, highlights: -15, blacks: -10 },
    vintage:     { saturation: 70, contrast: 10, highlights: -20, shadows: 15, temperature: 15 },
    desaturated: { saturation: 50, contrast: 8, shadows: -5 }
  };

  const base: BasicPreset = params.preset ? (PRESETS[params.preset] || {}) : {};

  // Manual params override preset
  const final: BasicPreset = {
    exposure:    params.exposure    !== undefined ? params.exposure    : base.exposure,
    contrast:    params.contrast    !== undefined ? params.contrast    : base.contrast,
    highlights:  params.highlights  !== undefined ? params.highlights  : base.highlights,
    shadows:     params.shadows     !== undefined ? params.shadows     : base.shadows,
    whites:      params.whites      !== undefined ? params.whites      : base.whites,
    blacks:      params.blacks      !== undefined ? params.blacks      : base.blacks,
    saturation:  params.saturation  !== undefined ? params.saturation  : base.saturation,
    temperature: params.temperature !== undefined ? params.temperature : base.temperature,
    tint:        params.tint        !== undefined ? params.tint        : base.tint
  };

  // Delegate to generateApplyLumetri with resolved values
  return generateApplyLumetri({
    compId: params.compId,
    compName: params.compName,
    layerIndex: params.layerIndex,
    layerName: params.layerName,
    basic: final as Parameters<typeof generateApplyLumetri>[0]['basic']
  });
}

/**
 * Apply CC Particle World with a named preset.
 * Presets: fireworks | rain | snow | sparkle
 * matchName may differ across AE versions — override via customMatchName if needed.
 */
export function generateApplyCCParticleWorld(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  preset?: 'fireworks' | 'rain' | 'snow' | 'sparkle';
  birthRate?: number;
  longevity?: number;
  velocity?: number;
  gravity?: number;
  particleType?: number;    // 0-10 enum
  birthColor?: number[];    // [r,g,b,a] 0-1
  deathColor?: number[];
  birthSize?: number;
  deathSize?: number;
  customMatchName?: string; // override if CC matchName differs on this AE version
}): string {
  type ParticlePreset = { birthRate: number; longevity: number; velocity: number; gravity: number; particleType: number; birthSize: number; deathSize: number };
  const PRESETS: Record<string, ParticlePreset> = {
    fireworks: { birthRate: 2.0, longevity: 2.0, velocity: 1.5, gravity: -0.3, particleType: 5, birthSize: 0.08, deathSize: 0.0 },
    rain:      { birthRate: 3.0, longevity: 0.8, velocity: 2.0, gravity: 0.5,  particleType: 0, birthSize: 0.02, deathSize: 0.02 },
    snow:      { birthRate: 1.5, longevity: 3.0, velocity: 0.3, gravity: 0.1,  particleType: 1, birthSize: 0.04, deathSize: 0.04 },
    sparkle:   { birthRate: 1.0, longevity: 1.5, velocity: 0.8, gravity: 0.0,  particleType: 9, birthSize: 0.06, deathSize: 0.0 }
  };
  const base = PRESETS[params.preset || 'sparkle'];
  const bRate  = params.birthRate    !== undefined ? params.birthRate    : base.birthRate;
  const lon    = params.longevity    !== undefined ? params.longevity    : base.longevity;
  const vel    = params.velocity     !== undefined ? params.velocity     : base.velocity;
  const grav   = params.gravity      !== undefined ? params.gravity      : base.gravity;
  const pType  = params.particleType !== undefined ? params.particleType : base.particleType;
  const bSize  = params.birthSize    !== undefined ? params.birthSize    : base.birthSize;
  const dSize  = params.deathSize    !== undefined ? params.deathSize    : base.deathSize;

  const matchName = params.customMatchName || 'CC Particle World';

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  script += 'var sfx = effects.addProperty("' + escapeString(matchName) + '");\n';
  script += 'if (!sfx) throw new Error("Effect not found: ' + escapeString(matchName) + '. Check AE version — CC effects may not be installed.");\n';

  const setP = (name: string, value: number | number[]) => {
    let s = 'try {\n';
    s += '  var _p = sfx.property("' + escapeString(name) + '");\n';
    s += '  if (_p) _p.setValue(' + (Array.isArray(value) ? arrayToES3(value) : value) + ');\n';
    s += '} catch (e) {}\n';
    return s;
  };

  script += setP('Birth Rate', bRate);
  script += setP('Longevity (sec)', lon);
  script += setP('Velocity', vel);
  script += setP('Gravity', grav);
  script += setP('Particle Type', pType);
  script += setP('Birth Size', bSize);
  script += setP('Death Size', dSize);

  if (params.birthColor) script += setP('Birth Color', params.birthColor);
  if (params.deathColor) script += setP('Death Color', params.deathColor);

  script += generateResultObject({
    effectName: 'sfx.name',
    matchName: 'sfx.matchName',
    effectIndex: 'sfx.propertyIndex',
    preset: '"' + (params.preset || 'sparkle') + '"'
  });

  return wrapInUndoGroup(script, 'Apply CC Particle World');
}

/**
 * Apply Particle Systems II (built-in AE, matchName ADBE Particle Systems II)
 * with named presets. Fallback to CC Particle Systems II if primary not found.
 */
export function generateApplyParticleSystemsII(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  preset?: 'explosion' | 'fountain' | 'smoke' | 'bubbles';
  birthRate?: number;
  longevity?: number;
  velocity?: number;
  gravity?: number;
  extraAngle?: number;
  birthSize?: number;
  deathSize?: number;
}): string {
  type PsPreset = { birthRate: number; longevity: number; velocity: number; gravity: number; extraAngle: number; birthSize: number; deathSize: number };
  const PRESETS: Record<string, PsPreset> = {
    explosion: { birthRate: 6.0, longevity: 1.2, velocity: 2.5, gravity: 0.4,  extraAngle: 360, birthSize: 6.0,  deathSize: 0.5 },
    fountain:  { birthRate: 4.0, longevity: 2.0, velocity: 1.5, gravity: 0.6,  extraAngle: 20,  birthSize: 4.0,  deathSize: 1.0 },
    smoke:     { birthRate: 1.5, longevity: 3.0, velocity: 0.4, gravity: -0.1, extraAngle: 30,  birthSize: 8.0,  deathSize: 25.0 },
    bubbles:   { birthRate: 2.0, longevity: 4.0, velocity: 0.3, gravity: -0.2, extraAngle: 60,  birthSize: 3.0,  deathSize: 5.0 }
  };
  const base = PRESETS[params.preset || 'fountain'];
  const bRate  = params.birthRate  !== undefined ? params.birthRate  : base.birthRate;
  const lon    = params.longevity  !== undefined ? params.longevity  : base.longevity;
  const vel    = params.velocity   !== undefined ? params.velocity   : base.velocity;
  const grav   = params.gravity    !== undefined ? params.gravity    : base.gravity;
  const angle  = params.extraAngle !== undefined ? params.extraAngle : base.extraAngle;
  const bSize  = params.birthSize  !== undefined ? params.birthSize  : base.birthSize;
  const dSize  = params.deathSize  !== undefined ? params.deathSize  : base.deathSize;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var effects = layer.property("Effects");\n';
  // Try built-in Particle Systems II first, then CC variant
  script += 'var sfx = null;\n';
  script += 'try { sfx = effects.addProperty("ADBE Particle Systems II"); } catch (e1) {}\n';
  script += 'if (!sfx) {\n';
  script += '  try { sfx = effects.addProperty("CC Particle Systems II"); } catch (e2) {}\n';
  script += '}\n';
  script += 'if (!sfx) throw new Error("Particle Systems II not found (tried ADBE Particle Systems II + CC Particle Systems II). Verify effect is installed.");\n';

  const setP = (name: string, value: number) => {
    let s = 'try {\n';
    s += '  var _p = sfx.property("' + escapeString(name) + '");\n';
    s += '  if (_p) _p.setValue(' + value + ');\n';
    s += '} catch (e) {}\n';
    return s;
  };

  script += setP('Birth Rate', bRate);
  script += setP('Longevity (sec)', lon);
  script += setP('Velocity', vel);
  script += setP('Gravity', grav);
  script += setP('Extra Angle', angle);
  script += setP('Birth Size', bSize);
  script += setP('Death Size', dSize);

  script += generateResultObject({
    effectName: 'sfx.name',
    matchName: 'sfx.matchName',
    effectIndex: 'sfx.propertyIndex',
    preset: '"' + (params.preset || 'fountain') + '"'
  });

  return wrapInUndoGroup(script, 'Apply Particle Systems II');
}

/**
 * Apply a light-wrap composite rig: add Glow + blend mode change to simulate
 * an element "catching" the light of an underlying layer.
 * Equivalent to the manual Glow + Screen/Add blend mode workflow.
 */
export function generateApplyLightWrap(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  glowThreshold?: number;  // 0-100 (default 50)
  glowRadius?: number;     // pixels (default 40)
  glowIntensity?: number;  // (default 1.5)
  blendMode?: 'add' | 'screen' | 'lighten'; // default 'screen'
  glowColors?: 'original' | 'effect';       // default 'original'
}): string {
  const threshold = params.glowThreshold !== undefined ? params.glowThreshold : 50;
  const radius    = params.glowRadius    !== undefined ? params.glowRadius    : 40;
  const intensity = params.glowIntensity !== undefined ? params.glowIntensity : 1.5;
  // AE blend mode constants: 5=Screen, 3=Add, 6=Lighten
  const blendModeMap: Record<string, number> = { screen: 5, add: 3, lighten: 6 };
  const blendModeVal = blendModeMap[params.blendMode || 'screen'] || 5;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Apply Glow effect
  script += 'var effects = layer.property("Effects");\n';
  script += 'var glow = effects.addProperty("ADBE Glo2");\n';
  script += 'if (!glow) throw new Error("Failed to add Glow effect (ADBE Glo2)");\n';
  script += 'try { glow.property("Glow Threshold").setValue(' + threshold + '); } catch (e) {}\n';
  script += 'try { glow.property("Glow Radius").setValue(' + radius + '); } catch (e) {}\n';
  script += 'try { glow.property("Glow Intensity").setValue(' + intensity + '); } catch (e) {}\n';

  // Set blend mode on the layer
  script += 'try {\n';
  script += '  layer.blendingMode = BlendingMode.' + (params.blendMode === 'add' ? 'ADD' : params.blendMode === 'lighten' ? 'LIGHTEN' : 'SCREEN') + ';\n';
  script += '} catch (e) { /* blend mode may not be settable on all layer types */ }\n';

  script += generateResultObject({
    effectName: 'glow.name',
    matchName: 'glow.matchName',
    effectIndex: 'glow.propertyIndex',
    glowThreshold: String(threshold),
    glowRadius: String(radius),
    glowIntensity: String(intensity),
    blendMode: '"' + (params.blendMode || 'screen') + '"'
  });

  return wrapInUndoGroup(script, 'Apply Light Wrap');
}

/**
 * Auto color-match: apply Lumetri Color with histogram-based gain/contrast
 * adjustments. Since AE "Match" is UI-only, this tool reads the current frame
 * via sampleImage and applies corrective Exposure + Contrast values.
 *
 * Strategy: sample 9-point grid on target layer, compute average luminance,
 * adjust Exposure to hit a mid-grey (0.45) target, adjust Contrast to a
 * reference range. Pass targetLuminance (0-1) to override the 0.45 default.
 */
export function generateAutoColorMatch(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  targetLuminance?: number;  // 0-1, default 0.45
  targetContrast?: number;   // Lumetri Contrast value to apply, default 10
  saturation?: number;       // Lumetri Saturation value (100 = unchanged)
  sampleTime?: number;       // comp time to sample (default = current time)
}): string {
  const targetLum  = params.targetLuminance !== undefined ? params.targetLuminance : 0.45;
  const targetCont = params.targetContrast  !== undefined ? params.targetContrast  : 10;
  const saturation = params.saturation      !== undefined ? params.saturation      : 100;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Sample a 9-point grid on the layer at sampleTime to estimate luminance
  script += 'var _sampleT = ' + (params.sampleTime !== undefined ? params.sampleTime : 'comp.time') + ';\n';
  script += 'var _w = comp.width;\n';
  script += 'var _h = comp.height;\n';
  script += 'var _totalLum = 0;\n';
  script += 'var _sampleCount = 0;\n';
  // 3×3 grid: 25%, 50%, 75% of width and height
  script += 'var _xs = [Math.floor(_w*0.25), Math.floor(_w*0.5), Math.floor(_w*0.75)];\n';
  script += 'var _ys = [Math.floor(_h*0.25), Math.floor(_h*0.5), Math.floor(_h*0.75)];\n';
  script += 'for (var _xi = 0; _xi < 3; _xi++) {\n';
  script += '  for (var _yi = 0; _yi < 3; _yi++) {\n';
  script += '    try {\n';
  script += '      var _px = layer.sampleImage([_xs[_xi], _ys[_yi]], [0.5,0.5], true, _sampleT);\n';
  // sampleImage returns [r,g,b,a] 0-1 — compute relative luminance
  script += '      var _lum = 0.2126*_px[0] + 0.7152*_px[1] + 0.0722*_px[2];\n';
  script += '      _totalLum += _lum;\n';
  script += '      _sampleCount++;\n';
  script += '    } catch (e) {}\n';
  script += '  }\n';
  script += '}\n';
  script += 'var _avgLum = (_sampleCount > 0) ? (_totalLum / _sampleCount) : ' + targetLum + ';\n';
  // Compute correction: stops difference from target
  script += 'var _targetLum = ' + targetLum + ';\n';
  script += 'var _lumDiff = _targetLum - _avgLum;\n';
  // 1 stop ≈ 2× luminance — use simplified stops formula: stops = log2(target/current)
  // Use a safe JS-compatible approximation: divide by log(2)
  script += 'var _stops = 0;\n';
  script += 'if (_avgLum > 0.001 && _targetLum > 0.001) {\n';
  script += '  _stops = Math.log(_targetLum / _avgLum) / Math.log(2);\n';
  script += '}\n';
  // Clamp to -3..+3 stops for safety
  script += '_stops = Math.max(-3, Math.min(3, _stops));\n';

  // Apply Lumetri Color with computed exposure
  script += 'var effects = layer.property("Effects");\n';
  script += 'var lumetri = effects.addProperty("ADBE Lumetri");\n';
  script += 'if (!lumetri) throw new Error("Failed to add Lumetri Color");\n';

  // Walk Lumetri props to find Basic Correction section (same approach as generateApplyLumetri)
  script += 'var _secHeaders = { "Basic Correction":1, "Creative":1, "Curves":1, "Color Wheels":1, "HSL Secondary":1, "Vignette":1 };\n';
  script += 'var _secMap = {};\n';
  script += 'var _curSec = "";\n';
  script += 'for (var _gi = 1; _gi <= lumetri.numProperties; _gi++) {\n';
  script += '  try {\n';
  script += '    var _pn = lumetri(_gi).name;\n';
  script += '    if (_secHeaders[_pn]) { _curSec = _pn; }\n';
  script += '    else if (_curSec && _pn && _pn !== " ") {\n';
  script += '      var _k = _curSec + "|" + _pn;\n';
  script += '      if (_secMap[_k] === undefined) _secMap[_k] = _gi;\n';
  script += '    }\n';
  script += '  } catch (e) {}\n';
  script += '}\n';

  const setLum = (sec: string, prop: string, varName: string) =>
    `try { var _idx = _secMap["${sec}|${prop}"]; if (_idx !== undefined) lumetri(_idx).setValue(${varName}); } catch(e) {}\n`;

  script += setLum('Basic Correction', 'Exposure', '_stops');
  script += setLum('Basic Correction', 'Contrast', String(targetCont));
  script += setLum('Basic Correction', 'Saturation', String(saturation));

  script += generateResultObject({
    effectName: 'lumetri.name',
    effectIndex: 'lumetri.propertyIndex',
    sampledLuminance: '_avgLum',
    targetLuminance: String(targetLum),
    appliedExposureStops: '_stops',
    appliedContrast: String(targetCont),
    sampleCount: '_sampleCount'
  });

  return wrapInUndoGroup(script, 'Auto Color Match');
}

// ============================================================================
// 8.3 — apply_content_aware_fill_workflow (Phase 8) — rig + guidance
// ============================================================================
//
// Content-Aware Fill removes objects from footage, but its "Generate Fill Layer"
// step has NO scripting API — it only runs from the Content-Aware Fill panel.
// What scripting CAN do is rig the prerequisite: a mask that isolates the region
// to fill. This tool reports the layer's mask state, optionally creates a starter
// rectangular mask (createMaskIfNone), and returns the exact UI steps. The fill
// itself stays a one-click manual action.

export function generateApplyContentAwareFillWorkflow(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  fillMethod?: 'object' | 'surface' | 'edgeBlending';
  createMaskIfNone?: boolean;
  maskInsetPercent?: number;
}): string {
  const fillMethod = params.fillMethod || 'object';
  const createMask = params.createMaskIfNone === true ? 'true' : 'false';
  const inset = params.maskInsetPercent !== undefined ? params.maskInsetPercent : 25;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += [
    '',
    'var maskParade = layer.property("ADBE Mask Parade");',
    'var maskCount = maskParade ? maskParade.numProperties : 0;',
    'var createdMask = false; var maskError = null;',
    'if (maskCount === 0 && ' + createMask + ') {',
    '  try {',
    '    var _w = comp.width; var _h = comp.height;',
    '    var _ix = _w * (' + inset + ' / 100); var _iy = _h * (' + inset + ' / 100);',
    '    var _newMask = maskParade.addProperty("ADBE Mask Atom");',
    '    var _shape = new Shape();',
    '    _shape.vertices = [[_ix, _iy], [_w - _ix, _iy], [_w - _ix, _h - _iy], [_ix, _h - _iy]];',
    '    _shape.closed = true;',
    '    _newMask.property("ADBE Mask Shape").setValue(_shape);',
    '    try { _newMask.maskMode = MaskMode.ADD; } catch (eMm) {}',
    '    createdMask = true;',
    '    maskCount = maskParade.numProperties;',
    '  } catch (eMk) { maskError = String(eMk); }',
    '}',
    '',
    'var srcIsFootage = false;',
    'try { srcIsFootage = (layer.source instanceof FootageItem); } catch (eS) {}',
    '',
    generateResultObject({
      layerName: 'layer.name',
      maskCount: 'maskCount',
      createdStarterMask: 'createdMask',
      maskError: 'maskError',
      sourceIsFootage: 'srcIsFootage',
      fillMethod: '"' + fillMethod + '"',
      ready: 'maskCount > 0',
      maskStatus: 'maskCount > 0 ? (createdMask ? "starter rectangular mask created — reshape it to isolate the object to remove" : "mask present") : "NO MASK — draw a mask around the object, or call again with createMaskIfNone:true"',
      note: '"Content-Aware Fill Generate is UI-only (no scripting API). Steps: (1) a mask must isolate the region to fill; (2) open Window > Content-Aware Fill; (3) set Fill Method (Object/Surface/Edge Blending) and Range (Work Area / Entire Duration); (4) click Generate Fill Layer — AE renders and adds a new fill reference layer above this one. Best on locked-off or tracked footage; for moving shots, stabilize/track first."'
    })
  ].join('\n');

  return wrapInUndoGroup(script, 'Content-Aware Fill Workflow');
}
