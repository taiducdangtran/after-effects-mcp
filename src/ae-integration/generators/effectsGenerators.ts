/**
 * Effects-related Script Generators — barrel
 *
 * Tách để dễ bảo trì (Phase 9 cleanup). Public surface giữ nguyên byte-for-byte
 * qua re-export, nên scriptGenerator.ts + registry không phải đổi gì.
 *
 *   - effectsCoreGenerators.ts — apply/modify/remove/reorder/copy/list + preset templates (8 fn)
 *   - effectsVfxGenerators.ts  — Lumetri, Keylight, Warp Stabilizer, LUT, Time Remap, Set Matte,
 *                                Color Finesse, particle systems, Light Wrap, Auto Color Match,
 *                                Content-Aware Fill (12 fn)
 */
export * from './effectsCoreGenerators.js';
export * from './effectsVfxGenerators.js';
