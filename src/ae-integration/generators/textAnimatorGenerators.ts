/**
 * Text Animator + Range Selector Script Generators (Phase 5b)
 *
 * The Phase 1 `create_text_animator` shipped 5 hard-coded animator presets
 * (typewriter / fadeInChars / scaleInChars / slideInChars / randomize / wave).
 * This Phase 5b tool gives FINE control: pick the per-character property
 * (position / scale / rotation / opacity / fill color), set the Range
 * Selector start/end/offset, configure shape & easing — exactly what an
 * editor builds by hand for animated quotes, news chyrons, staggered titles.
 *
 * Coverage:
 *   - Reuse existing animator by name OR create a new one
 *   - Add any combination of property animators (position/scale/rotation/opacity)
 *   - Configure Range Selector: start/end/offset, shape (square/ramp/triangle/round),
 *     ease-low/ease-high, randomize order
 *   - Auto-stagger: optionally set start/offset keyframes so characters wipe in
 *     over a duration
 *
 * Reference: AE Scripting Guide — TextDocument, layer.text.animators.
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

const SELECTOR_SHAPE_MAP: Record<string, number> = {
  SQUARE: 1,
  RAMP_UP: 2,
  RAMP_DOWN: 3,
  TRIANGLE: 4,
  ROUND: 5,
  SMOOTH: 6
};

const SELECTOR_BASED_ON_MAP: Record<string, number> = {
  CHARACTERS: 1,
  CHARACTERS_EXCL_SPACES: 2,
  WORDS: 3,
  LINES: 4
};

const SELECTOR_UNITS_MAP: Record<string, number> = {
  PERCENT: 1,
  INDEX: 2
};

/**
 * generateSetTextAnimatorRange — add or reuse a Text Animator on a text layer
 * with a fully-configurable Range Selector + N property animators.
 *
 * Behavior:
 *   - If `animatorName` is provided AND already exists on the layer, reuse it.
 *     Otherwise create a new "ADBE Text Animator" with that (or auto) name.
 *   - The Range Selector is always created/reused (named per AE default).
 *   - Each entry in `properties` adds a sibling property animator (Opacity,
 *     Position, Scale, Rotation, Fill Color) and sets its value.
 *   - `autoStagger`: if set, keyframes Start from 0→100 over `duration`
 *     seconds, starting at `startTime` (default 0). This produces the classic
 *     wipe-in effect without the caller wiring keyframes by hand.
 */
