# Phase 9 — AI Premium (Whisper / auto-edit / AI keyframe / color suggestion)

> **Status:** 🔮 FUTURE · 0/4 tool · Target 2026-Q4 · Nguồn gốc từ `mcp-server-upgrade-plan.md` Phase C

**Mục tiêu:** Đưa AI-grade automation vào AE-MCP — speech-to-text transcription, auto-edit theo content, AI-generated keyframes, auto color grading/LUT suggestion. Phase này **phụ thuộc spike kết quả** — chưa scope chi tiết.

## Tool — 4 món (preliminary)

| # | Tool | Mô tả ngắn | Phụ thuộc |
|---|---|---|---|
| 9.1 | Whisper transcription | Audio layer → subtitle/marker auto-generate qua Whisper subprocess (local hoặc API) | Whisper binary / OpenAI API |
| 9.2 | Auto-edit | Footage dài → AI suggest cut điểm theo silence/speech detection | Whisper + heuristic |
| 9.3 | AI keyframe generator | Editor mô tả motion ("bay vào từ trái, bounce nhẹ") → AI sinh keyframes có easing đúng | Foundation model + math |
| 9.4 | Auto color grading / LUT suggestion | Footage → AI suggest Lumetri preset + LUT từ catalog dựa trên mood/scene type | Image classifier + Lumetri preset library |

## Spike cần làm TRƯỚC khi code

1. **Whisper qua subprocess OK** — verified concept feasible. Cần benchmark accuracy/speed cho voice TGLT (giọng Bắc + Trung + Nam, có sub-brand "Thế Giới Lọc Tổng" / "Thế Giới Điện Giải").
2. **Auto-edit cần define scope rõ hơn** — chỉ silence-removal, hay full content-aware (giữ B-roll, cut talking-head)? Style A vs Style B logic khác nhau.
3. **AI keyframe**: cần datasets motion + math model. Có thể fallback dùng Anthropic Claude API kèm prompt-engineering thay vì train model riêng.
4. **Auto color**: kết hợp `apply_color_scopes_check` (Phase 7) + catalog LUT TGLT (8 file .cube ở `/Volumes/Hi/.../08_LUT_COLOR/`)?

## Risk (rất cao)

- **API dependency**: nếu Whisper local fail (Apple Silicon performance), phải dùng API → cost concern.
- **Scope creep**: "auto-edit" là khái niệm rộng — cần MVP rõ trước khi build.
- **Quality bar**: AI suggestion có thể không match TGLT brand → editor phải override. Tool cần fallback dễ dàng.
- **Phase 8 phụ thuộc**: muốn AI color suggestion cần audit_project_health (Phase 8.7) + apply_color_scopes_check (Phase 7) đã stable.

## Quyết định

Phase 9 sẽ chỉ kick-off **SAU khi Phase 8 đã ship + có 2 tuần "ổn định" không bug critical**. Spike research trước, code sau.

## Reference

- Plan gốc: [`docs/plans/archive/mcp-server-upgrade-phase-b-origin.md`](../plans/archive/mcp-server-upgrade-phase-b-origin.md)
