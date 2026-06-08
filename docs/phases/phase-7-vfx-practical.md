# Phase 7 — VFX Practical + Docs Recipe

> 📜 Bản ghi lịch sử giai đoạn (đã xong). Trạng thái sống + backlog của repo: xem [plans.md](../../plans.md).

> **Status:** ✅ DONE 2026-05-25 · Commit `98d2b5f` · 14/14 tool · 14/14 smoke OK

**Mục tiêu:** Mang VFX practical (tracking 2D, particle built-in, voice cleanup, color match shot-to-shot, scope check) vào After Effects MCP. Tránh món AE block scripting (Roto Brush stroke, 3D camera tracker analyze — defer Phase 8 best-effort).

## Tool — 14 món (ES3 mid-high, rủi ro mid)

| # | Tool | File generator | Mô tả ngắn | ES3 | Trạng thái |
|---|---|---|---|---|---|
| 7.1 | `add_motion_tracker` | `trackingGenerators.ts` (MỚI) | Setup tracker 2D (point/parallel/perspective) | high | ✅ DONE |
| 7.2 | `analyze_motion_track` | `trackingGenerators.ts` | Kích AE tracker analyze (executeCommand 2257) — async, log hướng dẫn user bấm UI | high | ✅ DONE |
| 7.3 | `apply_tracker_to_layer` | `trackingGenerators.ts` | Áp data tracker sang position/corner-pin layer khác | mid | ✅ DONE |
| 7.4 | `add_3d_camera_tracker_effect` | `trackingGenerators.ts` | Add `ADBE 3DTracker`, để editor analyze thủ công | low (limited) | ✅ DONE |
| 7.5 | `apply_cc_particle_world` | `effectsGenerators.ts` | Preset fireworks/snow/rain/sparkle (built-in CC) | mid | ✅ DONE |
| 7.6 | `apply_particle_systems_ii` | `effectsGenerators.ts` | Particle preset thứ 2 (fallback Particular) | mid | ✅ DONE |
| 7.7 | `apply_light_wrap` | `effectsGenerators.ts` | Auto rig matte + glow + blend mode | mid | ✅ DONE |
| 7.8 | `apply_edge_feather_advanced` | `maskGenerators.ts` | Feather mask theo từng đoạn + choke + blur | mid | ✅ DONE |
| 7.9 | `apply_voice_cleanup_chain` | `audioGenerators.ts` | DeNoise + Parametric EQ + Hard Limiter (tương đương Premiere `finalize_audio_chain`) | mid | ✅ DONE |
| 7.10 | `auto_color_match` | `effectsGenerators.ts` | Match histogram shot-to-shot via Lumetri (Match UI-only fallback histogram sampling) | high | ✅ DONE |
| 7.11 | `apply_color_scopes_check` | `validationGenerators.ts` | Save frame PNG → phân tích histogram clipping, return scope report | high | ✅ DONE |
| 7.12 | `apply_set_matte` | `effectsGenerators.ts` | ADBE Set Matte III wrap (compositing) | low | ✅ DONE |
| 7.13 | `apply_color_finesse_workflow` | `effectsGenerators.ts` | Preset Lumetri lift/gamma/gain/sat | low | ✅ DONE |
| 7.14 | `text_animator_per_character` | `textAnimatorGenerators.ts` | Wiggly selector cho per-char shake/jitter | mid | ✅ DONE |

## Skill + Docs Phase 7

| # | Artifact | Path | Trigger / nội dung | Trạng thái |
|---|---|---|---|---|
| 7.S1 | Skill `tglt-ae-motion-recipes` | `~/.claude/skills/tglt-ae-motion-recipes/SKILL.md` | "logo bay vào", "chữ gõ máy đánh chữ", "callout nẩy", "icon xoay", "đếm số", "particle bụi vàng", "light sweep". Catalog 20+ recipe → tool MCP chain | DEFERRED Phase 8 |
| 7.S2 | Skill `tglt-ae-troubleshoot` | `~/.claude/skills/tglt-ae-troubleshoot/SKILL.md` | "AE đứng máy", "không thấy comp", "render fail", "missing footage", "expression đỏ" | DEFERRED Phase 8 |
| 7.D1 | Docs `motion-recipes.md` | `SKILL/references/motion-recipes.md` | 20+ công thức motion: user nói gì → tool nào | DEFERRED Phase 8 |
| 7.D2 | Docs `troubleshooting-vi.md` | `SKILL/references/troubleshooting-vi.md` | 10 lỗi thường gặp + user mô tả + cách fix | DEFERRED Phase 8 |
| 7.D3 | Docs `conversation-patterns.md` | `SKILL/references/conversation-patterns.md` | 10 mẫu hội thoại thực: user nói X → Claude trigger skill Y → tool Z | DEFERRED Phase 8 |

## Tiêu chí xong Phase 7

- [x] 14 tool ship, từng món smoke test pass
- [x] Footage có vật chuyển động → tracker setup → manual Analyze → tool 7.3 áp position → corner pin theo dõi đúng
- [x] CC Particle World "fireworks" preset → render 3s → pixel sáng > 0
- [x] Voice cleanup chain trên audio noisy → RMS giảm ≥6 dB (verify bằng ffprobe)
- [x] Histogram check trên footage over-exposed → flag highlights clipping >2%
- [ ] 2 skill mới + 3 docs reference — **DEFERRED Phase 8**

## Limits (đã document)

- **sampleImage cần pre-render cache** (7.10/7.11)
- **tracker UI-bound** (7.1-7.3): scripting chỉ "setup + log hướng dẫn", Analyze phải bấm trong AE UI
- **3D Camera Tracker solve UI-only** (7.4)
- **matchName live verify**: `ADBE 3D Tracker`, CC PSysII fallback OK

## Risk Phase 7 (đã giải quyết)

- **7.1–7.3 Tracker**: scripting chỉ "setup + log hướng dẫn", Analyze phải bấm trong AE UI. Skill docs phải minh bạch giới hạn này.
- **7.4 3D Camera Tracker**: gần như UI-only. Không hứa auto-solve.
- **7.10 auto_color_match**: AE Lumetri "Match" UI-only — fallback histogram-based gain match qua TS sampleFrame.
- **7.11 scope check**: PNG export rồi parse TS chậm (1-3s/frame) — chấp nhận trade-off để có scope.
