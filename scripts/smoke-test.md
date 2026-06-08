# After Effects MCP — Smoke Test Checklist

> Quy trình smoke test thủ công khi ship tool MCP mới hoặc sau khi sửa generator. Phase 8+ sẽ tham chiếu file này. Hiện tại **chưa có script tự động** — mọi smoke gọi tool qua Claude Code session.

---

## 🔑 Pre-flight (BẮT BUỘC trước smoke)

1. **Build code mới:**
   ```bash
   cd ~/after-effects-mcp
   npm run build
   ```

2. **Kill node MCP process cũ** (process command thật là `node /Users/.../dist/index.js`):
   ```bash
   pkill -f "after-effects-mcp/dist/index.js"
   ```
   ⚠️ KHÔNG dùng `pkill -f "stdio-server"` — pattern không match.

3. **Reload CEP panel trong After Effects:**
   - Window → Extensions → After Effects MCP (nếu đã mở: đóng panel rồi mở lại)
   - Reconnect button KHÔNG đủ — phải reload toàn bộ panel để re-load `cep-extension/jsx/host.jsx`

4. **Restart Claude Code** (nếu vừa thêm tool MCP mới):
   - `/restart` trong Claude Code để harness refresh tool registry
   - Batch build N tool → 1 restart cũng OK

5. **Mở comp test thật** (không dùng comp 640×360 trống):
   - `~/Desktop/ae-mcp-test.aep` có comp `Thế Giới Lọc Tổng` 1920×1080 với 5 EG properties exposed
   - Hoặc dùng project TGLT thật từ `/Volumes/Hi/EDITOR/After Effects/01_PROJECTS/`

---

## ✅ Smoke checklist theo phase (gọi qua Claude Code MCP tool)

### Phase 0 — Validator + EG (3 tool)

- [ ] `mcp__ae-mcp__validate_for_mogrt_export` → trả `valid: true`, 0 errors trên comp test
- [ ] `mcp__ae-mcp__inspect_essential_graphics_panel` → liệt kê đúng 5 properties đã exposed
- [ ] `mcp__ae-mcp__add_property_to_essential_graphics` → expose Source Text + re-inspect thấy thêm

### Phase 1 — Export pipeline (4 tool)

- [ ] `mcp__ae-mcp__list_render_presets` → liệt kê ≥18 OM + ≥6 RS template
- [ ] `mcp__ae-mcp__get_output_folder` → resolve `~/Documents/ae-mcp-output/`
- [ ] `mcp__ae-mcp__render_composition` Lossless preset → file .mov hợp lệ trong 1-3s
- [ ] `mcp__ae-mcp__export_as_mogrt` → file .mogrt zip hợp lệ + Premiere import OK

### Phase 2 — Asset library + brand-aware generator (8 tool)

- [ ] `mcp__ae-mcp__query_tglt_asset_library` `category=lower_third type=mogrt limit=5` → trả ≥1 result với `online` flag đúng
- [ ] `mcp__ae-mcp__audit_library_coverage` defaults → trả 10/10 ok
- [ ] `mcp__ae-mcp__audit_library_coverage` `mogrtOnly=true` → trả 8/10 ok, 2 missing (end_card, logo_reveal)
- [ ] `mcp__ae-mcp__mogrtify_existing_aep` với /tmp/sample.aep clean → MOGRT export thành công
- [ ] `mcp__ae-mcp__create_lower_third_v2` → MOGRT với 3 EG controls
- [ ] `mcp__ae-mcp__create_callout_v2` → MOGRT với 2 EG controls
- [ ] `mcp__ae-mcp__create_infographic_bar` → MOGRT với 3 EG controls
- [ ] `mcp__ae-mcp__create_end_card_mogrt` + `create_logo_reveal_mogrt` → cả 2 export OK

### Phase 3 — Brand kit (5 tool)

