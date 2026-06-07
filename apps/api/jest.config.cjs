/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: {
        // Inline tsconfig overrides for tests: inherit all settings but allow
        // files outside rootDir (test/) to compile.
        target: 'ES2022',
        module: 'CommonJS',
        moduleResolution: 'Node',
        lib: ['ES2022'],
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        types: ['node', 'jest', 'express'],
        paths: {
          '@somba/contracts': ['../../packages/contracts/dist/index.js'],
          '@somba/contracts/*': ['../../packages/contracts/dist/*'],
        },
      },
    }],
  },
  testMatch: ['**/test/**/*.spec.ts'],
  rootDir: '.',
  moduleNameMapper: {
    '^@somba/contracts$': '<rootDir>/../../packages/contracts/dist/index.js',
    '^@somba/contracts/(.*)$': '<rootDir>/../../packages/contracts/dist/$1',
  },
  setupFiles: ['./test/setup.ts'],
  testEnvironment: 'node',
  // Coverage is off in Phase 1
  collectCoverage: false,
};
