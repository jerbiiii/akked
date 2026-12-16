import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ConfirmationService } from '../confirmation/confirmation.service';
import { CreateOrderDto, ImportCsvDto, SetStatusDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly confirmation: ConfirmationService,
  ) {}

  @Get()
  list() {
    return this.orders.list();
  }

  @Get('stats')
  stats() {
    return this.orders.stats();
  }

  @Post()
  create(@Body() dto: CreateOrderDto) {
    return this.orders.create(dto);
  }

  @Post('import')
  importCsv(@Body() dto: ImportCsvDto) {
    return this.orders.importCsv(dto.csv);
  }

  /** Envoie (ou renvoie) le message WhatsApp de confirmation. */
  @Post(':id/start')
  async start(@Param('id') id: string) {
    await this.confirmation.start(id);
    return { ok: true };
  }

  /** Mode démo : appel vocal immédiat. */
  @Post(':id/call')
  async call(@Param('id') id: string) {
    await this.confirmation.callNow(id);
    return { ok: true };
  }

  /** Changement manuel par le vendeur (ex. après validation de la nouvelle adresse). */
  @Post(':id/status')
  setStatus(@Param('id') id: string, @Body() dto: SetStatusDto) {
    return this.orders.setStatus(id, dto.status);
  }
}
