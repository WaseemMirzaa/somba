/** @type {import('jest').Config} */
// Parity config: runs the same test files with DATA_SOURCE_MODE=live.
// In Phase 1, Sql repos are stubs (throw NOT_IMPLEMENTED), so data-dependent
// suites are describe.skip-guarded with // TODO(P10): unskip when Sql repos land.
// /health is the only live-mode test that runs without a DB (no repo calls).
const base = require('./jest.config.cjs');

module.exports = {
  ...base,
  setupFiles: [
    ...base.setupFiles,
    // Override DATA_SOURCE_MODE to 'live' for parity run
    require.resolve('./test/setup-live.js'),
  ],
};