- [ ] `mcp__ae-mcp__get_brand_kit` → load `~/tglt-brand-kit.json`, trả brand=TGLT
- [ ] `mcp__ae-mcp__set_default_font_tglt` probe 4 font → 4/4 đúng outcome (installed/substituted/not_installed)
- [ ] `mcp__ae-mcp__match_premiere_sequence_settings` width/height/fps → comp match, `allMatch: true` (epsilon-tolerant)
- [ ] `mcp__ae-mcp__apply_brand_kit_tglt` scope=all → text+shape đổi theo brand

### Phase 5 — Editor-grade (12 tool)

**Mask + matte:**
- [ ] `mcp__ae-mcp__add_mask` rect + feather 20 → mask shape đúng, mode mặc định "Add"
- [ ] `mcp__ae-mcp__set_track_matte` ALPHA → layer N có trackMatteType đúng

**Color:**
- [ ] `mcp__ae-mcp__apply_lumetri` 13 props (Basic + Creative + Vignette) → read-back đúng giá trị
- [ ] `mcp__ae-mcp__apply_lut` (Lumetri mode) → return `status="manual-load-required"` + manualSteps

**Keying + stabilize:**
- [ ] `mcp__ae-mcp__apply_keylight` 5 top-level + 6 matte props → 11/11 set OK
- [ ] `mcp__ae-mcp__apply_warp_stabilizer` 4 props → ASYNC, AE shows "Analyzing"

**Text + audio:**
- [ ] `mcp__ae-mcp__set_text_animator_range` opacity + position + autoStagger → range RAMP_UP, easeHigh/Low set
- [ ] `mcp__ae-mcp__set_audio_levels_keyframes` mono [4kf] + stereo split [4kf] → keyframes đúng dB
- [ ] `mcp__ae-mcp__apply_audio_ducking` voice/music layer → 4-key envelope clamped vào music bounds

**Shape filters + render batch:**
- [ ] `mcp__ae-mcp__add_shape_trim_paths` 4 props + End animate → keyframed
- [ ] `mcp__ae-mcp__add_shape_repeater` 7 props (3 top + 4 transform) → matchName `ADBE Vector Repeater Transform` reach OK
- [ ] `mcp__ae-mcp__render_queue_batch` Lossless + H264 → 2/2 file ghi OK trong <2s

### Phase 6 — Motion Graphics Pro (16 tool)

**Time:**
- [ ] `mcp__ae-mcp__time_remap_layer` freeze/reverse/speed_ramp → 5/5 mode OK
- [ ] `mcp__ae-mcp__add_speed_ramp` multi-point → temporal ease applied
- [ ] `mcp__ae-mcp__freeze_frame` split + freeze N giây → split point + frozen frame đúng

**3D + path:**
- [ ] `mcp__ae-mcp__set_3d_layer` orientation + rotation X/Y/Z → reach qua Transform Group OK
- [ ] `mcp__ae-mcp__set_camera_depth_of_field` focusDistance + aperture + blurLevel → 3/3 set
- [ ] `mcp__ae-mcp__add_text_on_path` Path Options → matchName fallback chain AE 2026 OK
- [ ] `mcp__ae-mcp__animate_along_path` Null/Text layer → Position keyframes qua Transform Group

**MOGRT controls:**
- [ ] `mcp__ae-mcp__add_mogrt_dropdown_control` 5 items → effect rename SAU re-resolve OK
- [ ] `mcp__ae-mcp__add_mogrt_slider_range` min/max → range visible trong EG
- [ ] `mcp__ae-mcp__add_mogrt_color_picker` → EG color swatch OK
- [ ] `mcp__ae-mcp__add_mogrt_checkbox` → EG checkbox toggle OK

**Bridge + dual-aspect + VN font:**
- [ ] `mcp__ae-mcp__group_mogrt_properties` → controls gom thành group
- [ ] `mcp__ae-mcp__create_dual_aspect_mogrt` 16:9 + 9:16 → cả 2 MOGRT export
- [ ] `mcp__ae-mcp__import_premiere_sequence` .prproj → AE thấy comp tương ứng *(deferred — chưa có .prproj test)*
- [ ] `mcp__ae-mcp__replace_layer_with_comp` → replaceSource OK
- [ ] `mcp__ae-mcp__set_vietnamese_font_safe` quét text thiếu glyph → fallback BeVietnamPro

