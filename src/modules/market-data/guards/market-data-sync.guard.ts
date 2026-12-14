
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

@Injectable()
export class MarketDataSyncGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    const expectedKey = this.config.get<string>(
      'MARKET_DATA_SYNC_API_KEY',
    );

    const providedKey = request.headers['x-market-data-key'];

    console.log({
      keyExists: Boolean(expectedKey),
      keyLength: expectedKey?.length,
      providedKeyExists: typeof providedKey === 'string',
      providedKeyLength:
        typeof providedKey === 'string' ? providedKey.length : 0,
    });

    if (!expectedKey || typeof providedKey !== 'string') {
      throw new UnauthorizedException();
    }

    const expected = Buffer.from(expectedKey);
    const provided = Buffer.from(providedKey);

    if (
      expected.length !== provided.length ||
      !timingSafeEqual(expected, provided)
    ) {
      throw new UnauthorizedException();
    }

    return true;
  }
}
