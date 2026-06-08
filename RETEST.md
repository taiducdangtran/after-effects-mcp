# Hướng dẫn re-test sau khi fix 6 bug — After Effects MCP

> 📜 **Tài liệu lịch sử** — protocol re-test đợt bug #1–#7 (2026-05-22), giữ làm tham chiếu. Trạng thái bug hiện tại: xem [bugs.md](bugs.md) (bảng mục lục #1–#11). Quy trình test sống nay: `npm test` (Jest) + `npm run smoke`.

Ngày: 2026-05-22 · Môi trường gốc: AE 26.2.1x2 / macOS

Mục tiêu: xác nhận **9 tool** từng lỗi nay đã chạy sạch. Mỗi case có **input mẫu**, **kết quả mong đợi (PASS)** và **dấu hiệu vẫn lỗi (FAIL)**.

---

## BƯỚC 0 — Nạp lại code mới (BẮT BUỘC)

Code đã sửa nhưng AE/server **chưa nạp**. Phải làm đủ:

1. **Build lại server**:
   ```
   cd /Users/tai.ddtran/after-effects-mcp && npm run build
   ```
2. **KILL tiến trình node MCP cũ** — ⚠️ quan trọng nhất, đã từng vướng:
   reconnect client KHÔNG restart node; node cũ vẫn chạy code cũ trong RAM.
   ```
   pkill -f "after-effects-mcp/dist/index.js"
   ```
   (hoặc thoát hẳn Claude Code rồi mở lại để nó spawn server mới từ dist mới)
3. **Nạp lại host.jsx trong AE** — host.jsx chỉ nạp lúc panel mở:
   - Đóng panel **After Effects MCP** (`com.aemcp.panel`) rồi mở lại; không chắc thì **restart AE**.
