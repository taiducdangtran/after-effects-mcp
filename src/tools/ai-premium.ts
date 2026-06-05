/**
 * Tool definitions — AI PREMIUM (Phase 9, lean).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const aiPremiumTools: ToolDef[] = [
  // ============================================
  // PHASE 9 — AI PREMIUM (lean / Claude-as-the-model)
  // ============================================
  {
    name: 'apply_motion_recipe',
    description: 'Apply a NAMED motion preset to a layer\'s Transform with proper keyframes + easing (or an expression for loop recipes). Lets Claude map a plain-language request ("bay vào từ trái, bounce nhẹ") onto a deterministic recipe. Recipes: slide_in, slide_out (use direction), pop_in, pop_out (scale overshoot), fade_up, fade_down (subtle rise + opacity), wiggle (Position wiggle expression), breathe (Scale pulse expression). intensity (0-100) controls overshoot for slide_in/pop_in and amplitude for wiggle/breathe. Built on the same keyframe+temporal-ease path as set_keyframe_advanced; safe for MOGRT export (keyframe recipes) — the wiggle/breathe expressions are self-contained.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        layerIndex: { type: 'number', description: 'Layer index (1-based)' },
        layerName: { type: 'string', description: 'Layer name (alternative to index)' },
        recipe: { type: 'string', enum: ['slide_in', 'slide_out', 'pop_in', 'pop_out', 'fade_up', 'fade_down', 'wiggle', 'breathe'], description: 'Which motion recipe to apply.' },
        direction: { type: 'string', enum: ['left', 'right', 'up', 'down'], description: 'Slide direction for slide_in/slide_out. Default "left".' },
        startTime: { type: 'number', description: 'Comp time (seconds) where the motion starts. Default 0.' },
        duration: { type: 'number', description: 'Length of the motion in seconds. Default 0.6.' },
        distance: { type: 'number', description: 'Offset distance in px for slides/fades. 0 = auto from comp size. Default 0.' },
        intensity: { type: 'number', description: '0-100. Overshoot strength for slide_in/pop_in; wiggle/breathe amplitude. Default 50.' }
      },
      required: ['recipe']
    },
    generator: generators.generateApplyMotionRecipe
  },
  {
    name: 'generate_subtitles_from_transcript',
    description: 'Turn a transcript into time-synced subtitle text layers in a comp. Speech-to-text is NOT done here (do it in Premiere via transcribe_sequence, or pass segments directly) — this renders the subtitles: one text layer per segment, trimmed to [start,end], opacity fade in/out, centered near the bottom, with optional size/color/font. Returns the created subtitle list. For guaranteed Vietnamese glyphs, follow up with set_vietnamese_font_safe. Point text does not wrap — keep each segment short.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        segments: {
          type: 'array',
          description: 'Transcript segments in order.',
          items: {
            type: 'object',
            properties: {
              text: { type: 'string', description: 'Subtitle line text.' },
              start: { type: 'number', description: 'Start time in seconds (comp time).' },
              end: { type: 'number', description: 'End time in seconds (comp time).' }
            },
            required: ['text', 'start', 'end']
          }
        },
        fontSize: { type: 'number', description: 'Font size in px. Default 60.' },
        fontFamily: { type: 'string', description: 'Font postScriptName (best-effort). Omit to use the comp default; fix later with set_vietnamese_font_safe.' },
        color: { type: 'object', description: 'Text color in 0-1 RGB, e.g. {"r":1,"g":1,"b":1}. Default white.', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } } },
        bottomMarginPercent: { type: 'number', description: 'Vertical position: percent of comp height up from the bottom. Default 12.' },
        fade: { type: 'number', description: 'Fade in/out duration in seconds (0 = no fade). Default 0.15.' },
        namePrefix: { type: 'string', description: 'Layer name prefix. Default "Sub".' }
      },
      required: ['segments']
    },
    generator: generators.generateSubtitlesFromTranscript
  },
  {
    name: 'import_srt_as_text_layers',
    description: 'Read an .srt/.vtt subtitle FILE and render it as time-synced subtitle text layers in a comp — one trimmed+faded text layer per cue. Convenience over generate_subtitles_from_transcript: pass a file path instead of a segments[] array (the tool parses the cues for you). Optional timeOffset shifts all cues (seconds) to align the SRT with comp time. Returns the created subtitle list. For guaranteed Vietnamese glyphs, follow up with set_vietnamese_font_safe. Point text does not wrap — keep cue lines short.',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        srtPath: { type: 'string', description: 'Absolute path to a .srt or .vtt subtitle file (e.g. exported from the Premiere Transcript panel).' },
        timeOffset: { type: 'number', description: 'Shift every cue by this many seconds (align an SRT starting at 0 with a clip that starts later). Default 0.' },
        fontSize: { type: 'number', description: 'Font size in px. Default 60.' },
        fontFamily: { type: 'string', description: 'Font postScriptName (best-effort). Omit for comp default; fix later with set_vietnamese_font_safe.' },
        color: { type: 'object', description: 'Text color in 0-1 RGB, e.g. {"r":1,"g":1,"b":1}. Default white.', properties: { r: { type: 'number' }, g: { type: 'number' }, b: { type: 'number' } } },
        bottomMarginPercent: { type: 'number', description: 'Vertical position: percent of comp height up from the bottom. Default 12.' },
        fade: { type: 'number', description: 'Fade in/out duration in seconds (0 = no fade). Default 0.15.' },
        namePrefix: { type: 'string', description: 'Layer name prefix. Default "Sub".' }
      },
      required: ['srtPath']
    },
    generator: generators.generateImportSrtAsTextLayers
  },
  {
    name: 'suggest_color_grade',
    description: 'Set up an AI color-grade suggestion (Claude-in-the-loop). This does NOT grade by itself — it exports a reference frame to PNG so Claude can Read/SEE the actual image, plus lists the TGLT LUT catalog + comp info. WORKFLOW: 1) call this, 2) Read the returned framePath to view the frame, 3) judge exposure/white-balance/mood and apply a grade via apply_lumetri (+ optionally recommend a listed LUT; apply_lut is best-effort). Frame export prefers CompItem.saveFrameToPng, falling back to a single-frame render. Returns framePath, method, sampleTime, comp info, and luts[].',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number', description: 'Composition ID' },
        compName: { type: 'string', description: 'Composition name (alternative to ID)' },
        time: { type: 'number', description: 'Comp time (seconds) of the reference frame. Default = middle of the comp.' },
        outputFolder: { type: 'string', description: 'Where to write the reference PNG. Default ~/Documents/ae-mcp-output/grade.' },
        fileName: { type: 'string', description: 'Base filename for the frame. Default <comp>_t<ms>.' },
        lutFolder: { type: 'string', description: 'Folder to scan for .cube LUTs. Default the TGLT Sony S-Log3 catalog on /Volumes/Hi (best-effort if unmounted).' }
      }
    },
    generator: generators.generateSuggestColorGrade
  },
  {
    name: 'list_render_presets',
    description: 'List the render-settings and output-module template names available on this machine. Template names must match LOCAL presets exactly — render_composition will silently skip an apply if the name does not exist, so always call this first to discover what is installed.',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateListRenderPresets
  },
  {
    name: 'get_output_folder',
    description: 'Resolve the shared AE output folder (defaults to ~/Documents/ae-mcp-output) and list its contents. Premiere MCP reads from the same location so MOGRT/render handoffs do not need explicit paths. Optional subfolder narrows to a category (e.g. "mogrt", "render"). Creates the folder if missing.',
    inputSchema: {
      type: 'object',
      properties: {
        subfolder: { type: 'string', description: 'Subfolder under the output root (e.g. "mogrt", "render"). Empty returns the root.' },
        create: { type: 'boolean', description: 'Create the folder if it does not exist. Default true.' }
      }
    },
    generator: generators.generateGetOutputFolder
  },

];
