import { Body, Controller, Header, HttpCode, Logger, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '../auth/auth.guard';
import { TwilioSignatureGuard } from '../auth/twilio-signature.guard';
import { env } from '../config';
import { TwilioService } from '../integrations/twilio.service';
import { ConfirmationService } from './confirmation.service';

/** Fichiers à enregistrer par l'équipe dans le dossier /audio (voir audio/README.md). */
const AUDIO = {
  annonce: 'annonce.mp3',
  confirme: 'merci_confirme.mp3',
  annule: 'annule.mp3',
  adresse: 'adresse.mp3',
  adresseRecue: 'merci_adresse.mp3',
  pasCompris: 'pas_compris.mp3',
  auRevoir: 'au_revoir.mp3',
};

const MAX_ATTEMPTS = 2;

/**
 * Script de l'appel vocal, piloté par Twilio (TwiML).
 * Dialogue guidé : annonce → touche (1/2/3) OU réponse vocale de 4 s → intention.
 * Chaque requête doit porter une signature Twilio valide.
 */
@Public()
@UseGuards(TwilioSignatureGuard)
@Controller('voice')
export class VoiceWebhookController {
  private readonly logger = new Logger(VoiceWebhookController.name);

  constructor(
    private readonly confirmation: ConfirmationService,
    private readonly twilio: TwilioService,
  ) {}

  private url(path: string) {
    return `${env.get('PUBLIC_URL')}/voice/${path}`;
  }

  private play(file: string) {
    return `<Play>${env.get('PUBLIC_URL')}/audio/${file}</Play>`;
  }

  private twiml(inner: string) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`;
  }

  private end(file: string) {
    return this.twiml(`${this.play(file)}<Hangup/>`);
  }

  private askAddress(orderId: string) {
    return this.twiml(
      `${this.play(AUDIO.adresse)}` +
        `<Record maxLength="12" timeout="3" playBeep="true" trim="trim-silence" action="${this.url(`address/${orderId}`)}"/>` +
        `${this.play(AUDIO.auRevoir)}<Hangup/>`,
    );
  }

  /** Début de l'appel (et nouvelle tentative). */
  @Post('twiml/:orderId')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  start(@Param('orderId') orderId: string, @Query('attempt') attemptParam?: string) {
    const attempt = Number(attemptParam ?? 1);
    return this.twiml(
      `<Gather input="dtmf" numDigits="1" timeout="3" action="${this.url(`digits/${orderId}`)}">${this.play(AUDIO.annonce)}</Gather>` +
        `<Record maxLength="4" timeout="3" playBeep="false" trim="trim-silence" action="${this.url(`recorded/${orderId}?attempt=${attempt}`)}"/>` +
        `<Redirect>${this.url(`noinput/${orderId}?attempt=${attempt}`)}</Redirect>`,
    );
  }

  /** Le client a appuyé sur une touche. */
  @Post('digits/:orderId')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async digits(@Param('orderId') orderId: string, @Body() body: Record<string, string>) {
    const digit = body.Digits;
    if (digit === '1') {
      await this.confirmation.applyIntent(orderId, 'confirm');
      return this.end(AUDIO.confirme);
    }
    if (digit === '2') {
      await this.confirmation.applyIntent(orderId, 'cancel');
      return this.end(AUDIO.annule);
    }
    if (digit === '3') {
      await this.confirmation.applyIntent(orderId, 'change_address');
      return this.askAddress(orderId);
    }
    return this.twiml(`${this.play(AUDIO.pasCompris)}<Redirect>${this.url(`twiml/${orderId}?attempt=${MAX_ATTEMPTS}`)}</Redirect>`);
  }

  /** Le client a répondu à voix haute. */
  @Post('recorded/:orderId')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async recorded(
    @Param('orderId') orderId: string,
    @Query('attempt') attemptParam: string,
    @Body() body: Record<string, string>,
  ) {
    const attempt = Number(attemptParam ?? 1);
    try {
      if (!body.RecordingUrl || Number(body.RecordingDuration ?? 0) === 0) return this.noInput(orderId, attempt);
      const audio = await this.twilio.downloadRecording(body.RecordingUrl);
      const { intent } = await this.confirmation.understandCallRecording(orderId, body.CallSid, audio);
      if (intent === 'confirm') return this.end(AUDIO.confirme);
      if (intent === 'cancel') return this.end(AUDIO.annule);
      if (intent === 'change_address') return this.askAddress(orderId);
      return this.noInput(orderId, attempt);
    } catch (err) {
      this.logger.error(`Compréhension de l'appel échouée : ${(err as Error).message}`);
      return this.noInput(orderId, attempt);
    }
  }

  /** Silence ou réponse incomprise : on répète une fois, puis on raccroche. */
  @Post('noinput/:orderId')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async noInputRoute(@Param('orderId') orderId: string, @Query('attempt') attemptParam: string) {
    return this.noInput(orderId, Number(attemptParam ?? 1));
  }

  private async noInput(orderId: string, attempt: number) {
    if (attempt < MAX_ATTEMPTS) {
      return this.twiml(`${this.play(AUDIO.pasCompris)}<Redirect>${this.url(`twiml/${orderId}?attempt=${attempt + 1}`)}</Redirect>`);
    }
    await this.confirmation.markNoAnswer(orderId);
    return this.end(AUDIO.auRevoir);
  }

  /** Nouvelle adresse dictée. */
  @Post('address/:orderId')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  async address(@Param('orderId') orderId: string, @Body() body: Record<string, string>) {
    try {
      if (body.RecordingUrl) {
        const audio = await this.twilio.downloadRecording(body.RecordingUrl);
        await this.confirmation.saveDictatedAddress(orderId, audio);
      }
    } catch (err) {
      this.logger.error(`Adresse dictée non traitée : ${(err as Error).message}`);
    }
    return this.end(AUDIO.adresseRecue);
  }

  /** Statut final de l'appel (terminé, pas de réponse, occupé…). */
  @Post('status/:orderId')
  @HttpCode(204)
  async status(@Param('orderId') orderId: string, @Body() body: Record<string, string>) {
    const duration = body.CallDuration ? Number(body.CallDuration) : undefined;
    await this.confirmation.updateCallStatus(orderId, body.CallSid, body.CallStatus, duration);
  }
}
