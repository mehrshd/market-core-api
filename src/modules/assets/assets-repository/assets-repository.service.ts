import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { Asset } from '../asset.types.js';
import { QueryAssetsDto } from '../dto/query-assets.dto.js';
import { UpdateAssetDto } from '../dto/update-asset.dto.js';

interface AssetWithMarketData extends Asset {
  marketPrice: string | null;
  marketProvider: string | null;
  quoteCurrency: string | null;
  marketFetchedAt: Date | null;
}

@Injectable()
export class AssetsRepository {
  constructor(private readonly db: DatabaseService) {}

  async create(data: {
    symbol: string;
    name: string;
    type: string;
    description?: string;
  }): Promise<Asset> {
    const result = await this.db.query<Asset>(
      `INSERT INTO assets (symbol, name, type, description)
       VALUES ($1, $2, $3, $4)
       RETURNING id, symbol, name, type, description,
       created_at AS "createdAt", updated_at AS "updatedAt"`,
      [data.symbol, data.name, data.type, data.description ?? null],
    );

    return result.rows[0]!;
  }

  async findAll(query: QueryAssetsDto) {
    const { type, search, page, limit } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (type) {
      params.push(type);
      conditions.push(`a.type = $${params.length}`);
    }

    if (search) {
      const escaped = search.replace(/[\\%_]/g, '\\$&');
      params.push(`%${escaped}%`);
      conditions.push(
        `(a.name ILIKE $${params.length} OR a.symbol ILIKE $${params.length})`,
      );
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const countResult = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM assets a ${where}`,
      params,
    );

    params.push(limit, offset);

    const result = await this.db.query<AssetWithMarketData>(
      `SELECT
        a.id,
        a.symbol,
        a.name,
        a.type,
        a.description,
        a.created_at AS "createdAt",
        a.updated_at AS "updatedAt",
        p.price::text AS "marketPrice",
        p.provider AS "marketProvider",
        s.quote_currency AS "quoteCurrency",
        p.fetched_at AS "marketFetchedAt"
      FROM assets a
      LEFT JOIN asset_prices_latest p
        ON p.asset_id = a.id
      LEFT JOIN asset_price_sources s
        ON s.asset_id = a.id
        AND s.provider = p.provider
        AND s.is_active = TRUE
      ${where}
      ORDER BY a.created_at DESC
      LIMIT $${params.length - 1}
      OFFSET $${params.length}`,
      params,
    );

    const data = result.rows.map((row) => {
      const {
        marketPrice,
        marketProvider,
        quoteCurrency,
        marketFetchedAt,
        ...asset
      } = row;

      return {
        ...asset,
        marketData: marketPrice
          ? {
              price: marketPrice,
              provider: marketProvider!,
              quoteCurrency,
              fetchedAt: marketFetchedAt!,
            }
          : null,
      };
    });

    const total = Number(countResult.rows[0]!.total);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Asset | null> {
    const result = await this.db.query<AssetWithMarketData>(
      `SELECT
        a.id,
        a.symbol,
        a.name,
        a.type,
        a.description,
        a.created_at AS "createdAt",
        a.updated_at AS "updatedAt",
        p.price::text AS "marketPrice",
        p.provider AS "marketProvider",
        s.quote_currency AS "quoteCurrency",
        p.fetched_at AS "marketFetchedAt"
      FROM assets a
      LEFT JOIN asset_prices_latest p
        ON p.asset_id = a.id
      LEFT JOIN asset_price_sources s
        ON s.asset_id = a.id
        AND s.provider = p.provider
        AND s.is_active = TRUE
      WHERE a.id = $1`,
      [id],
    );

    const row = result.rows[0];
    if (!row) return null;

    const {
      marketPrice,
      marketProvider,
      quoteCurrency,
      marketFetchedAt,
      ...asset
    } = row;

    return {
      ...asset,
      marketData: marketPrice
        ? {
            price: marketPrice,
            provider: marketProvider!,
            quoteCurrency,
            fetchedAt: marketFetchedAt!,
          }
        : null,
    };
  }

  async update(id: string, dto: UpdateAssetDto): Promise<Asset | null> {
    const result = await this.db.query<Asset>(
      `UPDATE assets
       SET symbol = COALESCE($1, symbol),
           name = COALESCE($2, name),
           type = COALESCE($3, type),
           description = COALESCE($4, description),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, symbol, name, type, description,
       created_at AS "createdAt", updated_at AS "updatedAt"`,
      [
        dto.symbol ?? null,
        dto.name ?? null,
        dto.type ?? null,
        dto.description ?? null,
        id,
      ],
    );

    return result.rows[0] ?? null;
  }

  async remove(id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM assets WHERE id = $1', [
      id,
    ]);
    return (result.rowCount ?? 0) > 0;
  }
}
