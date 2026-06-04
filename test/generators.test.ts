/**
 * Smoke tests for the ExtendScript generator layer.
 *
 * Generators are pure (args -> ES3 string). We don't run them in AE here — we
 * assert each reachable generator produces a non-empty string for valid input
 * (catches "throws on basic args" regressions) plus a few content checks, and
 * unit-test the escapeString helper.
 */
import * as gen from '../src/ae-integration/scriptGenerator.js';
import { escapeString } from '../src/ae-integration/generators/helpers.js';

describe('escapeString helper', () => {
  test('escapes backslash, quotes, and newlines for ES3 string literals', () => {
    expect(escapeString('a"b')).toBe('a\\"b');
    expect(escapeString("o'k")).toBe("o\\'k");
    expect(escapeString('x\ny')).toBe('x\\ny');
    expect(escapeString('c:\\path')).toBe('c:\\\\path');
  });
});

describe('script generators produce ExtendScript', () => {
  const cases: Array<[string, () => string]> = [
    ['generateCreateProject', () => gen.generateCreateProject({})],
    ['generateOpenProject', () => gen.generateOpenProject({ path: '/tmp/a.aep' })],
    ['generateGetProjectInfo', () => gen.generateGetProjectInfo()],
    [
      'generateCreateComposition',
      () => gen.generateCreateComposition({ name: 'C', width: 1920, height: 1080, frameRate: 30, duration: 5 }),
    ],
    ['generateListCompositions', () => gen.generateListCompositions()],
    ['generateAddTextLayer', () => gen.generateAddTextLayer({ text: 'Hi' })],
    ['generateAddSolidLayer', () => gen.generateAddSolidLayer({ name: 'S', color: { r: 1, g: 0, b: 0 } })],
    ['generateSetExpression', () => gen.generateSetExpression({ property: 'opacity', expression: 'wiggle(2,30)' })],
    ['generateApplyEffect', () => gen.generateApplyEffect({ effect: 'Gaussian Blur' })],
    ['generateListLayers', () => gen.generateListLayers({})],
  ];

  test.each(cases)('%s returns a non-empty string', (_name, fn) => {
    const out = fn();
    expect(typeof out).toBe('string');
    expect(out.length).toBeGreaterThan(0);
  });

  test('generateCreateProject emits app.newProject()', () => {
    expect(gen.generateCreateProject({})).toContain('app.newProject()');
  });

  test('generateOpenProject embeds the given path', () => {
    expect(gen.generateOpenProject({ path: '/tmp/a.aep' })).toContain('/tmp/a.aep');
  });
});
