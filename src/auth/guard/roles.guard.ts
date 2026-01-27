/**
 * roles.guard.ts
 *
 * Guard para control de acceso basado en roles.
 * Verifica que el usuario autenticado tenga los roles requeridos
 * para acceder a un endpoint específico.
 */
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { UserRole } from '../../user/enums/user-role.enum';
import { RequestUser } from '../interfaces/request-user.interface';

export const ROLES_KEY = 'roles';

/**
 * Guard de control de acceso basado en roles
 *
 * Valida que el usuario autenticado tenga al menos uno de los
 * roles requeridos definidos mediante el decorador @Roles.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  /**
   * Determina si el usuario puede acceder al endpoint
   *
   * @param context - Contexto de ejecución de NestJS
   * @returns - true si el usuario tiene permisos, false en caso contrario
   */
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const user = req.user as RequestUser | undefined;

    if (!user) {
      return false;
    }

    if (!this.isUserRole(user.role)) {
      return false;
    }

    const userRole = user.role;
    return requiredRoles.some((role) => role === userRole);
  }

  /**
   * Valida que un valor sea un UserRole válido
   *
   * @param value - Valor a validar
   * @returns - true si es un UserRole válido
   */
  private isUserRole(value: unknown): value is UserRole {
    return typeof value === 'string' && Object.values(UserRole).includes(value as UserRole);
  }
}
