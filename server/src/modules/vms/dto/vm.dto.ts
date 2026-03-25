import {
  IsString,
  IsOptional,
  IsInt,
  IsUUID,
  Min,
  Max,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVmDto {
  @ApiProperty({ example: 'web-server-01' })
  @IsString()
  name: string;

  @ApiProperty({ description: '目标计算节点ID' })
  @IsUUID()
  nodeId: string;

  @ApiPropertyOptional({ example: 2, default: 1 })
  @IsInt()
  @Min(1)
  @Max(128)
  @IsOptional()
  vcpuCount?: number;

  @ApiPropertyOptional({ example: 2048, default: 1024, description: '内存大小(MB)' })
  @IsInt()
  @Min(256)
  @IsOptional()
  memoryMb?: number;

  @ApiPropertyOptional({ example: 20, default: 20, description: '磁盘大小(GB)' })
  @IsInt()
  @Min(5)
  @IsOptional()
  diskGb?: number;

  @ApiPropertyOptional({
    example: '/var/lib/libvirt/images/ubuntu-22.04.qcow2',
    description: '操作系统镜像路径',
  })
  @IsString()
  @IsOptional()
  osImage?: string;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  metadata?: Record<string, unknown>;
}

export class UpdateVmDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  metadata?: Record<string, unknown>;
}

export class VmActionDto {
  @ApiProperty({
    enum: ['start', 'stop', 'force-stop', 'pause', 'resume', 'reboot'],
    example: 'start',
  })
  @IsString()
  action: 'start' | 'stop' | 'force-stop' | 'pause' | 'resume' | 'reboot';
}
