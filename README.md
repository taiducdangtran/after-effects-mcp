<p align="center">
  <img src="https://img.shields.io/badge/After%20Effects-2024+-9999FF?style=for-the-badge&logo=adobe-after-effects&logoColor=white" alt="After Effects 2024+"/>
  <img src="https://img.shields.io/badge/MCP-Protocol-00D4AA?style=for-the-badge" alt="MCP Protocol"/>
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js 18+"/>
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="MIT License"/>
</p>

<h1 align="center">After Effects MCP</h1>
<p align="center"><strong>After Effects Model Context Protocol Server</strong></p>
<p align="center">Automate Adobe After Effects with AI through 141 MCP tools</p>

---

## Overview

After Effects MCP is a comprehensive MCP server that enables AI assistants like Claude to directly control Adobe After Effects. It provides **141 tools** covering the full motion graphics workflow — from creating compositions to applying professional effects and expressions.

> 📊 **Project status & backlog:** see [plans.md](plans.md) — Phases 0–9 all done, 141 tools live (source of truth: `npm run smoke`).

### Key Features

| Feature | Description |
|---------|-------------|
| **141 Tools** | Complete After Effects automation (141 as of Phase 9, Jun 2026) |
| **Animation Presets** | Spring physics, bounce, elastic, slide, fade |
| **Expression Library** | 20+ pre-built expressions (wiggle, loop, physics) |
| **Effect Templates** | One-click professional looks (cinematic, VHS, neon) |
| **Motion Graphics** | Lower thirds, title cards, transitions, logo reveals |
| **Reliable Architecture** | File-based communication for stability |

---

## Requirements

- **Adobe After Effects 2024** or later
- **Node.js 18+**
- **macOS** or **Windows**

---

## Installation

### Step 1: Install the MCP Server

```bash
git clone https://github.com/taiducdangtran/after-effects-mcp.git
cd after-effects-mcp
npm install
npm run build
```

### Step 2: Install the CEP Extension

**macOS:**
```bash
./scripts/install-cep.sh
```

**Windows:**
```batch
scripts\install-cep.bat
```

### Step 3: Configure Your AI Assistant

<details>
<summary><strong>Claude Desktop</strong></summary>

