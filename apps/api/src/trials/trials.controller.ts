import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { IsIn, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma.service';
import type { Intent } from '../voice/intent';

const INTENTS: Intent[] = ['confirm', 'cancel', 'change_address', 'unclear'];
const MAX_ERRORS_SHOWN = 20;

export class CreateTrialDto {
  @IsString()
  @MaxLength(500)
  text!: string;

  @IsIn(INTENTS)
  detected!: Intent;

  @IsIn(INTENTS)
  expected!: Intent;
}

/** Mesure de la reconnaissance vocale : ce qui a été compris, comparé à ce que la personne voulait dire. */
@Controller('trials')
export class TrialsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @HttpCode(200)
  async create(@Body() dto: CreateTrialDto) {
    await this.prisma.voiceTrial.create({ data: { text: dto.text, detected: dto.detected, expected: dto.expected } });
    return this.summary();
  }

  @Get()
  async summary() {
    const trials = await this.prisma.voiceTrial.findMany({ orderBy: { createdAt: 'desc' } });
    const errors = trials.filter((t) => t.detected !== t.expected);
    return {
      total: trials.length,
      correct: trials.length - errors.length,
      // Le plus grave : une action déclenchée à tort (« pas compris » fait seulement répéter)
      wrongActions: errors.filter((t) => t.detected !== 'unclear').length,
      errors: errors.slice(0, MAX_ERRORS_SHOWN).map(({ id, text, detected, expected }) => ({ id, text, detected, expected })),
    };
  }
}
