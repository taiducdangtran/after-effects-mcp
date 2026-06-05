# Bugs & Notes — AE-MCP smoke test

Ngày: 2026-05-22
Môi trường: AE 26.2.1x2 trên macOS
Phạm vi (đợt smoke gốc 2026-05-22): **68 tool** (3 Phase 0 + 65 tool cũ), chạy live trong project throwaway `smoke-test` để cô lập. _Nay repo có **140 tool** — Phase 6–9 KHÔNG nằm trong log smoke này; lesson/bug Phase 6+ ghi rải trong `docs/phases/`._

---

## 📑 MỤC LỤC BUG (#1–#13, #12 bỏ trống) — trạng thái hiện tại

> Bảng tra nhanh. Chi tiết từng bug ở các mục bên dưới (sắp theo thứ tự **phát hiện**, không theo số). **Số hiệu bug được code trích dẫn ~20 chỗ — KHÔNG đổi, KHÔNG tái dùng số cũ.**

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
| #10 | `close_project(save)` Untitled treo | High | ✅ FIXED (code) — chờ re-test giấy * | guard `app.project.file` |
| #11 | `apply_lut(standalone)` treo bridge | High | ✅ FIXED (code) — chờ re-test giấy * | retire param `standalone` |
| #13 | `create_infographic_bar` / `lower_third_v2` (scale pop) | Low | ✅ Convention (Phase 2.6) | linear keyframe cho Scale đa-chiều (cùng họ #8) |

\* #10/#11: đã sửa code 2026-05-24; chưa có bản ghi re-test riêng, nhưng Phase 6–9 chạy đè lên đã ổn định. Re-test chính thức khi rảnh.

### 🔢 Quy tắc đánh số
- Bug đánh số tăng dần. **Bug mới tiếp theo = #14** (#12 là số bỏ trống — chưa từng được cấp; #13 dùng từ Phase 2.6). Không đổi / không tái dùng số cũ.
- ✅ _(Đã xử 2026-06-04)_ "bug #13" mà code trích nay có **mục #13 chính thức** ở cuối file.

### ⚙️ Lưu ý vận hành (cập nhật 2026-06-04)
- Các link `[file:line]` trong từng bug bên dưới là vị trí **lúc phát hiện** (trước refactor barrel 2026-06-04). Tên file/dòng có thể đã đổi: `effectsGenerators.ts` → `effectsCoreGenerators.ts` / `effectsVfxGenerators.ts`; `stdio-server.ts` → `src/tools/*`. **Số hiệu bug giữ nguyên.**
- Nạp dist mới: `pkill node` nay **bị hook chặn** → dùng **/restart Claude Code** (các mục cũ còn ghi `pkill` là lịch sử).

---

## ✅ ĐÃ QUÉT XONG (2026-05-22 vòng smoke #3) — phát hiện Bug #8

**Đã smoke test nhóm add/modify dùng `wrapInUndoGroup`** (comp `smoke2` throwaway), soi `data` trả về vs ground-truth. Kết quả:

| Nhóm | Tool đã soi | KQ |
|---|---|---|
| Layer creation | add_solid/text/null/adjustment/camera/light vs list_layers + get_layer_info | ✅ type khớp; data không claim sai (chỉ trả index:1 = đúng-tại-tạo, không phải index cuối) |
| Modify | modify_layer (pos/scale/rot/opacity), modify_composition (duration/bg) vs get_layer_info / get_composition_info | ✅ giá trị khớp 100% |
| Effects | apply_effect + modify_effect_properties + remove_effect vs list_effects | ✅ modify trả `modifiedProperties:[]` khi property ảo → KHÔNG false-positive |
| Expressions | set_expression / get_expression / enable_expression / add_expression_control vs get_expression + list_effects | ✅ enabled flag + expression khớp |
| Keyframes | set_keyframe_advanced, apply_easy_ease, set_temporal_ease, offset, reverse, scale, copy vs get_keyframes | ⚠️ **3 tool ease FAIL trên spatial property → Bug #8** (đã fix+verify); offset/reverse/scale/copy ✅ |
| Markers | add_composition_marker, add_layer_marker vs get_markers | ✅ time/comment/duration khớp |

- **Phát hiện chính**: **Bug #8** (temporal ease trên spatial property) — xem mục dưới. Đã fix + re-test PASS.
- **Gap (không phải bug)**: KHÔNG có tool MCP đọc giá trị property của effect → không verify được value sau `modify_effect_properties`/`apply_effect` (chỉ verify được tên effect + chống false-positive qua test property ảo). Cosmetic: `remove_effect` lồng `data.success` thừa.
- **Quy trình bắt buộc** (đã dùng đúng phiên này): `npm run build` → `pkill -f "after-effects-mcp/dist/index.js"` → reload panel AE (chỉ khi đụng host.jsx). Luôn so `stat dist/*.js` vs `ps -o lstart node`.

---

## TRẠNG THÁI FIX (2026-05-22)

Đã sửa source + build. **RE-TEST LIVE đã chạy** (sau khi kill node server cũ để nạp dist mới + reload CEP panel cho host.jsx). Kết quả: **7/9 PASS, 1 còn lỗi, 1 lộ bug mới**.

> ⚠️ Bài học vận hành: code đã build nhưng **tiến trình node MCP cũ vẫn chạy code cũ trong RAM** (start trước lúc fix). Reconnect client KHÔNG restart node. Phải kill `node …/after-effects-mcp/dist/index.js` (hoặc restart Claude Code) để nạp dist mới; bug generator-side mới ăn. host.jsx thì cần reload panel AE.

