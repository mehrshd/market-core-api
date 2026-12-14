
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PriceSyncService } from '../src/modules/market-data/services/price-sync.service.js';
import { DatabaseService } from '../src/infrastructure/database/database.service.js';
import { BinancePriceProvider } from '../src/modules/market-data/providers/binance/binance-price.provider.js';

describe('PriceSyncService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createService() {
    const fetchedAt = new Date('2026-12-14T10:00:00Z');

    const sources = [
      { assetId: 'asset-1', providerSymbol: 'BTCUSDT' },
      { assetId: 'asset-2', providerSymbol: 'ETHUSDT' },
    ];

    const ticks = [
      { providerSymbol: 'BTCUSDT', price: '95000.50', fetchedAt },
      { providerSymbol: 'ETHUSDT', price: '3500.25', fetchedAt },
    ];

    const client = {
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: 1 }),
    };

    const db = {
      query: vi.fn().mockResolvedValue({ rows: sources }),
      withTransaction: vi.fn(async (callback) => callback(client)),
    };

    const binance = {
      name: 'binance',
      getPrices: vi.fn().mockResolvedValue(ticks),
    };

    const service = new PriceSyncService(
      db as unknown as DatabaseService,
      binance as unknown as BinancePriceProvider,
    );

    return { service, db, binance, client, sources, ticks, fetchedAt };
  }

  it('fetches prices and saves them for active sources', async () => {
    const { service, binance, client } = createService();

    const result = await service.sync();

    expect(binance.getPrices).toHaveBeenCalledWith([
      'BTCUSDT',
      'ETHUSDT',
    ]);

    expect(result).toEqual({ updated: 2, skipped: 0 });
    expect(client.query).toHaveBeenCalledTimes(2);

    expect(client.query.mock.calls[0]![1]).toEqual([
      'asset-1',
      '95000.50',
      'binance',
      new Date('2026-12-14T10:00:00Z'),
    ]);
  });

  it('does not save invalid or unknown prices', async () => {
    const { service, binance, client } = createService();

    vi.mocked(binance.getPrices).mockResolvedValue([
      {
        providerSymbol: 'BTCUSDT',
        price: '0',
        fetchedAt: new Date(),
      },
      {
        providerSymbol: 'UNKNOWNUSDT',
        price: '100',
        fetchedAt: new Date(),
      },
      {
        providerSymbol: 'ETHUSDT',
        price: 'invalid',
        fetchedAt: new Date(),
      },
    ]);

    const result = await service.sync();

    expect(result).toEqual({ updated: 0, skipped: 3 });
    expect(client.query).not.toHaveBeenCalled();
  });

  it('does not modify the database when Binance request fails', async () => {
    const { service, db, binance } = createService();

    vi.mocked(binance.getPrices).mockRejectedValue(
      new Error('Binance unavailable'),
    );

    await expect(service.sync()).rejects.toThrow('Binance unavailable');

    expect(db.withTransaction).not.toHaveBeenCalled();
  });

  it('does not start a transaction when there are no active sources', async () => {
    const { service, db, binance } = createService();

    vi.mocked(db.query).mockResolvedValue({ rows: [] });

    const result = await service.sync();

    expect(result).toEqual({ updated: 0, skipped: 0 });
    expect(binance.getPrices).not.toHaveBeenCalled();
    expect(db.withTransaction).not.toHaveBeenCalled();
  });
});
