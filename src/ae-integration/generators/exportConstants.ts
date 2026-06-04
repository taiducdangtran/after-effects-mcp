/**
 * Shared output-folder defaults for the export/render generators.
 *
 * Premiere MCP knows to read deliverables from these folders. ExtendScript
 * expands "~" to the user home on macOS and Windows. Tách ra module riêng
 * (Phase 9 cleanup) để cả exportRenderGenerators.ts lẫn exportAdvancedGenerators.ts
 * dùng chung, tránh trùng hằng số.
 */
export const DEFAULT_OUTPUT_ROOT   = '~/Documents/ae-mcp-output';
export const DEFAULT_MOGRT_FOLDER  = DEFAULT_OUTPUT_ROOT + '/mogrt';
export const DEFAULT_RENDER_FOLDER = DEFAULT_OUTPUT_ROOT + '/render';
