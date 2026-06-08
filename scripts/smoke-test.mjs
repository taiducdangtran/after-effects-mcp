#!/usr/bin/env node
/**
 * smoke-test.mjs — kiểm tra nhanh After Effects MCP server khởi động + liệt kê tool đúng.
 *
 * KHÔNG cần After Effects chạy. Chỉ kiểm phần MCP (stdio JSON-RPC):
 *   1. Spawn `node dist/index.js`
 *   2. Gửi `initialize`  → server phải trả về tên/cờ capabilities
 *   3. Gửi `tools/list`  → server phải trả về danh sách tool
 *   4. Khẳng định: đủ số tool tối thiểu, không trùng tên, mỗi tool có
 *      name + description + inputSchema, và vài tool quan trọng có mặt.
 *   5. Server không crash trong lúc đó.
 *
 * Đây là "khói" (smoke) — bắt lỗi to (server không lên, tool registry vỡ,
 * tên trùng) sau khi tách/sửa file. KHÔNG thay cho test thủ công trong AE
 * (xem scripts/smoke-test.md).
 *
 * Chạy:  npm run smoke     (tự build trước)
 *        node scripts/smoke-test.mjs
 * Thoát code 0 = pass, 1 = fail.
 */

import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SERVER = join(ROOT, 'dist', 'index.js');

// Ngưỡng + tool bắt buộc phải còn (chỉnh nếu registry thay đổi có chủ đích).
const MIN_TOOLS = 140;
const REQUIRED_TOOLS = [
  'create_composition',
  'add_text_layer',
  'render_composition',
  'apply_motion_recipe',
  'query_tglt_asset_library',
];
const TIMEOUT_MS = 20000;

function fail(msg) {
  console.error(`❌ SMOKE FAIL: ${msg}`);
  process.exit(1);
}
function ok(msg) {
  console.log(`✅ ${msg}`);
}

if (!existsSync(SERVER)) {
  fail(`Chưa có ${SERVER}. Chạy "npm run build" trước.`);
}

const child = spawn('node', [SERVER], { stdio: ['pipe', 'pipe', 'pipe'] });

let stdoutBuf = '';
let stderrTail = '';
const pending = new Map(); // id -> resolve

const killTimer = setTimeout(() => {
  fail(`Quá ${TIMEOUT_MS}ms không xong. stderr cuối:\n${stderrTail.slice(-800)}`);
}, TIMEOUT_MS);

child.stderr.on('data', (d) => { stderrTail += d.toString(); });

child.on('exit', (code, signal) => {
  if (!shuttingDown) {
    clearTimeout(killTimer);
    fail(`Server thoát sớm (code=${code} signal=${signal}). stderr cuối:\n${stderrTail.slice(-800)}`);
  }
});

child.stdout.on('data', (chunk) => {
  stdoutBuf += chunk.toString();
  let nl;
  while ((nl = stdoutBuf.indexOf('\n')) !== -1) {
    const line = stdoutBuf.slice(0, nl).trim();
    stdoutBuf = stdoutBuf.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; } // bỏ dòng không phải JSON
    if (msg.id != null && pending.has(msg.id)) {
      const resolve = pending.get(msg.id);
      pending.delete(msg.id);
      resolve(msg);
    }
  }
});

function send(id, method, params) {
  return new Promise((resolve) => {
    if (id != null) pending.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    if (id == null) resolve();
  });
}

let shuttingDown = false;

try {
  // 1) initialize
  const init = await send(1, 'initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'ae-mcp-smoke', version: '0.0.0' },
  });
  if (init.error) fail(`initialize lỗi: ${JSON.stringify(init.error)}`);
  if (!init.result?.serverInfo?.name) fail('initialize không trả serverInfo.name');
  ok(`initialize OK — server: ${init.result.serverInfo.name} v${init.result.serverInfo.version}`);

  // notification (không cần phản hồi)
  await send(null, 'notifications/initialized', {});

  // 2) tools/list
  const listed = await send(2, 'tools/list', {});
  if (listed.error) fail(`tools/list lỗi: ${JSON.stringify(listed.error)}`);
  const tools = listed.result?.tools;
  if (!Array.isArray(tools)) fail('tools/list không trả mảng tools');
  ok(`tools/list OK — ${tools.length} tool`);

  // 3) khẳng định
  if (tools.length < MIN_TOOLS) fail(`Chỉ có ${tools.length} tool, cần >= ${MIN_TOOLS}`);

  const names = tools.map((t) => t.name);
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);
  if (dupes.length) fail(`Tên tool trùng: ${[...new Set(dupes)].join(', ')}`);

  const malformed = tools.filter((t) => !t.name || !t.description || !t.inputSchema);
  if (malformed.length) {
    fail(`${malformed.length} tool thiếu name/description/inputSchema (vd: ${malformed[0]?.name || '???'})`);
  }

  const missing = REQUIRED_TOOLS.filter((n) => !names.includes(n));
  if (missing.length) fail(`Thiếu tool bắt buộc: ${missing.join(', ')}`);

  ok(`Không trùng tên, mọi tool đủ field, có đủ ${REQUIRED_TOOLS.length} tool bắt buộc`);

  console.log(`\n✅ SMOKE PASS — ${tools.length} tool, server lành mạnh.`);
  shuttingDown = true;
  clearTimeout(killTimer);
  child.kill('SIGTERM');
  process.exit(0);
} catch (err) {
  shuttingDown = true;
  clearTimeout(killTimer);
  child.kill('SIGTERM');
  fail(String(err?.stack || err));
}
