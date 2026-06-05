# Phase 3 — Brand Kit + Premiere-aware

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-23 · Commits `b88e4ed` + `90c7bc3` · 4/4 (+1 utility) tool verified live

**Mục tiêu:** AE comp tự động match brand TGLT + sequence settings của Premiere.

## Task

| # | Tool | Mô tả | Trạng thái | File |
|---|---|---|---|---|
| 3.1 | Tạo `~/tglt-brand-kit.json` | Schema: brand, fullName, version, colors (primary/secondary/accent/white/black với hex + rgb01), fonts (heading/body/mono với postScriptName + fallback), logo (primary/white), templates (intro/outro), subBrands. Outside-repo (user-specific) — default `~/tglt-brand-kit.json`, override `TGLT_BRAND_KIT_PATH`. | ✅ DONE 2026-05-23 | `~/tglt-brand-kit.json` (user-side); loader `src/library/brandKit.ts` |
| 3.2 | `apply_brand_kit_tglt` | localHandler đọc brand-kit, build script qua `generateApplyBrandKit`, execute. Heuristic: text fontSize >= headingMinSize (default 36) → heading font; else body font. Shape: snap first fill colour của mỗi shape layer về primary. `scope: fonts \| colors \| all`. | ✅ DONE 2026-05-23 | `src/ae-integration/generators/brandGenerators.ts` |
| 3.3 | `match_premiere_sequence_settings` | Pure generator nhận width/height/frameRate/pixelAspectRatio/duration → set comp.* properties. Cross-MCP orchestration là responsibility của Claude. | ✅ DONE 2026-05-23 | same |
| 3.4 | `set_default_font_tglt` (probe) | `app.fonts.getFontsByPostScriptName(name)` + check `app.fonts.missingOrSubstitutedFonts` set. 3 outcome: `installed` / `substituted` / `not_installed`. Default probe brand-kit fonts. | ✅ DONE 2026-05-23 | same |
| 3.5 | `get_brand_kit` (utility) | Trả về full brand kit JSON cho Claude orchestrator inspect. Local — không touch AE. | ✅ DONE 2026-05-23 | same |

## Tiêu chí xong Phase 3

- [x] Tạo MOGRT mới mặc định màu/font TGLT, không cần tự nhớ tham số — ✅ verified live: text Helvetica → SVN-Gilroy heading + BeVietnamPro-Regular body, shape fill xanh → primary red `[0.784,0.063,0.188]`
- [x] Comp AE auto-match Premiere sequence đang mở — ✅ verified live: 640×360/30fps → 1920×1080/30fps, `allMatch: true`.

## Lessons learned (brand-kit + font probing)

1. **Font probe via TextDocument round-trip không reliable.** `doc.font = "Anything"` + setValue + read-back returns "Anything" verbatim cho random strings, nhưng silent-substitute cho display names. False positive đáng kể trong test đầu.
2. **Authoritative API: `app.fonts.missingOrSubstitutedFonts`** (AE 2024+). Combined với `app.fonts.getFontsByPostScriptName(name).length`:
   - length 0 → never referenced → `not_installed`
   - length > 0 && in missingOrSubstituted → AE đang fake → `substituted`
   - length > 0 && not in missingOrSubstituted → `installed`
3. **`app.fonts.allFonts` includes EVERY font ever referenced** by any open project, kể cả missing. Membership alone không đủ proof of install.
4. **`technology` field trên FontObject không phải installed-vs-missing flag.** Nó là format hint, không reliable cho probe.
5. **PostScript name vs display name khác nhau.** `Be Vietnam Pro` (display) vs `BeVietnamPro-Regular` (PostScript). Brand kit MUST dùng PostScript name. Plain-English name fail probe đúng.
6. **localHandler ctx pattern:** dispatcher pass `{ communicator }` qua arg thứ 2 của localHandler. Pure-local tool ignore ctx; hybrid tool (cần load config local + run JSX) gọi `ctx.communicator.executeScript(generatedScript)`. Cho phép kiến trúc sạch.

## Production-flow test record (2026-05-23, AE 26.2.1x2)

| Tool | Test | Kết quả |
|---|---|---|
| get_brand_kit | load `~/tglt-brand-kit.json` | brand=TGLT, 5 colors, 3 fonts loaded |
| set_default_font_tglt | probe 8 fonts (4 valid PostScript + 4 invalid/missing) | 4 installed, 1 substituted (MenloRegular sai PostScript), 3 not_installed. 0 false-positive. |
| match_premiere_sequence_settings | comp 640×360/30fps → 1920×1080/30fps PAR 1.0 | allMatch=true, comp.width/height/frameRate/pixelAspect đều updated |
| apply_brand_kit_tglt | comp test với Helvetica heading 56pt + Helvetica body 18pt + shape fill xanh | 3 changes: Headline font → SVN-Gilroy (size 56 >= 36), Body → BeVietnamPro-Regular, BG Bar fill → primary red. |

## Full integration P1+P2+P3 test (2026-05-23, AE 26.2.1x2 + Premiere 26.2.2)

End-to-end pipeline với 4K 59.94fps comp matching Premiere "Sequence dựng official":

| Stage | Action | Kết quả |
|---|---|---|
| Premiere → AE | `get_sequence_settings` (Premiere) → `match_premiere_sequence_settings` (AE) | 640×360/30 → 3840×2160/59.94, allMatch=true (epsilon-tolerant) |
| Build comp | Heading 96pt + body 48pt + shape fill xanh | 3 layers |
| Brand kit | `apply_brand_kit_tglt` scope=all | 3 changes — cả 2 text → SVN-Gilroy, shape → primary red |
| EG | Expose 3 properties (Name, Subtitle, Bar Color) | egCount=3 |
| Export | `export_as_mogrt` templateName "TGLT 4K Lower Third — Fuji" | 18KB MOGRT, Unicode em-dash filename OK |
| Render | Lossless `.mov` 4K 59.94 2s | 31.56MB, 2.7s render |
| Render | H.264 15Mbps `.mp4` 4K 59.94 2s | 54KB (comp tĩnh → nén cực chặt), 3.6s render |
| Cross-MCP | Premiere SANDBOX import | clip "TGLT 4K Lower Third — Fuji", 3 clientControls đúng, Vietnamese diacritics + em-dash round-trip 100% |

### Bug found + fixed during full-integration test

10. **`allMatch` strict equality false-negative.** AE stores `frameRate` as float32 (`59.94` → `59.9400024414062`) and snaps `duration` to the nearest whole frame at the new rate. Fixed with epsilon tolerance: `fps < 0.01`, `PAR < 0.001`, `duration < (1/fps)+0.001`.
11. **`headingMinSize=36` default không phù hợp 4K.** Calibrated for HD (1920×1080). For 4K comps body text commonly ≥48pt, triggering the heading branch. Updated tool description to recommend raising headingMinSize (e.g. 72) for 4K.
