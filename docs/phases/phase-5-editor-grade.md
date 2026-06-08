# Phase 5 — Editor-grade core (5a + 5b + 5c)

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-23 → 2026-05-24 · Commits `1102c72`, `ab01397`+`caee42d`+`5b01604`, `58ba092`+`f05959d` · 12/12 tool verified live

**Mục tiêu:** Đóng 4 gap blocker production từ audit "đủ chưa cho editor pro" (2026-05-23). Sau Phase 5, After Effects MCP cover ~95% việc editor TGLT làm tay hằng ngày cho cả 3 style (A showcase / B presenter / C TVC).

## Bối cảnh audit

Audit 2026-05-23 cho thấy 90 tool hiện tại đã chắc tay khâu layout / keyframe / MOGRT, nhưng **4 nhóm trống** đang buộc editor mở AE thao tác tay:

1. **Masking & Track Matte** — lower-third blur viền, reveal text qua mask, vignette callout
2. **Lumetri / Color grading nâng cao** — Style B da người + Style C tông TVC thương hiệu
3. **Keying** — green screen sản phẩm Style C
4. **Text Animator + Range Selector** — stagger title, animated quote, news chyron

Cộng thêm 6 gap "vừa" (tracking/stabilize, audio, shape advanced, 3D, render batch, replace_footage_in_all_comps).

## Phase 5a — P0 (mask / track matte / Lumetri)

> Smoke verified live AE 26.2.1 2026-05-23. Commit `1102c72`. 3 bug fix giữa chừng (xem decision log).

| # | Tool | Mô tả | File | Trạng thái |
|---|---|---|---|---|
| 5a.1 | `add_mask` | Tạo mask cho layer: shape (rect/ellipse/path bezier points) + feather + mode (Add/Subtract/Intersect/...) + invert. ES3 dùng `layer.Masks.addProperty("ADBE Mask Atom")` + set `maskShape`. | `src/ae-integration/generators/maskGenerators.ts` (mới) | ✅ DONE |
| 5a.2 | `set_track_matte` | Set track matte trên layer N với layer (N-1) làm matte; type = Alpha / Alpha Inverted / Luma / Luma Inverted. | `maskGenerators.ts` | ✅ DONE |
| 5a.3 | `apply_lumetri` | Áp Lumetri Color với section: Basic (exposure/contrast/highlights/shadows/whites/blacks/saturation/temp/tint), Creative (look intensity), Curves, HSL Secondary, Vignette. 13/13 props OK. | `effectsGenerators.ts` + template mới | ✅ DONE |
| 5a.4 | ~~`apply_lut`~~ DEFERRED → 5c | ExtendScript can't `setValue(File(...))` cho effect "Apply Color LUT" property. Defer sang 5c. | — | DEFERRED |

## Phase 5b — P1 (Keylight / Warp Stabilizer / Text Animator / Audio)

> Smoke verified live AE 2026 (2026-05-24). 5/5 smoke. 3 bug fix giữa chừng đã đóng (commits `caee42d` + `5b01604`).

| # | Tool | Mô tả | File | Trạng thái |
|---|---|---|---|---|
| 5b.1 | `apply_keylight` ⚠️ (was `apply_ultra_key`) | Keylight (Foundry, matchName `Keylight 906`) chroma key. **Refactored 2026-05-24:** AE 2026 KHÔNG có Ultra Key (Premiere-only); Keylight là AE keyer chuẩn và cho matte tốt hơn cho hair/translucent. Sub-group "Screen Matte" thật ra là flat header — matte children top-level. | `effectsGenerators.ts` | ✅ VERIFIED (11/11 props: 5 top-level + 6 matte) |
| 5b.2 | `apply_warp_stabilizer` | matchName `ADBE SubspaceStabilizer` — Result, Smoothness, Method, Framing, Rolling Shutter. ASYNC — AE analyzes in background. **Fixed:** ban đầu guess `ADBE Warp Stabilizer VFX` sai; matchName thật giữ tên gốc "Subspace" từ CS5.5. | `effectsGenerators.ts` | ✅ VERIFIED (4/4 props) |
| 5b.3 | `set_text_animator_range` | Reuse-by-name or create new animator + Range Selector. Add per-character properties (opacity/position/scale/rotation/fillColor/skew/blur/tracking). autoStagger → Start keyframes 0→100 over `duration` s. | `textAnimatorGenerators.ts` (new) | ✅ VERIFIED (animator created, 2 props: opacity+position; autoStagger + range RAMP_UP + easeHigh/Low OK) |
| 5b.4 | `set_audio_levels_keyframes` | Raw dB keyframes on AV layer. Mono number or stereo [L, R]. Clamped to -96 floor. clearExisting option. | `audioGenerators.ts` (new) | ✅ VERIFIED (4 keyframes set mono + stereo split) |
| 5b.5 | `apply_audio_ducking` | Duck music layer under voice layer by writing 4-key envelope per voice region (normal→ducked→hold→normal) via voice inPoint/outPoint + rampSeconds. Defaults 0/-12/0.3s. | `audioGenerators.ts` (new) | ✅ VERIFIED (clamping to music bounds working correctly) |

