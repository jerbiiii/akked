import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import PgBoss from 'pg-boss';
import { env } from './config';

type Handler<T> = (data: T) => Promise<void>;

/**
 * File de tâches différées (relances, appels) stockée dans PostgreSQL via pg-boss.
 * Pas besoin de Redis : une dépendance de moins, gratuit.
 */
@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly boss = new PgBoss(env.get('DATABASE_URL'));

  async onModuleInit() {
    this.boss.on('error', (err) => this.logger.error(err));
    await this.boss.start();
  }

  async onModuleDestroy() {
    await this.boss.stop({ graceful: true });
  }

  async register<T extends object>(name: string, handler: Handler<T>) {
    await this.boss.createQueue(name);
    await this.boss.work<T>(name, async (jobs) => {
      for (const job of Array.isArray(jobs) ? jobs : [jobs]) {
        try {
          await handler(job.data);
        } catch (err) {
          this.logger.error(`Tâche ${name} échouée : ${(err as Error).message}`);
          throw err; // pg-boss réessaiera selon sa politique
        }
      }
    });
  }

  async schedule<T extends object>(name: string, data: T, delaySeconds: number) {
    await this.boss.send(name, data, { startAfter: delaySeconds });
  }
}
