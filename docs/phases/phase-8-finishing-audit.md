# Phase 8 — Finishing + Audit + VFX nặng

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-06-04 · 10/10 tool ship (2 dropped — bất khả thi, xem dưới) · smoke pass live AE 26.2.1 · commits `5312cc7` (Batch A+B) + `4e2c170` (Batch C)

**Mục tiêu:** Hoàn thiện toàn bộ pipeline: render preset đầy đủ (H.264 bitrate, ProRes, PNG/DPX/EXR), audit project health pre-delivery, và wrapper cho VFX nặng (Content-Aware Fill, Mocha). Phase rủi ro cao nhất — nhiều tool là wrapper best-effort vì Adobe không expose API.

## Tool — 10 ship + 2 dropped

| # | Tool | File generator | Trạng thái | Ghi chú thực tế |
|---|---|---|---|---|
| 8.1 | `init_rotobrush` | — | ❌ **DROPPED** | Roto Brush 2 **không add được qua `addProperty`** trên AE 26 (mọi matchName: "Can not add a property ... to this PropertyGroup"). Chỉ tạo được bằng công cụ Roto Brush trong UI. Tool sẽ fail mọi lần gọi → không ship (no-fake-API). |
| 8.2 | `set_rotobrush_propagation` | — | ❌ **DROPPED** | Phụ thuộc 8.1 + propagation span là UI handle, không phải property script set được. |
| 8.3 | `apply_content_aware_fill_workflow` | `effectsGenerators.ts` | ✅ SHIP | Rig mask (báo trạng thái + tùy chọn tạo starter rect mask) + trả các bước panel. Generate Fill Layer = UI-only. Smoke: tạo mask, `ready=true`. |
| 8.4 | `apply_mocha_workflow` | `trackingGenerators.ts` | ✅ SHIP | Tracker thật ("ADBE mocha-AE") không add được; add được **"mocha shape" importer** (`ISL MochaShapeImporter`) + hướng dẫn. Smoke: thêm effect OK. |
| 8.5 | `audit_missing_fonts` | `validationGenerators.ts` | ✅ SHIP | `app.fonts.missingOrSubstitutedFonts` (AE 24+) fast path + fallback duyệt text layer. Self-report `method`. |
| 8.6 | `audit_missing_effects` | `validationGenerators.ts` | ✅ SHIP | Heuristic `numProperties===0` cho missing plugin + liệt kê 3rd-party (non-ADBE matchName). |
| 8.7 | `audit_project_health` | `validationGenerators.ts` | ✅ SHIP | Tổng hợp missing footage + fonts + effects + expr lỗi (walk có cap) + comp hỏng. Smoke: bắt đúng footage thiếu + expression hỏng. |
| 8.8 | `render_h264_advanced` | `exportGenerators.ts` | ✅ SHIP | Enumerate template H.264 lúc chạy, parse Mbps, chọn gần `targetBitrateMbps`. Smoke: target 20 → chọn template 15 Mbps. |
| 8.9 | `render_prores` | `exportGenerators.ts` | ✅ SHIP (discover-or-guide) | Không có preset ProRes sẵn → trả hướng dẫn tạo. Có preset/`template` → render `.mov`. |
| 8.10 | `render_png_sequence_alpha` | `exportGenerators.ts` | ✅ SHIP | `setSettings` **không đổi được Format trên AE 26** → dùng template `_HIDDEN X-Factor` (PNG+alpha). Smoke: 24 frame RGBA, `hasAlpha=yes`. |
| 8.11 | `render_dpx_exr` | `exportGenerators.ts` | ✅ SHIP (discover-or-guide) | Không có preset EXR/DPX sẵn → trả hướng dẫn. Có preset/`template` → render sequence. |
| 8.12 | `send_to_ame` | `exportGenerators.ts` | ✅ SHIP | Windows: `queueInAME`. macOS (broken): cảnh báo + native fallback render. Smoke: render `.mov` 1.2MB qua fallback. |

## Phát hiện AE 26.2.1 (probe live — quan trọng cho phase sau)

