# AE-MCP Build Plan — TGLT Motion Graphics Pipeline

> **Mục tiêu:** Biến AE-MCP thành "MOGRT factory" tự động cho pipeline dựng video TGLT/Thế Giới Điện Giải. AE dựng comp → export `.mogrt` → Premiere MCP import + đặt vào timeline.
>
> **Owner:** Trần Đức Tài (tranminhnhanchinh@gmail.com)
> **Started:** 2026-05-22
> **Repo:** [ishu86/after-effects-mcp](https://github.com/ishu86/after-effects-mcp) — fork local at `~/after-effects-mcp/`
> **Premiere MCP bridge:** `~/premiere-pro-mcp/` v1.2.35 (443 tools — đã có 5 MOGRT tool sẵn)
> **Asset library:** `/Volumes/Hi/#EDITOR/.../MOGRT and Library/` (5.302 MOGRT/AE-graphic, 1.694 .aep, 144.191 asset total)

---

## 📊 PROGRESS DASHBOARD

| Phase | Trạng thái | Tool đã build | Commit | Ghi chú |
|---|---|---:|---|---|
| **Phase 0** — Validator + EG foundation | ✅ **DONE** 2026-05-22 | 3/3 | `6362d2b` | All 3 tool verified E2E trên AE 26.2.1x2 |
| **Phase 1** — Core export pipeline | ✅ **DONE** 2026-05-23 | 4/4 | `c28d5b0` | All 4 verified live (AE 26.2.1x2). Lossless render 1.04MB MOV, 18 OM + 6 RS templates enumerated, MOGRT round-trip → Premiere import OK |
| **Phase 2** — Asset library integration | ✅ **DONE** 2026-05-23 | 6/6 | (folded into branch) | 3 core + 3 conditional generator. Conditional ban đầu defer (audit ≥80% mogrtOnly), nay đã build all để đạt full coverage TGLT-brand default |
| **Phase 3** — Brand kit + Premiere-aware | ✅ **DONE** 2026-05-23 | 4/4 (+1 utility) | `b88e4ed` + `90c7bc3` | brand-kit JSON at ~/tglt-brand-kit.json, 4 tool verified live; font-probe rewritten to use `app.fonts.missingOrSubstitutedFonts` after roundtrip false-positive |
| **Phase 4** — Skill TGLT integration | ✅ **DONE** 2026-05-23 | 3/3 | `a001b16` + premiere `0620a86` | Extended tglt-graphics-mogrt + tạo tglt-ae-from-idea + ae-mcp-pipeline-status memory + arithmetic typo fix from meta-test |
| **Phase 2.5** — Template card generators (fill audit gaps) | ✅ **DONE** 2026-05-23 | 2/2 | `586f823` + `8b2edc0` | `create_end_card_mogrt` + `create_logo_reveal_mogrt` — close `end_card` & `logo_reveal` gaps audit found |
| **Phase 2.6** — Generator v2 (lower_third / callout / infographic_bar) | ✅ **DONE** 2026-05-23 | 3/3 | `cb7b1ea` | `create_lower_third_v2` + `create_callout_v2` + `create_infographic_bar` — bản nâng cấp brand-aware |
| **Phase 5a** — Editor-grade P0 (mask / track matte / Lumetri) | ✅ **DONE** 2026-05-23 | 3/3 | `1102c72` | Smoke verified live AE 26.2.1: add_mask rect+ellipse+feather, set_track_matte ALPHA matte-source detect đúng, apply_lumetri 13/13 props OK. 3 bug fix giữa chừng (xem decision log) |
| **Phase 5b** — Editor-grade P1 (keylight + warp stabilizer + text animator range + audio ducking) | ✅ **DONE** 2026-05-24 | 5/5 | `ab01397` + `caee42d` + `5b01604` | Smoke verified live AE 2026 5/5. **3 bug fix giữa chừng:** (a) Ultra Key đổi → Keylight vì AE 2026 KHÔNG có Ultra Key (Premiere-only); (b) Warp Stabilizer matchName là `ADBE SubspaceStabilizer` không phải `ADBE Warp Stabilizer VFX`; (c) Keylight "Screen Matte" là flat header KHÔNG phải PropertyGroup — matte children top-level như Lumetri. Final result: 11/11 props apply OK (5 top-level + 6 matte). |
| **Phase 5c** — Editor-grade P2 (trim paths + repeater + render batch + LUT prep) | ✅ **DONE** 2026-05-24 | 4/4 | `58ba092` + bug-fix `f05959d` | Smoke verified live AE 2026 4/4. trim_paths 4/4 props + animate, repeater 7/7 props, render_queue_batch 2/2 outputs (Lossless 1.2MB + H264 13KB, 1.2s), apply_lut best-effort prep (AE hard-limit documented: ExtendScript không load được .cube LUT — manual UI step required). Post-ship audit phát hiện 2 modal-dialog leak (#10 close_project, #11 apply_lut standalone) — fix `f05959d` đóng cả 2. |
| **Phase 6** — Motion Graphics Pro + Premiere bridge (time remap, MOGRT controls nâng cao, 3D camera, dual-aspect, prproj import) | ✅ **DONE** 2026-05-25 | 16/16 | ngày 1: `cb15be6`→`e6fdee5`; ngày 2: `7f168a5` | Tools 6.1-6.16 shipped + smoke 36/36 pass. **Tất cả nhóm CLOSED.** Ngày 2 (2026-05-25) đóng: 6.12 group_mogrt_properties + 6.13 create_dual_aspect_mogrt + 6.14 import_premiere_sequence + 6.15 replace_layer_with_comp + 6.16 set_vietnamese_font_safe. Known quirk (6.12): `getMotionGraphicsTemplateControllerName` đôi khi trả effect name thay vì egDisplayName — dùng `inspect_essential_graphics_panel` để xem tên thật trước khi group. Known (6.14): happy path chưa verify (no .prproj file available for test). |
| **Phase 7** — VFX Practical + Docs Recipe (tracking, particle built-in, voice cleanup, color match, scope check) | ✅ **DONE** 2026-05-25 | 14/14 | `98d2b5f` | 14/14 smoke OK. Limits: sampleImage cần pre-render cache (7.10/7.11); tracker UI-bound (7.1-7.3); 3D Camera Tracker solve UI-only (7.4). matchName live: `ADBE 3D Tracker`, CC PSysII fallback OK. Skill+Docs deferred Phase 8. |
| **Phase 8** — Finishing + Audit + VFX nặng (roto/CA fill/Mocha wrapper, audit project health, render preset đầy đủ) | 📋 **PLANNED** | 0/12 | — | Phase rủi ro cao nhất. Skill: `tglt-ae-glossary`. Docs: ae-to-mogrt-bridge.md, non-editor-vi.md. Roto Brush stroke + Send to AME macOS = wrapper best-effort, không hứa full auto. |
| **Phase 9** — AI Premium (Whisper transcription, auto-edit, AI keyframe generator, auto color grading/LUT suggestion) | 🔮 **FUTURE** | 0/4 | — | Nguồn gốc từ `mcp-server-upgrade-plan.md` Phase C (2026-05). Spike cần thiết trước khi code — Whisper qua subprocess OK, auto-edit cần define scope rõ hơn. |
| **Tổng tool MCP (hiện tại)** | | **132** (118 + 14 P7) | ✅ Phase 7 DONE 14/14 — 50/50 smoke pass | Commit `98d2b5f` 2026-05-25 |
| **Tổng tool MCP (dự kiến sau Phase 8)** | | **~144** (118 + 14 P7 + 12 P8) | 🎯 Mục tiêu: editor professional + non-editor accessible | Target 2026-Q3 |
| **Tổng tool MCP (dự kiến sau Phase 9)** | | **~148** (+4 AI tools) | 🔮 AI premium tier — phụ thuộc spike kết quả | Target 2026-Q4 |

**Đã verify trên AE thật:** comp `Thế Giới Lọc Tổng` ở `~/Desktop/ae-mcp-test.aep` có 5 properties đã expose ra Essential Graphics panel — sẵn sàng làm test case cho Phase 1 export MOGRT.

---

## MINDSET & NOTES TRIỂN KHAI

> Đây là ghi chú "cách build" đúc rút từ Phase 0→6 — không phải doc kỹ thuật mà là hướng dẫn cho bản thân (hoặc Claude session sau) để tiếp tục cùng nhịp.

### Nguyên tắc 1 — Build lean, test live ngay, fix trước khi đi tiếp

Không build 10 tool rồi test. Pattern đúng:
```
build tool → npm run build → pkill + reload CEP → 1 smoke call → nếu fail: fix → lại
```
Mỗi bug phát hiện khi tool còn "mới" dễ fix hơn gấp 5 lần sau khi đã build thêm 3 tool khác. Phase 5b chứng minh: 3 bug fix (Ultra Key → Keylight / warp stab matchName / Keylight flat header) phát hiện ngay smoke lần 1, giải quyết cùng session không carry-over.

### Nguyên tắc 2 — Batch hợp lý: N tool cùng nhóm → 1 restart

Tool giống nhau về generator file và logic có thể build batch (6.9 + 6.10 + 6.11 — cùng `generateSinglePropertyExpressionControl` wrapper). Nhưng **không batch tool khác nhóm** vì nếu tool 2 bị lỗi, khó isolate. Rule of thumb: ≤4 tool/batch, cùng 1 file generator.

### Nguyên tắc 3 — Smoke test chọn comp thật, không tạo comp giả

Từ Phase 0 dùng comp TGLT thật (`Thế Giới Lọc Tổng`). Comp giả (640×360, 1 layer solid) ẩn bug mà comp production 1920×1080 nhiều layer mới trigger. Ví dụ: `headingMinSize=36` heuristic fail trên 4K comp có body text 48pt — phát hiện vì dùng comp 4K thật.

### Nguyên tắc 4 — Ghi DECISIONS LOG ngay khi bug xảy ra

Mỗi bug fix cần ghi: *(a) triệu chứng* → *(b) nguyên nhân thật* → *(c) fix* → *(d) cách test*. Phase 5 có 14 bug fix được log → Phase 6 không gặp lại bug tương tự nào. Phase 6 có 7 bug fix → Phase 7 sẽ tiếp tục hưởng lợi.

### Nguyên tắc 5 — Khi AE API không rõ: probe trước, assume sau

Trước Phase 5b: assume Ultra Key có trong AE → sai. Fix: probe live bằng `apply_effect` với matchName thật. Trước Phase 5c: assume Lumetri nested group → sai (flat). Fix: probe bằng `modify_effect_properties`. **Nếu không chắc matchName/property structure → viết probe script nhỏ chạy trong AE console trước khi code generator.**

### Nguyên tắc 6 — Không hứa API không có

3 lần trong Phase 5-6 tool description phải thay đổi vì AE không expose API như doc nói:
- LUT auto-load → "best-effort prep + manualSteps"
- EG panel group container → "rename prefix workaround"
- `auto_reframe_sequence` Premiere dependency → "scale proportionally, QC thủ công"

Better to ship tool có limit rõ ràng còn hơn tool hứa nhiều nhưng fail lặng.

### Nguyên tắc 7 — Velocity thực tế

| Session | Tool/ngày | Điều kiện |
|---|---|---|
| Phase 5a (ngày 1) | 3 tool | Có lesson từ Phase 0-4 làm nền |
| Phase 5b (ngày 1) | 5 tool | Batch 2 audio tool, đã hiểu pattern |
| Phase 5c (ngày 1) | 4 tool | Batch shape filter + render |
| Phase 6 ngày 1 | 11 tool | Đỉnh cao — nhóm A+B+C thông suốt |
| Phase 6 ngày 2 | 5 tool | Nhóm D, tool cao rủi ro hơn |

Khi velocity drop (< 3 tool/ngày) thường do: (1) AE API không documented → cần probe, (2) bug phức tạp cần debug nhiều lần, (3) scope creep (tool bỗng cần cross-MCP). **Không cố push thêm tool khi đang debug — fix sạch trước.**

### Mindset cho Phase 7 (VFX/Tracking)

Phase 7 rủi ro khác Phase 5-6: **nhiều tool bị giới hạn bởi AE UI** (tracker analyze, 3D camera solver, Content-Aware Fill). Strategy:

1. **UI-bound tools → wrapper + clear documentation**: đừng giả vờ tool fully-automatic khi thực ra chỉ setup. Ghi rõ "tool sets up X, editor presses Analyze in AE UI, then call apply_tracker_to_layer".
2. **Probe tracker API trước khi code**: `app.project.activeItem.layer(1).property("ADBE Tracker Group")` — check xem có accessible không trên AE 2026.
3. **Particle tools (CC Particle World, Particle Systems II)**: matchName probe cần, vì CC plugin matchName không stable qua AE version. Test với `list_effects` trước.
4. **Color scope check (7.11)**: export PNG frame → phân tích histogram ở TS layer là cách duy nhất. Chậm nhưng không có API khác. Accept ~2s/frame.

---

## TÓM TẮT EXECUTIVE — Plan đã revise sau deep research

5 finding từ deep research thay đổi plan nguyên gốc:

| # | Finding | Tác động lên plan |
|---|---|---|
| F1 | MOGRT-first là **con đường DUY NHẤT** (Adobe gỡ Title Designer từ Premiere 2024+) | Xác nhận hướng đi, không có Plan B |
| F2 | Premiere MCP đã có 5 MOGRT tool sẵn (`import_mogrt`, `set_mogrt_property`, v.v.) | **Bỏ** tool `bridge_to_premiere` — orchestration ở Claude layer là đủ |
| F3 | Library TGLT có **5.302 MOGRT/AE-graphic** sẵn | **Giảm 60-70% scope P2** — query library trước khi build mới |
| F4 | `queueInAME` broken trên macOS AE 2025 | Dùng `renderQueue.render()` native, không hứa AME bridge |
| F5 | MOGRT có 6 limitation cứng (plugin, font, expression cross-comp, v.v.) | **Thêm Phase 0:** validator pre-export bắt buộc |

→ **Plan revised: 4 phase, ~5 ngày (thay vì 7 ngày như nguyên gốc)**

---

## PHASE 0 — Validator + Foundation (1 ngày)

**Mục tiêu:** Đảm bảo MOGRT export ra không bị broken khi mở trong Premiere.

### Task

| # | Tool | Mô tả | Trạng thái | File dự kiến |
|---|---|---|---|---|
| 0.1 | `validate_for_mogrt_export` | Check 6 limitation (plugin 3rd-party, blending mode cross-layer, expression `comp()` cross-ref, font local, audio sync, Premiere version) trước khi export | `[x] DONE 2026-05-22` | `src/ae-integration/generators/validationGenerators.ts` |
| 0.2 | `inspect_essential_graphics_panel` | List properties đang exposed trong Essential Graphics panel + đề xuất thêm gì | `[x] DONE 2026-05-22` | same |
| 0.3 | `add_property_to_essential_graphics` | Expose 1 property (Source Text, color, transform, slider) ra Essential Graphics — **bắt buộc TRƯỚC khi export MOGRT** vì properties không exposed = MOGRT cứng (editor không sửa được) | `[x] DONE 2026-05-22` | same |
| 0.4 | E2E smoke test on live AE | Test 3 tool với comp `Thế Giới Lọc Tổng`: validator detect đúng font + missing EG; inspect tìm 5 properties; add_property trả full data; re-validate báo valid=true 0 warnings | `[x] DONE 2026-05-22` | manual, verified |

### Tiêu chí xong Phase 0
- [x] Validator detect đủ 6 limitation — verified trên comp test
- [x] Có thể expose Source Text + color + transform của 1 layer ra Essential Graphics — verified 5 properties exposed
- [x] Smoke test pass — comp `Thế Giới Lọc Tổng` đạt `valid: true`, 0 errors, 0 warnings

### Lessons learned (ghi lại để Phase 1+ tránh)
1. **host.jsx đã wrap `app.beginUndoGroup`/`endUndoGroup` cho mọi command.** Generator KHÔNG được wrap chồng — nested `endUndoGroup()` ở cuối ăn mất return value, eval ra undefined.
2. **AE warning dialog modal sẽ freeze CEP bridge polling thread.** MỌI generator phải bọc `app.beginSuppressDialogs()` + `app.endSuppressDialogs(false)` để biến warning thành exception bắt được, không pop modal.
3. **AE indexing 1-based cho `getMotionGraphicsTemplateControllerName(i)`.** Code defensive: thử cả 0 và 1 base, lấy base nào trả nhiều name hợp lệ hơn — survive Adobe đổi convention.
4. **Validator passes Vietnamese comp names qua bridge OK** (Unicode escaped đúng `ế` cho `ế`).

---

## PHASE 1 — Core Export Pipeline (1-1.5 ngày)

**Mục tiêu:** AE dựng xong → ra file `.mogrt` hoặc MP4 đúng chuẩn, đặt vào folder shared cho Premiere MCP đọc.

### Task

| # | Tool | Mô tả | Trạng thái | File dự kiến |
|---|---|---|---|---|
| 1.1 | `export_as_mogrt` | Gọi `comp.exportAsMotionGraphicsTemplate(overwrite, FOLDER)`. Set `comp.motionGraphicsTemplateName` để đặt tên file. Output → `~/Documents/ae-mcp-output/mogrt/`. Surface `egWarning` nếu 0 property exposed (AE từ chối export, trả false). | `[x] DONE 2026-05-22` | `src/ae-integration/generators/exportGenerators.ts` |
| 1.2 | `render_composition` | Native `renderQueue.render()` — H.264, Lossless, sequence. **KHÔNG** dùng `queueInAME` (broken macOS). Snapshot queue → set user's other items `render=false` → render ta → restore. Blocks CEP bridge synchronously. | `[x] DONE 2026-05-23` | `src/ae-integration/generators/exportGenerators.ts` |
| 1.3 | `list_render_presets` | Enumerate `rqi.templates` (RS) + `rqi.outputModule(1).templates` (OM) qua temp render-queue item, cleanup sau. | `[x] DONE 2026-05-23` | same |
| 1.4 | `get_output_folder` | Resolve `~/Documents/ae-mcp-output[/subfolder]`, tạo nếu missing, list contents. Premiere MCP đọc cùng root. | `[x] DONE 2026-05-23` | same |
| 1.5 | E2E test: AE dựng lower-third → export MOGRT → Premiere MCP `import_mogrt` → đặt vào timeline | Chứng minh pipeline end-to-end | `[x] DONE 2026-05-22` (commit c28d5b0) | manual smoke trên AE 26.2.1x2 + Premiere 26.2.2 |

### Tiêu chí xong Phase 1
- [x] 1 lệnh duy nhất từ Claude: "tạo lower-third X" → ra file `.mogrt` ở `~/Documents/ae-mcp-output/mogrt/<name>.mogrt` — ✅ verified `TGLT Lower Third.mogrt` (20701 bytes, zip hợp lệ: project.aegraphic + thumb.mp4 + definition.json + thumb.png)
- [x] Premiere MCP `import_mogrt(path)` đọc được file đó và đặt vào timeline — ✅ verified: import vào "SANDBOX - MCP Test", clip "TGLT Lower Third", `clientControls` có đúng 1 text control (Source Text) editable
- [x] Render `.mp4` / `.mov` hoạt động không qua AME — ✅ verified Lossless preset render comp 640×360/0.1s → `smoke_phase1_lossless.mov` 1.04 MB trong 215ms, status RQItemStatus.DONE. `appliedRenderSettings:"Best Settings"`, `appliedOutputModule:"Lossless"`. Invalid template name → silently skip apply, fallback về AE queue default (đúng spec).

### Lessons learned (Phase 1 — `exportAsMotionGraphicsTemplate`, verified live AE 26.2.1)
1. **Tham số path là FOLDER, KHÔNG phải file path.** AE tạo folder nếu chưa có rồi ghi `<comp.motionGraphicsTemplateName>.mogrt` vào trong. Truyền `.../foo.mogrt` → AE tạo *thư mục* `foo.mogrt` chứa `Untitled.mogrt`. Generator phải truyền folder + set `comp.motionGraphicsTemplateName` để đặt tên file.
2. **Tên file mặc định = "Untitled".** Phải set `comp.motionGraphicsTemplateName` (settable, verified) TRƯỚC export để có tên dự đoán được.
3. **Call này INVALIDATE comp reference.** AE flatten/duplicate comp nội bộ → mọi `comp.*` SAU export ném `ReferenceError: Object is invalid`. Phải capture `comp.name` + `motionGraphicsTemplateControllerCount` vào biến TRƯỚC khi gọi.
4. **comp 0 property exposed → AE trả `false` (từ chối export) khi dialog bị suppress**, để lại thư mục `.mogrt` rỗng. Generator surface `egWarning` + `success:false`.
5. **Export ghi project sidecar tạm cạnh project gốc** (`<proj>.<pid>.<n>.aep`). Nếu folder project không ghi được (vd project mở từ `/tmp` đã bị xoá) → fail. Project phải save ở folder ghi được.
6. **AE bind filename = `motionGraphicsTemplateName`** — không thể đặt filename trên đĩa khác display name trong Premiere. Tool nhận cả `fileName` + `templateName` nhưng `templateName` luôn WINS (override fileName). Doc đã clarify trong description.

### Production-flow test record (2026-05-23, AE 26.2.1x2 + Premiere 26.2.2)
Lower-third TGLT thật (1920×1080, 5s @30fps, font SVN-Gilroy + BeVietnamPro-Regular, brand color #C81030, 3 layers shape+text+text, animation slide-in, 3 EG controls):

| Stage | Output | Size | Wall time |
|---|---|---:|---:|
| validate_for_mogrt_export | 0 errors / 0 warnings / 2 info (L4 font local, L6 ver compat) | — | ~200ms |
| export_as_mogrt | `TGLT Lower Third — Chuyen Gia.mogrt` (em-dash Unicode) | 89.2 KB | ~600ms |
| render_composition Lossless | `tglt_lt_lossless.mov` | 13.68 MB | 2698ms |
| render_composition H.264 15Mbps | `tglt_lt_h264_15mbps.mp4` | 0.51 MB | 2560ms |
| import_mogrt → Premiere SANDBOX | clip "TGLT Lower Third — Chuyen Gia" | — | — |
| MOGRT clientControls inspect | 3 controls (Bar Color type=4, Subtitle type=6, Name type=6) | — | — |

Unicode em-dash + dấu tiếng Việt ("Nguyễn", "Chuyên gia", "lò nướng") round-trip qua AE→zip→Premiere import→clientControls 100% không corrupt. Render time ~2.6s cho comp 5s 1080p là acceptable. `otherQueuedRestored:0` consistently — không touch user queue.

### Pattern orchestration (không cần build tool, Claude làm)

```
User: "Thêm lower-third giới thiệu chuyên gia Nguyễn A vào timeline Premiere ở 0:15"
  ↓
Claude:
  1. ae-mcp: create_composition(...)
  2. ae-mcp: create_lower_third(...) + add_property_to_essential_graphics(text)
  3. ae-mcp: validate_for_mogrt_export() → OK
  4. ae-mcp: export_as_mogrt() → /Users/tai.ddtran/Documents/ae-mcp-output/mogrt/lt_001.mogrt
  5. premiere-pro-mcp: import_mogrt(path="...lt_001.mogrt", insertion_bin="Graphics")
  6. premiere-pro-mcp: add_to_timeline(item, track="V2", time="0:15")
  7. premiere-pro-mcp: set_mogrt_property("Source Text", "Nguyễn A — Chuyên gia lò nướng")
```

---

## PHASE 2 — Asset Library Integration (1.5 ngày)

**Mục tiêu:** Tận dụng 5.302 MOGRT + 1.694 .aep TGLT đã có. Build mới chỉ khi library không có.

### Task

| # | Tool | Mô tả | Trạng thái | File dự kiến |
|---|---|---|---|---|
| 2.1 | `query_tglt_asset_library` | Search 144k assets catalog theo category/type/keyword/owner/ext. Local — đọc `assets.json` (64MB) cache trong session. Mark `online` flag cho mỗi result (asset có thể trên volume chưa mount). Incremental scan: dừng khi đủ `limit`. | `[x] DONE 2026-05-23` | `src/library/catalogQuery.ts` |
| 2.2 | `mogrtify_existing_aep` | Open .aep external, autoExpose text Source Text + first shape fill colour, export MOGRT, close + restore prior project. Safety: refuse-on-dirty (force để override). Cùng gotchas export_as_mogrt. | `[x] DONE 2026-05-23` | `src/ae-integration/generators/libraryGenerators.ts` |
| 2.3 | `audit_library_coverage` | Audit 10 element thông dụng (lower_third, callout, infographic, transition, end_card, logo_reveal, subscribe, quote, divider, animated_bg) → ok/thin/missing per element + recommendations. Local — dùng summary.json. `mogrtOnly` option restrict count vào type=mogrt. | `[x] DONE 2026-05-23` | `src/library/catalogQuery.ts` (auditCoverage) |
| 2.4 | `create_lower_third_v2` | TGLT-branded lower-third (BG bar + name + subtitle) với slide-in animation; 3 EG (Name, Subtitle, Bar Color). One-shot build+export. | `[x] DONE 2026-05-23` | `src/ae-integration/generators/templateCardsGenerators.ts` |
| 2.5 | `create_callout_v2` | TGLT callout box + text với pop-in scale animation; 2 EG (Callout Text, Box Color). | `[x] DONE 2026-05-23` | same |
| 2.6 | `create_infographic_bar` | Animated bar chart (label + bar growing left→right + value text); 3 EG (Label, Value, Bar Color). | `[x] DONE 2026-05-23` | same |

**Audit findings (đã action):** mogrtOnly cho thấy 2 element MISSING (0 MOGRT trong category):
- `end_card` (intro_outro): 1406 file total nhưng 0 MOGRT — chủ yếu là `.aep` / `.aegraphic` / `.mp4`.
- `logo_reveal`: chỉ 13 file total, 0 MOGRT.

**Status:** ✅ ĐÃ BUILD `create_end_card_mogrt` + `create_logo_reveal_mogrt` ở Phase 2.5 (2026-05-23). Library coverage giờ 10/10 elements OK qua tools built-in. Cả 2 generator one-shot: build comp → autoExpose properties → exportAsMotionGraphicsTemplate trong 1 call.

**Phase 2.5 verified live (AE 26.2.1x2):**

| Tool | Scenario | Output | Verified |
|---|---|---|---|
| create_end_card_mogrt | defaults HD | 96.1KB | 4 EG props (Title/Subtitle/Channel/Button Color), idempotent |
| create_end_card_mogrt | 4K 6s custom text Fuji | 133.4KB | clientControls đúng, Vietnamese diacritics + em-dash giữ; Premiere SANDBOX import OK |
| create_logo_reveal_mogrt | text "LOGO" placeholder HD | 80.9KB | 1 EG prop (Brand), logoSource=text |
| create_logo_reveal_mogrt | real Fuji Smart PNG | 186.4KB | 1 EG prop, logoSource=file (imported), scale+opacity animation |

**Bug found + fixed trong build:**
12. `export` là reserved word ES3 — không dùng làm property key trong object literal. Renamed `export: exportResult` → `output: exportResult` ở cả 2 generator. SyntaxError "Illegal use of reserved word" surface ngay run đầu, fix nhanh.
13. `setTemporalEaseAtKey` cho Scale (spatial multi-dim property) — parameter array length mismatch (AE expect 3 elements khi 3D-toggle, 2 khi 2D, dynamic). Same family bug #8. **Fix:** bỏ ease block cho logo Scale, dùng linear keyframes (acceptable cho 1s reveal). Comment in-code reference bug #8.

**Lưu ý:** Tasks 2.4–2.6 KHÔNG nhất thiết phải làm. Chỉ build nếu audit 2.3 chứng minh library thiếu. Default assumption: library đủ cho ≥70% case.

### Tiêu chí xong Phase 2
- [x] Query library trả về asset đúng trong < 2s — ✅ cold load 230ms (64MB JSON), filter ~8ms, query end-to-end <300ms
- [x] Convert 1 `.aep` mẫu thành `.mogrt` thành công — ✅ verified với `/private/tmp/mogrtify-target.aep` (text+shape) → `Mogrtify Target Test.mogrt` 17321 bytes, autoExpose 2 properties, restore prior project clean
- [x] Audit report rõ ràng những gap nào còn lại trong library — ✅ default 10/10 ok, mogrtOnly 8/10 ok + 2 missing (end_card + logo_reveal) — recommendation actionable

### Lessons learned (Phase 2 — catalog + mogrtify)
1. **Catalog ở `/Volumes/Hi/.../catalog/`** (TGLT-specific). Path hardcode + env override `TGLT_CATALOG_PATH`. Schema chuẩn ở `catalog.schema.json`.
2. **64MB JSON load OK trong session.** Cold load 230ms, filter 8ms. Module-scope cache invalidate qua `mtimeMs`. Không cần ijson streaming cho size này.
3. **Online/offline asymmetry rất lớn:** trong 144k assets, chỉ ~7k online trên /Volumes/Hi. Phần lớn MOGRT trên /Volumes/TGDG* offline. → `includeOffline` default `true` + per-asset `online` flag, không hide offline matches.
4. **Incremental online scan**: walk sorted matches, check `existsSync` từng cái cho đến đủ `limit`. Tránh stat hàng nghìn entry khi category to (overlay_vfx 6494).
5. **Tool MCP architecture cho local tool**: thêm `localHandler?: (args)=>Promise<any>` vào TOOLS entry. Dispatcher check `localHandler` trước → bypass AE bridge. Generator vẫn dùng cho AE tools (Phase 0-1 + Phase 2.2).
6. **mogrtify safety**: refuse-on-dirty là RIGHT default. Người dùng có project chưa save mà tool open project khác = mất data. `force=true` opt-in để discard explicitly. Sau export: `app.project.close(DO_NOT_SAVE_CHANGES)` luôn — không bao giờ mutate file `.aep` nguồn trên đĩa.
7. **AutoExpose 2-branch (text Source Text + shape fill)** đủ cho ≥60% .aep template thông dụng. Saber Light.aep (toàn solid + PNG) miss đúng cả 2 branch → 0 expose → tool surface egCount=0 error, không silent fail.
8. **Mogrtify file lớn mất nhiều phút.** Verified live: "Minimal Titles Pack" 28MB / 1272 items → mogrtify ~4 phút. Client default timeout 90s trong file-communicator quá ngắn — cần raise cao hơn cho template package lớn. Server-side hoạt động đúng (response file vẫn được write sau khi client đã timeout). Caller nên pass timeout phù hợp với file size.
9. **Modal dialog từ external .aep có thể block CEP bridge polling.** Khi mogrtify open .aep có dependency missing (font, plugin), AE có thể pop modal mà `beginSuppressDialogs` không cover được. Triệu chứng: bridge folder có command stuck + ping timeout. Resolution: user dismiss modal trong AE GUI; tool sẽ resume bình thường (verified case "Minimal Titles Pack" — eventually no modal, just slow).

### Production-flow test record Phase 2 (2026-05-23, AE 26.2.1x2)

| Tool | Test | Kết quả |
|---|---|---|
| query_tglt_asset_library | `category=lower_third type=mogrt limit=5` | 138 totalMatches, top 5 = PVH social platform variants (Facebook/Instagram/TikTok/Twitch/Twitter Lower Third) |
| query_tglt_asset_library | `keyword=neon owner=TGLT` | 0 matches (correct — TGLT-owned không có asset "neon") |
| query_tglt_asset_library | `category=transition includeOffline=false limit=5` | 5 online trong 409 scanned (incremental dừng đúng lúc) |
| audit_library_coverage | defaults | 10/10 ok — library default cực đầy đủ |
| audit_library_coverage | mogrtOnly=true | 8/10 ok, missing: end_card (0 MOGRT trong 1406 intro_outro) + logo_reveal (0 MOGRT trong 13 total) |
| mogrtify_existing_aep | dirty project + force=false | ✅ refused đúng spec với error rõ |
| mogrtify_existing_aep | target.aep clean + autoExpose | ✅ exposed 2 props (BG Bar Fill Color + Hello Mogrtify Source Text), MOGRT 17321 bytes, prior restored clean |
| mogrtify_existing_aep | Saber Light.aep (solids only) | ✅ surface egCount=0 error đúng (không silent fail), prior vẫn restored |
| mogrtify_existing_aep + Premiere import | "Minimal Titles Pack" 28MB / 1272 items, comp idx=1 (9 layers) | ✅ ~4 phút render, MOGRT 252KB với 5 fill-color controls (font Montserrat-Bold, only ADBE Fill effect), import vào Premiere SANDBOX OK với clip name "Minimal Title 01 (TGLT)"; client timeout 180s không đủ cho file lớn (server hoạt động đúng) |

---

## PHASE 3 — Brand Kit + Premiere-aware (1 ngày)

**Mục tiêu:** AE comp tự động match brand TGLT + sequence settings của Premiere.

### Task

| # | Tool | Mô tả | Trạng thái | File dự kiến |
|---|---|---|---|---|
| 3.1 | Tạo `~/tglt-brand-kit.json` | Schema: brand, fullName, version, colors (primary/secondary/accent/white/black với hex + rgb01), fonts (heading/body/mono với postScriptName + fallback), logo (primary/white), templates (intro/outro), subBrands. Outside-repo (user-specific) — default `~/tglt-brand-kit.json`, override `TGLT_BRAND_KIT_PATH`. | `[x] DONE 2026-05-23` | `~/tglt-brand-kit.json` (user-side); loader `src/library/brandKit.ts` |
| 3.2 | `apply_brand_kit_tglt` | localHandler đọc brand-kit, build script qua `generateApplyBrandKit`, execute. Heuristic: text fontSize >= headingMinSize (default 36) → heading font; else body font. Shape: snap first fill colour của mỗi shape layer về primary. `scope: fonts \| colors \| all`. | `[x] DONE 2026-05-23` | `src/ae-integration/generators/brandGenerators.ts` |
| 3.3 | `match_premiere_sequence_settings` | Pure generator nhận width/height/frameRate/pixelAspectRatio/duration → set comp.* properties. Cross-MCP orchestration (gọi premiere-mcp lấy settings trước) là responsibility của Claude orchestrator, không bake vào tool. | `[x] DONE 2026-05-23` | same |
| 3.4 | `set_default_font_tglt` (probe) | `app.fonts.getFontsByPostScriptName(name)` + check `app.fonts.missingOrSubstitutedFonts` set. 3 outcome: `installed` / `substituted` / `not_installed`. Default probe brand-kit fonts. | `[x] DONE 2026-05-23` | same |
| 3.5 | `get_brand_kit` (utility) | Trả về full brand kit JSON cho Claude orchestrator inspect. Local — không touch AE. | `[x] DONE 2026-05-23` | same |

### Tiêu chí xong Phase 3
- [x] Tạo MOGRT mới mặc định màu/font TGLT, không cần tự nhớ tham số — ✅ `apply_brand_kit_tglt` set fonts + colors trên comp từ brand-kit; verified live: text Helvetica → SVN-Gilroy heading + BeVietnamPro-Regular body, shape fill xanh → primary red [0.784,0.063,0.188]
- [x] Comp AE auto-match Premiere sequence đang mở — ✅ `match_premiere_sequence_settings` verified live: 640×360/30fps → 1920×1080/30fps, `allMatch: true`. Orchestrator gọi `premiere-pro-mcp.get_active_sequence()` để lấy params, rồi pass vào tool.

### Lessons learned (Phase 3 — brand-kit + font probing)
1. **Font probe via TextDocument round-trip không reliable.** `doc.font = "Anything"` + setValue + read-back returns "Anything" verbatim cho random strings, nhưng silent-substitute cho display names ("Be Vietnam Pro"). False positive đáng kể trong test đầu (NonexistentFontXYZ báo available:true).
2. **Authoritative API: `app.fonts.missingOrSubstitutedFonts`** (AE 2024+). Combined với `app.fonts.getFontsByPostScriptName(name).length`:
   - length 0 → never referenced → `not_installed`
   - length > 0 && in missingOrSubstituted → AE đang fake → `substituted`
   - length > 0 && not in missingOrSubstituted → `installed`
3. **`app.fonts.allFonts` includes EVERY font ever referenced** by any open project, kể cả missing. Membership alone không đủ proof of install. Project artifact "ghost" font names tích lũy qua session.
4. **`technology` field trên FontObject không phải installed-vs-missing flag.** Distribution rộng (12412/12413/12414/12415) nhưng cả installed (BeVietnamPro 12413, SVN-Gilroy 12412) lẫn missing (NonexistentFontXYZ 12412) lẫn quái lạ (Helvetica 12413, Menlo-Regular 12413 nhưng MenloRegular 12412). Nó là format hint, không reliable cho probe.
5. **PostScript name vs display name khác nhau.** `Be Vietnam Pro` (display) vs `BeVietnamPro-Regular` (PostScript). Brand kit MUST dùng PostScript name. Plain-English name fail probe đúng.
6. **localHandler ctx pattern:** dispatcher pass `{ communicator }` qua arg thứ 2 của localHandler. Pure-local tool ignore ctx; hybrid tool (cần load config local + run JSX) gọi `ctx.communicator.executeScript(generatedScript)`. Cho phép kiến trúc sạch — generator pure, MCP wrapper logic ở stdio-server.

### Production-flow test record Phase 3 (2026-05-23, AE 26.2.1x2)

| Tool | Test | Kết quả |
|---|---|---|
| get_brand_kit | load `~/tglt-brand-kit.json` | brand=TGLT, 5 colors, 3 fonts loaded |
| set_default_font_tglt | probe 8 fonts (4 valid PostScript + 4 invalid/missing) | 4 installed, 1 substituted (MenloRegular sai PostScript), 3 not_installed. 0 false-positive. |
| match_premiere_sequence_settings | comp 640×360/30fps → 1920×1080/30fps PAR 1.0 | allMatch=true, comp.width/height/frameRate/pixelAspect đều updated |
| apply_brand_kit_tglt | comp test với Helvetica heading 56pt + Helvetica body 18pt + shape fill xanh | 3 changes: Headline font → SVN-Gilroy (size 56 >= 36), Body → BeVietnamPro-Regular, BG Bar fill → primary red. Read-back verify đúng. |

### Full integration P1+P2+P3 test (2026-05-23, AE 26.2.1x2 + Premiere 26.2.2)

End-to-end pipeline với 4K 59.94fps comp matching Premiere "Sequence dựng official":

| Stage | Action | Kết quả |
|---|---|---|
| Premiere → AE | `get_sequence_settings` (Premiere) → `match_premiere_sequence_settings` (AE) | 640×360/30 → 3840×2160/59.94, allMatch=true (epsilon-tolerant) |
| Build comp | Heading 96pt + body 48pt + shape fill xanh | 3 layers |
| Brand kit | `apply_brand_kit_tglt` scope=all | 3 changes — cả 2 text → SVN-Gilroy (vì cả 2 size>=36, note doc), shape → primary red |
| EG | Expose 3 properties (Name, Subtitle, Bar Color) | egCount=3 |
| Export | `export_as_mogrt` templateName "TGLT 4K Lower Third — Fuji" | 18KB MOGRT, Unicode em-dash filename OK |
| Render | Lossless `.mov` 4K 59.94 2s | 31.56MB, 2.7s render |
| Render | H.264 15Mbps `.mp4` 4K 59.94 2s | 54KB (comp tĩnh → nén cực chặt), 3.6s render |
| Cross-MCP | Premiere SANDBOX import | clip "TGLT 4K Lower Third — Fuji", 3 clientControls đúng (Name/Subtitle/Bar Color), Vietnamese diacritics + em-dash round-trip 100% |

**Bug found + fixed during full-integration test:**

10. **`allMatch` strict equality false-negative.** AE stores `frameRate` as float32 (`59.94` → `59.9400024414062`) and snaps `duration` to the nearest whole frame at the new rate (`2.0s @ 59.94fps` → `120 frames` → `2.002002s`). Strict `===` comparison on values the engine just rounded was misleading users. Fixed with epsilon tolerance: `fps < 0.01`, `PAR < 0.001`, `duration < (1/fps)+0.001` (one frame). Verified on HD 30fps + 4K 59.94 + vertical 9:16 4K — all `allMatch:true`.

11. **`headingMinSize=36` default không phù hợp 4K.** Calibrated for HD (1920×1080) where heading ≥36pt and body ~18pt. For 4K comps body text commonly ≥48pt, triggering the heading branch. Updated tool description to recommend raising headingMinSize (e.g. 72) for 4K. Heuristic working as designed; not a bug, but doc gap.

---

## PHASE 4 — Skill TGLT integration (0.5 ngày)

**Mục tiêu:** Tích hợp với hệ skill TGLT có sẵn, để user nói tiếng Việt thường → ra MOGRT.

### Task

| # | Tool/File | Mô tả | Trạng thái |
|---|---|---|---|
| 4.1 | Mở rộng skill `tglt-graphics-mogrt` | Thêm section "FALLBACK: Tự dựng MOGRT bằng AE-MCP khi library không có" — decision tree + 8-step build workflow + mogrtify + render + brand kit checklist + 5 pitfalls. ~100 dòng append. | `[x] DONE 2026-05-23` (file `~/premiere-pro-mcp/.claude/skills/tglt-graphics-mogrt/SKILL.md`) |
| 4.2 | Tạo skill mới `tglt-ae-from-idea` | 5 câu hỏi structured (Q1 loại đồ hoạ / Q2 format / Q3 style / Q4 duration / Q5 deliverable) → branching pipeline 8 step → MOGRT. Plus validation checklist + cleanup + 14-tool reference. | `[x] DONE 2026-05-23` (file `~/premiere-pro-mcp/.claude/skills/tglt-ae-from-idea/SKILL.md`) |
| 4.3 | Update auto-memory | Thêm entry `ae-mcp-pipeline-status.md` (type=project) + link trong MEMORY.md index. Ghi nhận P0–P3 ship trên branch `fix/ae-mcp-smoke-bugs`, 14 tool mới, file references. | `[x] DONE 2026-05-23` (user-level memory dir) |

---

## PHASE 5 — Editor-grade core (2026-05-23 → ETA 2–3 ngày)

**Mục tiêu:** Đóng 4 gap blocker production từ audit "đủ chưa cho editor pro" (2026-05-23). Sau Phase 5, AE-MCP cover ~95% việc editor TGLT làm tay hằng ngày cho cả 3 style (A showcase / B presenter / C TVC).

### Bối cảnh audit

Audit 2026-05-23 cho thấy 90 tool hiện tại đã chắc tay khâu layout / keyframe / MOGRT, nhưng **4 nhóm trống** đang buộc editor mở AE thao tác tay:

1. **Masking & Track Matte** — lower-third blur viền, reveal text qua mask, vignette callout
2. **Lumetri / Color grading nâng cao** — Style B da người + Style C tông TVC thương hiệu
3. **Keying** — green screen sản phẩm Style C
4. **Text Animator + Range Selector** — stagger title, animated quote, news chyron

Cộng thêm 6 gap "vừa" (tracking/stabilize, audio, shape advanced, 3D, render batch, replace_footage_in_all_comps).

### Phase 5a — P0 (đang triển khai)

| # | Tool | Mô tả ngắn | File dự kiến | Trạng thái |
|---|---|---|---|---|
| 5a.1 | `add_mask` | Tạo mask cho layer: shape (rect/ellipse/path bezier points) + feather + mode (Add/Subtract/Intersect/Lighten/Darken/Difference) + invert. ES3 dùng `layer.Masks.addProperty("ADBE Mask Atom")` + set `maskShape`. | `src/ae-integration/generators/maskGenerators.ts` (mới) | `[ ] WIP` |
| 5a.2 | `set_track_matte` | Set track matte trên layer N với layer (N-1) làm matte; type = Alpha / Alpha Inverted / Luma / Luma Inverted. ES3 set `layer.trackMatteType`. | `maskGenerators.ts` | `[ ] WIP` |
| 5a.3 | `apply_lumetri` | Áp ADBE SynthAperture (Lumetri Color) với section: Basic (exposure/contrast/highlights/shadows/whites/blacks/saturation/temp/tint), Creative (look intensity), Curves, HSL Secondary (key color + denoise/blur), Vignette. | mở rộng `effectsGenerators.ts` + template mới | `[ ] WIP` |
| 5a.4 | ~~`apply_lut`~~ DEFERRED → 5b | ExtendScript notoriously can't `setValue(File(...))` cho effect "Apply Color LUT" property. Defer sang 5b: thử approach Lumetri `Input LUT` slot trong Basic Correction (chưa verify). | — | `[~] DEFERRED 2026-05-23` |

### Phase 5b — P1 (CODE-COMPLETE 2026-05-24, smoke pending)

| # | Tool | Mô tả ngắn | File | Trạng thái |
|---|---|---|---|---|
| 5b.1 | `apply_keylight` ⚠️ (was `apply_ultra_key`) | Keylight (Foundry, matchName `Keylight 906`) chroma key. keyColor (Screen Colour), screenGain, screenBalance, view (FINAL_RESULT/SCREEN_MATTE/...), matte sub-group (clipBlack/clipWhite/screenShrinkGrow/screenSoftness/screenDespot...), `extras` escape hatch. **Refactored 2026-05-24:** AE 2026 KHÔNG có Ultra Key (Premiere-only); Keylight là AE keyer chuẩn và cho matte tốt hơn cho hair/translucent. Sub-group "Screen Matte" thật ra là flat header — matte children top-level via `keylight.property(name)`. | `effectsGenerators.ts` (Phase 5b section) | `[x] VERIFIED live (11/11 props: 5 top-level + 6 matte)` |
| 5b.2 | `apply_warp_stabilizer` | matchName `ADBE SubspaceStabilizer` (display "Warp Stabilizer") — result (SMOOTH_MOTION/NO_MOTION), smoothness, method (SUBSPACE_WARP/PERSPECTIVE/POSITION/POSITION_SCALE_ROTATION), borderFraming, rollingShutter. ASYNC — script returns immediately, AE analyzes in background. **Fixed 2026-05-24:** ban đầu guess `ADBE Warp Stabilizer VFX` sai; matchName thật giữ tên gốc "Subspace" từ CS5.5. | `effectsGenerators.ts` (Phase 5b section) | `[x] VERIFIED live (4/4 props: Result, Smoothness, Method, Framing)` |
| 5b.3 | `set_text_animator_range` | Reuse-by-name or create new animator + Range Selector. Add per-character properties (opacity/position/scale/rotation/fillColor/skew/blur/tracking). Range config (start/end/offset/shape/easeHigh/easeLow/basedOn/units/randomize). autoStagger → Start keyframes 0→100 over `duration` s. | `textAnimatorGenerators.ts` (new file) | `[x] VERIFIED live (animator created, 2 props: opacity+position; autoStagger + range RAMP_UP + easeHigh/Low OK)` |
| 5b.4 | `set_audio_levels_keyframes` | Raw dB keyframes on AV layer. Mono number or stereo [L, R]. Clamped to -96 floor. clearExisting option. | `audioGenerators.ts` (new file) | `[x] VERIFIED live (4 keyframes set mono + stereo split, clearExisting OK)` |
| 5b.5 | `apply_audio_ducking` | Duck music layer under voice layer by writing 4-key envelope per voice region (normal→ducked→hold→normal) via voice inPoint/outPoint + rampSeconds. Defaults 0/-12/0.3s. | `audioGenerators.ts` (new file) | `[x] VERIFIED live (clamping to music bounds working correctly)` |

**Note:** Originally planned 4 tool, shipped 5 by splitting "audio chain" into 2 atomic tools (levels keyframes vs. ducking envelope). `import_audio` SKIPPED — reuses existing `import_footage` since AE auto-detects audio extensions.

### Phase 5c — P2 (DONE 2026-05-24, 4/4 smoke verified)

| # | Tool | Mô tả ngắn | File | Trạng thái |
|---|---|---|---|---|
| 5c.1 | `add_shape_trim_paths` | matchName `ADBE Vector Filter - Trim` trong shape Group. Props: start/end (0..100), offset deg, trimMultipleShapes (SIMULTANEOUSLY/INDIVIDUALLY). autoStagger via animate {startTime, duration, fromEnd, toEnd}. | `shapeFilterGenerators.ts` (new) | `[x] VERIFIED (4/4 props + End:keyframed)` |
| 5c.2 | `add_shape_repeater` | matchName `ADBE Vector Filter - Repeater`. Top: copies (1..50), offset, composite (ABOVE/BELOW). Transform sub-group qua `ADBE Vector Repeater Transform`: anchor/position/scale/rotation/startOpacity/endOpacity. | `shapeFilterGenerators.ts` (new) | `[x] VERIFIED (7/7 props: 3 top + 4 transform)` |
| 5c.3 | `render_queue_batch` | Multi-OM render trong 1 rq.render(). outputs[] = [{fileName, outputModule, renderSettings?}]. AE limitation: renderSettings chỉ honored từ outputs[0] (rqi-level, không per-OM). Verified 2 OM: Lossless .mov + H264 .mp4 trong 1.2s. | `exportGenerators.ts` (extended) | `[x] VERIFIED (2/2 outputs OK)` |
| 5c.4 | `apply_lut` | ⚠️ BEST-EFFORT PREP only. **AE hard limit:** ExtendScript KHÔNG thể load .cube/.3dl LUT file (3 routes thử đều fail: standalone "Apply Color LUT" pop file picker — `beginSuppressDialogs` không catch; Lumetri Input LUT là popup 1D không phải File slot; Lumetri popup value=2 "Custom..." cũng pop picker). Tool apply Lumetri/standalone effect + return manualSteps cho editor load LUT qua AE UI. | `effectsGenerators.ts` (extended) | `[x] VERIFIED (prep OK, status="manual-load-required" + manualSteps)` |

### Tiêu chí xong Phase 5

- [x] **5a.1–5a.3** verified E2E trên AE 26.2.1 (2026-05-23): add_mask rect+ellipse+feather, set_track_matte ALPHA, apply_lumetri 13 prop full payload
- [x] **5b.1–5b.5** VERIFIED LIVE (2026-05-24): 5/5 smoke trên AE 2026 — keylight 11 props, warp stab 4 props (async), text animator 2 props + autoStagger + range, audio levels mono+stereo, audio ducking 4-key envelope. 3 bug fix giữa chừng đã đóng (commits `caee42d` + `5b01604`).
- [x] **5a.4** apply_lut — DONE Phase 5c (commit `58ba092` + bug-fix `f05959d` cho standalone retire)
- [x] **E2E demo** (verified 2026-05-24): `create_lower_third_v2(autoExport:false)` → `add_mask(feather:20)` → `apply_lumetri(10 props: basic+creative+vignette)` → `export_as_mogrt(67.9KB)` → `mcp__premiere-pro__import_mogrt` trên SANDBOX sequence Premiere 26.2.2 → clip "TGLT E2E LowerThird Final" xuất hiện đúng V5, 4.988s. Round-trip MOGRT valid, cleanup xong.
- [x] **README** cập nhật tool count 70+ → 100+ (102 chính xác, Phase 5c May 2026), thêm 4 section mới: MOGRT Export Pipeline, TGLT Brand-Aware Generators, Editor-Grade Effects, breakdown sub-category.
- [x] **Skill `tglt-graphics-mogrt`** thêm "Editor-grade polish" section với 3 pattern verified live (soft-edge lower-third, brand-tone color polish, track matte reveal) + 2 shape filter pattern (stroke draw-on, radial repeater) + E2E demo record. Tool count cập nhật 14 → 102.
- [x] **Skill `tglt-audio-post`** thêm "AE-side audio" section với 2 ducking pattern (`apply_audio_ducking` auto envelope, `set_audio_levels_keyframes` mono/stereo manual) + ranh giới sử dụng AE vs Premiere.
- [x] Branch `fix/ae-mcp-smoke-bugs` Phase 5a-c đã push (commits `1102c72` → `5b01604` → `58ba092`). Bug fix #10/#11 commit `f05959d` local — chờ push khi merge.

### Reload workflow nhắc lại (từ memory)

Sau khi sửa `generators/*.ts` hoặc `host.jsx`, bắt buộc:
1. `npm run build`
2. `pkill -f "node.*stdio-server"`
3. CEP panel **Reload** (không phải Reconnect — Reconnect không re-load host.jsx)
4. Smoke test 1 lệnh trước khi chạy tool mới

### Decision log Phase 5

| Date | Decision | Rationale |
|---|---|---|
| 2026-05-23 | Chọn 4 tool P0 (mask / track matte / lumetri / LUT) trước, không làm Ultra Key cùng đợt | Mask + Lumetri đụng MỌI style; Ultra Key chỉ Style C ~10% project — defer |
| 2026-05-23 | Lumetri dùng 1 tool monolithic `apply_lumetri` với param section thay vì 5 tool nhỏ | Editor AE quen thao tác Lumetri như 1 panel, không tách ra; 1 tool dễ apply preset hơn |
| 2026-05-23 | `add_mask` không expose toàn bộ bezier handles ở v1 — chỉ rect/ellipse + path points | Bezier handles UX phức tạp, defer; rect/ellipse + path points cover 90% use case lower-third/callout |
| 2026-05-23 | Lumetri matchName: `ADBE Lumetri` (KHÔNG phải `ADBE SynthAperture`) | SynthAperture là internal name của Premiere Pro Lumetri; AE Lumetri có matchName riêng. Smoke test phát hiện qua error "Can not add a property" |
| 2026-05-23 | Lumetri property tree là FLAT — section headers ("Basic Correction", "Creative", "Vignette") là dummy property cùng cấp với "Exposure"/"Contrast"/v.v. | Đoán ban đầu là nested groups (như Premiere) đã sai. Solution: walk top-level properties, track section header gặp lần cuối, build map (section\|name) → 1-based index. AE 26.2.1 verified 79 entries cho Lumetri |
| 2026-05-23 | Không check `canSetValue` trước khi `setValue` cho Lumetri property | `canSetValue` false-positive trả `false` cho Lumetri controls — gọi setValue trực tiếp + try/catch ổn hơn |
| 2026-05-23 | Vignette Amount param range = `-5..+5` (không phải `-100..+100` như Premiere) | AE expose stops, Premiere expose percent. Tool description đã clarify; param ngoài range → entry trong `errors` field |
| 2026-05-24 | Phase 5b ship 5 tool thay vì 4 — tách "audio chain" thành 2 atomic tool (levels keyframes vs. ducking envelope) | Mỗi tool một concern; ducking là pattern phổ biến nên đáng có tool riêng thay vì để user gọi 4 lần `set_audio_levels_keyframes` thủ công |
| 2026-05-24 | Bỏ `import_audio` ra khỏi Phase 5b | `import_footage` đã handle audio extensions (.wav .mp3 .aif .m4a) qua `app.project.importFile(ImportOptions)` — viết riêng tool sẽ dup hoá logic không lợi gì |
| 2026-05-24 | ~~Ultra Key matchName là `ADBE Ultra2 Key`~~ → **REFACTORED to Keylight** vì AE 2026 KHÔNG có Ultra Key | Smoke test phát hiện: AE 2026 plugin folder chỉ có Keylight (Foundry, ở `/Applications/Adobe After Effects 2026/Plug-ins/Effects/Keylight/`), không có Ultra Key plugin. Ultra Key là Premiere-only. Keylight matchName: `Keylight 906`, display: `Keylight (1.2)`. Properties: Screen Colour (RGB), Screen Gain (0..200), Screen Balance, Despill Bias, View (popup 1..11), Screen Pre-blur, group "Screen Matte" với Clip Black/White/Rollback/Screen Shrink-Grow/Softness/Despot. Trade-off: tốt hơn cho hair/translucent vs Ultra Key. |
| 2026-05-24 | Warp Stabilizer matchName thật là `ADBE SubspaceStabilizer`, KHÔNG phải `ADBE Warp Stabilizer VFX` | Display name "Warp Stabilizer" nhưng matchName internal giữ tên gốc "Subspace" từ khi plugin ra ở AE CS5.5. Verified live qua `apply_effect` resolution. Bug fix: 1 dòng đổi matchName, properties (Result/Smoothness/Method/Framing) verified set OK. |
| 2026-05-24 | Keylight "Screen Matte" KHÔNG phải PropertyGroup (nested) mà là flat header — children top-level | Smoke 1 phát hiện: gọi `keylight.property("Screen Matte").property("Clip Black")` ném "Function g_.property is undefined" → ý là "Screen Matte" trả về Property type không phải PropertyGroup. Probe `modify_effect_properties` với `{"Clip Black": 5}` ở top-level → OK. Pattern Adobe giống Lumetri Phase 5a: section headers là dummy flat properties. Fix: bỏ `setGrouped` helper, dùng `setTop` cho tất cả matte children. 11/11 props apply OK sau fix. |
| 2026-05-24 | Phase 5c `apply_lut` không thể auto-load LUT file qua ExtendScript — refactor thành best-effort PREP tool | 3 route thử đều fail: (1) standalone Apply Color LUT (`ADBE Apply Color LUT2`) pop modal FILE PICKER ở addProperty time → `beginSuppressDialogs` không catch (suppress chỉ tác động warning/info dialog, không phải file picker). (2) Lumetri "Input LUT" trong Basic Correction là popup 1D number, `setValue(File)` throw "File is not a number". (3) Set Input LUT popup value=2 ("Custom...") cũng trigger file picker. AE hang 3 lần trong smoke. Decision: refactor thành tool best-effort — apply Lumetri (default) hoặc Apply Color LUT (standalone=true, vẫn pop dialog), return manualSteps để editor load LUT qua UI. Future workaround: editor có thể export LUT thành .look preset cho Lumetri "Creative > Look" slot. |
| 2026-05-24 | Repeater Transform sub-group reach via matchName `ADBE Vector Repeater Transform`, KHÔNG phải name "Transform: Repeater" | Probe live: name-based lookup fail. AE expose transform group via matchName. Smoke 2 verified 7/7 props (3 top + 4 transform) sau khi dùng matchName. |
| 2026-05-24 | render_queue_batch: `rqi.outputModules.add()` cho output thứ 2+, output đầu tiên dùng `rqi.outputModule(1)` (auto-created) | AE design: mỗi RenderQueueItem có sẵn 1 OM khi add comp; thêm OM phải gọi `outputModules.add()`. Verified live: 2 OM batch render 1.2s, Lossless .mov + H264 .mp4 đều ghi đúng. |
| 2026-05-24 | Warp Stabilizer chạy ASYNC trên background thread sau khi addProperty | Tool docs đã clarify trong description + result.note. Editor sẽ thấy "Analyzing" banner, không phải lỗi. Block waiting không khả thi vì CEP bridge sẽ timeout. |
| 2026-05-24 | Stale node MCP processes — `pkill -f "node.*stdio-server"` không match | Process command thật là `node /Users/tai.ddtran/after-effects-mcp/dist/index.js`, không có "stdio-server" trong string. Phải `pkill -f "after-effects-mcp/dist/index.js"`. Sai pattern → smoke test chạy code cũ → false negative. |
| 2026-05-24 | Text Animator: reuse-by-name pattern (animatorName trùng → modify; khác → tạo mới) | UX editor: muốn áp 1 animator với nhiều property thì gọi tool nhiều lần với cùng animatorName; nếu auto-create luôn sẽ ngập animator. |
| 2026-05-24 | Audio Levels floor clamp `-96 dB` thay vì `-Infinity` | AE technically chấp nhận -Inf nhưng JS Number không round-trip qua JSON được. -96 là practical floor (silence audible) và an toàn. |

---

## PHASE 6 — Motion Graphics Pro + Premiere bridge (~2.5 tuần, ETA 2026-05-25 → 2026-06-12)

**Mục tiêu:** Đóng các gap motion graphics nâng cao (time remap, 3D, path animation) + MOGRT controls đầy đủ (dropdown/slider/color picker/checkbox) + cầu nối ngược Premiere → AE. Sau Phase 6, Style C (PVH workflow) TVC + branding có thể dựng full-auto qua đối thoại đời thường.

### Tool — 16 món (ES3 chủ yếu thấp/trung, rủi ro thấp)

| # | Tool | File generator | Mô tả ngắn | ES3 | Trạng thái |
|---|---|---|---|---|---|
| 6.1 | `time_remap_layer` | `effectsGenerators.ts` | Bật `timeRemapEnabled`, mode `freeze`/`reverse`/`speed_ramp` | mid | `[x] DONE 2026-05-24` |
| 6.2 | `add_speed_ramp` | `keyframeGenerators.ts` | Multi-point speed ramp với temporal ease | mid | `[x] DONE 2026-05-24` |
| 6.3 | `freeze_frame` | `layerGenerators.ts` | Split + freeze 1 frame trong N giây | low | `[x] DONE 2026-05-24` |
| 6.4 | `set_3d_layer` | `layerGenerators.ts` | Bật 3D + orientation/rotation X/Y/Z chuẩn | low | `[x] DONE 2026-05-24` |
| 6.5 | `set_camera_depth_of_field` | `layerGenerators.ts` | DOF camera (focusDistance + aperture + blurLevel) | low | `[x] DONE 2026-05-24` |
| 6.6 | `add_text_on_path` | `layerGenerators.ts` | Set "Path Options" cho text layer | mid | `[x] DONE 2026-05-24` |
| 6.7 | `animate_along_path` | `keyframeGenerators.ts` | Position keyframes auto-walk bezier samples | high | `[x] DONE 2026-05-24` |
| 6.8 | `add_mogrt_dropdown_control` | `validationGenerators.ts` | `ADBE Dropdown Control` cho EG panel | mid | `[x] DONE 2026-05-24` |
| 6.9 | `add_mogrt_slider_range` | `validationGenerators.ts` | Slider Control + min/max | mid | `[x] DONE 2026-05-24` |
| 6.10 | `add_mogrt_color_picker` | `validationGenerators.ts` | Color Control cho EG | low | `[x] DONE 2026-05-24` |
| 6.11 | `add_mogrt_checkbox` | `validationGenerators.ts` | Checkbox Control cho EG | low | `[x] DONE 2026-05-24` |
| 6.12 | `group_mogrt_properties` | `validationGenerators.ts` | Gom controls thành group qua `comp.motionGraphicsTemplate*` API | mid | `[ ] WIP` |
| 6.13 | `create_dual_aspect_mogrt` | `templateCardsGenerators.ts` | Duplicate + reframe 16:9 → 9:16 + export cả 2 | high | `[ ] WIP` |
| 6.14 | `import_premiere_sequence` | `projectGenerators.ts` | Import `.prproj` (chiều ngược Premiere → AE) | mid | `[ ] WIP` |
| 6.15 | `replace_layer_with_comp` | `layerGenerators.ts` | Tương đương Edit→Replace AV qua `replaceSource()` | low | `[ ] WIP` |
| 6.16 | `set_vietnamese_font_safe` | `brandGenerators.ts` | Quét text thiếu glyph VN, fallback BeVietnamPro | mid | `[ ] WIP` |

### Skill + Docs Phase 6 (song song với tool)

| # | Artifact | Path | Trigger / nội dung |
|---|---|---|---|
| 6.S1 | Skill `tglt-ae-onboarding` | `~/.claude/skills/tglt-ae-onboarding/SKILL.md` (+ copy sang `premiere-pro-mcp/.claude/skills/`) | "lần đầu xài AE", "tôi không biết AE", "AE là gì". 7 bước onboarding flow: ping → 1 câu hỏi → wizard `tglt-ae-from-idea` → áp brand kit → build comp → validate → export |
| 6.S2 | Skill `tglt-ae-to-premiere-bridge` | tương tự | "đem comp AE qua Premiere", "import MOGRT", "match sequence" — validate → export `.mogrt` → `mcp__premiere-pro__import_mogrt` |
| 6.D1 | Docs `decision-tree.md` | `SKILL/references/decision-tree.md` | Bảng "Khi nào AE / Premiere / cả hai" — mặc định Premiere, chỉ vào AE khi cần motion phức tạp |
| 6.D2 | Docs `glossary-vi.md` | `SKILL/references/glossary-vi.md` | 50 thuật ngữ AE ↔ tiếng Việt đời thường (precomp, easing, null, parent, track matte, expression, time remap, particle…) |
| 6.D3 | Docs `onboarding-flow.md` | `SKILL/references/onboarding-flow.md` | 7 bước "video AE đầu tiên" |
| 6.D4 | Mở rộng hub `tglt-video-editing` | `~/.claude/skills/tglt-video-editing/SKILL.md` | Thêm bảng "AE hay Premiere?" + bước 5b trong pipeline 8 bước (AE side production) |

### Tiêu chí xong Phase 6

- [ ] 16 tool ship, từng món có smoke test E2E pass
- [ ] Comp 10s + `time_remap_layer` + 3 speed ramp → render H.264 → đếm frame đúng
- [ ] MOGRT có đủ 4 control mới (dropdown/slider/color/checkbox) → Premiere `set_mogrt_property` đọc đủ
- [ ] Dual-aspect: 1920×1080 + 1080×1920 cùng marker → render cả 2 ra MP4
- [ ] Import 1 `.prproj` có 1 sequence → AE thấy comp tương ứng
- [ ] 2 skill mới + 3 docs reference + hub mở rộng — verified bằng câu nói thật của user non-editor

### Risk Phase 6

- **6.7 animate_along_path**: walk bezier samples cần math handle chuẩn — fallback nếu fail = simple position keyframes
- **6.13 dual-aspect**: phụ thuộc Premiere MCP `auto_reframe_sequence` (cross-MCP orchestrate ở Claude layer)
- **6.16 Vietnamese font fallback**: cần test với 5+ font ngoài BeVietnamPro để bảo đảm không miss case

---

## PHASE 7 — VFX Practical + Docs Recipe (~2.5 tuần, ETA 2026-06-13 → 2026-07-03)

**Mục tiêu:** Mang VFX practical (tracking 2D, particle built-in, voice cleanup, color match shot-to-shot, scope check) vào AE-MCP. Tránh món AE block scripting (Roto Brush stroke, 3D camera tracker analyze — defer Phase 8 best-effort).

### Tool — 14 món (ES3 mid-high, rủi ro mid)

| # | Tool | File generator | Mô tả ngắn | ES3 |
|---|---|---|---|---|
| 7.1 | `add_motion_tracker` | `trackingGenerators.ts` (**MỚI**) | Setup tracker 2D (point/parallel/perspective) | high |
| 7.2 | `analyze_motion_track` | `trackingGenerators.ts` | Kích AE tracker analyze (executeCommand 2257) — async, log hướng dẫn user bấm UI | high |
| 7.3 | `apply_tracker_to_layer` | `trackingGenerators.ts` | Áp data tracker sang position/corner-pin layer khác | mid |
| 7.4 | `add_3d_camera_tracker_effect` | `trackingGenerators.ts` | Add `ADBE 3DTracker`, để editor analyze thủ công | low (limited) |
| 7.5 | `apply_cc_particle_world` | `effectsGenerators.ts` | Preset fireworks/snow/rain/sparkle (built-in CC) | mid |
| 7.6 | `apply_particle_systems_ii` | `effectsGenerators.ts` | Particle preset thứ 2 (fallback Particular) | mid |
| 7.7 | `apply_light_wrap` | `effectsGenerators.ts` | Auto rig matte + glow + blend mode | mid |
| 7.8 | `apply_edge_feather_advanced` | `maskGenerators.ts` | Feather mask theo từng đoạn + choke + blur | mid |
| 7.9 | `apply_voice_cleanup_chain` | `audioGenerators.ts` | DeNoise + Parametric EQ + Hard Limiter (tương đương Premiere `finalize_audio_chain`) | mid |
| 7.10 | `auto_color_match` | `effectsGenerators.ts` | Match histogram shot-to-shot via Lumetri (Match UI-only fallback histogram sampling) | high |
| 7.11 | `apply_color_scopes_check` | `validationGenerators.ts` | Save frame PNG → phân tích histogram clipping, return scope report | high |
| 7.12 | `apply_set_matte` | `effectsGenerators.ts` | ADBE Set Matte III wrap (compositing) | low |
| 7.13 | `apply_color_finesse_workflow` | `effectsGenerators.ts` | Preset Lumetri lift/gamma/gain/sat | low |
| 7.14 | `text_animator_per_character` | `textAnimatorGenerators.ts` | Wiggly selector cho per-char shake/jitter | mid |

### Skill + Docs Phase 7

| # | Artifact | Path | Trigger / nội dung |
|---|---|---|---|
| 7.S1 | Skill `tglt-ae-motion-recipes` | `~/.claude/skills/tglt-ae-motion-recipes/SKILL.md` | "logo bay vào", "chữ gõ máy đánh chữ", "callout nẩy", "icon xoay", "đếm số", "particle bụi vàng", "light sweep". Catalog 20+ recipe → tool MCP chain |
| 7.S2 | Skill `tglt-ae-troubleshoot` | `~/.claude/skills/tglt-ae-troubleshoot/SKILL.md` | "AE đứng máy", "không thấy comp", "render fail", "missing footage", "expression đỏ" |
| 7.D1 | Docs `motion-recipes.md` | `SKILL/references/motion-recipes.md` | 20+ công thức motion: user nói gì → tool nào |
| 7.D2 | Docs `troubleshooting-vi.md` | `SKILL/references/troubleshooting-vi.md` | 10 lỗi thường gặp + user mô tả + cách fix |
| 7.D3 | Docs `conversation-patterns.md` | `SKILL/references/conversation-patterns.md` | 10 mẫu hội thoại thực: user nói X → Claude trigger skill Y → tool Z |

### Tiêu chí xong Phase 7

- [ ] 14 tool ship, từng món smoke test pass
- [ ] Footage có vật chuyển động → tracker setup → manual Analyze → tool 7.3 áp position → corner pin theo dõi đúng
- [ ] CC Particle World "fireworks" preset → render 3s → pixel sáng > 0
- [ ] Voice cleanup chain trên audio noisy → RMS giảm ≥6 dB (verify bằng ffprobe)
- [ ] Histogram check trên footage over-exposed → flag highlights clipping >2%
- [ ] 2 skill mới + 3 docs reference

### Risk Phase 7

- **7.1–7.3 Tracker**: scripting chỉ "setup + log hướng dẫn", Analyze phải bấm trong AE UI. Skill docs phải minh bạch giới hạn này.
- **7.4 3D Camera Tracker**: gần như UI-only. Không hứa auto-solve.
- **7.10 auto_color_match**: AE Lumetri "Match" UI-only — fallback histogram-based gain match qua TS sampleFrame.
- **7.11 scope check**: PNG export rồi parse TS chậm (1-3s/frame) — chấp nhận trade-off để có scope.

---

## PHASE 8 — Finishing + Audit + VFX nặng (~2 tuần, ETA 2026-07-04 → 2026-07-20)

**Mục tiêu:** Hoàn thiện toàn bộ pipeline: render preset đầy đủ (H.264 bitrate, ProRes, PNG/DPX/EXR), audit project health pre-delivery, và wrapper cho VFX nặng (Roto Brush, Content-Aware Fill, Mocha AE). Phase rủi ro cao nhất — nhiều tool là wrapper best-effort vì Adobe không expose API.

### Tool — 12 món (nhiều món UI-bound)

| # | Tool | File generator | Mô tả ngắn | ES3 |
|---|---|---|---|---|
| 8.1 | `init_rotobrush` | `trackingGenerators.ts` | Add `ADBE Rotobrush 2` effect — **không tự vẽ stroke** (Adobe không expose) | low (limited) |
| 8.2 | `set_rotobrush_propagation` | `trackingGenerators.ts` | Set propagation frames + feather | low |
| 8.3 | `apply_content_aware_fill_workflow` | `effectsGenerators.ts` | Rig mask + mở panel (Generate Fill không có API) | mid (UI-bound) |
| 8.4 | `apply_mocha_workflow` | `trackingGenerators.ts` | Wrap legacy Mocha AE (free, ship sẵn) | low |
| 8.5 | `audit_missing_fonts` | `validationGenerators.ts` | Quét `app.fonts.missingOrSubstitutedFonts` toàn project | low |
| 8.6 | `audit_missing_effects` | `validationGenerators.ts` | Walk layer.effects, flag missing===true | low |
| 8.7 | `audit_project_health` | `validationGenerators.ts` | Tổng hợp missing footage + fonts + effects + expr lỗi + zero-fps comp | mid |
| 8.8 | `render_h264_advanced` | `exportGenerators.ts` | H.264 với bitrate target (OM template-based, document custom template creation) | high |
| 8.9 | `render_prores_4444` | `exportGenerators.ts` | Apple ProRes 422 HQ/4444/4444 XQ (macOS only) | mid |
| 8.10 | `render_png_sequence_alpha` | `exportGenerators.ts` | PNG sequence + alpha channel | low |
| 8.11 | `render_dpx_exr` | `exportGenerators.ts` | DPX/EXR cho VFX delivery | mid |
| 8.12 | `send_to_ame_replace` | `exportGenerators.ts` | Send to AME — **macOS broken** (bugs.md), Windows OK, fallback native renderQueue + log warning | high |

### Skill + Docs Phase 8

| # | Artifact | Path | Trigger / nội dung |
|---|---|---|---|
| 8.S1 | Skill `tglt-ae-glossary` | `~/.claude/skills/tglt-ae-glossary/SKILL.md` | "precomp là gì", "easing là gì", "track matte hiểu sao". 1-2 câu tiếng Việt đời thường, không gọi tool |
| 8.D1 | Docs `ae-to-mogrt-bridge.md` | `SKILL/references/ae-to-mogrt-bridge.md` | Quy trình AE comp → validate → `.mogrt` → Premiere `import_mogrt` chi tiết |
| 8.D2 | Docs `non-editor-vi.md` | `SKILL/references/non-editor-vi.md` | Bản tiếng Việt đời thường của `SKILL.md` chính (thay jargon bằng từ thông dụng) |

### Tiêu chí xong Phase 8

- [ ] 12 tool ship, smoke test pass (kể cả các món UI-bound — verify rằng tool kích hoạt đúng, docs nói rõ giới hạn)
- [ ] Audit project có 1 missing font + 1 missing footage → report đúng cả 2
- [ ] Render H.264 với bitrate target → file size trong ±10% target
- [ ] PNG sequence 24fps × 2s → đếm 48 file PNG có alpha
- [ ] ProRes 4444 trên macOS → mở được QuickTime, có alpha
- [ ] 1 skill + 2 docs reference

### Risk Phase 8 (cao nhất)

- **8.1 Roto Brush**: scripting chỉ apply được effect, KHÔNG vẽ được stroke (Adobe không expose stroke API). Tool = wrapper kích hoạt, docs ghi rõ "đến bước này bạn vẽ stroke trong AE UI".
- **8.3 Content-Aware Fill**: chỉ mở panel; "Generate Fill Layer" không có scripting API.
- **8.8 H.264 advanced bitrate**: AE OM templates không expose bitrate qua script — phải tạo template trong AE UI trước, lưu tên, rồi `applyTemplate(name)`. Tool sẽ liệt kê preset có sẵn + docs hướng dẫn user tạo custom template.
- **8.12 Send to AME macOS**: broken trên AE 2025+ (đã ghi bugs.md). Tool chỉ chạy Win; macOS fallback native renderQueue + log warning rõ ràng.

---

## VERIFICATION CUỐI — 5 kịch bản E2E sau Phase 6-8

### Kịch bản 1 — Style C TVC (PVH workflow)
User nói: "Làm intro 5 giây cho TVC lò nướng Fuji, logo bay vào với particle ánh kim, kết thúc bằng tagline 'Đẳng cấp nhà bếp Nhật Bản'"
→ Claude: `tglt-ae-onboarding` → ping → `tglt-ae-motion-recipes` (recipe "logo reveal + particle") → tạo comp 5s → `create_logo_reveal_mogrt` + `apply_cc_particle_world` + `add_text_layer_advanced` + `apply_expression_template` (bounce) → `validate_for_mogrt_export` → `export_as_mogrt` → `mcp__premiere-pro__import_mogrt` track V3 t=0.

### Kịch bản 2 — Animation độc lập (xuất MP4)
User: "Tạo video 10s đếm số tiền 0 → 1 triệu, font đỏ TGLT, hiệu ứng bụi vàng"
→ Claude: comp 10s 1920×1080 30fps → `add_text_layer_advanced` + `apply_expression_template` (countdown) → `apply_brand_kit_tglt` → `apply_cc_particle_world` (sparkle) → `render_h264_advanced` ra MP4.

### Kịch bản 3 — VFX (best-effort, có UI step)
User: "Footage có vật bay qua, muốn dán logo lên vật đó"
→ Claude: `add_motion_tracker` → in hướng dẫn "bấm Analyze trong AE" → đợi user confirm → `apply_tracker_to_layer` → render.

### Kịch bản 4 — Color finishing
User: "Cảnh nắng quá, cảnh khác tối, làm đều màu"
→ Claude: `apply_color_scopes_check` → `auto_color_match` shot-to-shot → `apply_lumetri` finishing → render preview.

### Kịch bản 5 — Audit pre-delivery
User: "Kiểm tra project trước khi giao khách"
→ Claude: `audit_project_health` → in bảng missing fonts/effects/footage/expr lỗi → đề xuất fix.

### Định nghĩa "xong" toàn bộ kế hoạch 6-8
- 5 kịch bản trên chạy được không cần user biết AE
- AE-MCP đạt ~144 tool, 5 skill TGLT mới cho AE, 8 docs reference tiếng Việt đời thường
- README + memory `ae-mcp-pipeline-status.md` cập nhật

---

## PLUGIN POLICY (áp dụng Phase 6-8)

**KHÔNG depend** Trapcode Particular / Optical Flares / Saber / Mocha Pro. Mọi tool VFX phải fallback **built-in**:
- Particle → CC Particle World, CC Particle Systems II
- Tracking → AE Tracker 2D, Mocha AE (free, ship sẵn)
- Color match → Lumetri + histogram sampling TS
- Light wrap → Set Matte III + Glow rig tự build

Lý do: TGLT không bắt mọi máy editor cài plugin trả phí. Built-in dùng ngay sau khi cài AE.

---

## RISKS & MITIGATIONS

| Risk | Mitigation |
|---|---|
| `exportAsMotionGraphicsTemplate()` là API undocumented → Adobe có thể bỏ | Có fallback render MP4 (Phase 1 task 1.2) cho mọi case |
| MOGRT font local fail trên máy editor khác | Validator 0.1 bắt → warn user nếu dùng font không phải Adobe Fonts |
| Library audit 2.3 cho thấy thiếu nhiều → P2 phình to | Set ceiling: build tối đa 3 generator mới trong Phase 2, phần còn lại defer |
| Cross-MCP orchestration không có pattern chuẩn | Document pattern rõ trong skill + plans.md (đã làm ở Phase 1) |
| Sticky bug `queueInAME` macOS | Đã quyết KHÔNG dùng AME bridge, dùng native renderQueue.render() |

---

## TIMELINE ƯỚC LƯỢNG

| Phase | Thời gian | Cumulative |
|---|---:|---:|
| Phase 0 — Validator | 1 ngày | 1 ngày |
| Phase 1 — Export pipeline | 1-1.5 ngày | 2.5 ngày |
| Phase 2 — Library integration | 1.5 ngày | 4 ngày |
| Phase 3 — Brand kit | 1 ngày | 5 ngày |
| Phase 4 — Skill integration | 0.5 ngày | **5.5 ngày** |
| Phase 5a — Editor-grade P0 (mask + matte + lumetri + LUT) | 1 ngày | 6.5 ngày |
| Phase 5b — Editor-grade P1 (ultra key + text animator + stab + audio) | 1.5 ngày | 8 ngày |
| Phase 5c — Editor-grade P2 (trim/repeater + batch render) | 0.5 ngày | **8.5 ngày** |
| Phase 6 — Motion Graphics Pro + Premiere bridge (16 tool + 2 skill + 3 docs) | ~2.5 tuần | +2.5 tuần |
| Phase 7 — VFX Practical + Docs Recipe (14 tool + 2 skill + 3 docs) | ~2.5 tuần | +5 tuần |
| Phase 8 — Finishing + Audit + VFX nặng (12 tool + 1 skill + 2 docs) | ~2 tuần | **+7 tuần** |

**Tổng đã ship: 8.5 ngày** (Phase 0–5) đạt editor-grade core 102 tool.
**Tổng dự kiến: +7 tuần** (Phase 6-8) đạt ~144 tool + non-editor accessible với hệ skill TGLT dedicated cho AE.

---

## DECISIONS LOG

| Date | Decision | Rationale |
|---|---|---|
| 2026-05-22 | Chốt MOGRT-first architecture | F1: Adobe gỡ Title Designer Premiere 2024+ → đường duy nhất |
| 2026-05-22 | Không build `bridge_to_premiere` tool | F2: Premiere MCP đã có `import_mogrt` + 4 tool MOGRT khác |
| 2026-05-22 | Giảm scope P2 từ 10 → 3 generator | F3: Library TGLT đã có 5.302 MOGRT, audit trước, build sau |
| 2026-05-22 | Bỏ AME bridge | F4: `queueInAME` broken macOS AE 2025 |
| 2026-05-22 | Thêm Phase 0 validator | F5: MOGRT có 6 limitation cứng, cần catch trước export |
| 2026-05-22 | Bắt buộc `app.beginSuppressDialogs()` cho mọi generator | Bridge freeze khi modal pop, learned via "mogrt controller index invalid" warning |
| 2026-05-22 | Cấm wrap `app.beginUndoGroup` trong generator | host.jsx đã tự wrap; nested endUndoGroup() ăn return value |
| 2026-05-24 | `time_remap_layer` KHÔNG wipe all keyframes — luôn giữ ≥1 kf alive | Smoke 1 AE 2026: `while(trp.numKeys>0) removeKey()` → property rơi vào "hidden" state, setValueAtTime ném "property or parent property is hidden". Fix: enable + modify 2 default kfs AE auto-tạo (kf1 at inPoint, kf2 at outPoint) thay vì wipe-then-rebuild. Toggle off→on để reset state nếu đã enabled từ run trước. |
| 2026-05-24 | ExtendScript Property KHÔNG có `setTimeAtKey` — relocate qua addKey+removeKey | Smoke 2 (`time_remap_layer freeze + holdDuration=2`): `trp.setTimeAtKey(2, holdEnd)` ném "Function setTimeAtKey is undefined". AE docs trên adobe.io không list method này; chỉ có addKey(time)/removeKey(idx)/setValueAtKey(idx,val). Fix: addKey(newTime) → setValueAtKey(newIdx, val) → loop scan và removeKey kf cũ ở time gốc (Math.abs(keyTime(k) - oldTime) < 0.0001). |
| 2026-05-24 | Phase 6 kick-off | Phase 5 (PR #1) merged main, sẵn sàng start Phase 6 từ main. Tool đầu tiên `time_remap_layer` ship 2026-05-24, smoke 5/5 pass (freeze default + freeze custom + reverse + speed_ramp 0.5× + speed_ramp 3× clamp). |
| 2026-05-24 | Phase 6 nhóm A (time/animation) CLOSED 3/3 cùng ngày | 6.1 `time_remap_layer` + 6.2 `add_speed_ramp` + 6.3 `freeze_frame` ship 2026-05-24, tổng 12/12 smoke (5+3+4). Commits `cb15be6`, `e5b93a9`, `9999c70`. |
| 2026-05-24 | 3D rotation properties (`ADBE Orientation`, `ADBE Rotate X/Y/Z`) phải reach qua `ADBE Transform Group` | Smoke 1 của `set_3d_layer`: gọi `layer.property("ADBE Orientation")` top-level trả `null` — AE chỉ auto-resolve một số ít name phổ biến (Position/Scale/Opacity) ở top-level. Fix: lấy `tx = layer.property("ADBE Transform Group")` rồi `tx.property("ADBE Orientation")`. Pattern này áp dụng cho mọi sub-transform property. |
| 2026-05-24 | AE 2026 đổi matchName Force Alignment: `ADBE Text Force Alignment` → `ADBE Text Path Force Alignment` | Smoke 2 của `add_text_on_path`: matchName cũ trả null, fallback display name "Force Alignment" cũng null. Probe phát hiện AE 2026 prefix lại với "Path" thành `ADBE Text Path Force Alignment`. Các sibling props (`Reverse Path` / `Perpendicular To Path` / `First Margin` / `Last Margin`) vẫn dùng matchName cũ — chỉ Force Alignment đổi. Generator dùng fallback chain (Path Force Alignment → Force Alignment → display name "Force Alignment") để tương thích cả 2 version. |
| 2026-05-24 | Null/Text Position phải reach qua `ADBE Transform Group` (cùng họ bug 6.4) | Smoke 1 `animate_along_path` ném "TypeError: null is not an object". Sau khi add dbgStep diagnostic chain phát hiện `targetLayer.property("ADBE Position")` top-level trả null trên **NULL layer**. Đã thấy pattern này ở 6.4 cho Orientation/Rotate; mở rộng: Position/Anchor Point/Scale phải reach qua `ADBE Transform Group` cho Null layers (và TextLayer ở vài AE version). Solid layers vẫn auto-resolve top-level OK. Quy tắc chung: cho mọi tool đụng Transform sub-prop, lấy `txGroup = layer.property("ADBE Transform Group")` rồi `txGroup.property(propMatchName)`. |
| 2026-05-24 | Phase 6 nhóm B (3D + path) CLOSED 4/4 trong cùng ngày kick-off | 6.4-6.7 ship 2026-05-24, 13/13 smoke. Total Phase 6 hết nhóm A + B: 7/16 (44%), 25/25 smoke. Còn lại nhóm C (5 MOGRT controls) + nhóm D (4 bridge/util). |
| 2026-05-24 | `setPropertyParameters` invalidate effect ref (cùng họ bug `exportAsMotionGraphicsTemplate` Phase 1) | Smoke 1 `add_mogrt_dropdown_control` ném "Object is invalid" tại re-resolve menuProp. Probe phát hiện: gọi `menuProp.setPropertyParameters([items])` không chỉ invalidate menuProp mà cả `dropdownEffect` parent ref. Fix: capture `effectIndex = dropdownEffect.propertyIndex` TRƯỚC khi setPropertyParameters, sau đó `dropdownEffect = effects.property(effectIndex); menuProp = dropdownEffect.property(1)`. Effect Parade ref vẫn valid xuyên call (chỉ children invalidate). Effect rename phải apply SAU re-resolve — rename TRƯỚC bị reset về tên default "Dropdown Menu Control N" do AE re-build effect từ template khi set parameters. Pattern này có thể áp dụng cho mọi Expression Controls có setPropertyParameters tương lai (Slider Control với min/max range chẳng hạn). |
| 2026-05-24 | Phase 6 nhóm C MOGRT controls 4/5 đóng cùng ngày (6.8-6.11) | Slider/Color/Checkbox chia sẻ helper `generateSinglePropertyExpressionControl` — chỉ Dropdown cần setPropertyParameters dance. 6.9-6.11 batch build 1 restart, smoke gộp comp/host/3 effect, tổng 31/31 smoke. Còn 6.12 `group_mogrt_properties` để gom controls vào EG group. |
| 2026-05-24 | `setMotionGraphicsControllerName` quirk: idx mapping không reliable | Inspect EG panel sau khi tạo 3 controls (slider Speed×, color Brand, checkbox Show Logo) trả `["Show Logo", "Brand Color", "Show Logo"]` — không khớp 1-1 với egDisplayName đã set. Tool functional vẫn OK (3 controller add đúng, value đúng, exposed đúng), chỉ display name có vẻ bám EFFECT name khi setMotionGraphicsControllerName silent-fail. Defer điều tra (UX impact thấp — editor có thể đổi tên thủ công trong EG panel). |

---

## REFERENCES (từ deep research 2026-05-22)

### Adobe official
- [AE Scripting Guide — RenderQueue](https://ae-scripting.docsforadobe.dev/renderqueue/renderqueue/)
- [Legacy vs JavaScript expression engine](https://helpx.adobe.com/after-effects/using/legacy-and-extend-script-engine.html)
- [Best Practices Graphics Workflow (Premiere)](https://helpx.adobe.com/premiere-pro/using/bestpractices-graphics.html)

### MOGRT
- [Frame.io — Complete MOGRT Guide AE 2024](https://blog.frame.io/2024/08/12/mogrt-guide-after-effects-2024-motion-graphics-workflow/)
- [Pixflow — MOGRT complete guide](https://pixflow.net/blog/what-is-a-mogrt-a-complete-guide-to-motion-graphics-templates/)

### Bugs / community
- [Adobe Community 11533823 — automatic render MP4](https://community.adobe.com/t5/after-effects/automatic-render-with-extend-script-with-mp4/m-p/11533823)
- [Adobe Community 15310213 — AME 2025 stops rendering](https://community.adobe.com/t5/after-effects-bugs/adobe-media-encoder-2025-stops-rendering/idi-p/15310213)
- [Adobe Community 14312671 — MOGRT font issues](https://community.adobe.com/t5/premiere-pro/mogrt-font-issues/m-p/14312671)

### MCP ecosystem
- [mikechambers/adb-mcp](https://github.com/mikechambers/adb-mcp) — Adobe Photoshop/AE/Premiere MCP (community)
- [matrayu/adobe-mcp](https://github.com/matrayu/adobe-mcp)
- [Adobe Express Developer MCP](https://developer.adobe.com/express/add-ons/docs/guides/getting-started/local-development/mcp-server) — official Adobe MCP duy nhất

### Local repo references
- `~/premiere-pro-mcp/src/tools/text.ts:8,107,170,290,346` — MOGRT tool implementations
- `~/premiere-pro-mcp/src/tools/advanced.ts:1135` — `get_mogrt_component`
- `~/premiere-pro-mcp/src/bridge/file-bridge.ts:5` — bridge folder `tmpdir()/premiere-mcp-bridge/`
- `~/after-effects-mcp/src/ae-integration/file-communicator.ts:44` — bridge folder `~/after-effects-mcp/ae-mcp-commands/`
- `~/after-effects-mcp/src/stdio-server.ts` — 65 tool registrations (no export/render/mogrt)
- `/Volumes/Hi/#EDITOR/.../MOGRT and Library/catalog/summary.json` — 144.191 asset index
- `/Volumes/Hi/#EDITOR/.../MOGRT and Library/library/` — 12 folder curated (319 file chủ lực)

---

## CHANGE LOG

| Date | Change | By |
|---|---|---|
| 2026-05-25 | Phase 9 AI Premium PLANNED — Whisper, auto-edit, AI keyframes, auto color grading. Nguồn gốc từ `mcp-server-upgrade-plan.md` Phase C. Archive ref: `docs/plans/archive/mcp-server-upgrade-phase-b-origin.md` | Claude (Sonnet 4.6) |
| 2026-05-22 | Plan v1 created from deep research findings | Claude (Opus 4.7) |
| 2026-05-23 | Phase 5 added — editor-grade core (4 gap blocker: mask / lumetri / keying / text animator) sau audit "đủ chưa cho editor pro" | Claude (Opus 4.7 1M) |
| 2026-05-24 | Phase 5b + 5c verified live (98 → 102 tool) + post-ship modal-dialog audit phát hiện bug #10 (close_project save:true Untitled) + bug #11 (apply_lut standalone:true) — cả 2 fix `f05959d` | Claude (Opus 4.7) |
| 2026-05-24 | Tiêu chí xong Phase 5 đóng nốt: E2E demo lower_third+mask+lumetri+MOGRT round-trip Premiere PASS; README + 2 skill (`tglt-graphics-mogrt`, `tglt-audio-post`) cập nhật Phase 5a-c pattern + tool count 102 | Claude (Opus 4.7) |
| 2026-05-24 | **Phase 6-8 PLANNED** — roadmap 7 tuần thêm ~42 tool (102 → ~144) + 5 skill TGLT mới cho AE + 8 docs reference tiếng Việt đời thường. Mục tiêu: user non-editor dựng được video chuyên nghiệp qua đối thoại. Branch `fix/ae-mcp-smoke-bugs` đã merge qua PR #1 (commit `86c6cf3`) — sẵn sàng kick-off Phase 6 từ main. | Claude (Opus 4.7) |
| 2026-05-24 | **Session-end Phase 6 ngày 1: 11/16 tool ship (102 → 113), smoke 31/31** — 8 commit liên tiếp trên `main`: `cb15be6` (6.1 time_remap_layer) → `e5b93a9` (6.2 add_speed_ramp) → `9999c70` (6.3 freeze_frame) → `2b6ffc4` (6.4 set_3d_layer) → `232cfd4` (6.5 set_camera_depth_of_field) → `5a143cb` (6.6 add_text_on_path) → `8f38582` (6.7 animate_along_path) → `e6fdee5` (6.8 add_mogrt_dropdown_control) → `52d50cc` (6.9-6.11 slider/color/checkbox batch). **7 bug fix giữa chừng đã log:** Time Remap hidden / setTimeAtKey không có / 3D rotation cần Transform Group / Force Alignment matchName AE 2026 / Null Position cũng cần Transform Group / setPropertyParameters invalidate ref / setMotionGraphicsControllerName idx quirk. **Còn lại Phase 6:** 6.12 group_mogrt_properties (đóng nhóm C) + 4 tool nhóm D (dual-aspect, prproj import, replace_layer, VN font safe). **Pattern phát hiện hôm nay:** mỗi tool MCP mới cần 1 lần `/restart` Claude Code để harness refresh tool registry; batch build N tool → 1 restart cũng được (verified với batch 6.9-6.11). | Claude (Opus 4.7) |
