import { Module } from '@nestjs/common';
import { RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { rabbitMQConfig } from '../config/rabbitmq.config';
import { RabbitMQService } from './rabbitmq.service';

@Module({
  imports: [
    // RabbitMQ (configuración desde rabbitmq.config.ts)
    RabbitMQModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: rabbitMQConfig,
    }),
  ],
  providers: [RabbitMQService],
  exports: [RabbitMQService],
})
export class RabbitmqModule {}
