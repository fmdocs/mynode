import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComputeNode } from './entities/node.entity';
import { NodesService } from './nodes.service';
import { NodesController } from './nodes.controller';
import { LibvirtService } from '../../common/services/libvirt.service';

@Module({
  imports: [TypeOrmModule.forFeature([ComputeNode])],
  controllers: [NodesController],
  providers: [NodesService, LibvirtService],
  exports: [NodesService, LibvirtService],
})
export class NodesModule {}
