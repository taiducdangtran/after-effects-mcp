/**
 * Main Script Generator
 *
 * Central registry for all script generators.
 */

// Project generators
export {
  generateCreateProject,
  generateOpenProject,
  generateSaveProject,
  generateCloseProject,
  generateGetProjectInfo,
  generateImportFootage,
  generateListProjectItems,
  generateImportPremiereSequence,
  generateRoundtripFromPremiere
} from './generators/projectGenerators.js';

// Composition generators
export {
  generateCreateComposition,
  generateModifyComposition,
  generateDuplicateComposition,
  generateDeleteComposition,
  generateListCompositions,
  generateGetCompositionInfo,
  generateSetActiveComposition
} from './generators/compositionGenerators.js';

// Layer generators
export {
  generateAddSolidLayer,
  generateAddTextLayer,
  generateAddTextLayerAdvanced,
  generateAddShapeLayer,
  generateAddNullLayer,
  generateAddAdjustmentLayer,
  generateAddCameraLayer,
  generateAddLightLayer,
  generateAddAVLayer,
  generatePrecomposeLayers,
  generateModifyLayer,
  generateDeleteLayer,
  generateListLayers,
  generateGetLayerInfo,
  generateGetShapeInfo,
  generateFreezeFrame,
  generateSet3DLayer,
  generateSetCameraDepthOfField,
  generateAddTextOnPath,
  generateReplaceLayerWithComp
} from './generators/layerGenerators.js';

// Keyframe generators
export {
  generateSetKeyframe,
  generateSetKeyframeAdvanced,
  generateApplyEasyEase,
  generateSetTemporalEase,
  generateOffsetKeyframes,
  generateScaleKeyframeTiming,
  generateReverseKeyframes,
  generateCopyKeyframes,
  generateGetKeyframes,
  generateAddSpeedRamp,
  generateAnimateAlongPath
} from './generators/keyframeGenerators.js';

// Expression generators
export {
  generateSetExpression,
  generateGetExpression,
  generateRemoveExpression,
  generateEnableExpression,
  generateAddExpressionControl,
  generateApplyExpressionTemplate,
  generateLinkProperties,
  generateBatchSetExpressions,
  getExpressionTemplates
} from './generators/expressionGenerators.js';

// Effect generators
export {
  generateApplyEffect,
  generateApplyEffectTemplate,
  generateModifyEffectProperties,
  generateRemoveEffect,
  generateReorderEffects,
  generateCopyEffects,
  generateListEffects,
  generateApplyLumetri,
  generateApplyKeylight,
  generateApplyWarpStabilizer,
  generateApplyLut,
  generateTimeRemapLayer,
  getEffectTemplates,
  // Phase 7
  generateApplySetMatte,
  generateApplyColorFinesse,
  generateApplyCCParticleWorld,
  generateApplyParticleSystemsII,
  generateApplyLightWrap,
  generateAutoColorMatch,
  // Phase 8 — Content-Aware Fill workflow wrapper
  generateApplyContentAwareFillWorkflow
} from './generators/effectsGenerators.js';

// Shape filter generators (Phase 5c — Trim Paths + Repeater)
export {
  generateAddShapeTrimPaths,
  generateAddShapeRepeater
} from './generators/shapeFilterGenerators.js';

// Mask + track matte generators (Phase 5a — editor-grade core)
export {
  generateAddMask,
  generateSetTrackMatte,
  // Phase 7
  generateApplyEdgeFeatherAdvanced
} from './generators/maskGenerators.js';

// Text Animator + Range Selector generator (Phase 5b)
export {
  generateSetTextAnimatorRange,
  // Phase 7
  generateTextAnimatorPerCharacter
} from './generators/textAnimatorGenerators.js';

// Audio generators (Phase 5b — BGM/voice ducking + levels keyframes)
export {
  generateSetAudioLevelsKeyframes,
  generateApplyAudioDucking,
  // Phase 7
  generateApplyVoiceCleanupChain
} from './generators/audioGenerators.js';

