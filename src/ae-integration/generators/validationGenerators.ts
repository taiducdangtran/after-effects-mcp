/**
 * MOGRT Validation & Essential Graphics Generators — barrel
 *
 * Tách để dễ bảo trì (Phase 9 cleanup). Public surface giữ nguyên qua re-export,
 * nên scriptGenerator.ts + registry không phải đổi gì.
 *
 *   - validationCoreGenerators.ts  — validate_for_mogrt_export, inspect/add EG panel,
 *                                     MOGRT controls (dropdown/slider/color/checkbox/group) (8 fn)
 *   - validationAuditGenerators.ts — color_scopes_check + audit_missing_fonts/effects/health (4 fn)
 */
export * from './validationCoreGenerators.js';
export * from './validationAuditGenerators.js';
