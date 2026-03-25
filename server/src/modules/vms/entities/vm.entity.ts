import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ComputeNode } from '../../nodes/entities/node.entity';

export enum VmStatus {
  CREATING = 'creating',
  RUNNING = 'running',
  STOPPED = 'stopped',
  PAUSED = 'paused',
  ERROR = 'error',
  DELETING = 'deleting',
}

@Entity('virtual_machines')
export class VirtualMachine {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ type: 'enum', enum: VmStatus, default: VmStatus.CREATING })
  status: VmStatus;

  // VM specs
  @Column({ name: 'vcpu_count', default: 1 })
  vcpuCount: number;

  @Column({ name: 'memory_mb', default: 1024 })
  memoryMb: number;

  @Column({ name: 'disk_gb', default: 20 })
  diskGb: number;

  @Column({ name: 'os_image', nullable: true })
  osImage: string;

  // Networking
  @Column({ name: 'ip_address', nullable: true })
  ipAddress: string;

  @Column({ name: 'mac_address', nullable: true })
  macAddress: string;

  // libvirt domain name (may differ from display name)
  @Column({ name: 'libvirt_domain', nullable: true })
  libvirtDomain: string;

  @Column({ name: 'libvirt_uuid', nullable: true })
  libvirtUuid: string;

  // Relations
  @ManyToOne(() => ComputeNode, (node) => node.vms, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'node_id' })
  node: ComputeNode;

  @Column({ name: 'node_id' })
  nodeId: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
