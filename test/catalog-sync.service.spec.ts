
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogSyncService } from '../src/modules/market-data/services/catalog-sync.service.js';
import { DatabaseService } from '../src/infrastructure/database/database.service.js';
import { BinancePriceProvider } from '../src/modules/market-data/providers/binance/binance-price.provider.js';

describe('CatalogSyncService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createService() {
    const assets = [
      { id: 'asset-1', symbol: 'BTC' },
      { id: 'asset-2', symbol: 'ETH' },
    ];

    const markets = [
      {
        baseAsset: 'BTC',
        quoteAsset: 'USDT',
        providerSymbol: 'BTCUSDT',
        quoteVolume: 1000,
      },
      {
        baseAsset: 'ETH',
        quoteAsset: 'USDT',
        providerSymbol: 'ETHUSDT',
        quoteVolume: 500,
      },
      {
        baseAsset: 'BTC',
        quoteAsset: 'BTC',
        providerSymbol: 'BTCBTC',
        quoteVolume: 100,
      },
      {
        baseAsset: 'UNKNOWN',
        quoteAsset: 'USDT',
        providerSymbol: 'UNKNOWNUSDT',
        quoteVolume: 50,
      },
    ];

    const client = {
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: 1 }),
    };

    const db = {
      query: vi.fn().mockResolvedValue({ rows: assets }),
      withTransaction: vi.fn(async (callback) => callback(client)),
    };

    const binance = {
      name: 'binance',
      listMarkets: vi.fn().mockResolvedValue(markets),
    };

    const service = new CatalogSyncService(
      db as unknown as DatabaseService,
      binance as unknown as BinancePriceProvider,
    );

    return { service, db, binance, client };
  }

  it('syncs existing assets with USDT markets only', async () => {
    const { service, client } = createService();

    const result = await service.sync();

    expect(result).toEqual({
      synced: 2,
      skipped: 1,
    });

    expect(client.query).toHaveBeenCalledTimes(3);

    const insertCalls = client.query.mock.calls.filter(([sql]) =>
      String(sql).includes('INSERT INTO asset_price_sources'),
    );

    expect(insertCalls).toHaveLength(2);
    expect(insertCalls[0]![1]).toEqual([
      'asset-1',
      'binance',
      'BTCUSDT',
      'USDT',
    ]);
    expect(insertCalls[1]![1]).toEqual([
      'asset-2',
      'binance',
      'ETHUSDT',
      'USDT',
    ]);
  });

  it('does not modify the database when Binance request fails', async () => {
    const { service, db, binance } = createService();

    vi.mocked(binance.listMarkets).mockRejectedValue(
      new Error('Binance unavailable'),
    );

    await expect(service.sync()).rejects.toThrow('Binance unavailable');

    expect(db.withTransaction).not.toHaveBeenCalled();
  });

  it('deactivates old Binance sources before inserting current markets', async () => {
    const { service, client } = createService();

    await service.sync();

    expect(client.query.mock.calls[0]![0]).toContain(
      'SET is_active = FALSE',
    );

    expect(client.query.mock.calls[1]![0]).toContain(
      'INSERT INTO asset_price_sources',
    );
  });
});
