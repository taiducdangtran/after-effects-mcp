# Phase 8 — Finishing + Audit + VFX nặng

> **Status:** 📋 PLANNED · 0/12 tool · ETA 2026-07-04 → 2026-07-20

**Mục tiêu:** Hoàn thiện toàn bộ pipeline: render preset đầy đủ (H.264 bitrate, ProRes, PNG/DPX/EXR), audit project health pre-delivery, và wrapper cho VFX nặng (Roto Brush, Content-Aware Fill, Mocha AE). Phase rủi ro cao nhất — nhiều tool là wrapper best-effort vì Adobe không expose API.

## Tool — 12 món (nhiều món UI-bound)

| # | Tool | File generator | Mô tả ngắn | ES3 |
|---|---|---|---|---|
| 8.1 | `init_rotobrush` | `trackingGenerators.ts` | Add `ADBE Rotobrush 2` effect — **không tự vẽ stroke** (Adobe không expose) | low (limited) |
| 8.2 | `set_rotobrush_propagation` | `trackingGenerators.ts` | Set propagation frames + feather | low |
| 8.3 | `apply_content_aware_fill_workflow` | `effectsGenerators.ts` | Rig mask + mở panel (Generate Fill không có API) | mid (UI-bound) |
| 8.4 | `apply_mocha_workflow` | `trackingGenerators.ts` | Wrap legacy Mocha AE (free, ship sẵn) | low |
| 8.5 | `audit_missing_fonts` | `validationGenerators.ts` | Quét `app.fonts.missingOrSubstitutedFonts` toàn project | low |
| 8.6 | `audit_missing_effects` | `validationGenerators.ts` | Walk layer.effects, flag missing===true | low |
| 8.7 | `audit_project_health` | `validationGenerators.ts` | Tổng hợp missing footage + fonts + effects + expr lỗi + zero-fps comp | mid |
| 8.8 | `render_h264_advanced` | `exportGenerators.ts` | H.264 với bitrate target (OM template-based, document custom template creation) | high |
| 8.9 | `render_prores_4444` | `exportGenerators.ts` | Apple ProRes 422 HQ/4444/4444 XQ (macOS only) | mid |
| 8.10 | `render_png_sequence_alpha` | `exportGenerators.ts` | PNG sequence + alpha channel | low |
| 8.11 | `render_dpx_exr` | `exportGenerators.ts` | DPX/EXR cho VFX delivery | mid |
| 8.12 | `send_to_ame_replace` | `exportGenerators.ts` | Send to AME — **macOS broken** (bugs.md), Windows OK, fallback native renderQueue + log warning | high |

## Skill + Docs Phase 8

| # | Artifact | Path | Trigger / nội dung |
|---|---|---|---|
| 8.S1 | Skill `tglt-ae-glossary` | `~/.claude/skills/tglt-ae-glossary/SKILL.md` | "precomp là gì", "easing là gì", "track matte hiểu sao". 1-2 câu tiếng Việt đời thường, không gọi tool |
| 8.D1 | Docs `ae-to-mogrt-bridge.md` | `SKILL/references/ae-to-mogrt-bridge.md` | Quy trình AE comp → validate → `.mogrt` → Premiere `import_mogrt` chi tiết |
| 8.D2 | Docs `non-editor-vi.md` | `SKILL/references/non-editor-vi.md` | Bản tiếng Việt đời thường của `SKILL.md` chính (thay jargon bằng từ thông dụng) |

## Tiêu chí xong Phase 8

- [ ] 12 tool ship, smoke test pass (kể cả các món UI-bound — verify rằng tool kích hoạt đúng, docs nói rõ giới hạn)
- [ ] Audit project có 1 missing font + 1 missing footage → report đúng cả 2
- [ ] Render H.264 với bitrate target → file size trong ±10% target
- [ ] PNG sequence 24fps × 2s → đếm 48 file PNG có alpha
- [ ] ProRes 4444 trên macOS → mở được QuickTime, có alpha
- [ ] 1 skill + 2 docs reference

## Risk Phase 8 (cao nhất)

- **8.1 Roto Brush**: scripting chỉ apply được effect, KHÔNG vẽ được stroke (Adobe không expose stroke API). Tool = wrapper kích hoạt, docs ghi rõ "đến bước này bạn vẽ stroke trong AE UI".
- **8.3 Content-Aware Fill**: chỉ mở panel; "Generate Fill Layer" không có scripting API.
- **8.8 H.264 advanced bitrate**: AE OM templates không expose bitrate qua script — phải tạo template trong AE UI trước, lưu tên, rồi `applyTemplate(name)`. Tool sẽ liệt kê preset có sẵn + docs hướng dẫn user tạo custom template.
- **8.12 Send to AME macOS**: broken trên AE 2025+ (đã ghi bugs.md). Tool chỉ chạy Win; macOS fallback native renderQueue + log warning rõ ràng.

## Carried over từ Phase 7 (deferred)

Skill + docs sau cũng deferred sang Phase 8:

- Skill `tglt-ae-motion-recipes` (recipe motion → tool chain)
- Skill `tglt-ae-troubleshoot` (lỗi thường gặp)
- Skill `tglt-ae-onboarding` (lần đầu xài AE)
- Skill `tglt-ae-to-premiere-bridge` (đem comp qua Premiere)
- Docs `decision-tree.md`, `glossary-vi.md`, `onboarding-flow.md`, `motion-recipes.md`, `troubleshooting-vi.md`, `conversation-patterns.md`
