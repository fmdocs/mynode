import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum MetricTarget {
  NODE = 'node',
  VM = 'vm',
}

@Entity('metrics')
@Index(['targetType', 'targetId', 'timestamp'])
export class Metric {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'target_type', type: 'enum', enum: MetricTarget })
  targetType: MetricTarget;

  @Column({ name: 'target_id' })
  targetId: string;

  @Column({ name: 'cpu_usage_percent', type: 'real', nullable: true })
  cpuUsagePercent: number;

  @Column({ name: 'memory_used_mb', type: 'real', nullable: true })
  memoryUsedMb: number;

  @Column({ name: 'memory_total_mb', type: 'real', nullable: true })
  memoryTotalMb: number;

  @Column({ name: 'disk_used_gb', type: 'real', nullable: true })
  diskUsedGb: number;

  @Column({ name: 'disk_total_gb', type: 'real', nullable: true })
  diskTotalGb: number;

  @Column({ name: 'network_rx_bytes', type: 'bigint', nullable: true })
  networkRxBytes: number;

  @Column({ name: 'network_tx_bytes', type: 'bigint', nullable: true })
  networkTxBytes: number;

  @Column({ type: 'timestamp' })
  timestamp: Date;

  @CreateDateColumn()
  createdAt: Date;
}
