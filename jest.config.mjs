/**
 * Jest config — ESM + TypeScript (ts-jest, transpile-only).
 *
 * Repo là ESM ("type":"module") + TS NodeNext (import specifier có đuôi .js).
 * - moduleNameMapper: bỏ ".js" để jest resolve về file .ts thật.
 * - ts-jest useESM + isolatedModules: transpile từng file, KHÔNG type-check
 *   (nhanh + không vỡ vì lỗi type ở chỗ khác trong codebase).
 *
 * Chạy: npm test  (đã set NODE_OPTIONS=--experimental-vm-modules trong package.json)
 *
 * @type {import('jest').Config}
 */
export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          module: 'ESNext',
          moduleResolution: 'node',
          verbatimModuleSyntax: false,
          // transpile-only (skip type-checking) — fast, and won't fail on
          // unrelated type issues elsewhere in the codebase.
          isolatedModules: true,
        },
      },
    ],
  },
  testMatch: ['**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
};
