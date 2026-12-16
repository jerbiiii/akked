import 'dotenv/config';
import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { env } from './config';

async function bootstrap() {
  // rawBody : nécessaire pour vérifier la signature des webhooks WhatsApp
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  // Plusieurs adresses possibles, séparées par des virgules (local + Vercel)
  const origins = env.get('WEB_ORIGIN', 'http://localhost:3000').split(',').map((o) => o.trim().replace(/\/$/, ''));
  app.enableCors({ origin: origins });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Fichiers audio derja enregistrés par l'équipe (lus par Twilio et WhatsApp)
  const audioDir = env.opt('AUDIO_DIR') ?? join(__dirname, '..', '..', '..', 'audio');
  app.useStaticAssets(audioDir, { prefix: '/audio' });

  // PORT est imposé par les hébergeurs (Render) ; API_PORT sert en local
  const port = Number(env.opt('PORT') ?? env.get('API_PORT', '4000'));
  await app.listen(port);
  Logger.log(`API Akked démarrée sur http://localhost:${port}`, 'Bootstrap');
}

bootstrap();
