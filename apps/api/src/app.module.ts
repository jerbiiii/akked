import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth/auth.controller';
import { AuthGuard } from './auth/auth.guard';
import { AuthService } from './auth/auth.service';
import { ConfirmationService } from './confirmation/confirmation.service';
import { VoiceWebhookController } from './confirmation/voice-webhook.controller';
import { WhatsappWebhookController } from './confirmation/whatsapp-webhook.controller';
import { HealthController } from './health.controller';
import { TwilioService } from './integrations/twilio.service';
import { VoiceAiClient } from './integrations/voice-ai.client';
import { WhatsappService } from './integrations/whatsapp.service';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { PrismaService } from './prisma.service';
import { QueueService } from './queue.service';
import { TrialsController } from './trials/trials.controller';

/**
 * Un seul module pour le MVP : simple à lire pour toute l'équipe.
 * À découper en modules (orders, confirmation, integrations) quand le code grandira.
 */
@Module({
  controllers: [HealthController, AuthController, OrdersController, TrialsController, WhatsappWebhookController, VoiceWebhookController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    AuthService,
    PrismaService,
    QueueService,
    WhatsappService,
    TwilioService,
    VoiceAiClient,
    ConfirmationService,
    OrdersService,
  ],
})
export class AppModule {}
