/**
 * user.mapper.ts
 *
 * Funciones de mapeo para transformar entidades de usuario a interfaces.
 * Excluye información sensible como contraseñas del resultado.
 */
import { User } from '../entities/user.entity';
import { UserInterface } from '../interfaces/user.interface';

/**
 * Convierte una entidad User a UserInterface
 *
 * Excluye campos sensibles como la contraseña hasheada.
 *
 * @param user - Entidad de usuario de la base de datos
 * @returns - Interface de usuario sin información sensible
 */
export const toUserInterface = (user: User): UserInterface => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  username: user.username,
  phone: user.phone,
  role: user.role,
  contractStartDate: user.contractStartDate,
  contractEndDate: user.contractEndDate,
  status: user.status,
  createdAt: user.createdAt,
  mustChangePassword: user.mustChangePassword,
});
