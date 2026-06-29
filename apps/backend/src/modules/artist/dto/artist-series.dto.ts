import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Language, UpdateDay } from '@prisma/client';

export class CreateArtistSeriesDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;

  @IsOptional()
  @IsString()
  artistGroupId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  shortDescription?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  coverImageUrl?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  bannerImageUrl?: string | null;

  @IsEnum(Language)
  originalLang!: Language;

  @IsOptional()
  @IsEnum(UpdateDay)
  updateDay?: UpdateDay | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  ageRating?: string | null;

  @IsOptional()
  @IsBoolean()
  isWaitFree?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  genres?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  seoTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  seoDescription?: string | null;
}

export class UpdateArtistSeriesDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  shortDescription?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  coverImageUrl?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  bannerImageUrl?: string | null;

  @IsOptional()
  @IsEnum(Language)
  originalLang?: Language;

  @IsOptional()
  @IsEnum(UpdateDay)
  updateDay?: UpdateDay | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  ageRating?: string | null;

  @IsOptional()
  @IsBoolean()
  isWaitFree?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  genres?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  seoTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  seoDescription?: string | null;
}
