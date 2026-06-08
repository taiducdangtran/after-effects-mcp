# After Effects MCP Build Plan — TGLT Motion Graphics Pipeline

> **Mục tiêu:** Biến After Effects MCP thành "MOGRT factory" tự động cho pipeline dựng video TGLT/Thế Giới Điện Giải. AE dựng comp → export `.mogrt` → Premiere MCP import + đặt vào timeline.
>
> **Owner:** Trần Đăng Đức Tài (taiducdangtran@gmail.com)
> **Started:** 2026-05-22
> **Repo:** [taiducdangtran/after-effects-mcp](https://github.com/taiducdangtran/after-effects-mcp) — fork (đã viết lại phần lớn) của [ishu86/after-effects-mcp](https://github.com/ishu86/after-effects-mcp), MIT dual-copyright. Tác giả chính: Trần Đăng Đức Tài.
> **Premiere MCP bridge:** `~/premiere-pro-mcp/` v1.2.75 (470 tools — đã có 5 MOGRT tool sẵn)
> **Asset library:** `/Volumes/Hi/EDITOR/.../MOGRT and Library/library/` (393 .mogrt + 65 .aep verified live; tổng asset catalog ghi nhận 144k entries gồm raw graphic + project file)

---

## 📍 TRẠNG THÁI HIỆN TẠI (cập nhật 2026-06-04)

- **Tất cả Phase 0–9 ĐÃ XONG.** Tool MCP đang sống: **141** (+`import_srt_as_text_layers` Phase 9.1b).
  - Nguồn đếm chuẩn DUY NHẤT: chạy `npm run smoke` → `tools/list`. **Đừng hard-code số tool ở nơi khác** — các số rải rác trong file này (132/16/4/~144/~148) là ước tính lịch sử, nay chốt 141.
- Sức khoẻ repo: `npm audit` = **0 lỗ hổng**; SDK `@modelcontextprotocol/sdk` 1.29.0; có test Jest (`npm test`) + smoke.
- Tác giả chính: Trần Đăng Đức Tài (fork dual-copyright của ishu86, MIT).
- Repo Premiere bên cạnh: `~/premiere-pro-mcp/` v1.2.75 (470 tool).

## ✅ ĐÃ XONG GẦN ĐÂY (chu kỳ 2026-06-04)

- **Phase 8 + Phase 9 (AE) ship** — 140 tool live (smoke pass AE 26.2.1).
- **Phase 9.2 primitives** `ripple_delete_range` + `analyze_transcript_gaps` ship ở premiere-pro-mcp v1.2.70 (live-verify + review đối kháng 3 agent).
- **Phase 9.2 recipe XONG** — wire vào skill `tglt-cut-rhythm` v1.1.0 + executor `batch_ripple_delete` (v1.2.76); e2e đo khoảng lặng **+ acceptance cắt PASS live** trên sequence nháp (29.83→22.82s, cắt 2 range 7s, V/A sync giữ, marker xoá đúng) — `c332f5d`.
- **Tool mới `import_srt_as_text_layers`** (Phase 9.1b) — đọc file .srt/.vtt → subtitle text layers (parser ở Node, tái dùng generate_subtitles). Registry **140→141**, jest 26/26 + smoke pass; **live AE verify** (comp nháp, 2 cue → 2 text layer trim đúng).
- **Refactor generators**: tách 4 file monolith → barrel + file con (`8c33a9b`).
- **Hạ tầng**: thêm Jest suite (`2976637`); `npm audit` 7→0, nâng SDK 1.29.0 (`02ea2a3`).
- **Tác giả**: set Trần Đăng Đức Tài làm primary author (package.json + LICENSE dual-copyright + README).
- **Dọn tài liệu**: chuẩn hoá số tool về 140, thêm khối Trạng thái/Backlog, bugs.md có bảng mục lục #1–#11.
- **Đã quyết bỏ**: 2 tool Roto Brush (AE 26 không cho add layer qua script) — chờ Adobe mở API.

## 🔜 CÒN LẠI / VIỆC KẾ TIẾP (mở chu kỳ nâng cấp sau từ đây)

1. **Phase 10 — _(placeholder, điền khi mở chu kỳ mới)_**
   - _Ứng viên tool / hướng: …_ (chưa chốt)
   - _Tiêu chí "xong": …_
   - _Khi bắt đầu: tạo `docs/phases/phase-10-*.md` theo mẫu phase trước → thêm 1 dòng vào PROGRESS DASHBOARD → cập nhật mục "Đã xong / Còn lại" ở đầu file này._

---

## 📊 PROGRESS DASHBOARD

| Phase | Trạng thái | Tool | Commit | Chi tiết |
|---|---|---:|---|---|
| **Phase 0** — Validator + EG foundation | ✅ DONE 2026-05-22 | 3/3 | `6362d2b` | [docs/phases/phase-0-validator.md](docs/phases/phase-0-validator.md) |
| **Phase 1** — Core export pipeline | ✅ DONE 2026-05-23 | 4/4 | `c28d5b0` | [docs/phases/phase-1-export-pipeline.md](docs/phases/phase-1-export-pipeline.md) |
| **Phase 2** — Asset library integration (+ 2.5 + 2.6) | ✅ DONE 2026-05-23 | 6 + 2 + 3 | `586f823`, `8b2edc0`, `cb7b1ea` | [docs/phases/phase-2-asset-library.md](docs/phases/phase-2-asset-library.md) |
| **Phase 3** — Brand kit + Premiere-aware | ✅ DONE 2026-05-23 | 4 + 1 utility | `b88e4ed` + `90c7bc3` | [docs/phases/phase-3-brand-kit.md](docs/phases/phase-3-brand-kit.md) |
| **Phase 4** — Skill TGLT integration | ✅ DONE 2026-05-23 | 3/3 | `a001b16` + premiere `0620a86` | [docs/phases/phase-4-skill-integration.md](docs/phases/phase-4-skill-integration.md) |
| **Phase 5a-c** — Editor-grade core (mask/lumetri/keylight/audio/shape/render batch) | ✅ DONE 2026-05-23→24 | 12/12 | `1102c72`, `ab01397`+`caee42d`+`5b01604`, `58ba092`+`f05959d` | [docs/phases/phase-5-editor-grade.md](docs/phases/phase-5-editor-grade.md) |
| **Phase 6** — Motion Graphics Pro + Premiere bridge | ✅ DONE 2026-05-25 | 16/16 | ngày 1: `cb15be6`→`e6fdee5`; ngày 2: `7f168a5` | [docs/phases/phase-6-motion-graphics-pro.md](docs/phases/phase-6-motion-graphics-pro.md) |
| **Phase 7** — VFX Practical + Docs Recipe | ✅ DONE 2026-05-25 | 14/14 | `98d2b5f` | [docs/phases/phase-7-vfx-practical.md](docs/phases/phase-7-vfx-practical.md) |
| **Phase 8** — Finishing + Audit + VFX nặng (audit/render formats/CA fill/Mocha) | ✅ DONE 2026-06-04 | 10/10 (2 dropped) | `5312cc7`, `4e2c170` | [docs/phases/phase-8-finishing-audit.md](docs/phases/phase-8-finishing-audit.md) |
| **Phase 9** — AI Premium (lean / Claude-as-model: motion recipe, subtitles, color suggest, auto rough-cut) | ✅ DONE (phần AE) 2026-06-04 | 3/3 tool AE | `0b410d5`, `3b6f324`, `92e4097` | [docs/phases/phase-9-ai-premium.md](docs/phases/phase-9-ai-premium.md) |

| Tổng tool MCP | | |
|---|---|---|
| **Hiện tại** (Phase 0–9 DONE + import_srt) | **141** (số chuẩn qua `npm run smoke` / `tools/list`) | ✅ smoke pass live AE 26.2.1. Lưu ý: `grep "name: '"` đếm dư (=146) vì lẫn `name:` trong schema con — luôn dùng `tools/list` |
| **Phase 9 chi tiết** | 3 tool AE ship (apply_motion_recipe, generate_subtitles_from_transcript, suggest_color_grade). 9.2 auto rough-cut: 2 primitive đã ship ở premiere-pro-mcp v1.2.70, còn recipe skill `tglt-cut-rhythm` + e2e test (việc bên Premiere, không phải tool AE) | xem [docs/phases/phase-9-ai-premium.md](docs/phases/phase-9-ai-premium.md) |
| **Phase 8 chi tiết** | 10 ship (3 audit + 4 render + 3 VFX/delivery wrapper), 2 dropped (Roto Brush — AE 26 không cho add qua script) | xem [docs/phases/phase-8-finishing-audit.md](docs/phases/phase-8-finishing-audit.md) |

**Đã verify trên AE thật:** comp `Thế Giới Lọc Tổng` ở `~/Desktop/ae-mcp-test.aep` có 5 properties đã expose ra Essential Graphics panel — sẵn sàng làm test case cho mọi phase tiếp theo.

📌 **Bản đồ tài nguyên dự án:** [MAP.md](MAP.md)

---

## MINDSET & NOTES TRIỂN KHAI

> Đây là ghi chú "cách build" đúc rút từ Phase 0→7 — không phải doc kỹ thuật mà là hướng dẫn cho bản thân (hoặc Claude session sau) để tiếp tục cùng nhịp.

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

### Mindset cho Phase 8 (Finishing + VFX nặng)

Phase 8 rủi ro khác Phase 5-6: **nhiều tool bị giới hạn bởi AE UI** (Roto Brush stroke, Content-Aware Fill panel, Send to AME macOS broken). Strategy:

1. **UI-bound tools → wrapper + clear documentation**: đừng giả vờ tool fully-automatic khi thực ra chỉ setup. Ghi rõ "tool sets up X, editor presses Y in AE UI, then call tool Z".
2. **Send to AME macOS bug**: đã ghi bugs.md từ Phase 1 — Phase 8.12 sẽ chỉ chạy Win; macOS fallback native renderQueue.
3. **H.264 advanced bitrate**: AE OM templates không expose bitrate qua script — phải tạo template trong AE UI trước. Tool sẽ liệt kê preset có sẵn + docs hướng dẫn user tạo custom template.

---

## TÓM TẮT EXECUTIVE — Plan đã revise sau deep research

5 finding từ deep research thay đổi plan nguyên gốc:

| # | Finding | Tác động lên plan |
|---|---|---|
| F1 | MOGRT-first là **con đường DUY NHẤT** (Adobe gỡ Title Designer từ Premiere 2024+) | Xác nhận hướng đi, không có Plan B |
| F2 | Premiere MCP đã có 5 MOGRT tool sẵn (`import_mogrt`, `set_mogrt_property`, v.v.) | **Bỏ** tool `bridge_to_premiere` — orchestration ở Claude layer là đủ |
| F3 | Library TGLT có **5.302 MOGRT/AE-graphic** sẵn (verify thực tế: 393 .mogrt thuần) | **Giảm 60-70% scope P2** — query library trước khi build mới |
| F4 | `queueInAME` broken trên macOS AE 2025 | Dùng `renderQueue.render()` native, không hứa AME bridge |
| F5 | MOGRT có 6 limitation cứng (plugin, font, expression cross-comp, v.v.) | **Thêm Phase 0:** validator pre-export bắt buộc |

→ **Plan revised: 4 phase nguyên gốc → đã extend thành 10 phase (Phase 0–9), tất cả ĐÃ XONG** — **141 tool** live (các số 132 / 16 / 4 dưới đây là ước tính lịch sử lúc lập kế hoạch, nay chốt 141).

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
- After Effects MCP đạt **141 tool** (thực tế cuối), 5 skill TGLT mới cho AE, 8 docs reference tiếng Việt đời thường
- README + memory `ae-mcp-pipeline-status.md` cập nhật

---

## PLUGIN POLICY (áp dụng Phase 6-9)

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
| Phase 5a — Editor-grade P0 | 1 ngày | 6.5 ngày |
| Phase 5b — Editor-grade P1 | 1.5 ngày | 8 ngày |
| Phase 5c — Editor-grade P2 | 0.5 ngày | **8.5 ngày** |
| Phase 6 — Motion Graphics Pro + Premiere bridge | ~2 ngày (đỉnh velocity) | **10.5 ngày** |
| Phase 7 — VFX Practical | ~1 ngày (smoke same-day) | **11.5 ngày** |
| Phase 8 — Finishing + Audit + VFX nặng | ~2 tuần (planned) | +2 tuần |
| Phase 9 — AI Premium | ~4 tuần (spike + build) | +6 tuần |

**Tổng đã ship: 11.5 ngày** (Phase 0–7) đạt 132 tool *(số lịch sử)*.
**Thực tế cuối:** Phase 0–9 đều xong, **141 tool** live + non-editor accessible với hệ skill TGLT dedicated cho AE.

---

## DECISIONS LOG (cross-phase)

> Quyết định đặc thù từng phase nằm trong `docs/phases/phase-N-*.md` (mục "Decision log"). Đây là quyết định ảnh hưởng nhiều phase hoặc kiến trúc tổng.

| Date | Decision | Rationale |
|---|---|---|
| 2026-05-22 | Chốt MOGRT-first architecture | F1: Adobe gỡ Title Designer Premiere 2024+ → đường duy nhất |
| 2026-05-22 | Không build `bridge_to_premiere` tool | F2: Premiere MCP đã có `import_mogrt` + 4 tool MOGRT khác |
| 2026-05-22 | Giảm scope P2 từ 10 → 3 generator | F3: Library TGLT đã có MOGRT sẵn, audit trước, build sau |
| 2026-05-22 | Bỏ AME bridge | F4: `queueInAME` broken macOS AE 2025 |
| 2026-05-22 | Thêm Phase 0 validator | F5: MOGRT có 6 limitation cứng, cần catch trước export |
| 2026-05-22 | Bắt buộc `app.beginSuppressDialogs()` cho mọi generator | Bridge freeze khi modal pop, learned via "mogrt controller index invalid" warning |
| 2026-05-22 | Cấm wrap `app.beginUndoGroup` trong generator | host.jsx đã tự wrap; nested endUndoGroup() ăn return value |
| 2026-05-24 | Pattern phát hiện: mỗi tool MCP mới cần 1 lần `/restart` Claude Code để harness refresh tool registry; batch build N tool → 1 restart cũng được | Phase 6 ngày 1 verified với batch 6.9-6.11 |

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
- `~/after-effects-mcp/src/tools/` — tool definitions/registrations (141 hiện tại, mỗi nhóm 1 file, gộp qua `tools/index.ts`); `src/stdio-server.ts` chỉ còn wiring
- `/Volumes/Hi/EDITOR/Premiere Pro/Premiere MCP Video Editor/1- MOGRT and Library/library/` — MOGRT catalog (393 .mogrt thực tế, 13 danh mục đánh số)

---

## CHANGE LOG

| Date | Change | By |
|---|---|---|
| 2026-06-04 | **Tool mới `import_srt_as_text_layers`** (Phase 9.1b) — đọc .srt/.vtt → subtitle text layers. Registry 140→**141** (jest+smoke pass). | Claude (Opus 4.8) |
| 2026-06-04 | **Doc polish:** tách `bugs-history.md` (bugs.md → ledger gọn); banner lịch sử phase-0..8; nhãn SUPERSEDED archive; bỏ cột Size generators README. | Claude (Opus 4.8) |
| 2026-06-04 | **Dọn tài liệu:** chuẩn hoá số tool về 140 (nguồn chuẩn = `npm run smoke`); thêm khối Trạng thái+Backlog đầu plans.md; bugs.md thêm bảng mục lục #1–#11 + quy tắc đánh số; sửa số liệu cũ ở README/MAP/phase-9. | Claude (Opus 4.8) |
| 2026-06-04 | **Tác giả chính = Trần Đăng Đức Tài** (package.json + LICENSE dual-copyright + README author section). | Claude (Opus 4.8) |
| 2026-06-04 | **Refactor generators:** tách 4 file monolith (effects/layer/export/validation) thành barrel + file con (`8c33a9b`); thêm Jest suite (`2976637`); npm audit 7→0, SDK 1.29.0 (`02ea2a3`). | Claude (Opus 4.8) |
| 2026-06-04 | **Phase 8 + Phase 9 (AE) DONE** — 140 tool live (smoke pass AE 26.2.1). Phase 9.2 auto rough-cut primitives shipped bên premiere-pro-mcp v1.2.70. | Claude (Opus 4.8) |
| 2026-05-25 | **Refactor plans.md:** tách Phase 0-9 thành docs/phases/phase-N-*.md riêng. plans.md giờ chỉ giữ Progress Dashboard + Mindset + Executive + Verification + Plugin Policy + Risks + Timeline + Decisions cross-phase + References + Change Log. Mỗi phase file chứa task list + tiêu chí xong + lessons learned + production test record + decision log riêng. | Claude (Opus 4.7 1M) |
| 2026-05-25 | Phase 9 AI Premium PLANNED — Whisper, auto-edit, AI keyframes, auto color grading. Nguồn gốc từ `mcp-server-upgrade-plan.md` Phase C. Archive ref: `docs/plans/archive/mcp-server-upgrade-phase-b-origin.md` | Claude (Sonnet 4.6) |
| 2026-05-22 | Plan v1 created from deep research findings | Claude (Opus 4.7) |
| 2026-05-23 | Phase 5 added — editor-grade core (4 gap blocker: mask / lumetri / keying / text animator) sau audit "đủ chưa cho editor pro" | Claude (Opus 4.7 1M) |
| 2026-05-24 | Phase 5b + 5c verified live (98 → 102 tool) + post-ship modal-dialog audit phát hiện bug #10 (close_project save:true Untitled) + bug #11 (apply_lut standalone:true) — cả 2 fix `f05959d` | Claude (Opus 4.7) |
| 2026-05-24 | Phase 5 done E2E demo lower_third+mask+lumetri+MOGRT round-trip Premiere PASS; README + 2 skill cập nhật | Claude (Opus 4.7) |
| 2026-05-24 | **Phase 6-8 PLANNED** — roadmap 7 tuần thêm ~42 tool (102 → ~144) + 5 skill TGLT mới cho AE + 8 docs reference tiếng Việt đời thường. | Claude (Opus 4.7) |
| 2026-05-24 | Phase 6 ngày 1: 11/16 tool ship (102 → 113), smoke 31/31. 7 bug fix giữa chừng đã log. | Claude (Opus 4.7) |
| 2026-05-25 | Phase 6 DONE — 16/16 tool, 36/36 smoke pass | Claude |
| 2026-05-25 | Phase 7 DONE — 14/14 tool, 14/14 smoke OK. Skill+Docs deferred Phase 8 | Claude |
