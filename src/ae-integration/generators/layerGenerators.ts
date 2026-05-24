/**
 * Layer-related Script Generators
 *
 * Generates ES3-compatible ExtendScript for layer operations.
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

/**
 * Generate script to modify layer properties
 */
export function generateModifyLayer(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  name?: string;
  enabled?: boolean;
  solo?: boolean;
  shy?: boolean;
  locked?: boolean;
  inPoint?: number;
  outPoint?: number;
  startTime?: number;
  stretch?: number;
  blendMode?: string;
  parent?: number;
  is3D?: boolean;
  position?: { x: number; y: number; z?: number };
  scale?: number[];
  rotation?: number;
  opacity?: number;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  if (params.name !== undefined) {
    script += 'layer.name = "' + escapeString(params.name) + '";\n';
  }
  if (params.enabled !== undefined) {
    script += 'layer.enabled = ' + params.enabled + ';\n';
  }
  if (params.solo !== undefined) {
    script += 'layer.solo = ' + params.solo + ';\n';
  }
  if (params.shy !== undefined) {
    script += 'layer.shy = ' + params.shy + ';\n';
  }
  if (params.locked !== undefined) {
    script += 'layer.locked = ' + params.locked + ';\n';
  }
  if (params.inPoint !== undefined) {
    script += 'layer.inPoint = ' + params.inPoint + ';\n';
  }
  if (params.outPoint !== undefined) {
    script += 'layer.outPoint = ' + params.outPoint + ';\n';
  }
  if (params.startTime !== undefined) {
    script += 'layer.startTime = ' + params.startTime + ';\n';
  }
  if (params.stretch !== undefined) {
    script += 'layer.stretch = ' + params.stretch + ';\n';
  }
  if (params.blendMode !== undefined) {
    script += 'layer.blendingMode = ' + generateBlendMode(params.blendMode) + ';\n';
  }
  if (params.parent !== undefined) {
    if (params.parent === 0) {
      script += 'layer.parent = null;\n';
    } else {
      script += 'layer.parent = comp.layer(' + params.parent + ');\n';
    }
  }
  if (params.is3D !== undefined) {
    script += 'layer.threeDLayer = ' + params.is3D + ';\n';
  }
  if (params.position) {
    script += 'layer.property("Position").setValue(' + positionToES3(params.position) + ');\n';
  }
  if (params.scale) {
    script += 'layer.property("Scale").setValue(' + arrayToES3(params.scale) + ');\n';
  }
  if (params.rotation !== undefined) {
    script += 'layer.property("Rotation").setValue(' + params.rotation + ');\n';
  }
  if (params.opacity !== undefined) {
    script += 'layer.property("Opacity").setValue(' + params.opacity + ');\n';
  }

  script += generateResultObject({
    index: 'layer.index',
    name: 'layer.name'
  });

  return wrapInUndoGroup(script, 'Modify Layer');
}

/**
 * Generate script to delete a layer
 */
export function generateDeleteLayer(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var deletedName = layer.name;\n';
  script += 'layer.remove();\n';

  script += generateResultObject({
    success: 'true',
    deleted: 'deletedName'
  });

  return wrapInUndoGroup(script, 'Delete Layer');
}

/**
 * Generate script to list all layers in a composition
 */
export function generateListLayers(params: {
  compId?: number;
  compName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);

  script += 'var layers = [];\n';
  script += 'for (var i = 1; i <= comp.numLayers; i++) {\n';
  script += '  var layer = comp.layer(i);\n';
  script += '  var layerType = "unknown";\n';
  script += '  if (layer instanceof CameraLayer) layerType = "camera";\n';
  script += '  else if (layer instanceof LightLayer) layerType = "light";\n';
  script += '  else if (layer instanceof TextLayer) layerType = "text";\n';
  script += '  else if (layer instanceof ShapeLayer) layerType = "shape";\n';
  script += '  else if (layer.adjustmentLayer) layerType = "adjustment";\n';
  script += '  else if (layer.nullLayer) layerType = "null";\n';
  script += '  else if (layer.source instanceof CompItem) layerType = "precomp";\n';
  script += '  else if (layer.source) layerType = "av";\n';
  script += '  else layerType = "solid";\n';
  script += '  layers.push({\n';
  script += '    index: layer.index,\n';
  script += '    name: layer.name,\n';
  script += '    type: layerType,\n';
  script += '    enabled: layer.enabled,\n';
  script += '    solo: layer.solo,\n';
  script += '    shy: layer.shy,\n';
  script += '    locked: layer.locked,\n';
  script += '    inPoint: layer.inPoint,\n';
  script += '    outPoint: layer.outPoint,\n';
  script += '    startTime: layer.startTime,\n';
  script += '    is3D: layer.threeDLayer,\n';
  script += '    parent: layer.parent ? layer.parent.index : null\n';
  script += '  });\n';
  script += '}\n';
  script += 'layers;\n';

  return script;
}

/**
 * Generate script to get layer info
 */
