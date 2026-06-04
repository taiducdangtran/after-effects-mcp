/**
 * Tool definitions — TEMPLATE CARDS (Phase 2.5).
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const templateCardsTools: ToolDef[] = [
  // ============================================
  // PHASE 2.5 — TEMPLATE CARDS (fill catalog gaps)
  // ============================================
  // Audit (mogrtOnly:true) showed end_card and logo_reveal categories had 0
  // MOGRTs across 144k assets. These two generators close that gap.
  {
    name: 'create_end_card_mogrt',
    description: 'Build a TGLT end-card / outro composition (background solid + title + subtitle + channel name + CTA button shape with rounded corners), auto-expose 4 editable Essential Graphics properties (Title, Subtitle, Channel, Button Color), and (if autoExport=true, the default) export as MOGRT in one call. Idempotent — removes a prior comp of the same name before building. Defaults are TGLT brand (black bg, primary red button, SVN-Gilroy heading + BeVietnamPro-Regular body).',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Composition name. Default "TGLT_EndCard".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 5.' },
        titleText: { type: 'string', description: 'Default "Cảm ơn đã xem"' },
        subtitleText: { type: 'string', description: 'Default "Subscribe để xem thêm video hay"' },
        channelText: { type: 'string', description: 'Default "Thế Giới Lọc Tổng"' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'RGB 0..1 triple. Default TGLT black [0.059,0.067,0.082].' },
        buttonColor: { type: 'array', items: { type: 'number' }, description: 'RGB 0..1 triple. Default TGLT primary red [0.784,0.063,0.188].' },
        headingFont: { type: 'string', description: 'PostScript name. Default "SVN-Gilroy".' },
        bodyFont: { type: 'string', description: 'PostScript name. Default "BeVietnamPro-Regular".' },
        autoExport: { type: 'boolean', description: 'Run exportAsMotionGraphicsTemplate inline after build. Default true.' },
        outputFolder: { type: 'string', description: 'Where the .mogrt is written. Default ~/Documents/ae-mcp-output/mogrt.' },
        templateName: { type: 'string', description: 'MOGRT template name shown in Premiere. Defaults to compName.' }
      }
    },
    generator: generators.generateCreateEndCardMogrt
  },
  {
    name: 'create_logo_reveal_mogrt',
    description: 'Build a TGLT logo-reveal composition with a scale-up + fade-in animation over the first 1 second and a brand tagline that fades in after 1.2s. If logoPath is provided and exists, imports the PNG/SVG as the logo layer; otherwise uses a "LOGO" text placeholder. Auto-exposes the Brand text Source Text as an Essential Graphics property and (if autoExport=true) exports as MOGRT in one call. Default duration 3s.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Composition name. Default "TGLT_LogoReveal".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 3.' },
        logoPath: { type: 'string', description: 'Absolute path to PNG/SVG logo. If missing/invalid, falls back to a text "LOGO" placeholder.' },
        brandText: { type: 'string', description: 'Default "THẾ GIỚI LỌC TỔNG".' },
        brandFont: { type: 'string', description: 'PostScript name. Default "SVN-Gilroy".' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'RGB 0..1 triple. Default TGLT black [0.059,0.067,0.082].' },
        autoExport: { type: 'boolean', description: 'Default true.' },
        outputFolder: { type: 'string', description: 'Default ~/Documents/ae-mcp-output/mogrt.' },
        templateName: { type: 'string', description: 'Default compName.' }
      }
    },
    generator: generators.generateCreateLogoRevealMogrt
  },
  {
    name: 'create_lower_third_v2',
    description: 'Build a TGLT-branded lower-third composition (background bar + name text + subtitle text) with slide-in animation from the left over the first 0.6s. Bar positioned in the lower-left third. Auto-exposes 3 Essential Graphics properties (Name, Subtitle, Bar Color) and (if autoExport=true) exports as MOGRT in one call. Defaults: TGLT primary red bar #C81030, SVN-Gilroy heading, BeVietnamPro-Regular body, 5s duration.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Default "TGLT_LowerThird".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 5.' },
        nameText: { type: 'string', description: 'Default "Nguyễn Văn A"' },
        subtitleText: { type: 'string', description: 'Default "Chuyên gia"' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'Bar fill rgb 0..1. Default TGLT primary red [0.784,0.063,0.188].' },
        textColor: { type: 'array', items: { type: 'number' }, description: 'Name + subtitle fill rgb 0..1. Default white [1,1,1].' },
        headingFont: { type: 'string', description: 'Default "SVN-Gilroy".' },
        bodyFont: { type: 'string', description: 'Default "BeVietnamPro-Regular".' },
        autoExport: { type: 'boolean', description: 'Default true.' },
        outputFolder: { type: 'string', description: 'Default ~/Documents/ae-mcp-output/mogrt.' },
        templateName: { type: 'string', description: 'Default compName.' }
      }
    },
    generator: generators.generateCreateLowerThirdV2
  },
  {
    name: 'create_callout_v2',
    description: 'Build a TGLT-branded annotation callout (semi-transparent rounded-rect box + text) that pops in via scale animation over 0.3s. Anchored at positionX/positionY (default centred at 35% from top of frame). Auto-exposes 2 Essential Graphics properties (Callout Text, Box Color). Defaults: near-black box #0F1115 at 80% opacity, white text, BeVietnamPro-Regular, 3s duration.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Default "TGLT_Callout".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 3.' },
        text: { type: 'string', description: 'Default "Nhấn vào đây".' },
        boxColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default near-black [0.059,0.067,0.082].' },
        boxOpacity: { type: 'number', description: '0..100. Default 80.' },
        textColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default white.' },
        bodyFont: { type: 'string', description: 'Default "BeVietnamPro-Regular".' },
        positionX: { type: 'number', description: 'Anchor X pixel. Default centred.' },
        positionY: { type: 'number', description: 'Anchor Y pixel. Default 35% from top.' },
        autoExport: { type: 'boolean' },
        outputFolder: { type: 'string' },
        templateName: { type: 'string' }
      }
    },
    generator: generators.generateCreateCalloutV2
  },
  {
    name: 'create_infographic_bar',
    description: 'Build a TGLT-branded animated infographic bar (single bar growing left-to-right over 1.2s, label above, value text appearing at the right end after the bar reaches 100%). Auto-exposes 3 Essential Graphics properties (Label, Value, Bar Color). The bar anchors at its LEFT edge so Scale.X grows rightwards correctly. Defaults: brand primary red bar, dark TGLT bg #0F1115, SVN-Gilroy label + BeVietnamPro-Regular value, 4s duration.',
    inputSchema: {
      type: 'object',
      properties: {
        compName: { type: 'string', description: 'Default "TGLT_InfographicBar".' },
        width: { type: 'number', description: 'Default 1920' },
        height: { type: 'number', description: 'Default 1080' },
        frameRate: { type: 'number', description: 'Default 30' },
        duration: { type: 'number', description: 'Seconds. Default 4.' },
        labelText: { type: 'string', description: 'Default "Tiết kiệm điện".' },
        valueText: { type: 'string', description: 'Default "85%".' },
        barColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default TGLT primary red.' },
        backgroundColor: { type: 'array', items: { type: 'number' }, description: 'rgb 0..1. Default near-black.' },
        headingFont: { type: 'string', description: 'Default "SVN-Gilroy".' },
        bodyFont: { type: 'string', description: 'Default "BeVietnamPro-Regular".' },
        autoExport: { type: 'boolean' },
        outputFolder: { type: 'string' },
        templateName: { type: 'string' }
      }
    },
    generator: generators.generateCreateInfographicBar
  }
];
