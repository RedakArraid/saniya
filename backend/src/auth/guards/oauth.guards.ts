import {
  ExecutionContext,
  Injectable,
  NotImplementedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const id = this.config.get<string>('GOOGLE_CLIENT_ID');
    const secret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    if (!id || !secret) {
      throw new NotImplementedException(
        'La connexion Google OAuth n\'est pas configurée.',
      );
    }
    return super.canActivate(context);
  }
}

@Injectable()
export class FacebookAuthGuard extends AuthGuard('facebook') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const id = this.config.get<string>('FACEBOOK_APP_ID');
    const secret = this.config.get<string>('FACEBOOK_APP_SECRET');
    if (!id || !secret) {
      throw new NotImplementedException(
        'La connexion Facebook OAuth n\'est pas configurée.',
      );
    }
    return super.canActivate(context);
  }
}
