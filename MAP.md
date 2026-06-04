# AE-MCP — Bản đồ tài nguyên dự án

> **File này dành cho ai?** Dev tương lai hoặc Claude session sau muốn nhanh chóng định vị tài nguyên trong repo. Đây là **bản đồ kỹ thuật**, không phải doc hướng dẫn sử dụng (xem `README.md` cho phần đó).
>
> **Last updated:** 2026-06-04 — Phase 0–8 DONE + Phase 9 AE (140 tool live, smoke pass AE 26.2.1)

---

## 🎯 TL;DR

AE-MCP biến Adobe After Effects thành "MOGRT factory" tự động cho pipeline dựng video TGLT/Thế Giới Điện Giải. AI Claude → MCP server (Node.js) → IPC file → CEP panel (Adobe extension) → ExtendScript → After Effects DOM. **140 tool MCP** (số chuẩn lấy live qua `tools/list` / `npm run smoke` — KHÔNG dùng grep, vốn đếm dư), build từ fork [ishu86/after-effects-mcp](https://github.com/ishu86/after-effects-mcp) (~65 tool base) + **~75 tool TGLT custom** qua các phase 0–8 + Phase 9 AE (đã ship).

---

## 🗺️ Structure repo (annotated)

```
~/after-effects-mcp/
│
├── 📄 README.md ............. Doc public (10KB) — usage cho người dùng
├── 📄 RETEST.md ............. Retest protocol (12KB) — quy trình verify sau khi sửa
├── 📄 bugs.md ............... Bug log (40KB ⚠️ to) — toàn bộ bug đã phát hiện + fix
├── 📄 plans.md .............. Roadmap + Phase Dashboard (80KB ⚠️ to)
├── 📄 MAP.md ................ File này
├── 📄 package.json .......... npm config
├── 📄 tsconfig.json ......... TypeScript config
│
├── 📁 src/ .................. Source code TypeScript
│   ├── index.ts ............. Entry point (151 bytes — chỉ load stdio-server)
│   ├── stdio-server.ts ...... Server wiring (~259 dòng) — import TOOLS từ ./tools/, KHÔNG còn chứa tool
│   ├── tools/ ............... 140 định nghĩa tool, mỗi nhóm 1 file (index.ts gộp theo thứ tự, types.ts kiểu chung)
│   ├── ae-integration/
│   │   ├── file-communicator.ts ........ IPC qua file (ghi command, đọc response)
│   │   ├── scriptGenerator.ts .......... Khung tổng generator ES3 cho ExtendScript
│   │   ├── errorHandler.ts ............. Error wrapper
│   │   └── generators/ ................. ⭐ 20 file generator chia theo nhóm
│   │       ├── effectsGenerators.ts ........ (70KB) effect chính
│   │       ├── layerGenerators.ts .......... (60KB) layer ops
│   │       ├── templateCardsGenerators.ts .. (47KB) MOGRT brand-aware
│   │       ├── validationGenerators.ts ..... (42KB) MOGRT validator
│   │       ├── keyframeGenerators.ts ....... (36KB)
│   │       ├── exportGenerators.ts ......... (24KB) render + .mogrt export
│   │       ├── templateGenerators.ts ....... (23KB) lower-third / title / logo reveal v1
│   │       ├── expressionGenerators.ts ..... (20KB)
│   │       ├── trackingGenerators.ts ....... (18KB) motion track / 3D camera (Phase 7)
│   │       ├── brandGenerators.ts .......... (15KB) TGLT brand kit
│   │       └── ... (10 file khác, mỗi file <15KB)
│   ├── library/ ............. Tra cứu catalog asset
│   │   ├── brandKit.ts ...... Đọc ~/tglt-brand-kit.json
│   │   └── catalogQuery.ts .. Query /Volumes/Hi MOGRT library
│   ├── presets/ ............. Preset values (animations, effects, expressions, motion-graphics)
│   └── types/ ............... TypeScript types (aeTypes, mcpTypes, schemas — Zod schemas)
│
├── 📁 cep-extension/ ........ Adobe CEP extension (panel chạy trong AE)
│   ├── CSXS/manifest.xml .... CEP manifest (panel ID, host AE version)
│   ├── index.html ........... Panel UI shell
│   ├── jsx/host.jsx ......... ⭐ ExtendScript host — chạy trong AE DOM
│   ├── js/main.js ........... Panel JS (poll command file, call host.jsx)
│   ├── css/ ................. Panel styling
│   └── lib/ ................. CSInterface lib
│
├── 📁 ae-mcp-commands/ ...... ⚠️ Runtime IPC cache (148 file .processed, 616KB)
│                              Cần gitignore. Cleanup script chưa có.
│
├── 📁 scripts/ .............. Install scripts (CEP debug mode + extension symlink)
│   ├── install-cep.sh ....... macOS
│   └── install-cep.bat ...... Windows
│
├── 📁 docs/
│   └── plans/archive/ ....... Plan cũ đã archive (2 file)
│       ├── ae-mcp-pro-editor-plan.md
│       └── mcp-server-upgrade-phase-b-origin.md
│
├── 📁 SKILL/ ................ Claude Code skill đi kèm
│   ├── SKILL.md ............. Tên: ae-mcp — generic AE automation
│   └── examples.md
│
├── 📁 dist/ ................. Build output (TypeScript → JavaScript). Không commit code mới ở đây.
└── 📁 node_modules/ ......... npm deps
```

---

## 🔧 140 tool — phân theo phase build

| Phase | Tool count | Nhóm | Generator file chính |
|---|---:|---|---|
| **Base** (fork ishu86) | 65 | Project / Composition / Layer / Keyframe / Effect / Expression / Animation preset | `projectGenerators`, `compositionGenerators`, `layerGenerators`, `keyframeGenerators`, `effectsGenerators`, `expressionGenerators` |
| **Phase 0** Validator + EG | 3 | `validate_for_mogrt_export`, `inspect_essential_graphics_panel`, `add_property_to_essential_graphics` | `validationGenerators` |
| **Phase 1** Export pipeline | 4 | `export_as_mogrt`, `list_render_presets`, `render_composition`, `get_output_folder` | `exportGenerators` |
| **Phase 2** Asset library | 6 | `query_tglt_asset_library`, `audit_library_coverage`, `mogrtify_existing_aep` + 3 generator có điều kiện | `libraryGenerators`, `assetGenerators` |
| **Phase 2.5** Template card gap fill | 2 | `create_end_card_mogrt`, `create_logo_reveal_mogrt` | `templateCardsGenerators` |
| **Phase 2.6** Generator v2 brand-aware | 3 | `create_lower_third_v2`, `create_callout_v2`, `create_infographic_bar` | `templateCardsGenerators` |
| **Phase 3** Brand kit + Premiere-aware | 4 + 1 utility | `get_brand_kit`, `apply_brand_kit_tglt`, `set_default_font_tglt`, `match_premiere_sequence_settings` + font-probe | `brandGenerators` |
| **Phase 4** Skill integration | — | (chỉ là task skill: mở rộng `tglt-graphics-mogrt` + tạo `tglt-ae-from-idea` + update memory — KHÔNG có tool MCP mới) | — |
| **Phase 5a** Editor-grade P0 | 3 | `add_mask`, `set_track_matte`, `apply_lumetri` | `maskGenerators`, `effectsGenerators` |
| **Phase 5b** Editor-grade P1 | 5 | `apply_keylight`, `apply_warp_stabilizer`, `set_text_animator_range`, `set_audio_levels_keyframes`, `apply_audio_ducking` | `textAnimatorGenerators`, `audioGenerators`, `effectsGenerators` |
| **Phase 5c** Editor-grade P2 | 4 | `add_shape_trim_paths`, `add_shape_repeater`, `render_queue_batch`, `apply_lut` (best-effort) | `shapeFilterGenerators`, `exportGenerators` |
| **Phase 6** Motion Graphics Pro | 16 | time remap, MOGRT controls nâng cao (slider/color/checkbox/dropdown), 3D camera, dual-aspect, prproj import, replace_layer_with_comp, vietnamese font safe | `templateCardsGenerators`, `layerGenerators`, `projectGenerators` |
| **Phase 7** VFX Practical | 14 | motion tracking, particle CC PSysII, voice cleanup chain, auto color match, scopes check, text animator per character, freeze frame, speed ramp, animate along path, etc. | `trackingGenerators`, `effectsGenerators`, `audioGenerators` |
| **Phase 8** Finishing + Audit + render formats + VFX wrapper | 10 | `validationGenerators` (audit ×3), `exportGenerators` (render ×4 + send_to_ame), `effectsGenerators` (CA fill), `trackingGenerators` (mocha) |
| **Phase 9** AI Premium (lean) | 3 | `motionRecipeGenerators` (apply_motion_recipe), `subtitleGenerators` (generate_subtitles_from_transcript), `colorSuggestGenerators` (suggest_color_grade) |
| **Total** | **140** (verified live: `npm run smoke` → `tools/list`. `grep "name: '"` đếm dư =145 — đừng dùng) | | |

| Phase | Tool count | Status |
|---|---:|---|
| **Phase 8** Finishing + Audit + VFX nặng | 10/12 ship | ✅ **DONE 2026-06-04** — 2 tool Roto Brush dropped (AE 26 không add được qua script). Commits `5312cc7` + `4e2c170` |
| **Phase 9** AI Premium (lean: motion recipe / subtitles / color suggest / auto rough-cut) | 3/3 AE | 🟢 **IN PROGRESS 2026-06-04** — 3 tool AE DONE (`0b410d5`,`3b6f324`,`92e4097`). Còn 9.2 auto rough-cut = Premiere recipe. Xem [phase-9 doc](docs/phases/phase-9-ai-premium.md) |

Chi tiết từng phase: xem [`plans.md`](./plans.md) (PROGRESS DASHBOARD ở đầu file).

---

## 🔁 Communication architecture

```
┌─────────────────────────────────────────────────────────────┐
│ Claude (AI assistant)                                       │
│   ↓ MCP tool call (JSON-RPC qua stdio)                       │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ MCP Server (Node.js)                                    │ │
│ │   src/stdio-server.ts                                   │ │
│ │   ↓ Sinh ES3 script (qua src/ae-integration/generators) │ │
│ │   ↓ Ghi JSON file → ae-mcp-commands/client_X_cmd_Y.json │ │
│ └─────────────────────────────────────────────────────────┘ │
│                       ↓                                      │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ CEP Extension (chạy trong After Effects)                │ │
│ │   cep-extension/js/main.js                              │ │
│ │   ↓ Poll ae-mcp-commands/ mỗi 100ms                     │ │
│ │   ↓ Đọc command → eval qua cep-extension/jsx/host.jsx   │ │
│ │   ↓ Ghi *.json.response                                 │ │
│ │   ↓ Rename command file thành *.processed              │ │
│ └─────────────────────────────────────────────────────────┘ │
│                       ↓                                      │
│ After Effects DOM (Adobe ExtendScript ES3 engine)           │
└─────────────────────────────────────────────────────────────┘
```

**Files trong `ae-mcp-commands/`:**
- `client_X_cmd_Y.json` — command chưa xử lý
- `client_X_cmd_Y.json.processed` — đã xử lý xong (148 file legacy)
- `client_X_cmd_Y.json.response` — response từ AE

---

## 🛠️ Build & test workflow

```bash
# Sửa code TypeScript hoặc generators
npm run build              # tsc → dist/

# Reload CEP panel (BẮT BUỘC sau khi sửa host.jsx hoặc generators)
pkill -f node              # kill MCP server
# Đóng panel trong AE → mở lại Window > Extensions > AE-MCP

# Smoke test
# Hiện chưa có script tự động — gọi tool MCP qua Claude session
# Pattern: 1 phase = N tool, mỗi tool 1 smoke call live AE
```

⚠️ **Không có folder `tests/` hoặc smoke script tự động.** Smoke 50/50 trong commit `98d2b5f` (Phase 7) là gọi tool MCP thủ công qua Claude Code session.

📌 **Memory liên quan:** `~/.claude/projects/-Users-tai-ddtran-after-effects-mcp/memory/ae-mcp-reload-workflow.md` ghi rõ workflow reload mà reconnect client không đủ (Claude session sau sẽ tự load qua MEMORY.md index).

---

## 🔗 Skill integration (TGLT workflow)

AE-MCP **không phải skill độc lập**. Nó được điều phối bởi 2 skill chính trong workflow TGLT:

| Skill | Đường dẫn | Vai trò |
|---|---|---|
| `tglt-ae-from-idea` | `~/premiere-pro-mcp/.claude/skills/tglt-ae-from-idea/SKILL.md` | Nhận ý tưởng tiếng Việt → 5 câu phỏng vấn → build pipeline AE-MCP cụ thể → export `.mogrt` |
| `tglt-graphics-mogrt` | `~/premiere-pro-mcp/.claude/skills/tglt-graphics-mogrt/SKILL.md` | Đặt MOGRT (đã export từ AE) lên timeline Premiere |
| `tglt-style-tvc` | `~/premiere-pro-mcp/.claude/skills/tglt-style-tvc/SKILL.md` | Style C (TVC/branding) — "dựng đồ hoạ trong AE trước" → trỏ sang `tglt-ae-from-idea` |
| `tglt-asset-library` | `~/premiere-pro-mcp/.claude/skills/tglt-asset-library/SKILL.md` | Tra cứu catalog MOGRT sẵn có trước khi build mới |

Map đầy đủ AE ↔ Premiere ↔ Library: xem `~/premiere-pro-mcp/.claude/skills/tglt-video-editing/AE-INTEGRATION-MAP.md`.

---

## 📚 Library asset (external)

Asset thực tế lưu ở ổ ngoài `/Volumes/Hi/`:

| Path | Nội dung | Số lượng |
|---|---|---:|
| `EDITOR/After Effects/01_PROJECTS/` | AE project file (.aep) đang làm | 65 .aep |
| `EDITOR/After Effects/02_TEMPLATES/` | AE template tái dùng (ELEMENT-PACK, GRAPHIC, LOGO-ANIMATION, SLIDE-SHOW, TEXT-3D, TEXT-ANIMATION, TITLE) | 7 nhóm |
| `EDITOR/After Effects/04_ASSETS/GRAPHS/` | Đồ hoạ raw (PNG/SVG/illustration) | — |
| `EDITOR/Premiere Pro/Premiere MCP Video Editor/1- MOGRT and Library/library/` | **MOGRT catalog chính** | **393 .mogrt** |
| └─ `00_TGLT/`, `01_INTRO_OUTRO/`, `02_TITLE/`, `03_LOWER_THIRD/`, `04_CALLOUT_POPUP/`, `07_SFX/`, `08_LUT_COLOR/`, `09_LOGO_REVEAL/`, `10_INFOGRAPHIC/`, `11_MOGRT/`, `12_ELEMENT_PACK/` + `_wishlist/` | 13 danh mục đánh số | |
| `EDITOR/Premiere Pro/TÀI NGUYÊN/Sony S-Log3 to Rec.709/` + `…/library/08_LUT_COLOR/` | LUT (.cube) Sony S-Log3 → Rec.709 + Wednesday + Basematte | **210 .cube tổng** (8 unique + nhiều bản backup) |

⚠️ **Lưu ý đường dẫn:** Thư mục trên ổ là `EDITOR` (KHÔNG có `#` ở đầu) — xác minh live 2026-06-04. Bản cũ ghi `#EDITOR` là sai, từng làm `query_tglt_asset_library` không tìm thấy catalog. Code dùng path đúng ở `src/library/catalogQuery.ts`; có thể đè bằng biến môi trường `TGLT_CATALOG_PATH`.

⚠️ **Lưu ý số lượng:** `plans.md` ghi "5302 MOGRT, 1694 .aep" — số này count cả file project Premiere `.prproj`, asset raw PNG/MP4, hoặc bản backup nhiều version. Số `find` thật chỉ ra **393 .mogrt + 65 .aep**.

---

## 📋 Roadmap & known issues

- **Roadmap Phase 8+**: [`plans.md`](./plans.md) §Phase 8 (12 tool roto/CA fill/audit/Mocha wrapper) + §Phase 9 (4 AI tool: Whisper, auto-edit, AI keyframe, color suggestion)
- **Bug log**: [`bugs.md`](./bugs.md) — 40KB, log bug từ Phase 0 đến nay, kèm fix commit hash
- **Retest protocol**: [`RETEST.md`](./RETEST.md) — khi nào cần retest, list smoke call

---

## 🚨 Smell / nợ kỹ thuật đã ghi nhận

| Smell | Mức độ | Đề xuất |
|---|---|---|
| ~~`stdio-server.ts` = 134KB monolith~~ ✅ ĐÃ TÁCH (2026-06-04) | — | Done: tách thành `src/tools/` (20 file nhóm + index.ts + types.ts); `stdio-server.ts` còn ~259 dòng wiring. `tools/list` verify giống hệt 140 tool. |
| `plans.md` 80KB + `bugs.md` 40KB ở root | Cao | Tách theo phase: `docs/phases/phase-N.md` + giữ `plans.md` làm INDEX |
| `ae-mcp-commands/` 148 file legacy chưa gitignore | Trung bình | Thêm vào `.gitignore` + script cleanup |
| Không có smoke test script | Trung bình | Tạo `scripts/smoke-test.md` checklist thủ công (Phase 8 dùng) |
| `docs/` gần như rỗng (chỉ 2 file plan archived) | Thấp | Là chỗ để chuyển plans.md/bugs.md modular vào |
| Lệch số liệu library (5302 vs 393 MOGRT) trong plans.md | Thấp | Verify lại, update plans.md hoặc ghi rõ cách count |

---

## 🔑 File quan trọng cần biết khi onboard

1. **Đọc trước**: [`README.md`](./README.md) → [`plans.md`](./plans.md) (PROGRESS DASHBOARD) → file này
2. **Sửa tool**: [`src/tools/`](./src/tools/) (định nghĩa + đăng ký tool, mỗi nhóm 1 file; thêm nhóm mới thì khai báo trong `tools/index.ts`) + file generator tương ứng trong [`src/ae-integration/generators/`](./src/ae-integration/generators/)
3. **Sửa script ExtendScript chạy trong AE**: [`cep-extension/jsx/host.jsx`](./cep-extension/jsx/host.jsx)
4. **Đổi brand kit**: `~/tglt-brand-kit.json` (file ngoài repo, đọc qua `src/library/brandKit.ts`)
5. **Sau khi sửa**: `npm run build` + reload panel CEP (đóng panel trong AE rồi mở lại)