export function generateSetTextAnimatorRange(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  animatorName?: string;
  properties: Array<{
    type: string;    // opacity | position | scale | rotation | fillColor
    value: number | number[];
  }>;
  range?: {
    start?: number;     // 0..100 (percent default) or index
    end?: number;
    offset?: number;
    shape?: string;     // SQUARE | RAMP_UP | RAMP_DOWN | TRIANGLE | ROUND | SMOOTH
    basedOn?: string;   // CHARACTERS | CHARACTERS_EXCL_SPACES | WORDS | LINES
    units?: string;     // PERCENT | INDEX
    easeHigh?: number;  // -100..+100
    easeLow?: number;   // -100..+100
    randomizeOrder?: boolean;
  };
  autoStagger?: {
    duration: number;       // seconds for Start to go 0→100
    startTime?: number;     // when to begin (default 0)
  };
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!(layer instanceof TextLayer)) {\n';
  script += '  throw new Error("Layer is not a text layer");\n';
  script += '}\n';

  script += 'var textProp = layer.property("Text");\n';
  script += 'var animators = textProp.property("Animators");\n';

  // Find or create animator
  script += 'var animator = null;\n';
  if (params.animatorName) {
    script += 'for (var ai = 1; ai <= animators.numProperties; ai++) {\n';
    script += '  try { if (animators(ai).name === "' + escapeString(params.animatorName) + '") { animator = animators(ai); break; } } catch (e) {}\n';
    script += '}\n';
    script += 'if (!animator) {\n';
    script += '  animator = animators.addProperty("ADBE Text Animator");\n';
    script += '  animator.name = "' + escapeString(params.animatorName) + '";\n';
    script += '}\n';
  } else {
    script += 'animator = animators.addProperty("ADBE Text Animator");\n';
  }

  // Find or create Range Selector
  script += 'var selectors = animator.property("Selectors");\n';
  script += 'var selector = null;\n';
  script += 'for (var si = 1; si <= selectors.numProperties; si++) {\n';
  script += '  try {\n';
  script += '    var sm = selectors(si).matchName;\n';
  script += '    if (sm === "ADBE Text Selector") { selector = selectors(si); break; }\n';
  script += '  } catch (e) {}\n';
  script += '}\n';
  script += 'if (!selector) {\n';
  script += '  selector = selectors.addProperty("ADBE Text Selector");\n';
  script += '}\n';

  // Apply range config
  if (params.range) {
    const r = params.range;
    if (typeof r.start === 'number') {
      script += 'try { selector.property("Start").setValue(' + r.start + '); } catch (e) {}\n';
    }
    if (typeof r.end === 'number') {
      script += 'try { selector.property("End").setValue(' + r.end + '); } catch (e) {}\n';
    }
    if (typeof r.offset === 'number') {
      script += 'try { selector.property("Offset").setValue(' + r.offset + '); } catch (e) {}\n';
    }
    // Advanced section: Shape / Based On / Units / Ease High / Ease Low / Randomize Order
    if (r.shape) {
      const code = SELECTOR_SHAPE_MAP[String(r.shape).toUpperCase()];
      if (code !== undefined) {
        script += 'try { selector.property("Advanced").property("Shape").setValue(' + code + '); } catch (e) {}\n';
      }
    }
    if (r.basedOn) {
      const code = SELECTOR_BASED_ON_MAP[String(r.basedOn).toUpperCase()];
      if (code !== undefined) {
        script += 'try { selector.property("Advanced").property("Based On").setValue(' + code + '); } catch (e) {}\n';
      }
    }
    if (r.units) {
      const code = SELECTOR_UNITS_MAP[String(r.units).toUpperCase()];
      if (code !== undefined) {
        script += 'try { selector.property("Advanced").property("Units").setValue(' + code + '); } catch (e) {}\n';
      }
    }
    if (typeof r.easeHigh === 'number') {
      script += 'try { selector.property("Advanced").property("Ease High").setValue(' + r.easeHigh + '); } catch (e) {}\n';
    }
    if (typeof r.easeLow === 'number') {
      script += 'try { selector.property("Advanced").property("Ease Low").setValue(' + r.easeLow + '); } catch (e) {}\n';
    }
    if (r.randomizeOrder === true) {
      script += 'try { selector.property("Advanced").property("Randomize Order").setValue(1); } catch (e) {}\n';
    }
  }

  // Auto-stagger via Start keyframes
  if (params.autoStagger && typeof params.autoStagger.duration === 'number') {
    const startTime = typeof params.autoStagger.startTime === 'number' ? params.autoStagger.startTime : 0;
    const endTime = startTime + params.autoStagger.duration;
    script += 'try {\n';
    script += '  selector.property("Start").setValueAtTime(' + startTime + ', 0);\n';
    script += '  selector.property("Start").setValueAtTime(' + endTime + ', 100);\n';
    script += '} catch (e) {}\n';
  }

  // Add property animators
  script += 'var addedProps = [];\n';
  script += 'var errors = [];\n';

  const PROPERTY_MATCH_NAMES: Record<string, string> = {
    opacity: 'ADBE Text Opacity',
    position: 'ADBE Text Position 3D',
    scale: 'ADBE Text Scale 3D',
    rotation: 'ADBE Text Rotation',
    fillcolor: 'ADBE Text Fill Color',
    fill_color: 'ADBE Text Fill Color',
    fill: 'ADBE Text Fill Color',
    skew: 'ADBE Text Skew',
    blur: 'ADBE Text Blur',
    tracking: 'ADBE Text Tracking Amount'
  };

  for (let i = 0; i < params.properties.length; i++) {
    const p = params.properties[i];
    const key = String(p.type || '').toLowerCase();
    const matchName = PROPERTY_MATCH_NAMES[key];
    if (!matchName) {
      script += 'errors.push("unknown property type: ' + escapeString(p.type) + '");\n';
      continue;
    }
    const valueLit = Array.isArray(p.value) ? arrayToES3(p.value) : String(p.value);
    script += 'try {\n';
    script += '  var animProps = animator.property("Properties");\n';
    script += '  var newProp = animProps.addProperty("' + escapeString(matchName) + '");\n';
    script += '  newProp.setValue(' + valueLit + ');\n';
    script += '  addedProps.push("' + escapeString(p.type) + '");\n';
    script += '} catch (e) { errors.push("' + escapeString(p.type) + ':" + (e.message || String(e))); }\n';
  }

  script += generateResultObject({
    animatorName: 'animator.name',
    addedProperties: 'addedProps',
    errors: 'errors',
    layerIndex: 'layer.index'
  });

  return wrapInUndoGroup(script, 'Set Text Animator Range');
}

// ─── Phase 7 ─────────────────────────────────────────────────────────────────

/**
 * Add a per-character jitter animator using a Wiggly Selector.
 * Produces the classic "shakily typed" or "organic wiggle" text effect.
 *
 * The Wiggly Selector randomizes the range offset over time so each character
 * independently oscillates in its property (position, rotation, opacity, scale).
 */