export function generateGetLayerInfo(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'var layerType = "unknown";\n';
  script += 'if (layer instanceof CameraLayer) layerType = "camera";\n';
  script += 'else if (layer instanceof LightLayer) layerType = "light";\n';
  script += 'else if (layer instanceof TextLayer) layerType = "text";\n';
  script += 'else if (layer instanceof ShapeLayer) layerType = "shape";\n';
  script += 'else if (layer.adjustmentLayer) layerType = "adjustment";\n';
  script += 'else if (layer.nullLayer) layerType = "null";\n';
  script += 'else if (layer.source instanceof CompItem) layerType = "precomp";\n';
  script += 'else if (layer.source) layerType = "av";\n';
  script += 'else layerType = "solid";\n';

  script += 'var info = {\n';
  script += '  index: layer.index,\n';
  script += '  name: layer.name,\n';
  script += '  type: layerType,\n';
  script += '  enabled: layer.enabled,\n';
  script += '  solo: layer.solo,\n';
  script += '  shy: layer.shy,\n';
  script += '  locked: layer.locked,\n';
  script += '  inPoint: layer.inPoint,\n';
  script += '  outPoint: layer.outPoint,\n';
  script += '  startTime: layer.startTime,\n';
  script += '  stretch: layer.stretch,\n';
  script += '  is3D: layer.threeDLayer,\n';
  script += '  parent: layer.parent ? layer.parent.index : null,\n';
  script += '  hasVideo: layer.hasVideo,\n';
  script += '  hasAudio: layer.hasAudio,\n';
  script += '  source: layer.source ? layer.source.name : null\n';
  script += '};\n';

  // Get transform values if available
  script += 'if (layer.property("Transform")) {\n';
  script += '  info.position = layer.property("Position").value;\n';
  script += '  info.scale = layer.property("Scale").value;\n';
  script += '  info.rotation = layer.property("Rotation") ? layer.property("Rotation").value : 0;\n';
  script += '  info.opacity = layer.property("Opacity").value;\n';
  script += '  info.anchorPoint = layer.property("Anchor Point").value;\n';
  script += '}\n';

  script += 'info;\n';

  return script;
}

/**
 * Generate script to read the shape contents (groups, primitives, fills,
 * strokes) of a shape layer — including polystar Type/Points/Inner Radius/
 * Outer Radius, rect/ellipse Size, and bezier path vertices. Lets callers
 * verify what add_shape_layer actually produced.
 */
export function generateGetShapeInfo(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!(layer instanceof ShapeLayer)) {\n';
  script += '  throw new Error("Layer is not a shape layer: " + layer.name);\n';
  script += '}\n';

  // Safe sub-property value reader.
  script += 'function aemcpReadVal(p, sub) {\n';
  script += '  try {\n';
  script += '    var sp = p.property(sub);\n';
  script += '    if (sp) { return sp.value; }\n';
  script += '  } catch (e) {}\n';
  script += '  return null;\n';
  script += '}\n';

  // Describe a single (non-group) shape property by matchName.
  script += 'function aemcpReadShape(prop) {\n';
  script += '  var out = { name: prop.name, matchName: prop.matchName };\n';
  script += '  var mn = prop.matchName;\n';
  script += '  if (mn === "ADBE Vector Shape - Star") {\n';
  script += '    var t = aemcpReadVal(prop, "ADBE Vector Star Type");\n';
  script += '    out.type = (t === 1) ? "polygon" : "star";\n';
  script += '    out.starType = t;\n';
  script += '    out.points = aemcpReadVal(prop, "ADBE Vector Star Points");\n';
  script += '    out.outerRadius = aemcpReadVal(prop, "ADBE Vector Star Outer Radius");\n';
  script += '    out.innerRadius = aemcpReadVal(prop, "ADBE Vector Star Inner Radius");\n';
  script += '    out.outerRoundness = aemcpReadVal(prop, "ADBE Vector Star Outer Roundess");\n';
  script += '    out.innerRoundness = aemcpReadVal(prop, "ADBE Vector Star Inner Roundess");\n';
  script += '    out.rotation = aemcpReadVal(prop, "ADBE Vector Star Rotation");\n';
  script += '    out.position = aemcpReadVal(prop, "ADBE Vector Star Position");\n';
  script += '  } else if (mn === "ADBE Vector Shape - Rect") {\n';
  script += '    out.type = "rectangle";\n';
  script += '    out.size = aemcpReadVal(prop, "ADBE Vector Rect Size");\n';
  script += '    out.position = aemcpReadVal(prop, "ADBE Vector Rect Position");\n';
  script += '    out.roundness = aemcpReadVal(prop, "ADBE Vector Rect Roundness");\n';
  script += '  } else if (mn === "ADBE Vector Shape - Ellipse") {\n';
  script += '    out.type = "ellipse";\n';
  script += '    out.size = aemcpReadVal(prop, "ADBE Vector Ellipse Size");\n';
  script += '    out.position = aemcpReadVal(prop, "ADBE Vector Ellipse Position");\n';
  script += '  } else if (mn === "ADBE Vector Shape - Group") {\n';
  script += '    out.type = "path";\n';
  script += '    try {\n';
  script += '      var sp = prop.property("ADBE Vector Shape");\n';
  script += '      if (sp) {\n';
  script += '        var shp = sp.value;\n';
  script += '        out.closed = shp.closed;\n';
  script += '        out.numVertices = shp.vertices ? shp.vertices.length : 0;\n';
  script += '        out.vertices = shp.vertices;\n';
  script += '      }\n';
  script += '    } catch (e) {}\n';
  script += '  } else if (mn === "ADBE Vector Graphic - Fill") {\n';
  script += '    out.type = "fill";\n';
  script += '    out.color = aemcpReadVal(prop, "ADBE Vector Fill Color");\n';
  script += '    out.opacity = aemcpReadVal(prop, "ADBE Vector Fill Opacity");\n';
  script += '  } else if (mn === "ADBE Vector Graphic - Stroke") {\n';
  script += '    out.type = "stroke";\n';
  script += '    out.color = aemcpReadVal(prop, "ADBE Vector Stroke Color");\n';
  script += '    out.strokeWidth = aemcpReadVal(prop, "ADBE Vector Stroke Width");\n';
  script += '    out.opacity = aemcpReadVal(prop, "ADBE Vector Stroke Opacity");\n';
  script += '  } else if (mn === "ADBE Vector Transform Group") {\n';
  script += '    out.type = "transform";\n';
  script += '  } else {\n';
  script += '    out.type = "other";\n';
  script += '  }\n';
  script += '  return out;\n';
  script += '}\n';

  // Recursively walk a Contents property group.
  script += 'function aemcpWalk(contentsProp) {\n';
  script += '  var items = [];\n';
  script += '  for (var i = 1; i <= contentsProp.numProperties; i++) {\n';
  script += '    var p = contentsProp.property(i);\n';
  script += '    if (p.matchName === "ADBE Vector Group") {\n';
  script += '      var grp = { type: "group", name: p.name, matchName: p.matchName };\n';
  script += '      try {\n';
  script += '        var inner = p.property("Contents");\n';
  script += '        if (inner) { grp.contents = aemcpWalk(inner); }\n';
  script += '      } catch (e) {}\n';
  script += '      items.push(grp);\n';
  script += '    } else {\n';
  script += '      items.push(aemcpReadShape(p));\n';
  script += '    }\n';
  script += '  }\n';
  script += '  return items;\n';
  script += '}\n';

  script += 'var rootContents = layer.property("Contents");\n';
  script += 'var result = {\n';
  script += '  layerIndex: layer.index,\n';
  script += '  layerName: layer.name,\n';
  script += '  contents: rootContents ? aemcpWalk(rootContents) : []\n';
  script += '};\n';
  script += 'result;\n';

  return script;
}

