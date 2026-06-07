import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/app-config.module';
import { DataSourceModule } from './datasource/data-source.module';
import { IntegrationModule } from './integration/integration.module';
import { CommonModule } from './common/common.module';
import { ThrottlerModuleConfig } from './common/throttler.config';
import { SharedServicesModule } from './shared-services/shared-services.module';
import { SystemModule } from './domains/system/system.module';
// imported by U6: AuthModule
// imported by U7: AccountModule

@Module({
  imports: [
    AppConfigModule,
    ScheduleModule.forRoot(),
    ThrottlerModuleConfig,
    DataSourceModule,
    IntegrationModule,
    CommonModule,
    // SharedServicesModule MUST be after CommonModule so its AUDIT_RECORDER binding
    // (useExisting: AuditService) overrides the CommonModule no-op fallback.
    SharedServicesModule,
    SystemModule,
  ],
})
export class AppModule {}
