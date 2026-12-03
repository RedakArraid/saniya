import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AccountService } from './account.service';
import {
  ChangePasswordDto,
  CreateAddressDto,
  DeleteAccountDto,
  UpdateAddressDto,
  UpdateProfileDto,
} from './dto/account.dto';

@Controller('me')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Get()
  getProfile(@CurrentUser() user: AuthUser) {
    return this.accountService.getProfile(user.id);
  }

  @Patch()
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.accountService.updateProfile(user.id, dto);
  }

  @Patch('password')
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.accountService.changePassword(user.id, dto);
  }

  @Get('export')
  exportData(@CurrentUser() user: AuthUser) {
    return this.accountService.exportData(user.id);
  }

  @Delete()
  deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeleteAccountDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.accountService.deleteAccount(user.id, dto, res);
  }

  @Get('addresses')
  listAddresses(@CurrentUser() user: AuthUser) {
    return this.accountService.listAddresses(user.id);
  }

  @Post('addresses')
  createAddress(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAddressDto,
  ) {
    return this.accountService.createAddress(user.id, dto);
  }

  @Patch('addresses/:id')
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.accountService.updateAddress(user.id, id, dto);
  }

  @Delete('addresses/:id')
  deleteAddress(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.accountService.deleteAddress(user.id, id);
  }

  @Patch('addresses/:id/default')
  setDefaultAddress(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.accountService.setDefaultAddress(user.id, id);
  }

  @Get('orders')
  listOrders(@CurrentUser() user: AuthUser) {
    return this.accountService.listOrders(user.id);
  }

  @Get('orders/:number')
  getOrder(@CurrentUser() user: AuthUser, @Param('number') number: string) {
    return this.accountService.getOrder(user.id, number);
  }

  @Post('orders/:number/cancel')
  @HttpCode(HttpStatus.OK)
  cancelOrder(@CurrentUser() user: AuthUser, @Param('number') number: string) {
    return this.accountService.cancelOrder(user.id, number);
  }

  @Get('orders/:number/invoice')
  async getOrderInvoice(
    @CurrentUser() user: AuthUser,
    @Param('number') number: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.accountService.getOrderInvoice(
      user.id,
      number,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.send(buffer);
  }
}
