# Cầu nối AE → MOGRT → Premiere

> **Tài liệu này giải thích:** một comp dựng trong After Effects đi qua những bước
> nào để thành file `.mogrt` mà Premiere đặt lên timeline + sửa được. Đây là
> "con đường chính" của pipeline TGLT (MOGRT-first — Premiere 2024+ đã gỡ Title
> Designer cũ, nên MOGRT là cách duy nhất đưa đồ hoạ AE sang Premiere có thể sửa).
>
> Đối tượng: dev / Claude session sau. Bản giải thích đời thường cho người dùng
> cuối: xem `non-editor-vi.md` + skill `tglt-ae-glossary`.

## Sơ đồ tổng quát

```
[1] Dựng comp trong AE         →  create_composition + add_* + animate
[2] Mở property ra chỉnh nhanh →  add_property_to_essential_graphics
[3] Kiểm tra trước khi xuất    →  validate_for_mogrt_export  (+ audit_project_health)
[4] Xuất .mogrt                →  export_as_mogrt
        ↓ file .mogrt trên đĩa
[5] Premiere nhập + đặt timeline → mcp__premiere-pro__import_mogrt (+ set_mogrt_property)
```

Mỗi MOGRT chỉ "đẹp + sửa được trong Premiere" khi qua đủ bước **2 + 3**. Bỏ bước 2
→ file xuất ra vẫn chạy nhưng **Premiere không sửa được gì** (không có ô nào để đổi
chữ/màu). Bỏ bước 3 → dễ dính 6 lỗi MOGRT (xem dưới) làm hỏng trên máy khác.

---

## Bước 1 — Dựng comp

Dùng các tool dựng quen thuộc (`create_composition`, `add_text_layer`,
`add_shape_layer`, `create_lower_third_v2`, `create_callout_v2`, `apply_brand_kit_tglt`…).

Lưu ý ngay từ bước này, để bước 3 không báo lỗi:
- **Font**: dùng font an toàn (`set_vietnamese_font_safe` / `set_default_font_tglt`). MOGRT mang theo font Adobe Fonts ổn; font cài máy lẻ dễ mất trên máy khác.
- **Hiệu ứng**: ưu tiên hiệu ứng Adobe (matchName bắt đầu `ADBE`). Hiệu ứng bên thứ ba (Trapcode, Video Copilot…) sẽ **mất** trên máy không cài plugin → nên pre-render lớp đó thành hình.
- **Blending mode**: giữ lớp ở Normal khi có thể (MOGRT chỉ nhận 1 blending mode tổng).
- **Expression tham chiếu comp khác** (`comp("...")`) sẽ **gãy** khi AE làm phẳng comp lúc xuất.

## Bước 2 — Mở property ra Essential Graphics (BẮT BUỘC để sửa được)

MOGRT sửa được trong Premiere **chỉ ở những property mình chủ động "expose"**.

```
inspect_essential_graphics_panel   → xem comp đã expose gì chưa
add_property_to_essential_graphics  → mở từng property: "Source Text", "Position",
                                       "Scale", "Opacity", màu của hiệu ứng, slider…
group_mogrt_properties              → gom + đặt tên nhóm cho gọn (tùy chọn)
```

Property hay expose nhất: **Source Text** (đổi chữ), **màu** (qua expression control /
color picker), **vị trí / tỉ lệ**. Comp **0 property expose** → xuất vẫn ra file nhưng
**vô dụng để sửa** (tool sẽ trả `egWarning`).

Để tạo ô điều khiển đẹp cho người sửa: `add_mogrt_slider_range`,
`add_mogrt_color_picker`, `add_mogrt_dropdown_control`, `add_mogrt_checkbox`.

## Bước 3 — Kiểm tra trước khi xuất

```
validate_for_mogrt_export   → quét 6 điều kiện làm hỏng MOGRT (L1–L6)
audit_project_health        → quét cả project: footage thiếu / font thiếu /
                              hiệu ứng thiếu / expression lỗi / comp hỏng
```

**6 lỗi MOGRT (validate_for_mogrt_export):**

