/**
 * get-user.decorator.ts
 *
 * Decorador personalizado para extraer información del usuario autenticado
 * desde el objeto request en controladores NestJS.
 */
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RequestUser } from '../interfaces/request-user.interface';
import { Request } from 'express';

/**
 * Decorador para obtener el usuario autenticado del request
 *
 * Extrae la información del usuario que fue adjuntada al request
 * por el JwtAuthGuard después de validar el token JWT.
 *
 * @returns - Información del usuario autenticado (RequestUser)
 */
export const GetUser = createParamDecorator((_: unknown, ctx: ExecutionContext): RequestUser => {
  const request = ctx.switchToHttp().getRequest<Request>();
  return request.user as RequestUser;
});
