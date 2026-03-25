import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum OsType {
  LINUX = 'linux',
  WINDOWS = 'windows',
  OTHER = 'other',
}

@Entity('images')
export class Image {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column({ name: 'file_path' })
  filePath: string;

  @Column({ name: 'os_type', type: 'enum', enum: OsType, default: OsType.LINUX })
  osType: OsType;

  @Column({ name: 'os_name', nullable: true })
  osName: string;

  @Column({ name: 'os_version', nullable: true })
  osVersion: string;

  @Column({ nullable: true })
  arch: string;

  @Column({ name: 'size_bytes', type: 'bigint', nullable: true })
  sizeBytes: number;

  @Column({ default: 'qcow2' })
  format: string;

  @Column({ name: 'min_disk_gb', default: 10 })
  minDiskGb: number;

  @Column({ name: 'min_memory_mb', default: 512 })
  minMemoryMb: number;

  @Column({ default: true })
  enabled: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
