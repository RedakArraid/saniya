import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-facebook';
import { AuthService } from '../auth.service';

export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  constructor(
    config: ConfigService,
    private readonly authService: AuthService,
  ) {
    const appUrl = config.get<string>('APP_URL') || 'http://localhost:8088';
    super({
      clientID: config.get<string>('FACEBOOK_APP_ID')!,
      clientSecret: config.get<string>('FACEBOOK_APP_SECRET')!,
      callbackURL: `${appUrl}/api/auth/facebook/callback`,
      scope: ['email'],
      profileFields: ['id', 'emails', 'name'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: (err: any, user?: any) => void,
  ) {
    try {
      const email = profile.emails?.[0]?.value;
      const firstName = profile.name?.givenName || 'Client';
      const lastName = profile.name?.familyName || 'Saniya';
      const user = await this.authService.findOrCreateOAuthUser({
        provider: 'facebook',
        providerId: profile.id,
        email,
        firstName,
        lastName,
      });
      done(null, user);
    } catch (err) {
      done(err as Error, false);
    }
  }
}
