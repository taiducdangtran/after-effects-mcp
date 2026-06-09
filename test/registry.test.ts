/**
 * Regression guard for the src/tools/ split (refactor 2dc227c).
 *
 * The 143 tool definitions (140 + import_srt_as_text_layers Phase 9.1b + roundtrip_from_premiere + probe_video_frame Phase 9) were extracted out of stdio-server.ts into
 * src/tools/*.ts and aggregated by src/tools/index.ts. These tests pin the shape
 * and surface of that registry so a future edit can't silently drop a tool,
 * duplicate a name, break the generator/localHandler wiring, or reorder the list.
 */
import { TOOLS } from '../src/tools/index.js';

// Tools that run in-process (catalog queries + brand-kit wrappers), not via AE.
const LOCAL_HANDLER_TOOLS = [
  'apply_brand_kit_tglt',
  'audit_library_coverage',
  'get_brand_kit',
  'probe_video_frame',
  'query_tglt_asset_library',
  'roundtrip_from_premiere',
  'set_default_font_tglt',
].sort();

describe('tool registry (src/tools)', () => {
  test('registers exactly 143 tools', () => {
    expect(TOOLS).toHaveLength(143);
  });

  test('every tool name is unique', () => {
    const names = TOOLS.map((t) => t.name);
    const dupes = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
    expect(dupes).toEqual([]);
  });

  test('every tool is well-formed: name + description + object inputSchema', () => {
    for (const t of TOOLS) {
      expect(typeof t.name).toBe('string');
      expect(t.name.length).toBeGreaterThan(0);
      expect(typeof t.description).toBe('string');
      expect(t.description.length).toBeGreaterThan(0);
      expect(t.inputSchema).toBeTruthy();
      expect((t.inputSchema as { type?: string }).type).toBe('object');
    }
  });

  test('every tool has exactly one handler (generator XOR localHandler)', () => {
    for (const t of TOOLS) {
      const hasGen = typeof t.generator === 'function';
      const hasLocal = typeof t.localHandler === 'function';
      // exactly one must be true
      expect(hasGen !== hasLocal).toBe(true);
    }
  });

  test('localHandler tools are exactly the known in-process set', () => {
    const local = TOOLS.filter((t) => typeof t.localHandler === 'function')
      .map((t) => t.name)
      .sort();
    expect(local).toEqual(LOCAL_HANDLER_TOOLS);
  });

  test('the remaining tools are generator-bound', () => {
    const gen = TOOLS.filter((t) => typeof t.generator === 'function');
    expect(gen).toHaveLength(143 - LOCAL_HANDLER_TOOLS.length);
  });

  test('key tools across groups are present', () => {
    const names = new Set(TOOLS.map((t) => t.name));
    for (const n of [
      'create_project',
      'create_composition',
      'add_text_layer',
      'set_keyframe',
      'apply_effect',
      'render_composition',
      'apply_motion_recipe',
      'query_tglt_asset_library',
      'create_infographic_bar',
    ]) {
      expect(names.has(n)).toBe(true);
    }
  });

  test('registry order is stable (first/last unchanged vs the monolith)', () => {
    expect(TOOLS[0].name).toBe('create_project');
    expect(TOOLS[TOOLS.length - 1].name).toBe('create_infographic_bar');
  });
});
