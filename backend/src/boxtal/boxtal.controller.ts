import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RawBodyRequest } from '@nestjs/common/interfaces';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BoxtalService } from './boxtal.service';
import { CreateBoxtalShipmentDto } from './dto/boxtal.dto';

@Controller()
export class BoxtalController {
  constructor(private readonly boxtalService: BoxtalService) {}

  @Get('admin/boxtal/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getStatus() {
    return this.boxtalService.getStatus();
  }

  @Post('admin/orders/:number/boxtal/shipment')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  createShipment(
    @Param('number') number: string,
    @Body() dto: CreateBoxtalShipmentDto,
  ) {
    return this.boxtalService.createShipmentForOrder(number, dto);
  }

  @Post('admin/orders/:number/boxtal/sync')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  syncShipment(@Param('number') number: string) {
    return this.boxtalService.syncOrderFromBoxtal(number);
  }

  @Get('admin/orders/:number/boxtal/label')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getLabel(@Param('number') number: string) {
    return this.boxtalService.getLabelForOrder(number);
  }

  @Post('boxtal/webhook')
  @HttpCode(HttpStatus.OK)
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-bxt-signature') signature?: string,
  ) {
    return this.boxtalService.handleWebhook(req, signature);
  }
}
