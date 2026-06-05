# Phase 1 — Core Export Pipeline

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-23 · Commit `c28d5b0` · 4/4 verified live (AE 26.2.1x2)

**Mục tiêu:** AE dựng xong → ra file `.mogrt` hoặc MP4 đúng chuẩn, đặt vào folder shared cho Premiere MCP đọc.

## Task

| # | Tool | Mô tả | Trạng thái | File |
|---|---|---|---|---|
| 1.1 | `export_as_mogrt` | Gọi `comp.exportAsMotionGraphicsTemplate(overwrite, FOLDER)`. Set `comp.motionGraphicsTemplateName` để đặt tên file. Output → `~/Documents/ae-mcp-output/mogrt/`. Surface `egWarning` nếu 0 property exposed (AE từ chối export, trả false). | ✅ DONE 2026-05-22 | `src/ae-integration/generators/exportGenerators.ts` |
| 1.2 | `render_composition` | Native `renderQueue.render()` — H.264, Lossless, sequence. **KHÔNG** dùng `queueInAME` (broken macOS). Snapshot queue → set user's other items `render=false` → render ta → restore. Blocks CEP bridge synchronously. | ✅ DONE 2026-05-23 | same |
| 1.3 | `list_render_presets` | Enumerate `rqi.templates` (RS) + `rqi.outputModule(1).templates` (OM) qua temp render-queue item, cleanup sau. | ✅ DONE 2026-05-23 | same |
| 1.4 | `get_output_folder` | Resolve `~/Documents/ae-mcp-output[/subfolder]`, tạo nếu missing, list contents. Premiere MCP đọc cùng root. | ✅ DONE 2026-05-23 | same |
| 1.5 | E2E test: AE dựng lower-third → export MOGRT → Premiere MCP `import_mogrt` → đặt vào timeline | Chứng minh pipeline end-to-end | ✅ DONE 2026-05-22 (commit c28d5b0) | manual smoke trên AE 26.2.1x2 + Premiere 26.2.2 |

## Tiêu chí xong Phase 1

- [x] 1 lệnh duy nhất từ Claude: "tạo lower-third X" → ra file `.mogrt` ở `~/Documents/ae-mcp-output/mogrt/<name>.mogrt` — ✅ verified `TGLT Lower Third.mogrt` (20701 bytes, zip hợp lệ: project.aegraphic + thumb.mp4 + definition.json + thumb.png)
- [x] Premiere MCP `import_mogrt(path)` đọc được file đó và đặt vào timeline — ✅ verified: import vào "SANDBOX - MCP Test", clip "TGLT Lower Third", `clientControls` có đúng 1 text control (Source Text) editable
- [x] Render `.mp4` / `.mov` hoạt động không qua AME — ✅ verified Lossless preset render comp 640×360/0.1s → `smoke_phase1_lossless.mov` 1.04 MB trong 215ms, status RQItemStatus.DONE.

## Lessons learned (`exportAsMotionGraphicsTemplate`)

1. **Tham số path là FOLDER, KHÔNG phải file path.** AE tạo folder nếu chưa có rồi ghi `<comp.motionGraphicsTemplateName>.mogrt` vào trong. Truyền `.../foo.mogrt` → AE tạo *thư mục* `foo.mogrt` chứa `Untitled.mogrt`. Generator phải truyền folder + set `comp.motionGraphicsTemplateName` để đặt tên file.
2. **Tên file mặc định = "Untitled".** Phải set `comp.motionGraphicsTemplateName` (settable, verified) TRƯỚC export để có tên dự đoán được.
3. **Call này INVALIDATE comp reference.** AE flatten/duplicate comp nội bộ → mọi `comp.*` SAU export ném `ReferenceError: Object is invalid`. Phải capture `comp.name` + `motionGraphicsTemplateControllerCount` vào biến TRƯỚC khi gọi.
4. **comp 0 property exposed → AE trả `false` (từ chối export) khi dialog bị suppress**, để lại thư mục `.mogrt` rỗng. Generator surface `egWarning` + `success:false`.
5. **Export ghi project sidecar tạm cạnh project gốc** (`<proj>.<pid>.<n>.aep`). Nếu folder project không ghi được (vd project mở từ `/tmp` đã bị xoá) → fail. Project phải save ở folder ghi được.
6. **AE bind filename = `motionGraphicsTemplateName`** — không thể đặt filename trên đĩa khác display name trong Premiere.

## Production-flow test record (2026-05-23, AE 26.2.1x2 + Premiere 26.2.2)

Lower-third TGLT thật (1920×1080, 5s @30fps, font SVN-Gilroy + BeVietnamPro-Regular, brand color #C81030, 3 layers shape+text+text, animation slide-in, 3 EG controls):

| Stage | Output | Size | Wall time |
|---|---|---:|---:|
| validate_for_mogrt_export | 0 errors / 0 warnings / 2 info (L4 font local, L6 ver compat) | — | ~200ms |
| export_as_mogrt | `TGLT Lower Third — Chuyen Gia.mogrt` (em-dash Unicode) | 89.2 KB | ~600ms |
| render_composition Lossless | `tglt_lt_lossless.mov` | 13.68 MB | 2698ms |
| render_composition H.264 15Mbps | `tglt_lt_h264_15mbps.mp4` | 0.51 MB | 2560ms |
| import_mogrt → Premiere SANDBOX | clip "TGLT Lower Third — Chuyen Gia" | — | — |
| MOGRT clientControls inspect | 3 controls (Bar Color type=4, Subtitle type=6, Name type=6) | — | — |

Unicode em-dash + dấu tiếng Việt round-trip qua AE→zip→Premiere import→clientControls 100% không corrupt.

## Pattern orchestration (Claude làm, không cần build tool)

```
User: "Thêm lower-third giới thiệu chuyên gia Nguyễn A vào timeline Premiere ở 0:15"
  ↓
Claude:
  1. ae-mcp: create_composition(...)
  2. ae-mcp: create_lower_third(...) + add_property_to_essential_graphics(text)
  3. ae-mcp: validate_for_mogrt_export() → OK
  4. ae-mcp: export_as_mogrt() → ~/Documents/ae-mcp-output/mogrt/lt_001.mogrt
  5. premiere-pro-mcp: import_mogrt(path="...lt_001.mogrt", insertion_bin="Graphics")
  6. premiere-pro-mcp: add_to_timeline(item, track="V2", time="0:15")
  7. premiere-pro-mcp: set_mogrt_property("Source Text", "Nguyễn A — Chuyên gia lò nướng")
```
