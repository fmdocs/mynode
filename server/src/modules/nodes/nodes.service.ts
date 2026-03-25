import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ComputeNode, NodeStatus } from './entities/node.entity';
import { CreateNodeDto, UpdateNodeDto } from './dto/node.dto';
import { LibvirtService } from '../../common/services/libvirt.service';

@Injectable()
export class NodesService {
  private readonly logger = new Logger(NodesService.name);

  constructor(
    @InjectRepository(ComputeNode)
    private nodeRepo: Repository<ComputeNode>,
    private libvirtService: LibvirtService,
  ) {}

  async findAll(zoneId?: string): Promise<ComputeNode[]> {
    const where = zoneId ? { zoneId } : {};
    return this.nodeRepo.find({ where, relations: ['zone', 'vms'] });
  }

  async findOne(id: string): Promise<ComputeNode> {
    const node = await this.nodeRepo.findOne({
      where: { id },
      relations: ['zone', 'vms'],
    });
    if (!node) throw new NotFoundException(`Node ${id} not found`);
    return node;
  }

  async create(dto: CreateNodeDto): Promise<ComputeNode> {
    const uri =
      dto.libvirtUri ||
      `qemu+ssh://root@${dto.ipAddress}:${dto.sshPort || 22}/system`;

    const node = this.nodeRepo.create({
      ...dto,
      libvirtUri: uri,
      status: NodeStatus.OFFLINE,
    });

    const saved = await this.nodeRepo.save(node);

    // Try to probe the node in background
    this.probeNode(saved.id).catch((err) =>
      this.logger.warn(`Failed to probe node ${saved.id}: ${err.message}`),
    );

    return saved;
  }

  async update(id: string, dto: UpdateNodeDto): Promise<ComputeNode> {
    await this.findOne(id);
    await this.nodeRepo.update(id, dto);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const node = await this.findOne(id);
    if (node.vms && node.vms.length > 0) {
      throw new Error('Cannot delete node with running VMs. Remove VMs first.');
    }
    await this.nodeRepo.delete(id);
  }

  /** Probe a node to update its hardware specs and status */
  async probeNode(id: string): Promise<ComputeNode> {
    const node = await this.findOne(id);
    const uri = node.libvirtUri;

    try {
      const connected = await this.libvirtService.checkConnection(uri);
      if (!connected) {
        await this.nodeRepo.update(id, { status: NodeStatus.OFFLINE });
        return this.findOne(id);
      }

      const info = await this.libvirtService.getNodeInfo(uri);
      await this.nodeRepo.update(id, {
        status: NodeStatus.ONLINE,
        cpuCores: info.cpuCores,
        cpuModel: info.cpuModel,
        memoryTotalMb: Math.round(info.memoryKb / 1024),
      });

      this.logger.log(`Node ${node.name} probed: ${info.cpuCores} cores, ${Math.round(info.memoryKb / 1024)}MB RAM`);
      return this.findOne(id);
    } catch (error: any) {
      this.logger.error(`Probe failed for node ${node.name}: ${error.message}`);
      await this.nodeRepo.update(id, { status: NodeStatus.ERROR });
      return this.findOne(id);
    }
  }

  /** Sync VMs from libvirt for a node */
  async syncVms(id: string): Promise<ComputeNode> {
    const node = await this.findOne(id);
    const domains = await this.libvirtService.listDomains(node.libvirtUri);
    this.logger.log(
      `Node ${node.name}: found ${domains.length} domains on libvirt`,
    );
    // The actual sync logic would reconcile DB records with libvirt state
    // For MVP, just return the node with its current VMs
    return node;
  }

  /** Get summary stats across all nodes */
  async getSummary(): Promise<{
    total: number;
    online: number;
    offline: number;
    error: number;
    totalCpuCores: number;
    totalMemoryMb: number;
  }> {
    const nodes = await this.nodeRepo.find();
    return {
      total: nodes.length,
      online: nodes.filter((n) => n.status === NodeStatus.ONLINE).length,
      offline: nodes.filter((n) => n.status === NodeStatus.OFFLINE).length,
      error: nodes.filter((n) => n.status === NodeStatus.ERROR).length,
      totalCpuCores: nodes.reduce((s, n) => s + n.cpuCores, 0),
      totalMemoryMb: nodes.reduce((s, n) => s + n.memoryTotalMb, 0),
    };
  }
}
