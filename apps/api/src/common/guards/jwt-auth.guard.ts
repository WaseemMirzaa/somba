import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { PublicUser } from '@somba/contracts';
import type { Env } from '../../config/env.validation';
import type { IUserRepository } from '../../datasource/interfaces/user.repository.interface';
import { REPO } from '../../config/constants';
import { AppError } from '../../utils/errors';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

interface JwtPayload {
  sub: string;
  role: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<Env, true>,
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<Request>();

    if (isPublic) {
      request.user = null;
      return true;
    }

    const authHeader = request.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7);
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get('JWT_ACCESS_SECRET', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const user = await this.userRepo.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    if (user.deletedAt || (user.recoverUntil && new Date() > new Date(user.recoverUntil))) {
      throw new UnauthorizedException('Account deleted');
    }

    // Account-state gate (§7.2 locked rules)
    if (user.status === 'suspended') {
      throw new AppError('AUTH.ACCOUNT_SUSPENDED', 403);
    }
    if (user.status === 'banned') {
      throw new AppError('AUTH.ACCOUNT_BANNED', 403);
    }
    // pending_verification passes through — per-route policy is P2+

    // Map internal User to PublicUser (strip passwordHash etc.)
    const publicUser: PublicUser = {
      id: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      language: user.language,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      mustSetPassword: user.mustSetPassword,
      createdAt: user.createdAt,
    };

    request.user = publicUser;
    return true;
  }
}
