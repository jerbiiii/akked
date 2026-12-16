import { Injectable, Logger } from '@nestjs/common';
import { env } from '../config';

export interface ConfirmationParams {
  customerName: string;
  product: string;
  amount: string;
  shopName: string;
}

/** Payloads des boutons « réponse rapide » : ACTION:orderId */
export type ButtonAction = 'CONFIRM' | 'CANCEL' | 'ADDRESS';

/**
 * Client minimal de la WhatsApp Cloud API (Meta).
 * Docs : https://developers.facebook.com/docs/whatsapp/cloud-api
 */
@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  private get graph() {
    return `https://graph.facebook.com/${env.get('WA_API_VERSION', 'v23.0')}`;
  }

  private get authHeader() {
    return { Authorization: `Bearer ${env.get('WA_ACCESS_TOKEN')}` };
  }

  isConfigured(): boolean {
    return Boolean(env.opt('WA_PHONE_NUMBER_ID') && env.opt('WA_ACCESS_TOKEN'));
  }

  /** Envoie un message et renvoie l'identifiant WhatsApp (wamid). */
  private async send(body: Record<string, unknown>): Promise<string | undefined> {
    const res = await fetch(`${this.graph}/${env.get('WA_PHONE_NUMBER_ID')}/messages`, {
      method: 'POST',
      headers: { ...this.authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...body }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message ?? `HTTP ${res.status}`;
      this.logger.error(`Erreur WhatsApp : ${msg}`);
      throw new Error(`WhatsApp : ${msg}`);
    }
    return data?.messages?.[0]?.id;
  }

  /** Boutons de réponse rapide du modèle, chacun porteur de l'id de commande. */
  private buttons(orderId: string) {
    const actions: ButtonAction[] = ['CONFIRM', 'CANCEL', 'ADDRESS'];
    return actions.map((action, index) => ({
      type: 'button',
      sub_type: 'quick_reply',
      index: String(index),
      parameters: [{ type: 'payload', payload: `${action}:${orderId}` }],
    }));
  }

  private bodyParams(p: ConfirmationParams) {
    return {
      type: 'body',
      parameters: [p.customerName, p.product, p.amount, p.shopName].map((text) => ({ type: 'text', text })),
    };
  }

  /** Premier message : modèle « utilité » approuvé par Meta (obligatoire hors fenêtre de 24 h). */
  sendConfirmation(to: string, orderId: string, p: ConfirmationParams) {
    return this.send({
      to,
      type: 'template',
      template: {
        name: env.get('WA_TEMPLATE_CONFIRM', 'akked_confirmation'),
        language: { code: env.get('WA_TEMPLATE_LANG', 'fr') },
        components: [this.bodyParams(p), ...this.buttons(orderId)],
      },
    });
  }

  /**
   * Relance : modèle avec, en option, un en-tête vidéo (image fixe + voix derja).
   * Une note vocale libre n'est autorisée que dans les 24 h suivant un message du client.
   */
  sendReminder(to: string, orderId: string, p: ConfirmationParams) {
    const components: unknown[] = [];
    if (env.flag('WA_REMINDER_VIDEO')) {
      components.push({
        type: 'header',
        parameters: [{ type: 'video', video: { link: `${env.get('PUBLIC_URL')}/audio/relance.mp4` } }],
      });
    }
    components.push(this.bodyParams(p), ...this.buttons(orderId));
    return this.send({
      to,
      type: 'template',
      template: {
        name: env.get('WA_TEMPLATE_REMINDER', 'akked_relance'),
        language: { code: env.get('WA_TEMPLATE_LANG', 'fr') },
        components,
      },
    });
  }

  /** Message libre (uniquement dans la fenêtre de 24 h). */
  sendText(to: string, text: string) {
    return this.send({ to, type: 'text', text: { body: text } });
  }

  /** Note vocale (uniquement dans la fenêtre de 24 h). */
  sendAudio(to: string, fileName: string) {
    return this.send({ to, type: 'audio', audio: { link: `${env.get('PUBLIC_URL')}/audio/${fileName}` } });
  }

  /** Télécharge un média reçu (note vocale du client). */
  async downloadMedia(mediaId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const metaRes = await fetch(`${this.graph}/${mediaId}`, { headers: this.authHeader });
    const meta: any = await metaRes.json();
    if (!metaRes.ok || !meta?.url) throw new Error(`Média WhatsApp introuvable : ${mediaId}`);

    const fileRes = await fetch(meta.url, { headers: this.authHeader });
    if (!fileRes.ok) throw new Error(`Téléchargement du média échoué : HTTP ${fileRes.status}`);
    return { buffer: Buffer.from(await fileRes.arrayBuffer()), mimeType: meta.mime_type ?? 'audio/ogg' };
  }
}
