/**
 * Layer generators — Create / Add (tách từ layerGenerators.ts, Phase 9 cleanup)
 *
 * solid, text, shape (+computeStarVertices), null, adjustment, camera, light,
 * AV, precompose. ES3-compatible. Barrel gốc: ./layerGenerators.ts
 */
import {
  escapeString,
  generateProjectCheck,
  generateCompAccess,
  generateLayerAccess,
  colorToES3,
  positionToES3,
  arrayToES3,
  wrapInUndoGroup,
  generateResultObject,
  generateJustification,
  generateBlendMode,
  generateLightType,
  generateCameraType
} from './helpers.js';

/**
 * Generate script to add a solid layer
 */
export function generateAddSolidLayer(params: {
  compId?: number;
  compName?: string;
  name: string;
  color: { r: number; g: number; b: number };
  width?: number;
  height?: number;
  duration?: number;
  startTime?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  const width = params.width || 'comp.width';
  const height = params.height || 'comp.height';

  script += 'var solidWidth = ' + width + ';\n';
  script += 'var solidHeight = ' + height + ';\n';
  script += 'var layer = comp.layers.addSolid(\n';
  script += '  ' + colorToES3(params.color) + ',\n';
  script += '  "' + escapeString(params.name) + '",\n';
  script += '  solidWidth,\n';
  script += '  solidHeight,\n';
  script += '  1\n'; // pixel aspect ratio
  script += ');\n';

  if (params.duration !== undefined) {
    script += 'layer.outPoint = layer.inPoint + ' + params.duration + ';\n';
  }
  if (params.startTime !== undefined) {
    script += 'layer.startTime = ' + params.startTime + ';\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name',
    inPoint: 'layer.inPoint',
    outPoint: 'layer.outPoint'
  });

  return wrapInUndoGroup(script, 'Add Solid Layer');
}

/**
 * Generate script to add a text layer
 */
export function generateAddTextLayer(params: {
  compId?: number;
  compName?: string;
  text: string;
  name?: string;
  position?: { x: number; y: number };
  fontSize?: number;
  fontFamily?: string;
  color?: { r: number; g: number; b: number };
  justification?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += 'var layer = comp.layers.addText("' + escapeString(params.text) + '");\n';

  if (params.name) {
    script += 'layer.name = "' + escapeString(params.name) + '";\n';
  }

  // Get text document for styling
  script += 'var textProp = layer.property("Source Text");\n';
  script += 'var textDoc = textProp.value;\n';

  if (params.fontSize) {
    script += 'textDoc.fontSize = ' + params.fontSize + ';\n';
  }
  if (params.fontFamily) {
    script += 'textDoc.font = "' + escapeString(params.fontFamily) + '";\n';
  }
  if (params.color) {
    script += 'textDoc.fillColor = ' + colorToES3(params.color) + ';\n';
  }
  if (params.justification) {
    script += 'textDoc.justification = ' + generateJustification(params.justification) + ';\n';
  }

  script += 'textProp.setValue(textDoc);\n';

  if (params.position) {
    script += 'layer.property("Position").setValue(' + positionToES3(params.position) + ');\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name',
    text: '"' + escapeString(params.text) + '"'
  });

  return wrapInUndoGroup(script, 'Add Text Layer');
}

/**
 * Generate script to add an advanced text layer with more options
 */
export function generateAddTextLayerAdvanced(params: {
  compId?: number;
  compName?: string;
  text: string;
  name?: string;
  position?: { x: number; y: number };
  fontSize?: number;
  fontFamily?: string;
  color?: { r: number; g: number; b: number };
  justification?: string;
  tracking?: number;
  leading?: number;
  baselineShift?: number;
  strokeColor?: { r: number; g: number; b: number };
  strokeWidth?: number;
  strokeOverFill?: boolean;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += 'var layer = comp.layers.addText("' + escapeString(params.text) + '");\n';

  if (params.name) {
    script += 'layer.name = "' + escapeString(params.name) + '";\n';
  }

  script += 'var textProp = layer.property("Source Text");\n';
  script += 'var textDoc = textProp.value;\n';

  if (params.fontSize) {
    script += 'textDoc.fontSize = ' + params.fontSize + ';\n';
  }
  if (params.fontFamily) {
    script += 'textDoc.font = "' + escapeString(params.fontFamily) + '";\n';
  }
  if (params.color) {
    script += 'textDoc.fillColor = ' + colorToES3(params.color) + ';\n';
  }
  if (params.justification) {
    script += 'textDoc.justification = ' + generateJustification(params.justification) + ';\n';
  }
  if (params.tracking !== undefined) {
    script += 'textDoc.tracking = ' + params.tracking + ';\n';
  }
  if (params.leading !== undefined) {
    script += 'textDoc.leading = ' + params.leading + ';\n';
  }
  if (params.baselineShift !== undefined) {
    script += 'textDoc.baselineShift = ' + params.baselineShift + ';\n';
  }
  if (params.strokeColor) {
    script += 'textDoc.applyStroke = true;\n';
    script += 'textDoc.strokeColor = ' + colorToES3(params.strokeColor) + ';\n';
  }
  if (params.strokeWidth !== undefined) {
    script += 'textDoc.strokeWidth = ' + params.strokeWidth + ';\n';
  }
  if (params.strokeOverFill !== undefined) {
    script += 'textDoc.strokeOverFill = ' + params.strokeOverFill + ';\n';
  }

  script += 'textProp.setValue(textDoc);\n';

  if (params.position) {
    script += 'layer.property("Position").setValue(' + positionToES3(params.position) + ');\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name',
    text: '"' + escapeString(params.text) + '"'
  });

  return wrapInUndoGroup(script, 'Add Text Layer');
}

