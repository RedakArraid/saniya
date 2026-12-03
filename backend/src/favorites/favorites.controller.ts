import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MergeFavoritesDto } from './dto/favorites.dto';
import { FavoritesService } from './favorites.service';

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.favoritesService.list(user.id);
  }

  @Post('merge')
  @HttpCode(HttpStatus.OK)
  merge(@CurrentUser() user: AuthUser, @Body() dto: MergeFavoritesDto) {
    return this.favoritesService.merge(user.id, dto.productIds);
  }

  @Post(':productId')
  @HttpCode(HttpStatus.OK)
  add(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
  ) {
    return this.favoritesService.add(user.id, productId);
  }

  @Delete(':productId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
  ) {
    return this.favoritesService.remove(user.id, productId);
  }
}
