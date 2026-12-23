import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfirmationService } from '../confirmation/confirmation.service';
import { CreateOrderDto, ImportCsvDto, SetStatusDto, SimulateTextDto } from './orders.dto';

const MAX_VOICE_BYTES = 5 * 1024 * 1024;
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

  /** Simulateur : réponse écrite du client (texte libre ou bouton). */
  @Post(':id/simulate/text')
  simulateText(@Param('id') id: string, @Body() dto: SimulateTextDto) {
    return this.confirmation.simulateText(id, dto.text);
  }

  /** Simulateur : réponse vocale enregistrée avec le micro du navigateur. */
  @Post(':id/simulate/voice')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_VOICE_BYTES } }))
  simulateVoice(@Param('id') id: string, @UploadedFile() file?: { buffer: Buffer; mimetype: string }) {
    if (!file?.buffer?.length) throw new BadRequestException('Aucun audio reçu');
    return this.confirmation.simulateVoice(id, file.buffer, file.mimetype || 'audio/webm');
  }

  /** Changement manuel par le vendeur (ex. après validation de la nouvelle adresse). */
  @Post(':id/status')
  setStatus(@Param('id') id: string, @Body() dto: SetStatusDto) {
    return this.orders.setStatus(id, dto.status);
  }

  /** Suppression définitive : commande, échanges et appels. */
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.orders.remove(id);
  }
}
