import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { env } from '../config';

/**
 * Vérifie X-Twilio-Signature : HMAC-SHA1 (jeton Twilio) de l'URL suivie des paramètres triés.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
@Injectable()
export class TwilioSignatureGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const secret = env.opt('TWILIO_AUTH_TOKEN');
    const header = req.headers['x-twilio-signature'];
    if (!secret || typeof header !== 'string') throw new ForbiddenException('Signature Twilio manquante');

    const params = (req.body ?? {}) as Record<string, string>;
    const data = Object.keys(params)
      .sort()
      .reduce((acc, key) => acc + key + params[key], `${env.get('PUBLIC_URL')}${req.originalUrl}`);
    const expected = Buffer.from(createHmac('sha1', secret).update(data).digest('base64'));
    const received = Buffer.from(header);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      throw new ForbiddenException('Signature Twilio invalide');
    }
    return true;
  }
}
