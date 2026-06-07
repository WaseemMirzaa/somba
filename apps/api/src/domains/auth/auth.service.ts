import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { Env } from '../../config/env.validation';
import { REPO, INTEGRATION } from '../../config/constants';
import type { IUserRepository, User } from '../../datasource/interfaces/user.repository.interface';
import type { IRefreshTokenRepository } from '../../datasource/interfaces/refresh-token.repository.interface';
import type { IOtpRepository, Otp } from '../../datasource/interfaces/otp.repository.interface';
import type { ISellerProfileRepository } from '../../datasource/interfaces/seller-profile.repository.interface';
import type { ISmsProvider } from '../../integration/interfaces/sms.interface';
import type { IEmailProvider } from '../../integration/interfaces/email.interface';
import { AppError } from '../../utils/errors';
import { newId } from '../../utils/ids';
import {
  ID_PREFIX,
  type RegisterReq,
  type LoginReq,
  type OtpVerifyReq,
  type OtpResendReq,
  type RefreshReq,
  type ForgotReq,
  type ResetReq,
  type FirstPasswordReq,
  type AuthTokens,
  type RegisterRes,
} from '@somba/contracts';

interface JwtPayload {
  sub: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly cfg: ConfigService<Env, true>,
    private readonly jwtService: JwtService,
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.REFRESH_TOKEN) private readonly refreshTokenRepo: IRefreshTokenRepository,
    @Inject(REPO.OTP) private readonly otpRepo: IOtpRepository,
    @Inject(REPO.SELLER_PROFILE) private readonly sellerProfileRepo: ISellerProfileRepository,
    @Inject(INTEGRATION.SMS) private readonly smsProvider: ISmsProvider,
    @Inject(INTEGRATION.EMAIL) private readonly emailProvider: IEmailProvider,
  ) {}

  // ─── Internal helpers ──────────────────────────────────────────────────────

  private get isProduction(): boolean {
    return this.cfg.get('APP_PROFILE', { infer: true }) === 'production';
  }

  private generateOtpCode(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  private async createAndSendOtp(
    userId: string | null,
    identifier: string,
    purpose: 'verify_phone' | 'verify_email' | 'password_reset',
  ): Promise<string> {
    const plain = this.generateOtpCode();
    const codeHash = await argon2.hash(plain);
    const ttlSeconds = this.cfg.get('OTP_TTL_SECONDS', { infer: true });
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    await this.otpRepo.create({
      id: newId(ID_PREFIX.otp),
      userId,
      identifier,
      purpose,
      codeHash,
      attempts: 0,
      expiresAt,
      consumedAt: null,
    } as Omit<Otp, 'id' | 'createdAt'> & { id: string });

    const isPhone = identifier.startsWith('+');
    if (isPhone) {
      await this.smsProvider.send(identifier, `Your Somba code: ${plain}`);
    } else {
      await this.emailProvider.send(
        identifier,
        'Your Somba verification code',
        `<p>Your code: <strong>${plain}</strong></p>`,
      );
    }

    return plain;
  }

  private async mintTokenPair(userId: string, role: string): Promise<AuthTokens> {
    const accessSecret = this.cfg.get('JWT_ACCESS_SECRET', { infer: true });
    const refreshSecret = this.cfg.get('JWT_REFRESH_SECRET', { infer: true });
    const accessTtl = this.cfg.get('JWT_ACCESS_TTL', { infer: true });
    const refreshTtl = this.cfg.get('JWT_REFRESH_TTL', { infer: true });

    const payload: JwtPayload = { sub: userId, role };

    const accessToken = this.jwtService.sign(payload, {
      secret: accessSecret,
      expiresIn: accessTtl,
    });

    // Opaque refresh token: signed JWT, stored by hash
    const rawRefreshToken = this.jwtService.sign(
      { sub: userId, type: 'refresh' },
      { secret: refreshSecret, expiresIn: refreshTtl },
    );

    const tokenHash = await argon2.hash(rawRefreshToken);
    const expiresAt = new Date(Date.now() + refreshTtl * 1000).toISOString();

    await this.refreshTokenRepo.create({
      id: newId(ID_PREFIX.refreshToken),
      userId,
      tokenHash,
      expiresAt,
      revokedAt: null,
    });

    return { accessToken, refreshToken: rawRefreshToken, expiresIn: accessTtl };
  }

  // ─── Public methods ────────────────────────────────────────────────────────

  async register(dto: RegisterReq): Promise<RegisterRes> {
    if (dto.email) {
      const existing = await this.userRepo.findByIdentifier(dto.email);
      if (existing) throw new AppError('AUTH.EMAIL_TAKEN', 409);
    }
    if (dto.phone) {
      const existing = await this.userRepo.findByIdentifier(dto.phone);
      if (existing) throw new AppError('AUTH.PHONE_TAKEN', 409);
    }

    const passwordHash = await argon2.hash(dto.password);

    const user = await this.userRepo.create({
      id: newId(ID_PREFIX.user),
      role: dto.role,
      name: dto.name,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      passwordHash,
      status: 'pending_verification',
      language: dto.language,
      emailVerified: false,
      phoneVerified: false,
      suspensionReason: null,
      mustSetPassword: false,
      deletedAt: null,
    } as Omit<User, 'id' | 'createdAt'> & { id: string });

    if (dto.role === 'seller') {
      await this.sellerProfileRepo.create({
        id: newId(ID_PREFIX.sellerProfile),
        userId: user.id,
        businessName: dto.name,
        ownerName: dto.name,
        businessType: null,
        contactPhone: dto.phone ?? '',
        city: 'Kinshasa',
        address: '',
        payoutDetails: {},
        slug: null,
        logo: null,
        banner: null,
        descriptionFr: null,
        descriptionEn: null,
        taglineFr: null,
        taglineEn: null,
        accentColour: null,
        layout: 'grid',
        socialLinks: null,
        approvalStatus: 'pending',
        rejectionReason: null,
        published: false,
      } as Parameters<typeof this.sellerProfileRepo.create>[0]);
    }

    const identifier = dto.phone ?? dto.email!;
    const purpose = dto.phone ? 'verify_phone' : 'verify_email';
    const plainOtp = await this.createAndSendOtp(user.id, identifier, purpose);

    return {
      userId: user.id,
      status: 'pending_verification',
      otpRequired: true,
      ...(this.isProduction ? {} : { devOtp: plainOtp }),
    };
  }

  async login(dto: LoginReq): Promise<AuthTokens> {
    const user = await this.userRepo.findByIdentifier(dto.identifier);
    if (!user) throw new AppError('AUTH.INVALID_CREDENTIALS', 401);

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) throw new AppError('AUTH.INVALID_CREDENTIALS', 401);

    if (user.status === 'suspended') throw new AppError('AUTH.ACCOUNT_SUSPENDED', 403);
    if (user.status === 'banned') throw new AppError('AUTH.ACCOUNT_BANNED', 403);
    if (user.status === 'pending_verification')
      throw new AppError('AUTH.ACCOUNT_PENDING_VERIFICATION', 403);

    return this.mintTokenPair(user.id, user.role);
  }

  async verifyOtp(dto: OtpVerifyReq): Promise<AuthTokens | { verified: true }> {
    const maxAttempts = this.cfg.get('OTP_MAX_ATTEMPTS', { infer: true });

    const otp = await this.otpRepo.findActive(dto.identifier, dto.purpose);
    if (!otp) {
      throw new AppError('AUTH.OTP_EXPIRED', 410);
    }

    if (otp.attempts >= maxAttempts) {
      throw new AppError('AUTH.OTP_MAX_ATTEMPTS', 429);
    }

    const match = await argon2.verify(otp.codeHash, dto.code);
    if (!match) {
      await this.otpRepo.update(otp.id, { attempts: otp.attempts + 1 } as Partial<Otp>);
      throw new AppError('AUTH.OTP_INVALID', 400);
    }

    // Consume the OTP
    await this.otpRepo.update(otp.id, { consumedAt: new Date().toISOString() } as Partial<Otp>);

    // Update user flags
    if (otp.userId) {
      const user = await this.userRepo.findById(otp.userId);
      if (user) {
        const patch: Partial<User> = {};
        if (dto.purpose === 'verify_phone') patch.phoneVerified = true;
        if (dto.purpose === 'verify_email') patch.emailVerified = true;
        if (user.status === 'pending_verification') patch.status = 'active';

        await this.userRepo.update(user.id, patch);
        const updated = await this.userRepo.findById(user.id);
        if (updated) {
          return this.mintTokenPair(updated.id, updated.role);
        }
      }
    }

    return { verified: true };
  }

  async resendOtp(dto: OtpResendReq): Promise<{ sent: true; devOtp?: string }> {
    const existing = await this.otpRepo.findActive(dto.identifier, dto.purpose);
    if (existing) {
      await this.otpRepo.update(existing.id, {
        consumedAt: new Date().toISOString(),
      } as Partial<Otp>);
    }

    const user = await this.userRepo.findByIdentifier(dto.identifier);
    const plainOtp = await this.createAndSendOtp(
      user?.id ?? null,
      dto.identifier,
      dto.purpose,
    );

    return {
      sent: true,
      ...(this.isProduction ? {} : { devOtp: plainOtp }),
    };
  }

  async refresh(dto: RefreshReq): Promise<AuthTokens> {
    // Scan active refresh tokens and verify via argon2
    const allTokens = await this.refreshTokenRepo.findMany(undefined, { limit: 1000 });

    let matchedToken = null;
    for (const token of allTokens.rows) {
      if (token.revokedAt) continue;
      if (new Date(token.expiresAt) <= new Date()) continue;
      try {
        const isMatch = await argon2.verify(token.tokenHash, dto.refreshToken);
        if (isMatch) {
          matchedToken = token;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!matchedToken) {
      throw new AppError('AUTH.REFRESH_INVALID', 401);
    }

    // Revoke the old token (rotating refresh)
    await this.refreshTokenRepo.update(matchedToken.id, {
      revokedAt: new Date().toISOString(),
    });

    const user = await this.userRepo.findById(matchedToken.userId);
    if (!user) throw new AppError('AUTH.REFRESH_INVALID', 401);

    return this.mintTokenPair(user.id, user.role);
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    // Find and revoke only the presented token
    const allTokens = await this.refreshTokenRepo.findMany(undefined, { limit: 1000 });

    for (const token of allTokens.rows) {
      if (token.userId !== userId) continue;
      if (token.revokedAt) continue;
      try {
        const isMatch = await argon2.verify(token.tokenHash, refreshToken);
        if (isMatch) {
          await this.refreshTokenRepo.update(token.id, {
            revokedAt: new Date().toISOString(),
          });
          break;
        }
      } catch {
        continue;
      }
    }
  }

  async forgotPassword(dto: ForgotReq): Promise<{ sent: true; devOtp?: string }> {
    const user = await this.userRepo.findByIdentifier(dto.identifier);

    // No user enumeration — always return sent:true
    if (!user) {
      return { sent: true };
    }

    const existing = await this.otpRepo.findActive(dto.identifier, 'password_reset');
    if (existing) {
      await this.otpRepo.update(existing.id, {
        consumedAt: new Date().toISOString(),
      } as Partial<Otp>);
    }

    const plainOtp = await this.createAndSendOtp(user.id, dto.identifier, 'password_reset');

    return {
      sent: true,
      ...(this.isProduction ? {} : { devOtp: plainOtp }),
    };
  }

  async resetPassword(dto: ResetReq): Promise<void> {
    const maxAttempts = this.cfg.get('OTP_MAX_ATTEMPTS', { infer: true });

    const otp = await this.otpRepo.findActive(dto.identifier, 'password_reset');
    if (!otp) {
      throw new AppError('AUTH.RESET_TOKEN_INVALID', 400);
    }

    if (otp.attempts >= maxAttempts) {
      throw new AppError('AUTH.OTP_MAX_ATTEMPTS', 429);
    }

    const match = await argon2.verify(otp.codeHash, dto.code);
    if (!match) {
      await this.otpRepo.update(otp.id, { attempts: otp.attempts + 1 } as Partial<Otp>);
      throw new AppError('AUTH.RESET_TOKEN_INVALID', 400);
    }

    await this.otpRepo.update(otp.id, { consumedAt: new Date().toISOString() } as Partial<Otp>);

    const user = await this.userRepo.findByIdentifier(dto.identifier);
    if (!user) throw new AppError('AUTH.RESET_TOKEN_INVALID', 400);

    const passwordHash = await argon2.hash(dto.newPassword);
    await this.userRepo.update(user.id, { passwordHash } as Partial<User>);
    await this.refreshTokenRepo.revokeAllForUser(user.id);
  }

  async firstPassword(userId: string, dto: FirstPasswordReq): Promise<void> {
    const user = await this.userRepo.findById(userId);
    if (!user || !user.mustSetPassword) {
      throw new AppError('AUTH.MUST_SET_PASSWORD', 409);
    }

    const passwordHash = await argon2.hash(dto.newPassword);
    await this.userRepo.update(userId, {
      passwordHash,
      mustSetPassword: false,
    } as Partial<User>);

    await this.refreshTokenRepo.revokeAllForUser(userId);
  }
}