// ============================================
// PHASE 6 — Motion Graphics Pro
// ============================================

/**
 * Generate script to insert a freeze-frame segment into an AV layer.
 *
 * The layer is split into up to 3 pieces:
 *   1. Pre-freeze (original, trimmed to outPoint = freezeAtTime)
 *   2. Freeze segment (duplicate, Time Remap HOLD on source-time-at-freeze
 *      for freezeDuration seconds)
 *   3. Post-freeze (duplicate, shifted right by freezeDuration so playback
 *      resumes from where the original was cut). Skipped if resumeAfter=false.
 *
 * Refuses to operate on layers that already have Time Remap enabled — the
 * sourceTime math for the freeze point assumes a linear 1:1 layer→source
 * mapping. For pre-remapped layers, use `time_remap_layer` or `add_speed_ramp`
 * directly.
 *
 * Refuses layers with stretch ≠ 100 for the same reason — `layer.stretch`
 * speeds up/slows down playback, breaking the simple `compTime - startTime`
 * sourceTime calculation.
 */
export function generateFreezeFrame(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  freezeAtTime: number;
  freezeDuration: number;
  resumeAfter?: boolean;       // default true
}): string {
  if (params.freezeAtTime === undefined) {
    return 'throw new Error("freezeAtTime required (in comp seconds)");\n';
  }
  if (params.freezeDuration === undefined || params.freezeDuration <= 0) {
    return 'throw new Error("freezeDuration required and must be > 0");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Guards
  script += 'if (!(layer instanceof AVLayer)) {\n';
  script += '  throw new Error("freeze_frame requires an AV layer (footage or composition)");\n';
  script += '}\n';
  script += 'if (!layer.source) {\n';
  script += '  throw new Error("Layer has no source");\n';
  script += '}\n';
  script += 'if (layer.timeRemapEnabled) {\n';
  script += '  throw new Error("freeze_frame refuses layers with Time Remap already enabled. Disable it first or use time_remap_layer/add_speed_ramp to compose freeze + ramp manually.");\n';
  script += '}\n';
  script += 'if (Math.abs(layer.stretch - 100) > 0.01) {\n';
  script += '  throw new Error("freeze_frame refuses layers with stretch ≠ 100 (got " + layer.stretch + "). Reset stretch or use time_remap_layer manually.");\n';
  script += '}\n';

  script += 'var freezeAt = ' + params.freezeAtTime + ';\n';
  script += 'var freezeDur = ' + params.freezeDuration + ';\n';
  script += 'var origStart = layer.startTime;\n';
  script += 'var origIn = layer.inPoint;\n';
  script += 'var origOut = layer.outPoint;\n';
  script += 'var srcDur = layer.source.duration;\n';

  // Range checks: freeze must land strictly inside the layer's playback window
  script += 'if (freezeAt <= origIn || freezeAt >= origOut) {\n';
  script += '  throw new Error("freezeAtTime (" + freezeAt + ") must be strictly inside layer range [" + origIn + ", " + origOut + "]");\n';
  script += '}\n';

  // Source time at freezeAtTime: compTime - startTime (assumes stretch=100, no remap)
  script += 'var srcAtFreeze = freezeAt - origStart;\n';
  script += 'if (srcAtFreeze < 0) srcAtFreeze = 0;\n';
  script += 'if (srcAtFreeze > srcDur) srcAtFreeze = srcDur;\n';

  // STEP 1 — trim original to end at freezeAt
  script += 'layer.outPoint = freezeAt;\n';

  // STEP 2 — duplicate for freeze segment
  // Layer.duplicate() inserts the duplicate ABOVE the original. We push it
  // back down to original.index + 1 so the timeline stack stays intuitive
  // (pre → freeze → post from top to bottom).
  script += 'var freezeLayer = layer.duplicate();\n';
  // freezeLayer initially has same in/out/startTime as the trimmed original.
  // We want it to start AT freezeAt and last freezeDur.
  // Important: extending outPoint above the source's natural reach requires
  // Time Remap to be enabled FIRST (otherwise AE clamps outPoint to
  // startTime + srcDur). Enable remap, then set in/outPoint.
  script += 'freezeLayer.startTime = origStart;\n';
  script += 'freezeLayer.inPoint = freezeAt;\n';
  // Enable Time Remap on freezeLayer so we can hold a single frame for any
  // arbitrary length, including past the source's natural duration.
  script += 'if (freezeLayer.timeRemapEnabled) { freezeLayer.timeRemapEnabled = false; }\n';
  script += 'freezeLayer.timeRemapEnabled = true;\n';
  // Now we can extend outPoint freely.
  script += 'freezeLayer.outPoint = freezeAt + freezeDur;\n';
  script += 'var freezeTrp = freezeLayer.property("ADBE Time Remapping");\n';
  // AE auto-creates 2 kfs at the new in/outPoint. Set both to srcAtFreeze with
  // HOLD interpolation. (Same gotcha as time_remap_layer: never wipe all keys.)
  script += 'if (freezeTrp.numKeys >= 2) {\n';
  script += '  freezeTrp.setValueAtKey(1, srcAtFreeze);\n';
  script += '  freezeTrp.setValueAtKey(2, srcAtFreeze);\n';
  script += '  freezeTrp.setInterpolationTypeAtKey(1, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);\n';
  script += '  freezeTrp.setInterpolationTypeAtKey(2, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);\n';
  script += '}\n';
  // Move the freeze layer just below the trimmed original (so stack reads top→bottom: pre, freeze, post).
  script += 'freezeLayer.moveAfter(layer);\n';

  // STEP 3 — optional resume-after segment
  script += 'var postLayer = null;\n';
  const resumeAfter = params.resumeAfter !== false;
  if (resumeAfter) {
    script += 'postLayer = layer.duplicate();\n';
    // postLayer should resume playback so that source-time srcAtFreeze appears
    // at comp-time (freezeAt + freezeDur). Standard layer formula:
    //   sourceTime = compTime - startTime
    // ⇒ startTime = compTime - sourceTime = (freezeAt + freezeDur) - srcAtFreeze
    //              = origStart + freezeDur
    script += 'postLayer.startTime = origStart + freezeDur;\n';
    script += 'postLayer.inPoint = freezeAt + freezeDur;\n';
    script += 'postLayer.outPoint = origOut + freezeDur;\n';
    script += 'postLayer.moveAfter(freezeLayer);\n';
  }

  script += generateResultObject({
    success: 'true',
    preLayer: '{ index: layer.index, name: layer.name, inPoint: layer.inPoint, outPoint: layer.outPoint }',
    freezeLayer: '{ index: freezeLayer.index, name: freezeLayer.name, inPoint: freezeLayer.inPoint, outPoint: freezeLayer.outPoint, sourceTimeFrozen: srcAtFreeze }',
    postLayer: 'postLayer ? { index: postLayer.index, name: postLayer.name, inPoint: postLayer.inPoint, outPoint: postLayer.outPoint, startTime: postLayer.startTime } : null',
    resumeAfter: String(resumeAfter)
  });

  return wrapInUndoGroup(script, 'Freeze Frame');
}

/**
 * Generate script to enable 3D on a layer and optionally set its orientation
 * + X/Y/Z rotation. Orientation = the "rest" rotation in Euler angles (a
 * single 3D vector); xRotation/yRotation/zRotation are separate axis-aligned
 * rotations that stack on top of orientation and can be independently
 * keyframed. Both are exposed because real workflows use them differently:
 * orientation for static pose, per-axis rotation for animated spins.
 *
 * Camera and Light layers are inherently 3D — calling enable3D=false on them
 * is rejected. Solid/text/shape/AV layers freely toggle 3D.
 */
export function generateSet3DLayer(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  enable3D?: boolean;                            // default true
  orientation?: [number, number, number];        // degrees [x, y, z]
  xRotation?: number;                            // degrees
  yRotation?: number;                            // degrees
  zRotation?: number;                            // degrees
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  // Camera/Light are intrinsically 3D — refuse enable3D:false on them
  script += 'var isCamOrLight = (layer instanceof CameraLayer) || (layer instanceof LightLayer);\n';

  const enable3D = params.enable3D !== false;
  if (!enable3D) {
    script += 'if (isCamOrLight) {\n';
    script += '  throw new Error("Cannot disable 3D on a Camera or Light layer — they are inherently 3D");\n';
    script += '}\n';
    script += 'layer.threeDLayer = false;\n';
  } else {
    // Camera/Light already 3D; AVLayer/TextLayer/ShapeLayer need the toggle.
    script += 'if (!isCamOrLight) {\n';
    script += '  layer.threeDLayer = true;\n';
    script += '}\n';
  }

  script += 'var changes = [];\n';
  // 3D rotation properties live INSIDE the Transform group. Top-level
  // layer.property("ADBE Orientation") returns null because AE only auto-
  // resolves a small set of common names there (Position, Scale, Opacity).
  // Walk into the Transform group explicitly.
  script += 'var tx = layer.property("ADBE Transform Group");\n';
  script += 'if (!tx) { throw new Error("Transform group not found on layer"); }\n';

  // Orientation (3D Euler vector)
  if (params.orientation) {
    script += 'try {\n';
    script += '  var oriProp = tx.property("ADBE Orientation");\n';
    script += '  if (oriProp) {\n';
    script += '    oriProp.setValue(' + arrayToES3(params.orientation) + ');\n';
    script += '    changes.push("Orientation");\n';
    script += '  } else { changes.push("Orientation:notFound"); }\n';
    script += '} catch (e) { changes.push("Orientation:failed " + (e.message||e)); }\n';
  }

  // Per-axis rotation. matchNames: ADBE Rotate X / Y / Z, inside Transform group.
  if (params.xRotation !== undefined) {
    script += 'try {\n';
    script += '  var xrProp = tx.property("ADBE Rotate X");\n';
    script += '  if (xrProp) { xrProp.setValue(' + params.xRotation + '); changes.push("X Rotation"); } else { changes.push("X Rotation:notFound"); }\n';
    script += '} catch (e) { changes.push("X Rotation:failed " + (e.message||e)); }\n';
  }
  if (params.yRotation !== undefined) {
    script += 'try {\n';
    script += '  var yrProp = tx.property("ADBE Rotate Y");\n';
    script += '  if (yrProp) { yrProp.setValue(' + params.yRotation + '); changes.push("Y Rotation"); } else { changes.push("Y Rotation:notFound"); }\n';
    script += '} catch (e) { changes.push("Y Rotation:failed " + (e.message||e)); }\n';
  }
  if (params.zRotation !== undefined) {
    script += 'try {\n';
    script += '  var zrProp = tx.property("ADBE Rotate Z");\n';
    script += '  if (zrProp) { zrProp.setValue(' + params.zRotation + '); changes.push("Z Rotation"); } else { changes.push("Z Rotation:notFound"); }\n';
    script += '} catch (e) { changes.push("Z Rotation:failed " + (e.message||e)); }\n';
  }

  // Read back final state for verification.
  script += 'var finalOri = null, finalXR = null, finalYR = null, finalZR = null;\n';
  script += 'try { finalOri = tx.property("ADBE Orientation").value; } catch (e) {}\n';
  script += 'try { finalXR = tx.property("ADBE Rotate X").value; } catch (e) {}\n';
  script += 'try { finalYR = tx.property("ADBE Rotate Y").value; } catch (e) {}\n';
  script += 'try { finalZR = tx.property("ADBE Rotate Z").value; } catch (e) {}\n';

  script += generateResultObject({
    success: 'true',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    is3D: 'layer.threeDLayer',
    isCameraOrLight: 'isCamOrLight',
    changes: 'changes',
    orientation: 'finalOri',
    xRotation: 'finalXR',
    yRotation: 'finalYR',
    zRotation: 'finalZR'
  });

  return wrapInUndoGroup(script, 'Set 3D Layer');
}

/**
 * Generate script to set Depth of Field properties on a Camera layer.
 *
 * DOF needs 4 things to actually affect render:
 *   1. Camera Options > Depth of Field = ON (the toggle)
 *   2. Focus Distance set to the plane in focus (default AE = 1000)
 *   3. Aperture > 0 (larger = more blur, like a real lens)
 *   4. Blur Level (% of theoretical blur to render, default 100)
 *
 * Plus a 3D layer in the comp at a different Z-depth than the focus plane,
 * otherwise nothing visibly blurs. This tool sets the camera-side config
 * only — the caller is responsible for having 3D content at appropriate
 * depth.
 *
 * Refuses non-camera layers; everything lives inside "ADBE Camera Options
 * Group". The Depth of Field toggle is a 1-D number (0=off, 1=on), not a
 * boolean property.
 */
export function generateSetCameraDepthOfField(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  dofEnabled?: boolean;     // default true
  focusDistance?: number;   // pixels (AE-camera-space units)
  aperture?: number;        // pixels (lens aperture diameter)
  blurLevel?: number;       // 0..100, % of theoretical blur to render
}): string {
  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!(layer instanceof CameraLayer)) {\n';
  script += '  throw new Error("set_camera_depth_of_field requires a Camera layer. Got: " + (layer ? layer.constructor.name : "null"));\n';
  script += '}\n';

  script += 'var camOpts = layer.property("ADBE Camera Options Group");\n';
  script += 'if (!camOpts) {\n';
  script += '  throw new Error("Camera Options group not found on camera layer");\n';
  script += '}\n';

  script += 'var changes = [];\n';

  // Toggle DOF (Camera Options > Depth of Field is a number prop: 1=on, 0=off)
  const dofEnabled = params.dofEnabled !== false;
  script += 'try {\n';
  script += '  var dofProp = camOpts.property("ADBE Camera Depth of Field");\n';
  script += '  if (dofProp) {\n';
  script += '    dofProp.setValue(' + (dofEnabled ? 1 : 0) + ');\n';
  script += '    changes.push("Depth of Field:' + (dofEnabled ? 'on' : 'off') + '");\n';
  script += '  } else { changes.push("Depth of Field:notFound"); }\n';
  script += '} catch (e) { changes.push("Depth of Field:failed " + (e.message||e)); }\n';

  if (params.focusDistance !== undefined) {
    script += 'try {\n';
    script += '  var fdProp = camOpts.property("ADBE Camera Focus Distance");\n';
    script += '  if (fdProp) { fdProp.setValue(' + params.focusDistance + '); changes.push("Focus Distance"); } else { changes.push("Focus Distance:notFound"); }\n';
    script += '} catch (e) { changes.push("Focus Distance:failed " + (e.message||e)); }\n';
  }
  if (params.aperture !== undefined) {
    script += 'try {\n';
    script += '  var apProp = camOpts.property("ADBE Camera Aperture");\n';
    script += '  if (apProp) { apProp.setValue(' + params.aperture + '); changes.push("Aperture"); } else { changes.push("Aperture:notFound"); }\n';
    script += '} catch (e) { changes.push("Aperture:failed " + (e.message||e)); }\n';
  }
  if (params.blurLevel !== undefined) {
    script += 'try {\n';
    script += '  var blProp = camOpts.property("ADBE Camera Blur Level");\n';
    script += '  if (blProp) { blProp.setValue(' + params.blurLevel + '); changes.push("Blur Level"); } else { changes.push("Blur Level:notFound"); }\n';
    script += '} catch (e) { changes.push("Blur Level:failed " + (e.message||e)); }\n';
  }

  // Read back final state
  script += 'var finalDof = null, finalFD = null, finalAp = null, finalBL = null;\n';
  script += 'try { finalDof = camOpts.property("ADBE Camera Depth of Field").value; } catch (e) {}\n';
  script += 'try { finalFD = camOpts.property("ADBE Camera Focus Distance").value; } catch (e) {}\n';
  script += 'try { finalAp = camOpts.property("ADBE Camera Aperture").value; } catch (e) {}\n';
  script += 'try { finalBL = camOpts.property("ADBE Camera Blur Level").value; } catch (e) {}\n';

  script += generateResultObject({
    success: 'true',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    changes: 'changes',
    dofEnabled: 'finalDof === 1',
    focusDistance: 'finalFD',
    aperture: 'finalAp',
    blurLevel: 'finalBL'
  });

  return wrapInUndoGroup(script, 'Set Camera Depth of Field');
}

