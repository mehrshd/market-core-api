import { Module } from '@nestjs/common';
import { BinancePriceProvider } from './providers/binance/binance-price.provider.js';
import { CatalogSyncService } from './services/catalog-sync.service.js';
import { PriceSyncService } from './services/price-sync.service.js';
import { MarketDataController } from './market-data.controller.js';
import { MarketDataSyncGuard } from './guards/market-data-sync.guard.js';

@Module({
  controllers: [MarketDataController],
  providers: [
    BinancePriceProvider,
    CatalogSyncService,
    PriceSyncService,
    MarketDataSyncGuard,
  ],
  exports: [
    BinancePriceProvider,
    CatalogSyncService,
    PriceSyncService,
  ],
})
export class MarketDataModule {}