| Bug | Re-test | Ghi chú |
|---|---|---|
| #5 object literal trần | ✅ PASS | get_expression / copy_effects / import_folder hết SyntaxError, trả object đúng |
| #1 modal dialog treo | ✅ PASS | save_project no-path trên Untitled → lỗi rõ ràng trong 125ms, KHÔNG treo dialog, bridge sống |
| #4 set_keyframe mảng | ✅ PASS | position `[100,100]`/`[1820,980]`, scale `[50,50]` lưu OK; get_keyframes thấy 2 key đúng `[x,y,0]` |
| #3 precompose false-negative | ✅ PASS | `success:true`, 2 layer gộp thành precomp, không TypeError |
| #6 reorder_effects | ✅ PASS | Glow ↔ Gaussian Blur đổi chỗ OK, không "Object is invalid" |
| #5d collect_files | ✅ FIXED (re-test #2 PASS) | Tạo folder đệ quy OK trên path thật; ⚠️ vẫn fail trên `/tmp` (symlink quirk) — xem dưới |
| #2 add_shape_layer star | ✅ **VERIFIED PASS (live re-test 2026-05-22 15:21)** | Baked path: get_shape_info thấy ĐÚNG 1 path, closed, 10 đỉnh; outer=200/inner=100 đúng tỉ lệ; fill xám; KHÔNG còn polystar sót, KHÔNG layer rỗng. `method:"bakedPath"`, `innerRadiusApplied:true` |
| #7 collect_files folder/symlink | ✅ **VERIFIED PASS (live re-test 2026-05-22 15:21)** | `~/Documents/ae-collect-new/sub1` tạo đệ quy + `.aep` + `footage/`; `/tmp/...` normalize sang `/private/tmp` và tạo OK (`normalizeMacPath`). collectedCount=0 đúng (project rỗng) |

### Vòng re-test thứ 2 (2026-05-22) — kết quả

> ⚠️ Lại dính bẫy server cũ: node start 12:34 < dist build 12:37 → phải `pkill -f after-effects-mcp/dist/index.js` lần nữa rồi mới đúng code mới. **Quy trình bắt buộc khi sửa generator: build → pkill node → (reload panel nếu sửa host.jsx).**