/**
 * Generate script to bind a text layer to a path so characters flow along it.
 *
 * AE quirk: text-on-path can ONLY reference a mask defined ON THE SAME TEXT
 * LAYER. There is no API to point at a mask on a different layer. Workflow:
 *   1. Call add_mask on the text layer to draw the curve (or copy it from
 *      another layer's mask using copy_keyframes on the mask shape).
 *   2. Call this tool with maskIndex = position of that mask on the text layer.
 *
 * Path Options sub-properties (all optional):
 *   - reversePath: text flows from end → start instead of start → end
 *   - perpendicularToPath: each character rotates to stay perpendicular to
 *     the path tangent (otherwise stays upright)
 *   - forceAlignment: stretches text to fit exactly between First and Last
 *     Margin (otherwise text length is preserved and just positioned)
 *   - firstMargin / lastMargin: pixel offsets from path start/end (0 = at the
 *     vertex; positive = pushed inward)
 *
 * Refuses non-text layers. Setting the path implicitly enables Path Options.
 */
// ============================================================================
// PHASE 6 — replace_layer_with_comp (6.15)
// ============================================================================
//
// Replaces the source of an AV layer with another project item (comp or footage)
// using AVLayer.replaceSource(newItem, fixedDuration).
//
//   fixedDuration=true  → keep original layer duration (default — layer bar stays same length)
//   fixedDuration=false → trim/extend layer to match new source duration
//
// Source lookup precedence: sourceCompId > sourceCompName > sourceItemId > sourceItemName

