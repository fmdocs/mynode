import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { NodesService } from './nodes.service';
import { CreateNodeDto, UpdateNodeDto } from './dto/node.dto';

@ApiTags('nodes')
@Controller('nodes')
export class NodesController {
  constructor(private readonly nodesService: NodesService) {}

  @Get('summary')
  @ApiOperation({ summary: '获取节点汇总统计' })
  getSummary() {
    return this.nodesService.getSummary();
  }

  @Get()
  @ApiOperation({ summary: '获取所有计算节点' })
  @ApiQuery({ name: 'zoneId', required: false })
  findAll(@Query('zoneId') zoneId?: string) {
    return this.nodesService.findAll(zoneId);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取节点详情' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.nodesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '注册新计算节点' })
  create(@Body() dto: CreateNodeDto) {
    return this.nodesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新节点信息' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNodeDto,
  ) {
    return this.nodesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除节点' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.nodesService.remove(id);
  }

  @Post(':id/probe')
  @ApiOperation({ summary: '探测节点硬件信息' })
  probe(@Param('id', ParseUUIDPipe) id: string) {
    return this.nodesService.probeNode(id);
  }

  @Post(':id/sync-vms')
  @ApiOperation({ summary: '同步节点上的VM列表' })
  syncVms(@Param('id', ParseUUIDPipe) id: string) {
    return this.nodesService.syncVms(id);
  }
}
