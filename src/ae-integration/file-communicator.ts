/**
 * File-based Communication Bridge for After Effects
 *
 * Handles communication between Node.js MCP server and After Effects CEP extension
 * using filesystem as the transport layer.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Logger, MCPResponse, PendingCommand, CommandFile, ResponseFile } from '../types/mcpTypes.js';

// Default logger if none provided
const defaultLogger: Logger = {
  debug: (msg: string, meta?: any) => console.log('[DEBUG]', msg, meta || ''),
  info: (msg: string, meta?: any) => console.log('[INFO]', msg, meta || ''),
  warn: (msg: string, meta?: any) => console.warn('[WARN]', msg, meta || ''),
  error: (msg: string, meta?: any) => console.error('[ERROR]', msg, meta || '')
};

export class FileCommunicator {
  private commandsFolder: string;
  private clientPrefix: string;
  private pendingCommands: Map<string, PendingCommand> = new Map();
  private pollInterval: NodeJS.Timeout | null = null;
  private logger: Logger;
  private commandTimeout: number;
  private slowWarningMs: number;
  private pollRate: number;
  private isConnected: boolean = false;

  constructor(options: {
    logger?: Logger;
    commandTimeout?: number;
    slowWarningMs?: number;
    pollRate?: number;
  } = {}) {
    this.logger = options.logger || defaultLogger;
    this.commandTimeout = options.commandTimeout || 60000; // 60 seconds
    // Bug #10/#11 safety net (2026-05-24): if a command takes longer than this
    // without responding, log a warning that a native dialog may be blocking
    // the CEP bridge. Default = half of commandTimeout so the user gets a
    // chance to dismiss the dialog before final timeout reject.
    this.slowWarningMs = options.slowWarningMs || Math.floor(this.commandTimeout / 2);
    this.pollRate = options.pollRate || 100; // 100ms

    // Generate unique client prefix
    this.clientPrefix = `client_${process.pid}_${Date.now()}`;

    // Commands folder under ~/.ae-mcp (home-anchored rendezvous, shares the dir
    // with the license cache). Anchored to $HOME — independent of where the repo
    // or server lives — so relocating the repo never orphans the queue.
    // Must match the path derived in cep-extension/jsx/host.jsx.
    this.commandsFolder = path.join(os.homedir(), '.ae-mcp', 'ae-mcp-commands');

    this.logger.info('FileCommunicator initialized', {
      clientPrefix: this.clientPrefix,
      commandsFolder: this.commandsFolder
    });
  }

  /**
   * Initialize the communicator and start polling for responses
   */
  async connect(): Promise<void> {
    if (this.isConnected) {
      this.logger.debug('Already connected');
      return;
    }

    // Ensure commands folder exists
    try {
      if (!fs.existsSync(this.commandsFolder)) {
        fs.mkdirSync(this.commandsFolder, { recursive: true });
        this.logger.info('Created commands folder', { path: this.commandsFolder });
      }
    } catch (error) {
      this.logger.error('Failed to create commands folder', { error });
      throw new Error(`Failed to create commands folder: ${this.commandsFolder}`);
    }

    // Start polling for responses
    this.startPolling();
    this.isConnected = true;
    this.logger.info('FileCommunicator connected');
  }

  /**
   * Stop polling and cleanup
   */
  async disconnect(): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    this.stopPolling();

    // Reject all pending commands
    for (const [commandId, pending] of this.pendingCommands) {
      clearTimeout(pending.timeout);
      if (pending.slowWarning) clearTimeout(pending.slowWarning);
      pending.reject(new Error('Communicator disconnected'));
    }
    this.pendingCommands.clear();

    this.isConnected = false;
    this.logger.info('FileCommunicator disconnected');
  }

  /**
   * Execute a script in After Effects and return the result
   */
  async executeScript(script: string, timeoutMs?: number): Promise<MCPResponse> {
    if (!this.isConnected) {
      await this.connect();
    }

    // Per-call timeout override. Interactive tools — e.g. roundtrip_from_premiere,
    // which triggers AE's non-suppressible "Import Premiere Pro Sequence" chooser
    // (beginSuppressDialogs() cannot hide it; confirmed live AE 26.2) — pass a
    // longer value so the human has time to complete the dialog before the bridge
    // gives up. Falls back to the instance default (60s).
    const hardTimeoutMs = timeoutMs && timeoutMs > 0 ? timeoutMs : this.commandTimeout;
    const slowWarningMs = timeoutMs && timeoutMs > 0 ? Math.floor(timeoutMs / 2) : this.slowWarningMs;

    const commandId = this.generateCommandId();
    const commandFile: CommandFile = {
      id: commandId,
      script: script,
      timestamp: Date.now()
    };

    const commandPath = path.join(
      this.commandsFolder,
      `${this.clientPrefix}_${commandId}.json`
    );

    return new Promise<MCPResponse>((resolve, reject) => {
      // Early-warning timer (bug #10/#11 safety net): if AE doesn't respond
      // within slowWarningMs (default = half of commandTimeout), log a warning
      // to stderr so the user gets a chance to dismiss any blocking dialog
      // BEFORE the hard 60s timeout reject.
      const slowWarning = setTimeout(() => {
        this.logger.warn(
          `Command slow: no response from After Effects after ${slowWarningMs}ms. ` +
          'Likely causes: (1) a native modal dialog is blocking AE — Save As, Open File, ' +
          'font/footage missing, Choose LUT, Import Premiere Pro Sequence chooser, etc. ' +
          '(app.beginSuppressDialogs() cannot suppress these); (2) a heavy task is running ' +
          '(render, analyze). CHECK AE NOW: look for any pop-up window and complete or cancel ' +
          'it to free the bridge. If no dialog is visible, the task may still be running.',
          { commandId, slowWarningMs, hardTimeoutMs }
        );
      }, slowWarningMs);

      // Set up hard timeout
      const timeout = setTimeout(() => {
        this.pendingCommands.delete(commandId);
        this.cleanupCommandFile(commandPath);

        this.logger.error('Command timeout', { commandId });
        reject(new Error(
          `Command timed out waiting for After Effects response ` +
          `(Command timeout after ${hardTimeoutMs}ms. ` +
          'Make sure After Effects is running and the CEP extension is loaded. ' +
          'The extension panel should be visible in Window > Extensions > After Effects MCP.)\n\n' +
          '⚠️ COMMON CAUSE: AE may be blocked by a native modal dialog ' +
          '(Save As, Open File, missing font/footage warning, Choose LUT, etc.). ' +
          'These dialogs are NOT suppressed by app.beginSuppressDialogs() and ' +
          'will freeze the CEP bridge until dismissed manually.\n\n' +
          'CHECKLIST:\n' +
          '  1. Switch to After Effects and look for any pop-up window.\n' +
          '  2. Click Cancel / Close / OK on the dialog to free the bridge.\n' +
          '  3. Known dialog-prone tools (already guarded but worth checking): ' +
          'save_project (no path on Untitled), close_project (save:true on Untitled), ' +
          'apply_lut (standalone:true), open_project / import_footage (missing file), ' +
          'mogrtify_existing_aep (corrupt .aep).\n' +
          '  4. If no dialog is visible: AE may be running a heavy task (render, analyze) — ' +
          'retry with a longer timeout, or split the task.'
        ));
      }, hardTimeoutMs);

      // Store pending command (track both timers so we can cancel both on response)
      this.pendingCommands.set(commandId, {
        resolve,
        reject,
        timeout,
        slowWarning,
        createdAt: Date.now()
      });

      // Write command file
      try {
        fs.writeFileSync(commandPath, JSON.stringify(commandFile, null, 2), 'utf8');
        this.logger.debug('Command written', { commandId, path: commandPath });
      } catch (error) {
        this.pendingCommands.delete(commandId);
        clearTimeout(timeout);
        clearTimeout(slowWarning);
        this.logger.error('Failed to write command', { commandId, error });
        reject(new Error(`Failed to write command file: ${error}`));
      }
    });
  }

  /**
   * Start polling for response files
   */
  private startPolling(): void {
    if (this.pollInterval) {
      return;
    }

    this.pollInterval = setInterval(() => {
      this.checkForResponses();
    }, this.pollRate);

    this.logger.debug('Started polling for responses', { rate: this.pollRate });
  }

  /**
   * Stop polling
   */
  private stopPolling(): void {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
      this.logger.debug('Stopped polling');
    }
  }

  /**
   * Check for response files and process them
   */
  private checkForResponses(): void {
    if (this.pendingCommands.size === 0) {
      return;
    }

    try {
      const files = fs.readdirSync(this.commandsFolder);

      for (const file of files) {
        // Look for response files matching our client prefix
        if (file.startsWith(this.clientPrefix) && file.endsWith('.json.response')) {
          this.processResponseFile(file);
        }
      }
    } catch (error) {
      // Folder might not exist or be inaccessible temporarily
      this.logger.debug('Error reading commands folder', { error });
    }
  }

  /**
   * Process a response file
   */
  private processResponseFile(filename: string): void {
    const responsePath = path.join(this.commandsFolder, filename);

    // Extract command ID from filename
    // Format: {clientPrefix}_{commandId}.json.response
    const match = filename.match(new RegExp(`^${this.clientPrefix}_(.+)\\.json\\.response$`));
    if (!match) {
      this.logger.warn('Invalid response filename', { filename });
      return;
    }

    const commandId = match[1];
    const pending = this.pendingCommands.get(commandId);

    if (!pending) {
      // Response for unknown command - clean it up
      this.cleanupResponseFile(responsePath);
      return;
    }

    // Read response with retries (file might still be written)
    let response: ResponseFile | null = null;
    let retries = 3;

    while (retries > 0 && response === null) {
      try {
        const content = fs.readFileSync(responsePath, 'utf8');
        response = JSON.parse(content) as ResponseFile;
      } catch (error) {
        retries--;
        if (retries > 0) {
          // Wait a bit before retry
          this.sleep(50);
        } else {
          this.logger.error('Failed to read response file', { commandId, error });
          pending.reject(new Error(`Failed to read response: ${error}`));
          this.pendingCommands.delete(commandId);
          clearTimeout(pending.timeout);
          if (pending.slowWarning) clearTimeout(pending.slowWarning);
          this.cleanupResponseFile(responsePath);
          return;
        }
      }
    }

    if (!response) {
      return;
    }

    // Validate response structure
    if (typeof response.success !== 'boolean') {
      this.logger.error('Invalid response structure', { commandId, response });
      pending.reject(new Error('Invalid response structure from After Effects'));
      this.pendingCommands.delete(commandId);
      clearTimeout(pending.timeout);
      if (pending.slowWarning) clearTimeout(pending.slowWarning);
      this.cleanupResponseFile(responsePath);
      return;
    }

    // Resolve or reject based on success
    clearTimeout(pending.timeout);
    if (pending.slowWarning) clearTimeout(pending.slowWarning);
    this.pendingCommands.delete(commandId);

    const executionTime = Date.now() - pending.createdAt;

    if (response.success) {
      this.logger.debug('Command succeeded', { commandId, executionTime });
      pending.resolve({
        success: true,
        data: response.data,
        executionTime
      });
    } else {
      this.logger.warn('Command failed', { commandId, error: response.error });
      pending.resolve({
        success: false,
        error: response.error || 'Unknown error',
        executionTime
      });
    }

    // Cleanup response file
    this.cleanupResponseFile(responsePath);
  }

  /**
   * Clean up a command file
   */
  private cleanupCommandFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        this.logger.debug('Cleaned up command file', { path: filePath });
      }
    } catch (error) {
      this.logger.warn('Failed to cleanup command file', { path: filePath, error });
    }
  }

  /**
   * Clean up a response file
   */
  private cleanupResponseFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        this.logger.debug('Cleaned up response file', { path: filePath });
      }
    } catch (error) {
      this.logger.warn('Failed to cleanup response file', { path: filePath, error });
    }
  }

  /**
   * Generate unique command ID
   */
  private generateCommandId(): string {
    return `cmd_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  }

  /**
   * Synchronous sleep (used for retries)
   */
  private sleep(ms: number): void {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      // Busy wait
    }
  }

  /**
   * Get the client prefix for this communicator
   */
  getClientPrefix(): string {
    return this.clientPrefix;
  }

  /**
   * Get connection status
   */
  isActive(): boolean {
    return this.isConnected;
  }

  /**
   * Get number of pending commands
   */
  getPendingCount(): number {
    return this.pendingCommands.size;
  }
}

// Export singleton instance for convenience
let defaultCommunicator: FileCommunicator | null = null;

export function getDefaultCommunicator(logger?: Logger): FileCommunicator {
  if (!defaultCommunicator) {
    defaultCommunicator = new FileCommunicator({ logger });
  }
  return defaultCommunicator;
}
