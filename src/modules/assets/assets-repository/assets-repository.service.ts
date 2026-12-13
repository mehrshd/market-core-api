
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { Asset } from '../asset.types.js';
import { QueryAssetsDto } from '../dto/query-assets.dto.js';
import { UpdateAssetDto } from '../dto/update-asset.dto.js';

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
    const { type, search, page = 1, limit = 20 } = query;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (type) {
      params.push(type);
      conditions.push(`type = $${params.length}`);
    }

    if (search) {
      const escaped = search.replace(/[\\%_]/g, '\\$&');
      params.push(`%${escaped}%`);
      conditions.push(
        `(name ILIKE $${params.length} OR symbol ILIKE $${params.length})`,
      );
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const countResult = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM assets ${where}`,
      params,
    );

    params.push(limit, offset);

    const result = await this.db.query<Asset>(
      `SELECT id, symbol, name, type, description,
       created_at AS "createdAt", updated_at AS "updatedAt"
       FROM assets ${where}
       ORDER BY created_at DESC
       LIMIT $${params.length - 1}
       OFFSET $${params.length}`,
      params,
    );

    const total = Number(countResult.rows[0]!.total);

    return {
      data: result.rows,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Asset | null> {
    const result = await this.db.query<Asset>(
      `SELECT id, symbol, name, type, description,
       created_at AS "createdAt", updated_at AS "updatedAt"
       FROM assets WHERE id = $1`,
      [id],
    );

    return result.rows[0] ?? null;
  }

  async update(
    id: string,
    dto: UpdateAssetDto,
  ): Promise<Asset | null> {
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
    const result = await this.db.query('DELETE FROM assets WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }
}
