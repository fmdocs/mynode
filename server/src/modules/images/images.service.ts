import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Image } from './entities/image.entity';
import { CreateImageDto, UpdateImageDto } from './dto/image.dto';

@Injectable()
export class ImagesService {
  constructor(
    @InjectRepository(Image)
    private imageRepo: Repository<Image>,
  ) {}

  async findAll(enabled?: boolean): Promise<Image[]> {
    const where = enabled !== undefined ? { enabled } : {};
    return this.imageRepo.find({ where, order: { osName: 'ASC', osVersion: 'DESC' } });
  }

  async findOne(id: string): Promise<Image> {
    const image = await this.imageRepo.findOne({ where: { id } });
    if (!image) throw new NotFoundException(`Image ${id} not found`);
    return image;
  }

  async create(dto: CreateImageDto): Promise<Image> {
    const image = this.imageRepo.create(dto);
    return this.imageRepo.save(image);
  }

  async update(id: string, dto: UpdateImageDto): Promise<Image> {
    await this.findOne(id);
    await this.imageRepo.update(id, dto);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.imageRepo.delete(id);
  }

  /** Seed default images if table is empty */
  async seedDefaults(): Promise<void> {
    const count = await this.imageRepo.count();
    if (count > 0) return;

    const defaults: Partial<Image>[] = [
      {
        name: 'ubuntu-22.04-server',
        description: 'Ubuntu 22.04 LTS Server Cloud Image',
        filePath: '/var/lib/libvirt/images/ubuntu-22.04-server-cloudimg-amd64.qcow2',
        osType: 'linux' as any,
        osName: 'Ubuntu',
        osVersion: '22.04',
        arch: 'x86_64',
        format: 'qcow2',
        minDiskGb: 10,
        minMemoryMb: 512,
      },
      {
        name: 'ubuntu-24.04-server',
        description: 'Ubuntu 24.04 LTS Server Cloud Image',
        filePath: '/var/lib/libvirt/images/ubuntu-24.04-server-cloudimg-amd64.qcow2',
        osType: 'linux' as any,
        osName: 'Ubuntu',
        osVersion: '24.04',
        arch: 'x86_64',
        format: 'qcow2',
        minDiskGb: 10,
        minMemoryMb: 512,
      },
      {
        name: 'centos-stream-9',
        description: 'CentOS Stream 9 Cloud Image',
        filePath: '/var/lib/libvirt/images/CentOS-Stream-GenericCloud-9-latest.x86_64.qcow2',
        osType: 'linux' as any,
        osName: 'CentOS',
        osVersion: 'Stream 9',
        arch: 'x86_64',
        format: 'qcow2',
        minDiskGb: 10,
        minMemoryMb: 512,
      },
      {
        name: 'debian-12',
        description: 'Debian 12 (Bookworm) Cloud Image',
        filePath: '/var/lib/libvirt/images/debian-12-generic-amd64.qcow2',
        osType: 'linux' as any,
        osName: 'Debian',
        osVersion: '12',
        arch: 'x86_64',
        format: 'qcow2',
        minDiskGb: 8,
        minMemoryMb: 512,
      },
    ];

    for (const img of defaults) {
      await this.imageRepo.save(this.imageRepo.create(img));
    }
  }
}
