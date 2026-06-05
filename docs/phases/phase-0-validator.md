# Phase 0 — Validator + Foundation

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-22 · Commit `6362d2b` · 3/3 tool verified E2E trên AE 26.2.1x2

**Mục tiêu:** Đảm bảo MOGRT export ra không bị broken khi mở trong Premiere.

## Task

| # | Tool | Mô tả | Trạng thái | File |
|---|---|---|---|---|
| 0.1 | `validate_for_mogrt_export` | Check 6 limitation (plugin 3rd-party, blending mode cross-layer, expression `comp()` cross-ref, font local, audio sync, Premiere version) trước khi export | ✅ DONE 2026-05-22 | `src/ae-integration/generators/validationGenerators.ts` |
| 0.2 | `inspect_essential_graphics_panel` | List properties đang exposed trong Essential Graphics panel + đề xuất thêm gì | ✅ DONE 2026-05-22 | same |
| 0.3 | `add_property_to_essential_graphics` | Expose 1 property (Source Text, color, transform, slider) ra Essential Graphics — **bắt buộc TRƯỚC khi export MOGRT** vì properties không exposed = MOGRT cứng (editor không sửa được) | ✅ DONE 2026-05-22 | same |
| 0.4 | E2E smoke test on live AE | Test 3 tool với comp `Thế Giới Lọc Tổng`: validator detect đúng font + missing EG; inspect tìm 5 properties; add_property trả full data; re-validate báo valid=true 0 warnings | ✅ DONE 2026-05-22 | manual |

## Tiêu chí xong Phase 0

- [x] Validator detect đủ 6 limitation — verified trên comp test
- [x] Có thể expose Source Text + color + transform của 1 layer ra Essential Graphics — verified 5 properties exposed
- [x] Smoke test pass — comp `Thế Giới Lọc Tổng` đạt `valid: true`, 0 errors, 0 warnings

## Lessons learned

1. **host.jsx đã wrap `app.beginUndoGroup`/`endUndoGroup` cho mọi command.** Generator KHÔNG được wrap chồng — nested `endUndoGroup()` ở cuối ăn mất return value, eval ra undefined.
2. **AE warning dialog modal sẽ freeze CEP bridge polling thread.** MỌI generator phải bọc `app.beginSuppressDialogs()` + `app.endSuppressDialogs(false)` để biến warning thành exception bắt được, không pop modal.
3. **AE indexing 1-based cho `getMotionGraphicsTemplateControllerName(i)`.** Code defensive: thử cả 0 và 1 base, lấy base nào trả nhiều name hợp lệ hơn — survive Adobe đổi convention.
4. **Validator passes Vietnamese comp names qua bridge OK** (Unicode escaped đúng `ế` cho `ế`).
