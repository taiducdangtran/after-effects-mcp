# Generators — Bookmark

> Folder này chứa các file generator chia theo nhóm chức năng. Mỗi file chứa các function `generateXxx(args)` trả về string ES3 code chạy trong After Effects qua `eval()` trong `host.jsx`.
>
> **Lưu ý (Phase 9 cleanup):** 4 file lớn nhất giờ là **barrel** (chỉ re-export) — mở ra sẽ thấy code thật nằm ở file con. Xem mục [Barrel split](#-barrel-split-phase-9) bên dưới.
>
> **File này dành cho ai?** Dev mới onboard cần biết tool nào ở generator nào.

## 📂 File generator + tool exported

| File | Size | Tool nhóm | Tool tiêu biểu |
|---|---:|---|---|
| `effectsGenerators.ts` *(barrel)* | — | Effect chính | `apply_effect`, `apply_effect_template`, `apply_lumetri`, `apply_keylight`, `apply_warp_stabilizer`, `apply_lut`, `time_remap_layer`, `apply_cc_particle_world`, `apply_particle_systems_ii`, `apply_light_wrap`, `apply_set_matte`, `auto_color_match`, `apply_color_finesse_workflow` |
| `layerGenerators.ts` *(barrel)* | — | Layer ops | `add_solid/text/null/adjustment/camera/light_layer`, `modify_layer`, `precompose_layers`, `delete_layer`, `freeze_frame`, `set_3d_layer`, `set_camera_depth_of_field`, `add_text_on_path`, `replace_layer_with_comp`, `add_shape_layer` |
| `templateCardsGenerators.ts` | 47KB | MOGRT brand-aware (Phase 2.5+) | `create_lower_third_v2`, `create_callout_v2`, `create_infographic_bar`, `create_end_card_mogrt`, `create_logo_reveal_mogrt`, `create_dual_aspect_mogrt` |
| `validationGenerators.ts` *(barrel)* | — | Validator + MOGRT controls (Phase 0 + Phase 6 controls) | `validate_for_mogrt_export`, `inspect_essential_graphics_panel`, `add_property_to_essential_graphics`, `add_mogrt_dropdown/slider/color/checkbox`, `group_mogrt_properties`, `apply_color_scopes_check` |
| `keyframeGenerators.ts` | 36KB | Keyframe ops | `set_keyframe`, `set_keyframe_advanced`, `apply_easy_ease`, `set_temporal_ease`, `offset_keyframes`, `scale_keyframe_timing`, `reverse_keyframes`, `copy_keyframes`, `get_keyframes`, `add_speed_ramp`, `animate_along_path` |
| `exportGenerators.ts` *(barrel)* | — | Render + MOGRT export (Phase 1 + 5c) | `export_as_mogrt`, `render_composition`, `list_render_presets`, `get_output_folder`, `render_queue_batch` |
| `templateGenerators.ts` | 23KB | Template v1 (legacy, pre-brand) | `create_lower_third`, `create_title_card`, `create_transition`, `create_logo_reveal`, `create_text_animator` |
| `expressionGenerators.ts` | 20KB | Expression ops | `set_expression`, `get_expression`, `remove_expression`, `enable_expression`, `add_expression_control`, `apply_expression_template`, `link_properties` |
| `trackingGenerators.ts` | 18KB | Tracking + 3D camera (Phase 7) | `add_motion_tracker`, `analyze_motion_track`, `apply_tracker_to_layer`, `add_3d_camera_tracker_effect` |
| `brandGenerators.ts` | 15KB | Brand kit (Phase 3) + VN font (Phase 6) | `apply_brand_kit_tglt`, `set_default_font_tglt`, `match_premiere_sequence_settings`, `get_brand_kit`, `set_vietnamese_font_safe` |
| `compositionGenerators.ts` | — | Composition CRUD | `create_composition`, `modify_composition`, `duplicate_composition`, `delete_composition`, `list_compositions`, `get_composition_info` |
| `projectGenerators.ts` | — | Project ops | `create_project`, `open_project`, `save_project`, `close_project`, `get_project_info`, `import_premiere_sequence` (Phase 6) |
| `assetGenerators.ts` | — | Asset management | `import_footage`, `import_folder`, `replace_footage`, `organize_project_items`, `find_missing_footage`, `collect_files`, `reduce_project` |
| `markerGenerators.ts` | — | Markers + work area | `add_composition_marker`, `add_layer_marker`, `get_markers`, `delete_marker`, `set_work_area` |
| `maskGenerators.ts` | — | Mask + matte (Phase 5a + 7) | `add_mask`, `set_track_matte`, `apply_edge_feather_advanced` |
| `textAnimatorGenerators.ts` | — | Text animator (Phase 5b + 7) | `set_text_animator_range`, `text_animator_per_character` |
| `audioGenerators.ts` | — | Audio (Phase 5b + 7) | `set_audio_levels_keyframes`, `apply_audio_ducking`, `apply_voice_cleanup_chain` |
| `shapeFilterGenerators.ts` | — | Shape filters (Phase 5c) | `add_shape_trim_paths`, `add_shape_repeater` |
| `libraryGenerators.ts` | — | Library MOGRT (Phase 2) | `mogrtify_existing_aep` (cộng helper cho catalogQuery.ts) |
| `motionRecipeGenerators.ts` | — | Motion recipe (Phase 9 LEAN AE) | `apply_motion_recipe` (8 recipe: slide/pop/fade/wiggle/breathe…) |
| `subtitleGenerators.ts` | — | Subtitle (Phase 9 LEAN AE) | `generate_subtitles_from_transcript` |
| `colorSuggestGenerators.ts` | — | Color suggest (Phase 9 LEAN AE) | `suggest_color_grade` (Claude đọc frame + 8 LUT) |
| `helpers.ts` | — | Shared helpers | `wrapInUndoGroup`, `normalizeMacPath`, `aemcpEnsureFolder`, `escapeES3String`, common error wrappers |
| `scriptGenerator.ts` | — (top folder) | Khung tổng (đứng riêng) | `buildScript()` lắp generator + error handler |

## 🪓 Barrel split (Phase 9)

4 file lớn nhất được tách thành file con cho dễ bảo trì. File gốc giữ tên cũ nhưng
chỉ còn `export * from ...` → `scriptGenerator.ts` và registry **không phải đổi gì**,
public surface giữ nguyên byte-for-byte.

| Barrel | File con | Nội dung |
|---|---|---|
| `effectsGenerators.ts` | `effectsCoreGenerators.ts` | apply/modify/remove/reorder/copy/list + preset templates (8 fn) |
| | `effectsVfxGenerators.ts` | Lumetri, Keylight, Warp Stabilizer, LUT, Time Remap, Set Matte, Color Finesse, particle systems, Light Wrap, Auto Color Match, Content-Aware Fill (12 fn) |
| `layerGenerators.ts` | `layerCreateGenerators.ts` | solid/text/shape/null/adjustment/camera/light/AV/precompose (10 fn) |
| | `layerOpsGenerators.ts` | modify/delete/list/info/3D/cameraDoF/replaceWithComp/textOnPath (10 fn) |
| `validationGenerators.ts` | `validationCoreGenerators.ts` | validate_for_mogrt_export, EG panel, MOGRT controls (8 fn) |
| | `validationAuditGenerators.ts` | color_scopes_check (P7) + audit_missing_fonts/effects/health (P8) (4 fn) |
| `exportGenerators.ts` | `exportRenderGenerators.ts` | export_as_mogrt, render_composition, list_render_presets, get_output_folder, render_queue_batch (5 fn) |
| | `exportAdvancedGenerators.ts` | render_h264_advanced, render_png_sequence_alpha, render_prores, render_dpx_exr, send_to_ame (5 fn) |
| | `exportConstants.ts` | Hằng số output-folder dùng chung (DEFAULT_OUTPUT_ROOT / MOGRT / RENDER) |

> Khi thêm tool mới: viết vào file con tương ứng (không viết vào barrel), rồi thêm
> tên function vào dòng `export *` đã có sẵn nếu cần — thường không cần vì `export *`
> tự gom hết.

## 🧬 Quy tắc viết generator (đúc rút Phase 0–7)

1. **KHÔNG wrap `app.beginUndoGroup`/`endUndoGroup`** — `host.jsx` đã tự wrap group ngoài cùng. Wrap chồng = nested `endUndoGroup()` ăn return value.
2. **BẮT BUỘC** `app.beginSuppressDialogs()` + `app.endSuppressDialogs(false)` — biến warning modal thành exception bắt được, không freeze CEP bridge.
3. **Properties via matchName**, KHÔNG via display name (display name khác theo locale + AE version).
4. **Transform sub-properties phải reach qua `ADBE Transform Group`** — không auto-resolve top-level cho Null/Text/Shape layers.
5. **Effect references invalidate sau `setPropertyParameters`** — capture `effectIndex` trước, re-resolve sau (giống pattern `exportAsMotionGraphicsTemplate`).
6. **ES3 only** — không arrow function, không template literal, không `let`/`const`, không spread operator. Tham khảo `helpers.ts` có sẵn polyfill.
7. **`export` là reserved word ES3** — không dùng làm key trong object literal. Rename thành `output` hoặc `result`.
8. **Vẫn return value qua object literal cuối** — `({success: true, data: ...})`, KHÔNG có `;` trailing (bug #5 Phase 0).
9. **Section headers trong effect tree (Lumetri, Keylight) là FLAT properties**, không phải PropertyGroup. Walk top-level, track section header gặp lần cuối.
10. **AE 26 matchName có thể đổi giữa version** (vd `ADBE Text Force Alignment` → `ADBE Text Path Force Alignment` ở AE 2026). Dùng fallback chain.

## 🔗 Reference

- Bug log full: [../../../bugs.md](../../../bugs.md)
- Plan + phase log: [../../../plans.md](../../../plans.md) → [docs/phases/](../../../docs/phases/)
- Map repo tổng quan: [../../../MAP.md](../../../MAP.md)
- Smoke test checklist: [../../../scripts/smoke-test.md](../../../scripts/smoke-test.md)
- AE Scripting Guide: https://ae-scripting.docsforadobe.dev/
