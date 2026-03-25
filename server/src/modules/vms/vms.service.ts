import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VirtualMachine, VmStatus } from './entities/vm.entity';
import { ComputeNode } from '../nodes/entities/node.entity';
import { CreateVmDto, UpdateVmDto } from './dto/vm.dto';
import { LibvirtService } from '../../common/services/libvirt.service';

@Injectable()
export class VmsService {
  private readonly logger = new Logger(VmsService.name);

  constructor(
    @InjectRepository(VirtualMachine)
    private vmRepo: Repository<VirtualMachine>,
    @InjectRepository(ComputeNode)
    private nodeRepo: Repository<ComputeNode>,
    private libvirtService: LibvirtService,
  ) {}

  async findAll(nodeId?: string): Promise<VirtualMachine[]> {
    const where = nodeId ? { nodeId } : {};
    return this.vmRepo.find({ where, relations: ['node'] });
  }

  async findOne(id: string): Promise<VirtualMachine> {
    const vm = await this.vmRepo.findOne({
      where: { id },
      relations: ['node'],
    });
    if (!vm) throw new NotFoundException(`VM ${id} not found`);
    return vm;
  }

  async create(dto: CreateVmDto): Promise<VirtualMachine> {
    const node = await this.nodeRepo.findOne({ where: { id: dto.nodeId } });
    if (!node) throw new NotFoundException(`Node ${dto.nodeId} not found`);

    // Create DB record first
    const vm = this.vmRepo.create({
      name: dto.name,
      nodeId: dto.nodeId,
      vcpuCount: dto.vcpuCount || 1,
      memoryMb: dto.memoryMb || 1024,
      diskGb: dto.diskGb || 20,
      osImage: dto.osImage,
      metadata: dto.metadata,
      status: VmStatus.CREATING,
      libvirtDomain: dto.name,
    });
    const saved = await this.vmRepo.save(vm);

    // Create VM on libvirt asynchronously
    this.createOnLibvirt(saved, node).catch((err) => {
      this.logger.error(`Failed to create VM on libvirt: ${err.message}`);
    });

    return saved;
  }

  private async createOnLibvirt(
    vm: VirtualMachine,
    node: ComputeNode,
  ): Promise<void> {
    try {
      const xml = this.libvirtService.generateDomainXml({
        name: vm.name,
        vcpus: vm.vcpuCount,
        memoryMb: vm.memoryMb,
        diskGb: vm.diskGb,
        osImage: vm.osImage || undefined,
      });

      const domainName = await this.libvirtService.createDomain(
        xml,
        node.libvirtUri,
      );

      // Get the UUID from libvirt
      const info = await this.libvirtService.getDomainInfo(
        domainName,
        node.libvirtUri,
      );

      await this.vmRepo.update(vm.id, {
        status: VmStatus.RUNNING,
        libvirtDomain: domainName,
        libvirtUuid: info.uuid,
      });

      this.logger.log(`VM ${vm.name} created and started on node ${node.name}`);
    } catch (error: any) {
      this.logger.error(`VM creation failed: ${error.message}`);
      await this.vmRepo.update(vm.id, { status: VmStatus.ERROR });
    }
  }

  async update(id: string, dto: UpdateVmDto): Promise<VirtualMachine> {
    await this.findOne(id);
    await this.vmRepo.update(id, dto as any);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const vm = await this.findOne(id);
    const node = await this.nodeRepo.findOne({ where: { id: vm.nodeId } });

    await this.vmRepo.update(id, { status: VmStatus.DELETING });

    if (node && vm.libvirtDomain) {
      try {
        // Force stop if running
        try {
          await this.libvirtService.destroyDomain(
            vm.libvirtDomain,
            node.libvirtUri,
          );
        } catch {
          // May already be stopped
        }
        await this.libvirtService.undefineDomain(
          vm.libvirtDomain,
          node.libvirtUri,
          true,
        );
      } catch (error: any) {
        this.logger.warn(
          `Failed to cleanup libvirt domain: ${error.message}`,
        );
      }
    }

    await this.vmRepo.delete(id);
  }

  async performAction(
    id: string,
    action: string,
  ): Promise<VirtualMachine> {
    const vm = await this.findOne(id);
    const node = await this.nodeRepo.findOne({ where: { id: vm.nodeId } });
    if (!node) throw new NotFoundException(`Node for VM not found`);
    if (!vm.libvirtDomain) {
      throw new BadRequestException('VM has no libvirt domain associated');
    }

    const uri = node.libvirtUri;

    switch (action) {
      case 'start':
        await this.libvirtService.startDomain(vm.libvirtDomain, uri);
        await this.vmRepo.update(id, { status: VmStatus.RUNNING });
        break;
      case 'stop':
        await this.libvirtService.shutdownDomain(vm.libvirtDomain, uri);
        await this.vmRepo.update(id, { status: VmStatus.STOPPED });
        break;
      case 'force-stop':
        await this.libvirtService.destroyDomain(vm.libvirtDomain, uri);
        await this.vmRepo.update(id, { status: VmStatus.STOPPED });
        break;
      case 'pause':
        await this.libvirtService.suspendDomain(vm.libvirtDomain, uri);
        await this.vmRepo.update(id, { status: VmStatus.PAUSED });
        break;
      case 'resume':
        await this.libvirtService.resumeDomain(vm.libvirtDomain, uri);
        await this.vmRepo.update(id, { status: VmStatus.RUNNING });
        break;
      case 'reboot':
        await this.libvirtService.destroyDomain(vm.libvirtDomain, uri);
        await this.libvirtService.startDomain(vm.libvirtDomain, uri);
        await this.vmRepo.update(id, { status: VmStatus.RUNNING });
        break;
      default:
        throw new BadRequestException(`Unknown action: ${action}`);
    }

    return this.findOne(id);
  }

  /** Get summary stats across all VMs */
  async getSummary(): Promise<{
    total: number;
    running: number;
    stopped: number;
    error: number;
    totalVcpus: number;
    totalMemoryMb: number;
  }> {
    const vms = await this.vmRepo.find();
    return {
      total: vms.length,
      running: vms.filter((v) => v.status === VmStatus.RUNNING).length,
      stopped: vms.filter((v) => v.status === VmStatus.STOPPED).length,
      error: vms.filter((v) => v.status === VmStatus.ERROR).length,
      totalVcpus: vms.reduce((s, v) => s + v.vcpuCount, 0),
      totalMemoryMb: vms.reduce((s, v) => s + v.memoryMb, 0),
    };
  }
}
