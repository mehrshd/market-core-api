import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { Asset, AssetType } from './asset.types.js';
import { CreateAssetDto } from './dto/create-asset.dto.js';
import { UpdateAssetDto } from './dto/update-asset.dto.js';
import { QueryAssetsDto } from './dto/query-assets.dto.js';

@Injectable()
export class AssetsService {
  private readonly assets = new Map<string, Asset>();

  create(dto: CreateAssetDto): Asset {
    const symbol = dto.symbol.trim().toUpperCase();

    this.ensureUniqueSymbol(symbol);

    const now = new Date();

    const asset: Asset = {
      id: randomUUID(),
      symbol,
      name: dto.name.trim(),
      type: dto.type,
      description: dto.description?.trim(),
      createdAt: now,
      updatedAt: now,
    };

    this.assets.set(asset.id, asset);

    return asset;
  }

  findAll(query: QueryAssetsDto) {
    const { type, search, page = 1, limit = 20 } = query;

    const filtered = [...this.assets.values()].filter((asset) => {
      const matchesType = !type || asset.type === type;

      const matchesSearch =
        !search ||
        `${asset.name} ${asset.symbol}`
          .toLowerCase()
          .includes(search.toLowerCase());

      return matchesType && matchesSearch;
    });

    const total = filtered.length;
    const start = (page - 1) * limit;

    return {
      data: filtered.slice(start, start + limit),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  findOne(id: string): Asset {
    const asset = this.assets.get(id);

    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    return asset;
  }

  update(id: string, dto: UpdateAssetDto): Asset {
    const asset = this.findOne(id);

    if (dto.symbol) {
      this.ensureUniqueSymbol(dto.symbol, id);
    }

    const updated: Asset = {
      ...asset,
      ...dto,
      symbol: dto.symbol?.trim().toUpperCase() ?? asset.symbol,
      name: dto.name?.trim() ?? asset.name,
      description: dto.description?.trim() ?? asset.description,
      updatedAt: new Date(),
    };

    this.assets.set(id, updated);

    return updated;
  }

  remove(id: string): { message: string } {
    this.findOne(id);
    this.assets.delete(id);

    return { message: 'Asset deleted successfully' };
  }

  private ensureUniqueSymbol(symbol: string, excludeId?: string): void {
    const exists = [...this.assets.values()].some(
      (asset) =>
        asset.symbol === symbol && asset.id !== excludeId,
    );

    if (exists) {
      throw new ConflictException('Asset symbol already exists');
    }
  }
}