export function generateTextAnimatorPerCharacter(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  animatorName?: string;        // default "Wiggly Jitter"
  // Properties to animate (at least one required)
  position?: [number, number];  // jitter offset [x,y] px, e.g. [5,5]
  rotation?: number;            // jitter rotation degrees, e.g. 5
  opacity?: number;             // jitter opacity range 0-100, e.g. 20
  scale?: number;               // jitter scale percent, e.g. 10
  // Wiggly Selector settings
  wigglesPerSecond?: number;    // default 5
  correlation?: number;         // 0-100, 0=independent, 100=all-same (default 50)
  temporalPhase?: number;       // degrees (default 0)
  spatialPhase?: number;        // degrees (default 0)
  maxAmount?: number;           // selector range 0-100 (default 100)
  minAmount?: number;           // selector range 0-100 (default -100)
}): string {
  const animName = params.animatorName || 'Wiggly Jitter';
  const wiggles  = params.wigglesPerSecond !== undefined ? params.wigglesPerSecond : 5;
  const corr     = params.correlation      !== undefined ? params.correlation      : 50;
  const maxAmt   = params.maxAmount        !== undefined ? params.maxAmount        : 100;
  const minAmt   = params.minAmount        !== undefined ? params.minAmount        : -100;

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var textProp = layer.property("ADBE Text Properties");\n';
  script += 'if (!textProp) throw new Error("Layer \\"" + layer.name + "\\" has no text properties (not a text layer)");\n';
  script += 'var animators = textProp.property("ADBE Text Animators");\n';

  // Create new animator
  script += 'var animator = animators.addProperty("ADBE Text Animator");\n';
  script += 'animator.name = "' + escapeString(animName) + '";\n';

  // Add property animators
  let addedProps = 0;
  if (params.position) {
    script += 'try {\n';
    script += '  var _posProp = animator.property("ADBE Text Animator Properties").addProperty("ADBE Text Position 3D");\n';
    script += '  if (_posProp) _posProp.setValue([' + params.position[0] + ', ' + params.position[1] + ', 0]);\n';
    script += '} catch (e) {}\n';
    addedProps++;
  }
  if (params.rotation !== undefined) {
    script += 'try {\n';
    script += '  var _rotProp = animator.property("ADBE Text Animator Properties").addProperty("ADBE Text Rotation");\n';
    script += '  if (_rotProp) _rotProp.setValue(' + params.rotation + ');\n';
    script += '} catch (e) {}\n';
    addedProps++;
  }
  if (params.opacity !== undefined) {
    script += 'try {\n';
    script += '  var _opaProp = animator.property("ADBE Text Animator Properties").addProperty("ADBE Text Opacity");\n';
    script += '  if (_opaProp) _opaProp.setValue(' + params.opacity + ');\n';
    script += '} catch (e) {}\n';
    addedProps++;
  }
  if (params.scale !== undefined) {
    script += 'try {\n';
    script += '  var _scaProp = animator.property("ADBE Text Animator Properties").addProperty("ADBE Text Scale 3D");\n';
    script += '  if (_scaProp) _scaProp.setValue([' + (100 + params.scale) + ', ' + (100 + params.scale) + ', 100]);\n';
    script += '} catch (e) {}\n';
    addedProps++;
  }

  if (addedProps === 0) {
    // Default: small position jitter
    script += 'try {\n';
    script += '  var _defPosProp = animator.property("ADBE Text Animator Properties").addProperty("ADBE Text Position 3D");\n';
    script += '  if (_defPosProp) _defPosProp.setValue([5, 5, 0]);\n';
    script += '} catch (e) {}\n';
  }

  // Add Wiggly Selector (ADBE Text Wiggly Selector)
  script += 'var selectors = animator.property("ADBE Text Selectors");\n';
  script += 'var wiggly = selectors.addProperty("ADBE Text Wiggly Selector");\n';
  script += 'if (!wiggly) throw new Error("Failed to add Wiggly Selector (ADBE Text Wiggly Selector)");\n';

  script += 'try { wiggly.property("ADBE Text Wiggle Max Amount").setValue(' + maxAmt + '); } catch(e) {}\n';
  script += 'try { wiggly.property("ADBE Text Wiggle Min Amount").setValue(' + minAmt + '); } catch(e) {}\n';
  script += 'try { wiggly.property("ADBE Text Wiggles/sec").setValue(' + wiggles + '); } catch(e) {}\n';
  script += 'try { wiggly.property("ADBE Text Correlation").setValue(' + corr + '); } catch(e) {}\n';
  if (params.temporalPhase !== undefined) {
    script += 'try { wiggly.property("ADBE Text Temporal Phase").setValue(' + params.temporalPhase + '); } catch(e) {}\n';
  }
  if (params.spatialPhase !== undefined) {
    script += 'try { wiggly.property("ADBE Text Spatial Phase").setValue(' + params.spatialPhase + '); } catch(e) {}\n';
  }

  script += generateResultObject({
    animatorName: 'animator.name',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    wigglesPerSecond: String(wiggles),
    correlation: String(corr),
    maxAmount: String(maxAmt),
    minAmount: String(minAmt)
  });

  return wrapInUndoGroup(script, 'Text Animator Per Character');
}