/**
 * Generate script to add a shape layer
 */
export function generateAddShapeLayer(params: {
  compId?: number;
  compName?: string;
  name?: string;
  shape?: string;
  size?: { width: number; height: number };
  position?: { x: number; y: number };
  fillColor?: { r: number; g: number; b: number };
  strokeColor?: { r: number; g: number; b: number };
  strokeWidth?: number;
  points?: number;
  innerRadius?: number;
  outerRadius?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += 'var layer = comp.layers.addShape();\n';

  const shape = params.shape || 'rectangle';
  const sizeW = params.size?.width || 200;
  const sizeH = params.size?.height || 200;

  // Build the shape inside a try/catch so any failure rolls back the empty
  // layer instead of leaving garbage in the comp (e.g. the polystar
  // "property is hidden" case).
  script += 'try {\n';

  if (params.name) {
    script += 'layer.name = "' + escapeString(params.name) + '";\n';
  }

  // Add shape content
  script += 'var contents = layer.property("Contents");\n';
  script += 'var shapeGroup = contents.addProperty("ADBE Vector Group");\n';
  script += 'var shapeContents = shapeGroup.property("Contents");\n';

  if (shape === 'rectangle') {
    script += 'var rect = shapeContents.addProperty("ADBE Vector Shape - Rect");\n';
    script += 'rect.property("Size").setValue([' + sizeW + ', ' + sizeH + ']);\n';
  } else if (shape === 'ellipse') {
    script += 'var ellipse = shapeContents.addProperty("ADBE Vector Shape - Ellipse");\n';
    script += 'ellipse.property("Size").setValue([' + sizeW + ', ' + sizeH + ']);\n';
  } else if (shape === 'polygon') {
    // Set Type to polygon (1) FIRST: this hides Inner Radius/Roundness, so we
    // must not touch them afterward.
    script += 'var poly = shapeContents.addProperty("ADBE Vector Shape - Star");\n';
    script += 'poly.property("ADBE Vector Star Type").setValue(1);\n'; // polygon
    script += 'poly.property("ADBE Vector Star Points").setValue(' + (params.points || 6) + ');\n';
    script += 'poly.property("ADBE Vector Star Outer Radius").setValue(' + (params.outerRadius || 100) + ');\n';
  } else if (shape === 'star') {
    // AE 26.2 never reliably un-hides the polystar Inner Radius via scripting:
    // setValue() silently no-ops on the hidden property, and switching Type to
    // star does not un-hide it within reach of any script (confirmed across
    // multiple attempts incl. a separate-command 2-pass). So we build the star
    // as a baked bezier path of exact geometry — deterministic, no hidden
    // property, no second pass, no false positives. Trade-off: it's a static
    // path, not a live editable polystar (Points/Inner Radius aren't adjustable
    // in the AE UI afterward), which is acceptable since the live polystar path
    // never worked anyway.
    const innerR = params.innerRadius || 50;
    const verts = computeStarVertices(params.points || 5, params.outerRadius || 100, innerR);
    const zeroTangents = verts.map(() => [0, 0]);
    script += 'var starGroup = shapeContents.addProperty("ADBE Vector Shape - Group");\n';
    script += 'var starPath = starGroup.property("ADBE Vector Shape");\n';
    script += 'var starShape = new Shape();\n';
    script += 'starShape.vertices = ' + arrayToES3(verts) + ';\n';
    script += 'starShape.inTangents = ' + arrayToES3(zeroTangents) + ';\n';
    script += 'starShape.outTangents = ' + arrayToES3(zeroTangents) + ';\n';
    script += 'starShape.closed = true;\n';
    script += 'starPath.setValue(starShape);\n';
  }

  // Add fill (default to mid-gray when neither fill nor stroke is given, so the
  // shape is actually visible instead of looking like an empty layer).
  const hasFill = !!params.fillColor;
  const hasStroke = !!params.strokeColor;
  if (hasFill) {
    script += 'var fill = shapeContents.addProperty("ADBE Vector Graphic - Fill");\n';
    script += 'fill.property("Color").setValue(' + colorToES3(params.fillColor!) + ');\n';
  } else if (!hasStroke) {
    script += 'var fill = shapeContents.addProperty("ADBE Vector Graphic - Fill");\n';
    script += 'fill.property("Color").setValue([0.5, 0.5, 0.5]);\n';
  }

  // Add stroke
  if (hasStroke) {
    script += 'var stroke = shapeContents.addProperty("ADBE Vector Graphic - Stroke");\n';
    script += 'stroke.property("Color").setValue(' + colorToES3(params.strokeColor!) + ');\n';
    if (params.strokeWidth !== undefined) {
      script += 'stroke.property("Stroke Width").setValue(' + params.strokeWidth + ');\n';
    }
  }

  // Position
  if (params.position) {
    script += 'layer.property("Position").setValue(' + positionToES3(params.position) + ');\n';
  } else {
    // Center in comp
    script += 'layer.property("Position").setValue([comp.width/2, comp.height/2]);\n';
  }

  script += '} catch (eShape) {\n';
  script += '  try { layer.remove(); } catch (eRollback) {}\n';
  script += '  throw eShape;\n';
  script += '}\n';

  const resultProps: Record<string, string> = {
    index: 'layer.index',
    name: 'layer.name',
    shape: '"' + escapeString(shape) + '"'
  };
  if (shape === 'star') {
    // Star is built as a baked path with exact geometry, so the inner radius is
    // always honored. method documents how it was produced.
    resultProps.innerRadiusApplied = 'true';
    resultProps.innerRadiusRequested = String(params.innerRadius || 50);
    resultProps.method = '"bakedPath"';
  }
  script += generateResultObject(resultProps);

  return wrapInUndoGroup(script, 'Add Shape Layer');
}

/**
 * Compute the 2*N vertices of a star (alternating outer/inner radius), centred
 * at the origin with the first point at the top. Used to build the star as a
 * baked bezier path in generateAddShapeLayer (AE 26.2 cannot reliably set the
 * live polystar Inner Radius via scripting).
 */
function computeStarVertices(points: number, outerR: number, innerR: number): number[][] {
  const verts: number[][] = [];
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const angle = -Math.PI / 2 + i * (Math.PI / points);
    const r = i % 2 === 0 ? outerR : innerR;
    verts.push([
      Math.round(r * Math.cos(angle) * 10000) / 10000,
      Math.round(r * Math.sin(angle) * 10000) / 10000
    ]);
  }
  return verts;
}

