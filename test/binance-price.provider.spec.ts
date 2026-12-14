import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BinancePriceProvider } from '../src/modules/market-data/providers/binance/binance-price.provider.js';

function mockFetchOnce(body: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  });
}

describe('BinancePriceProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  const provider = () => new BinancePriceProvider(new ConfigService());

    it('returns ticks with string prices', async () => {
    vi.stubGlobal(
        'fetch',
        mockFetchOnce([{ symbol: 'BTCUSDT', price: '100.5' }]),
    );

    const prices = await provider().getPrices(['BTCUSDT']);

    expect(prices).toHaveLength(1);
    expect(prices[0]).toMatchObject({
        providerSymbol: 'BTCUSDT',
        price: '100.5',
    });

    expect(prices[0].fetchedAt).toBeInstanceOf(Date);
    });
});