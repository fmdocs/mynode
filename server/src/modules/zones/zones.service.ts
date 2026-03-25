import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Zone } from './entities/zone.entity';
import { CreateZoneDto, UpdateZoneDto } from './dto/zone.dto';

@Injectable()
export class ZonesService {
  constructor(
    @InjectRepository(Zone)
    private zoneRepo: Repository<Zone>,
  ) {}

  async findAll(regionId?: string): Promise<Zone[]> {
    const where = regionId ? { regionId } : {};
    return this.zoneRepo.find({ where, relations: ['region', 'nodes'] });
  }

  async findOne(id: string): Promise<Zone> {
    const zone = await this.zoneRepo.findOne({
      where: { id },
      relations: ['region', 'nodes'],
    });
    if (!zone) throw new NotFoundException(`Zone ${id} not found`);
    return zone;
  }

  async create(dto: CreateZoneDto): Promise<Zone> {
    const zone = this.zoneRepo.create(dto);
    return this.zoneRepo.save(zone);
  }

  async update(id: string, dto: UpdateZoneDto): Promise<Zone> {
    await this.findOne(id);
    await this.zoneRepo.update(id, dto);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.zoneRepo.delete(id);
  }
}