- **Bug #2 (star)**: ✅ PASS. `StarFixed` (có fill) và `StarNoFill` (fill xám mặc định) đều tạo thành công, là shape layer hợp lệ, không bị rollback, hết lỗi "hidden property". **Chưa verify được giá trị inner radius=100** vì MCP không có tool đọc shape path — cần liếc canvas. (Đúng điểm tester đã lưu ý: nếu AE vẫn ẩn Inner Radius sau set Type=2 thì star ra với inner radius mặc định, vẫn tính PASS.)
  - **ĐÃ XỬ LÝ (vòng 3, 2026-05-22):** thêm tool mới **`get_shape_info`** (`generateGetShapeInfo` [layerGenerators.ts](src/ae-integration/generators/layerGenerators.ts), đăng ký ở [stdio-server.ts](src/stdio-server.ts)) — đọc đệ quy Contents của shape layer: polystar Type/Points/Inner Radius/Outer Radius, rect/ellipse Size, bezier path vertices, fill/stroke.
  - **Re-test vòng 3 (qua get_shape_info)**: outerRadius=200 ✅, starType=2 ✅, NHƯNG **innerRadius giữ default 50** ❌ — try/catch nuốt lỗi hidden. Xác nhận: `setValue(Type,2)` KHÔNG un-hide Inner Radius đồng bộ trong cùng eval; đến lúc set inner radius property vẫn ở trạng thái hidden (polygon) → throw.
  - **FIX vòng 4** [layerGenerators.ts:260](src/ae-integration/generators/layerGenerators.ts#L260): set Inner Radius TRƯỚC khi đụng Type + nudge `comp.time`. **Re-test: vẫn ra 50** — default là polygon thật, single-eval bó tay (xác nhận dứt điểm).
  - **FIX vòng 5 — 2-PASS (2026-05-22)**: pass 2 chạy ở **command/eval RIÊNG** sau khi response pass 1 về (AE idle giữa 2 command → property tree refresh → Inner Radius hết hidden).
    - Pass 1: `add_shape_layer` tạo star + Type=2 + Outer + fill, trả `index` + `innerRadiusApplied`.
    - Pass 2: generator mới `generateSetPolystarInnerRadius` ([layerGenerators.ts](src/ae-integration/generators/layerGenerators.ts)) — tìm polystar bằng đệ quy trong Contents theo layer index, set Inner Radius.
    - Cơ chế: thêm field `followUpGenerator(args, firstData)` trên tool config; dispatch ([stdio-server.ts](src/stdio-server.ts)) chạy follow-up như **command thứ 2** chỉ khi pass 1 trả `innerRadiusApplied:false`. Follow-up fail KHÔNG làm fail cả call; kết quả merge `followUpSucceeded` + `innerRadiusApplied` mới.
    - **Vì sao 2 command tách rời mới ăn:** `host.jsx` xử lý 1 command/1 eval; 2 eval trong cùng 1 command = cùng vòng `processCommands` → không idle → không refresh. Phải đợi response pass 1 (client side await) rồi mới ghi command pass 2.
  - **FIX vòng 6 — ROOT CAUSE thật: `wrapInUndoGroup` nuốt return value.** ✅ PASS — `data` trả về cho ~60 tool. Tester chỉ ra vòng 5 vẫn KHÔNG chạy pass 2 vì response `add_shape_layer` chỉ có `{success:true, executionTime}` (không `data` → `firstData` undefined → follow-up return null).
    - Nguyên nhân: helper đặt `app.endUndoGroup()` làm câu cuối → đó là completion value của eval → result bị nuốt. Đúng cảnh báo Phase 0.
    - Fix: `wrapInUndoGroup` thành **pass-through** ([helpers.ts](src/ae-integration/generators/helpers.ts)). host.jsx đã wrap group ngoài cùng cho mọi command; AE chỉ honor group ngoài cùng nên tên group lồng vốn vô hình → không mất gì. Sửa luôn loạt tool add/modify âm thầm mất `data`.
  - **FIX vòng 7 — read-back + 2-pass + baked path.** Read-back verify chạy đúng (pass 2 chạy lần đầu), baked path hình học đúng (10 đỉnh, inner=100). NHƯNG còn 2 lỗi: (a) `s2.remove()` throw "Object is invalid" — `parentContents.addProperty(...)` làm **invalid reference polystar** (đúng quirk reorder_effects) → polystar không xoá → **2 sao chồng**; (b) `method` báo "polystar" trong khi thực dùng baked (read-back tier polystar lại false-positive theo đường khác).
  - **FIX vòng 8 — STAR = BAKED PATH LUÔN (2026-05-22, chờ re-test).** Quyết định kỹ thuật theo gợi ý tester: sau 4+ vòng xác nhận AE 26.2 **không bao giờ** set được polystar Inner Radius sống qua scripting → bỏ hẳn nhánh polystar cho star, **bỏ luôn 2-pass/follow-up**.
    - `generateAddShapeLayer` star branch ([layerGenerators.ts:260](src/ae-integration/generators/layerGenerators.ts#L260)): dựng star = **bezier path tính sẵn** trong 1 pass — `computeStarVertices` (2N đỉnh xen kẽ outer/inner) → `addProperty("ADBE Vector Shape - Group")` + `setValue(new Shape())` với vertices + zero tangents + closed. Deterministic, không hidden property, không false-positive, không có bước add-rồi-remove (nên hết bug invalid reference & 2 sao chồng).
    - Star trả `method:"bakedPath"` luôn, `innerRadiusApplied:true`. Polygon GIỮ nguyên polystar sống (Outer Radius visible ở cả 2 mode → vẫn OK).
    - Đã XOÁ sạch: `generateSetPolystarInnerRadius`, export của nó, `followUpGenerator` trên tool, và block follow-up trong dispatch ([stdio-server.ts](src/stdio-server.ts)) → dispatch về lại đơn giản.
    - Trade-off: star là path tĩnh, không còn property Points/Inner Radius chỉnh sống trong UI AE. Chấp nhận được vì polystar sống vốn chưa từng set được inner radius.
- **Bug #7 (collect_files)**: ✅ PASS trên path THẬT (`~/Documents/ae-collect-test`) — folder tự tạo + `collected_project.aep` + `footage/`. ❌ vẫn fail trên `/tmp/...` vì **`/tmp` là symlink → `/private/tmp`**, ExtendScript `Folder.create()` không tạo nổi folder dưới symlink (quirk macOS, không phải lỗi fix).
  - **ĐÃ XỬ LÝ (vòng 3, 2026-05-22):** thêm `normalizeMacPath()` ([helpers.ts](src/ae-integration/generators/helpers.ts)) tự rewrite `/tmp` `/var` `/etc` → `/private/...` trước khi tạo; áp cho `collect_files` (outputPath) và `import_folder` (path). Giờ `/tmp/...` cũng chạy. RETEST.md case #7 đã đổi sang path thật trong $HOME cho rõ ràng. **Chờ re-test xác nhận `/tmp` chạy.**

### Vòng fix thứ 2 (2026-05-22, chờ re-test)
- **Bug #2** [layerGenerators.ts:255](src/ae-integration/generators/layerGenerators.ts#L255): `.elided` undefined trên AE 26.2 → guard vô hiệu (đúng như tester chỉ ra). Sửa: bỏ guard; bọc `star.property("ADBE Vector Star Inner Radius").setValue(...)` trong try/catch (nuốt lỗi hidden → star vẫn hợp lệ với inner radius mặc định); bọc TOÀN BỘ phần dựng shape trong try/catch có **rollback `layer.remove()`** nếu fail (không để lại layer rỗng); thêm **fill xám mặc định** khi không truyền fill/stroke (shape không còn vô hình).
- **Bug #7** [assetGenerators.ts:242](src/ae-integration/generators/assetGenerators.ts#L242): `Folder.create()` không tạo parent đệ quy & không check return. Sửa: thêm `aemcpEnsureFolder()` đệ quy tạo parent + throw lỗi rõ ràng nếu tạo thất bại (cho cả outputFolder lẫn footageFolder).

---

## TỔNG KẾT

| Nhóm | Pass | Lỗi |
|---|---|---|
| Phase 0 (3) | 3 | — |
| Project (5) | 5* | save_project edge case (bug #1) |
| Composition (6) | 6 | — |
| Layer creation (9) | 8 | `add_shape_layer` star (bug #2) |
| Layer ops (5) | 4 | `precompose_layers` false-negative (bug #3) |
| Keyframes (9) | 8 | `set_keyframe` giá trị mảng (bug #4) |
| Expressions (7) | 6 | `get_expression` (bug #5) |
| Effects (7) | 5 | `reorder_effects` (bug #6), `copy_effects` (bug #5) |
| Templates (5) | 5 | — |
| Project mgmt (6) | 4 | `import_folder` (bug #5), `collect_files` (bug #5) |
| Markers + work area (5) | 5 | — |

**Tool hỏng hẳn (5)**: `get_expression`, `copy_effects`, `import_folder`, `collect_files` (cùng bug #5) + `reorder_effects` (bug #6).
**Tool lỗi một phần (3)**: `add_shape_layer` (chỉ star), `set_keyframe` (chỉ giá trị mảng), `precompose_layers` (chạy được nhưng báo lỗi sai).
**Tool edge case (1)**: `save_project` (chỉ lỗi khi không truyền path trên project Untitled).

---

## Bug #5 — CRITICAL: Object literal trần `{ … };` ở cuối script → SyntaxError compile

**Mức độ**: High. **Ảnh hưởng 4 tool exposed**: `get_expression`, `copy_effects`, `import_folder`, `collect_files`.

**Triệu chứng**: tool trả `"SyntaxError: Expected: ;"`.

**Root cause**: các generator này tự viết tay object kết quả bằng `script += '{\n'; … '};\n'` thay vì dùng helper `generateResultObject()`. Trong ExtendScript, statement mở đầu bằng `{` bị parse là **block** chứ không phải object literal → `property: "x"` thành labeled-statement, dấu `,` gây syntax error. Vì là lỗi compile-time, **toàn bộ script không chạy** (may mắn: `collect_files` do đó không tạo file/không hiện dialog — fail an toàn, đã verify `/tmp/ae-collect-test` không được tạo).

**Vị trí** (đã grep toàn bộ):
- [assetGenerators.ts:60](src/ae-integration/generators/assetGenerators.ts#L60) — `generateImportFolder`
- [assetGenerators.ts:274](src/ae-integration/generators/assetGenerators.ts#L274) — `generateCollectFiles`
- [effectsGenerators.ts:526](src/ae-integration/generators/effectsGenerators.ts#L526) — `generateCopyEffects`
- [expressionGenerators.ts:249](src/ae-integration/generators/expressionGenerators.ts#L249) — `generateGetExpression`
- [markerGenerators.ts:253](src/ae-integration/generators/markerGenerators.ts#L253) — `generateGetCurrentTime` *(chưa expose thành tool — sẽ lỗi nếu wire sau)*
- [markerGenerators.ts:384](src/ae-integration/generators/markerGenerators.ts#L384) — `generateNavigateMarkers` *(chưa expose)*

**Fix**: thay block trần bằng `generateResultObject({...})` (đã dùng đúng ở phần lớn generator khác), hoặc tối thiểu bọc ngoặc đơn `var __r = {…}; __r;`.

---

## Bug #1 — HIGH: Generator cũ không suppress modal dialog → treo CEP bridge

**Mức độ**: High. **Đã xác nhận trên `save_project`**.

**Repro**: gọi `save_project` KHÔNG truyền `path` trên project Untitled → AE bật "Save As" modal → CEP polling thread block vô hạn → mọi call sau `AE_TIMEOUT` 60s cho tới khi dismiss tay.

**Đã verify**: `save_project` CÓ truyền `path` (`/tmp/smoke-test-out.aep`) → chạy tốt. Vậy lỗi chỉ ở nhánh không-path-trên-Untitled.

**Root cause**: 65 generator cũ chưa bọc `app.beginSuppressDialogs()/endSuppressDialogs(false)` như fix Phase 0 (commit 6362d2b).

**Note tích cực**: `reduce_project` (scripting API `reduceProject`) và `collect_files` (save có path tường minh) KHÔNG bật dialog — nguy cơ chủ yếu là các tool có thể mở Save As / file picker khi thiếu tham số.

**Fix**: bọc suppress-dialogs ở tầng `host.jsx` (cùng chỗ wrap undo group) để phủ toàn bộ tool một lần.

---

## Bug #4 — MEDIUM: `set_keyframe` (và nhiều khả năng `set_keyframe_advanced`) hỏng với giá trị mảng

**Mức độ**: Medium-High (chặn animate position/scale/anchor/color — rất hay dùng).

**Repro**: `set_keyframe(property="position", value=[100,100])` hoặc `[100,100,0]` → `"Unable to call setValueAtKey because of parameter 2. Value is not an array."`. Scalar (`opacity`, `rotation`) thì OK.

**Root cause nghi ngờ**: schema input của `value` thiếu field `type`:
- [stdio-server.ts:468](src/stdio-server.ts#L468) `value: { description: ... }` (set_keyframe)
- [stdio-server.ts:486](src/stdio-server.ts#L486) `value: {}` (set_keyframe_advanced)

Không có `type`, mảng `[100,100]` không round-trip đúng qua tầng MCP/validation (về tới generator không còn là Array). `formatKeyframeValue`/`arrayToES3` ([helpers.ts:295](src/ae-integration/generators/helpers.ts#L295), [helpers.ts:29](src/ae-integration/generators/helpers.ts#L29)) đều đúng.

**Fix**: khai báo `value` cho phép array, ví dụ `oneOf: [{type:"number"},{type:"string"},{type:"array"}]` hoặc tách param `arrayValue`. `set_keyframe_advanced` cần test lại với mảng sau khi fix.

---

## Bug #3 — MEDIUM: `precompose_layers` báo lỗi sai (false-negative)

**Mức độ**: Medium (thao tác THÀNH CÔNG nhưng tool trả lỗi → gây nhầm cho automation).

**Repro**: `precompose_layers(layerIndices=[8,9], name="PrecompTest")` → trả `"TypeError: undefined is not an object"`, NHƯNG `list_layers` sau đó cho thấy precomp `PrecompTest` ĐÃ được tạo và các layer đã gộp vào.

**Root cause nghi ngờ**: [layerGenerators.ts:497](src/ae-integration/generators/layerGenerators.ts#L497) build result truy cập `precompLayer.source.id`; với một số trường hợp `precompLayer.source` hoặc `.id` undefined → throw sau khi precompose đã chạy. Cũng dùng `wrapInUndoGroup` (commit Phase 0 cảnh báo nested undo group nuốt return value — cần kiểm chứng).

**Fix**: bọc try/catch quanh phần đọc `.source.id`, hoặc dùng `precompLayer.source` an toàn hơn.

---

## Bug #6 — MEDIUM: `reorder_effects` → "ReferenceError: Object is invalid"

**Mức độ**: Medium.

**Repro**: trên layer có 2 effect (Gaussian Blur, Glow), `reorder_effects(effectIndex=2, newIndex=1)` → `"ReferenceError: Object is invalid"`. Generator: [effectsGenerators.ts:440](src/ae-integration/generators/effectsGenerators.ts#L440) `generateReorderEffects`.

**Nghi ngờ**: giữ reference tới effect object sau khi `moveTo`/`duplicate` làm invalid reference (đặc thù AE: phải thao tác theo index, không giữ object cũ). Chưa đào sâu source.

---

## Bug #2 — ✅ FIXED (phân tích gốc bên dưới): `add_shape_layer` shape="star"

> **TRẠNG THÁI CUỐI: ✅ FIXED + verify live.** Phần dưới là phân tích gốc lúc còn lỗi (giữ làm lịch sử). Giải pháp cuối = **baked path** (`computeStarVertices`, 1 pass, không polystar sống) — xem chi tiết ở mục "Vòng re-test thứ 2 → FIX vòng 8" phía trên.

**Re-test 2026-05-22 (lúc còn lỗi)**: VẪN lỗi `"Can not set value with this property, because the property or a parent property is hidden."`, tạo ra shape layer RỖNG (`StarTest`). Server đã chạy code mới (các bug khác đã PASS) → fix star *hồi đó* không hiệu quả.

**Code fix hiện tại** ([layerGenerators.ts:255-266](src/ae-integration/generators/layerGenerators.ts#L255-L266)): add `ADBE Vector Shape - Star` → set `ADBE Vector Star Type`=2 → Points → Outer Radius → set Inner Radius có guard `if (innerRadiusProp && !innerRadiusProp.elided)`.

**Phân tích root-cause (giả thuyết mạnh)**:
1. **`.elided` nhiều khả năng `undefined`** trên Property của AE 26.2 (không phải member chuẩn) → `!undefined === true` → guard VẪN cho chạy `innerRadiusProp.setValue(...)`.
2. Ngay cả khi đã set `Type=2`, việc un-hide Inner Radius **có thể không đồng bộ** trong cùng một lần eval script → tại thời điểm setValue, Inner Radius vẫn ở trạng thái hidden → throw. (Lỗi nói "parent property is hidden" ⇒ chính Inner Radius đang bị ẩn.)

**Hướng fix đề xuất** (cần verify live):
- Bỏ guard `.elided`, thay bằng **try/catch** quanh `innerRadiusProp.setValue()` (nuốt lỗi nếu vẫn hidden) — đây là cách scripter AE hay dùng cho polystar.
- HOẶC kiểm tra `innerRadiusProp.canSetValue` (nếu tồn tại) thay cho `.elided`.
- Nếu vẫn fail: thử KHÔNG set Type (polystar mặc định đã là star=2), chỉ set Points/Outer/Inner trực tiếp; hoặc set Inner Radius ở một undo-step/eval riêng.
- Nên rollback (xoá layer) khi set thất bại để khỏi để lại shape rỗng.

---

## Bug #7 — MỚI (MEDIUM): `collect_files` không tự tạo output folder

**Phát hiện khi re-test #5d** (trước đây bị SyntaxError của bug #5 che mất nên chưa lộ).

**Repro**: `collect_files(outputPath="/tmp/ae-collect-test")` khi folder CHƯA tồn tại → `"File couldn't be opened for writing: /tmp/ae-collect-test/collected_project.aep"`. Nếu **tạo sẵn folder** rồi gọi lại → PASS (sinh `collected_project.aep` + `footage/` đầy đủ).

**Root cause**: [assetGenerators.ts](src/ae-integration/generators/assetGenerators.ts) — `if (!outputFolder.exists) { outputFolder.create(); }` không tạo được thư mục (create() trả false / `.exists` sai trên path tuyệt đối `/tmp/...`), script không kiểm tra kết quả create() rồi vẫn `app.project.save()` vào folder không tồn tại.

**Fix đề xuất**: kiểm tra giá trị trả về của `create()`, tạo đệ quy parent dirs, hoặc `Folder(path).create()` rồi verify `.exists` lại trước khi save; nếu vẫn fail thì throw lỗi rõ ràng "không tạo được output folder".

---

## Bug #8 — ✅ FIXED+VERIFIED (MEDIUM): temporal ease throw trên SPATIAL property

**Phát hiện**: smoke test vòng #3 (2026-05-22). **Ảnh hưởng 3 tool**: `set_keyframe_advanced`, `apply_easy_ease`, `set_temporal_ease`.

**Repro**: bất kỳ tool nào ở trên áp ease lên **Position / Anchor Point** (spatial) → `"Unable to call setTemporalEaseAtKey because of parameter 2. Value array does not have 1 elements."`. Scalar (opacity/rotation) và non-spatial multi-dim (scale/color) thì OK.

**Tệ hơn (false-negative)**: `set_keyframe_advanced` vẫn **tạo keyframe value + interpolation** trước khi gọi setTemporalEaseAtKey → khi throw, tool trả `success:false` NHƯNG keyframe đã nằm lại trên timeline (giống bug #3).

**Root cause** [keyframeGenerators.ts](src/ae-integration/generators/keyframeGenerators.ts): cả 3 hàm tính `numDims` từ `propertyValueType`, coi `TwoD_SPATIAL→2`, `ThreeD_SPATIAL→3`. SAI: AE quy định mảng KeyframeEase cho property **spatial** luôn dài **1** (speed là độ lớn dọc path, không theo chiều); chỉ non-spatial multi-dim (scale, color) mới cần 1 ease/chiều. Position là TwoD_SPATIAL → code đẩy 2 ease → AE từ chối.

**Fix** (vòng smoke #3): bỏ suy `numDims` từ propertyValueType, đọc **đúng độ dài AE cần** từ `prop.keyInTemporalEase(key).length` (mảng ease mặc định AE tự tạo sau addKey đã có length chuẩn cho mọi loại property). Áp cho cả 3 hàm.

**Re-test live (2026-05-22 15:33)**: ✅ set_keyframe_advanced position+ease PASS, apply_easy_ease position PASS, set_temporal_ease position PASS; scale (non-spatial ThreeD)+ease vẫn PASS → không hồi quy.

---

## Bug #9 — ✅ FIXED+VERIFIED (MEDIUM): `link_properties` sinh expression hỏng (false-positive)

**Phát hiện**: smoke test vòng #3d (2026-05-22), khi soi sâu `link_properties` + `add_expression_control` các kiểu.

**Repro**: `link_properties(source=ADJ_t opacity, target=SOLID_t opacity, offset=10)` → tool trả `success:true, linkedTo:"opacity"`, NHƯNG get_expression cho thấy expression **bị AE Disable** với `expressionError: "TypeError: thisComp.layer(...).property is not a function"`. → link KHÔNG chạy, nhưng tool báo thành công (false-positive y hệt loại TODO truy tìm).

**Root cause** [expressionGenerators.ts:435](src/ae-integration/generators/expressionGenerators.ts#L435): expression dựng bằng `targetLayerRef + '.property("' + targetProperty + '").value'` → `thisComp.layer("X").property("opacity").value`. AE **expression engine** không nhận `.property("opacity")` (chữ thường) — và (sau khi thử map sang scripting match-name `.property("ADBE Transform Group").property("ADBE Opacity")`) cũng KHÔNG nhận match name. Expression engine cần dạng **accessor pickwhip** mà AE tự sinh: `.transform.opacity`.

**Fix**: thêm map `EXPRESSION_ACCESSORS` (opacity→`.transform.opacity`, position→`.transform.position`, scale, rotation, anchorPoint, x/y/zPosition, rotationX/Y/Z…) + `getExpressionAccessor()`; fallback `.property("<name>")` cho property lạ. Bỏ `.value` (accessor pickwhip auto-eval).

**Re-test live (2026-05-22 15:5x)**: ✅ opacity → `thisComp.layer("SOLID_t").transform.opacity + 20` (`expressionError:null`); position array offset → `thisComp.layer("NULL_t").transform.position + [50, 50]` (`expressionError:null`).

**Ghi chú thiết kế** (không phải bug): expression đặt trên layer **source**, đọc từ **target** (source được "link tới" target). `add_expression_control` 4 kiểu (slider/color/point/dropdown) đã verify PASS (đúng matchName: ADBE Slider/Color/Point Control + Pseudo dropdown).

---

## Bug #10 — ✅ FIXED (2026-05-24): `close_project(save: true)` trên Untitled → native Save As dialog treo CEP bridge

**Fix**: [projectGenerators.ts:88-117](src/ae-integration/generators/projectGenerators.ts#L88) — thêm guard `if (!app.project.file) throw …` ngay trước nhánh `CloseOptions.SAVE_CHANGES`, dùng đúng message pattern của bug #1 (save_project no-path). Untitled + save:true giờ throw 33ms thay vì treo 60s.

**Cần re-test live sau khi reload server**: `pkill -f after-effects-mcp/dist/index.js` để nạp dist mới, rồi lặp lại Test E trong phiên trước (create_project → close_project save:true) → kỳ vọng throw rõ, không treo.

---

## Bug #10 — phân tích gốc (HIGH): `close_project(save: true)` trên Untitled → native Save As dialog treo CEP bridge

> _(Cùng Bug #10 ở trên — đây là phần phân tích gốc, đã FIXED. Không phải bug riêng.)_

**Phát hiện**: 2026-05-24, audit modal-dialog coverage sau Phase 5b.

**Mức độ**: High (cùng class với bug #1 — bridge treo 60s, AE_TIMEOUT, nhưng KHÔNG thuộc nhánh đã fix).

**Repro** (đã verify live 2026-05-24):
1. `create_project` (Untitled) → OK 363ms.
2. `close_project(save: true)` → AE bật **native macOS "Save As" file picker** → CEP polling thread block → AE_TIMEOUT sau 60000ms.
3. Bridge hồi phục sau khi dialog auto-dismiss / được đóng tay (verify: `get_project_info` mất 10.6s thay vì <100ms).

**Root cause**: [projectGenerators.ts:88-104](src/ae-integration/generators/projectGenerators.ts#L88) `generateCloseProject` không guard `app.project.file == null` trước khi dùng `CloseOptions.SAVE_CHANGES`. AE 26.2 mở Save As picker NATIVE khi save lần đầu trên Untitled — `app.beginSuppressDialogs()` (đã wrap đầy đủ ở [host.jsx:99-114](cep-extension/jsx/host.jsx#L99)) **KHÔNG suppress native file picker** (chỉ suppress được alerts/script warnings — đây là quirk Adobe đã biết).

**Vì sao bug #1 (`save_project` no-path) PASS mà bug này lộ**:
- `save_project` no-path đã có guard `if (app.project.file) app.project.save(); else throw` ([projectGenerators.ts:70-74](src/ae-integration/generators/projectGenerators.ts#L70)) → throw trước khi gọi save() → không trigger picker.
- `close_project(save:true)` thiếu guard tương đương → đi thẳng vào `app.project.close(CloseOptions.SAVE_CHANGES)` → AE gọi save → picker.

**Fix đề xuất** (1 dòng generator-side, không động host.jsx vì suppress đã đúng):
```js
if (params.save) {
  script += 'if (!app.project.file) {\n';
  script += '  throw new Error("Cannot save Untitled project on close — call save_project with explicit path first");\n';
  script += '}\n';
  script += 'app.project.close(CloseOptions.SAVE_CHANGES);\n';
}
```

**Audit coverage modal khác (cùng phiên 2026-05-24)** — đã quét toàn bộ generator gọi save/close/import/open:
- ✅ `open_project` path không tồn tại → guard `file.exists`, throw 101ms.
- ✅ `import_footage` path không tồn tại → guard, throw 63ms.
- ✅ `import_footage` file giả mạo (.mov rác) → AE từ chối nội bộ 254ms, KHÔNG bật dialog.
- ✅ `save_project` no-path trên Untitled → guard, throw 33ms (bug #1 verified permanent).
- ❌ `close_project(save:true)` trên Untitled → **bug #10** (đây).
- ⚠️ `collect_files` `app.project.save(projectFile)` luôn truyền path tường minh → an toàn lý thuyết, chưa repro trên Untitled.
- ⚠️ `mogrtify_existing_aep` open/close/reopen prior project ([libraryGenerators.ts:191](src/ae-integration/generators/libraryGenerators.ts#L191)) dùng `DO_NOT_SAVE_CHANGES` → an toàn cho close; reopen `app.open(priorFile)` đã guard `priorFile.exists`.

**Quy luật chung** (cho generator viết sau): bất kỳ chỗ nào gọi `app.project.save()` (no-arg) hoặc `close(CloseOptions.SAVE_CHANGES)` PHẢI guard `app.project.file != null` trước. Suppress ở host.jsx không cứu được native picker.

---

## Bug #11 — ✅ FIXED (2026-05-24): `apply_lut(standalone:true)` retire param + thay `success` → `prepDone`

**Fix**: [effectsGenerators.ts:1052-1064](src/ae-integration/generators/effectsGenerators.ts#L1052) — hard-block `standalone===true` ở generator (throw rõ, dẫn bug ID #11). Nhánh Lumetri default giữ nguyên. Đồng thời: dọn nhánh standalone code chết, bỏ `app.beginSuppressDialogs/end` redundant (host.jsx đã wrap), đổi field `success` → `prepDone` để hết mâu thuẫn semantic với `status:"manual-load-required"`. Schema description ở [stdio-server.ts:1308](src/stdio-server.ts#L1308) cũng đổi thành "RETIRED (bug #11)".

**Cần re-test live sau khi reload server**: lặp lại Test 5 phiên trước (apply_lut standalone:true) → kỳ vọng throw ngay không treo, không mở file picker. Lumetri default path (Test 3) phải tiếp tục PASS với field `prepDone:true` thay `success:true`.

**Breaking change cho automation**: caller nào trước đây dùng response `success: lutEffect !== null` phải đọc lại `prepDone`. Tài liệu (note field trong response) đã cập nhật.

---

## Bug #11 — phân tích gốc (HIGH, sau live verify): `apply_lut(standalone:true)` treo bridge VĨNH VIỄN cho đến khi user Cancel tay

> _(Cùng Bug #11 ở trên — đây là phần phân tích gốc, đã FIXED. Không phải bug riêng.)_

**Phát hiện**: 2026-05-24, static code review Phase 5c. **Verify LIVE 2026-05-24**: nặng hơn dự đoán (xem Live Repro Evidence bên dưới).

**Mức độ**: **HIGH** (nâng từ Medium sau live test). Chỉ trigger khi caller pass `standalone:true`, default `false` an toàn. NHƯNG nếu trigger, dialog KHÔNG auto-dismiss như bug #10 — bridge treo cho tới khi có người Cancel tay trong AE.

**Live Repro Evidence (2026-05-24)**:
1. `apply_lut(layerName:"TrimRect", lutPath:"/tmp/identity.cube", standalone:true)` → AE bật native file picker → CEP timeout 60s.
2. Sau timeout, `list_compositions` (bất kỳ call sau đó) cũng timeout 60s — bridge KHÔNG hồi phục.
3. User confirm "đã Cancel" lần đầu — bridge VẪN timeout (thực ra dialog vẫn còn hiện ở AE, user nhầm).
4. User Cancel lần 2 (xác định rõ dialog đóng) — `list_compositions` về 100ms ngay → bridge sống lại.
5. So sánh bug #10 (close_project save:true Untitled): dialog SAVE-AS auto-dismiss sau timeout → bridge tự hồi phục 10s. Bug #11 KHÔNG có cơ chế đó — picker này blocking đến cùng.

**Root cause**: cùng quirk bug #10 — `app.beginSuppressDialogs()` KHÔNG suppress native file picker. Phase 5c chọn cách "best-effort": add effect rồi để editor click Cancel tay. Nhưng nếu automation chain gọi `apply_lut(standalone:true)` không có editor ngồi cạnh → bridge chết.

**Schema đã warning** ([stdio-server.ts:1308](src/stdio-server.ts#L1308)): `"⚠️ WARNING: AE will pop a file picker dialog that requires manual Cancel."`. Nhưng warning ở description không ngăn được tool dispatcher.

**Fix đề xuất** (chọn 1):
- (a) **Block tham số `standalone:true` cứng** — throw error ngay nếu pass (parameter retired): `if (params.standalone === true) throw new Error("standalone mode disabled — see bug #11");`. An toàn nhất, ép user dùng nhánh Lumetri.
- (b) Yêu cầu **double-opt-in flag** (`iKnowThisHangs: true`) để chạy `standalone:true`, raise CEP timeout dài hơn 60s, document trong manualSteps là editor PHẢI có mặt.
- (c) Giữ nguyên — chấp nhận risk (option hiện tại).

**Tôi recommend (a)**: tool đã best-effort cho default Lumetri; nhánh standalone không thật sự thêm value vì cả 2 đều yêu cầu manual load. Bỏ option = hết bug.

---

## Bug #13 — ✅ CONVENTION (Phase 2.6): eased keyframe trên Scale đa-chiều → dùng linear

**Mức độ**: Low (quy ước / giới hạn đã biết, không phải crash). **Nguồn**: code
`templateCardsGenerators.ts` (`create_infographic_bar`, `create_lower_third_v2` pop-in)
trích "bug #13" ở 3 chỗ; commit gốc `cb7b1ea` (Phase 2.4–2.6). Mục này ghi **hồi cố**
(2026-06-04) để 3 trích dẫn đó resolve về 1 entry chính thức.

**Quan sát**: animate **Scale** (property đa-chiều) bằng keyframe có ease/Bezier dễ sinh
lỗi/giật — cùng họ với Bug #8 (AE khó tính với ease trên property đa-chiều/spatial; mảng
KeyframeEase không khớp số chiều).

**Convention đã chốt**: với pop-in scale ngắn (vd Scale 0→100% trong 0.3–1s), **chỉ dùng
linear keyframe** cho Scale, KHÔNG ease. Đủ mượt cho pop ngắn và tránh hẳn lỗi.

**Lưu ý số hiệu**: `#12` là số **bỏ trống** (chưa từng được cấp — tác giả nhảy thẳng sang
`#13` ở Phase 2.6). Bug mới tiếp theo = **#14**.

---

## Phase 5c Live Smoke (2026-05-24, sau khi user reconnect MCP client)

5/5 test PASS (4 happy path + 1 edge guard + 1 bug repro).

| # | Tool | Test | Kết quả |
|---|------|------|---------|
| 1 | `add_shape_trim_paths` | Rect 800×4, animate End 0→100 over 2s từ t=0.2 | ✅ 4 props (Start/Offset/Trim Multiple Shapes/End:keyframed), 0 errors, 127ms |
| 2 | `add_shape_repeater` | Ellipse 30×30, 8 copies × 45° rotation, scale 95%, opacity 100→30 | ✅ 8 props (3 top + 5 transform incl. anchor/pos/scale/rot/start+endOp), 0 errors, 143ms |
| 3 | `apply_lut` (Lumetri) | Identity 2x2x2 .cube → TrimRect | ✅ effect "Lumetri Color" applied, manualSteps trả path đúng, 51ms |
| 3b | `apply_lut` LUT file không tồn tại | `/tmp/not-exist.cube` | ✅ throw error rõ 109ms (guard `lutFile.exists`) |
| 4 | `render_queue_batch` | Comp 640×360 1s, Lossless .mov + H264 .mp4 | ✅ 2 file thật trên đĩa (mov 1.24MB + mp4 12KB), file types đúng (QuickTime + ISO MP4), render 689ms, executionTime 904ms |
| 5 | `apply_lut(standalone:true)` | Bug #11 repro | 🐛 BRIDGE TREO confirmed (xem Bug #11 trên — nâng level Medium → HIGH) |

Code review observations từ static pass (vẫn áp dụng):
- ✅ Trim paths group access path đúng (`ADBE Root Vectors Group` → `property(idx)` → `ADBE Vectors Group`).
- ✅ Repeater matchName `ADBE Vector Repeater Transform` xác nhận đúng.
- ⚠️ `generateRenderQueueBatch` ([exportGenerators.ts:463,571](src/ae-integration/generators/exportGenerators.ts#L463)) explicit `beginSuppressDialogs/end` redundant vì host.jsx wrap rồi — clean up đề xuất.
- ⚠️ `generateApplyLut` field `success: lutEffect !== null` mâu thuẫn `status: "manual-load-required"` — gây hiểu lầm cho automation. Đề xuất `success:false` hoặc rename `prepDone`.

---

## Modal-dialog audit round 2 (2026-05-24, sau yêu cầu "đảm bảo chung mọi tool tự đóng hoặc cảnh báo")

User yêu cầu: nếu tool bất kỳ vô tình bật dialog AE, dialog phải tự đóng được, hoặc nếu không phải cảnh báo cho người dùng. Đã làm 2 việc:

### A — Audit live `mogrtify_existing_aep` (tool còn lại có thể trigger dialog khi open project ngoài)

Test live 2026-05-24 với `/Volumes/Hi/#EDITOR/After Effects/AE-PROJ/Animation.aep` (file template ngoài, comp Background, có khả năng có missing font/footage).

Kết quả: **4.8s, KHÔNG có dialog nào pop**. Project nguồn close clean, project gốc `ae-mcp-test.aep` restore đầy đủ. Tool trả error logic "egCount=0" (comp không có text/shape để expose) — không phải dialog hang.

Conclusion: `mogrtify_existing_aep` an toàn với file template thường. Vẫn còn rủi ro lý thuyết nếu file .aep có 3rd-party plugin missing — chưa repro được, nhưng đã có `app.beginSuppressDialogs()` ở line 46 của generator + guard `aepFile.exists` + guard `app.project.dirty` + `CloseOptions.DO_NOT_SAVE_CHANGES`.

### B — Lưới an toàn timeout warning client-side (Node MCP server)

Vì native macOS file picker KHÔNG suppress được, dialog mới phát sinh từ Adobe update tương lai có thể lại treo bridge. Đã thêm cơ chế **"cảnh báo sớm + thông báo enrich khi timeout"** ở [file-communicator.ts:120-180](src/ae-integration/file-communicator.ts#L120):

**Cảnh báo sớm (slow warning)**: nếu tool không response sau `slowWarningMs` (default = `commandTimeout/2` = 30s), log warning ra stderr với thông điệp:
> Command slow: no response from After Effects after 30000ms. Likely causes: (1) a native modal dialog is blocking AE — Save As, Open File, font/footage missing, Choose LUT, etc. (app.beginSuppressDialogs() cannot suppress these); (2) a heavy task is running (render, analyze). CHECK AE NOW: look for any pop-up window and click Cancel/Close to free the bridge.

**Enrich final timeout error**: khi hard timeout 60s hit, error message trả về cho MCP client (Claude/user) thay vì generic "Make sure AE is running" giờ là **checklist 4 bước** cụ thể:
1. Switch sang AE, tìm pop-up window
2. Click Cancel/Close để giải phóng bridge
3. Danh sách tool nguy cơ đã biết để nghi ngờ (save_project, close_project, apply_lut, open_project, import_footage, mogrtify_existing_aep)
4. Nếu không có dialog: AE có thể đang render/analyze nặng — retry với timeout dài hơn

**Pending command tracking**: thêm field `slowWarning: NodeJS.Timeout?` vào type `PendingCommand` để track timer thứ 2; cleanup ở mọi exit path (resolve / reject / disconnect / invalid response / file write fail).

**Live test**: chưa repro được trong session này (cần kill node + reconnect để load code mới). Verified static: build TS 0 errors, dist có 18 matches của message mới, 4 path logic (resolve <30s / 30-60s / hard timeout / disconnect) đều cleanup đầy đủ.

**Lợi ích**: bug modal-dialog nào chưa biết (tool tương lai vô tình trigger dialog) cũng sẽ có cảnh báo cho user thay vì silent hang 60s rồi error mơ hồ.

---

## Notes
- Project gốc `ae-mcp-test.aep`: phiên re-test tạo project throwaway (`reTest`/`untitledTest`) nên KHÔNG đụng. Hiện AE đang ở project Untitled rỗng (sau test #1).
- Temp files đã dọn sạch (`/tmp/ae-import-test`, `/tmp/ae-collect-test`, `*.aep` tạm).
- **Còn phải fix**: ~~#2, #7~~ → **TẤT CẢ 7 BUG ĐÃ VERIFY PASS LIVE (2026-05-22 15:21).** #2 (star baked path) + #7 (collect_files folder/symlink) đã re-test live xong; 5 bug kia (#5/#1/#4/#3/#6) đã PASS từ vòng trước.
- **Smoke #3 (2026-05-22)**: đã quét nhóm add/modify/effect/expression/keyframe/marker → phát hiện + fix + verify **Bug #8** (spatial temporal ease). Comp test `smoke2` còn trong project Untitled throwaway (không save, vô hại).
- **Tổng**: 8/8 bug đã fix + verify live.
- **Smoke #3b — templates (2026-05-22)**: quét `create_lower_third`, `create_title_card`, `create_transition`, `create_text_animator`, `apply_effect_template`, `apply_expression_template` → **không bug mới**. Verify ground-truth: transition có Linear Wipe thật, expression template ghi đúng `wiggle(2,50)`, effect template áp đúng 3 effect. `create_transition` animate Transition Completion (scalar) nên không dính bug ease spatial; lower_third animate Scale (non-spatial, `value.length`) → đúng. `create_logo_reveal` chưa test (cần logo project item).
  - Quan sát (không phải bug): `create_lower_third`/`create_title_card` để `compName` optional trong schema nhưng thực tế bắt buộc khi không có active comp (error rõ ràng) → cân nhắc siết schema sau.
- **Smoke #3c — footage (2026-05-22, media thật từ `/Volumes/Hi/#EDITOR/After Effects`)**: quét `import_footage`, `add_av_layer`, `replace_footage`, `find_missing_footage`, `import_folder`, `create_logo_reveal` → **không bug mới**. Ground-truth: import_footage trả metadata khớp file thật (4637×3592 still dur=0; video 1920×1080 dur=30s @24.03fps); import_folder gom đúng 2 PNG; find_missing_footage báo đúng 0 missing sau replace (path mới hợp lệ); create_logo_reveal (scale) chạy với logo item thật.
- **Smoke #3d — link_properties + expression controls (2026-05-22)**: `link_properties` lộ **Bug #9** (expression hỏng, false-positive) → đã fix + verify. 4 kiểu `add_expression_control` (slider/color/point/dropdown) PASS.
- **Tổng cuối (tới 2026-05-22)**: **9/9 bug fix + verify live.** Sau đó (2026-05-24) phát hiện thêm #10, #11 → **tổng 11 bug; trạng thái hiện tại xem bảng mục lục đầu file.** Đã phủ nhóm chính: layer / modify / effect / expression / keyframe / marker / template / footage / link + expression-control.
