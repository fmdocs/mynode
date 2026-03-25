import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Zone } from '../../zones/entities/zone.entity';
import { VirtualMachine } from '../../vms/entities/vm.entity';

export enum NodeStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  MAINTENANCE = 'maintenance',
  ERROR = 'error',
}

@Entity('compute_nodes')
export class ComputeNode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ name: 'ip_address' })
  ipAddress: string;

  @Column({ name: 'ssh_port', default: 22 })
  sshPort: number;

  @Column({ name: 'libvirt_uri', nullable: true })
  libvirtUri: string;

  @Column({ type: 'enum', enum: NodeStatus, default: NodeStatus.OFFLINE })
  status: NodeStatus;

  // Hardware specs
  @Column({ name: 'cpu_cores', default: 0 })
  cpuCores: number;

  @Column({ name: 'cpu_model', nullable: true })
  cpuModel: string;

  @Column({ name: 'memory_total_mb', default: 0 })
  memoryTotalMb: number;

  @Column({ name: 'disk_total_gb', default: 0 })
  diskTotalGb: number;

  @Column({ nullable: true })
  os: string;

  @Column({ name: 'kernel_version', nullable: true })
  kernelVersion: string;

  // Relations
  @ManyToOne(() => Zone, (zone) => zone.nodes, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'zone_id' })
  zone: Zone;

  @Column({ name: 'zone_id', nullable: true })
  zoneId: string;

  @OneToMany(() => VirtualMachine, (vm) => vm.node)
  vms: VirtualMachine[];

  @Column({ type: 'jsonb', nullable: true })
  labels: Record<string, string>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
