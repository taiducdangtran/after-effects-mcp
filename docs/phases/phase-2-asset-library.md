# Phase 2 — Asset Library Integration (gồm 2.5 + 2.6)

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-23 · 6 + 2 + 3 tool · Phase 2 (folded into branch), Phase 2.5 commits `586f823`+`8b2edc0`, Phase 2.6 commit `cb7b1ea`

**Mục tiêu:** Tận dụng 5.302 MOGRT + 1.694 .aep TGLT đã có. Build mới chỉ khi library không có.

## Task

| # | Tool | Mô tả | Trạng thái | File |
|---|---|---|---|---|
| 2.1 | `query_tglt_asset_library` | Search 144k assets catalog theo category/type/keyword/owner/ext. Local — đọc `assets.json` (64MB) cache trong session. Mark `online` flag cho mỗi result. Incremental scan: dừng khi đủ `limit`. | ✅ DONE 2026-05-23 | `src/library/catalogQuery.ts` |
| 2.2 | `mogrtify_existing_aep` | Open .aep external, autoExpose text Source Text + first shape fill colour, export MOGRT, close + restore prior project. Safety: refuse-on-dirty (force để override). | ✅ DONE 2026-05-23 | `src/ae-integration/generators/libraryGenerators.ts` |
| 2.3 | `audit_library_coverage` | Audit 10 element thông dụng (lower_third, callout, infographic, transition, end_card, logo_reveal, subscribe, quote, divider, animated_bg) → ok/thin/missing per element + recommendations. `mogrtOnly` option restrict count vào type=mogrt. | ✅ DONE 2026-05-23 | `src/library/catalogQuery.ts` (auditCoverage) |
| 2.4 | `create_lower_third_v2` | TGLT-branded lower-third (BG bar + name + subtitle) với slide-in animation; 3 EG (Name, Subtitle, Bar Color). One-shot build+export. | ✅ DONE 2026-05-23 | `src/ae-integration/generators/templateCardsGenerators.ts` |
| 2.5 | `create_callout_v2` | TGLT callout box + text với pop-in scale animation; 2 EG (Callout Text, Box Color). | ✅ DONE 2026-05-23 | same |
| 2.6 | `create_infographic_bar` | Animated bar chart (label + bar growing left→right + value text); 3 EG (Label, Value, Bar Color). | ✅ DONE 2026-05-23 | same |

## Audit findings (đã action)

`mogrtOnly` cho thấy 2 element MISSING (0 MOGRT trong category):
- `end_card` (intro_outro): 1406 file total nhưng 0 MOGRT — chủ yếu là `.aep` / `.aegraphic` / `.mp4`.
- `logo_reveal`: chỉ 13 file total, 0 MOGRT.

→ ✅ ĐÃ BUILD `create_end_card_mogrt` + `create_logo_reveal_mogrt` ở Phase 2.5. Library coverage giờ 10/10 elements OK qua tools built-in.

### Phase 2.5 verified live (AE 26.2.1x2)

| Tool | Scenario | Output | Verified |
|---|---|---|---|
| create_end_card_mogrt | defaults HD | 96.1KB | 4 EG props (Title/Subtitle/Channel/Button Color), idempotent |
| create_end_card_mogrt | 4K 6s custom text Fuji | 133.4KB | clientControls đúng, Vietnamese diacritics + em-dash giữ; Premiere SANDBOX import OK |
| create_logo_reveal_mogrt | text "LOGO" placeholder HD | 80.9KB | 1 EG prop (Brand), logoSource=text |
| create_logo_reveal_mogrt | real Fuji Smart PNG | 186.4KB | 1 EG prop, logoSource=file (imported), scale+opacity animation |

### Bug found + fixed trong build

12. `export` là reserved word ES3 — không dùng làm property key trong object literal. Renamed `export: exportResult` → `output: exportResult`.
13. `setTemporalEaseAtKey` cho Scale (spatial multi-dim property) — parameter array length mismatch. **Fix:** bỏ ease block cho logo Scale, dùng linear keyframes.

