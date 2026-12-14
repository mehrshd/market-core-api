
import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { BinancePriceProvider } from '../providers/binance/binance-price.provider.js';

interface ExistingAsset {
  id: string;
  symbol: string;
}

@Injectable()
export class CatalogSyncService {
  private readonly logger = new Logger(CatalogSyncService.name);

  private readonly quoteCurrencies = ['USDT'];

  constructor(
    private readonly db: DatabaseService,
    private readonly binance: BinancePriceProvider,
  ) {}

  async sync(): Promise<{ synced: number; skipped: number }> {

    const [assetsResult, markets] = await Promise.all([
      this.db.query<ExistingAsset>(
        'SELECT id, symbol FROM assets',
      ),
      this.binance.listMarkets(),
    ]);

    const assetsBySymbol = new Map(
      assetsResult.rows.map((asset) => [asset.symbol, asset]),
    );

    const selectedMarkets = new Map<
      string,
      {
        assetId: string;
        providerSymbol: string;
        quoteCurrency: string;
      }
    >();

    let skipped = 0;

    for (const quoteCurrency of this.quoteCurrencies) {
      for (const market of markets) {
        if (market.quoteAsset !== quoteCurrency) {
          continue;
        }

        const asset = assetsBySymbol.get(market.baseAsset);

        if (!asset) {
          skipped++;
          continue;
        }

        selectedMarkets.set(asset.id, {
          assetId: asset.id,
          providerSymbol: market.providerSymbol,
          quoteCurrency: market.quoteAsset,
        });
      }
    }

    await this.db.withTransaction(async (client) => {

      await client.query(
        `UPDATE asset_price_sources
         SET is_active = FALSE,
             updated_at = NOW()
         WHERE provider = $1`,
        [this.binance.name],
      );

      for (const market of selectedMarkets.values()) {
        await client.query(
          `INSERT INTO asset_price_sources (
            asset_id,
            provider,
            provider_symbol,
            quote_currency,
            is_active
          )
          VALUES ($1, $2, $3, $4, TRUE)
          ON CONFLICT (asset_id, provider)
          DO UPDATE SET
            provider_symbol = EXCLUDED.provider_symbol,
            quote_currency = EXCLUDED.quote_currency,
            is_active = TRUE,
            updated_at = NOW()`,
          [
            market.assetId,
            this.binance.name,
            market.providerSymbol,
            market.quoteCurrency,
          ],
        );
      }
    });

    const synced = selectedMarkets.size;

    this.logger.log(
      `Catalog sync completed: ${synced} synced, ${skipped} skipped.`,
    );

    return { synced, skipped };
  }
}
