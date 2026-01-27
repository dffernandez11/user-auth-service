/**
 * UserService
 *
 * Servicio de gestión de usuarios.
 *
 * Responsabilidades:
 * - Crear, consultar y actualizar usuarios
 * - Validar credenciales y contraseñas
 * - Gestionar contratos y estados de usuario
 * - Integrar con RabbitMQ para notificaciones
 */
import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';

import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { GetUsersQueryDto } from './dto/get-users-query.dto';

import { User } from './entities/user.entity';

import { toUserInterface } from './mappers/user.mapper';
import { UserInterface } from './interfaces/user.interface';

import { EncryptionService } from '../common/services/encryption.service';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

/**
 * Servicio de usuarios
 *
 * Gestiona todas las operaciones relacionadas con usuarios,
 * incluyendo creación, actualización, validación y consultas.
 */
@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly encryptionService: EncryptionService,
    private readonly rabbitmqService: RabbitMQService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Crea un nuevo usuario en el sistema
   *
   * Valida unicidad de email y username, genera contraseña temporal,
   * y envía credenciales por correo usando RabbitMQ.
   *
   * @param createUserDto - Datos del usuario a crear
   * @returns - Usuario creado sin contraseña
   */
  async create(createUserDto: CreateUserDto): Promise<UserInterface> {
    const { fullName, email, username, phone, role, contractStartDate, contractEndDate } =
      createUserDto;

    // Validar unicidad de email y username
    const existingUser = await this.userRepository.findOne({
      where: [{ email }, { username }],
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ConflictException(
          'No se pudo crear el usuario. Verifica los datos porporcionados',
        );
      }
      if (existingUser.username === username) {
        throw new ConflictException(
          'No se pudo crear el usuario. Verifica los datos porporcionados',
        );
      }
    }

    // Generar contraseña temporal
    const temporaryPassword = this.encryptionService.generateSecurePassword(16);
    // Hashear la contraseña antes de guardar
    const hashedPassword = await this.encryptionService.hashPassword(temporaryPassword);

    // Usar transacción
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const newUser = this.userRepository.create({
        fullName,
        email,
        username,
        password: hashedPassword,
        phone,
        role,
        contractStartDate: new Date(contractStartDate),
        contractEndDate: new Date(contractEndDate),
      });

      const savedUser = await queryRunner.manager.save(newUser);

      // Publicar evento en RabbitMQ
      await this.rabbitmqService.publishUserCreated(
        savedUser.fullName,
        savedUser.email,
        savedUser.username,
        temporaryPassword,
      );

      // Si todo sale correcto, commit
      await queryRunner.commitTransaction();

      return toUserInterface(savedUser);
    } catch (error: any) {
      // Si algo falla, rollback
      await queryRunner.rollbackTransaction();

      // Manejar específicamente errores de unicidad
      const isDbError = (e: unknown): e is { code?: string; detail?: string } =>
        typeof e === 'object' && e !== null && ('code' in e || 'detail' in e);
      if (isDbError(error) && error.code === '23505') {
        if (error.detail?.includes('email')) {
          throw new ConflictException('El email ya está registrado');
        }
        if (error.detail?.includes('username')) {
          throw new ConflictException('El username ya está en uso');
        }
        throw new ConflictException(
          'No se pudo crear el usuario. Verifica los datos porporcionados',
        );
      }

      if (error) {
        const msg = error instanceof Error ? (error.stack ?? error.message) : String(error);
        this.logger.error('Error al crear el usuario', msg);
      }
      throw new InternalServerErrorException('No se pudo crear el usuario');
    } finally {
      // Liberar recursos
      await queryRunner.release();
    }
  }

  /**
   * Busca un usuario por su ID
   *
   * @param id - UUID del usuario
   * @returns - Usuario encontrado
   * @throws NotFoundException si el usuario no existe
   */
  async findOne(id: string): Promise<UserInterface> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      throw new NotFoundException(`Usuario con ID: ${id}, no encontrado`);
    }

    return toUserInterface(user);
  }

  /**
   * Lista usuarios con filtros y paginación
   *
   * Permite filtrar por rol y estado. Excluye el campo password
   * de los resultados por seguridad.
   *
   * @param query - Parámetros de filtrado (rol, estado, limit, offset)
   * @returns - Lista paginada de usuarios con total de registros
   */
  async findAll(query: GetUsersQueryDto): Promise<{
    data: UserInterface[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const { role, status, limit = '10', offset = '0' } = query;

    // Convertimos y protegemos los valores
    const take = Math.min(Math.max(parseInt(limit, 10), 1), 100);
    const skip = Math.max(parseInt(offset, 10), 0);

    const qb = this.userRepository.createQueryBuilder('user');

    // Seleccionar solo los campos necesarios (excluir password)
    qb.select([
      'user.id',
      'user.fullName',
      'user.email',
      'user.username',
      'user.phone',
      'user.role',
      'user.contractStartDate',
      'user.contractEndDate',
      'user.status',
    ]);

    if (role) qb.andWhere('user.role = :role', { role });
    if (status) qb.andWhere('user.status = :status', { status });

    qb.take(take);
    qb.skip(skip);
    qb.orderBy('user.createdAt', 'DESC');

    const [users, total] = await qb.getManyAndCount();

    return {
      data: users.map(toUserInterface),
      total,
      limit: take,
      offset: skip,
    };
  }

  /**
   * Actualiza un usuario existente
   *
   * Permite actualizar campos específicos del usuario.
   * Si se incluye password, se hashea automáticamente.
   *
   * @param id - UUID del usuario a actualizar
   * @param dto - Campos a actualizar
   * @returns - Usuario actualizado
   * @throws NotFoundException si el usuario no existe
   */
  async update(id: string, dto: UpdateUserDto): Promise<UserInterface> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      throw new NotFoundException(`Usuario con ID: ${id}, no encontrado`);
    }

    // Si se actualiza la contraseña, hashearla
    if (dto.password) {
      dto.password = await this.encryptionService.hashPassword(dto.password);
    }

    // Actualizar los campos permitidos
    Object.assign(user, {
      ...dto,
      contractStartDate: dto.contractStartDate
        ? new Date(dto.contractStartDate)
        : user.contractStartDate,
      contractEndDate: dto.contractEndDate ? new Date(dto.contractEndDate) : user.contractEndDate,
    });

    const updated = await this.userRepository.save(user);
    return toUserInterface(updated);
  }

  /**
   * Actualiza solo la contraseña del usuario
   * Método específico para operaciones de cambio/reset de contraseña
   *
   * @param userId - ID del usuario
   * @param newHashedPassword - Nueva contraseña hasheada
   */
  async updatePassword(userId: string, newHashedPassword: string): Promise<void> {
    const user = await this.userRepository.findOneBy({ id: userId });

    if (!user) {
      throw new NotFoundException(`Usuario con ID: ${userId}, no encontrado`);
    }

    user.password = newHashedPassword;
    user.mustChangePassword = false;
    user.lastPasswordChange = new Date();

    await this.userRepository.save(user);

    this.logger.log(`Contraseña actualizada para usuario: ${userId}`);
  }

  /**
   * Busca un usuario por email o username.
   *
   * @param identifier - Email o username del usuario
   * @returns - Usuario encontrado o null
   */
  async findByIdentifier(identifier: string): Promise<User | null> {
    const startTime = Date.now();

    const user = await this.userRepository
      .createQueryBuilder('user')
      .where('user.email = :identifier OR user.username = :identifier', { identifier })
      .getOne();

    const elapsed = Date.now() - startTime;
    if (elapsed < 100) {
      await new Promise((resolve) => setTimeout(resolve, 100 - elapsed));
    }

    return user;
  }

  /**
   * Valida la contraseña de un usuario usando bcrypt.
   *
   * @param userId - ID del usuario.
   * @param plainPassword - Contraseña en texto plano.
   * @returns - True si la contraseña es válida, False en caso contrario.
   */
  async validatePassword(userId: string, plainPassword: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'password'],
    });

    if (!user) {
      return false;
    }

    return this.encryptionService.comparePassword(plainPassword, user.password);
  }

  /**
   * Hashea una contraseña en texto plano
   *
   * Método público para uso de otros servicios (ej: AuthService).
   * Encapsula el acceso a EncryptionService.
   *
   * @param plainPassword - Contraseña sin encriptar
   * @returns - Hash generado con bcrypt
   */
  async hashPassword(plainPassword: string): Promise<string> {
    return this.encryptionService.hashPassword(plainPassword);
  }
}
