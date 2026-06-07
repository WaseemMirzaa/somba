import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../../src/domains/auth/auth.service';
import { REPO, INTEGRATION } from '../../src/config/constants';
import { AppError } from '../../src/utils/errors';
import type { IUserRepository, User } from '../../src/datasource/interfaces/user.repository.interface';
import type { IRefreshTokenRepository } from '../../src/datasource/interfaces/refresh-token.repository.interface';
import type { IOtpRepository, Otp } from '../../src/datasource/interfaces/otp.repository.interface';
import type { ISellerProfileRepository } from '../../src/datasource/interfaces/seller-profile.repository.interface';
import type { ISmsProvider } from '../../src/integration/interfaces/sms.interface';
import type { IEmailProvider } from '../../src/integration/interfaces/email.interface';
import * as argon2 from 'argon2';

// Helper to create a mock repository
function mockRepo<T extends object>(): jest.Mocked<IUserRepository> {
  return {
    findById: jest.fn(),
    findOne: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    findByIdentifier: jest.fn(),
  } as unknown as jest.Mocked<IUserRepository>;
}

describe('AuthService unit', () => {
  let service: AuthService;
  let userRepo: jest.Mocked<IUserRepository>;
  let refreshTokenRepo: jest.Mocked<IRefreshTokenRepository>;
  let otpRepo: jest.Mocked<IOtpRepository>;
  let sellerProfileRepo: jest.Mocked<ISellerProfileRepository>;
  let smsProvider: jest.Mocked<ISmsProvider>;
  let emailProvider: jest.Mocked<IEmailProvider>;

  const mockConfigGet = jest.fn((key: string) => {
    const config: Record<string, unknown> = {
      APP_PROFILE: 'development',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      JWT_ACCESS_TTL: 900,
      JWT_REFRESH_TTL: 2592000,
      OTP_TTL_SECONDS: 600,
      OTP_MAX_ATTEMPTS: 5,
    };
    return config[key];
  });

  beforeEach(async () => {
    userRepo = {
      findById: jest.fn(),
      findOne: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
      findByIdentifier: jest.fn(),
    } as unknown as jest.Mocked<IUserRepository>;

    refreshTokenRepo = {
      findById: jest.fn(),
      findOne: jest.fn(),
      findMany: jest.fn().mockResolvedValue({ rows: [], total: 0 }),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn(),
      softDelete: jest.fn(),
      findByHash: jest.fn(),
      revokeAllForUser: jest.fn(),
    } as unknown as jest.Mocked<IRefreshTokenRepository>;

    otpRepo = {
      findById: jest.fn(),
      findOne: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      softDelete: jest.fn(),
      findActive: jest.fn(),
    } as unknown as jest.Mocked<IOtpRepository>;

    sellerProfileRepo = {
      findById: jest.fn(),
      findOne: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn(),
      softDelete: jest.fn(),
    } as unknown as jest.Mocked<ISellerProfileRepository>;

    smsProvider = { send: jest.fn().mockResolvedValue({ id: 'mock_sms' }) } as jest.Mocked<ISmsProvider>;
    emailProvider = { send: jest.fn().mockResolvedValue({ id: 'mock_email' }) } as jest.Mocked<IEmailProvider>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: ConfigService,
          useValue: { get: mockConfigGet },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('mock_jwt_token'),
            verify: jest.fn().mockReturnValue({ sub: 'usr_test', role: 'buyer' }),
          },
        },
        { provide: REPO.USER, useValue: userRepo },
        { provide: REPO.REFRESH_TOKEN, useValue: refreshTokenRepo },
        { provide: REPO.OTP, useValue: otpRepo },
        { provide: REPO.SELLER_PROFILE, useValue: sellerProfileRepo },
        { provide: INTEGRATION.SMS, useValue: smsProvider },
        { provide: INTEGRATION.EMAIL, useValue: emailProvider },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('argon2 verify path', () => {
    it('login succeeds with correct argon2 hash', async () => {
      const hash = await argon2.hash('Passw0rd!');
      userRepo.findByIdentifier.mockResolvedValue({
        id: 'usr_test',
        role: 'buyer',
        name: 'Test',
        email: 'test@example.cd',
        phone: null,
        passwordHash: hash,
        status: 'active',
        language: 'fr',
        emailVerified: true,
        phoneVerified: false,
        suspensionReason: null,
        mustSetPassword: false,
        createdAt: new Date().toISOString(),
        deletedAt: null,
      } as User);

      const result = await service.login({ identifier: 'test@example.cd', password: 'Passw0rd!' });
      expect(result.accessToken).toBeDefined();
    });
  });

  describe('OTP expiry', () => {
    it('verifyOtp with no active OTP throws AUTH.OTP_EXPIRED', async () => {
      otpRepo.findActive.mockResolvedValue(null);
      await expect(
        service.verifyOtp({ identifier: 'test@example.cd', purpose: 'verify_email', code: '123456' }),
      ).rejects.toMatchObject({ code: 'AUTH.OTP_EXPIRED' });
    });

    it('verifyOtp with too many attempts throws AUTH.OTP_MAX_ATTEMPTS', async () => {
      const expiry = new Date(Date.now() + 600_000).toISOString();
      otpRepo.findActive.mockResolvedValue({
        id: 'otp_test',
        userId: 'usr_test',
        identifier: 'test@example.cd',
        purpose: 'verify_email',
        codeHash: 'hash',
        attempts: 5, // max
        expiresAt: expiry,
        consumedAt: null,
        createdAt: new Date().toISOString(),
      } as Otp);

      await expect(
        service.verifyOtp({ identifier: 'test@example.cd', purpose: 'verify_email', code: '123456' }),
      ).rejects.toMatchObject({ code: 'AUTH.OTP_MAX_ATTEMPTS' });
    });
  });

  describe('email taken', () => {
    it('register with existing email throws AUTH.EMAIL_TAKEN', async () => {
      userRepo.findByIdentifier.mockResolvedValue({
        id: 'usr_existing',
        email: 'existing@example.cd',
      } as unknown as User);

      await expect(
        service.register({
          role: 'buyer',
          name: 'Test User',
          email: 'existing@example.cd',
          password: 'Passw0rd!',
          language: 'fr',
        }),
      ).rejects.toMatchObject({ code: 'AUTH.EMAIL_TAKEN' });
    });
  });
});
