export interface MarketListing {
    baseAsset: string;
    quoteAsset: string;
    providerSymbol: string;
    quoteVolume: number;
}

export interface PriceTick {
    providerSymbol: string;
    price: string;
    fetchedAt: Date;
}

export abstract class PriceProvider {
    abstract readonly name: string;
    abstract listMarkets(): Promise<MarketListing[]>;
    abstract getPrices(providerSymbols: string[]): Promise<PriceTick[]>;
}