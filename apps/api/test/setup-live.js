// Sets DATA_SOURCE_MODE=live for the parity test run.
// In Phase 1 Sql repos are stubs; data-dependent suites are skipped with TODO(P10).
process.env['DATA_SOURCE_MODE'] = 'live';
