/**
 * UserController
 *
 * Controlador REST para la gestión de usuarios.
 * Proporciona endpoints para crear, consultar y actualizar usuarios.
 * Todas las rutas están protegidas con autenticación JWT y control de roles.
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiCreatedResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { plainToInstance } from 'class-transformer';

import { JwtAuthGuard } from '../auth/guard/jwt-auth.guard';
import { RolesGuard } from '../auth/guard/roles.guard';

import { UserRole } from './enums/user-role.enum';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';

import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { GetUsersQueryDto } from './dto/get-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';

import { UserInterface } from './interfaces/user.interface';
import { RequestUser } from '../auth/interfaces/request-user.interface';

import { UserService } from './user.service';

/**
 * Controlador de usuarios
 *
 * Gestiona las operaciones CRUD de usuarios con autenticación JWT
 * y control de acceso basado en roles.
 */
@UseGuards(JwtAuthGuard, RolesGuard) // Proteger las rutas del controlador
@ApiBearerAuth() // Visibilidad en Swagger
@ApiTags('Usuarios')
@Controller('usuarios')
export class UserController {
  constructor(private readonly userService: UserService) {}

  /**
   * Obtiene el perfil del usuario autenticado
   *
   * @param user - Usuario autenticado extraído del token JWT
   * @returns - Información del perfil del usuario
   */
  @Get('perfil')
  async getProfile(@GetUser() user: RequestUser) {
    return this.userService.findOne(user.sub);
  }

  /**
   * Crea un nuevo usuario en el sistema
   *
   * Solo accesible por SuperUser. Genera una contraseña temporal
   * y envía credenciales por correo electrónico.
   *
   * @param createUserDto - Datos del usuario a crear
   * @returns - Usuario creado con contraseña temporal
   */
  @Post()
  @Roles(UserRole.SuperUser)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar un nuevo usuario' })
  @ApiCreatedResponse({
    description: 'Usuario creado exitosamente',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Datos inválidos o conflicto de integridad' })
  @ApiResponse({ status: 403, description: 'Acceso denegado - Requiere rol de Superusuario' })
  @ApiResponse({ status: 500, description: 'Error interno del servidor' })
  async create(@Body() createUserDto: CreateUserDto): Promise<UserInterface> {
    return this.userService.create(createUserDto);
  }

  /**
   * Lista todos los usuarios con filtros y paginación
   *
   * Solo accesible por SuperUser. Permite filtrar por rol y estado.
   * Rate limit: 10 peticiones por minuto.
   *
   * @param query - Parámetros de filtrado y paginación
   * @returns - Lista paginada de usuarios
   */
  @Get()
  @Roles(UserRole.SuperUser)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Listar usuarios con filtros y paginación' })
  @ApiResponse({ status: 200, description: 'Lista de usuarios', type: [UserResponseDto] })
  @ApiResponse({ status: 403, description: 'Acceso denegado - Requiere rol de Superusuario' })
  async findAll(@Query() query: GetUsersQueryDto): Promise<{
    data: UserResponseDto[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const result = await this.userService.findAll(query);

    return {
      ...result,
      data: result.data.map((user) => plainToInstance(UserResponseDto, user)),
    };
  }

  /**
   * Obtiene un usuario específico por su ID
   *
   * Solo accesible por SuperUser.
   * Rate limit: 20 peticiones por minuto.
   *
   * @param id - UUID del usuario
   * @returns - Información del usuario
   */
  @Get(':id')
  @Roles(UserRole.SuperUser)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Obtener usuario por ID' })
  @ApiParam({ name: 'id', description: 'UUID del usuario' })
  @ApiResponse({ status: 200, type: UserResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado - Requiere rol de Superusuario' })
  @ApiResponse({ status: 404, description: 'Usuarios no encontrado' })
  async findOne(@Param('id') id: string): Promise<UserResponseDto> {
    const user = await this.userService.findOne(id);
    return plainToInstance(UserResponseDto, user);
  }

  /**
   * Actualiza parcialmente un usuario existente
   *
   * Solo accesible por SuperUser. Permite actualizar campos específicos
   * sin afectar el resto de la información.
   *
   * @param id - UUID del usuario a actualizar
   * @param dto - Campos a actualizar
   * @returns - Usuario actualizado
   */
  @Patch(':id')
  @Roles(UserRole.SuperUser)
  @ApiOperation({ summary: 'Actualizar parcialmente un usuario' })
  @ApiParam({ name: 'id', description: 'UUID del usuario' })
  @ApiResponse({ status: 200, type: UserResponseDto })
  @ApiResponse({ status: 403, description: 'Acceso denegado - Requiere rol de Superusuario' })
  @ApiResponse({ status: 404, description: 'Usuarios no encontrado' })
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto): Promise<UserResponseDto> {
    const updated = await this.userService.update(id, dto);
    return plainToInstance(UserResponseDto, updated);
  }
}
