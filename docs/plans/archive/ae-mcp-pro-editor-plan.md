# Kế hoạch: Đưa After Effects MCP lên tầm "editor chuyên nghiệp" cho user TGLT (non-editor)

> ⚠️ **SUPERSEDED — kế hoạch cũ, giữ làm provenance.** Đã bị thay thế bởi pipeline Phase 0–9 ([../../../plans.md](../../../plans.md)). Không còn là nguồn chuẩn.

## Context — Vì sao làm

Hiện tại After Effects MCP (cầu nối Claude ↔ After Effects qua MCP) đã có **102 tool** sau Phase 5c (5/2026), đủ vững cho motion graphics tầm trung + pipeline MOGRT đưa qua Premiere. Nhưng:

- **Bạn không phải editor**, muốn dựng được video chuyên nghiệp qua đối thoại đời thường — hiện skill AE chỉ có 1 file kỹ thuật `SKILL.md` viết cho người đã biết AE, đọc xong vẫn không tự làm được.
- **Phạm vi tool còn lỗ hổng cho "editor pro"**: chưa có time remap (tua nhanh/chậm clip), motion tracking (bám theo vật chuyển động), rotoscoping (cắt người khỏi nền từng frame), particle (hạt bụi/tuyết/lửa), 3D camera tracker, render preset đầy đủ (H.264, ProRes 4444, PNG sequence alpha), MOGRT control nâng cao (dropdown, color picker), color scope verification, voice cleanup chain.
- **Cầu nối AE ↔ Premiere chưa hoàn chỉnh**: Premiere có `import_ae_comps`, AE thiếu `import_premiere_sequence`; chưa có decision tree "lúc nào dùng AE, lúc nào Premiere".
- **Hệ skill TGLT (13 skill hiện có)** chỉ hub `tglt-video-editing` cho Premiere; mảng AE rời rạc (chỉ có `tglt-ae-from-idea` cho idea → MOGRT). Thiếu onboarding, công thức motion, troubleshooting, glossary tiếng Việt.

**Kết quả mong đợi sau 6–8 tuần**: Bạn nói chuyện đời thường → Claude tự gọi đúng tool → AE dựng được Style A/B/C motion graphics + VFX cơ bản + color finishing + export đa định dạng. Tổng tool đạt **~144** (102 + ~42 mới), kèm 5 skill mới và 8 file docs reference.

---

## Quy mô tổng thể

| Phase | Thời lượng | Tool mới | Skill/Docs mới | Trọng tâm |
|---|---|---|---|---|
| **Phase 6** | ~2.5 tuần | 16 | 2 skill + 3 docs | Motion graphics pro, MOGRT control nâng cao, cầu nối Premiere |
| **Phase 7** | ~2.5 tuần | 14 | 2 skill + 3 docs | VFX practical (tracking, particle, voice cleanup, color match) |
| **Phase 8** | ~2 tuần | 12 | 1 skill + 2 docs | Finishing, audit, render preset, VFX nặng (best-effort) |

Tool và skill/docs làm **song song trong từng phase** (không phải tool xong hết mới làm docs).

---

## PHASE 6 — Motion Graphics Pro + Cầu nối Premiere (~2.5 tuần)

### Tool — 16 món (đa số ES3 dễ, độ rủi ro thấp)

