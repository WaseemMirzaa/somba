import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from './config/app-config.module';
import { DataSourceModule } from './datasource/data-source.module';
import { IntegrationModule } from './integration/integration.module';
// imported by U5: CommonModule
// imported by U6: AuthModule
// imported by U7: AccountModule
// imported by U8: SystemModule, SharedServicesModule

@Module({
  imports: [
    AppConfigModule,
    ScheduleModule.forRoot(),
    DataSourceModule,
    IntegrationModule,
    // ThrottlerModule configured by U5
  ],
})
export class AppModule {}
