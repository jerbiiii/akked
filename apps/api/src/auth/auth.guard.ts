import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service';

const IS_PUBLIC = 'isPublic';

/** Route accessible sans connexion. À réserver à /health, /auth et aux webhooks signés. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Appliqué à toutes les routes : fermé par défaut. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const header = context.switchToHttp().getRequest<Request>().headers.authorization ?? '';
    if (header.startsWith('Bearer ') && this.auth.verify(header.slice(7))) return true;
    throw new UnauthorizedException('Connexion requise');
  }
}