| # | Tool | File generator | Việc làm |
|---|---|---|---|
| 6.1 | `time_remap_layer` | effectsGenerators.ts | Bật time remap (tua nhanh/chậm/đảo clip) |
| 6.2 | `add_speed_ramp` | keyframeGenerators.ts | Đặt nhiều mốc speed ramp (gia tốc/giảm tốc clip) |
| 6.3 | `freeze_frame` | layerGenerators.ts | Đóng băng 1 khung hình trong N giây |
| 6.4 | `set_3d_layer` | layerGenerators.ts | Bật 3D + xoay X/Y/Z chuẩn |
| 6.5 | `set_camera_depth_of_field` | layerGenerators.ts | DOF camera (xoá phông nền) |
| 6.6 | `add_text_on_path` | layerGenerators.ts | Chữ chạy theo đường viền |
| 6.7 | `animate_along_path` | keyframeGenerators.ts | Cho layer đi theo bezier (rủi ro mid) |
| 6.8 | `add_mogrt_dropdown_control` | validationGenerators.ts | Thêm dropdown vào MOGRT (cho user Premiere chọn style) |
| 6.9 | `add_mogrt_slider_range` | validationGenerators.ts | Slider có min/max cho MOGRT |
| 6.10 | `add_mogrt_color_picker` | validationGenerators.ts | Color picker MOGRT |
| 6.11 | `add_mogrt_checkbox` | validationGenerators.ts | Checkbox bật/tắt trong MOGRT |
| 6.12 | `group_mogrt_properties` | validationGenerators.ts | Gom các control thành nhóm |
| 6.13 | `create_dual_aspect_mogrt` | templateCardsGenerators.ts | Tạo MOGRT 16:9 + 9:16 đồng bộ |
| 6.14 | `import_premiere_sequence` | projectGenerators.ts | Import .prproj vào AE (Premiere → AE chiều ngược) |
| 6.15 | `replace_layer_with_comp` | layerGenerators.ts | Thay layer bằng precomp (giống Edit→Replace) |
| 6.16 | `set_vietnamese_font_safe` | brandGenerators.ts | Quét text layer thiếu glyph VN, fallback Be Vietnam Pro |

### Skill + Docs Phase 6

- **Skill mới** `tglt-ae-onboarding` — "lần đầu xài AE", 7 bước onboarding flow (ping → hỏi 1 câu → wizard `tglt-ae-from-idea` → áp brand kit → build comp → validate → export). File: `/Users/tai.ddtran/.claude/skills/tglt-ae-onboarding/SKILL.md` (đồng thời copy sang premiere-pro-mcp/.claude/skills/).
- **Skill mới** `tglt-ae-to-premiere-bridge` — "đưa comp AE qua Premiere", quy trình validate → export `.mogrt` → `mcp__premiere-pro__import_mogrt`.
- **Docs** `after-effects-mcp/SKILL/references/decision-tree.md` — bảng "Khi nào AE / Premiere / cả hai" (xem mẫu §5 trong báo cáo design).
- **Docs** `after-effects-mcp/SKILL/references/glossary-vi.md` — 50 thuật ngữ AE ↔ tiếng Việt đời thường (precomp, easing, null, parent, track matte, expression, time remap, particle…).
- **Docs** `after-effects-mcp/SKILL/references/onboarding-flow.md` — 7 bước "video AE đầu tiên".
- **Mở rộng hub** `tglt-video-editing/SKILL.md` — thêm bảng "AE hay Premiere?" + bước 5b trong pipeline 8 bước (AE side production).

### Smoke test Phase 6 (E2E)
1. Comp 10s, footage 5s → `time_remap_layer` + 3 speed ramp → render H.264 → đếm frame.
2. MOGRT có đủ 4 control (dropdown/slider/color/checkbox) → export → Premiere `set_mogrt_property` đọc đủ.
3. Dual-aspect 1920×1080 + 1080×1920 cùng marker → render cả 2.
4. Import 1 `.prproj` có 1 sequence → AE thấy comp tương ứng.

---

## PHASE 7 — VFX Practical + Docs Recipe (~2.5 tuần)

### Tool — 14 món (rủi ro mid-high; tránh món AE không cho script)

