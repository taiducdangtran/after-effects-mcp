/**
 * Shared types for tool definitions.
 *
 * Each tool is a plain object: name + description + JSON-Schema inputSchema, plus
 * EITHER a `generator` (pure: args -> ExtendScript string, executed in AE via the
 * file bridge) OR a `localHandler` (runs in-process, e.g. catalog queries and
 * brand-kit wrappers; may use ctx.communicator to still hit AE).
 *
 * Tách từ stdio-server.ts khi chia nhỏ monolith — kiểu này dùng chung cho mọi
 * file trong src/tools/.
 */
import type { FileCommunicator } from '../ae-integration/file-communicator.js';

/** Context passed to a tool's localHandler. */
export interface ToolContext {
  communicator: FileCommunicator;
}

/** A single MCP tool registration. */
export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** Produces an ExtendScript to run in After Effects. */
  generator?: (args: any) => string;
  /** Runs in-process (catalog / brand-kit). May use ctx.communicator. */
  localHandler?: (args: any, ctx: ToolContext) => unknown | Promise<unknown>;
}
