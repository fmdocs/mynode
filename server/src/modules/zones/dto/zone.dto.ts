import { IsString, IsOptional, IsBoolean, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateZoneDto {
  @ApiProperty({ example: 'cn-east-1a' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: '华东可用区A' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: '所属区域ID' })
  @IsUUID()
  regionId: string;
}

export class UpdateZoneDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;
}