| # | Tool | File | Việc làm |
|---|---|---|---|
| 7.1 | `add_motion_tracker` | trackingGenerators.ts (mới) | Setup tracker 2D (point/parallel/perspective) |
| 7.2 | `analyze_motion_track` | trackingGenerators.ts | Kích AE tracker analyze (executeCommand 2257) — **async, phải poll** |
| 7.3 | `apply_tracker_to_layer` | trackingGenerators.ts | Áp data tracker sang position/corner-pin layer khác |
| 7.4 | `add_3d_camera_tracker_effect` | trackingGenerators.ts | Add effect, để editor analyze thủ công (UI-bound, không hứa auto) |
| 7.5 | `apply_cc_particle_world` | effectsGenerators.ts | Particle bụi/tuyết/lửa/sparkle (built-in CC) |
| 7.6 | `apply_particle_systems_ii` | effectsGenerators.ts | Particle preset thứ 2 (fallback) |
| 7.7 | `apply_light_wrap` | effectsGenerators.ts | Light wrap composite (key + glow + blend tự rig) |
| 7.8 | `apply_edge_feather_advanced` | maskGenerators.ts | Feather mask theo từng đoạn |
| 7.9 | `apply_voice_cleanup_chain` | audioGenerators.ts | DeNoise → EQ → Hard Limiter (tương đương `finalize_audio_chain` Premiere) |
| 7.10 | `auto_color_match` | effectsGenerators.ts | Match màu shot-to-shot via histogram (Lumetri Match UI-only, fallback histogram sampling) |
| 7.11 | `apply_color_scopes_check` | validationGenerators.ts | Save frame PNG → phân tích histogram clipping/saturation, trả report |
| 7.12 | `apply_set_matte` | effectsGenerators.ts | Set Matte III (compositing) |
| 7.13 | `apply_color_finesse_workflow` | effectsGenerators.ts | Preset Lumetri lift/gamma/gain/sat |
| 7.14 | `text_animator_per_character` | textAnimatorGenerators.ts | Wiggle/shake per character (range selector wiggly) |

**Lưu ý rủi ro**: Tool 7.1–7.4 (tracking) là wrapper kích hoạt UI — AE không expose API analyze hoàn toàn. Tool sẽ "setup + log hướng dẫn", không hứa one-click. Tài liệu skill phải nói rõ "tới bước này bạn bấm 'Analyze' trong AE".

### Skill + Docs Phase 7

- **Skill mới** `tglt-ae-motion-recipes` — catalog 20+ công thức motion (logo bay, chữ gõ máy, callout nẩy, đếm số, particle bụi vàng, light sweep, kinetic typo…) map sang chuỗi tool MCP cụ thể. Trigger: "logo bay vào", "chữ gõ", "particle"…
- **Skill mới** `tglt-ae-troubleshoot` — 10 lỗi thường gặp + cách bạn mô tả + cách fix (xem §8 báo cáo design).
- **Docs** `after-effects-mcp/SKILL/references/motion-recipes.md` — catalog dạng "user nói gì → tool nào" cho recipe.
- **Docs** `after-effects-mcp/SKILL/references/troubleshooting-vi.md` — bảng lỗi.
- **Docs** `after-effects-mcp/SKILL/references/conversation-patterns.md` — 10 mẫu hội thoại thực (user nói X → Claude trigger skill Y → tool Z).

### Smoke test Phase 7
1. Footage có vật chuyển động → tracker setup → analyze thủ công → tool 7.3 áp position → corner pin theo dõi.
2. CC Particle World "fireworks" preset → render 3s → có pixel sáng.
3. Voice cleanup chain trên audio noisy → RMS giảm ≥6 dB.
4. Histogram check trên footage over-exposed → flag highlights clipping >2%.

---

## PHASE 8 — Finishing + Audit + VFX nặng (~2 tuần)

### Tool — 12 món (rủi ro cao; nhiều món là wrapper best-effort)

| # | Tool | File | Việc làm |
|---|---|---|---|
| 8.1 | `init_rotobrush` | trackingGenerators.ts | Add Roto Brush 2 effect — **không tự vẽ stroke được** (Adobe không expose) |
| 8.2 | `set_rotobrush_propagation` | trackingGenerators.ts | Set propagation frames + feather |
| 8.3 | `apply_content_aware_fill_workflow` | effectsGenerators.ts | Rig mask + mở panel (Generate Fill không có API) |
| 8.4 | `apply_mocha_workflow` | trackingGenerators.ts | Wrap Mocha AE (free, ship sẵn) — tracking trong UI Mocha |
| 8.5 | `audit_missing_fonts` | validationGenerators.ts | Quét `app.fonts.missingOrSubstitutedFonts` |
| 8.6 | `audit_missing_effects` | validationGenerators.ts | Walk layer.effects → flag missing |
| 8.7 | `audit_project_health` | validationGenerators.ts | Tổng hợp missing footage + fonts + effects + expr lỗi |
| 8.8 | `render_h264_advanced` | exportGenerators.ts | H.264 với bitrate target (AE OM template-based) |
| 8.9 | `render_prores_4444` | exportGenerators.ts | ProRes 422 HQ/4444 (macOS) |
| 8.10 | `render_png_sequence_alpha` | exportGenerators.ts | PNG sequence + alpha |
| 8.11 | `render_dpx_exr` | exportGenerators.ts | DPX/EXR (VFX delivery) |
| 8.12 | `send_to_ame_replace` | exportGenerators.ts | Send to AME — **macOS broken** (đã ghi bugs.md), Windows OK |

