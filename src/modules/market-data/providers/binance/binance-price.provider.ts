import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MarketListing, PriceProvider, PriceTick } from '../price-provider.js';

interface RawTickerPrice {
  symbol: string;
  price: string;
}

function isRawTickerPrice(value: unknown): value is RawTickerPrice {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).symbol === 'string' &&
    typeof (value as Record<string, unknown>).price === 'string'
  );
}



@Injectable()
export class BinancePriceProvider extends PriceProvider {
    readonly name = 'binance';
    private readonly logger = new Logger(BinancePriceProvider.name);
    private readonly baseUrl: string;

    constructor(config: ConfigService) {
        super();
        this.baseUrl = 
          config.get<string>('BINANCE_API_URL') ?? 'https://api.binance.com';
    }

    async listMarkets(): Promise<MarketListing[]> {
        throw new Error('not implemented');
    }

    async getPrices(
        providerSymbols: string[]
    ): Promise<PriceTick[]> {
        
        if (providerSymbols.length === 0) return [];

        const fetchedAt = new Date();
        const ticks: PriceTick[] = [];

        for (let i = 0; i < providerSymbols.length; i += 100) {
            const chunk = providerSymbols.slice(i, i + 100);

            const body = await this.get('/api/v3/ticker/price', {
                symbols: JSON.stringify(chunk),
            });

            if (!Array.isArray(body)) {
                throw new Error(`Unexpected response from Binance API: ${JSON.stringify(body)}`);
            }

            for (const item of body) {
                if (!isRawTickerPrice(item)) {
                    throw new Error(`Unexpected response from Binance API: ${JSON.stringify(item)}`);
                }

                ticks.push({
                    providerSymbol: item.symbol,
                    price: item.price,
                    fetchedAt,
                });
            }
        }

        return ticks;
    }
    
      private async get(
        path: string,
        params?: Record<string, string>,
        timeoutMs = 5000
    ): Promise<unknown> {
        
        const url = new URL(path, this.baseUrl);
        for (const [key, value] of Object.entries(params ?? {})) {
            url.searchParams.set(key, value);
        }

        const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });

        if (!res.ok) {
            throw new Error(`HTTP error! status: ${res.status} ${path}`);
        }

        return res.json() as unknown;
    }
}