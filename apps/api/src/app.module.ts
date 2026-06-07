import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/app-config.module';
import { DataSourceModule } from './datasource/data-source.module';
import { IntegrationModule } from './integration/integration.module';
import { CommonModule } from './common/common.module';
import { ThrottlerModuleConfig } from './common/throttler.config';
// imported by U6: AuthModule
// imported by U7: AccountModule
// imported by U8: SystemModule, SharedServicesModule

@Module({
  imports: [
    AppConfigModule,
    ScheduleModule.forRoot(),
    ThrottlerModuleConfig,
    DataSourceModule,
    IntegrationModule,
    CommonModule,
  ],
})
export class AppModule {}
