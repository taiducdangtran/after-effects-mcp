/**
 * Tool definitions — ASSET / PROJECT MANAGEMENT.
 *
 * Tách nguyên văn từ stdio-server.ts (monolith). Giữ đúng thứ tự, mô tả, schema.
 */
import * as generators from '../ae-integration/scriptGenerator.js';
import type { ToolDef } from './types.js';

export const assetTools: ToolDef[] = [
  // ============================================
  // ASSET TOOLS
  // ============================================
  {
    name: 'import_folder',
    description: 'Import all files from a folder',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Folder path' },
        recursive: { type: 'boolean', description: 'Include subfolders' }
      },
      required: ['path']
    },
    generator: generators.generateImportFolder
  },
  {
    name: 'replace_footage',
    description: 'Replace footage item with a new file',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: { type: 'number' },
        itemName: { type: 'string' },
        newPath: { type: 'string', description: 'Path to new footage file' }
      },
      required: ['newPath']
    },
    generator: generators.generateReplaceFootage
  },
  {
    name: 'organize_project_items',
    description: 'Organize project items into folders',
    inputSchema: {
      type: 'object',
      properties: {
        structure: { type: 'string', enum: ['type', 'usage', 'custom'] },
        customFolders: { type: 'array', items: { type: 'string' } }
      }
    },
    generator: generators.generateOrganizeProjectItems
  },
  {
    name: 'find_missing_footage',
    description: 'Find all missing footage items in the project',
    inputSchema: {
      type: 'object',
      properties: {}
    },
    generator: generators.generateFindMissingFootage
  },
  {
    name: 'collect_files',
    description: 'Collect project files to a folder',
    inputSchema: {
      type: 'object',
      properties: {
        outputPath: { type: 'string', description: 'Output folder path' },
        includeFootage: { type: 'boolean' },
        includeFonts: { type: 'boolean' }
      },
      required: ['outputPath']
    },
    generator: generators.generateCollectFiles
  },
  {
    name: 'reduce_project',
    description: 'Remove unused items from project',
    inputSchema: {
      type: 'object',
      properties: {
        compId: { type: 'number' },
        compName: { type: 'string' }
      }
    },
    generator: generators.generateReduceProject
  },

];