export function generateReplaceLayerWithComp(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  sourceCompId?: number;
  sourceCompName?: string;
  sourceItemId?: number;
  sourceItemName?: string;
  fixedDuration?: boolean;
}): string {
  if (
    params.sourceCompId === undefined &&
    !params.sourceCompName &&
    params.sourceItemId === undefined &&
    !params.sourceItemName
  ) {
    return 'throw new Error("replace_layer_with_comp: provide sourceCompId, sourceCompName, sourceItemId, or sourceItemName");\n';
  }

  const fixed = params.fixedDuration !== false; // default true

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!(layer instanceof AVLayer)) {\n';
  script += '  throw new Error("replace_layer_with_comp: target must be an AV layer. Got: " + (layer ? layer.constructor.name : "null"));\n';
  script += '}\n';

  script += 'var newSource = null;\n';

  if (params.sourceCompId !== undefined) {
    script += 'for (var _si = 1; _si <= app.project.numItems; _si++) {\n';
    script += '  var _it = app.project.item(_si);\n';
    script += '  if (_it instanceof CompItem && _it.id === ' + params.sourceCompId + ') { newSource = _it; break; }\n';
    script += '}\n';
  } else if (params.sourceCompName) {
    script += 'for (var _si = 1; _si <= app.project.numItems; _si++) {\n';
    script += '  var _it = app.project.item(_si);\n';
    script += '  if (_it instanceof CompItem && _it.name === "' + escapeString(params.sourceCompName) + '") { newSource = _it; break; }\n';
    script += '}\n';
  } else if (params.sourceItemId !== undefined) {
    script += 'for (var _si = 1; _si <= app.project.numItems; _si++) {\n';
    script += '  if (app.project.item(_si).id === ' + params.sourceItemId + ') { newSource = app.project.item(_si); break; }\n';
    script += '}\n';
  } else if (params.sourceItemName) {
    script += 'for (var _si = 1; _si <= app.project.numItems; _si++) {\n';
    script += '  if (app.project.item(_si).name === "' + escapeString(params.sourceItemName) + '") { newSource = app.project.item(_si); break; }\n';
    script += '}\n';
  }

  script += 'if (!newSource) {\n';
  script += '  throw new Error("replace_layer_with_comp: source item not found in project");\n';
  script += '}\n';

  script += 'var _oldName = layer.source ? layer.source.name : "unknown";\n';
  script += 'var _oldId   = layer.source ? layer.source.id   : -1;\n';
  script += 'layer.replaceSource(newSource, ' + fixed + ');\n';

  script += generateResultObject({
    success: 'true',
    compName: 'comp.name',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    oldSource: '{ id: _oldId, name: _oldName }',
    newSource: '{ id: newSource.id, name: newSource.name }',
    fixedDuration: String(fixed)
  });

  return wrapInUndoGroup(script, 'Replace Layer Source');
}