**Lưu ý**: Phase 8 chứa nhiều tool UI-bound. Tài liệu skill phải minh bạch giới hạn — KHÔNG hứa "Roto Brush full auto". Wrapper chỉ giảm bước thủ công.

### Skill + Docs Phase 8

- **Skill mới** `tglt-ae-glossary` — gọi khi bạn hỏi "precomp là gì", "easing là gì", "track matte là gì". Trả lời 1-2 câu tiếng Việt đời thường, không gọi tool.
- **Docs** `after-effects-mcp/SKILL/references/ae-to-mogrt-bridge.md` — chi tiết AE comp → validate → `.mogrt` → Premiere `import_mogrt`.
- **Docs** `after-effects-mcp/SKILL/references/non-editor-vi.md` — bản tiếng Việt đời thường cho `SKILL.md` chính.

### Smoke test Phase 8
1. Audit project có 1 missing font + 1 missing footage → report đúng cả 2.
2. Render H.264 với bitrate target → file size trong khoảng ±10%.
3. PNG sequence 24fps × 2s → đếm 48 file PNG có alpha.
4. ProRes 4444 (macOS) → mở được bằng QuickTime, có alpha.

---

## Critical files

### Tool implementation
- [src/stdio-server.ts](../../../after-effects-mcp/src/stdio-server.ts) — schema + case statement cho tool mới
- [src/ae-integration/generators/effectsGenerators.ts](../../../after-effects-mcp/src/ae-integration/generators/effectsGenerators.ts)
- [src/ae-integration/generators/exportGenerators.ts](../../../after-effects-mcp/src/ae-integration/generators/exportGenerators.ts)
- [src/ae-integration/generators/validationGenerators.ts](../../../after-effects-mcp/src/ae-integration/generators/validationGenerators.ts)
- [src/ae-integration/generators/keyframeGenerators.ts](../../../after-effects-mcp/src/ae-integration/generators/keyframeGenerators.ts)
- [src/ae-integration/generators/layerGenerators.ts](../../../after-effects-mcp/src/ae-integration/generators/layerGenerators.ts)
- [src/ae-integration/generators/helpers.ts](../../../after-effects-mcp/src/ae-integration/generators/helpers.ts)
- **Mới**: `src/ae-integration/generators/trackingGenerators.ts` (Phase 7–8)
- [cep-extension/jsx/host.jsx](../../../after-effects-mcp/cep-extension/jsx/host.jsx) — không sửa, chỉ chạy script generator gửi sang

### Skill + Docs
- [premiere-pro-mcp/.claude/skills/tglt-video-editing/SKILL.md](../../../premiere-pro-mcp/.claude/skills/tglt-video-editing/SKILL.md) — mở rộng hub
- [premiere-pro-mcp/.claude/skills/tglt-ae-from-idea/SKILL.md](../../../premiere-pro-mcp/.claude/skills/tglt-ae-from-idea/SKILL.md) — đã có, nâng cấp wizard
- **Mới**: `~/.claude/skills/tglt-ae-onboarding/SKILL.md`
- **Mới**: `~/.claude/skills/tglt-ae-motion-recipes/SKILL.md`
- **Mới**: `~/.claude/skills/tglt-ae-to-premiere-bridge/SKILL.md`
- **Mới**: `~/.claude/skills/tglt-ae-troubleshoot/SKILL.md`
- **Mới**: `~/.claude/skills/tglt-ae-glossary/SKILL.md`
- **Mới**: `after-effects-mcp/SKILL/references/` (8 file docs ở các phase)

### Sau khi xong từng phase
1. Build: `npm run build` trong `/Users/tai.ddtran/after-effects-mcp`
2. Reload: `pkill node` rồi reload AE panel (theo memory `ae-mcp-reload-workflow`)
3. Cập nhật README.md tổng số tool (102 → 118 → 132 → 144)
4. Cập nhật memory `ae-mcp-pipeline-status.md`

