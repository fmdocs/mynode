import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Metric } from './entities/metric.entity';
import { ComputeNode } from '../nodes/entities/node.entity';
import { VirtualMachine } from '../vms/entities/vm.entity';
import { MonitorService } from './monitor.service';
import { MonitorController } from './monitor.controller';
import { NodesModule } from '../nodes/nodes.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Metric, ComputeNode, VirtualMachine]),
    NodesModule,
  ],
  controllers: [MonitorController],
  providers: [MonitorService],
  exports: [MonitorService],
})
export class MonitorModule {}
