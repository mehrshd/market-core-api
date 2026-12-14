export enum AssetType {
  CRYPTO = 'crypto',
  STOCK = 'stock',
  FOREX = 'forex',
  COMMODITY = 'commodity',
}

export interface AssetMarketData {
  price: string;
  provider: string;
  quoteCurrency: string | null;
  fetchedAt: Date;
}

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  marketData?: AssetMarketData | null;
}