## Tiêu chí xong Phase 2

- [x] Query library trả về asset đúng trong < 2s — ✅ cold load 230ms (64MB JSON), filter ~8ms, query end-to-end <300ms
- [x] Convert 1 `.aep` mẫu thành `.mogrt` thành công — ✅ verified với `/private/tmp/mogrtify-target.aep` → `Mogrtify Target Test.mogrt` 17321 bytes
- [x] Audit report rõ ràng những gap nào còn lại trong library — ✅ default 10/10 ok, mogrtOnly 8/10 ok + 2 missing — recommendation actionable

## Lessons learned (catalog + mogrtify)

1. **Catalog ở `/Volumes/Hi/.../catalog/`** (TGLT-specific). Path hardcode + env override `TGLT_CATALOG_PATH`. Schema chuẩn ở `catalog.schema.json`.
2. **64MB JSON load OK trong session.** Cold load 230ms, filter 8ms. Module-scope cache invalidate qua `mtimeMs`. Không cần ijson streaming cho size này.
3. **Online/offline asymmetry rất lớn:** trong 144k assets, chỉ ~7k online trên /Volumes/Hi. Phần lớn MOGRT trên /Volumes/TGDG* offline. → `includeOffline` default `true` + per-asset `online` flag, không hide offline matches.
4. **Incremental online scan**: walk sorted matches, check `existsSync` từng cái cho đến đủ `limit`. Tránh stat hàng nghìn entry khi category to (overlay_vfx 6494).
5. **Tool MCP architecture cho local tool**: thêm `localHandler?: (args)=>Promise<any>` vào TOOLS entry. Dispatcher check `localHandler` trước → bypass AE bridge. Generator vẫn dùng cho AE tools.
6. **mogrtify safety**: refuse-on-dirty là RIGHT default. `force=true` opt-in để discard explicitly. Sau export: `app.project.close(DO_NOT_SAVE_CHANGES)` luôn — không bao giờ mutate file `.aep` nguồn trên đĩa.
7. **AutoExpose 2-branch (text Source Text + shape fill)** đủ cho ≥60% .aep template thông dụng.
8. **Mogrtify file lớn mất nhiều phút.** Verified live: "Minimal Titles Pack" 28MB / 1272 items → mogrtify ~4 phút. Client default timeout 90s trong file-communicator quá ngắn.
9. **Modal dialog từ external .aep có thể block CEP bridge polling.** Khi mogrtify open .aep có dependency missing (font, plugin), AE có thể pop modal mà `beginSuppressDialogs` không cover được.

## Production-flow test record (2026-05-23, AE 26.2.1x2)

| Tool | Test | Kết quả |
|---|---|---|
| query_tglt_asset_library | `category=lower_third type=mogrt limit=5` | 138 totalMatches, top 5 = PVH social platform variants |
| query_tglt_asset_library | `keyword=neon owner=TGLT` | 0 matches (correct) |
| query_tglt_asset_library | `category=transition includeOffline=false limit=5` | 5 online trong 409 scanned |
| audit_library_coverage | defaults | 10/10 ok |
| audit_library_coverage | mogrtOnly=true | 8/10 ok, missing: end_card + logo_reveal |
| mogrtify_existing_aep | dirty project + force=false | ✅ refused đúng spec |
| mogrtify_existing_aep | target.aep clean + autoExpose | ✅ exposed 2 props, MOGRT 17321 bytes, prior restored clean |
| mogrtify_existing_aep | Saber Light.aep (solids only) | ✅ surface egCount=0 error đúng |
| mogrtify_existing_aep + Premiere import | "Minimal Titles Pack" 28MB / 1272 items | ✅ ~4 phút render, MOGRT 252KB với 5 fill-color controls |
