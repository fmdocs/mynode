import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { MonitorService } from './monitor.service';
import { MetricTarget } from './entities/metric.entity';

@ApiTags('monitor')
@Controller('monitor')
export class MonitorController {
  constructor(private readonly monitorService: MonitorService) {}

  @Get('dashboard')
  @ApiOperation({ summary: '获取仪表盘概览数据' })
  getDashboard() {
    return this.monitorService.getDashboard();
  }

  @Get('nodes/:id/metrics')
  @ApiOperation({ summary: '获取节点监控指标' })
  @ApiQuery({ name: 'since', required: false, description: 'ISO date string' })
  getNodeMetrics(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('since') since?: string,
  ) {
    return this.monitorService.getMetrics(
      MetricTarget.NODE,
      id,
      since ? new Date(since) : undefined,
    );
  }

  @Get('nodes/:id/latest')
  @ApiOperation({ summary: '获取节点最新指标' })
  getNodeLatest(@Param('id', ParseUUIDPipe) id: string) {
    return this.monitorService.getLatestMetric(MetricTarget.NODE, id);
  }

  @Get('vms/:id/metrics')
  @ApiOperation({ summary: '获取VM监控指标' })
  @ApiQuery({ name: 'since', required: false })
  getVmMetrics(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('since') since?: string,
  ) {
    return this.monitorService.getMetrics(
      MetricTarget.VM,
      id,
      since ? new Date(since) : undefined,
    );
  }

  @Get('vms/:id/latest')
  @ApiOperation({ summary: '获取VM最新指标' })
  getVmLatest(@Param('id', ParseUUIDPipe) id: string) {
    return this.monitorService.getLatestMetric(MetricTarget.VM, id);
  }
}