**Note:** Originally planned 4 tool, shipped 5 by splitting "audio chain" into 2 atomic tools. `import_audio` SKIPPED — reuses existing `import_footage` since AE auto-detects audio extensions.

## Phase 5c — P2 (Shape filters + Render batch + LUT)

> DONE 2026-05-24, 4/4 smoke verified. Commit `58ba092` + bug-fix `f05959d` (modal-dialog leak audit).

| # | Tool | Mô tả | File | Trạng thái |
|---|---|---|---|---|
| 5c.1 | `add_shape_trim_paths` | matchName `ADBE Vector Filter - Trim` trong shape Group. Props: start/end (0..100), offset deg, trimMultipleShapes. autoStagger via animate {startTime, duration, fromEnd, toEnd}. | `shapeFilterGenerators.ts` (new) | ✅ VERIFIED (4/4 props + End:keyframed) |
| 5c.2 | `add_shape_repeater` | matchName `ADBE Vector Filter - Repeater`. Top: copies (1..50), offset, composite. Transform sub-group qua `ADBE Vector Repeater Transform`: anchor/position/scale/rotation/startOpacity/endOpacity. | `shapeFilterGenerators.ts` (new) | ✅ VERIFIED (7/7 props: 3 top + 4 transform) |
| 5c.3 | `render_queue_batch` | Multi-OM render trong 1 rq.render(). outputs[] = [{fileName, outputModule, renderSettings?}]. AE limitation: renderSettings chỉ honored từ outputs[0]. Verified 2 OM: Lossless .mov + H264 .mp4 trong 1.2s. | `exportGenerators.ts` (extended) | ✅ VERIFIED (2/2 outputs OK) |
| 5c.4 | `apply_lut` | ⚠️ BEST-EFFORT PREP only. **AE hard limit:** ExtendScript KHÔNG thể load .cube/.3dl LUT file (3 routes thử đều fail). Tool apply Lumetri/standalone effect + return manualSteps cho editor load LUT qua AE UI. | `effectsGenerators.ts` (extended) | ✅ VERIFIED (prep OK, status="manual-load-required" + manualSteps) |

## Tiêu chí xong Phase 5

- [x] **5a.1–5a.3** verified E2E trên AE 26.2.1 (2026-05-23)
- [x] **5b.1–5b.5** VERIFIED LIVE (2026-05-24): 5/5 smoke. 3 bug fix giữa chừng đã đóng.
- [x] **5a.4** apply_lut — DONE Phase 5c (commit `58ba092` + bug-fix `f05959d`)
- [x] **E2E demo** (verified 2026-05-24): `create_lower_third_v2(autoExport:false)` → `add_mask(feather:20)` → `apply_lumetri(10 props)` → `export_as_mogrt(67.9KB)` → `mcp__premiere-pro__import_mogrt` trên SANDBOX sequence Premiere 26.2.2 → clip "TGLT E2E LowerThird Final" xuất hiện đúng V5, 4.988s.
- [x] **README** cập nhật tool count 70+ → 100+ (102 chính xác)
- [x] **Skill `tglt-graphics-mogrt`** thêm "Editor-grade polish" section với 3 pattern verified live
- [x] **Skill `tglt-audio-post`** thêm "AE-side audio" section với 2 ducking pattern
- [x] Branch `fix/ae-mcp-smoke-bugs` Phase 5a-c đã push. Bug fix #10/#11 commit `f05959d`.

## Reload workflow nhắc lại (từ memory)

Sau khi sửa `generators/*.ts` hoặc `host.jsx`, bắt buộc:
1. `npm run build`
2. `pkill -f "node.*stdio-server"` (lưu ý: command thật có thể là `node /Users/.../dist/index.js` — không có "stdio-server" trong string → dùng pattern `pkill -f "after-effects-mcp/dist/index.js"`)
3. CEP panel **Reload** (không phải Reconnect — Reconnect không re-load host.jsx)
4. Smoke test 1 lệnh trước khi chạy tool mới

## Decision log Phase 5

