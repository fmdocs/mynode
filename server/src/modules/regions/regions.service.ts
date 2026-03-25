import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Region } from './entities/region.entity';
import { CreateRegionDto, UpdateRegionDto } from './dto/region.dto';

@Injectable()
export class RegionsService {
  constructor(
    @InjectRepository(Region)
    private regionRepo: Repository<Region>,
  ) {}

  async findAll(): Promise<Region[]> {
    return this.regionRepo.find({ relations: ['zones'] });
  }

  async findOne(id: string): Promise<Region> {
    const region = await this.regionRepo.findOne({
      where: { id },
      relations: ['zones'],
    });
    if (!region) throw new NotFoundException(`Region ${id} not found`);
    return region;
  }

  async create(dto: CreateRegionDto): Promise<Region> {
    const region = this.regionRepo.create(dto);
    return this.regionRepo.save(region);
  }

  async update(id: string, dto: UpdateRegionDto): Promise<Region> {
    await this.findOne(id);
    await this.regionRepo.update(id, dto);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    await this.regionRepo.delete(id);
  }
}
