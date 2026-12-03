import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { CartModule } from '../cart/cart.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { FacebookAuthGuard, GoogleAuthGuard } from './guards/oauth.guards';
import { FacebookStrategy } from './strategies/facebook.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}),
    CartModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    GoogleAuthGuard,
    FacebookAuthGuard,
    {
      provide: 'GOOGLE_STRATEGY',
      inject: [ConfigService, AuthService],
      useFactory: (config: ConfigService, authService: AuthService) => {
        const clientId = config.get<string>('GOOGLE_CLIENT_ID');
        const clientSecret = config.get<string>('GOOGLE_CLIENT_SECRET');
        if (!clientId || !clientSecret) {
          return null;
        }
        return new GoogleStrategy(config, authService);
      },
    },
    {
      provide: 'FACEBOOK_STRATEGY',
      inject: [ConfigService, AuthService],
      useFactory: (config: ConfigService, authService: AuthService) => {
        const appId = config.get<string>('FACEBOOK_APP_ID');
        const appSecret = config.get<string>('FACEBOOK_APP_SECRET');
        if (!appId || !appSecret) {
          return null;
        }
        return new FacebookStrategy(config, authService);
      },
    },
  ],
  exports: [AuthService],
})
export class AuthModule {}
