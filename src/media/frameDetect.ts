/**
 * Frame detection — đọc "khung hình thực" của một clip/sequence KHÔNG cần render PNG.
 *
 * Vấn đề: kích thước container (footageItem.width/height, sequence settings) hay
 * "lừa" — vd video TGLT "Dọc": container 1920×1080 nhưng khung dùng thực 1080×1920.
 * Module này dò khung đích từ 3 nguồn, tất cả KHÔNG render:
 *   1. ffprobe file media — đọc cờ xoay (rotation/display-matrix) → khung hiển thị thật.
 *   2. parse .prproj (gunzip XML) — <FrameSize>, bỏ qua 720×480 mặc định; trích đường dẫn media.
 *   3. note trong tên file — "(Dọc)"/"(Ngang)"/"(Vuông)" → định hướng + kích thước mặc định.
 *
 * Chạy trong tiến trình Node của MCP server (localHandler), nên dùng được fs/zlib/child_process.
 */
import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as zlib from 'zlib';

const execFileAsync = promisify(execFile);

// MCP server có thể không kế thừa PATH của shell (thiếu /opt/homebrew/bin) — thử lần lượt.
const FFPROBE_CANDIDATES = [
  'ffprobe',
  '/opt/homebrew/bin/ffprobe',
  '/usr/local/bin/ffprobe',
  '/usr/bin/ffprobe',
];

export interface FrameResult {
  width: number;
  height: number;
  frameRate?: number;
  duration?: number;
  rotation?: number;
  source: 'ffprobe' | 'prproj' | 'filename' | 'fallback';
  note?: string;
}

export interface FrameDetection {
  resolved: FrameResult | null;
  candidates: FrameResult[];
  ffprobeAvailable: boolean;
  mediaOnline: boolean | null; // null = không có media path nào để kiểm
}

// ---------------------------------------------------------------------------
// 3) Note trong tên file
// ---------------------------------------------------------------------------
export function parseFilenameFrameNote(p: string): FrameResult | null {
  const base = (p.split('/').pop() || p).toLowerCase();

  // Token "WxH" tường minh, vd "1080x1920" hoặc "1080×1920"
  const wh = base.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/);
  if (wh) {
    return { width: parseInt(wh[1], 10), height: parseInt(wh[2], 10), source: 'filename', note: 'token WxH trong tên file' };
  }

  // Dọc / portrait / 9:16
  if (base.indexOf('dọc') !== -1 || /\(\s*doc\s*\)/.test(base) || /portrait|vertical|9[:x]16/.test(base)) {
    return { width: 1080, height: 1920, source: 'filename', note: 'note "Dọc"/portrait → mặc định 1080x1920' };
  }
  // Ngang / landscape / 16:9
  if (base.indexOf('ngang') !== -1 || /landscape|horizontal|16[:x]9/.test(base)) {
    return { width: 1920, height: 1080, source: 'filename', note: 'note "Ngang"/landscape → mặc định 1920x1080' };
  }
  // Vuông / square / 1:1
  if (base.indexOf('vuông') !== -1 || base.indexOf('vuong') !== -1 || /square|1[:x]1/.test(base)) {
    return { width: 1080, height: 1080, source: 'filename', note: 'note "Vuông"/square → mặc định 1080x1080' };
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1) ffprobe file media (rotation-aware)
// ---------------------------------------------------------------------------
async function runFfprobe(file: string): Promise<any | null> {
  for (const bin of FFPROBE_CANDIDATES) {
    try {
      const { stdout } = await execFileAsync(
        bin,
        ['-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', file],
        { maxBuffer: 4 * 1024 * 1024 }
      );
      return JSON.parse(stdout);
    } catch (e: any) {
      if (e && e.code === 'ENOENT') continue; // binary không tồn tại → thử path kế
      return null;                            // ffprobe chạy nhưng lỗi (file hỏng/không đọc được)
    }
  }
  return null; // không tìm thấy ffprobe ở mọi vị trí
}

export async function probeMediaFrame(file: string): Promise<FrameResult | null> {
  if (!fs.existsSync(file)) return null;
  const json = await runFfprobe(file);
  if (!json) return null;
  const streams = (json.streams || []).filter((s: any) => s.codec_type === 'video');
  if (!streams.length) return null;
  const v = streams[0];

  let w = parseInt(v.width, 10);
  let h = parseInt(v.height, 10);
  if (!(w > 0 && h > 0)) return null;

  // Cờ xoay: tags.rotate (cũ) hoặc side_data_list[].rotation (mới)
  let rot = 0;
  if (v.tags && v.tags.rotate != null) rot = (((parseInt(v.tags.rotate, 10) % 360) + 360) % 360);
  if (Array.isArray(v.side_data_list)) {
    for (const sd of v.side_data_list) {
      if (sd && sd.rotation != null) rot = (((Math.round(Number(sd.rotation)) % 360) + 360) % 360);
    }
  }
  // 90°/270° → hoán đổi để ra khung HIỂN THỊ thật
  if (rot === 90 || rot === 270) { const t = w; w = h; h = t; }

  let fps: number | undefined;
  if (typeof v.r_frame_rate === 'string' && v.r_frame_rate.indexOf('/') > 0) {
    const parts = v.r_frame_rate.split('/');
    const a = Number(parts[0]); const b = Number(parts[1]);
    if (b) fps = a / b;
  }
  const dur = json.format && json.format.duration ? parseFloat(json.format.duration) : undefined;

  return {
    width: w,
    height: h,
    frameRate: fps,
    duration: dur,
    rotation: rot,
    source: 'ffprobe',
    note: rot ? ('media xoay ' + rot + '° → khung hiển thị ' + w + 'x' + h) : 'kích thước media thật',
  };
}

