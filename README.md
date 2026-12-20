# TiendaAlcidez - Backend ERP

Backend del ERP de TiendaAlcidez: API HTTP con Fastify + Drizzle ORM sobre PostgreSQL, con arquitectura hexagonal (dominio, aplicación, infraestructura e interfaces).

Estado actual: **Fase 4 - Finanzas completada** (Fase 1-3 + aging/mora con suspensión automática RN-CLI-03, cobros CxC con aplicación, pagos CxP con validación de cuenta homologada RN-PROV-02, consultas de aging CxC y CxP pendientes). Fase 3 incluye listas de precios por ítem y transmisión DTE por puerto (adaptador `noop`) expuestas en HTTP. Ver `Docs/plan_implementacion.md` para el plan por fases.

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

## API

La autenticación completa queda fuera de alcance (decisión D11). Mientras tanto, los endpoints que mutan reciben el `usuario.id` en el encabezado `x-usuario-id`, que la capa de entrada confía para RBAC y auditoría. El seed crea un administrador de demostración con todos los permisos:

```
x-usuario-id: 00000000-0000-4000-8000-000000000001   (rol Administrador)
```

### Clientes

| Método | Ruta                      | Permiso                                                    |
| :----- | :------------------------ | :--------------------------------------------------------- |
| POST   | `/clientes`               | `cliente.crear`                                            |
| GET    | `/clientes`               | lectura abierta en Fase 1                                  |
| GET    | `/clientes/:id`           | lectura abierta en Fase 1                                  |
| PATCH  | `/clientes/:id`           | `cliente.crear`; cambios de crédito exigen `cliente.credito.aprobar` |
| PATCH  | `/clientes/:id/estado`    | `cliente.credito.aprobar`                                  |

### Proveedores

| Método | Ruta                                           | Permiso                                                                 |
| :----- | :--------------------------------------------- | :---------------------------------------------------------------------- |
| POST   | `/proveedores`                                 | `proveedor.crear`; registrar cuentas bancarias exige además `proveedor.cuenta.aprobar` |
| GET    | `/proveedores`                                 | lectura abierta en Fase 1                                           |
| GET    | `/proveedores/:id`                             | lectura abierta en Fase 1                                           |
| PATCH  | `/proveedores/:id`                             | `proveedor.crear`; tocar cuentas bancarias exige además `proveedor.cuenta.aprobar` |
| PATCH  | `/proveedores/:id/cuentas/:cuentaId/homologar` | `proveedor.cuenta.aprobar`                                              |

### Compras (Fase 2)

| Método | Ruta                              | Permiso |
| :----- | :-------------------------------- | :------ |
| POST   | `/compras/requisiciones`          | `compra.requisicion.crear` |
| GET    | `/compras/requisiciones`          | lectura |
| GET    | `/compras/requisiciones/:id`      | lectura |
| PATCH  | `/compras/requisiciones/:id`      | `compra.requisicion.crear` |
| POST   | `/compras/requisiciones/:id/aprobar` | `compra.requisicion.aprobar` |
| POST   | `/compras/requisiciones/:id/anular`  | `compra.requisicion.aprobar` |
| POST   | `/compras/ordenes`                | `compra.orden.crear` |
| GET    | `/compras/ordenes`                | lectura |
| GET    | `/compras/ordenes/:id`            | lectura |
| PATCH  | `/compras/ordenes/:id`            | `compra.orden.crear` |
| POST   | `/compras/ordenes/:id/aprobar`    | `compra.orden.aprobar` |
| POST   | `/compras/ordenes/:id/anular`     | `compra.orden.aprobar` |

Notas de negocio (Fase 2): una OC no se autoriza para proveedor `inactivo`/`bloqueado` (RN-PROV-01). La recepción de mercadería es transaccional, no excede lo ordenado y actualiza la OC a parcial/completado. La factura de proveedor aplica 3-way matching con tolerancia configurable (`tolerancia_matching_pct`, por defecto 2%) y marca `revision_discrepancia` fuera de tolerancia (RN-COM-01); si la factura aprobada es a crédito genera CxP con vencimiento = emisión + días de plazo del proveedor (RN-COM-02).

### Listas de precio (Fase 3)

| Método | Ruta | Observación |
| :----- | :--- | :---------- |
| GET | `/catalogo/listas-precio` | lectura |
| GET | `/catalogo/listas-precio/:listaPrecioId/detalles` | lectura |
| GET | `/catalogo/listas-precio/:listaPrecioId/detalles/:itemId` | lectura; `404` si el ítem no tiene precio |
| PUT | `/catalogo/listas-precio/:listaPrecioId/detalles` | `x-usuario-id` para auditoría; precio decimal no negativo con hasta 4 decimales |

### Ventas y DTE (Fase 3)

| Método | Ruta | Observación |
| :----- | :--- | :---------- |
| POST | `/ventas/cotizaciones` | `x-usuario-id` para auditoría |
| GET | `/ventas/cotizaciones` | lectura |
| GET | `/ventas/cotizaciones/:id` | lectura |
| POST | `/ventas/cotizaciones/:id/aprobar` | `x-usuario-id` para auditoría |
| POST | `/ventas/cotizaciones/:id/anular` | `x-usuario-id` para auditoría |
| POST | `/ventas/ordenes` | exceso de crédito exige `venta.credito.aprobar` (RN-VEN-01) |
| GET | `/ventas/ordenes` | lectura |
| GET | `/ventas/ordenes/:id` | lectura |
| POST | `/ventas/ordenes/:id/confirmar` | `x-usuario-id` para auditoría |
| POST | `/ventas/ordenes/:id/anular` | `x-usuario-id` para auditoría |
| POST | `/ventas/facturas/series` | `x-usuario-id` para auditoría |
| GET | `/ventas/facturas/series` | lectura |
| POST | `/ventas/facturas` | correlativo atómico; emite factura CF/CCF inmutable |
| GET | `/ventas/facturas` | lectura |
| GET | `/ventas/facturas/:id` | lectura |
| POST | `/ventas/facturas/:id/anular` | `x-usuario-id` para auditoría |
| POST | `/ventas/notas` | nota de crédito/débito referenciada a una factura |
| GET | `/ventas/notas` | lectura; filtro `?facturaId=` |
| POST | `/dte/transmisiones` | `x-usuario-id`; registra el resultado del adaptador |
| GET | `/dte/transmisiones` | filtros `?documentoTipo=venta_factura&documentoId=` |

Los permisos `venta.crear`, `venta.credito.aprobar`, `venta.emitir`, `venta.anular` y `venta.nota` están sembrados en RBAC; hoy RN-VEN-01 es la regla que los aplica desde el caso de uso. El adaptador DTE configurado es `noop`: registra la transmisión en contingencia sin enviar a Hacienda.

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