4. Khởi động lại MCP client (Claude) để nạp schema mới (cần cho bug #4).

> Nếu bỏ bước 2/3, tool vẫn lỗi y cũ — **không phải fix sai**. Vòng test trước đã dính đúng cái bẫy node cũ này.

---

## BƯỚC 1 — Chuẩn bị sân test

Tạo môi trường sạch để khỏi đụng project thật:

1. `create_project` (hoặc mở project throwaway).
2. `create_composition` name=`reTest`, width=1920, height=1080, frameRate=30, duration=10.
3. `add_solid_layer` compName=`reTest`, name=`SolidA` (color tùy ý).
4. `add_solid_layer` compName=`reTest`, name=`SolidB`.

Sau bước này comp `reTest` có 2 layer (index 1 = SolidB ở trên, 2 = SolidA — AE thêm layer mới lên trên cùng). Dùng `list_layers` để xác nhận index trước mỗi test.

---

## BUG #5 — 4 tool từng trả `SyntaxError: Expected: ;`

### 1. `get_expression`
Trước tiên đặt expression để có cái mà đọc:
- `set_expression` compName=`reTest`, layerIndex=1, property=`opacity`, expression=`50 + 50`
- **Test:** `get_expression` compName=`reTest`, layerIndex=1, property=`opacity`

✅ PASS: trả object `{ property:"opacity", expression:"50 + 50", expressionEnabled:true, expressionError:null }`
❌ FAIL: `SyntaxError: Expected: ;`

### 2. `copy_effects`
Chuẩn bị: `apply_effect` compName=`reTest`, layerIndex=2 (SolidA), effect=`Gaussian Blur`.
- **Test:** `copy_effects` compName=`reTest`, sourceLayerIndex=2, targetLayerIndex=1

✅ PASS: `{ copiedEffects:["Gaussian Blur"], count:1 }`; `list_effects` layerIndex=1 thấy Gaussian Blur.
❌ FAIL: `SyntaxError: Expected: ;`

### 3. `import_folder`
Chuẩn bị thư mục có vài ảnh/video, ví dụ `/tmp/ae-import-test` (bỏ 1–2 file .png/.jpg vào).
- **Test:** `import_folder` path=`/tmp/ae-import-test`, recursive=false

✅ PASS: `{ folderId, folderName, importedCount: >=1, items:[...] }`; Project panel có folder mới.
❌ FAIL: `SyntaxError: Expected: ;`

### 4. `collect_files`
- **Test:** `collect_files` outputPath=`/tmp/ae-collect-test`, includeFootage=true

✅ PASS: `{ outputPath, collectedCount, files:[...] }`; thư mục `/tmp/ae-collect-test` được tạo, có file `.aep` bên trong.
❌ FAIL: `SyntaxError: Expected: ;`

> Dọn rác sau test: xóa `/tmp/ae-import-test`, `/tmp/ae-collect-test`.

---

## BUG #6 — `reorder_effects` từng trả `ReferenceError: Object is invalid`

Chuẩn bị: trên layerIndex=1 áp 2 effect:
- `apply_effect` compName=`reTest`, layerIndex=1, effect=`Gaussian Blur`
- `apply_effect` compName=`reTest`, layerIndex=1, effect=`Glow`
- `list_effects` layerIndex=1 → xác nhận có 2 effect (index 1, 2).

- **Test:** `reorder_effects` compName=`reTest`, layerIndex=1, effectIndex=2, newIndex=1

✅ PASS: `{ success:true, effectName:"Glow", newIndex:1 }`; `list_effects` cho thấy Glow giờ ở index 1.
❌ FAIL: `ReferenceError: Object is invalid`

---

## BUG #4 — `set_keyframe` giá trị mảng (position/scale)

> Cần đã restart MCP client để nạp schema mới.

### Scalar (kiểm soát — phải luôn OK)
- `set_keyframe` compName=`reTest`, layerIndex=1, property=`opacity`, time=0, value=`100`
- `set_keyframe` compName=`reTest`, layerIndex=1, property=`opacity`, time=1, value=`0`

### Mảng (đây là phần từng lỗi)
- `set_keyframe` compName=`reTest`, layerIndex=1, property=`position`, time=0, value=`[100, 100]`
- `set_keyframe` compName=`reTest`, layerIndex=1, property=`position`, time=1, value=`[1820, 980]`
- `set_keyframe` compName=`reTest`, layerIndex=1, property=`scale`, time=0, value=`[50, 50]`

✅ PASS: mỗi call trả `{ success... keyIndex, time, property }`; `get_keyframes` property=`position` thấy 2 key đúng giá trị.
❌ FAIL: `Unable to call setValueAtKey because of parameter 2. Value is not an array.`

> Nếu vẫn FAIL ở giá trị mảng → khả năng cao **chưa restart MCP client** nên schema cũ. Kiểm tra lại Bước 0.

---

## BUG #3 — `precompose_layers` từng báo lỗi sai dù chạy thành công

Cần ít nhất 2 layer (đã có SolidA/SolidB).
- **Test:** `precompose_layers` compName=`reTest`, layerIndices=`[1, 2]`, name=`PrecompReTest`, moveAttributes=true

✅ PASS: trả `{ success:true, name:"PrecompReTest", sourceCompId: <số> }` (KHÔNG lỗi); `list_layers` thấy 1 layer precomp; `list_compositions` thấy comp `PrecompReTest`.
❌ FAIL: `TypeError: undefined is not an object` (kể cả khi precomp đã được tạo — đó chính là bug cũ).

---

## BUG #2 — `add_shape_layer` shape=`star` (đã fix vòng 2)

### Các shape khác (kiểm soát — phải OK, giờ có fill xám mặc định)
- `add_shape_layer` compName=`reTest`, shape=`rectangle`, size={width:200,height:200}
- `add_shape_layer` compName=`reTest`, shape=`ellipse`, size={width:200,height:200}
- `add_shape_layer` compName=`reTest`, shape=`polygon`, points=6, outerRadius=200

✅ PASS: mỗi shape trả `{ index, name, shape }` và **nhìn thấy được trên canvas** (màu xám mặc định nếu không truyền fillColor).

### Star (phần từng lỗi)
- **Test:** `add_shape_layer` compName=`reTest`, shape=`star`, points=5, outerRadius=200, innerRadius=100

✅ PASS: trả `{ index, name, shape:"star" }`; trên canvas thấy **ngôi sao 5 cánh có màu** (không phải layer rỗng/vô hình). Mở Contents → Polystar, Type=Star, Outer Radius=200. **Inner Radius lý tưởng = 100**; nếu AE version vẫn ẩn property này thì inner radius giữ **mặc định** — vẫn ra hình sao hợp lệ, đó là PASS.
❌ FAIL: tool **trả lỗi** "property or a parent property is hidden" / tạo ra **layer rỗng còn sót lại** (rollback không chạy). Nếu gặp → báo lại, cần đào tiếp cách set Type/Inner Radius cho AE 26.2.

**Kiểm trong kết quả `add_shape_layer`** (fix vòng 8 — star = baked path luôn, 1 pass).
`data` chứa `index, name, shape:"star", innerRadiusApplied:true, innerRadiusRequested:100, method:"bakedPath"`.
- Star giờ dựng trong **1 pass** (không follow-up) — `method` luôn `"bakedPath"`.
- Nếu response không có `data` → node cũ → pkill node lại.

**Verify bằng `get_shape_info`** compName=`reTest`, layerName=`<star layer>`:

✅ PASS:
- Chỉ có **ĐÚNG 1** node path (không còn 2 sao chồng): `{ type:"path", closed:true, numVertices:10, vertices:[...] }` — 10 đỉnh = sao 5 cánh.
- KHÔNG còn node `type:"star"` (polystar) nào trong contents.
- Canvas: sao 5 cánh nhọn đúng tỉ lệ inner=100/outer=200, có fill.

❌ FAIL: còn node `type:"star"` sót lại (polystar không bị xoá), hoặc >1 path, hoặc hình sai tỉ lệ. Báo lại kèm dump `get_shape_info`.

> Lưu ý: star giờ là **path tĩnh** (chủ ý) — không còn property Points/Inner Radius để chỉnh sống trong UI AE. Đổi lại hình luôn đúng 100%, không phụ thuộc quirk AE. Polygon thì vẫn là polystar sống bình thường.

> Lưu ý phân biệt: trước đây lỗi này **throw + để lại layer rác**. Giờ dù inner radius không set được thì tool vẫn **success** và không để lại rác. Chỉ tính FAIL khi tool trả lỗi hoặc còn layer rỗng.

---

## BUG #7 — `collect_files` không tự tạo output folder (mới, đã fix vòng 2)

Test với folder **CHƯA tồn tại** (điểm mấu chốt — đừng tạo sẵn). Dùng **path thật trong $HOME**, KHÔNG dùng `/tmp`:
- **Test:** `collect_files` outputPath=`~/Documents/ae-collect-new/sub1` (ghi đường dẫn tuyệt đối, vd `/Users/<bạn>/Documents/ae-collect-new/sub1`), includeFootage=true

✅ PASS: tool tự tạo cả `ae-collect-new` lẫn `sub1`, sinh `collected_project.aep` + thư mục `footage/` bên trong; trả `{ outputPath, collectedCount, files }`.
❌ FAIL: `File couldn't be opened for writing` hoặc folder không được tạo.

> Dọn rác: xóa `~/Documents/ae-collect-new`.
>
> **Về `/tmp`:** vòng 2 từng FAIL trên `/tmp` vì `/tmp` là symlink → `/private/tmp`, và ExtendScript `Folder.create()` không tạo nổi folder dưới symlink. Đã sửa ở code: `normalizeMacPath()` tự đổi `/tmp` `/var` `/etc` → `/private/...` trước khi tạo, nên giờ `/tmp/...` cũng chạy. Nhưng test guide vẫn ưu tiên path thật trong $HOME cho rõ ràng.

---

## BUG #1 — `save_project` không treo modal dialog

> Đây là bug vận hành: trước đây gọi save không path trên project Untitled làm AE bật "Save As" → treo bridge 60s.

### Case A — project Untitled, KHÔNG path (case từng treo)
1. Đảm bảo đang ở project **chưa từng save** (Untitled). Nếu cần: `create_project`.
2. **Test:** `save_project` (KHÔNG truyền `path`).

✅ PASS: call trả về **trong vài giây** (thành công hoặc lỗi rõ ràng), **AE KHÔNG hiện dialog "Save As"**, các call sau vẫn chạy bình thường.
❌ FAIL: AE bật dialog "Save As" và treo; mọi call sau timeout ~60s cho tới khi bấm tay.

### Case B — có path (kiểm soát — vốn đã OK)
- `save_project` path=`/tmp/reTest-out.aep`

✅ PASS: file `/tmp/reTest-out.aep` được tạo.

> Bug #1 fix ở tầng host.jsx (suppress dialogs) nên cũng bảo vệ MỌI tool khác có thể bật dialog. Nếu Case A vẫn treo → host.jsx chưa được nạp lại (xem Bước 0).

---

## Checklist tổng kết

| # | Tool | Input chính | PASS khi |
|---|---|---|---|
| 5a | get_expression | layerIndex=1, property=opacity | trả object expression, không SyntaxError |
| 5b | copy_effects | source=2 → target=1 | copiedEffects có tên effect |
| 5c | import_folder | path thư mục có file | importedCount ≥ 1 |
| 5d | collect_files | outputPath=/tmp/... | tạo thư mục + .aep |
| 6 | reorder_effects | effectIndex=2 → newIndex=1 | success:true, không "Object is invalid" |
| 4 | set_keyframe | position value=[100,100] | success, không "Value is not an array" |
| 3 | precompose_layers | layerIndices=[1,2] | success:true, không TypeError |
| 2 | add_shape_layer | shape=star | ra ngôi sao có màu, tool không trả lỗi, không để lại layer rỗng |
| 7 | collect_files | outputPath folder CHƯA tồn tại (path thật ~/Documents/...) | tự tạo folder + .aep, không "couldn't be opened" |
| 1 | save_project | không path / Untitled | không treo dialog |

Dọn dẹp sau cùng: xóa `/tmp/ae-import-test`, `~/Documents/ae-collect-new`, `/tmp/reTest-out.aep`, đóng project throwaway không lưu.