Add to your config file:
- **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "ae-mcp": {
      "command": "node",
      "args": ["/path/to/ae-mcp/dist/index.js"]
    }
  }
}
```
</details>

<details>
<summary><strong>Claude Code (CLI)</strong></summary>

Add to your MCP settings (`~/.claude/settings.json`):

```json
{
  "mcpServers": {
    "ae-mcp": {
      "command": "node",
      "args": ["/path/to/ae-mcp/dist/index.js"]
    }
  }
}
```

**Bonus:** This repo ships **Claude Code Skills** for After Effects automation in [`.claude/skills/`](.claude/skills/) — the `ae-mcp` reference skill plus the granular TGLT skills (`ae-hub`, `ae-motion`, `ae-from-idea`, …). The `--install` flow copies them into `~/.claude/skills/` automatically; to install by hand:

```bash
cp -r .claude/skills/* ~/.claude/skills/
```

The skills provide specialized knowledge about After Effects workflows, property formats, and best practices. See [`.claude/skills/ae-mcp/SKILL.md`](.claude/skills/ae-mcp/SKILL.md) for the reference.
</details>

### Step 4: Launch After Effects

1. Start **After Effects 2024+**
2. Open **Window > Extensions > After Effects MCP**
3. The panel will auto-start and begin listening for commands

---

## Tool Categories

### Project & Composition
`create_project` · `open_project` · `save_project` · `close_project` · `get_project_info` · `import_footage` · `create_composition` · `modify_composition` · `duplicate_composition` · `delete_composition` · `list_compositions` · `get_composition_info`

### Layer Creation
`add_solid_layer` · `add_text_layer` · `add_text_layer_advanced` · `add_shape_layer` · `add_null_layer` · `add_adjustment_layer` · `add_camera_layer` · `add_light_layer` · `add_av_layer` · `precompose_layers` · `modify_layer` · `delete_layer`

### Animation & Keyframing
`set_keyframe` · `set_keyframe_advanced` · `apply_easy_ease` · `set_temporal_ease` · `offset_keyframes` · `scale_keyframe_timing` · `reverse_keyframes` · `copy_keyframes` · `get_keyframes`

### Expressions
`set_expression` · `get_expression` · `remove_expression` · `enable_expression` · `add_expression_control` · `apply_expression_template` · `link_properties`

### Effects
`apply_effect` · `apply_effect_template` · `modify_effect_properties` · `remove_effect` · `reorder_effects` · `copy_effects` · `list_effects`

### Motion Graphics Templates
| Tool | Styles |
|------|--------|
| `create_lower_third` | modern, corporate, news, minimal, social |
| `create_title_card` | cinematic, documentary, social, minimal |
| `create_transition` | wipe, dissolve, push, slide, zoom |
| `create_logo_reveal` | fade, scale, slide, spin, glitch, particle |
| `create_text_animator` | typewriter, fadeIn, scaleIn, slideIn, randomize, wave |

### Asset Management
`import_folder` · `replace_footage` · `organize_project_items` · `find_missing_footage` · `collect_files` · `reduce_project`

### Markers & Timeline
`add_composition_marker` · `add_layer_marker` · `get_markers` · `delete_marker` · `set_work_area`

### MOGRT Export Pipeline (Phase 0–1)
`validate_for_mogrt_export` · `add_property_to_essential_graphics` · `inspect_essential_graphics_panel` · `export_as_mogrt` · `list_render_presets` · `render_composition` · `get_output_folder`

### TGLT Brand-Aware Generators (Phase 2.5–3)
`create_lower_third_v2` · `create_callout_v2` · `create_infographic_bar` · `create_end_card_mogrt` · `create_logo_reveal_mogrt` · `mogrtify_existing_aep` · `apply_brand_kit_tglt` · `get_brand_kit` · `set_default_font_tglt` · `match_premiere_sequence_settings` · `query_tglt_asset_library` · `audit_library_coverage`

### Editor-Grade Effects (Phase 5a–c)
**Mask & Matte:** `add_mask` · `set_track_matte`
**Color:** `apply_lumetri` · `apply_lut` (best-effort prep)
**Keying & Stabilization:** `apply_keylight` · `apply_warp_stabilizer`
**Typography:** `set_text_animator_range`
**Audio:** `set_audio_levels_keyframes` · `apply_audio_ducking`
**Shape Filters:** `add_shape_trim_paths` · `add_shape_repeater`
**Batch Render:** `render_queue_batch` (multi-output single render)

---

## Quick Examples

### Create an animated intro

```
Create a 1920x1080 composition called "Intro" at 30fps, 5 seconds.
Add a text layer saying "Welcome" centered on screen.
Apply a slideInUp animation with easy ease.
Add a subtle glow effect.
```

### Build a lower third

```
Create a modern lower third:
- Name: "Sarah Chen"
- Title: "Lead Designer"
- Blue primary color
- Animate in and out
- 5 second duration
```

### Add physics-based motion

```
Add a bounce expression to the position of "Logo" layer.
Set amplitude to 0.15, frequency to 4, decay to 6.
```

---

## Animation Presets

### Spring Physics (Remotion-inspired)
| Preset | Description |
|--------|-------------|
| `gentle` | Subtle, smooth animations |
| `default` | Balanced spring motion |
| `wobbly` | Playful, bouncy animations |
| `stiff` | Quick, responsive animations |
| `slow` | Heavy, deliberate motion |
| `bouncy` | High energy bounces |
| `snappy` | Instant, responsive feel |

### Motion Presets
**Fade:** `fadeIn` · `fadeOut`
**Slide:** `slideInLeft` · `slideInRight` · `slideInUp` · `slideInDown` · `slideOutLeft` · `slideOutRight` · `slideOutUp` · `slideOutDown`
**Scale:** `scaleIn` · `scaleOut` · `scaleInBounce`
**Physics:** `bounce` · `elastic` · `overshoot`
**Rotate:** `spinIn` · `spinOut`

---

## Expression Templates

| Category | Templates |
|----------|-----------|
| **Wiggle** | `wiggle` · `wiggleSmooth` · `wiggleFadeIn` · `wiggleFadeOut` |
| **Loop** | `loopCycle` · `loopPingpong` · `loopOffset` · `loopContinue` |
| **Physics** | `bounce` · `inertia` · `springy` · `overshoot` |
| **Linking** | `matchPosition` · `offsetPosition` · `followWithDelay` · `inverseRotation` |
| **Time** | `time` · `clock` · `countdown` · `frameNumber` |

---

## Effect Templates

| Category | Effects |
|----------|---------|
| **Blur** | `gaussianBlur` · `directionalBlur` · `glassBlur` |
| **Color** | `curves` · `colorBalance` · `brightnessContrast` · `vibrance` |
| **Stylistic** | `glow` · `dropShadow` · `vignette` |
| **Creative** | `cinematicLook` · `vhsRetro` · `neonGlow` · `filmGrain` · `chromaticAberration` · `duotone` |

---

## Architecture

```
ae-mcp/
├── src/                          # TypeScript source
│   ├── index.ts                  # Entry point
│   ├── stdio-server.ts           # MCP server wiring (imports TOOLS from tools/)
│   ├── tools/                    # 141 tool definitions, one file per group
│   ├── ae-integration/
│   │   ├── file-communicator.ts  # File-based IPC
│   │   └── generators/           # ES3 script generators
│   └── presets/                  # Animation, expression, effect presets
├── cep-extension/                # After Effects extension
│   ├── CSXS/manifest.xml
│   ├── jsx/host.jsx              # ExtendScript host
│   └── js/main.js                # Panel JavaScript
├── .claude/skills/               # Claude Code skills (versioned)
│   ├── ae-mcp/                   # Reference skill: property formats + AE→MOGRT bridge
│   └── ae-hub, ae-motion, …      # 12 granular TGLT skills
└── scripts/                      # Installation scripts
```

### Communication Flow

```
AI Assistant (Claude)
        ↓
   MCP Server (Node.js)
        ↓ Write JSON command
   ~/after-effects-mcp/ae-mcp-commands/
        ↓ Poll every 100ms
   CEP Extension
        ↓ Execute script
   After Effects DOM
        ↓ Write response
   *.json.response
```

---

## Troubleshooting

<details>
<summary><strong>Extension not appearing in After Effects</strong></summary>

1. Verify debug mode is enabled (the install script does this automatically)
2. Restart After Effects completely
3. Check extension location:
   - **macOS:** `~/Library/Application Support/Adobe/CEP/extensions/com.aemcp.panel`
   - **Windows:** `%APPDATA%\Adobe\CEP\extensions\com.aemcp.panel`
</details>

<details>
<summary><strong>Commands timing out</strong></summary>

1. Ensure the After Effects MCP panel is **visible** in After Effects
2. Check `~/after-effects-mcp/ae-mcp-commands/` for command files
3. Look at the panel's log for errors
</details>

<details>
<summary><strong>Script errors</strong></summary>

1. Open the ExtendScript Toolkit or console in After Effects
2. Verify composition/layer references exist
3. Check for ES3 compatibility issues (no arrow functions, template literals, etc.)
</details>

---

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## Author

**Trần Đăng Đức Tài** ([@taiducdangtran](https://github.com/taiducdangtran)) — primary author & maintainer.

This project started as a fork of [ishu86/after-effects-mcp](https://github.com/ishu86/after-effects-mcp) (~65 base tools) and has since been substantially rewritten and extended to **141 tools** through the TGLT pipeline (Phases 0–9) — including ~75 custom tools for brand-aware MOGRT, editor-grade VFX, finishing/audit, and AI-assisted workflows.

## License

[MIT](LICENSE) — Copyright © 2024 Ishant Kohar (original project) and © 2026 Trần Đăng Đức Tài (fork — substantial rewrite).

---

<p align="center">
  <sub>Built for motion designers who want to work faster with AI</sub>
</p>
