import 'reflect-metadata';

// Set mock env defaults for all tests
process.env.DATA_SOURCE_MODE = process.env.DATA_SOURCE_MODE ?? 'mock';
process.env.APP_PROFILE = 'development'; // ensures devOtp is returned
process.env.PORT = '3001';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_TTL = '900';
process.env.JWT_REFRESH_TTL = '2592000';
process.env.OTP_TTL_SECONDS = '600';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.MOCK_PERSIST = 'false';
process.env.MOCK_LATENCY_MS = '0';
process.env.SEED_FROM = '/mock-data';
process.env.APP_VERSION = '0.1.0';
