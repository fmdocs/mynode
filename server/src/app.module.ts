import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { NodesModule } from './modules/nodes/nodes.module';
import { VmsModule } from './modules/vms/vms.module';
import { MonitorModule } from './modules/monitor/monitor.module';
import { RegionsModule } from './modules/regions/regions.module';
import { ZonesModule } from './modules/zones/zones.module';
import { ImagesModule } from './modules/images/images.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DATABASE_HOST', 'localhost'),
        port: config.get<number>('DATABASE_PORT', 5432),
        username: config.get('DATABASE_USER', 'cloudadmin'),
        password: config.get('DATABASE_PASSWORD', 'cloudpass123'),
        database: config.get('DATABASE_NAME', 'cloud_platform'),
        autoLoadEntities: true,
        synchronize: config.get('NODE_ENV') !== 'production',
      }),
    }),
    ScheduleModule.forRoot(),
    RegionsModule,
    ZonesModule,
    NodesModule,
    VmsModule,
    ImagesModule,
    MonitorModule,
  ],
})
export class AppModule {}
