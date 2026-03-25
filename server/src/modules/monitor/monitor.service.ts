import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Metric, MetricTarget } from './entities/metric.entity';
import { ComputeNode, NodeStatus } from '../nodes/entities/node.entity';
import { VirtualMachine, VmStatus } from '../vms/entities/vm.entity';
import { LibvirtService } from '../../common/services/libvirt.service';

@Injectable()
export class MonitorService {
  private readonly logger = new Logger(MonitorService.name);

  constructor(
    @InjectRepository(Metric)
    private metricRepo: Repository<Metric>,
    @InjectRepository(ComputeNode)
    private nodeRepo: Repository<ComputeNode>,
    @InjectRepository(VirtualMachine)
    private vmRepo: Repository<VirtualMachine>,
    private libvirtService: LibvirtService,
  ) {}

  /** Collect metrics every 30 seconds */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async collectMetrics(): Promise<void> {
    this.logger.debug('Collecting metrics...');

    const nodes = await this.nodeRepo.find({
      where: { status: NodeStatus.ONLINE },
    });

    for (const node of nodes) {
      await this.collectNodeMetrics(node);
      await this.collectVmMetrics(node);
    }
  }

  private async collectNodeMetrics(node: ComputeNode): Promise<void> {
    try {
      const info = await this.libvirtService.getNodeInfo(node.libvirtUri);
      // For node-level CPU usage, we'd need to SSH and parse /proc/stat
      // For MVP, record memory from libvirt nodeinfo
      const metric = this.metricRepo.create({
        targetType: MetricTarget.NODE,
        targetId: node.id,
        memoryTotalMb: Math.round(info.memoryKb / 1024),
        cpuUsagePercent: 0, // TODO: implement via SSH
        timestamp: new Date(),
      });
      await this.metricRepo.save(metric);
    } catch (error: any) {
      this.logger.warn(
        `Failed to collect node metrics for ${node.name}: ${error.message}`,
      );
    }
  }

  private async collectVmMetrics(node: ComputeNode): Promise<void> {
    const vms = await this.vmRepo.find({
      where: { nodeId: node.id, status: VmStatus.RUNNING },
    });

    for (const vm of vms) {
      if (!vm.libvirtDomain) continue;
      try {
        const stats = await this.libvirtService.getDomainStats(
          vm.libvirtDomain,
          node.libvirtUri,
        );
        const metric = this.metricRepo.create({
          targetType: MetricTarget.VM,
          targetId: vm.id,
          cpuUsagePercent: stats.cpuUsagePercent,
          memoryUsedMb: Math.round(stats.memoryUsedKb / 1024),
          memoryTotalMb: Math.round(stats.memoryTotalKb / 1024),
          networkRxBytes: stats.networkRxBytes,
          networkTxBytes: stats.networkTxBytes,
          timestamp: new Date(),
        });
        await this.metricRepo.save(metric);
      } catch (error: any) {
        this.logger.warn(
          `Failed to collect VM metrics for ${vm.name}: ${error.message}`,
        );
      }
    }
  }

  /** Get metrics for a target within a time range */
  async getMetrics(
    targetType: MetricTarget,
    targetId: string,
    since?: Date,
  ): Promise<Metric[]> {
    const where: any = { targetType, targetId };
    if (since) {
      where.timestamp = MoreThan(since);
    }
    return this.metricRepo.find({
      where,
      order: { timestamp: 'ASC' },
      take: 500,
    });
  }

  /** Get latest metric for a target */
  async getLatestMetric(
    targetType: MetricTarget,
    targetId: string,
  ): Promise<Metric | null> {
    return this.metricRepo.findOne({
      where: { targetType, targetId },
      order: { timestamp: 'DESC' },
    });
  }

  /** Cleanup old metrics (keep last 7 days) */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanupOldMetrics(): Promise<void> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);

    const result = await this.metricRepo
      .createQueryBuilder()
      .delete()
      .where('timestamp < :cutoff', { cutoff })
      .execute();

    this.logger.log(`Cleaned up ${result.affected} old metric records`);
  }

  /** Get dashboard overview */
  async getDashboard(): Promise<{
    nodes: { total: number; online: number; offline: number };
    vms: { total: number; running: number; stopped: number };
    resources: {
      totalCpuCores: number;
      totalMemoryMb: number;
      allocatedVcpus: number;
      allocatedMemoryMb: number;
    };
  }> {
    const nodes = await this.nodeRepo.find();
    const vms = await this.vmRepo.find();

    return {
      nodes: {
        total: nodes.length,
        online: nodes.filter((n) => n.status === NodeStatus.ONLINE).length,
        offline: nodes.filter(
          (n) =>
            n.status === NodeStatus.OFFLINE ||
            n.status === NodeStatus.ERROR,
        ).length,
      },
      vms: {
        total: vms.length,
        running: vms.filter((v) => v.status === VmStatus.RUNNING).length,
        stopped: vms.filter((v) => v.status === VmStatus.STOPPED).length,
      },
      resources: {
        totalCpuCores: nodes.reduce((s, n) => s + n.cpuCores, 0),
        totalMemoryMb: nodes.reduce((s, n) => s + n.memoryTotalMb, 0),
        allocatedVcpus: vms.reduce((s, v) => s + v.vcpuCount, 0),
        allocatedMemoryMb: vms.reduce((s, v) => s + v.memoryMb, 0),
      },
    };
  }
}
