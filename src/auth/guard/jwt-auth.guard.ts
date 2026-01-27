/**
 * jwt-auth.guard.ts
 *
 * Guard de autenticación JWT para proteger rutas.
 * Valida tokens JWT usando la estrategia Passport configurada.
 */
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Guard de autenticación JWT
 *
 * Extiende AuthGuard de Passport para validar tokens JWT.
 * Utiliza la estrategia 'jwt' definida en jwt.strategy.ts.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