| Mã | Lỗi | Cách tránh |
|---|---|---|
| L1 | Hiệu ứng bên thứ ba (non-Adobe) | Pre-render lớp đó ra hình/sequence |
| L2 | Blending mode ≠ Normal | Đưa về Normal hoặc precomp lại |
| L3 | Expression trỏ comp khác | Gộp về 1 comp, bỏ tham chiếu chéo |
| L4 | Font cài máy lẻ | Dùng Adobe Fonts hoặc font an toàn TGLT |
| L5 | Audio + co giãn thời lượng | Tránh để audio trong MOGRT co giãn |
| L6 | Phiên bản: Premiere phải ≥ AE đã xuất | Xuất từ AE bản tương thích |

Nên chạy `audit_project_health` ngay trước khi xuất để chắc không có footage/font
thiếu lẫn vào MOGRT.

## Bước 4 — Xuất .mogrt

```
export_as_mogrt   → gọi CompItem.exportAsMotionGraphicsTemplate
```

Hành vi đã verify live (AE 26.2.1) — **quan trọng**:
- Tham số path là **THƯ MỤC đích**, KHÔNG phải đường dẫn file. AE tự đặt tên file theo `comp.motionGraphicsTemplateName` (mặc định "Untitled" → tool set tên rõ ràng).
  - Truyền nhầm `.../foo.mogrt` (đường dẫn file) → AE tạo *folder* tên `foo.mogrt` rồi bỏ `Untitled.mogrt` vào trong (sai).
- Mặc định ra `~/Documents/ae-mcp-output/mogrt/<compName>.mogrt`.
- Gọi xong **comp reference bị vô hiệu** (AE làm phẳng/nhân bản comp bên trong) — mọi `comp.*` sau đó sẽ lỗi "Object is invalid". Phải đọc các thông số comp TRƯỚC khi gọi.
- Không truyền path → AE mở hộp thoại tương tác làm **treo cầu nối CEP** → tool luôn truyền path tường minh.
- Comp 0 property Essential Graphics + suppress dialog → AE trả false (từ chối xuất) → tool báo `egWarning`.

## Bước 5 — Premiere nhập + đặt lên timeline

Sang phía Premiere (premiere-pro-mcp). MOGRT **không cần** bridge riêng — điều phối
ở tầng Claude là đủ.

```
mcp__premiere-pro__import_mogrt              → nhập file .mogrt vừa xuất
mcp__premiere-pro__import_mogrt_from_library → nhập từ catalog /Volumes/Hi  # TGLT drive — path khác nhau mỗi máy
mcp__premiere-pro__set_mogrt_property        → đổi chữ/màu/giá trị các ô đã expose
mcp__premiere-pro__get_mogrt_properties      → xem MOGRT có những ô nào sửa được
```

Đặt vào track + thời điểm mong muốn bằng các tool timeline Premiere (vd `add_to_timeline`).

---

## Lỗi thường gặp & cách xử lý

| Triệu chứng | Nguyên nhân | Xử lý |
|---|---|---|
| MOGRT nhập vào Premiere nhưng **không có ô nào sửa** | Bỏ bước 2 (chưa expose property) | Quay lại AE, `add_property_to_essential_graphics`, xuất lại |
| Chữ/đồ hoạ **mất** trên máy khác | Font cài lẻ (L4) hoặc hiệu ứng bên thứ ba (L1) | Đổi font an toàn / pre-render lớp hiệu ứng |
| `export_as_mogrt` trả `egWarning`, file không ra | Comp 0 property expose | Expose ≥ 1 property rồi xuất lại |
| Cầu nối **treo 60s** lúc xuất/mở project | Hộp thoại AE bật ngầm (Save As / chọn file / font thiếu) | Sang AE bấm Cancel/Close; luôn truyền path tường minh |
| Tên file `.mogrt` là "Untitled" | `motionGraphicsTemplateName` chưa set | Tool đã set tự động; nếu tự gọi script nhớ set tên trước |

## Liên quan
- Bản đời thường cho người dùng: `non-editor-vi.md`
- Giải thích từng thuật ngữ: skill `tglt-ae-glossary`
- Skill dựng MOGRT từ ý tưởng: `tglt-ae-from-idea`
- Đặt MOGRT lên timeline Premiere: `tglt-graphics-mogrt`
