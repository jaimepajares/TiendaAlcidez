# TiendaAlcidez — Backend ERP

Backend del ERP de TiendaAlcidez: API HTTP con Fastify + Drizzle ORM sobre PostgreSQL, con arquitectura hexagonal (dominio, aplicación, infraestructura e interfaces).

Estado actual: **Fase 1 — Catálogos y maestros** (catálogos base, clientes y proveedores con validación fiscal, RBAC de aprobación y auditoría). Ver `Docs/plan_implementacion.md` para el plan por fases.

## Requisitos

- Node.js 22+
- Docker Desktop (PostgreSQL y arranque con Compose)

## Configuración

1. Copiar las variables de entorno de ejemplo:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Ajustar al menos:
   - `DATABASE_URL` y `POSTGRES_*` para la base local.
   - `ENCRYPTION_KEY` (mínimo 16 caracteres): cifra en reposo los números de cuenta bancaria. En desarrollo/test hay un secreto de respaldo; **en producción es obligatoria** y el arranque falla si falta.

## Arranque con Docker Compose (recomendado)

```powershell
docker compose up --build
```

Esto levanta PostgreSQL (`tienda-db`), aplica migraciones y seeds (`tienda-migrate`) y arranca la API (`tienda-app`) en `http://localhost:8080`.

Verificación:

```powershell
curl http://localhost:8080/health   # {"status":"ok"}  (liveness)
curl http://localhost:8080/ready    # {"status":"ok"}  (readiness, toca la base)
```

Detener todo: `docker compose down`. Agregar `-v` para borrar también el volumen de datos.

## Arranque local (app fuera de contenedores)

```powershell
npm ci
docker compose up -d db     # solo PostgreSQL
npm run db:migrate
npm run db:seed
npm run dev
```

## Scripts

| Script                | Qué hace                                                                 |
| :-------------------- | :----------------------------------------------------------------------- |
| `npm run dev`         | API en modo watch con `tsx`.                                             |
| `npm run build`       | Compila TypeScript a `dist/`.                                            |
| `npm start`           | Ejecuta `dist/main.js` (requiere `npm run build`).                       |
| `npm run typecheck`   | Chequeo de tipos sin emitir.                                             |
| `npm test`            | Suite de Vitest (unit + HTTP; integración se omite sin `TEST_DATABASE_URL`). |
| `npm run db:generate` | Genera una migración a partir de `schema.ts`.                            |
| `npm run db:migrate`  | Aplica las migraciones pendientes.                                       |
| `npm run db:seed`     | Siembra catálogos y RBAC (idempotente).                                  |
| `npm run db:studio`   | Abre Drizzle Studio.                                                     |

## Pruebas de integración

Requieren una base dedicada (se truncan las tablas que usan):

```powershell
$env:TEST_DATABASE_URL = "postgres://app_user:app_password@localhost:5432/tienda_alcidez_test"
npx vitest run src/tests/integration
```

Nunca apuntar `TEST_DATABASE_URL` a una base con datos reales.

## API Fase 1

La autenticación completa queda fuera de alcance (decisión D11). Mientras tanto, los endpoints que mutan reciben el `usuario.id` en el encabezado `x-usuario-id`, que la capa de entrada confía para RBAC y auditoría. El seed crea un administrador de demostración con todos los permisos de Fase 1:

```
x-usuario-id: 00000000-0000-4000-8000-000000000001   (rol Administrador)
```

### Clientes

| Método | Ruta                      | Permiso                                                    |
| :----- | :------------------------ | :--------------------------------------------------------- |
| POST   | `/clientes`               | `cliente.crear`                                            |
| GET    | `/clientes`               | — (lectura abierta en Fase 1)                              |
| GET    | `/clientes/:id`           | — (lectura abierta en Fase 1)                              |
| PATCH  | `/clientes/:id`           | `cliente.crear`; cambios de crédito exigen `cliente.credito.aprobar` |
| PATCH  | `/clientes/:id/estado`    | `cliente.credito.aprobar`                                  |

### Proveedores

| Método | Ruta                                           | Permiso                                                                 |
| :----- | :--------------------------------------------- | :---------------------------------------------------------------------- |
| POST   | `/proveedores`                                 | `proveedor.crear`; registrar cuentas bancarias exige además `proveedor.cuenta.aprobar` |
| GET    | `/proveedores`                                 | — (lectura abierta en Fase 1)                                           |
| GET    | `/proveedores/:id`                             | — (lectura abierta en Fase 1)                                           |
| PATCH  | `/proveedores/:id`                             | `proveedor.crear`; tocar cuentas bancarias exige además `proveedor.cuenta.aprobar` |
| PATCH  | `/proveedores/:id/cuentas/:cuentaId/homologar` | `proveedor.cuenta.aprobar`                                              |

Ejemplo de alta de proveedor:

```powershell
curl -X POST http://localhost:8080/proveedores `
  -H "content-type: application/json" `
  -H "x-usuario-id: 00000000-0000-4000-8000-000000000001" `
  -d '{"tipoPersona":"juridica","razonSocial":"Insumos del Norte, S.A. de C.V.","nit":"0614-050707-104-8"}'
```

Respuestas de error comunes: `400` validación, `401` falta `x-usuario-id`, `403` permiso insuficiente, `404` no encontrado, `409` identificador fiscal duplicado.

## Arquitectura

```
src/
  domain/          Entidades, value objects, errores y enums
  application/     Puertos, servicios (RBAC) y casos de uso
  infrastructure/  Drizzle, migraciones/seeds, cifrado, storage y configuración
  interfaces/      HTTP (Fastify), rutas y validación con Zod
```

Las dependencias apuntan hacia el dominio: los adaptadores de infraestructura implementan los puertos de aplicación y el composition root es `src/main.ts`.
