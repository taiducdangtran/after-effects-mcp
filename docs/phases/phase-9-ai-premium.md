# Phase 9 — AI Premium (lean / Claude-as-the-model)

> **Status:** ✅ **DONE (phần AE) 2026-06-04** — **3/3 tool AE** (9.3 + 9.1 + 9.4, smoke pass live AE 26.2.1). 9.2 auto rough-cut: 2 primitive đã ship ở premiere-pro-mcp v1.2.70, còn recipe skill `tglt-cut-rhythm` + e2e test (việc Premiere). Approach **Lean**.
> **Tiền đề:** Phase 0–8 DONE. Tổng sau Phase 9 AE: **141 tool**. Scope chốt + 3 tool ship cùng ngày 2026-06-04.
>
> **Đã ship:** `apply_motion_recipe` (`0b410d5`) · `generate_subtitles_from_transcript` (`3b6f324`) · `suggest_color_grade` (`92e4097`). Phase 9 +3 tool AE → tổng **141 tool** (số chuẩn live `tools/list`; "145" cũ là grep đếm dư).

## Nguyên tắc kiến trúc (quyết định nền tảng)

Phase 9 đi hướng **LEAN — Claude chính là "AI model", KHÔNG xây hạ tầng AI mới trong server.**

Lý do (verify live 2026-06-04):
- Server After Effects MCP hiện **thuần IPC file** — không subprocess, không gọi API, dep chỉ `@modelcontextprotocol/sdk` + `winston` + `zod`. Thêm Whisper/image-classifier = hạ tầng mới + dep + chi phí + bảo trì.
- **Claude đã trong vòng lặp** và **đọc được ảnh PNG** (tool Read xem ảnh trực quan) → phần "suy nghĩ" (chọn easing, đọc mood màu, viết phụ đề) là việc của Claude, không cần model riêng.
- **Speech-to-text đã có ở Premiere** (`mcp__premiere-pro__transcribe_sequence`) → không xây Whisper trong After Effects MCP.
- AE có **`CompItem.saveFrameToPng(time, file)`** → export 1 frame để Claude xem, không cần render queue nặng.

**Hệ quả:** tool Phase 9 phần lớn là (a) cầu nối đưa dữ liệu cho Claude xem/quyết, (b) thực thi quyết định của Claude một cách xác định. KHÔNG có model nhúng, KHÔNG phí API bắt buộc.

> Nếu sau này thật sự cần chạy AI độc lập (không qua Claude/Premiere) → mở "Phase 9-Heavy" riêng (Whisper subprocess + classifier). Hiện KHÔNG làm.

---

## 9.1 — Phụ đề động từ transcript (After Effects MCP)

**Làm gì:** Biến một transcript (đoạn lời + mốc thời gian) thành lớp chữ phụ đề đồng bộ thời gian / MOGRT kinetic-typography trong AE, có style thương hiệu TGLT.

**Nguồn transcript (lean, không Whisper):**
1. Premiere `transcribe_sequence` → xuất caption → Claude đọc segments, hoặc
2. User dán SRT/VTT / gõ tay đoạn lời + mốc.

**Tool mới:**
- `generate_subtitles_from_transcript` — input: `segments[]` (`{text, startSec, endSec}`) hoặc `srtPath` + `style` (`plain` | `word_by_word` | `karaoke`) + brand styling (font an toàn VN, màu, vị trí). Tạo lớp text có in/out keyframe đúng mốc, hoặc 1 comp phụ đề để export MOGRT.
- (tùy chọn) `import_srt_as_text_layers` — parse SRT/VTT → gọi generator trên.

**Khả thi:** CAO. Chỉ là text layer + keyframe timing + brand styling (tái dùng `add_text_layer_advanced`, `set_vietnamese_font_safe`, keyframe tools). STT nằm ở Premiere.

**Giá trị TGLT:** CAO — video review/explainer cần phụ đề.

**Acceptance:** transcript 10 câu → 10 lớp/segment phụ đề hiện đúng mốc ±1 frame, font hiển thị đủ dấu tiếng Việt, export được .mogrt.

---

## 9.3 — Thư viện công thức motion (After Effects MCP)

**Làm gì:** Người dùng tả chuyển động bằng lời ("bay vào từ trái, bounce nhẹ rồi đứng") → Claude map sang một **recipe** đặt tên → tool áp keyframe + easing chuẩn một cách xác định.