export function generateAddTextOnPath(params: {
  compId?: number;
  compName?: string;
  layerIndex?: number;
  layerName?: string;
  maskIndex: number;            // 1-based mask index on the text layer
  reversePath?: boolean;
  perpendicularToPath?: boolean;
  forceAlignment?: boolean;
  firstMargin?: number;
  lastMargin?: number;
}): string {
  if (params.maskIndex === undefined || params.maskIndex < 1) {
    return 'throw new Error("maskIndex required and must be >= 1");\n';
  }

  let script = '';
  script += generateProjectCheck();
  script += generateCompAccess(params.compId, params.compName);
  script += generateLayerAccess('comp', params.layerIndex, params.layerName);

  script += 'if (!(layer instanceof TextLayer)) {\n';
  script += '  throw new Error("add_text_on_path requires a Text layer. Got: " + (layer ? layer.constructor.name : "null"));\n';
  script += '}\n';

  // Validate the mask exists on this text layer
  script += 'var masks = layer.property("ADBE Mask Parade");\n';
  script += 'if (!masks || masks.numProperties < ' + params.maskIndex + ') {\n';
  script += '  throw new Error("Mask index ' + params.maskIndex + ' out of range — text layer has " + (masks ? masks.numProperties : 0) + " mask(s). Call add_mask first.");\n';
  script += '}\n';

  // Reach into Text Path Options group
  script += 'var textProp = layer.property("ADBE Text Properties");\n';
  script += 'if (!textProp) {\n';
  script += '  throw new Error("Text Properties group not found on text layer");\n';
  script += '}\n';
  script += 'var pathOpts = textProp.property("ADBE Text Path Options");\n';
  script += 'if (!pathOpts) {\n';
  script += '  throw new Error("Text Path Options group not found");\n';
  script += '}\n';

  script += 'var changes = [];\n';

  // Set Path — popup property using mask index (1-based; 0 = "None")
  script += 'try {\n';
  script += '  var pathProp = pathOpts.property("ADBE Text Path");\n';
  script += '  if (pathProp) {\n';
  script += '    pathProp.setValue(' + params.maskIndex + ');\n';
  script += '    changes.push("Path:mask' + params.maskIndex + '");\n';
  script += '  } else { changes.push("Path:notFound"); }\n';
  script += '} catch (e) { changes.push("Path:failed " + (e.message||e)); }\n';

  if (params.reversePath !== undefined) {
    script += 'try {\n';
    script += '  var rp = pathOpts.property("ADBE Text Reverse Path");\n';
    script += '  if (rp) { rp.setValue(' + (params.reversePath ? 1 : 0) + '); changes.push("Reverse Path:' + (params.reversePath ? 'on' : 'off') + '"); } else { changes.push("Reverse Path:notFound"); }\n';
    script += '} catch (e) { changes.push("Reverse Path:failed " + (e.message||e)); }\n';
  }
  if (params.perpendicularToPath !== undefined) {
    script += 'try {\n';
    script += '  var pp = pathOpts.property("ADBE Text Perpendicular To Path");\n';
    script += '  if (pp) { pp.setValue(' + (params.perpendicularToPath ? 1 : 0) + '); changes.push("Perpendicular:' + (params.perpendicularToPath ? 'on' : 'off') + '"); } else { changes.push("Perpendicular:notFound"); }\n';
    script += '} catch (e) { changes.push("Perpendicular:failed " + (e.message||e)); }\n';
  }
  if (params.forceAlignment !== undefined) {
    // "Force Alignment" matchName varies by AE version. Verified candidates:
    //   AE 2026: "ADBE Text Path Force Alignment" (NOT "ADBE Text Force Alignment")
    //   Older docs / older AE: "ADBE Text Force Alignment"
    // Try the AE-2026 candidate first, then fall back, then display name.
    script += 'try {\n';
    script += '  var fa = pathOpts.property("ADBE Text Path Force Alignment");\n';
    script += '  if (!fa) fa = pathOpts.property("ADBE Text Force Alignment");\n';
    script += '  if (!fa) fa = pathOpts.property("Force Alignment");\n';
    script += '  if (fa) { fa.setValue(' + (params.forceAlignment ? 1 : 0) + '); changes.push("Force Alignment:' + (params.forceAlignment ? 'on' : 'off') + '"); } else { changes.push("Force Alignment:notFound"); }\n';
    script += '} catch (e) { changes.push("Force Alignment:failed " + (e.message||e)); }\n';
  }
  if (params.firstMargin !== undefined) {
    script += 'try {\n';
    script += '  var fm = pathOpts.property("ADBE Text First Margin");\n';
    script += '  if (fm) { fm.setValue(' + params.firstMargin + '); changes.push("First Margin"); } else { changes.push("First Margin:notFound"); }\n';
    script += '} catch (e) { changes.push("First Margin:failed " + (e.message||e)); }\n';
  }
  if (params.lastMargin !== undefined) {
    script += 'try {\n';
    script += '  var lm = pathOpts.property("ADBE Text Last Margin");\n';
    script += '  if (lm) { lm.setValue(' + params.lastMargin + '); changes.push("Last Margin"); } else { changes.push("Last Margin:notFound"); }\n';
    script += '} catch (e) { changes.push("Last Margin:failed " + (e.message||e)); }\n';
  }

  // Readback
  script += 'var finalPath = null, finalRev = null, finalPerp = null, finalFA = null, finalFM = null, finalLM = null;\n';
  script += 'try { finalPath = pathOpts.property("ADBE Text Path").value; } catch (e) {}\n';
  script += 'try { finalRev = pathOpts.property("ADBE Text Reverse Path").value; } catch (e) {}\n';
  script += 'try { finalPerp = pathOpts.property("ADBE Text Perpendicular To Path").value; } catch (e) {}\n';
  script += 'try {\n';
  script += '  var faRead = pathOpts.property("ADBE Text Path Force Alignment");\n';
  script += '  if (!faRead) faRead = pathOpts.property("ADBE Text Force Alignment");\n';
  script += '  if (!faRead) faRead = pathOpts.property("Force Alignment");\n';
  script += '  if (faRead) finalFA = faRead.value;\n';
  script += '} catch (e) {}\n';
  script += 'try { finalFM = pathOpts.property("ADBE Text First Margin").value; } catch (e) {}\n';
  script += 'try { finalLM = pathOpts.property("ADBE Text Last Margin").value; } catch (e) {}\n';

  script += generateResultObject({
    success: 'true',
    layerName: 'layer.name',
    layerIndex: 'layer.index',
    changes: 'changes',
    path: 'finalPath',
    reversePath: 'finalRev === 1',
    perpendicularToPath: 'finalPerp === 1',
    forceAlignment: 'finalFA === 1',
    firstMargin: 'finalFM',
    lastMargin: 'finalLM'
  });

  return wrapInUndoGroup(script, 'Add Text On Path');
}
