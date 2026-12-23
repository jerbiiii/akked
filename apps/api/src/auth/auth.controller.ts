import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { Public } from './auth.guard';
import { AuthService } from './auth.service';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password!: string;
}

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Req() req: Request) {
    // Render est derrière Cloudflare, qui indique l'adresse réelle du visiteur
    const client = req.headers['cf-connecting-ip'];
    return this.auth.login(dto.password, typeof client === 'string' ? client : (req.ip ?? 'inconnu'));
  }
}
