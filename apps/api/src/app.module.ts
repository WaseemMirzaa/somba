import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/app-config.module';
import { DataSourceModule } from './datasource/data-source.module';
import { IntegrationModule } from './integration/integration.module';
import { CommonModule } from './common/common.module';
import { ThrottlerModuleConfig } from './common/throttler.config';
import { SharedServicesModule } from './shared-services/shared-services.module';
import { SystemModule } from './domains/system/system.module';
import { AuthModule } from './domains/auth/auth.module';
import { AccountModule } from './domains/account/account.module';

@Module({
  imports: [
    AppConfigModule,
    ScheduleModule.forRoot(),
    ThrottlerModuleConfig,
    DataSourceModule,
    IntegrationModule,
    CommonModule,
    // SharedServicesModule (@Global): single owner of AUDIT_RECORDER; also
    // imported by CommonModule so AuditInterceptor gets the real AuditService.
    SharedServicesModule,
    SystemModule,
    AuthModule,
    AccountModule,
  ],
})
export class AppModule {}