### Phase 7 — VFX Practical (14 tool)

**Tracking:**
- [ ] `mcp__ae-mcp__add_motion_tracker` 2D point/parallel/perspective → tracker setup OK
- [ ] `mcp__ae-mcp__analyze_motion_track` → kích AE tracker (async, editor bấm Analyze)
- [ ] `mcp__ae-mcp__apply_tracker_to_layer` position/corner-pin → áp data tracker
- [ ] `mcp__ae-mcp__add_3d_camera_tracker_effect` → effect add (UI-only solve)

**Particle + composite:**
- [ ] `mcp__ae-mcp__apply_cc_particle_world` fireworks preset → render 3s thấy pixel sáng
- [ ] `mcp__ae-mcp__apply_particle_systems_ii` fallback → OK
- [ ] `mcp__ae-mcp__apply_light_wrap` → matte + glow rig
- [ ] `mcp__ae-mcp__apply_set_matte` → ADBE Set Matte III applied

**Mask + feather:**
- [ ] `mcp__ae-mcp__apply_edge_feather_advanced` per-segment + choke + blur

**Audio + color:**
- [ ] `mcp__ae-mcp__apply_voice_cleanup_chain` (DeNoise + EQ + Hard Limiter) → RMS giảm ≥6 dB
- [ ] `mcp__ae-mcp__auto_color_match` shot-to-shot histogram → Lumetri match
- [ ] `mcp__ae-mcp__apply_color_scopes_check` over-exposed footage → flag highlights clipping >2%
- [ ] `mcp__ae-mcp__apply_color_finesse_workflow` preset → lift/gamma/gain/sat

**Text:**
- [ ] `mcp__ae-mcp__text_animator_per_character` wiggly selector → per-char shake/jitter OK

---

## 🔄 E2E demo (sau khi tool đơn đã pass)

### Demo 1 — TGLT Lower Third end-to-end (Phase 0-3)

```
1. create_composition 1920×1080 30fps 5s "TGLT E2E Test"
2. create_lower_third_v2 (autoExport: false)
3. add_mask rect 100×200 + feather 20
4. apply_lumetri 10 props (Basic + Creative + Vignette)
5. validate_for_mogrt_export → 0 errors
6. export_as_mogrt → ~/Documents/ae-mcp-output/mogrt/tglt_e2e.mogrt
7. (Premiere MCP) import_mogrt + add_to_timeline V5
8. Verify: clip xuất hiện trên SANDBOX sequence, 3 clientControls đúng, Vietnamese diacritics OK
```

### Demo 2 — Dual-aspect render (Phase 6)

```
1. create_composition 1920×1080
2. create_lower_third_v2
3. create_dual_aspect_mogrt → exports cả 16:9 và 9:16
4. render_queue_batch Lossless + H264 cho cả 2
```

### Demo 3 — VFX tracking (Phase 7, có UI step)

```
1. import_footage (clip có vật chuyển động)
2. add_motion_tracker → tracker setup
3. (Editor bấm Analyze trong AE UI manual)
4. apply_tracker_to_layer → position track theo vật
5. render_composition
```

---

## 🚨 Khi smoke FAIL

1. **Đọc error message** trong response (CEP panel log + Claude tool result).
2. **Probe live** trong AE console nếu lỗi matchName/property:
   ```
   app.project.activeItem.layer(1).property("ADBE Something")
   ```
3. **Ghi DECISIONS LOG** trong file phase tương ứng (`docs/phases/phase-N-*.md` mục "Decision log") theo format:
   - (a) Triệu chứng
   - (b) Nguyên nhân thật
   - (c) Fix
   - (d) Cách test
4. **Fix generator** → quay lại pre-flight step 1.

⚠️ **KHÔNG SKIP fix.** Bug carry-over qua phase sau gấp 5 lần chi phí.

---

## 📊 Smoke result tracking

Sau mỗi smoke session, update memory:
- `~/.claude/projects/-Users-tai-ddtran-after-effects-mcp/memory/ae-mcp-pipeline-status.md`
- Format: `Phase N — X/Y smoke pass, commit <hash>, ngày YYYY-MM-DD`
