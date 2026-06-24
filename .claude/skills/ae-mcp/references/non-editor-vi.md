# After Effects MCP cho người không phải editor — bản tiếng Việt đời thường

> **Tài liệu này là gì?** Bản "dịch" của `SKILL/SKILL.md` (vốn viết bằng tiếng Anh
> kỹ thuật cho dev) sang tiếng Việt đời thường, cho người **không rành dựng phim**.
> Mục tiêu: anh/chị hiểu After Effects MCP làm được gì và **diễn đạt mong muốn thế nào** để
> Claude tự dựng — không cần biết After Effects.
>
> Cần tra 1 từ khó? → skill `tglt-ae-glossary`. Muốn dựng đồ hoạ/MOGRT thật? →
> skill `tglt-ae-from-idea` (hỏi 5 câu rồi tự dựng).

## After Effects MCP làm được gì? (nói cho dễ hiểu)

After Effects là phần mềm dựng đồ hoạ chuyển động (chữ chạy, logo bay, khung
chú thích, hiệu ứng…). After Effects MCP cho phép **Claude điều khiển After Effects giúp
anh/chị** — anh/chị mô tả bằng lời, Claude bấm máy.

Anh/chị **không cần** mở After Effects hay biết thao tác. Chỉ cần nói mong muốn
như đang nhờ một bạn editor: *"Làm cho tôi dòng chữ tên + chức danh hiện ở góc
dưới, kiểu hiện đại, màu thương hiệu."*

## Cách diễn đạt mong muốn (quan trọng nhất)

Claude cần 3 thứ để dựng đúng. Cứ nói tự nhiên, thiếu đâu Claude hỏi lại:

1. **Cái gì** — chữ gì, logo nào, khung loại nào (tên góc dưới, tựa đề, chú thích…).
2. **Trông sao** — phong cách (hiện đại / sang / trẻ trung), màu, to nhỏ.
3. **Dùng ở đâu** — video ngang (YouTube) hay dọc (TikTok/Reels), dài bao lâu.

Ví dụ một câu đủ ý:
> "Làm khung tên góc dưới cho anh Đức – Kỹ sư lọc nước, kiểu hiện đại tối giản,
> tông xanh thương hiệu, cho video ngang, hiện khoảng 4 giây."

## Những thứ Claude dựng được (menu việc)

| Anh/chị muốn… | Cứ nói kiểu… |
|---|---|
| **Khung tên góc dưới** (giới thiệu người) | "làm lower third cho [tên] – [chức danh]" |
| **Tựa đề mở đầu** | "làm tựa đề lớn 'Hướng dẫn lắp máy lọc'" |
| **Khung chú thích / popup** | "bật chú thích mũi tên chỉ vào cái van, ghi 'Van xả đáy'" |
| **Logo bay vào** | "cho logo TGLT hiện ra đầu video, có hiệu ứng" |
| **Chữ chạy/hiện dần** | "cho dòng chữ này hiện từng chữ một (kiểu đánh máy)" |
| **Số liệu / thanh biểu đồ** | "làm thanh số liệu '99% lọc sạch' chạy lên" |
| **Đổi màu theo thương hiệu** | "áp bộ màu thương hiệu TGLT vào" |
| **Xuất file để đăng / để dựng tiếp** | "xuất ra file mp4 để đăng" / "xuất bản gốc chất lượng cao" |

> Đa số đồ hoạ làm xong sẽ thành **MOGRT** — một "gói mẫu" mang sang Premiere là
> sửa chữ/màu được ngay. (MOGRT là gì? hỏi skill `tglt-ae-glossary`.)

## Quy trình ngầm (Claude tự lo, anh/chị không cần nhớ)

Khi anh/chị đặt một yêu cầu, bên trong Claude thường làm theo các bước:

1. **Dựng khung** kích thước + thời lượng phù hợp (ngang/dọc, mấy giây).
2. **Thêm chữ / hình / logo** và sắp xếp.
3. **Tạo chuyển động** (hiện ra, chạy, mượt mà tự nhiên).
4. **Áp màu thương hiệu** nếu cần.
5. **Mở các ô sửa nhanh** (để sau này đổi chữ/màu trong Premiere mà không phải dựng lại).
6. **Kiểm tra** (font có thiếu không, có gì hỏng không) trước khi giao.
7. **Xuất file** (mp4 để đăng, hoặc gói MOGRT để dựng tiếp).

Anh/chị chỉ cần xem kết quả và bảo "ưng" hay "đổi chỗ này".

## Vài lưu ý thực tế (nói trước cho đỡ ngỡ)

- **Đổi chữ/màu sau này rất dễ.** Nếu đã làm dạng MOGRT, sang Premiere gõ lại chữ
  là xong, không cần đụng After Effects.
- **Font tiếng Việt**: Claude tự chọn font hiển thị tốt dấu tiếng Việt; nếu thấy
  chữ bị mất dấu, báo lại để đổi font an toàn.
- **Hiệu ứng "đặc biệt" (tách nền, xoá vật, bám phẳng)**: một số việc After Effects
  bắt **làm tay trong phần mềm** — Claude không bấm hộ hoàn toàn được. Khi gặp,
  Claude sẽ nói rõ "đến bước này anh/chị (hoặc editor) cần thao tác trong AE".
- **Xuất file lâu**: render (kết xuất ra file) tốn thời gian tùy độ dài/độ nét.
  Video càng dài, càng nét thì càng lâu.
- **Định dạng xuất**:
  - Đăng mạng → **mp4 (H.264)**: nhẹ, hợp YouTube/Facebook/TikTok.
  - Lưu gốc / dựng tiếp → bản **chất lượng cao** (ProRes/Lossless): nặng hơn nhiều.
  - Cần **nền trong suốt** (dán hình lên video khác) → **chuỗi ảnh PNG có alpha**.

## Khi nào dùng skill nào

- **Hỏi nghĩa một từ** ("track matte là gì?") → `tglt-ae-glossary`
- **Muốn dựng đồ hoạ/MOGRT mới** → `tglt-ae-from-idea` (Claude hỏi 5 câu rồi dựng)
- **Dựng nguyên video trên Premiere** (cắt, ghép, nhạc, màu…) → `tglt-video-editing`
- **Tìm đồ hoạ có sẵn trước khi làm mới** → `tglt-asset-library`

## Quy ước (cho Claude)
- Người dùng **không phải dân kỹ thuật/editor** → giải thích jargon trong ngoặc, viết như cho người ngoài ngành (memory `user-non-technical`).
- Trả lời **tiếng Việt** (memory `feedback-language-vietnamese`).
- Chi tiết kỹ thuật pipeline AE → MOGRT → Premiere: xem `ae-to-mogrt-bridge.md`.
