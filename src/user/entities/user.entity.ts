import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm';
import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';

@Entity({ name: 'users' })
@Index(['role']) // Índice de búsquedad por rol
@Index(['status']) // Índece de búsquedad por estado
@Index(['role', 'status']) // Índice compuesto para filtros combinados
@Index(['email']) // Índice para búsquedad por email
@Index(['username']) // Índice para búsquedad por username
export class User {
  @PrimaryGeneratedColumn('uuid', { name: 'userid' })
  id: string;

  @Column({ name: 'fullname' })
  fullName: string;

  @Column({ name: 'email', unique: true })
  email: string;

  @Column({ name: 'username', unique: true })
  username: string;

  @Column({ name: 'password', length: 100, select: false })
  password: string;

  @Column({ name: 'phone' })
  phone: string;

  @Column({ type: 'enum', enum: UserRole, name: 'role' })
  role: UserRole;

  @Column({ name: 'datestart', type: 'date' })
  contractStartDate: Date;

  @Column({ name: 'dateend', type: 'date' })
  contractEndDate: Date;

  @Column({ type: 'enum', enum: UserStatus, name: 'status', default: UserStatus.Active })
  status: UserStatus;

  @CreateDateColumn({ name: 'creationdate' })
  createdAt: Date;

  @Column({ name: 'mustchangepassword', default: true })
  mustChangePassword: boolean;

  @Column({ name: 'lastpasswordchange', type: 'timestamp', nullable: true })
  lastPasswordChange?: Date;
}
