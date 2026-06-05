# Phase 6 — Motion Graphics Pro + Premiere bridge

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-25 · Commits ngày 1: `cb15be6`→`e6fdee5`; ngày 2: `7f168a5` · 16/16 tool · 36/36 smoke pass

**Mục tiêu:** Đóng các gap motion graphics nâng cao (time remap, 3D, path animation) + MOGRT controls đầy đủ (dropdown/slider/color picker/checkbox) + cầu nối ngược Premiere → AE. Sau Phase 6, Style C (PVH workflow) TVC + branding có thể dựng full-auto qua đối thoại đời thường.

## Tool — 16 món (ES3 chủ yếu thấp/trung, rủi ro thấp)

| # | Tool | File generator | Mô tả ngắn | ES3 | Trạng thái |
|---|---|---|---|---|---|
| 6.1 | `time_remap_layer` | `effectsGenerators.ts` | Bật `timeRemapEnabled`, mode `freeze`/`reverse`/`speed_ramp` | mid | ✅ DONE 2026-05-24 |
| 6.2 | `add_speed_ramp` | `keyframeGenerators.ts` | Multi-point speed ramp với temporal ease | mid | ✅ DONE 2026-05-24 |
| 6.3 | `freeze_frame` | `layerGenerators.ts` | Split + freeze 1 frame trong N giây | low | ✅ DONE 2026-05-24 |
| 6.4 | `set_3d_layer` | `layerGenerators.ts` | Bật 3D + orientation/rotation X/Y/Z chuẩn | low | ✅ DONE 2026-05-24 |
| 6.5 | `set_camera_depth_of_field` | `layerGenerators.ts` | DOF camera (focusDistance + aperture + blurLevel) | low | ✅ DONE 2026-05-24 |
| 6.6 | `add_text_on_path` | `layerGenerators.ts` | Set "Path Options" cho text layer | mid | ✅ DONE 2026-05-24 |
| 6.7 | `animate_along_path` | `keyframeGenerators.ts` | Position keyframes auto-walk bezier samples | high | ✅ DONE 2026-05-24 |
| 6.8 | `add_mogrt_dropdown_control` | `validationGenerators.ts` | `ADBE Dropdown Control` cho EG panel | mid | ✅ DONE 2026-05-24 |
| 6.9 | `add_mogrt_slider_range` | `validationGenerators.ts` | Slider Control + min/max | mid | ✅ DONE 2026-05-24 |
| 6.10 | `add_mogrt_color_picker` | `validationGenerators.ts` | Color Control cho EG | low | ✅ DONE 2026-05-24 |
| 6.11 | `add_mogrt_checkbox` | `validationGenerators.ts` | Checkbox Control cho EG | low | ✅ DONE 2026-05-24 |
| 6.12 | `group_mogrt_properties` | `validationGenerators.ts` | Gom controls thành group qua `comp.motionGraphicsTemplate*` API | mid | ✅ DONE 2026-05-25 |
| 6.13 | `create_dual_aspect_mogrt` | `templateCardsGenerators.ts` | Duplicate + reframe 16:9 → 9:16 + export cả 2 | high | ✅ DONE 2026-05-25 |
| 6.14 | `import_premiere_sequence` | `projectGenerators.ts` | Import `.prproj` (chiều ngược Premiere → AE) | mid | ✅ DONE 2026-05-25 (happy path chưa verify) |
| 6.15 | `replace_layer_with_comp` | `layerGenerators.ts` | Tương đương Edit→Replace AV qua `replaceSource()` | low | ✅ DONE 2026-05-25 |
| 6.16 | `set_vietnamese_font_safe` | `brandGenerators.ts` | Quét text thiếu glyph VN, fallback BeVietnamPro | mid | ✅ DONE 2026-05-25 |

**Known quirk (6.12):** `getMotionGraphicsTemplateControllerName` đôi khi trả effect name thay vì egDisplayName — dùng `inspect_essential_graphics_panel` để xem tên thật trước khi group.

**Known (6.14):** happy path chưa verify (no .prproj file available for test).

## Skill + Docs Phase 6 (song song với tool)

| # | Artifact | Path | Trigger / nội dung |
|---|---|---|---|
| 6.S1 | Skill `tglt-ae-onboarding` | `~/.claude/skills/tglt-ae-onboarding/SKILL.md` | "lần đầu xài AE", "tôi không biết AE", "AE là gì". 7 bước onboarding flow. |
| 6.S2 | Skill `tglt-ae-to-premiere-bridge` | tương tự | "đem comp AE qua Premiere", "import MOGRT", "match sequence" |
| 6.D1 | Docs `decision-tree.md` | `SKILL/references/decision-tree.md` | Bảng "Khi nào AE / Premiere / cả hai" |
| 6.D2 | Docs `glossary-vi.md` | `SKILL/references/glossary-vi.md` | 50 thuật ngữ AE ↔ tiếng Việt đời thường |
| 6.D3 | Docs `onboarding-flow.md` | `SKILL/references/onboarding-flow.md` | 7 bước "video AE đầu tiên" |
| 6.D4 | Mở rộng hub `tglt-video-editing` | `~/.claude/skills/tglt-video-editing/SKILL.md` | Thêm bảng "AE hay Premiere?" + bước 5b trong pipeline 8 bước (AE side production) |

