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
  OnModuleInit,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ImagesService } from './images.service';
import { CreateImageDto, UpdateImageDto } from './dto/image.dto';

@ApiTags('images')
@Controller('images')
export class ImagesController implements OnModuleInit {
  constructor(private readonly imagesService: ImagesService) {}

  async onModuleInit() {
    await this.imagesService.seedDefaults();
  }

  @Get()
  @ApiOperation({ summary: '获取可用镜像列表' })
  @ApiQuery({ name: 'enabled', required: false, type: Boolean })
  findAll(@Query('enabled') enabled?: string) {
    const flag = enabled === 'true' ? true : enabled === 'false' ? false : undefined;
    return this.imagesService.findAll(flag);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取镜像详情' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.imagesService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '注册新镜像' })
  create(@Body() dto: CreateImageDto) {
    return this.imagesService.create(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新镜像信息' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateImageDto,
  ) {
    return this.imagesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除镜像' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.imagesService.remove(id);
  }
}
