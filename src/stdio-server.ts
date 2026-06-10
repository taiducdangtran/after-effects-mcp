/**
 * After Effects MCP Stdio Server
 *
 * MCP server implementation using stdio transport.
 * Server wiring only — tool definitions live in ./tools/ (one file per group),
 * aggregated by ./tools/index.ts. Adding a tool = edit the relevant src/tools/*.ts,
 * never this file.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema
} from '@modelcontextprotocol/sdk/types.js';

import { FileCommunicator } from './ae-integration/file-communicator.js';
import * as generators from './ae-integration/scriptGenerator.js';
import { createErrorResponse } from './ae-integration/errorHandler.js';
import { Logger } from './types/mcpTypes.js';
import { TOOLS } from './tools/index.js';
import type { ToolDef } from './tools/types.js';
import { checkLicense } from './license.js';

// Create logger
const logger: Logger = {
  debug: (msg, meta) => console.error(`[DEBUG] ${msg}`, meta ? JSON.stringify(meta) : ''),
  info: (msg, meta) => console.error(`[INFO] ${msg}`, meta ? JSON.stringify(meta) : ''),
  warn: (msg, meta) => console.error(`[WARN] ${msg}`, meta ? JSON.stringify(meta) : ''),
  error: (msg, meta) => console.error(`[ERROR] ${msg}`, meta ? JSON.stringify(meta) : '')
};

// Create tool lookup map
const toolMap = new Map<string, ToolDef>();
TOOLS.forEach(tool => toolMap.set(tool.name, tool));

// Create communicator
const communicator = new FileCommunicator({ logger });

// Create MCP server
const server = new Server(
  {
    name: 'after-effects-mcp',
    version: '1.0.0'
  },
  {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {}
    }
  }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOLS.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }))
  };
});

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  const tool = toolMap.get(name);
  if (!tool) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ success: false, error: `Unknown tool: ${name}` })
        }
      ],
      isError: true
    };
  }

  try {
    // Local handlers (e.g. Phase 2 catalog queries, Phase 3 brand-kit wrappers).
    // Pure-local tools (catalog) ignore ctx; hybrid tools (brand-kit) load config
    // locally then use ctx.communicator to execute a JSX script via the bridge.
    if (typeof tool.localHandler === 'function') {
      const data = await tool.localHandler(args || {}, { communicator });
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, data }) }],
        isError: false
      };
    }

    // Generate the script
    const script = tool.generator!(args || {});

    // Execute in After Effects
    const result = await communicator.executeScript(script);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result)
        }
      ],
      isError: !result.success
    };
  } catch (error) {
    const errorResponse = createErrorResponse(error instanceof Error ? error : String(error));
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(errorResponse)
        }
      ],
      isError: true
    };
  }
});

// List resources handler
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: 'ae://project/current',
        name: 'Current Project',
        description: 'Information about the current After Effects project',
        mimeType: 'application/json'
      },
      {
        uri: 'ae://compositions',
        name: 'Compositions',
        description: 'List of all compositions in the project',
        mimeType: 'application/json'
      }
    ]
  };
});

// Read resource handler
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  try {
    let script: string;

    if (uri === 'ae://project/current') {
      script = generators.generateGetProjectInfo();
    } else if (uri === 'ae://compositions') {
      script = generators.generateListCompositions();
    } else {
      return {
        contents: [
          {
            uri,
            mimeType: 'application/json',
            text: JSON.stringify({ error: 'Unknown resource' })
          }
        ]
      };
    }

    const result = await communicator.executeScript(script);

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(result.data || result)
        }
      ]
    };
  } catch (error) {
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify({ error: String(error) })
        }
      ]
    };
  }
});

// List prompts handler
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: 'create-animation',
        description: 'Create an animated composition with common motion graphics elements'
      },
      {
        name: 'setup-project',
        description: 'Set up a new project with standard folder structure'
      }
    ]
  };
});

// Get prompt handler
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  const { name } = request.params;

  if (name === 'create-animation') {
    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Help me create an animated composition. I want to add text with entrance animations, shapes, and smooth transitions.'
          }
        }
      ]
    };
  } else if (name === 'setup-project') {
    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Set up a new After Effects project with organized folders for footage, compositions, and precomps.'
          }
        }
      ]
    };
  }

  return {
    messages: []
  };
});

// Main entry point
async function main() {
  logger.info('Starting After Effects MCP server...');

  // Optional license gate — inert for internal builds (no key + enforcement off
  // → returns instantly, no network). See src/license.ts.
  await checkLicense();

  const transport = new StdioServerTransport();

  // Exit when the MCP client disconnects (closes our stdin) instead of lingering
  // as an orphan. Orphaned servers keep locking the ~/after-effects-mcp command
  // files, so a freshly-spawned instance collides and the client times out.
  // (Hung-duplicate-process bug, Windows, 2026.) Guarded so we exit once.
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    process.exit(0);
  };
  transport.onclose = shutdown;
  process.stdin.on('end', shutdown);
  process.stdin.on('close', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  await server.connect(transport);

  logger.info('After Effects MCP server running');
}

main().catch((error) => {
  logger.error('Fatal error', { error: String(error) });
  process.exit(1);
});