// ---------------------------------------------------------------------------
// 2) Parse .prproj (gunzip XML)
// ---------------------------------------------------------------------------
export function parsePrproj(prprojPath: string): { frames: FrameResult[]; mediaPaths: string[] } {
  let xml = '';
  try {
    const buf = fs.readFileSync(prprojPath);
    // .prproj = gzip XML; nếu không phải gzip thì thử đọc thẳng.
    try { xml = zlib.gunzipSync(buf).toString('utf8'); }
    catch { xml = buf.toString('utf8'); }
  } catch {
    return { frames: [], mediaPaths: [] };
  }

  const frames: FrameResult[] = [];
  const seen: Record<string, boolean> = {};
  const re = /<FrameSize>(\d+),(\d+),(\d+),(\d+)<\/FrameSize>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const w = parseInt(m[3], 10);
    const h = parseInt(m[4], 10);
    if (w === 720 && h === 480) continue; // FrameSize mặc định NTSC (placeholder rỗng)
    if (!(w > 0 && h > 0)) continue;
    const key = w + 'x' + h;
    if (seen[key]) continue;
    seen[key] = true;
    frames.push({ width: w, height: h, source: 'prproj', note: '<FrameSize> trong .prproj' });
  }

  const mediaPaths: string[] = [];
  const seenP: Record<string, boolean> = {};
  const pre = /<(?:ActualMediaFilePath|FilePath)[^>]*>([^<]+\.(?:mp4|mov|m4v|mxf|avi))<\/(?:ActualMediaFilePath|FilePath)>/gi;
  while ((m = pre.exec(xml)) !== null) {
    const pth = m[1].replace(/&amp;/g, '&');
    if (!seenP[pth]) { seenP[pth] = true; mediaPaths.push(pth); }
  }

  return { frames, mediaPaths };
}

// ---------------------------------------------------------------------------
// Tổng hợp: ưu tiên ffprobe > prproj > filename
// ---------------------------------------------------------------------------
export async function detectTargetFrame(opts: {
  prprojPath?: string;
  mediaPath?: string;
  filenameForNote?: string;
}): Promise<FrameDetection> {
  const candidates: FrameResult[] = [];
  let ffprobeAvailable = false;
  let mediaOnline: boolean | null = null;

  // (a) ffprobe media path tường minh
  if (opts.mediaPath) {
    mediaOnline = fs.existsSync(opts.mediaPath);
    const r = await probeMediaFrame(opts.mediaPath);
    if (r) { candidates.push(r); ffprobeAvailable = true; }
  }

  // (b) parse .prproj + thử ffprobe 1 media local mà nó tham chiếu
  if (opts.prprojPath) {
    const parsed = parsePrproj(opts.prprojPath);
    for (let i = 0; i < parsed.frames.length; i++) candidates.push(parsed.frames[i]);
    const probeList = parsed.mediaPaths.slice(0, 12);
    for (let i = 0; i < probeList.length; i++) {
      if (fs.existsSync(probeList[i])) {
        mediaOnline = true;
        const r = await probeMediaFrame(probeList[i]);
        if (r) {
          r.note = (r.note ? r.note + '; ' : '') + 'từ media trong .prproj: ' + (probeList[i].split('/').pop() || '');
          candidates.unshift(r); // ffprobe ưu tiên cao nhất
          ffprobeAvailable = true;
          break;
        }
      }
    }
    if (mediaOnline === null && parsed.mediaPaths.length > 0) mediaOnline = false;
  }

  // (c) note tên file
  const noteSrc = opts.filenameForNote || opts.prprojPath || opts.mediaPath;
  if (noteSrc) {
    const fn = parseFilenameFrameNote(noteSrc);
    if (fn) candidates.push(fn);
  }

  // Chốt theo thứ tự ưu tiên
  const order: Array<FrameResult['source']> = ['ffprobe', 'prproj', 'filename'];
  let resolved: FrameResult | null = null;
  for (let i = 0; i < order.length; i++) {
    const c = candidates.filter((x) => x.source === order[i])[0];
    if (c) { resolved = c; break; }
  }

  return { resolved, candidates, ffprobeAvailable, mediaOnline };
}