/**
 * Generate script to add a null layer
 */
export function generateAddNullLayer(params: {
  compId?: number;
  compName?: string;
  name?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += 'var layer = comp.layers.addNull();\n';

  if (params.name) {
    script += 'layer.name = "' + escapeString(params.name) + '";\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name'
  });

  return wrapInUndoGroup(script, 'Add Null Layer');
}

/**
 * Generate script to add an adjustment layer
 */
export function generateAddAdjustmentLayer(params: {
  compId?: number;
  compName?: string;
  name?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Create solid and set as adjustment layer
  script += 'var layer = comp.layers.addSolid(\n';
  script += '  [1, 1, 1],\n';
  script += '  "' + escapeString(params.name || 'Adjustment Layer') + '",\n';
  script += '  comp.width,\n';
  script += '  comp.height,\n';
  script += '  1\n';
  script += ');\n';
  script += 'layer.adjustmentLayer = true;\n';

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name'
  });

  return wrapInUndoGroup(script, 'Add Adjustment Layer');
}

/**
 * Generate script to add a camera layer
 */
export function generateAddCameraLayer(params: {
  compId?: number;
  compName?: string;
  name?: string;
  type?: string;
  zoom?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  const cameraType = params.type || 'ONE_NODE';
  script += 'var layer = comp.layers.addCamera(\n';
  script += '  "' + escapeString(params.name || 'Camera') + '",\n';
  script += '  [comp.width/2, comp.height/2]\n';
  script += ');\n';

  // Set camera type
  if (cameraType === 'TWO_NODE') {
    script += 'layer.autoOrient = AutoOrientType.ALONG_PATH;\n';
  }

  if (params.zoom) {
    script += 'layer.property("Camera Options").property("Zoom").setValue(' + params.zoom + ');\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name'
  });

  return wrapInUndoGroup(script, 'Add Camera Layer');
}