| Date | Decision | Rationale |
|---|---|---|
| 2026-05-23 | Chọn 4 tool P0 (mask / track matte / lumetri / LUT) trước, không làm Ultra Key cùng đợt | Mask + Lumetri đụng MỌI style; Ultra Key chỉ Style C ~10% project — defer |
| 2026-05-23 | Lumetri dùng 1 tool monolithic `apply_lumetri` với param section thay vì 5 tool nhỏ | Editor AE quen thao tác Lumetri như 1 panel, không tách ra; 1 tool dễ apply preset hơn |
| 2026-05-23 | `add_mask` không expose toàn bộ bezier handles ở v1 — chỉ rect/ellipse + path points | Bezier handles UX phức tạp, defer; rect/ellipse + path points cover 90% use case |
| 2026-05-23 | Lumetri matchName: `ADBE Lumetri` (KHÔNG phải `ADBE SynthAperture`) | SynthAperture là internal name của Premiere Pro Lumetri; AE Lumetri có matchName riêng. Smoke test phát hiện qua error "Can not add a property" |
| 2026-05-23 | Lumetri property tree là FLAT — section headers ("Basic Correction", "Creative", "Vignette") là dummy property cùng cấp với "Exposure" | Đoán ban đầu là nested groups (như Premiere) đã sai. Solution: walk top-level properties, track section header gặp lần cuối, build map (section\|name) → 1-based index. AE 26.2.1 verified 79 entries. |
| 2026-05-23 | Không check `canSetValue` trước khi `setValue` cho Lumetri property | `canSetValue` false-positive trả `false` cho Lumetri controls — gọi setValue trực tiếp + try/catch ổn hơn |
| 2026-05-23 | Vignette Amount param range = `-5..+5` (không phải `-100..+100` như Premiere) | AE expose stops, Premiere expose percent |
| 2026-05-24 | Phase 5b ship 5 tool thay vì 4 — tách "audio chain" thành 2 atomic tool (levels keyframes vs. ducking envelope) | Mỗi tool một concern; ducking là pattern phổ biến nên đáng có tool riêng |
| 2026-05-24 | Bỏ `import_audio` ra khỏi Phase 5b | `import_footage` đã handle audio extensions |
| 2026-05-24 | ~~Ultra Key matchName là `ADBE Ultra2 Key`~~ → **REFACTORED to Keylight** vì AE 2026 KHÔNG có Ultra Key | Smoke test phát hiện: AE 2026 plugin folder chỉ có Keylight (Foundry); Ultra Key là Premiere-only. Keylight matchName: `Keylight 906`, display: `Keylight (1.2)`. |
| 2026-05-24 | Warp Stabilizer matchName thật là `ADBE SubspaceStabilizer`, KHÔNG phải `ADBE Warp Stabilizer VFX` | Display name "Warp Stabilizer" nhưng matchName internal giữ tên gốc "Subspace" từ khi plugin ra ở AE CS5.5. |
| 2026-05-24 | Keylight "Screen Matte" KHÔNG phải PropertyGroup (nested) mà là flat header — children top-level | Smoke 1 phát hiện. Pattern Adobe giống Lumetri Phase 5a: section headers là dummy flat properties. |
| 2026-05-24 | Phase 5c `apply_lut` không thể auto-load LUT file qua ExtendScript — refactor thành best-effort PREP tool | 3 route thử đều fail. Tool apply Lumetri/standalone effect + return manualSteps. |
| 2026-05-24 | Repeater Transform sub-group reach via matchName `ADBE Vector Repeater Transform`, KHÔNG phải name "Transform: Repeater" | Probe live: name-based lookup fail |
| 2026-05-24 | render_queue_batch: `rqi.outputModules.add()` cho output thứ 2+ | AE design: mỗi RenderQueueItem có sẵn 1 OM khi add comp; thêm OM phải gọi `outputModules.add()` |
| 2026-05-24 | Warp Stabilizer chạy ASYNC trên background thread | Tool docs đã clarify. Block waiting không khả thi vì CEP bridge sẽ timeout. |
| 2026-05-24 | Stale node MCP processes — `pkill -f "node.*stdio-server"` không match | Process command thật là `node /Users/.../dist/index.js`. Phải `pkill -f "after-effects-mcp/dist/index.js"` |
| 2026-05-24 | Text Animator: reuse-by-name pattern (animatorName trùng → modify; khác → tạo mới) | UX editor: muốn áp 1 animator với nhiều property thì gọi tool nhiều lần với cùng animatorName |
| 2026-05-24 | Audio Levels floor clamp `-96 dB` thay vì `-Infinity` | AE technically chấp nhận -Inf nhưng JS Number không round-trip qua JSON được. -96 là practical floor. |
