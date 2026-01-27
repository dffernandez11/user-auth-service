/**
 * user.module.ts
 *
 * Módulo de gestión de usuarios.
 * Proporciona servicios y controladores para operaciones CRUD de usuarios.
 */
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from './entities/user.entity';

import { UserService } from './user.service';
import { EncryptionService } from '../common/services/encryption.service';

import { UserController } from './user.controller';
import { RabbitmqModule } from '../rabbitmq/rabbitmq.module';
import { AuthModule } from '../auth/auth.module';

/**
 * Módulo de usuarios
 *
 * Configura los servicios, controladores y dependencias
 * necesarias para la gestión de usuarios.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    // Módulo RabbitMQ
    RabbitmqModule,
    // Módulo de autenticación para guards y estrategias JWT
    forwardRef(() => AuthModule),
  ],
  controllers: [UserController],
  providers: [UserService, EncryptionService],
  exports: [UserService],
})
export class UserModule {}
