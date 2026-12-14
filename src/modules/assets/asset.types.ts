export enum AssetType {
  CRYPTO = 'crypto',
  STOCK = 'stock',
  FOREX = 'forex',
  COMMODITY = 'commodity',
}

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  type: AssetType;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}
