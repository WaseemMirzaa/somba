import { Controller, Get, Param } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.validation';
import { Public } from '../../common/decorators/public.decorator';
import { FxService } from '../../shared-services/fx.service';
import { I18nService } from '../../shared-services/i18n.service';
import type { HealthRes, ConfigRes } from '@somba/contracts';
import { LOCALE, I18N_NAMESPACES } from '@somba/contracts';
import { AppError } from '../../utils/errors';

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class SystemController {
  constructor(
    private readonly cfg: ConfigService<Env, true>,
    private readonly fx: FxService,
    private readonly i18n: I18nService,
  ) {}

  /** GET /health */
  @Public()
  @Get('health')
  health(): HealthRes {
    return {
      status: 'ok',
      uptimeSec: Math.floor(process.uptime()),
      mode: this.cfg.get('DATA_SOURCE_MODE', { infer: true }),
      timestamp: new Date().toISOString(),
    };
  }

  /** GET /config */
  @Public()
  @Get('config')
  async config(): Promise<ConfigRes> {
    const fxRate = await this.fx.current();
    return {
      mode: this.cfg.get('DATA_SOURCE_MODE', { infer: true }),
      profile: this.cfg.get('APP_PROFILE', { infer: true }),
      version: this.cfg.get('APP_VERSION', { infer: true }),
      supportedLocales: [...LOCALE],
      currencyDisplay: ['USD', 'CDF'],
      fxRate: fxRate.rate,
    };
  }

  /** GET /i18n/:locale/:namespace */
  @Public()
  @Get('i18n/:locale/:namespace')
  async i18nCatalogue(
    @Param('locale') locale: string,
    @Param('namespace') namespace: string,
  ): Promise<object> {
    // Validate locale and namespace against contract constants
    if (!(LOCALE as readonly string[]).includes(locale)) {
      throw new AppError('NOT_FOUND', 404);
    }
    if (!(I18N_NAMESPACES as readonly string[]).includes(namespace)) {
      throw new AppError('NOT_FOUND', 404);
    }
    return this.i18n.load(locale, namespace);
  }
}