---

## Plugin policy (quan trọng)

KHÔNG depend Trapcode Particular / Optical Flares / Saber / Mocha Pro. Tất cả tool VFX phải fallback **built-in**:
- Particle → CC Particle World, CC Particle Systems II
- Tracking → AE Tracker (2D), Mocha AE (free, ship sẵn)
- Color match → Lumetri + histogram sampling
- Light wrap → Set Matte + Glow rig (không dùng plugin)

Lý do: TGLT không bắt mọi máy editor cài plugin trả phí. Built-in dùng được ngay sau khi cài AE.

---

## Verification — Kiểm thử end-to-end sau toàn bộ 3 phase

### Kịch bản 1 — Style C TVC (PVH workflow)
1. Bạn nói: "Làm intro 5 giây cho TVC lò nướng Fuji, logo bay vào với particle ánh kim, kết thúc bằng tagline 'Đẳng cấp nhà bếp Nhật Bản'"
2. Claude trigger `tglt-ae-onboarding` → ping AE → trigger `tglt-ae-motion-recipes` → recipe "logo reveal + particle" → tạo comp 5s → `create_logo_reveal_mogrt` + `apply_cc_particle_world` + `add_text_layer_advanced` + `apply_expression_template` (bounce) + `apply_easy_ease`
3. `validate_for_mogrt_export` → fix warning → `export_as_mogrt`
4. `mcp__premiere-pro__import_mogrt` vào sequence Premiere ở track V3, t=0

### Kịch bản 2 — Animation độc lập (xuất MP4)
1. Bạn nói: "Tạo cái video 10 giây đếm số tiền từ 0 lên 1 triệu, font đỏ TGLT, có hiệu ứng bụi vàng"
2. Claude: tạo comp 10s 1920×1080 30fps → `add_text_layer_advanced` + `apply_expression_template` (countdown) → `apply_brand_kit_tglt` → `apply_cc_particle_world` (sparkle) → `render_h264_advanced` ra MP4.

### Kịch bản 3 — VFX (best-effort)
1. Bạn nói: "Footage này có vật bay qua, tôi muốn dán logo lên vật đó"
2. Claude: `add_motion_tracker` → in hướng dẫn "bấm Analyze trong AE" → đợi user xác nhận → `apply_tracker_to_layer` → render.

### Kịch bản 4 — Color finishing
1. Bạn nói: "Cảnh quay nắng quá, cảnh khác lại tối, làm cho đều màu"
2. Claude: `apply_color_scopes_check` toàn bộ comp → `auto_color_match` shot-to-shot → `apply_lumetri` finishing → render preview.

### Kịch bản 5 — Audit pre-delivery
1. Bạn nói: "Kiểm tra project trước khi giao khách"
2. Claude: `audit_project_health` → in bảng missing fonts/effects/footage/expr lỗi → đề xuất fix.

### Định nghĩa "xong" toàn bộ kế hoạch
- 5 kịch bản trên chạy được không cần bạn biết AE.
- After Effects MCP có ~144 tool, 5 skill TGLT mới cho AE, 8 file docs reference tiếng Việt đời thường.
- README, memory `ae-mcp-pipeline-status.md` cập nhật đúng số tool.

---

## Ghi chú thực thi

- **Mỗi phase end với 1 PR** — không gộp 3 phase vào 1 PR khổng lồ. Mỗi PR có smoke test E2E riêng.
- **Skill và docs làm song song với tool** trong phase đó (không chờ tool xong hết).
- **Sau mỗi phase**, chạy 1 video demo Style C ngắn (15-30s) để bạn xem thực tế.
- **Khi có rủi ro UI-bound** (Roto Brush, tracker analyze, Send to AME macOS) — tool vẫn ship nhưng tài liệu skill ghi rõ "đến bước này bạn bấm X trong AE", không che giấu giới hạn.
- **Branch hiện tại** `fix/ae-mcp-smoke-bugs` chưa push (theo memory) — cần push trước khi bắt đầu Phase 6 để không lẫn lộn.
