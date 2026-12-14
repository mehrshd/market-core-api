import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MarketListing, PriceProvider, PriceTick } from '../price-provider.js';
import { type } from 'os';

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

interface RawSymbolInfo {
  symbol: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
}

interface RawTicker24h {
  symbol: string;
  quoteVolume: string;
}

function hasStrings(
  value: unknown,
  keys: string[],
): value is Record<string, string> {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return keys.every((key) => typeof record[key] === 'string');
}

function isRawSymbolInfo(value: unknown): value is RawSymbolInfo {
  return hasStrings(value, ['symbol', 'status', 'baseAsset', 'quoteAsset']);
}

function isRawTicker24h(value: unknown): value is RawTicker24h {
  return hasStrings(value, ['symbol', 'quoteVolume']);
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
    const info = await this.get('/api/v3/exchangeInfo', {}, 20_000);

    if (typeof info !== 'object' || info === null) {
      throw new Error(`Unexpected exchangeInfo response: not an object`);
    }

    const symbols = (info as Record<string, unknown>).symbols;

    if (!Array.isArray(symbols)) {
      throw new Error(
        `Unexpected exchangeInfo response shape: ${JSON.stringify(info).slice(0, 200)}`,
      );
    }

    const tickers = await this.get('/api/v3/ticker/24hr', {}, 20_000);

    if (!Array.isArray(tickers)) {
      throw new Error(
        `Unexpected ticker24h response shape: ${JSON.stringify(tickers).slice(0, 200)}`,
      );
    }

    const quoteVolumeMap = new Map<string, number>();

    for (const item of tickers) {
      if (!isRawTicker24h(item)) continue;

      const volume = Number(item.quoteVolume);

      if (Number.isFinite(volume)) {
        quoteVolumeMap.set(item.symbol, volume);
      }
    }

    return symbols
      .filter(isRawSymbolInfo)
      .filter((symbol) => symbol.status === 'TRADING')
      .map((symbol) => ({
        baseAsset: symbol.baseAsset,
        quoteAsset: symbol.quoteAsset,
        providerSymbol: symbol.symbol,
        quoteVolume: quoteVolumeMap.get(symbol.symbol) ?? 0,
      }));
  }

  async getPrices(providerSymbols: string[]): Promise<PriceTick[]> {
    if (providerSymbols.length === 0) return [];

    const fetchedAt = new Date();
    const ticks: PriceTick[] = [];

    for (let i = 0; i < providerSymbols.length; i += 100) {
      const chunk = providerSymbols.slice(i, i + 100);

      const body = await this.get('/api/v3/ticker/price', {
        symbols: JSON.stringify(chunk),
      });

      if (!Array.isArray(body)) {
        throw new Error(
          `Unexpected ticker response shape: ${JSON.stringify(body).slice(0, 200)}`,
        );
      }

      for (const item of body) {
        if (!isRawTickerPrice(item)) continue;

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
    timeoutMs = 5000,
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
