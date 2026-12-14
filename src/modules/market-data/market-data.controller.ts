
import { Controller, Post, UseGuards } from '@nestjs/common';
import { CatalogSyncService } from './services/catalog-sync.service.js';
import { PriceSyncService } from './services/price-sync.service.js';
import { MarketDataSyncGuard } from './guards/market-data-sync.guard.js';

@Controller('market-data')
@UseGuards(MarketDataSyncGuard)
export class MarketDataController {
  constructor(
    private readonly catalogSync: CatalogSyncService,
    private readonly priceSync: PriceSyncService,
  ) {}

  @Post('sync/catalog')
  syncCatalog() {
    return this.catalogSync.sync();
  }

  @Post('sync/prices')
  syncPrices() {
    return this.priceSync.sync();
  }
}
