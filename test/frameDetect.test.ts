/**
 * Unit tests for the no-render frame detection helper.
 *
 * Only parseFilenameFrameNote() is tested here — it's pure (string -> dims) and
 * needs no ffprobe binary or media files. probeMediaFrame()/parsePrproj() depend
 * on external files and are exercised live.
 */
import { parseFilenameFrameNote } from '../src/media/frameDetect.js';

describe('parseFilenameFrameNote', () => {
  test('"(Dọc)" → portrait 1080x1920', () => {
    const r = parseFilenameFrameNote('/x/Hướng dẫn ... K8 Slim (Dọc).prproj');
    expect(r).not.toBeNull();
    expect(r!.width).toBe(1080);
    expect(r!.height).toBe(1920);
    expect(r!.source).toBe('filename');
  });

  test('"(Ngang)" → landscape 1920x1080', () => {
    const r = parseFilenameFrameNote('/x/clip (Ngang).mov');
    expect(r).toEqual(expect.objectContaining({ width: 1920, height: 1080, source: 'filename' }));
  });

  test('"(Vuông)" → square 1080x1080', () => {
    const r = parseFilenameFrameNote('/x/promo (Vuông).mp4');
    expect(r).toEqual(expect.objectContaining({ width: 1080, height: 1080 }));
  });

  test('explicit WxH token wins', () => {
    const r = parseFilenameFrameNote('/x/render_720x1280.mp4');
    expect(r).toEqual(expect.objectContaining({ width: 720, height: 1280 }));
  });

  test('portrait/9x16 keyword', () => {
    const r = parseFilenameFrameNote('/x/reel_portrait_9x16.mp4');
    expect(r).not.toBeNull();
    // explicit token 9x16 is < 3 digits so falls through to portrait keyword → 1080x1920
    expect(r!.height).toBeGreaterThan(r!.width);
  });

  test('no note → null', () => {
    expect(parseFilenameFrameNote('/x/random_clip.mp4')).toBeNull();
  });
});
