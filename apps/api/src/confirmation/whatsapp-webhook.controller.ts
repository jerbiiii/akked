import { Body, Controller, ForbiddenException, Get, HttpCode, Logger, Post, Query, Req, Res } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request, Response } from 'express';
import { Public } from '../auth/auth.guard';
import { env } from '../config';
import { ConfirmationService } from './confirmation.service';

/**
 * Webhook WhatsApp Cloud API.
 * À déclarer dans l'app Meta : URL = {PUBLIC_URL}/webhooks/whatsapp, champ « messages ».
 */
@Public()
@Controller('webhooks/whatsapp')
export class WhatsappWebhookController {
  private readonly logger = new Logger(WhatsappWebhookController.name);

  constructor(private readonly confirmation: ConfirmationService) {}

  /** Vérification initiale demandée par Meta. */
  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ) {
    if (mode === 'subscribe' && token && token === env.opt('WA_VERIFY_TOKEN')) return res.status(200).send(challenge);
    return res.sendStatus(403);
  }

  @Post()
  @HttpCode(200)
  async receive(@Req() req: RawBodyRequest<Request>, @Body() body: any) {
    this.checkSignature(req);

    for (const entry of body?.entry ?? []) {
      for (const change of entry?.changes ?? []) {
        const value = change?.value ?? {};
        for (const msg of value.messages ?? []) {
          await this.safely(() => this.confirmation.handleIncomingWhatsapp(msg));
        }
        for (const status of value.statuses ?? []) {
          await this.safely(() => this.confirmation.handleWhatsappStatus(status));
        }
      }
    }
    return 'ok';
  }

  /** Meta signe chaque requête avec le secret de l'app : sans WA_APP_SECRET, tout est refusé. */
  private checkSignature(req: RawBodyRequest<Request>) {
    const secret = env.opt('WA_APP_SECRET');
    if (!secret) throw new ForbiddenException('WA_APP_SECRET non configuré');
    const header = req.headers['x-hub-signature-256'];
    if (typeof header !== 'string' || !req.rawBody) throw new ForbiddenException('Signature manquante');
    const expected = `sha256=${createHmac('sha256', secret).update(req.rawBody).digest('hex')}`;
    const a = Buffer.from(header);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new ForbiddenException('Signature invalide');
  }

  /** Une erreur sur un message ne doit pas bloquer les autres (Meta renverrait tout). */
  private async safely(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (err) {
      this.logger.error((err as Error).message);
    }
  }
}
