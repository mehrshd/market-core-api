
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AssetsRepository } from './assets-repository/assets-repository.service.js';
import { Asset } from './asset.types.js';
import { CreateAssetDto } from './dto/create-asset.dto.js';
import { UpdateAssetDto } from './dto/update-asset.dto.js';
import { QueryAssetsDto } from './dto/query-assets.dto.js';

@Injectable()
export class AssetsService {
  constructor(
    private readonly assetsRepository: AssetsRepository,
  ) {}

  async create(dto: CreateAssetDto): Promise<Asset> {
    try {
      return await this.assetsRepository.create({
        symbol: dto.symbol.trim().toUpperCase(),
        name: dto.name.trim(),
        type: dto.type,
        description: dto.description?.trim(),
      });
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async findAll(query: QueryAssetsDto) {
    return this.assetsRepository.findAll(query);
  }

  async findOne(id: string): Promise<Asset> {
    const asset = await this.assetsRepository.findOne(id);

    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    return asset;
  }

  async update(id: string, dto: UpdateAssetDto): Promise<Asset> {
    await this.findOne(id);

    try {
      const updated = await this.assetsRepository.update(id, {
        ...dto,
        symbol: dto.symbol?.trim().toUpperCase(),
        name: dto.name?.trim(),
        description: dto.description?.trim(),
      });

      if (!updated) {
        throw new NotFoundException('Asset not found');
      }

      return updated;
    } catch (error) {
      this.handleDatabaseError(error);
    }
  }

  async remove(id: string): Promise<{ message: string }> {
    await this.findOne(id);
    await this.assetsRepository.remove(id);

    return { message: 'Asset deleted successfully' };
  }

  private handleDatabaseError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      throw new ConflictException('Asset symbol already exists');
    }

    throw error;
  }
}
