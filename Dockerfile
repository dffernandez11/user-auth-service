# =============================
# STAGE 1: Dependencias
# =============================
FROM node:20-alpine AS dependencias
WORKDIR /app
# Copiar archivos de dependencias
COPY package*.json ./
# Instalar dependencias de producción y desarrollo
RUN npm ci

# =============================
# STAGE 2: Build
# =============================
FROM node:20-alpine AS build
WORKDIR /app
# Copiar dependencias desde la etapa anterior
COPY --from=dependencias /app/node_modules ./node_modules
# Copiar código fuente
COPY . .
# Compilar la aplicación
RUN npm run build || npx tsc -p tsconfig.json

# =============================
# STAGE 3: Production
# =============================
FROM node:20-alpine AS production
# Instalar dumb-init para manejar señales correctamente
RUN apk add --no-cache dumb-init
# Crear usuario no-root para mayor seguridad
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001
WORKDIR /app
# Copiar solo lo necesario para producción
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist
COPY --from=build --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /app/package*.json ./
# Limpiar dependencias de desarrollo
RUN npm prune --production && rm -rf dist/**/*.spec.js dist/**/*.map
# Declarar entorno de producción
ENV NODE_ENV=production
# Cambiar al usuario no-root
USER nestjs
# Exponer el puerto
EXPOSE 3031
# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://user-auth-service:3031/api/v1/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"
# Usar dumb-init para manejar señales
ENTRYPOINT [ "dumb-init", "--"]
# Comando para ejecutar la aplicación
CMD [ "node", "dist/main.js"]
