import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { normalizeTnPhone } from '../common/phone';
import { parseOrdersCsv } from '../common/csv';
import { env } from '../config';
import { ConfirmationService } from '../confirmation/confirmation.service';
import { PrismaService } from '../prisma.service';
import { CreateOrderDto } from './orders.dto';

const DEMO_EMAIL = 'demo@akked.tn';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly confirmation: ConfirmationService,
  ) {}

  /** MVP : une seule boutique de démo, créée automatiquement. L'authentification viendra ensuite. */
  private defaultMerchant() {
    return this.prisma.merchant.upsert({
      where: { email: DEMO_EMAIL },
      update: {},
      create: { name: 'Démo', email: DEMO_EMAIL, shopName: env.opt('DEMO_SHOP_NAME') ?? 'Boutique Démo' },
    });
  }

  async list() {
    const orders = await this.prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        events: { orderBy: { createdAt: 'desc' }, take: 5 },
        calls: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    return orders.map((o) => ({ ...o, amount: Number(o.amount) }));
  }

  async stats() {
    const groups = await this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } });
    const count = (s: OrderStatus) => groups.find((g) => g.status === s)?._count._all ?? 0;
    const total = groups.reduce((sum, g) => sum + g._count._all, 0);
    const confirmed = count('CONFIRMED');
    const cancelled = count('CANCELLED');
    const addressChange = count('ADDRESS_CHANGE');
    const noAnswer = count('NO_ANSWER');
    const costPerReturn = Number(env.get('COST_PER_RETURN_DT', '15'));
    return {
      total,
      confirmed,
      cancelled,
      addressChange,
      noAnswer,
      pending: total - confirmed - cancelled - addressChange - noAnswer,
      confirmationRate: total ? Math.round((confirmed / total) * 100) : 0,
      // Une commande annulée avant l'envoi = un colis refusé évité
      savedDt: cancelled * costPerReturn,
    };
  }

  async create(dto: CreateOrderDto) {
    const merchant = await this.defaultMerchant();
    const order = await this.prisma.order.create({
      data: {
        merchantId: merchant.id,
        customerName: dto.customerName,
        phone: normalizeTnPhone(dto.phone),
        address: dto.address,
        product: dto.product,
        amount: dto.amount,
      },
    });
    let warning: string | undefined;
    if (dto.sendNow) {
      try {
        await this.confirmation.start(order.id);
      } catch (err) {
        warning = (err as Error).message;
        this.logger.warn(`Commande créée mais message non envoyé : ${warning}`);
      }
    }
    return { id: order.id, warning };
  }

  async importCsv(csv: string) {
    const { rows, errors } = parseOrdersCsv(csv);
    const merchant = await this.defaultMerchant();
    let created = 0;
    for (const row of rows) {
      try {
        await this.prisma.order.create({
          data: { ...row, phone: normalizeTnPhone(row.phone), merchantId: merchant.id },
        });
        created++;
      } catch (err) {
        errors.push(`${row.phone} : ${(err as Error).message}`);
      }
    }
    return { created, errors };
  }

  async setStatus(id: string, status: OrderStatus) {
    await this.prisma.order.update({ where: { id }, data: { status } });
    return { id, status };
  }

  /** Les échanges et les appels liés sont supprimés en cascade par la base. */
  async remove(id: string): Promise<void> {
    const { count } = await this.prisma.order.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException('Commande introuvable');
  }
}
