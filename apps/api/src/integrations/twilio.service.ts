import { Injectable, Logger } from '@nestjs/common';
import { env } from '../config';

/**
 * Appels sortants via l'API REST Twilio (sans SDK).
 * Compte d'essai : appels uniquement vers des numéros vérifiés.
 */
@Injectable()
export class TwilioService {
  private readonly logger = new Logger(TwilioService.name);

  isConfigured(): boolean {
    return Boolean(env.opt('TWILIO_ACCOUNT_SID') && env.opt('TWILIO_AUTH_TOKEN') && env.opt('TWILIO_FROM_NUMBER'));
  }

  private get basicAuth() {
    const token = Buffer.from(`${env.get('TWILIO_ACCOUNT_SID')}:${env.get('TWILIO_AUTH_TOKEN')}`).toString('base64');
    return { Authorization: `Basic ${token}` };
  }

  /** Lance l'appel ; Twilio viendra chercher le script (TwiML) sur /voice/twiml/:orderId. */
  async callOrder(orderId: string, to: string): Promise<string> {
    const sid = env.get('TWILIO_ACCOUNT_SID');
    const publicUrl = env.get('PUBLIC_URL');
    const body = new URLSearchParams({
      To: `+${to}`,
      From: env.get('TWILIO_FROM_NUMBER'),
      Url: `${publicUrl}/voice/twiml/${orderId}`,
      StatusCallback: `${publicUrl}/voice/status/${orderId}`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
      method: 'POST',
      headers: { ...this.basicAuth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      this.logger.error(`Erreur Twilio : ${data?.message ?? res.status}`);
      throw new Error(`Twilio : ${data?.message ?? `HTTP ${res.status}`}`);
    }
    return data.sid as string;
  }

  /** Télécharge l'enregistrement de la réponse du client (format WAV). */
  async downloadRecording(recordingUrl: string): Promise<Buffer> {
    // Nos identifiants Twilio ne doivent partir que vers Twilio
    if (!recordingUrl.startsWith('https://api.twilio.com/')) throw new Error('Adresse d’enregistrement refusée');
    const res = await fetch(`${recordingUrl}.wav`, { headers: this.basicAuth });
    if (!res.ok) throw new Error(`Enregistrement Twilio indisponible : HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
}
