import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CreateOrderDto, TrackOrderDto } from './dto/orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  createOrder(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: CreateOrderDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.ordersService.createOrder(req, res, dto, user);
  }

  @Post('track')
  @HttpCode(HttpStatus.OK)
  trackOrder(@Body() dto: TrackOrderDto) {
    return this.ordersService.trackOrder(dto);
  }

  @Get(':number')
  @UseGuards(OptionalJwtAuthGuard)
  getOrder(
    @Param('number') number: string,
    @Query('token') token?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.ordersService.getOrder(number, token, user);
  }

  @Get(':number/invoice')
  @UseGuards(OptionalJwtAuthGuard)
  async getInvoice(
    @Param('number') number: string,
    @Query('token') token: string | undefined,
    @CurrentUser() user: AuthUser | undefined,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.ordersService.getOrderInvoicePdf(
      number,
      token,
      user,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.send(buffer);
  }
}
