
import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { BinancePriceProvider } from '../providers/binance/binance-price.provider.js';
import { Cron, CronExpression } from '@nestjs/schedule';

interface ActivePriceSource {
  assetId: string;
  providerSymbol: string;
}

@Injectable()
export class PriceSyncService {
  private readonly logger = new Logger(PriceSyncService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly binance: BinancePriceProvider,
  ) {}

  private isSyncing = false;

  @Cron(CronExpression.EVERY_10_SECONDS)
  async handleScheduledSync(): Promise<void> {
    if (this.isSyncing) {
      this.logger.warn('Price sync skipped: previous sync is still running.');
      return;
    }

    this.isSyncing = true;

    try {
      await this.sync();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);

      this.logger.error(`Scheduled price sync failed: ${message}`);
    } finally {
      this.isSyncing = false;
    }
  }

  async sync(): Promise<{ updated: number; skipped: number }> {
    const sourcesResult = await this.db.query<ActivePriceSource>(
      `SELECT
         asset_id AS "assetId",
         provider_symbol AS "providerSymbol"
       FROM asset_price_sources
       WHERE provider = $1
         AND is_active = TRUE`,
      [this.binance.name],
    );

    const sources = sourcesResult.rows;

    if (sources.length === 0) {
      this.logger.log('No active price sources found.');
      return { updated: 0, skipped: 0 };
    }

    const ticks = await this.binance.getPrices(
      sources.map((source) => source.providerSymbol),
    );

    const assetIdsBySymbol = new Map(
      sources.map((source) => [source.providerSymbol, source.assetId]),
    );

    const validTicks = ticks.filter(
      (tick) =>
        assetIdsBySymbol.has(tick.providerSymbol) &&
        Number.isFinite(Number(tick.price)) &&
        Number(tick.price) > 0,
    );

    await this.db.withTransaction(async (client) => {
      for (const tick of validTicks) {
        const assetId = assetIdsBySymbol.get(tick.providerSymbol)!;

        await client.query(
          `INSERT INTO asset_prices_latest (
            asset_id,
            price,
            provider,
            fetched_at
          )
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (asset_id)
          DO UPDATE SET
            price = EXCLUDED.price,
            provider = EXCLUDED.provider,
            fetched_at = EXCLUDED.fetched_at,
            updated_at = NOW()
          WHERE EXCLUDED.fetched_at >= asset_prices_latest.fetched_at`,
          [
            assetId,
            tick.price,
            this.binance.name,
            tick.fetchedAt,
          ],
        );
      }
    });

    const updated = validTicks.length;
    const skipped = ticks.length - updated;

    this.logger.log(
      `Price sync completed: ${updated} updated, ${skipped} skipped.`,
    );

    return { updated, skipped };
  }
}
