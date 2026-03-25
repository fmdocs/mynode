import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VirtualMachine } from './entities/vm.entity';
import { ComputeNode } from '../nodes/entities/node.entity';
import { VmsService } from './vms.service';
import { VmsController } from './vms.controller';
import { NodesModule } from '../nodes/nodes.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([VirtualMachine, ComputeNode]),
    NodesModule,
  ],
  controllers: [VmsController],
  providers: [VmsService],
  exports: [VmsService],
})
export class VmsModule {}
