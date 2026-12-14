
// import {
//   Injectable,
//   OnModuleDestroy,
//   OnModuleInit,
// } from '@nestjs/common';
// import { ConfigService } from '@nestjs/config';
// import { Pool, QueryResult, QueryResultRow } from 'pg';

// @Injectable()
// export class DatabaseService
//   implements OnModuleInit, OnModuleDestroy
// {
//   private readonly pool: Pool;

//   constructor(config: ConfigService) {
//     this.pool = new Pool({
//       host: config.getOrThrow<string>('DB_HOST'),
//       port: config.getOrThrow<number>('DB_PORT'),
//       database: config.getOrThrow<string>('DB_NAME'),
//       user: config.getOrThrow<string>('DB_USER'),
//       password: config.getOrThrow<string>('DB_PASSWORD'),
//     });
//   }

//   async onModuleInit() {
//     await this.pool.query('SELECT 1');
//     console.log('PostgreSQL connected successfully');
//   }

//   async onModuleDestroy() {
//     await this.pool.end();
//   }

//   query<T extends QueryResultRow = QueryResultRow>(
//     sql: string,
//     params: (string | number | boolean | Date | null)[] = [],
//   ): Promise<QueryResult<T>> {
//     return this.pool.query<T>(sql, params);
//   }
// }




import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

type Param = string | number | boolean | Date | null;

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    this.pool = new Pool({
      host: config.getOrThrow<string>('DB_HOST'),
      port: Number(config.getOrThrow('DB_PORT')),
      database: config.getOrThrow<string>('DB_NAME'),
      user: config.getOrThrow<string>('DB_USER'),
      password: config.getOrThrow<string>('DB_PASSWORD'),
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });

    this.pool.on('error', (err) =>
      this.logger.error(`Idle client error: ${err.message}`),
    );
  }

  async onModuleInit() {
    await this.pool.query('SELECT 1');
    this.logger.log('PostgreSQL connected');
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: Param[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, params);
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let destroyClient = false;

    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;

    } catch (error) {

      try {
        await client.query('ROLLBACK');

      } catch (rollbackError) {
        destroyClient = true;

        const rollbackErrorMessage =
          rollbackError instanceof Error
            ? rollbackError.message
            : String(rollbackError);

        this.logger.error(
          `Error rolling back transaction: ${rollbackErrorMessage}`,
        );
      }

      throw error;

    } finally {
      client.release(destroyClient);
    }
  }
}