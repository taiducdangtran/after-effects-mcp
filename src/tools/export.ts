/**
 * Tool definitions — EXPORT PIPELINE (Phase 1).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const exportTools: ToolDef[] = [
  // ============================================
  // PHASE 1 — EXPORT PIPELINE
  // ============================================
  {
    name: 'export_as_mogrt',
    description: 'Export a composition as a Motion Graphics Template (.mogrt) so Premiere (premiere-pro-mcp) can import it. Calls CompItem.exportAsMotionGraphicsTemplate with an explicit path (never the interactive dialog). Defaults output to ~/Documents/ae-mcp-output/mogrt/<compName>.mogrt. IMPORTANT: run validate_for_mogrt_export first to catch the 6 MOGRT-breaking conditions, and add_property_to_essential_graphics to expose editable properties — a comp with no exposed properties exports fine but is uneditable in Premiere (returned as egWarning).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputPath: { type: 'string', description: 'Full path including filename. Overrides outputFolder + fileName.' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/mogrt' },
        fileName: { type: 'string', description: 'Output filename base (with or without .mogrt). Used only when templateName is omitted — AE binds output filename to motionGraphicsTemplateName so they cannot diverge. Defaults to the comp name.' },
        templateName: { type: 'string', description: 'MOGRT template name shown in Premiere. AE writes the file as "<templateName>.mogrt", so this also overrides fileName for the on-disk name. Defaults to fileName (or the comp name).' },
        overwrite: { type: 'boolean', description: 'Overwrite if the file already exists. Default true.' }
      }
    },
    generator: generators.generateExportAsMogrt
  },
  {
    name: 'render_composition',
    description: 'Render a composition to a video/image file via the native AE render queue (no Adobe Media Encoder — queueInAME is broken on macOS AE 2025+). Output module template controls the codec (e.g. "Lossless", "H.264 - Match Render Settings - 15 Mbps", "PNG Sequence"). Defaults output to ~/Documents/ae-mcp-output/render/<compName>. This call is SYNCHRONOUS and blocks the CEP bridge until the render finishes — use small comps or raise the client timeout. Other queued items are unqueued for the duration and restored after, so only this comp renders.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputPath: { type: 'string', description: 'Full path including filename. Overrides outputFolder + fileName.' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename. AE appends the extension from the output module. Defaults to the comp name.' },
        outputModule: { type: 'string', description: 'Output module template name (run list_render_presets to enumerate). Defaults to the AE queue default (usually Lossless).' },
        renderSettings: { type: 'string', description: 'Render-settings template name (e.g. "Best Settings", "Draft Settings"). Defaults to the AE queue default.' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render the comp work area or its full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file at the target path before queuing. Default true.' }
      }
    },
    generator: generators.generateRenderComposition
  },
  {
    name: 'render_h264_advanced',
    description: 'Render a composition to H.264 (.mp4) targeting a bitrate. AE scripting cannot set an arbitrary H.264 bitrate, so this discovers the installed H.264 output-module templates, parses each one\'s Mbps, and applies the nearest match to targetBitrateMbps (omit to pick a mid template). The result lists availableH264Templates, the chosenTemplate, and estimatedActualMbps from the written file size. For an exact bitrate, create a custom H.264 OM template in AE and use render_composition. SYNCHRONOUS — blocks the bridge until done.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename (a .mp4/.mov suffix is stripped). Defaults to the comp name.' },
        targetBitrateMbps: { type: 'number', description: 'Desired bitrate in Mbps. The nearest installed H.264 template is chosen. Omit to pick a middle template.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file before queuing. Default true.' }
      }
    },
    generator: generators.generateRenderH264Advanced
  },
  {
    name: 'render_png_sequence_alpha',
    description: 'Render a composition to a PNG image sequence WITH an alpha channel (RGBA). AE 26 makes the output Format read-only via setSettings, so format comes from a template: a user-made PNG preset is used if present, otherwise AE\'s built-in hidden PNG frame-export template ("_HIDDEN X-Factor") which outputs PNG+alpha. Files are written as <base>_[#####].png and the real frame count is returned (result.chosenTemplate shows which template was used). SYNCHRONOUS — keep the comp/work area short or raise the client timeout (one PNG per frame).',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename for the sequence (frame numbers are appended). Defaults to the comp name.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        straightAlpha: { type: 'boolean', description: 'Use Straight (Unmatted) alpha instead of Premultiplied (Matted). Default false (premultiplied).' },
        bitDepth: { type: 'number', enum: [8, 16, 32], description: 'PNG bit depth per channel when using the built-in template. Default 8 (standard 8-bit RGBA).' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete existing <base>_*.png frames before rendering. Default true.' }
      }
    },
    generator: generators.generateRenderPngSequenceAlpha
  },
  {
    name: 'render_prores',
    description: 'Render a composition to Apple ProRes (.mov) — macOS. AE 26 cannot set the ProRes codec via scripting, so this discovers installed ProRes output-module templates and applies the best match (bias with quality: 422/422HQ/4444/4444XQ/proxy/lt), or use template to force an exact name. If NO ProRes template is installed it throws a clear, actionable error explaining how to create one once in AE (Output Module > Format: QuickTime > Codec: Apple ProRes > Make Template). result.proresTemplatesFound lists what was available. SYNCHRONOUS.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename (a .mov/.mp4 suffix is stripped). Defaults to the comp name.' },
        quality: { type: 'string', enum: ['422', '422HQ', '4444', '4444XQ', 'proxy', 'lt'], description: 'Bias which installed ProRes template is chosen by matching its name.' },
        template: { type: 'string', description: 'Force an exact output-module template name (overrides quality). Errors if not installed.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file before queuing. Default true.' }
      }
    },
    generator: generators.generateRenderProRes
  },
  {
    name: 'render_dpx_exr',
    description: 'Render a composition to an OpenEXR or DPX/Cineon image sequence (VFX delivery). AE 26 cannot set these formats via scripting, so this discovers an installed EXR (or DPX) output-module template and applies it, or use template to force an exact name. If none is installed it throws a clear, actionable error explaining how to create one once in AE. Files are written <base>_[#####].<ext> and the frame count is returned. SYNCHRONOUS.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename for the sequence. Defaults to the comp name.' },
        format: { type: 'string', enum: ['exr', 'dpx'], description: 'Target sequence format. Default "exr".' },
        template: { type: 'string', description: 'Force an exact output-module template name. Errors if not installed.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete existing <base>_*.<ext> frames before rendering. Default true.' }
      }
    },
    generator: generators.generateRenderDpxExr
  },
  {
    name: 'send_to_ame',
    description: 'Send a composition to Adobe Media Encoder (AME). NOTE: renderQueue.queueInAME is broken on macOS AE 2025+ (Adobe bug). On Windows this queues the comp to AME (renderImmediately starts the render). On macOS it warns and — by default — falls back to a native AE render queue render so you still get output (set fallbackNativeRender:false to skip). The result reports platform, method ("ame" | "native-fallback" | "none"), and a warning. For straightforward output prefer render_composition / render_h264_advanced.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        outputFolder: { type: 'string', description: 'Output folder. Defaults to ~/Documents/ae-mcp-output/render' },
        fileName: { type: 'string', description: 'Base filename. AE appends the extension from the output module. Defaults to the comp name.' },
        outputModule: { type: 'string', description: 'Output-module template name (run list_render_presets). Defaults to the AE queue default.' },
        renderSettings: { type: 'string', description: 'Render-settings template. Default "Best Settings".' },
        renderImmediately: { type: 'boolean', description: 'Windows/AME only: start the AME render immediately instead of just queuing. Default false.' },
        fallbackNativeRender: { type: 'boolean', description: 'macOS only: render natively via the AE render queue when AME is unavailable. Default true.' },
        timeSpan: { type: 'string', enum: ['workArea', 'full'], description: 'Render work area or full duration. Default "full".' },
        overwrite: { type: 'boolean', description: 'Delete an existing file before queuing. Default true.' }
      }
    },
    generator: generators.generateSendToAme
  },
  {
    name: 'apply_content_aware_fill_workflow',
    description: 'Rig a layer for Content-Aware Fill (object removal from footage). The "Generate Fill Layer" step is UI-only (no scripting API), so this verifies/sets up the prerequisite mask and returns the exact manual steps. Reports mask count and readiness; with createMaskIfNone:true it adds a starter rectangular mask you then reshape around the object. After this, open Window > Content-Aware Fill, set Fill Method + Range, and click Generate Fill Layer.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        layerIndex: { type: 'number', description: 'Layer index (1-based)' },
        layerName: { type: 'string', description: 'Layer name (alternative to index)' },
        fillMethod: { type: 'string', enum: ['object', 'surface', 'edgeBlending'], description: 'Documented for guidance; the actual choice is set in the CAF panel. Default "object".' },
        createMaskIfNone: { type: 'boolean', description: 'Add a starter rectangular mask if the layer has none. Default false (you usually draw your own around the object).' },
        maskInsetPercent: { type: 'number', description: 'Inset of the starter mask from the comp edges, in percent. Default 25.' }
      }
    },
    generator: generators.generateApplyContentAwareFillWorkflow
  },
  {
    name: 'apply_mocha_workflow',
    description: 'Set up a layer for Boris FX Mocha planar tracking. The Mocha tracker itself runs in an external UI that AE scripting cannot drive (the tracker effect is not addable via script), so this adds the scriptable "mocha shape" importer (matchName ISL MochaShapeImporter, opt out with addShapeImporter:false) and returns the manual steps: select the layer, AE menu Animation > Track in Boris FX Mocha, track, then paste the exported data onto a mask/Transform/Corner Pin.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        layerIndex: { type: 'number', description: 'Layer index (1-based)' },
        layerName: { type: 'string', description: 'Layer name (alternative to index)' },
        addShapeImporter: { type: 'boolean', description: 'Add the scriptable "mocha shape" importer effect. Default true.' }
      }
    },
    generator: generators.generateApplyMochaWorkflow
  },

];
