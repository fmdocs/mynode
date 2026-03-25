import {
  IsString,
  IsOptional,
  IsInt,
  IsIP,
  Min,
  Max,
  IsObject,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateNodeDto {
  @ApiProperty({ example: 'node-01' })
  @IsString()
  name: string;

  @ApiProperty({ example: '192.168.1.100' })
  @IsIP()
  ipAddress: string;

  @ApiPropertyOptional({ example: 22, default: 22 })
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  sshPort?: number;

  @ApiPropertyOptional({ example: 'qemu+ssh://root@192.168.1.100/system' })
  @IsString()
  @IsOptional()
  libvirtUri?: string;

  @ApiPropertyOptional({ description: '所属可用区ID' })
  @IsUUID()
  @IsOptional()
  zoneId?: string;

  @ApiPropertyOptional({ example: { role: 'compute', rack: 'A1' } })
  @IsObject()
  @IsOptional()
  labels?: Record<string, string>;
}

export class UpdateNodeDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsIP()
  @IsOptional()
  ipAddress?: string;

  @ApiPropertyOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  sshPort?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  libvirtUri?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  zoneId?: string;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  labels?: Record<string, string>;
}
