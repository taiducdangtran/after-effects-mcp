#!/usr/bin/env node
/**
 * dump-tools.mjs — chụp ảnh `tools/list` của After Effects MCP ra JSON để đối chiếu.
 *
 * Dùng để chứng minh việc tách file KHÔNG đổi bề mặt tool: chạy trước khi tách
 * (lưu baseline) và sau khi tách, rồi `diff` hai file. Giống hệt = an toàn.
 *
 * Chạy:  node scripts/dump-tools.mjs > /tmp/tools-before.json
 * Xuất:  { count, order: [name...], tools: { name: {description, inputSchema} } }
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SERVER = join(__dirname, '..', 'dist', 'index.js');

const child = spawn('node', [SERVER], { stdio: ['pipe', 'pipe', 'pipe'] });
let buf = '';
const pending = new Map();
child.stdout.on('data', (c) => {
  buf += c.toString();
  let nl;
  while ((nl = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id != null && pending.has(msg.id)) {
      const r = pending.get(msg.id); pending.delete(msg.id); r(msg);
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
const timer = setTimeout(() => { console.error('timeout'); child.kill('SIGKILL'); process.exit(1); }, 20000);
await send(1, 'initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'dump', version: '0' } });
await send(null, 'notifications/initialized', {});
const listed = await send(2, 'tools/list', {});
clearTimeout(timer);
child.kill('SIGTERM');
const tools = listed.result?.tools || [];
const out = {
  count: tools.length,
  order: tools.map((t) => t.name),
  tools: Object.fromEntries(tools.map((t) => [t.name, { description: t.description, inputSchema: t.inputSchema }])),
};
process.stdout.write(JSON.stringify(out, null, 2) + '\n');
process.exit(0);
