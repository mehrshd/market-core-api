// import {
//   IsEnum,
//   IsNotEmpty,
//   IsOptional,
//   IsString,
//   MaxLength,
//   Matches,
// } from 'class-validator';
// import { Transform } from 'class-transformer';
// import { AssetType } from '../asset.types.js';

// export class UpdateAssetDto {

//     @IsOptional()
//     @Transform(({value}) => 
//         typeof value === 'string' ? value.trim().toUpperCase() : value
//     )
//     @IsString()
//     @MaxLength(20)
//     @Matches(/^[A-Z0-9._-]+$/)
//     symbol?: string;

//     @IsOptional()
//     @IsString()
//     @MaxLength(100)
//     name?: string;

//     @IsOptional()
//     @IsEnum(AssetType)
//     type?: AssetType;

//     @IsOptional()
//     @IsString()
//     @MaxLength(500)
//     description?: string;
    
// }



import { PartialType } from '@nestjs/mapped-types';
import { CreateAssetDto } from './create-asset.dto.js';

export class UpdateAssetDto extends PartialType(CreateAssetDto) {}