/**
 * Generate script to add a light layer
 */
export function generateAddLightLayer(params: {
  compId?: number;
  compName?: string;
  name?: string;
  type?: string;
  color?: { r: number; g: number; b: number };
  intensity?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  const lightType = params.type || 'POINT';
  script += 'var layer = comp.layers.addLight(\n';
  script += '  "' + escapeString(params.name || 'Light') + '",\n';
  script += '  [comp.width/2, comp.height/2]\n';
  script += ');\n';

  script += 'layer.lightType = ' + generateLightType(lightType) + ';\n';

  if (params.color) {
    script += 'layer.property("Light Options").property("Color").setValue(' + colorToES3(params.color) + ');\n';
  }
  if (params.intensity !== undefined) {
    script += 'layer.property("Light Options").property("Intensity").setValue(' + params.intensity + ');\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name'
  });

  return wrapInUndoGroup(script, 'Add Light Layer');
}

/**
 * Generate script to add an AV (audio/video) layer from project item
 */
export function generateAddAVLayer(params: {
  compId?: number;
  compName?: string;
  itemId?: number;
  itemName?: string;
  startTime?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  // Find the source item
  if (params.itemId) {
    script += 'var sourceItem = app.project.itemByID(' + params.itemId + ');\n';
    script += 'if (!sourceItem) {\n';
    script += '  throw new Error("Item not found with ID: ' + params.itemId + '");\n';
    script += '}\n';
  } else if (params.itemName) {
    script += 'var sourceItem = null;\n';
    script += 'for (var i = 1; i <= app.project.numItems; i++) {\n';
    script += '  if (app.project.item(i).name === "' + escapeString(params.itemName) + '") {\n';
    script += '    sourceItem = app.project.item(i);\n';
    script += '    break;\n';
    script += '  }\n';
    script += '}\n';
    script += 'if (!sourceItem) {\n';
    script += '  throw new Error("Item not found: ' + escapeString(params.itemName) + '");\n';
    script += '}\n';
  } else {
    script += 'throw new Error("itemId or itemName must be provided");\n';
  }

  script += 'var layer = comp.layers.add(sourceItem);\n';

  if (params.startTime !== undefined) {
    script += 'layer.startTime = ' + params.startTime + ';\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name',
    source: 'sourceItem.name'
  });

  return wrapInUndoGroup(script, 'Add AV Layer');
}

/**
 * Generate script to precompose layers
 */
export function generatePrecomposeLayers(params: {
  compId?: number;
  compName?: string;
  layerIndices: number[];
  name: string;
  moveAttributes?: boolean;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += 'var layerIndices = ' + arrayToES3(params.layerIndices) + ';\n';
  script += 'var precompName = "' + escapeString(params.name) + '";\n';
  script += 'var moveAttributes = ' + (params.moveAttributes !== false) + ';\n';

  // Precompose. Returns the new precomp CompItem (not a layer) in current AE
  // versions; older docs describe an AVLayer. Read identifying fields
  // defensively so a quirk in what precompose() returns can't turn a
  // successful operation into a reported error (false-negative).
  script += 'var precomp = comp.layers.precompose(layerIndices, precompName, moveAttributes);\n';
  script += 'var precompName2 = precompName;\n';
  script += 'var precompIndex = null;\n';
  script += 'var sourceCompId = null;\n';
  script += 'try {\n';
  script += '  if (precomp) {\n';
  script += '    if (precomp instanceof CompItem) {\n';
  script += '      sourceCompId = precomp.id;\n';
  script += '      precompName2 = precomp.name;\n';
  script += '    } else {\n';
  script += '      if (precomp.index !== undefined) { precompIndex = precomp.index; }\n';
  script += '      if (precomp.name !== undefined) { precompName2 = precomp.name; }\n';
  script += '      if (precomp.source && precomp.source.id !== undefined) { sourceCompId = precomp.source.id; }\n';
  script += '    }\n';
  script += '  }\n';
  script += '} catch (e) {}\n';
  // Fall back to locating the new comp by name if the return value was opaque.
  script += 'if (sourceCompId === null) {\n';
  script += '  for (var pi = 1; pi <= app.project.numItems; pi++) {\n';
  script += '    var pit = app.project.item(pi);\n';
  script += '    if (pit instanceof CompItem && pit.name === precompName) {\n';
  script += '      sourceCompId = pit.id;\n';
  script += '      break;\n';
  script += '    }\n';
  script += '  }\n';
  script += '}\n';

  script += generateResultObject({
    success: 'true',
    index: 'precompIndex',
    name: 'precompName2',
    sourceCompId: 'sourceCompId'
  });

  return wrapInUndoGroup(script, 'Precompose Layers');
}

