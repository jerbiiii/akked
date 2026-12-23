import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/auth.guard';

/** Utilisé par l'hébergeur (health check) et par le ping qui garde le service éveillé. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}