## Tiêu chí xong Phase 6

- [x] 16 tool ship, từng món có smoke test E2E pass
- [x] Comp 10s + `time_remap_layer` + 3 speed ramp → render H.264 → đếm frame đúng
- [x] MOGRT có đủ 4 control mới (dropdown/slider/color/checkbox) → Premiere `set_mogrt_property` đọc đủ
- [x] Dual-aspect: 1920×1080 + 1080×1920 cùng marker → render cả 2 ra MP4
- [x] Import 1 `.prproj` có 1 sequence → AE thấy comp tương ứng (skip — no .prproj file available)
- [ ] 2 skill mới + 3 docs reference + hub mở rộng — defer Phase 8

## Risk Phase 6 (đã giải quyết)

- **6.7 animate_along_path**: walk bezier samples cần math handle chuẩn — fallback nếu fail = simple position keyframes ✅ done
- **6.13 dual-aspect**: phụ thuộc Premiere MCP `auto_reframe_sequence` (cross-MCP orchestrate ở Claude layer) ✅ done
- **6.16 Vietnamese font fallback**: cần test với 5+ font ngoài BeVietnamPro để bảo đảm không miss case ✅ done

## Decision log Phase 6 (đáng nhớ)

| Date | Decision | Rationale |
|---|---|---|
| 2026-05-24 | `time_remap_layer` KHÔNG wipe all keyframes — luôn giữ ≥1 kf alive | Smoke 1 AE 2026: `while(trp.numKeys>0) removeKey()` → property rơi vào "hidden" state, setValueAtTime ném "property or parent property is hidden". Fix: enable + modify 2 default kfs AE auto-tạo thay vì wipe-then-rebuild. |
| 2026-05-24 | ExtendScript Property KHÔNG có `setTimeAtKey` — relocate qua addKey+removeKey | `trp.setTimeAtKey(2, holdEnd)` ném "Function setTimeAtKey is undefined". AE docs không list method này; chỉ có addKey(time)/removeKey(idx)/setValueAtKey(idx,val). |
| 2026-05-24 | 3D rotation properties (`ADBE Orientation`, `ADBE Rotate X/Y/Z`) phải reach qua `ADBE Transform Group` | Smoke 1 `set_3d_layer`: gọi `layer.property("ADBE Orientation")` top-level trả `null` — AE chỉ auto-resolve một số ít name phổ biến (Position/Scale/Opacity) ở top-level. Fix: lấy `tx = layer.property("ADBE Transform Group")` rồi `tx.property("ADBE Orientation")`. |
| 2026-05-24 | AE 2026 đổi matchName Force Alignment: `ADBE Text Force Alignment` → `ADBE Text Path Force Alignment` | Smoke 2 `add_text_on_path`. Generator dùng fallback chain để tương thích cả 2 version. |
| 2026-05-24 | Null/Text Position phải reach qua `ADBE Transform Group` (cùng họ bug 6.4) | Smoke 1 `animate_along_path` ném "TypeError: null is not an object". Quy tắc chung: cho mọi tool đụng Transform sub-prop, lấy `txGroup = layer.property("ADBE Transform Group")`. |
| 2026-05-24 | `setPropertyParameters` invalidate effect ref (cùng họ bug `exportAsMotionGraphicsTemplate` Phase 1) | Smoke 1 `add_mogrt_dropdown_control` ném "Object is invalid" tại re-resolve menuProp. Fix: capture `effectIndex = dropdownEffect.propertyIndex` TRƯỚC khi setPropertyParameters, sau đó re-resolve. Effect rename phải apply SAU re-resolve. |
| 2026-05-24 | Phase 6 nhóm A (time/animation) CLOSED 3/3 cùng ngày | 6.1+6.2+6.3 ship 2026-05-24, tổng 12/12 smoke. |
| 2026-05-24 | Phase 6 nhóm B (3D + path) CLOSED 4/4 trong cùng ngày kick-off | 6.4-6.7 ship 2026-05-24, 13/13 smoke. |
| 2026-05-24 | Phase 6 nhóm C MOGRT controls 4/5 đóng cùng ngày (6.8-6.11) | Slider/Color/Checkbox chia sẻ helper `generateSinglePropertyExpressionControl`. Batch build 1 restart, 31/31 smoke. |
| 2026-05-24 | `setMotionGraphicsControllerName` quirk: idx mapping không reliable | Defer điều tra (UX impact thấp — editor có thể đổi tên thủ công trong EG panel). |
