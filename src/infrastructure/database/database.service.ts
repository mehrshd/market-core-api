import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectDBoot } from '@dboot/nestjs';
import type { DBoot } from '@dboot/nestjs';
import type {
  Pool,
  PoolClient,
  QueryResult,
  QueryResultRow,
} from 'pg';

type Param = string | number | boolean | Date | null;

@Injectable()
export class DatabaseService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatabaseService.name);
  private pool!: Pool;

  constructor(
    @InjectDBoot()
    private readonly db: DBoot,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    this.pool = this.db.getNativeConnection('main') as Pool;

    this.pool.on('error', (err) => {
      this.logger.error(`Idle client error: ${err.message}`);
    });

    await this.pool.query('SELECT 1');

    this.logger.log('PostgreSQL connected');
  }

  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: Param[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, params);
  }

  async withTransaction<T>(
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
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

        const message =
          rollbackError instanceof Error
            ? rollbackError.message
            : String(rollbackError);

        this.logger.error(`Error rolling back transaction: ${message}`);
      }

      throw error;
    } finally {
      client.release(destroyClient);
    }
  }
  
}
