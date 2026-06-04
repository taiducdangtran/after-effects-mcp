/**
 * Tool registry — gộp toàn bộ định nghĩa tool theo ĐÚNG thứ tự gốc trong
 * stdio-server.ts (monolith cũ). stdio-server.ts chỉ còn import TOOLS từ đây.
 *
 * Thứ tự tool ở `tools/list` được giữ y hệt bản monolith để không lệch tài liệu.
 */
import type { ToolDef } from './types.js';
import { projectTools } from './project.js';
import { compositionTools } from './composition.js';
import { layerTools } from './layer.js';
import { keyframeTools } from './keyframe.js';
import { expressionTools } from './expression.js';
import { effectTools } from './effect.js';
import { maskTools } from './mask.js';
import { editorGradeTools } from './editor-grade.js';
import { motionGraphicsProTools } from './motion-graphics-pro.js';
import { vfxTrackingTools } from './vfx-tracking.js';
import { templateTools } from './templates.js';
import { assetTools } from './asset.js';
import { markerTools } from './marker.js';
import { mogrtValidationTools } from './mogrt-validation.js';
import { auditTools } from './audit.js';
import { exportTools } from './export.js';
import { aiPremiumTools } from './ai-premium.js';
import { libraryTools } from './library.js';
import { brandKitTools } from './brand-kit.js';
import { templateCardsTools } from './template-cards.js';

export const TOOLS: ToolDef[] = [
  ...projectTools,
  ...compositionTools,
  ...layerTools,
  ...keyframeTools,
  ...expressionTools,
  ...effectTools,
  ...maskTools,
  ...editorGradeTools,
  ...motionGraphicsProTools,
  ...vfxTrackingTools,
  ...templateTools,
  ...assetTools,
  ...markerTools,
  ...mogrtValidationTools,
  ...auditTools,
  ...exportTools,
  ...aiPremiumTools,
  ...libraryTools,
  ...brandKitTools,
  ...templateCardsTools,
];