**Tool mới:**
- `apply_motion_recipe` — input: layerRef + `recipe` (tên) + `direction`/`distance`/`intensity`/`duration`. Áp pattern keyframe/expression tương ứng.

**Catalog recipe (entrance / exit / emphasis):**
- Entrance: `slide_in_left|right|up|down`, `pop_in`, `bounce_in`, `elastic_scale_in`, `fade_up`.
- Exit: `slide_out_*`, `pop_out`, `fade_down`.
- Emphasis: `overshoot_pulse`, `wiggle_subtle`, `breathe_loop`.
- Text: nối với `create_text_animator` (typewriter/wave) đã có.

**Khả thi:** CAO — dựng trên `set_keyframe_advanced` (easing bezier), `apply_expression_template` (bounce/overshoot/springy đã có), `create_text_animator`. 9.3 = lớp **đặt tên + chuẩn hoá easing** phía trên những thứ này. Em (Claude) lo phần "lời → recipe + tham số".

**Giá trị TGLT:** CAO — tái dùng cho mọi video, đồng bộ "ngôn ngữ chuyển động" thương hiệu.

**Acceptance:** "bay vào từ trái bounce nhẹ" → layer có Position keyframe từ ngoài khung vào + overshoot easing, đứng yên sau ~0.6s; gọi lại cùng recipe trên layer khác ra kết quả nhất quán.

---

## 9.4 — Gợi ý color grade + LUT (After Effects MCP, Claude-in-loop)

**Làm gì:** Export 1 frame tham chiếu → **Claude XEM ảnh thật** (Read PNG) → suy luận mood/phơi sáng/cân bằng trắng → áp Lumetri + gợi ý LUT từ catalog TGLT.

**Tool mới:**
- `suggest_color_grade` — input: comp/layer + `time`. Dùng `CompItem.saveFrameToPng(time, file)` xuất frame ra path cố định, trả `{ framePath, lutCatalog[] (8 .cube TGLT), compInfo }`. KHÔNG tự chấm điểm màu — chỉ "dọn bàn" cho Claude.

**Luồng (lean):**
1. Claude gọi `suggest_color_grade` → có `framePath`.
2. Claude `Read(framePath)` → **thấy ảnh**.
3. Claude suy luận → gọi `apply_lumetri` (auto) + đề xuất LUT.

**Lưu ý thật (đã học P5c):** ExtendScript KHÔNG auto-load .cube → LUT vẫn best-effort (`apply_lut` trả `manualSteps`). Nên 9.4 = Lumetri tự động + **khuyến nghị** LUT (editor load tay), không hứa auto-LUT.

**Khả thi:** TRUNG BÌNH-CAO — `saveFrameToPng` + Read ảnh + `apply_lumetri` đều sẵn. Rủi ro: chất lượng gợi ý tùy frame đại diện; LUT best-effort.

**Acceptance:** frame ngả ấm/cháy sáng → Claude xem + hạ exposure/cân WB qua Lumetri, đề xuất 1 LUT phù hợp trong 8 .cube; trước/sau khác rõ.

---

## 9.2 — Auto rough-cut (PREMIERE-MCP, không phải AE)

**Nhìn nhận đúng:** "auto-edit" (cắt theo lời/silence/scene) thuộc **Premiere**, không phải AE (AE là đồ-hoạ-chuyển-động). Premiere-MCP **đã có gần đủ**: `transcribe_sequence`, `scene_edit_detection`, `add_markers_from_beat_list`, `cut_to_markers`, `build_rough_cut_from_script`, `razor_*`, `ripple_delete`.

**Scope:** chủ yếu là **recipe điều phối Claude** dùng tool Premiere có sẵn:
1. `transcribe_sequence` → lấy lời + mốc.
2. Claude phát hiện đoạn im lặng / lạc đề → đánh marker.
3. `cut_to_markers` + `ripple_delete` → rough-cut.
4. (tùy) `scene_edit_detection` cho B-roll.

→ Có thể **0 tool AE mới**. Nếu thiếu, thêm 1 tool Premiere nhỏ (vd `mark_silences_from_transcript`). Viết thành 1 skill/recipe `tglt-ae-…`? Không — thuộc thư viện Premiere (`tglt-cut-rhythm` / `tglt-video-editing`).

**Acceptance:** clip thoại 2 phút có 3 quãng im → rough-cut bỏ đúng 3 quãng, giữ nội dung, không lệch tiếng-hình.

