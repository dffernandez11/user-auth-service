/**
 * roles.decorator.ts
 *
 * Decorador para especificar roles requeridos en endpoints.
 * Trabaja en conjunto con RolesGuard para control de acceso basado en roles.
 */
import { SetMetadata } from '@nestjs/common';
import { UserRole } from 'src/user/enums/user-role.enum';

export const ROLES_KEY = 'roles';

/**
 * Decorador para definir roles permitidos en un endpoint
 *
 * Usa metadata para almacenar los roles requeridos que luego
 * son verificados por el RolesGuard.
 *
 * @param roles - Roles permitidos para acceder al endpoint
 * @returns - Decorador de metadata
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
