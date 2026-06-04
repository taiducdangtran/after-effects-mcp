/**
 * Tool definitions — MOTION GRAPHICS PRO (Phase 6).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const motionGraphicsProTools: ToolDef[] = [
  // ============================================
  // PHASE 6 — MOTION GRAPHICS PRO
  // ============================================
  {
    name: 'time_remap_layer',
    description: 'Enable Time Remap on an AV layer (footage/comp) with one of 3 preset modes. `freeze` holds a single source frame (default frame 0) for the layer\'s timeline duration or a shorter `holdDuration`, both keyframes HOLD-interpolated. `reverse` plays the layer backwards over its existing timeline window. `speed_ramp` applies a uniform speed multiplier (>1 fast, <1 slow-mo); end source-time is clamped to source.duration. Returns kfPlan + key count for verification. Use case: Style A showcase freeze on product close-up, Style B reverse for "undo" gag, Style C slow-mo product reveal.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        mode: { type: 'string', enum: ['freeze', 'reverse', 'speed_ramp'], description: 'freeze=hold single frame · reverse=play backwards · speed_ramp=uniform speed multiplier' },
        freezeTime: { type: 'number', description: 'freeze mode only: source time in seconds to hold (default 0 = first frame); clamped to source.duration' },
        holdDuration: { type: 'number', description: 'freeze mode only: how long the hold lasts on timeline in seconds (default = full layer duration); clamped to layer outPoint' },
        speed: { type: 'number', description: 'speed_ramp mode only: multiplier (1.0=normal, 2.0=2× faster, 0.5=half-speed slow-mo). Must be > 0. End kf source-time clamped to source.duration if exceeded.' }
      },
      required: ['mode']
    },
    generator: generators.generateTimeRemapLayer
  },
  {
    name: 'add_speed_ramp',
    description: 'Add a multi-point speed ramp via Time Remap. Each point in `points` maps a timeline time → source time. Optional per-point easeIn/easeOut (KeyframeEase {speed, influence}) shape the acceleration into/out of each kf — leave omitted for linear segments. Auto-enables Time Remap by default (toggles off→on if already enabled to reset state). After adding user kfs, removes AE\'s 2 default kfs at layer.inPoint/outPoint unless they coincide with user points or removeDefaults:false. Always keeps ≥1 kf alive (AE hides Time Remap when 0 keys exist). Use for slow-mo segments, speed-up endings, hit-point holds (compare time_remap_layer which is single-mode preset).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        points: {
          type: 'array',
          description: 'Array of {time, sourceTime, easeIn?, easeOut?} keyframes',
          items: {
            type: 'object',
            properties: {
              time: { type: 'number', description: 'Timeline time in seconds' },
              sourceTime: { type: 'number', description: 'Source time in seconds (clamped to [0, source.duration])' },
              easeIn: {
                type: 'object',
                properties: {
                  speed: { type: 'number', description: 'Pixels/units per second' },
                  influence: { type: 'number', description: '0.1..100' }
                }
              },
              easeOut: {
                type: 'object',
                properties: {
                  speed: { type: 'number' },
                  influence: { type: 'number' }
                }
              }
            },
            required: ['time', 'sourceTime']
          }
        },
        autoEnable: { type: 'boolean', description: 'Enable Time Remap if not already (default true); toggles off→on to reset to known 2-default-kf state' },
        removeDefaults: { type: 'boolean', description: 'Remove AE\'s auto-created default kfs at layer.inPoint/outPoint after adding user points (default true). Never removes if it would leave 0 kfs (would trigger AE hidden-property state).' }
      },
      required: ['points']
    },
    generator: generators.generateAddSpeedRamp
  },
  {
    name: 'freeze_frame',
    description: 'Split an AV layer at `freezeAtTime` and insert a freeze-frame segment that holds the frame at that moment for `freezeDuration` seconds. By default (resumeAfter:true) playback resumes from the cut point after the freeze, shifted right by freezeDuration. The result is 3 layer pieces stacked top→bottom: pre-freeze (trimmed original) → freeze (duplicate with Time Remap HOLD) → post-freeze (duplicate, startTime offset by freezeDuration). Refuses layers with Time Remap already enabled or stretch ≠ 100 (would break sourceTime math). Use for "hit moment" emphasis, dramatic pause, freeze-on-product close-up.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        freezeAtTime: { type: 'number', description: 'Comp time in seconds where the freeze begins. Must be strictly inside layer\'s [inPoint, outPoint] range.' },
        freezeDuration: { type: 'number', description: 'How long the freeze lasts in seconds. Must be > 0.' },
        resumeAfter: { type: 'boolean', description: 'If true (default), insert a third "post" layer that resumes normal playback from the cut point, shifted right by freezeDuration. If false, only pre + freeze segments are kept (layer ends after freeze).' }
      },
      required: ['freezeAtTime', 'freezeDuration']
    },
    generator: generators.generateFreezeFrame
  },
  {
    name: 'set_3d_layer',
    description: 'Enable/disable 3D on a layer and set orientation + per-axis (X/Y/Z) rotation. Orientation is a 3D Euler vector [x,y,z] in degrees representing the layer\'s rest pose; xRotation/yRotation/zRotation are separate axis-aligned rotations stacked on top of orientation (independently keyframable). Most static 3D poses use orientation; animated spins use per-axis rotation. Camera/Light layers are intrinsically 3D — enable3D:false is rejected on them. enable3D defaults to true; pass false to disable 3D on solid/text/shape/AV layers.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        enable3D: { type: 'boolean', description: 'Toggle 3D layer flag. Default true. Rejected if false on Camera/Light layers.' },
        orientation: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description: '3D Euler rotation [x, y, z] in degrees (rest pose).' },
        xRotation: { type: 'number', description: 'X-axis rotation in degrees (stacks on orientation).' },
        yRotation: { type: 'number', description: 'Y-axis rotation in degrees.' },
        zRotation: { type: 'number', description: 'Z-axis rotation in degrees.' }
      }
    },
    generator: generators.generateSet3DLayer
  },
  {
    name: 'set_camera_depth_of_field',
    description: 'Set Depth of Field properties on a Camera layer (Camera Options group): enable DOF toggle, Focus Distance, Aperture, Blur Level. DOF only renders blur if (a) the toggle is on, (b) aperture > 0, (c) at least one 3D layer in the comp sits at a Z-depth different from focusDistance. Refuses non-camera layers. Defaults: dofEnabled=true; other params unchanged unless passed. Use for cinematic shallow-DOF look on Style C TVC.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        dofEnabled: { type: 'boolean', description: 'Toggle Depth of Field on/off (default true). Camera Options > Depth of Field is a 1=on/0=off number prop.' },
        focusDistance: { type: 'number', description: 'AE-camera-space distance to the focus plane (default AE = 1000). Layers at this Z stay sharp; further-away layers blur proportionally to aperture.' },
        aperture: { type: 'number', description: 'Lens aperture diameter (default AE ≈ 20). Larger = more blur. Real-world: F-stop smaller means aperture larger; AE uses absolute size.' },
        blurLevel: { type: 'number', description: '0..100, % of theoretical blur actually rendered (default AE = 100). Lower for subtle DOF without huge render cost.' }
      }
    },
    generator: generators.generateSetCameraDepthOfField
  },
  {
    name: 'add_text_on_path',
    description: 'Bind a text layer to a path so characters flow along it. AE quirk: text-on-path can ONLY reference a mask ON THE SAME TEXT LAYER (no cross-layer path reference). Workflow: 1) `add_mask` on the text layer first (draw the curve), 2) call this tool with maskIndex pointing at that mask. Sub-properties (all optional): reversePath, perpendicularToPath (each char rotates with tangent), forceAlignment (stretch to fit between margins), firstMargin/lastMargin (pixel offsets from path start/end). Refuses non-text layers.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        maskIndex: { type: 'number', description: '1-based index of the mask on the text layer to use as the path. Validated against text layer\'s Mask Parade — out-of-range throws.' },
        reversePath: { type: 'boolean', description: 'Reverse path direction so text flows from end → start.' },
        perpendicularToPath: { type: 'boolean', description: 'Each character rotates to stay perpendicular to the path tangent. Default false = characters stay upright.' },
        forceAlignment: { type: 'boolean', description: 'Stretch text to fit exactly between First Margin and Last Margin. Default false = text length preserved.' },
        firstMargin: { type: 'number', description: 'Pixel offset of first character from path start (0 = at first vertex, positive = pushed inward along path).' },
        lastMargin: { type: 'number', description: 'Pixel offset of last character from path end. Only effective when forceAlignment=true.' }
      },
      required: ['maskIndex']
    },
    generator: generators.generateAddTextOnPath
  },
  {
    name: 'animate_along_path',
    description: 'Animate a layer\'s Position along the bezier path of a mask. Samples the path at `sampleCount` evenly-distributed t-steps and writes one position keyframe per sample over `duration` seconds starting at `startTime`. Source layer (mask holder) defaults to the target layer; pass sourceLayerIndex/Name to use a mask on a different layer. v1 LIMITS: 2D layers only (3D refused), source layer must have scale [100,100] and rotation 0 (otherwise pixel→comp mapping breaks). Sampling uses uniform parameter t — fast and visually fine for most paths; gives slight speed variation across segments with unequal tangent magnitudes. clearExisting=true wipes the target\'s existing Position kfs first.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number', description: 'Target layer (the one whose Position will be keyframed).' },
        layerName: { type: 'string' },
        sourceLayerIndex: { type: 'number', description: 'Layer that holds the mask. Defaults to target layer.' },
        sourceLayerName: { type: 'string' },
        maskIndex: { type: 'number', description: '1-based index of the mask on the source layer providing the path.' },
        startTime: { type: 'number', description: 'Comp time in seconds where the first keyframe lands.' },
        duration: { type: 'number', description: 'Total seconds across all samples. Must be > 0.' },
        sampleCount: { type: 'number', description: 'Total number of position keyframes to generate. Default 30. Higher = smoother but more keyframes.' },
        clearExisting: { type: 'boolean', description: 'Wipe existing Position keyframes before writing new ones. Default false (additive).' }
      },
      required: ['maskIndex', 'startTime', 'duration']
    },
    generator: generators.generateAnimateAlongPath
  },
  {
    name: 'add_mogrt_dropdown_control',
    description: 'Add a Dropdown Menu Control (Expression Controls effect) to a layer with custom items, optionally expose it to Essential Graphics so the Premiere MOGRT editor sees it as a dropdown. items[] is the list of labels; defaultIndex (1-based) sets the initial selection; effectName renames the effect in the AE timeline. Requires AE 16.0+ (CC 2019) — uses Property.setPropertyParameters(). exposeToEssentialGraphics=true (default) auto-adds to MOGRT controller list; pass egDisplayName for a custom label. Expressions on other props can read selection via `effect("Name")("Menu")`.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        items: { type: 'array', items: { type: 'string' }, description: 'Dropdown item labels (≥ 1 required, recommend ≥ 2).' },
        effectName: { type: 'string', description: 'Optional rename of the effect in AE timeline (defaults to AE default "Dropdown Menu Control").' },
        defaultIndex: { type: 'number', description: '1-based initial selected index. Default 1.' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose the dropdown to Essential Graphics so MOGRT editor sees it. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in Essential Graphics panel (only effective when exposeToEssentialGraphics=true).' }
      },
      required: ['items']
    },
    generator: generators.generateAddMogrtDropdownControl
  },
  {
    name: 'add_mogrt_slider_range',
    description: 'Add a Slider Control (Expression Controls effect) to a layer with an optional initialValue, optionally expose to Essential Graphics for MOGRT editing. NOTE: MOGRT min/max range (the editable range Premiere shows) has no ExtendScript API — must be set in AE\'s Essential Graphics panel via right-click → Edit Properties. AE-wide default range is -10000..10000.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectName: { type: 'string', description: 'Optional rename of the effect in AE timeline.' },
        initialValue: { type: 'number', description: 'Initial slider value. Default 0.' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose the slider to EG panel. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in EG panel.' }
      }
    },
    generator: generators.generateAddMogrtSliderRange
  },
  {
    name: 'add_mogrt_color_picker',
    description: 'Add a Color Control (Expression Controls effect) to a layer with an optional initial color (RGB in 0..1 range), optionally expose to Essential Graphics. The Premiere MOGRT editor will see a color picker. AE Color Control returns a 4-element RGBA array on read; alpha is implied 1.0.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectName: { type: 'string', description: 'Optional rename.' },
        color: { type: 'object', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } }, description: 'Initial color in 0..1 range. Default AE = red [1, 0, 0].' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose to EG panel. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in EG panel.' }
      }
    },
    generator: generators.generateAddMogrtColorPicker
  },
  {
    name: 'add_mogrt_checkbox',
    description: 'Add a Checkbox Control (Expression Controls effect) to a layer with an optional initial state, optionally expose to Essential Graphics. Premiere MOGRT editor sees a checkbox. AE represents the toggle internally as a 0/1 number (no real boolean type for Expression Controls).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' },
        layerIndex: { type: 'number' },
        layerName: { type: 'string' },
        effectName: { type: 'string', description: 'Optional rename.' },
        checked: { type: 'boolean', description: 'Initial checkbox state. Default unchecked (0).' },
        exposeToEssentialGraphics: { type: 'boolean', description: 'Auto-expose to EG panel. Default true.' },
        egDisplayName: { type: 'string', description: 'Display name in EG panel.' }
      }
    },
    generator: generators.generateAddMogrtCheckbox
  },

  // ============================================
  // PHASE 6 — Remaining 5 tools
  // ============================================
  {
    name: 'group_mogrt_properties',
    description: 'Rename Essential Graphics controllers so they share a common group prefix ("GroupName — ControlName"), creating visual grouping in the Premiere MOGRT editor. AE has no scripting API for true EG panel group containers; this name-prefix approach is the reliable scriptable alternative. Uses comp.setMotionGraphicsControllerName() — re-reads the controller list before each rename to avoid stale-index issues.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:          { type: 'number' },
        compName:        { type: 'string' },
        groupName:       { type: 'string', description: 'Group label to prepend (e.g. "Text Controls").' },
        controllerNames: { type: 'array', items: { type: 'string' }, description: 'Current EG display names of the controllers to rename into this group.' },
        separator:       { type: 'string', description: 'String inserted between group and control name. Default " — " (em-dash with spaces).' }
      },
      required: ['groupName', 'controllerNames']
    },
    generator: generators.generateGroupMogrtProperties
  },
  {
    name: 'create_dual_aspect_mogrt',
    description: 'Take an existing comp (typically 16:9) and produce TWO MOGRT files: one in the original aspect and one resized to vertical (default 1080×1920 / 9:16). The vertical comp is a duplicate with its canvas resized and static layer positions scaled proportionally. Keyframed positions are not automatically scaled — review the vertical comp in AE after export. Both MOGRTs are written to the output folder; the vertical comp remains in the AE project for manual QC.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:       { type: 'number', description: 'Comp ID (leave blank to use active comp).' },
        compName:     { type: 'string', description: 'Comp name (leave blank to use active comp).' },
        vertWidth:    { type: 'number', description: 'Vertical canvas width. Default 1080.' },
        vertHeight:   { type: 'number', description: 'Vertical canvas height. Default 1920.' },
        vertSuffix:   { type: 'string', description: 'Suffix added to duplicate comp/template name. Default "— Vertical".' },
        outputFolder: { type: 'string', description: 'MOGRT output folder path. Default ~/Documents/ae-mcp-output/mogrt.' },
        overwrite:    { type: 'boolean', description: 'Overwrite existing .mogrt files. Default true.' }
      }
    },
    generator: generators.generateCreateDualAspectMogrt
  },
  {
    name: 'import_premiere_sequence',
    description: 'Import a Premiere Pro project file (.prproj) into the current AE project. AE converts each sequence to a CompItem. With dialogs suppressed, AE imports sequences without prompting (behaviour varies by AE version — may import all sequences or the first one). Snapshots project item IDs before/after to report exactly what was added. Optionally organises new items into a named folder and filters compositions by a partial name match.',
    inputSchema: {
      type: 'object',
      properties: {
        path:         { type: 'string', description: 'Absolute path to the .prproj file.' },
        sequenceName: { type: 'string', description: 'Partial name filter — returned in matchedSequences[].' },
        folderName:   { type: 'string', description: 'Project bin name to move imported items into (created if absent).' }
      },
      required: ['path']
    },
    generator: generators.generateImportPremiereSequence
  },
  {
    name: 'replace_layer_with_comp',
    description: 'Replace the source of an AV layer with another project item (composition or footage). Uses AVLayer.replaceSource(newItem, fixedDuration). fixedDuration=true (default) keeps the layer\'s existing duration in the timeline; fixedDuration=false adjusts the layer bar to match the new source duration. Source lookup order: sourceCompId → sourceCompName → sourceItemId → sourceItemName.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:         { type: 'number' },
        compName:       { type: 'string' },
        layerIndex:     { type: 'number', description: '1-based layer index in the comp.' },
        layerName:      { type: 'string', description: 'Layer name (used if layerIndex not provided).' },
        sourceCompId:   { type: 'number', description: 'ID of a CompItem to use as the new source.' },
        sourceCompName: { type: 'string', description: 'Name of a CompItem in the project.' },
        sourceItemId:   { type: 'number', description: 'ID of any project item (comp or footage).' },
        sourceItemName: { type: 'string', description: 'Name of any project item.' },
        fixedDuration:  { type: 'boolean', description: 'Keep original layer duration. Default true.' }
      }
    },
    generator: generators.generateReplaceLayerWithComp
  },
  {
    name: 'set_vietnamese_font_safe',
    description: 'Scan all text layers in a comp. For each layer whose font is missing/substituted (per app.fonts.missingOrSubstitutedFonts) or is in the optional unsafeList, replace it with a Vietnamese-safe fallback font. Default safe fonts: SVN-Gilroy (heading, fontSize ≥ headingMinSize) and BeVietnamPro-Regular (body). Both verified installed in TGLT pipeline. Use dryRun=true to preview changes without applying them.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:          { type: 'number' },
        compName:        { type: 'string' },
        safeBodyFont:    { type: 'string', description: 'PostScript name of safe body font. Default "BeVietnamPro-Regular".' },
        safeHeadingFont: { type: 'string', description: 'PostScript name of safe heading font. Default "SVN-Gilroy".' },
        headingMinSize:  { type: 'number', description: 'Font size threshold: layer ≥ this size uses heading font. Default 36.' },
        unsafeList:      { type: 'array', items: { type: 'string' }, description: 'Additional PostScript font names to replace regardless of install status.' },
        dryRun:          { type: 'boolean', description: 'Preview replacements without writing. Default false.' }
      }
    },
    generator: generators.generateSetVietnameseFontSafe
  },

];
