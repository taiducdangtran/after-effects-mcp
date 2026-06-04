/**
 * Unit tests for the AE error mapper (pure functions, no After Effects needed).
 */
import {
  parseError,
  createErrorResponse,
  formatError,
  isRecoverable,
  AEErrorCode,
} from '../src/ae-integration/errorHandler.js';

describe('errorHandler', () => {
  test('parseError maps known message patterns to codes', () => {
    expect(parseError('Request timeout after 30s').code).toBe(AEErrorCode.TIMEOUT);
    expect(parseError('composition not found').code).toBe(AEErrorCode.COMP_NOT_FOUND);
    expect(parseError(new Error('layer locked')).code).toBe(AEErrorCode.LAYER_LOCKED);
    expect(parseError('render failed: missing footage').code).toBe(AEErrorCode.RENDER_FAILED);
  });

  test('parseError falls back to UNKNOWN for unrecognised text', () => {
    const e = parseError('zxcv qwerty nonsense');
    expect(e.code).toBe(AEErrorCode.UNKNOWN);
    expect(e.details).toBe('zxcv qwerty nonsense');
  });

  test('createErrorResponse returns the MCP error shape with details appended', () => {
    const r = createErrorResponse('save failed: disk full');
    expect(r.success).toBe(false);
    expect(r.errorCode).toBe(AEErrorCode.SAVE_FAILED);
    expect(typeof r.error).toBe('string');
    expect(r.error).toContain('disk full');
    expect(typeof r.suggestion).toBe('string');
  });

  test('isRecoverable is true only for transient codes', () => {
    expect(isRecoverable(AEErrorCode.TIMEOUT)).toBe(true);
    expect(isRecoverable(AEErrorCode.PROJECT_BUSY)).toBe(true);
    expect(isRecoverable(AEErrorCode.NO_PROJECT)).toBe(false);
    expect(isRecoverable(AEErrorCode.SCRIPT_ERROR)).toBe(false);
  });

  test('formatError includes the code and a suggestion line', () => {
    const f = formatError(parseError('render failed'));
    expect(f).toContain('AE_RENDER_FAILED');
    expect(f).toContain('Suggestion:');
  });
});
