import { OrderStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  @MaxLength(120)
  customerName!: string;

  @IsString()
  @IsNotEmpty()
  phone!: string;

  @IsString()
  @MaxLength(300)
  address!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  product!: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  /** Envoyer le message WhatsApp tout de suite. */
  @IsOptional()
  @IsBoolean()
  sendNow?: boolean;
}

export class ImportCsvDto {
  @IsString()
  @IsNotEmpty()
  csv!: string;
}

export class SimulateTextDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  text!: string;
}

export class SetStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}
