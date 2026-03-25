import {
  IsString,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OsType } from '../entities/image.entity';

export class CreateImageDto {
  @ApiProperty({ example: 'ubuntu-22.04-server' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Ubuntu 22.04 LTS Server Cloud Image' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: '/var/lib/libvirt/images/ubuntu-22.04-server-cloudimg-amd64.qcow2',
    description: '镜像在计算节点上的绝对路径',
  })
  @IsString()
  filePath: string;

  @ApiPropertyOptional({ enum: OsType, default: OsType.LINUX })
  @IsEnum(OsType)
  @IsOptional()
  osType?: OsType;

  @ApiPropertyOptional({ example: 'Ubuntu' })
  @IsString()
  @IsOptional()
  osName?: string;

  @ApiPropertyOptional({ example: '22.04' })
  @IsString()
  @IsOptional()
  osVersion?: string;

  @ApiPropertyOptional({ example: 'x86_64' })
  @IsString()
  @IsOptional()
  arch?: string;

  @ApiPropertyOptional({ example: 'qcow2' })
  @IsString()
  @IsOptional()
  format?: string;

  @ApiPropertyOptional({ example: 10, description: '最小磁盘 (GB)' })
  @IsInt()
  @Min(1)
  @IsOptional()
  minDiskGb?: number;

  @ApiPropertyOptional({ example: 512, description: '最小内存 (MB)' })
  @IsInt()
  @Min(128)
  @IsOptional()
  minMemoryMb?: number;
}

export class UpdateImageDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  filePath?: string;

  @ApiPropertyOptional({ enum: OsType })
  @IsEnum(OsType)
  @IsOptional()
  osType?: OsType;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  osName?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  osVersion?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional()
  @IsInt()
  @Min(1)
  @IsOptional()
  minDiskGb?: number;

  @ApiPropertyOptional()
  @IsInt()
  @Min(128)
  @IsOptional()
  minMemoryMb?: number;
}
