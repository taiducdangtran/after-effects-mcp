/**
 * Tool definitions — VFX PRACTICAL + TRACKING (Phase 7).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const vfxTrackingTools: ToolDef[] = [
  // ============================================
  // PHASE 7 — VFX Practical + Tracking
  // ============================================

  // 7.1 — add_motion_tracker
  {
    name: 'add_motion_tracker',
    description: 'Set up a 2D motion tracker on a layer. Tracker type: point (single-point position), parallel (rotation+scale), perspective (corner-pin 4-point). After calling this, open the Tracker panel in AE and click Analyze Forward. Then call apply_tracker_to_layer to apply the track data to a target layer.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:        { type: 'number', description: 'Comp ID' },
        compName:      { type: 'string', description: 'Comp name' },
        layerIndex:    { type: 'number', description: 'Layer to track (1-based)' },
        layerName:     { type: 'string', description: 'Layer name to track' },
        trackerType:   { type: 'string', enum: ['point','parallel','perspective'], description: 'Tracker type (default: point)' },
        trackerName:   { type: 'string', description: 'Tracker name (default: MCP Tracker)' },
        searchWidth:   { type: 'number', description: 'Search region width px (default 60)' },
        searchHeight:  { type: 'number', description: 'Search region height px' },
        featureWidth:  { type: 'number', description: 'Feature region width px (default 25)' },
        featureHeight: { type: 'number', description: 'Feature region height px' },
        attachPoint:   { type: 'array', items: { type: 'number' }, description: '[x,y] initial track point in comp coords (default: center)' }
      }
    },
    generator: generators.generateAddMotionTracker
  },

  // 7.2 — analyze_motion_track
  {
    name: 'analyze_motion_track',
    description: 'Attempt to trigger the AE Tracker analyze and log clear instructions for the user. AE scripting cannot reliably automate the Analyze button — this tool selects the layer, optionally fires app.executeCommand(2257) (Track Forward), and always returns instructions for what the user must do in the Tracker panel.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:                 { type: 'number', description: 'Comp ID' },
        compName:               { type: 'string', description: 'Comp name' },
        layerIndex:             { type: 'number', description: 'Layer with tracker (1-based)' },
        layerName:              { type: 'string', description: 'Layer name' },
        trackerName:            { type: 'string', description: 'Tracker name to look for' },
        direction:              { type: 'string', enum: ['forward','backward','both'], description: 'Analyze direction (default: forward)' },
        attemptExecuteCommand:  { type: 'boolean', description: 'Try app.executeCommand(2257) (default: true)' }
      }
    },
    generator: generators.generateAnalyzeMotionTrack
  },

  // 7.3 — apply_tracker_to_layer
  {
    name: 'apply_tracker_to_layer',
    description: 'Copy tracker keyframe data from a source layer to a target layer\'s position or corner-pin. Run this AFTER the user has analyzed the track in the AE Tracker panel. applyTo=position copies Feature Center X/Y to layer Position; applyTo=corner_pin uses a Corner Pin effect.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:            { type: 'number', description: 'Comp ID' },
        compName:          { type: 'string', description: 'Comp name' },
        sourceLayerIndex:  { type: 'number', description: 'Source layer index (has the tracker)' },
        sourceLayerName:   { type: 'string', description: 'Source layer name' },
        trackerName:       { type: 'string', description: 'Tracker name on source layer' },
        trackerIndex:      { type: 'number', description: 'Tracker 1-based index (default 1)' },
        targetLayerIndex:  { type: 'number', description: 'Target layer to apply track data to' },
        targetLayerName:   { type: 'string', description: 'Target layer name' },
        applyTo:           { type: 'string', enum: ['position','corner_pin'], description: 'What to drive (default: position)' },
        offset:            { type: 'array', items: { type: 'number' }, description: '[x,y] position offset to add to tracked values' }
      }
    },
    generator: generators.generateApplyTrackerToLayer
  },

  // 7.4 — add_3d_camera_tracker_effect
  {
    name: 'add_3d_camera_tracker_effect',
    description: 'Add the 3D Camera Tracker effect to a layer. The solve and camera creation are UI-only (click Analyze + Create Camera in Effect Controls). This tool adds and configures the effect parameters, then returns instructions for the user.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:         { type: 'number', description: 'Comp ID' },
        compName:       { type: 'string', description: 'Comp name' },
        layerIndex:     { type: 'number', description: 'Layer index (1-based)' },
        layerName:      { type: 'string', description: 'Layer name' },
        shotType:       { type: 'string', enum: ['fixed_angle','pan','tripod'], description: 'Camera shot type (default: fixed_angle)' },
        detailLevel:    { type: 'number', description: 'Analysis detail level 0-100 (default 50)' },
        deletionRadius: { type: 'number', description: 'Track point deletion radius (default 0)' }
      }
    },
    generator: generators.generateAdd3DCameraTracker
  },

  // 7.5 — apply_cc_particle_world
  {
    name: 'apply_cc_particle_world',
    description: 'Apply CC Particle World effect with a named preset (fireworks, rain, snow, sparkle). All preset values can be overridden. Note: matchName may differ across AE versions — use customMatchName to override if the effect is not found.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:          { type: 'number', description: 'Comp ID' },
        compName:        { type: 'string', description: 'Comp name' },
        layerIndex:      { type: 'number', description: 'Layer index (1-based)' },
        layerName:       { type: 'string', description: 'Layer name' },
        preset:          { type: 'string', enum: ['fireworks','rain','snow','sparkle'], description: 'Particle preset (default: sparkle)' },
        birthRate:       { type: 'number', description: 'Particles per second' },
        longevity:       { type: 'number', description: 'Particle lifetime in seconds' },
        velocity:        { type: 'number', description: 'Particle velocity' },
        gravity:         { type: 'number', description: 'Gravity (negative = float up)' },
        particleType:    { type: 'number', description: 'Particle shape enum 0-10' },
        birthColor:      { type: 'array', items: { type: 'number' }, description: '[r,g,b,a] 0-1 birth color' },
        deathColor:      { type: 'array', items: { type: 'number' }, description: '[r,g,b,a] 0-1 death color' },
        birthSize:       { type: 'number', description: 'Particle birth size' },
        deathSize:       { type: 'number', description: 'Particle death size' },
        customMatchName: { type: 'string', description: 'Override effect matchName if CC Particle World name differs on this AE version' }
      }
    },
    generator: generators.generateApplyCCParticleWorld
  },

  // 7.6 — apply_particle_systems_ii
  {
    name: 'apply_particle_systems_ii',
    description: 'Apply Particle Systems II (built-in AE effect, also tries CC Particle Systems II as fallback) with named presets: explosion, fountain, smoke, bubbles.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:      { type: 'number', description: 'Comp ID' },
        compName:    { type: 'string', description: 'Comp name' },
        layerIndex:  { type: 'number', description: 'Layer index (1-based)' },
        layerName:   { type: 'string', description: 'Layer name' },
        preset:      { type: 'string', enum: ['explosion','fountain','smoke','bubbles'], description: 'Particle preset (default: fountain)' },
        birthRate:   { type: 'number', description: 'Birth rate' },
        longevity:   { type: 'number', description: 'Lifetime seconds' },
        velocity:    { type: 'number', description: 'Velocity' },
        gravity:     { type: 'number', description: 'Gravity' },
        extraAngle:  { type: 'number', description: 'Spread angle degrees' },
        birthSize:   { type: 'number', description: 'Birth size' },
        deathSize:   { type: 'number', description: 'Death size' }
      }
    },
    generator: generators.generateApplyParticleSystemsII
  },

  // 7.7 — apply_light_wrap
  {
    name: 'apply_light_wrap',
    description: 'Apply a light-wrap composite rig: add Glow effect + set blend mode (screen/add/lighten) to simulate an element catching light from an underlying layer. Fast setup for compositing subjects onto bright backgrounds.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:         { type: 'number', description: 'Comp ID' },
        compName:       { type: 'string', description: 'Comp name' },
        layerIndex:     { type: 'number', description: 'Layer index (1-based)' },
        layerName:      { type: 'string', description: 'Layer name' },
        glowThreshold:  { type: 'number', description: 'Glow threshold 0-100 (default 50)' },
        glowRadius:     { type: 'number', description: 'Glow radius px (default 40)' },
        glowIntensity:  { type: 'number', description: 'Glow intensity (default 1.5)' },
        blendMode:      { type: 'string', enum: ['screen','add','lighten'], description: 'Layer blend mode (default: screen)' }
      }
    },
    generator: generators.generateApplyLightWrap
  },

  // 7.8 — apply_edge_feather_advanced
  {
    name: 'apply_edge_feather_advanced',
    description: 'Apply advanced edge feathering to an existing mask: set non-uniform [x,y] feather, expansion/choke, optional mask opacity, and optionally add a Channel Blur effect for directional edge softening.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:       { type: 'number', description: 'Comp ID' },
        compName:     { type: 'string', description: 'Comp name' },
        layerIndex:   { type: 'number', description: 'Layer index (1-based)' },
        layerName:    { type: 'string', description: 'Layer name' },
        maskIndex:    { type: 'number', description: 'Mask index 1-based (default 1)' },
        featherX:     { type: 'number', description: 'Horizontal feather px (default 10)' },
        featherY:     { type: 'number', description: 'Vertical feather px (equals featherX if omitted)' },
        expansion:    { type: 'number', description: 'Mask expansion px (negative=choke)' },
        maskOpacity:  { type: 'number', description: 'Mask opacity 0-100' },
        channelBlur:  {
          type: 'object',
          description: 'Optional Channel Blur effect for directional edge softening',
          properties: {
            blurRed:   { type: 'number' },
            blurGreen: { type: 'number' },
            blurBlue:  { type: 'number' },
            blurAlpha: { type: 'number' },
            edgesOnly: { type: 'boolean' }
          }
        }
      }
    },
    generator: generators.generateApplyEdgeFeatherAdvanced
  },

  // 7.9 — apply_voice_cleanup_chain
  {
    name: 'apply_voice_cleanup_chain',
    description: 'Apply a voice cleanup effect chain using built-in AE audio effects: High-Low Pass (rumble+hiss cut) + Parametric EQ (presence boost) + Bass & Treble (clarity lift). Note: AE has no native DeNoise — for full DeNoise use Premiere\'s finalize_audio_chain.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:           { type: 'number', description: 'Comp ID' },
        compName:         { type: 'string', description: 'Comp name' },
        layerIndex:       { type: 'number', description: 'Layer index (1-based)' },
        layerName:        { type: 'string', description: 'Layer name' },
        lowCutHz:         { type: 'number', description: 'High-pass cutoff Hz (default 80)' },
        highCutHz:        { type: 'number', description: 'Low-pass cutoff Hz (default 12000)' },
        presenceBoostDb:  { type: 'number', description: 'EQ boost at presence band dB (default 3)' },
        presenceHz:       { type: 'number', description: 'Presence band center Hz (default 3000)' },
        trebleBoostDb:    { type: 'number', description: 'Bass & Treble high shelf dB (default 5)' }
      }
    },
    generator: generators.generateApplyVoiceCleanupChain
  },

  // 7.10 — auto_color_match
  {
    name: 'auto_color_match',
    description: 'Auto color-match a layer by sampling its luminance via a 9-point grid and applying corrective Lumetri Exposure + Contrast. Since AE\'s Lumetri "Match" is UI-only, this uses sampleImage() for a histogram-based approximation. Pass targetLuminance (0-1) to set the desired mid-grey level.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:           { type: 'number', description: 'Comp ID' },
        compName:         { type: 'string', description: 'Comp name' },
        layerIndex:       { type: 'number', description: 'Layer index (1-based)' },
        layerName:        { type: 'string', description: 'Layer name' },
        targetLuminance:  { type: 'number', description: 'Target avg luminance 0-1 (default 0.45)' },
        targetContrast:   { type: 'number', description: 'Lumetri Contrast value to apply (default 10)' },
        saturation:       { type: 'number', description: 'Lumetri Saturation 0-200, 100=unchanged' },
        sampleTime:       { type: 'number', description: 'Comp time to sample (default = current time)' }
      }
    },
    generator: generators.generateAutoColorMatch
  },

  // 7.11 — apply_color_scopes_check
  {
    name: 'apply_color_scopes_check',
    description: 'Sample a dense pixel grid (32×32 = 1024 points default) on a layer and return a scope report: average luminance, clipped highlights %, crushed shadows %, 10-bucket histogram, and pass/fail. Fast alternative to PNG export — runs entirely in AE via sampleImage().',
    inputSchema: {
      type: 'object',
      properties: {
        compId:              { type: 'number', description: 'Comp ID' },
        compName:            { type: 'string', description: 'Comp name' },
        layerIndex:          { type: 'number', description: 'Layer index (1-based)' },
        layerName:           { type: 'string', description: 'Layer name' },
        sampleTime:          { type: 'number', description: 'Comp time to sample (default = current time)' },
        gridSize:            { type: 'number', description: 'Grid samples per axis (default 32, total = gridSize²)' },
        highlightThreshold:  { type: 'number', description: 'Luma threshold for clipping (default 0.9)' },
        shadowThreshold:     { type: 'number', description: 'Luma threshold for crushing (default 0.05)' },
        clipWarnPercent:     { type: 'number', description: 'Fail if clipped% > this (default 2)' },
        crushWarnPercent:    { type: 'number', description: 'Fail if crushed% > this (default 5)' }
      }
    },
    generator: generators.generateApplyColorScopesCheck
  },

  // 7.12 — apply_set_matte
  {
    name: 'apply_set_matte',
    description: 'Apply Set Matte effect (ADBE Set Matte3) to composite a layer using another layer\'s channel as the alpha matte. Equivalent to Effects > Channel > Set Matte. Specify matteLayerIndex or matteLayerName to choose the matte source.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:              { type: 'number', description: 'Comp ID' },
        compName:            { type: 'string', description: 'Comp name' },
        layerIndex:          { type: 'number', description: 'Target layer index (1-based)' },
        layerName:           { type: 'string', description: 'Target layer name' },
        matteLayerIndex:     { type: 'number', description: 'Matte source layer index (1-based within comp)' },
        matteLayerName:      { type: 'string', description: 'Matte source layer name' },
        useForMatte:         { type: 'string', enum: ['alpha','luma','red','green','blue','max','min'], description: 'Which channel to use as matte (default: alpha)' },
        invertMatte:         { type: 'boolean', description: 'Invert the matte (default false)' },
        composeWithOriginal: { type: 'boolean', description: 'Compose matte with original alpha' },
        stretchToFit:        { type: 'boolean', description: 'Stretch matte layer if sizes differ (default: center)' },
        premultiply:         { type: 'boolean', description: 'Premultiply matte layer' }
      }
    },
    generator: generators.generateApplySetMatte
  },

  // 7.13 — apply_color_finesse_workflow
  {
    name: 'apply_color_finesse_workflow',
    description: 'Apply a named color-grade preset via Lumetri Color: warm, cool, cinematic, vintage, desaturated. Manual Lumetri Basic params override the preset. Useful for quick one-shot color looks without building a full Lumetri setup.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:      { type: 'number', description: 'Comp ID' },
        compName:    { type: 'string', description: 'Comp name' },
        layerIndex:  { type: 'number', description: 'Layer index (1-based)' },
        layerName:   { type: 'string', description: 'Layer name' },
        preset:      { type: 'string', enum: ['warm','cool','cinematic','vintage','desaturated'], description: 'Color grade preset' },
        exposure:    { type: 'number', description: 'Lumetri Exposure override (-5 to +5)' },
        contrast:    { type: 'number', description: 'Lumetri Contrast override (-100 to +100)' },
        highlights:  { type: 'number', description: 'Lumetri Highlights override' },
        shadows:     { type: 'number', description: 'Lumetri Shadows override' },
        whites:      { type: 'number', description: 'Lumetri Whites override' },
        blacks:      { type: 'number', description: 'Lumetri Blacks override' },
        saturation:  { type: 'number', description: 'Lumetri Saturation 0-200 (100=unchanged)' },
        temperature: { type: 'number', description: 'Lumetri Temperature (-100 to +100)' },
        tint:        { type: 'number', description: 'Lumetri Tint (-100 to +100)' }
      }
    },
    generator: generators.generateApplyColorFinesse
  },

  // 7.14 — text_animator_per_character
  {
    name: 'text_animator_per_character',
    description: 'Add a Wiggly Selector text animator for per-character jitter/shake. Creates a new animator with a Wiggly Selector and property animators (position, rotation, opacity, scale) that independently randomize per-character over time. Classic "organic text" effect.',
    inputSchema: {
      type: 'object',
      properties: {
        compId:             { type: 'number', description: 'Comp ID' },
        compName:           { type: 'string', description: 'Comp name' },
        layerIndex:         { type: 'number', description: 'Text layer index (1-based)' },
        layerName:          { type: 'string', description: 'Text layer name' },
        animatorName:       { type: 'string', description: 'Animator name (default: Wiggly Jitter)' },
        position:           { type: 'array', items: { type: 'number' }, description: '[x,y] jitter offset px, e.g. [5,5]' },
        rotation:           { type: 'number', description: 'Jitter rotation degrees, e.g. 5' },
        opacity:            { type: 'number', description: 'Jitter opacity range 0-100' },
        scale:              { type: 'number', description: 'Jitter scale percent, e.g. 10' },
        wigglesPerSecond:   { type: 'number', description: 'Wiggle speed (default 5)' },
        correlation:        { type: 'number', description: '0-100: 0=independent chars, 100=all move same (default 50)' },
        temporalPhase:      { type: 'number', description: 'Temporal phase offset degrees' },
        spatialPhase:       { type: 'number', description: 'Spatial phase offset degrees' },
        maxAmount:          { type: 'number', description: 'Selector max amount (default 100)' },
        minAmount:          { type: 'number', description: 'Selector min amount (default -100)' }
      }
    },
    generator: generators.generateTextAnimatorPerCharacter
  },

];
