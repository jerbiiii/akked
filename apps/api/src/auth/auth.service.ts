import { HttpException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, scryptSync, timingSafeEqual } from 'crypto';
import { env } from '../config';

const MIN_PASSWORD_LENGTH = 12;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_CLIENT = 10;
const MAX_FAILURES_TOTAL = 300;

const sameText = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/**
 * Connexion du vendeur : un mot de passe partagé (DASHBOARD_PASSWORD) → jeton signé valable 7 jours.
 * La clé de signature dérive du mot de passe : le changer déconnecte tout le monde.
 */
@Injectable()
export class AuthService {
  private cachedKey?: { password: string; key: Buffer };
  private windowEnd = 0;
  private totalFailures = 0;
  private readonly failures = new Map<string, number>();

  login(password: string, client: string) {
    const expected = this.password();
    this.checkRateLimit(client);
    if (!sameText(password, expected)) {
      this.totalFailures++;
      this.failures.set(client, (this.failures.get(client) ?? 0) + 1);
      throw new UnauthorizedException('Mot de passe incorrect');
    }
    const expiresAt = Date.now() + SESSION_MS;
    return { token: `${expiresAt}.${this.sign(String(expiresAt))}`, expiresAt };
  }

  verify(token: string): boolean {
    const [expiresAt, signature, ...rest] = token.split('.');
    if (!expiresAt || !signature || rest.length) return false;
    return sameText(signature, this.sign(expiresAt)) && Number(expiresAt) > Date.now();
  }

  /** Sans mot de passe assez long, l'API reste fermée (jamais ouverte par oubli). */
  private password(): string {
    const password = env.opt('DASHBOARD_PASSWORD');
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      throw new ServiceUnavailableException(
        `Connexion non configurée : DASHBOARD_PASSWORD doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères`,
      );
    }
    return password;
  }

  private sign(value: string): string {
    const password = this.password();
    if (this.cachedKey?.password !== password) {
      this.cachedKey = { password, key: scryptSync(password, 'akked-session-v1', 32) };
    }
    return createHmac('sha256', this.cachedKey.key).update(value).digest('base64url');
  }

  private checkRateLimit(client: string) {
    if (Date.now() > this.windowEnd) {
      this.windowEnd = Date.now() + WINDOW_MS;
      this.totalFailures = 0;
      this.failures.clear();
    }
    if (this.totalFailures >= MAX_FAILURES_TOTAL || (this.failures.get(client) ?? 0) >= MAX_FAILURES_PER_CLIENT) {
      throw new HttpException('Trop d’essais : réessayez dans 15 minutes', 429);
    }
  }
}
