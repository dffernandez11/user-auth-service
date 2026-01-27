/**
 * auth.module.ts
 *
 * Módulo de autenticación y gestión de sesiones.
 *
 * Configura:
 * - JWT con algoritmo RS256
 * - Estrategias de autenticación Passport
 * - Servicios de tokens, sesiones y 2FA
 * - Controladores de autenticación y JWKS
 */
import { forwardRef, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';

import { JwtStrategy } from './strategies/jwt.strategy';
import { UserModule } from '../user/user.module';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';

import { AuthService } from './auth.service';
import { TwoFACodeService } from './services/two-fa-code.service';
import { TokenService } from './services/token.service';
import { SessionService } from './services/session.service';
import { JwksService } from './services/jwks.service';
import { PasswordResetService } from './services/password-reset.service';

import { AuthController } from './auth.controller';
import { JwksController } from './controllers/jwks.controller';

/**
 * Módulo de autenticación
 *
 * Proporciona toda la funcionalidad de autenticación, gestión de tokens,
 * sesiones y verificación 2FA para la aplicación.
 */
@Module({
  imports: [
    forwardRef(() => UserModule), // Previene dependecia circular
    forwardRef(() => RabbitmqModule),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [],
      useFactory: () => ({
        signOptions: {
          algorithm: 'RS256',
        },
      }),
    }),
  ],
  controllers: [AuthController, JwksController],
  providers: [
    AuthService,
    JwtStrategy,
    TwoFACodeService,
    TokenService,
    SessionService,
    JwksService,
    PasswordResetService,
  ],
  exports: [
    AuthService,
    JwtStrategy,
    TwoFACodeService,
    TokenService,
    SessionService,
    JwtModule,
    JwksService,
  ],
})
export class AuthModule {}
