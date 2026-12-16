import { Controller, Get } from '@nestjs/common';

/** Utilisé par l'hébergeur (health check) et par le ping qui garde le service éveillé. */
@Controller('health')
export class HealthController {
  @Get()
  health() {
    return { status: 'ok', time: new Date().toISOString() };
  }
}
