# After Effects MCP — Bản đồ tài nguyên dự án

> **File này dành cho ai?** Dev tương lai hoặc Claude session sau muốn nhanh chóng định vị tài nguyên trong repo. Đây là **bản đồ kỹ thuật**, không phải doc hướng dẫn sử dụng (xem `README.md` cho phần đó).
>
> **Last updated:** 2026-06-04 — Phase 0–9 DONE (141 tool live, smoke pass AE 26.2.1). Tác giả chính: Trần Đăng Đức Tài (fork ishu86, MIT dual-copyright). Trạng thái + Backlog sống ở [`plans.md`](./plans.md).

---

## 🎯 TL;DR

After Effects MCP biến Adobe After Effects thành "MOGRT factory" tự động cho pipeline dựng video TGLT/Thế Giới Điện Giải. AI Claude → MCP server (Node.js) → IPC file → CEP panel (Adobe extension) → ExtendScript → After Effects DOM. **141 tool MCP** (số chuẩn lấy live qua `tools/list` / `npm run smoke` — KHÔNG dùng grep, vốn đếm dư), build từ fork [ishu86/after-effects-mcp](https://github.com/ishu86/after-effects-mcp) (~65 tool base) + **~75 tool TGLT custom** qua các phase 0–8 + Phase 9 AE (đã ship).

---

## 🗺️ Structure repo (annotated)

```
~/after-effects-mcp/
│
├── 📄 README.md ............. Doc public (10KB) — usage cho người dùng
├── 📄 RETEST.md ............. Retest protocol (12KB) — quy trình verify sau khi sửa
├── 📄 bugs.md ............... Bug log (~42KB) — bug #1–#11 + fix (có bảng mục lục ở đầu)
├── 📄 plans.md .............. Roadmap + Trạng thái/Backlog + Dashboard (~21KB)
├── 📄 MAP.md ................ File này
├── 📄 package.json .......... npm config
├── 📄 tsconfig.json ......... TypeScript config
│
├── 📁 src/ .................. Source code TypeScript
│   ├── index.ts ............. Entry point (151 bytes — chỉ load stdio-server)
│   ├── stdio-server.ts ...... Server wiring (~259 dòng) — import TOOLS từ ./tools/, KHÔNG còn chứa tool
│   ├── tools/ ............... 141 định nghĩa tool, mỗi nhóm 1 file (index.ts gộp theo thứ tự, types.ts kiểu chung)
│   ├── ae-integration/
│   │   ├── file-communicator.ts ........ IPC qua file (ghi command, đọc response)
│   │   ├── scriptGenerator.ts .......... Khung tổng generator ES3 cho ExtendScript
│   │   ├── errorHandler.ts ............. Error wrapper
│   │   └── generators/ ................. ⭐ 32 file generator (4 file lớn nhất đã tách barrel 2026-06-04; xem generators/README.md)
│   │       ├── effectsGenerators.ts ........ barrel → effectsCore + effectsVfx
│   │       ├── layerGenerators.ts .......... barrel → layerCreate + layerOps
│   │       ├── validationGenerators.ts ..... barrel → validationCore + validationAudit
│   │       ├── exportGenerators.ts ......... barrel → exportRender + exportAdvanced (+ exportConstants)
│   │       ├── templateCardsGenerators.ts .. MOGRT brand-aware
│   │       ├── keyframeGenerators.ts ....... keyframe ops
│   │       ├── brandGenerators.ts .......... TGLT brand kit
│   │       ├── motionRecipe/subtitle/colorSuggestGenerators.ts .. Phase 9 LEAN AE
│   │       └── ... (nhiều file khác, mỗi nhóm 1 file)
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
├── 📁 ae-mcp-commands/ ...... Runtime IPC cache (đã gitignore; cleanup: `npm run clean:queue` → scripts/clean-command-queue.sh)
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
├── 📁 .claude/skills/ ....... Claude Code skills (versioned, giống premiere-pro-mcp)
│   ├── ae-mcp/ ............. Reference skill: property formats + AE→MOGRT bridge (references/)
│   └── ae-hub, ae-motion … .. 12 skill TGLT granular (ae-* + background-removal)
│
├── 📁 dist/ ................. Build output (TypeScript → JavaScript). Không commit code mới ở đây.
└── 📁 node_modules/ ......... npm deps
```

---

## 🔧 141 tool — phân theo phase build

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
| **Total** | **141** (verified live: `npm run smoke` → `tools/list`. `grep "name: '"` đếm dư =145 — đừng dùng) | | |

| Phase | Tool count | Status |
|---|---:|---|
| **Phase 8** Finishing + Audit + VFX nặng | 10/12 ship | ✅ **DONE 2026-06-04** — 2 tool Roto Brush dropped (AE 26 không add được qua script). Commits `5312cc7` + `4e2c170` |
| **Phase 9** AI Premium (lean: motion recipe / subtitles / color suggest / auto rough-cut) | 3/3 AE | ✅ **DONE (phần AE) 2026-06-04** — 3 tool AE (`0b410d5`,`3b6f324`,`92e4097`). 9.2 auto rough-cut: 2 primitive đã ship ở premiere-pro-mcp v1.2.70, còn recipe skill + e2e (việc Premiere). Xem [phase-9 doc](docs/phases/phase-9-ai-premium.md) |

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

# Nạp dist mới (BẮT BUỘC sau khi sửa generators).
# pkill node nay BỊ HOOK CHẶN → dùng /restart Claude Code.
# Chỉ reload panel AE (Window > Extensions > After Effects MCP) khi sửa host.jsx.

# Test
npm test                   # Jest suite (registry regression guard + unit)
npm run smoke              # build + scripts/smoke-test.mjs (đếm tool chuẩn = tools/list)
```

✅ Có **Jest suite** (`npm test` — registry regression guard + unit) + **smoke script** (`npm run smoke` → `scripts/smoke-test.mjs`). Smoke live AE vẫn gọi tool MCP qua Claude Code session (checklist `scripts/smoke-test.md`).

📌 **Memory liên quan:** `~/.claude/projects/-Users-tai-ddtran-after-effects-mcp/memory/ae-mcp-reload-workflow.md` ghi rõ workflow reload mà reconnect client không đủ (Claude session sau sẽ tự load qua MEMORY.md index).

---

## 🔗 Skill integration (TGLT workflow)

AE MCP có bộ skill riêng (`ae-hub` router + 11 ae-* + `background-removal` + `ae-mcp` reference) tại `after-effects-mcp/.claude/skills/`, và phối hợp với các skill Premiere trong workflow TGLT:

| Skill | Đường dẫn (repo) | Vai trò |
|---|---|---|
| `ae-hub` / `ae-from-idea` | `after-effects-mcp/.claude/skills/` | Router AE; ý tưởng tiếng Việt → 5 câu phỏng vấn → pipeline After Effects MCP → export `.mogrt` |
| `premiere-graphics-mogrt` | `premiere-pro-mcp/.claude/skills/` | Đặt MOGRT (đã export từ AE) lên timeline Premiere |
| `premiere-style-tvc` | `premiere-pro-mcp/.claude/skills/` | Style C (TVC/branding) — "dựng đồ hoạ trong AE trước" → trỏ sang `ae-from-idea` |
| `premiere-asset-library` | `premiere-pro-mcp/.claude/skills/` | Tra cứu catalog MOGRT sẵn có trước khi build mới |

Cả 2 repo dùng chung quy ước `.claude/skills/<skill>/SKILL.md` (Claude Code project-scoped + nguồn cho `--install`).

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

- **Trạng thái + Backlog**: [`plans.md`](./plans.md) — Phase 0–9 đều DONE (141 tool). Việc kế tiếp: 9.2 auto rough-cut (việc Premiere), Roto Brush (chờ Adobe), Phase 10 (cần điền)
- **Bug log**: [`bugs.md`](./bugs.md) — 40KB, log bug từ Phase 0 đến nay, kèm fix commit hash
- **Retest protocol**: [`RETEST.md`](./RETEST.md) — khi nào cần retest, list smoke call

---

## 🚨 Smell / nợ kỹ thuật đã ghi nhận

| Smell | Mức độ | Đề xuất |
|---|---|---|
| ~~`stdio-server.ts` = 134KB monolith~~ ✅ ĐÃ TÁCH (2026-06-04) | — | Done: tách thành `src/tools/` (20 file nhóm + index.ts + types.ts); `stdio-server.ts` còn ~259 dòng wiring. `tools/list` verify giống hệt 141 tool. |
| ~~`plans.md` 80KB + `bugs.md` 40KB~~ ✅ phần lớn đã dọn | Thấp | plans.md tách phase → ~21KB + có Dashboard/Backlog; bugs.md có bảng mục lục. (Có thể tách `bugs-history.md` sau nếu muốn) |
| ~~`ae-mcp-commands/` chưa gitignore~~ ✅ ĐÃ XONG | — | Đã ignore; cleanup `npm run clean:queue` |
| ~~Không có smoke test script~~ ✅ ĐÃ XONG | — | `scripts/smoke-test.mjs` (`npm run smoke`) + Jest (`npm test`) |
| `docs/` gần như rỗng (chỉ 2 file plan archived) | Thấp | Là chỗ để chuyển plans.md/bugs.md modular vào |
| Lệch số liệu library (5302 vs 393 MOGRT) trong plans.md | Thấp | Verify lại, update plans.md hoặc ghi rõ cách count |

---

## 🔑 File quan trọng cần biết khi onboard

1. **Đọc trước**: [`README.md`](./README.md) → [`plans.md`](./plans.md) (PROGRESS DASHBOARD) → file này
2. **Sửa tool**: [`src/tools/`](./src/tools/) (định nghĩa + đăng ký tool, mỗi nhóm 1 file; thêm nhóm mới thì khai báo trong `tools/index.ts`) + file generator tương ứng trong [`src/ae-integration/generators/`](./src/ae-integration/generators/)
3. **Sửa script ExtendScript chạy trong AE**: [`cep-extension/jsx/host.jsx`](./cep-extension/jsx/host.jsx)
4. **Đổi brand kit**: `~/tglt-brand-kit.json` (file ngoài repo, đọc qua `src/library/brandKit.ts`)
5. **Sau khi sửa**: `npm run build` + reload panel CEP (đóng panel trong AE rồi mở lại)
