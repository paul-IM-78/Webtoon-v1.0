import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { EpisodeAccessType } from '@prisma/client';

export class ArtistEpisodeImageDto {
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(700)
  url!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  storageKey?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20000)
  width?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50000)
  height?: number | null;
}

export class CreateArtistEpisodeDto {
  @IsInt()
  @Min(1)
  @Max(10000)
  episodeNumber!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @IsEnum(EpisodeAccessType)
  accessType!: EpisodeAccessType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10000)
  priceFiat?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000000)
  priceKtn?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imagePrefix?: string | null;

  @IsOptional()
  @IsString()
  publishedAt?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ArtistEpisodeImageDto)
  images?: ArtistEpisodeImageDto[];
}

export class UpdateArtistEpisodeDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  episodeNumber?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsEnum(EpisodeAccessType)
  accessType?: EpisodeAccessType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10000)
  priceFiat?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000000)
  priceKtn?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imagePrefix?: string | null;

  @IsOptional()
  @IsString()
  publishedAt?: string | null;

  @IsOptional()
  @IsBoolean()
  clearPublishedAt?: boolean;
}

export class ReplaceArtistEpisodeImagesDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ArtistEpisodeImageDto)
  images!: ArtistEpisodeImageDto[];
}

export class CreateEpisodeUploadIntentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  filename!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  contentType!: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50 * 1024 * 1024)
  size?: number;
}

export class RegisterEpisodeUploadedImageDto {
  @IsUrl({ require_protocol: true, require_tld: false })
  @MaxLength(700)
  url!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  storageKey!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  sortOrder?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20000)
  width?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50000)
  height?: number | null;
}

export class RequestPublicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ReviewPublicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
