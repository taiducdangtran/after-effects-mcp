# Bugs & Notes — After Effects MCP smoke test

Ngày: 2026-05-22
Môi trường: AE 26.2.1x2 trên macOS
Phạm vi (đợt smoke gốc 2026-05-22): **68 tool** (3 Phase 0 + 65 tool cũ), chạy live trong project throwaway `smoke-test` để cô lập. _Nay repo có **140 tool** — Phase 6–9 KHÔNG nằm trong log smoke này; lesson/bug Phase 6+ ghi rải trong `docs/phases/`._

---

## 📑 MỤC LỤC BUG (#1–#13, #12 bỏ trống) — trạng thái hiện tại

> Bảng tra nhanh. Phân tích root-cause + fix từng bug ở **[bugs-history.md](bugs-history.md)** (sắp theo thứ tự **phát hiện**). **Số hiệu bug được code trích dẫn ~20 chỗ — KHÔNG đổi, KHÔNG tái dùng số cũ.**

| ID | Tool | Mức độ | Trạng thái | Cách fix |
|---|---|---|---|---|
| #1 | `save_project` (modal treo) | High | ✅ FIXED + verify live | suppress dialog ở host.jsx |
| #2 | `add_shape_layer` star | Med | ✅ FIXED + verify live | baked path (`computeStarVertices`) |
| #3 | `precompose_layers` (báo lỗi sai) | Med | ✅ FIXED + verify live | guard `.source.id` |
| #4 | `set_keyframe` (giá trị mảng) | Med-High | ✅ FIXED + verify live | schema `value` cho phép array |
| #5 | object literal trần → SyntaxError | High | ✅ FIXED + verify live | dùng `generateResultObject()` |
| #6 | `reorder_effects` (invalid ref) | Med | ✅ FIXED + verify live | thao tác theo index |
| #7 | `collect_files` (không tạo folder) | Med | ✅ FIXED + verify live | `aemcpEnsureFolder` + `normalizeMacPath` |
| #8 | temporal ease trên spatial property | Med | ✅ FIXED + verify live | đọc length từ `keyInTemporalEase` |
| #9 | `link_properties` (expression hỏng) | Med | ✅ FIXED + verify live | `EXPRESSION_ACCESSORS` |
| #10 | `close_project(save)` Untitled treo | High | ✅ FIXED — generator-verify; live hoãn ✝ | guard `app.project.file` |
| #11 | `apply_lut(standalone)` treo bridge | High | ✅ FIXED + **live-verify 2026-06-04** (116ms throw, no hang) | retire param `standalone` |
| #13 | `create_infographic_bar` / `lower_third_v2` (scale pop) | Low | ✅ Convention (Phase 2.6) | linear keyframe cho Scale đa-chiều (cùng họ #8) |

\* (cũ) #10/#11 sửa code 2026-05-24.
✝ **#10 re-test 2026-06-04:** guard verify ở generator (`if (!app.project.file) throw` đứng TRƯỚC `close(SAVE_CHANGES)`). Live test cần project **Untitled** → hoãn để tránh đóng project thật đang mở; cùng pattern với #1 (đã verify live). **#11 re-test 2026-06-04:** live PASS — `apply_lut(standalone:true)` ném lỗi "disabled (bug #11)" trong 116ms, bridge sống, không file-picker (xưa treo 60s).

### 🔢 Quy tắc đánh số
- Bug đánh số tăng dần. **Bug mới tiếp theo = #14** (#12 là số bỏ trống — chưa từng được cấp; #13 dùng từ Phase 2.6). Không đổi / không tái dùng số cũ.
- ✅ _(Đã xử 2026-06-04)_ "bug #13" mà code trích nay có **mục #13 chính thức** trong [bugs-history.md](bugs-history.md).

### ⚙️ Lưu ý vận hành (cập nhật 2026-06-04)
- Các link `[file:line]` trong các bug (ở bugs-history.md) là vị trí **lúc phát hiện** (trước refactor barrel 2026-06-04). Tên file/dòng có thể đã đổi: `effectsGenerators.ts` → `effectsCoreGenerators.ts` / `effectsVfxGenerators.ts`; `stdio-server.ts` → `src/tools/*`. **Số hiệu bug giữ nguyên.**
- Nạp dist mới: `pkill node` nay **bị hook chặn** → dùng **/restart Claude Code** (các mục cũ còn ghi `pkill` là lịch sử).

---

## 📜 Chi tiết & lịch sử đầy đủ

Phân tích root-cause + fix từng bug, các vòng smoke/re-test, modal-dialog audit
→ **[bugs-history.md](bugs-history.md)**. (Tách 2026-06-04 để file này gọn như sổ tra.)
