/**
 * Layer-related Script Generators — barrel
 *
 * Tách để dễ bảo trì (Phase 9 cleanup). Public surface giữ nguyên qua re-export,
 * nên scriptGenerator.ts + registry không phải đổi gì.
 *
 *   - layerCreateGenerators.ts — solid/text/shape/null/adjustment/camera/light/AV/precompose (10 fn)
 *   - layerOpsGenerators.ts    — modify/delete/list/info/3D/cameraDoF/replaceWithComp/textOnPath (10 fn)
 */
export * from './layerCreateGenerators.js';
export * from './layerOpsGenerators.js';
