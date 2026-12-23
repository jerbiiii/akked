import { BadRequestException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { Channel, Direction, Merchant, Order, OrderStatus } from '@prisma/client';
import { env } from '../config';
import { TwilioService } from '../integrations/twilio.service';
import { Intent, VoiceAiClient } from '../integrations/voice-ai.client';
import { ButtonAction, ConfirmationParams, WhatsappService } from '../integrations/whatsapp.service';
import { PrismaService } from '../prisma.service';
import { QueueService } from '../queue.service';

const REMINDER_JOB = 'akked-reminder';
const CALL_JOB = 'akked-call';

/** Commandes encore en attente d'une réponse du client. */
const OPEN_STATUSES: OrderStatus[] = ['PENDING', 'WA_SENT', 'REMINDED', 'CALLING', 'NO_ANSWER'];

const INTENT_STATUS: Record<Exclude<Intent, 'unclear'>, OrderStatus> = {
  confirm: 'CONFIRMED',
  cancel: 'CANCELLED',
  change_address: 'ADDRESS_CHANGE',
};

const BUTTON_INTENT: Record<ButtonAction, Intent> = {
  CONFIRM: 'confirm',
  CANCEL: 'cancel',
  ADDRESS: 'change_address',
};

/** Réponses envoyées au client sur WhatsApp (derja, à faire relire par l'équipe). */
const REPLIES = {
  confirmed: 'Yaishek ✅ Commande mte3ek tconfirmet. Bech touslek fi a9rab wa9t.',
  cancelled: 'Behi, commande mte3ek tbattlet ❌. Yaishek!',
  askAddress: "Ab3athli l'adresse ejdida (ktiba walla message vocal) 📍",
  addressReceived: "Yaishek 🙏 L'adresse ejdida woslet. El boutique bech tetsal bik ken lazem.",
  unclear: "Ma fhemtekch 🙏 Ekteb « ey » bech tconfirmi, « le » bech tbattel, walla « adresse » bech tbaddel l'adresse.",
};

type OrderWithMerchant = Order & { merchant: Merchant };

/**
 * Cœur d'Akked : envoi WhatsApp → relance → appel vocal, et traitement des réponses
 * (boutons, texte, notes vocales, appels).
 */
@Injectable()
export class ConfirmationService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ConfirmationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsappService,
    private readonly twilio: TwilioService,
    private readonly voiceAi: VoiceAiClient,
    private readonly queue: QueueService,
  ) {}

  async onApplicationBootstrap() {
    await this.queue.register<{ orderId: string }>(REMINDER_JOB, ({ orderId }) =>
      this.ignoreIfDeleted(() => this.sendReminder(orderId)),
    );
    await this.queue.register<{ orderId: string }>(CALL_JOB, async ({ orderId }) => {
      await this.ignoreIfDeleted(() => this.callNow(orderId, { onlyIfOpen: true }));
    });
  }

  /** Commande supprimée avant sa relance : rien à envoyer, inutile de réessayer. */
  private async ignoreIfDeleted(job: () => Promise<void>) {
    try {
      await job();
    } catch (err) {
      if (!(err instanceof NotFoundException)) throw err;
      this.logger.log('Tâche ignorée : commande supprimée');
    }
  }

  /** Délai avant relance : 2 min en mode démo, 2 h sinon. */
  private get delaySeconds() {
    return env.flag('DEMO_MODE') ? 120 : 2 * 60 * 60;
  }

  private params(order: OrderWithMerchant): ConfirmationParams {
    return {
      customerName: order.customerName || 'client',
      product: order.product,
      amount: Number(order.amount).toString(),
      shopName: order.merchant.shopName,
    };
  }

  private async getOrder(orderId: string): Promise<OrderWithMerchant> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { merchant: true } });
    if (!order) throw new NotFoundException(`Commande introuvable : ${orderId}`);
    return order;
  }

  private logEvent(orderId: string, channel: Channel, direction: Direction, content: string, waMessageId?: string) {
    return this.prisma.messageEvent.create({ data: { orderId, channel, direction, content, waMessageId } });
  }

  // ---------------------------------------------------------------- envoi

  /** Étape 1 : message WhatsApp de confirmation, puis relance programmée. */
  async start(orderId: string) {
    if (!this.whatsapp.isConfigured()) {
      throw new BadRequestException('WhatsApp non configuré : renseignez WA_PHONE_NUMBER_ID et WA_ACCESS_TOKEN');
    }
    const order = await this.getOrder(orderId);
    const wamid = await this.whatsapp.sendConfirmation(order.phone, order.id, this.params(order));
    await this.logEvent(order.id, 'WHATSAPP', 'OUT', 'Modèle de confirmation', wamid);
    await this.prisma.order.update({ where: { id: order.id }, data: { status: 'WA_SENT' } });
    await this.queue.schedule(REMINDER_JOB, { orderId: order.id }, this.delaySeconds);
  }

  /** Étape 2 : relance WhatsApp (modèle, éventuellement avec voix derja en vidéo). */
  async sendReminder(orderId: string) {
    const order = await this.getOrder(orderId);
    if (order.status !== 'WA_SENT') return; // le client a déjà répondu
    const wamid = await this.whatsapp.sendReminder(order.phone, order.id, this.params(order));
    await this.logEvent(order.id, 'WHATSAPP', 'OUT', 'Modèle de relance', wamid);
    await this.prisma.order.update({ where: { id: order.id }, data: { status: 'REMINDED' } });
    if (this.twilio.isConfigured()) {
      await this.queue.schedule(CALL_JOB, { orderId: order.id }, this.delaySeconds);
    }
  }

  /** Étape 3 : appel vocal IA (Twilio). */
  async callNow(orderId: string, opts: { onlyIfOpen?: boolean } = {}) {
    if (!this.twilio.isConfigured()) {
      throw new BadRequestException('Twilio non configuré : renseignez TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER');
    }
    const order = await this.getOrder(orderId);
    if (opts.onlyIfOpen && order.status !== 'REMINDED') return;
    const callSid = await this.twilio.callOrder(order.id, order.phone);
    await this.prisma.callAttempt.create({ data: { orderId: order.id, callSid, callStatus: 'queued' } });
    await this.prisma.order.update({ where: { id: order.id }, data: { status: 'CALLING' } });
    await this.logEvent(order.id, 'VOICE', 'OUT', 'Appel vocal lancé');
  }

  // ---------------------------------------------------------------- réponses

  /** Applique une intention à la commande ; renvoie le nouveau statut (ou null si incompris). */
  async applyIntent(orderId: string, intent: Intent): Promise<OrderStatus | null> {
    if (intent === 'unclear') return null;
    const status = INTENT_STATUS[intent];
    await this.prisma.order.update({ where: { id: orderId }, data: { status } });
    return status;
  }

  /** Dernière commande en attente pour ce numéro (réponse texte ou vocale). */
  private findAwaitingOrder(phone: string) {
    return this.prisma.order.findFirst({
      where: {
        phone,
        OR: [{ status: { in: OPEN_STATUSES } }, { status: 'ADDRESS_CHANGE', newAddress: null }],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async replyForStatus(phone: string, status: OrderStatus | null) {
    const text =
      status === 'CONFIRMED' ? REPLIES.confirmed
      : status === 'CANCELLED' ? REPLIES.cancelled
      : status === 'ADDRESS_CHANGE' ? REPLIES.askAddress
      : REPLIES.unclear;
    await this.whatsapp.sendText(phone, text).catch((e) => this.logger.warn(`Accusé non envoyé : ${e.message}`));
  }

  /** Point d'entrée de tous les messages WhatsApp entrants. */
  async handleIncomingWhatsapp(msg: any) {
    const from: string = msg.from;
    switch (msg.type) {
      case 'button':
        return this.handleButton(from, msg.button?.payload ?? '');
      case 'interactive':
        return this.handleButton(from, msg.interactive?.button_reply?.id ?? '');
      case 'text':
        return this.handleText(from, msg.text?.body ?? '');
      case 'audio':
        return this.handleAudio(from, msg.audio?.id, msg.audio?.mime_type ?? 'audio/ogg');
      default:
        this.logger.log(`Message ignoré (type ${msg.type}) de ${from}`);
    }
  }

  private async handleButton(from: string, payload: string) {
    const [action, orderId] = payload.split(':') as [ButtonAction, string];
    const intent = BUTTON_INTENT[action];
    if (!intent || !orderId) return this.logger.warn(`Bouton inconnu : ${payload}`);
    const exists = await this.prisma.order.count({ where: { id: orderId } });
    if (!exists) return this.logger.log('Bouton ignoré : commande supprimée');
    await this.logEvent(orderId, 'WHATSAPP', 'IN', `Bouton : ${action}`);
    const status = await this.applyIntent(orderId, intent);
    await this.replyForStatus(from, status);
  }

  private async handleText(from: string, text: string) {
    const order = await this.findAwaitingOrder(from);
    if (!order) return this.logger.log(`Texte reçu sans commande en attente : ${from}`);
    await this.logEvent(order.id, 'WHATSAPP', 'IN', text);

    if (order.status === 'ADDRESS_CHANGE') {
      await this.prisma.order.update({ where: { id: order.id }, data: { newAddress: text } });
      await this.whatsapp.sendText(from, REPLIES.addressReceived).catch(() => undefined);
      return;
    }
    const { intent } = await this.voiceAi.classify(text);
    await this.replyForStatus(from, await this.applyIntent(order.id, intent));
  }

  private async handleAudio(from: string, mediaId: string, mimeType: string) {
    const order = await this.findAwaitingOrder(from);
    if (!order || !mediaId) return this.logger.log(`Note vocale reçue sans commande en attente : ${from}`);
    const { buffer } = await this.whatsapp.downloadMedia(mediaId);

    if (order.status === 'ADDRESS_CHANGE') {
      const address = await this.voiceAi.transcribe(buffer, 'adresse.ogg', mimeType);
      await this.logEvent(order.id, 'WHATSAPP', 'IN', `🎤 ${address}`);
      await this.prisma.order.update({ where: { id: order.id }, data: { newAddress: address } });
      await this.whatsapp.sendText(from, REPLIES.addressReceived).catch(() => undefined);
      return;
    }
    const result = await this.voiceAi.understand(buffer, 'reponse.ogg', mimeType);
    await this.logEvent(order.id, 'WHATSAPP', 'IN', `🎤 ${result.text} → ${result.intent}`);
    await this.replyForStatus(from, await this.applyIntent(order.id, result.intent));
  }

  /** Statuts de livraison des messages (envoyé, distribué, lu, échec). */
  async handleWhatsappStatus(status: any) {
    if (!status?.id) return;
    await this.prisma.messageEvent.updateMany({ where: { waMessageId: status.id }, data: { status: status.status } });
  }

  // ---------------------------------------------------------------- simulateur de démo

  /**
   * Simulateur gratuit : la réponse du client est saisie ou dictée dans le tableau de bord
   * (sans WhatsApp ni Twilio). Même logique que les vraies réponses.
   */
  async simulateText(orderId: string, text: string) {
    const order = await this.getOrder(orderId);
    if (order.status === 'ADDRESS_CHANGE' && !order.newAddress) {
      await this.prisma.order.update({ where: { id: orderId }, data: { newAddress: text } });
      await this.logEvent(orderId, 'WHATSAPP', 'IN', `🧪 📍 ${text}`);
      return { text, intent: 'change_address' as Intent, confidence: 1, status: 'ADDRESS_CHANGE' as OrderStatus };
    }
    const result = await this.voiceAi.classify(text);
    await this.logEvent(orderId, 'WHATSAPP', 'IN', `🧪 ${text} → ${result.intent}`);
    const status = (await this.applyIntent(orderId, result.intent)) ?? order.status;
    return { ...result, status };
  }

  async simulateVoice(orderId: string, audio: Buffer, mimeType: string) {
    const order = await this.getOrder(orderId);
    if (order.status === 'ADDRESS_CHANGE' && !order.newAddress) {
      const address = await this.voiceAi.transcribe(audio, 'simulation.webm', mimeType);
      await this.prisma.order.update({ where: { id: orderId }, data: { newAddress: address } });
      await this.logEvent(orderId, 'VOICE', 'IN', `🧪 📍 ${address}`);
      return { text: address, intent: 'change_address' as Intent, confidence: 1, status: 'ADDRESS_CHANGE' as OrderStatus };
    }
    const result = await this.voiceAi.understand(audio, 'simulation.webm', mimeType);
    await this.logEvent(orderId, 'VOICE', 'IN', `🧪 🎤 ${result.text} → ${result.intent}`);
    const status = (await this.applyIntent(orderId, result.intent)) ?? order.status;
    return { ...result, status };
  }

  // ---------------------------------------------------------------- appel vocal

  /** Réponse vocale enregistrée pendant l'appel : transcription + intention. */
  async understandCallRecording(orderId: string, callSid: string, audio: Buffer) {
    const result = await this.voiceAi.understand(audio, 'appel.wav', 'audio/wav');
    await this.prisma.callAttempt.updateMany({
      where: { callSid },
      data: { transcript: result.text, intent: result.intent },
    });
    await this.logEvent(orderId, 'VOICE', 'IN', `🎤 ${result.text} → ${result.intent}`);
    const status = await this.applyIntent(orderId, result.intent);
    return { ...result, status };
  }

  async saveDictatedAddress(orderId: string, audio: Buffer) {
    const address = await this.voiceAi.transcribe(audio, 'adresse.wav', 'audio/wav');
    await this.prisma.order.update({ where: { id: orderId }, data: { status: 'ADDRESS_CHANGE', newAddress: address } });
    await this.logEvent(orderId, 'VOICE', 'IN', `📍 ${address}`);
  }

  async markNoAnswer(orderId: string) {
    await this.prisma.order.updateMany({ where: { id: orderId, status: 'CALLING' }, data: { status: 'NO_ANSWER' } });
  }

  async updateCallStatus(orderId: string, callSid: string, callStatus: string, durationSec?: number) {
    await this.prisma.callAttempt.updateMany({ where: { callSid }, data: { callStatus, durationSec } });
    if (['no-answer', 'busy', 'failed', 'canceled'].includes(callStatus)) await this.markNoAnswer(orderId);
  }
}
