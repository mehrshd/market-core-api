import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DBootModule } from '@dboot/nestjs';
import { createPostgreSQLDriver } from '@dboot/postgresql';
import { DatabaseService } from './database.service.js';

@Global()
@Module({
  imports: [
    ConfigModule,
    DBootModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        drivers: [createPostgreSQLDriver()],
        connections: {
          main: {
            engine: 'postgresql' as const,
            driver: 'postgresql' as const,
            config: {
              host: config.getOrThrow<string>('DB_HOST'),
              port: Number(config.getOrThrow<string>('DB_PORT')),
              database: config.getOrThrow<string>('DB_NAME'),
              user: config.getOrThrow<string>('DB_USER'),
              password: config.getOrThrow<string>('DB_PASSWORD'),
              max: 10,
              connectionTimeoutMillis: 5000,
              idleTimeoutMillis: 30000,
            },
          },
        },
      }),
    }),
  ],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