> 📄 **Spec đầy đủ cho Dev Premiere:** `~/premiere-pro-mcp/docs/plans/auto-rough-cut-spec.md` (2026-06-04). Phát hiện khi soạn spec: `transcribe_sequence` HỎNG (API `seq.transcribe` gỡ ở Pre 25.4) → transcript qua `get_captions`; lỗ hổng chính là thiếu primitive `ripple_delete_range` (xoá khoảng [start,end] + dồn gap giữ sync) — `ripple_delete` chỉ làm 1 clip. Tool mới đề xuất: `ripple_delete_range` (bắt buộc) + `analyze_transcript_gaps` (nên có).

---

## Tổng scope + tiến độ

| # | Tool | Repo | Trạng thái |
|---|---|---|---|
| 9.3 | `apply_motion_recipe` (8 recipe: slide/pop/fade/wiggle/breathe) | AE | ✅ DONE `0b410d5` — smoke PASS (keyframe + expression) |
| 9.1 | `generate_subtitles_from_transcript` | AE | ✅ DONE `3b6f324` — smoke PASS (3 segment, trim/fade/canh dưới, dấu VN OK) |
| 9.4 | `suggest_color_grade` (Claude-in-loop) | AE | ✅ DONE `92e4097` — smoke PASS (export frame + Claude Read ảnh + 8 LUT) |
| 9.2 | auto rough-cut | Premiere (recipe, ~0 tool AE) | 🟡 Premiere primitives DONE v1.2.70 (`ripple_delete_range` + `analyze_transcript_gaps`); còn recipe skill `tglt-cut-rhythm` + e2e test |
| 9.1b | `import_srt_as_text_layers` | AE | ✅ DONE 2026-06-04 — đọc .srt/.vtt → subtitle layers (tái dùng generate_subtitles). Registry 141 tool. **Live verify:** comp nháp + .srt 2 cue → 2 text layer trim đúng (1–3.5s / 5–7s), dấu VN OK. |

**Phần AE của Phase 9 = DONE (3 tool AE; tổng live 141).** 9.2 thuộc Premiere — chủ yếu điều phối tool sẵn có (`transcribe_sequence` + `scene_edit_detection` + `cut_to_markers` + `ripple_delete`), để làm khi cần như 1 recipe/skill, không phải tool AE mới.

## Kết quả thực tế / phát hiện khi build (2026-06-04)

1. **`CompItem.saveFrameToPng` trên AE 26: tồn tại nhưng KHÔNG ghi file** (gọi không throw nhưng `file.exists` vẫn false). → `suggest_color_grade` tự fallback sang render-queue 1 frame qua `_HIDDEN X-Factor` (P8) — `method` trả "renderQueue". Fallback là đường chính thực tế.
2. **Claude Read ảnh frame OK** — xác nhận luồng Claude-in-loop chạy: tool export → Claude `Read(framePath)` thấy ảnh → suy luận grade.
3. **Path LUT thật: `/Volumes/Hi/EDITOR/...`** (KHÔNG có `#`). MAP.md/asset-library ghi `#EDITOR` là cũ. 8 file Sony S-Log3 `.cube` ở `…/TÀI NGUYÊN/Sony S-Log3 to Rec.709/`.
4. **Motion recipe**: keyframe an toàn MOGRT; expression (wiggle/breathe) tự-chứa, `expressionError` null.
5. **Subtitle**: point text không wrap → segment ngắn; font mặc định AE đã hỗ trợ dấu VN (vẫn nên `set_vietnamese_font_safe` để chắc).

## Rủi ro & ranh giới

- **Không hứa auto-LUT** (ExtendScript không load .cube) — chỉ Lumetri auto + khuyến nghị LUT.
- **Chất lượng gợi ý** phụ thuộc Claude + frame/transcript đại diện → luôn cho người dùng override dễ.
- **Auto-edit là Premiere** — đừng nhồi vào After Effects MCP.
- **Không scope-creep sang Heavy** (Whisper/classifier nhúng) trừ khi có nhu cầu chạy độc lập rõ ràng.

## Reference
- Plan gốc: [`docs/plans/archive/mcp-server-upgrade-phase-b-origin.md`](../plans/archive/mcp-server-upgrade-phase-b-origin.md)
- Học từ P7: `sampleImage` trả 0 ngoài pre-render → dùng `saveFrameToPng` + Read ảnh thay vì sample trong AE.
- Học từ P5c: `apply_lut` best-effort (manualSteps).
