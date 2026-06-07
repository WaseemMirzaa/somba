import { Module } from '@nestjs/common';
import { SystemController } from './system.controller';

/**
 * System domain module: exposes /health, /config, /i18n/:locale/:namespace.
 * FxService and I18nService are injected from the global SharedServicesModule.
 */
@Module({
  controllers: [SystemController],
})
export class SystemModule {}
