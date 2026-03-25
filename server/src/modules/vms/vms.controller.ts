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
import { VmsService } from './vms.service';
import { CreateVmDto, UpdateVmDto, VmActionDto } from './dto/vm.dto';

@ApiTags('vms')
@Controller('vms')
export class VmsController {
  constructor(private readonly vmsService: VmsService) {}

  @Get('summary')
  @ApiOperation({ summary: '获取VM汇总统计' })
  getSummary() {
    return this.vmsService.getSummary();
  }

  @Get()
  @ApiOperation({ summary: '获取所有虚拟机' })
  @ApiQuery({ name: 'nodeId', required: false })
  findAll(@Query('nodeId') nodeId?: string) {
    return this.vmsService.findAll(nodeId);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取虚拟机详情' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.vmsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '创建虚拟机' })
  create(@Body() dto: CreateVmDto) {
    return this.vmsService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新虚拟机信息' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVmDto,
  ) {
    return this.vmsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除虚拟机' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.vmsService.remove(id);
  }

  @Post(':id/action')
  @ApiOperation({ summary: '执行VM操作（启动/停止/暂停/恢复/重启）' })
  action(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VmActionDto,
  ) {
    return this.vmsService.performAction(id, dto.action);
  }
}