// Template generators
export {
  generateCreateLowerThird,
  generateCreateTitleCard,
  generateCreateTransition,
  generateCreateLogoReveal,
  generateCreateTextAnimator
} from './generators/templateGenerators.js';

// Asset generators
export {
  generateImportFolder,
  generateReplaceFootage,
  generateOrganizeProjectItems,
  generateFindMissingFootage,
  generateCollectFiles,
  generateReduceProject,
  generateSetProxy,
  generateRemoveProxy
} from './generators/assetGenerators.js';

// Marker generators
export {
  generateAddCompositionMarker,
  generateAddLayerMarker,
  generateGetMarkers,
  generateDeleteMarker,
  generateSetWorkArea,
  generateSnapToMarker,
  generateGetCurrentTime,
  generateSetCurrentTime,
  generateGetNearestMarker,
  generateNavigateMarkers
} from './generators/markerGenerators.js';

// Validation + Essential Graphics generators (Phase 0 + Phase 6 of TGLT pipeline)
export {
  generateValidateForMogrtExport,
  generateInspectEssentialGraphicsPanel,
  generateAddPropertyToEssentialGraphics,
  generateAddMogrtDropdownControl,
  generateAddMogrtSliderRange,
  generateAddMogrtColorPicker,
  generateAddMogrtCheckbox,
  generateGroupMogrtProperties,
  // Phase 7
  generateApplyColorScopesCheck,
  // Phase 8 — audit
  generateAuditMissingFonts,
  generateAuditMissingEffects,
  generateAuditProjectHealth
} from './generators/validationGenerators.js';

// Tracking generators (Phase 7 — motion tracking + 3D camera)
export {
  generateAddMotionTracker,
  generateAnalyzeMotionTrack,
  generateApplyTrackerToLayer,
  generateAdd3DCameraTracker,
  // Phase 8 — Mocha workflow wrapper
  generateApplyMochaWorkflow
} from './generators/trackingGenerators.js';

// Export pipeline generators (Phase 1 + Phase 5c batch render)
export {
  generateExportAsMogrt,
  generateRenderComposition,
  generateListRenderPresets,
  generateGetOutputFolder,
  generateRenderQueueBatch,
  // Phase 8 — advanced render formats
  generateRenderH264Advanced,
  generateRenderPngSequenceAlpha,
  generateRenderProRes,
  generateRenderDpxExr,
  generateSendToAme
} from './generators/exportGenerators.js';

// Motion recipe generators (Phase 9 — named entrance/exit/emphasis presets)
export {
  generateApplyMotionRecipe
} from './generators/motionRecipeGenerators.js';

// Subtitle generators (Phase 9 — transcript -> time-synced subtitle layers)
export {
  generateSubtitlesFromTranscript,
  // Phase 9.1b — read an .srt/.vtt file directly
  generateImportSrtAsTextLayers
} from './generators/subtitleGenerators.js';

// Color suggestion generators (Phase 9 — export reference frame for Claude to grade)
export {
  generateSuggestColorGrade
} from './generators/colorSuggestGenerators.js';

// Library/mogrtify generators (Phase 2 of TGLT pipeline)
export {
  generateMogrtifyExistingAep
} from './generators/libraryGenerators.js';

// Brand-kit + Premiere-aware generators (Phase 3 + Phase 6 of TGLT pipeline)
export {
  generateProbeFonts,
  generateApplyBrandKit,
  generateMatchSequenceSettings,
  generateSetVietnameseFontSafe
} from './generators/brandGenerators.js';

// Template-card generators (Phase 2.4–2.6 + Phase 6 — TGLT-branded template MOGRTs)
export {
  generateCreateEndCardMogrt,
  generateCreateLogoRevealMogrt,
  generateCreateLowerThirdV2,
  generateCreateCalloutV2,
  generateCreateInfographicBar,
  generateCreateDualAspectMogrt
} from './generators/templateCardsGenerators.js';

// Helpers (for direct use if needed)
export {
  escapeString,
  arrayToES3,
  objectToES3,
  colorToES3,
  positionToES3,
  wrapInUndoGroup
} from './generators/helpers.js';