1. **`OutputModule.setSettings()` KHÔNG đổi được Format/Channels/Depth/Color** — trả "Property is read-only". Định dạng xuất CHỈ đến từ `applyTemplate`. Mọi render-format tool phải template-based, không setSettings-for-format.
2. **Không có preset OM cho PNG/ProRes/DPX/EXR** mặc định (chỉ H.264 5/15/40, Lossless, TIFF, Photoshop, AIFF).
3. **`_HIDDEN X-Factor 8/16/32 [Premul]`** = template ẩn AE dùng cho "Save Frame As" → **xuất PNG có alpha** (verified 8/16-bit RGBA). Đây là đường PNG-sequence khi không có preset.
4. **Roto Brush 2 không add được qua script** (mọi matchName fail) — fully UI-bound.
5. **Mocha tracker ("ADBE mocha-AE") không add được**; chỉ "mocha shape" importer (`ISL MochaShapeImporter`) add được.
6. **`footageMissing` cờ lười** — chỉ flip sau khi AE refresh (reload/restart), không tức thì khi xóa file trên đĩa.
7. **`queueInAME` vẫn broken trên macOS AE 2026** — xác nhận lại.

## Skill + Docs Phase 8 — ✅ DONE 2026-06-04

| # | Artifact | Path | Trạng thái |
|---|---|---|---|
| 8.S1 | Skill `tglt-ae-glossary` | author: `~/premiere-pro-mcp/.claude/skills/tglt-ae-glossary/SKILL.md` → symlink `~/.claude/skills/tglt-ae-glossary` | ✅ Từ điển AE/dựng video tiếng Việt đời thường (7 nhóm A–G, 1–2 câu/từ + ví dụ so sánh, không gọi tool). Harness đã nhận diện. |
| 8.D1 | Docs `ae-to-mogrt-bridge.md` | `SKILL/references/ae-to-mogrt-bridge.md` | ✅ Quy trình 5 bước AE comp → expose EG → validate → `export_as_mogrt` → Premiere `import_mogrt`, + 6 lỗi MOGRT + gotcha export + bảng lỗi thường gặp. |
| 8.D2 | Docs `non-editor-vi.md` | `SKILL/references/non-editor-vi.md` | ✅ Bản tiếng Việt đời thường của `SKILL.md`: menu việc, cách diễn đạt mong muốn, quy trình ngầm, lưu ý thực tế, định hướng skill. |

> Skill `tglt-ae-glossary` theo convention symlink giống các skill tglt khác (author trong `premiere-pro-mcp` repo, symlink vào `~/.claude/skills/`). Main `SKILL/SKILL.md` đã thêm mục References trỏ tới 2 doc + glossary.

## Tiêu chí xong Phase 8

- [x] Tool ship + smoke pass — **10/10 tool thực thi được** (8.1/8.2 dropped vì bất khả, ghi rõ giới hạn từng tool UI-bound)
- [x] Audit project có missing footage + lỗi → report đúng (footage thiếu + expression hỏng đều bắt; font không false-positive)
- [x] Render H.264 với bitrate target → chọn template gần nhất, `.mp4` ra đĩa (bitrate chính xác cần custom template — đã ghi rõ)
- [x] PNG sequence với alpha → 24 frame RGBA, `sips hasAlpha=yes` (qua `_HIDDEN X-Factor`)
- [~] ProRes 4444 → tool discover-or-guide; máy test chưa có preset ProRes nên verify nhánh hướng dẫn (render thật cần user tạo preset 1 lần)
- [x] 1 skill + 2 docs reference — **DONE 2026-06-04** (`tglt-ae-glossary` + `ae-to-mogrt-bridge.md` + `non-editor-vi.md`)

## Risk Phase 8 — kết quả thực tế

- **Roto Brush (8.1/8.2)**: ❌ không add được qua script trên AE 26 → **dropped**, không ship stub fail.
- **Content-Aware Fill (8.3)**: ✅ rig mask được; "Generate Fill Layer" UI-only → wrapper + guidance.
- **H.264 bitrate (8.8)**: ✅ chọn template gần nhất runtime; bitrate chính xác cần custom OM template (docs trong tool note).
- **Render format khác (PNG/ProRes/DPX/EXR)**: ⚠️ `setSettings` không đổi Format trên AE 26 → phải template-based. PNG giải bằng `_HIDDEN X-Factor`; ProRes/DPX/EXR = discover-or-guide.
- **Send to AME macOS (8.12)**: ✅ broken như dự đoán → native fallback render + warning.

## Carried over từ Phase 7 (deferred)

Skill + docs sau cũng deferred sang Phase 8:

- Skill `tglt-ae-motion-recipes` (recipe motion → tool chain)
- Skill `tglt-ae-troubleshoot` (lỗi thường gặp)
- Skill `tglt-ae-onboarding` (lần đầu xài AE)
- Skill `tglt-ae-to-premiere-bridge` (đem comp qua Premiere)
- Docs `decision-tree.md`, `glossary-vi.md`, `onboarding-flow.md`, `motion-recipes.md`, `troubleshooting-vi.md`, `conversation-patterns.md`
