# Arquitectura de Aplicación Web: Desarrollo Local con Migración a Google Cloud

> **Versión 2 — decisiones aplicadas.** Stack fijado en **Fastify + Drizzle ORM + PostgreSQL**, frontend **separado**, y correcciones de migración limpia (Cloud SQL por socket, migraciones como Job, `.dockerignore`, dev/prod targets, health/ready, config validada).

Este documento define la arquitectura, el stack tecnológico y los lineamientos operativos para desarrollar una aplicación web en **entorno local mediante contenedores** hoy, garantizando una transición limpia, sin fricciones y sin reescritura de lógica de negocio hacia **Google Cloud** (**Cloud Run**, **Cloud SQL** y **Cloud Storage**) en el futuro.

---

## 1. Opción de Arquitectura y Stack Tecnológico

La solución se basa en **contenedores Docker** ejecutando un backend **Node.js + TypeScript** sobre **Arquitectura Hexagonal (Puertos y Adaptadores)**, respaldado por **PostgreSQL**. El frontend se despliega como un servicio independiente.

| Componente | Entorno Local (Actual) | Destino en Google Cloud (Futuro) | Justificación |
| :--- | :--- | :--- | :--- |
| **Runtime & Lenguaje** | Node.js (v22 LTS) + TypeScript | Node.js (v22 LTS) + TypeScript | Tipado estricto, alto rendimiento I/O y ecosistema maduro. |
| **Arquitectura de Software** | Arquitectura Hexagonal (Puertos y Adaptadores) | Arquitectura Hexagonal (sin cambios) | Aísla el dominio y los casos de uso de la infraestructura externa. |
| **Framework HTTP** | **Fastify** | Fastify | Validación por *schema* y logs (`pino`) integrados; menor overhead que Express. |
| **Acceso a Datos (ORM)** | **Drizzle ORM** + `postgres.js` | Drizzle ORM (sin cambios) | Librería fina sin *engine* binario: imagen chica, *cold start* rápido y encaje natural en `infrastructure/`. |
| **Validación de Entrada / Config** | **Zod** | Zod | DTOs de entrada y validación de variables de entorno al arranque (*fail-fast*). |
| **Logging** | **pino** → `stdout`/`stderr` JSON | pino → `stdout`/`stderr` JSON | Observabilidad estándar (12-Factor); Cloud Run captura stdout. |
| **Empaquetado y Cómputo** | Docker + Docker Compose | **Google Cloud Run** | Paridad total entre local y nube; escalado automático y pago por uso. |
| **Base de Datos Relacional** | PostgreSQL 16 (Contenedor + Volumen) | **Cloud SQL for PostgreSQL** | SQL estándar; migración por cadena de conexión + socket de Cloud SQL (ver §5.1). |
| **Almacenamiento de Archivos** | Sistema de archivos local (Volumen Docker) | **Google Cloud Storage (GCS)** | Desacoplado detrás de `FileStoragePort` (ver §5.2). |
| **Frontend** | Contenedor/servicio separado | Otro servicio de Cloud Run o CDN | Mantiene el backend como API pura; escalado y despliegue independientes. |
| **Configuración y Secretos** | Archivo `.env.local` | Variables de entorno + **Secret Manager** | Cero credenciales hardcodeadas en el código fuente. |
| **Testing** | Vitest + *contract tests* de puertos | Igual | La paridad local↔nube se garantiza por contrato, no por fe. |

> **Decisión de ORM:** se elige Drizzle por su bajo acoplamiento al framework y ausencia de binarios nativos. Prisma queda como alternativa solo si el equipo prioriza *schema-first*; en ese caso usar `node:22-slim` y `prisma generate` en el *builder*.
>
> **Decisión de frontend:** separado del backend. Si en el futuro se necesita un único deploy para una app pequeña, usar Fastify + HTMX/server templates, **no** incrustar un framework SSR dentro del mismo contenedor del núcleo hexagonal.

---

## 2. Decisiones Clave para un Salto Limpio a Google Cloud

Para que la migración de local a Google Cloud sea un cambio de configuración y despliegue (y no una refactorización), se establecen estos principios obligatorios desde el día uno:

1. **Contenerización desde el inicio:** Toda la aplicación se empaqueta en un `Dockerfile` multi-etapa. El mismo artefacto que corre en local es el que se despliega en **Cloud Run**.
2. **Cómputo sin estado (*Stateless*):** Los contenedores son efímeros. Ninguna sesión, archivo subido o estado crítico vive en la memoria del proceso ni en el disco del contenedor. En Cloud Run solo `/tmp` es escribible y efímero.
3. **Configuración externalizada (12-Factor App):** Puertos, URLs de base de datos, credenciales y proveedor de almacenamiento se inyectan por variables de entorno.
4. **Inversión de dependencias (Puertos y Adaptadores):** El núcleo desconoce si habla con un disco local o con GCS. Solo conoce interfaces en la capa de aplicación.
5. **Observabilidad estándar:** Logs estructurados a `stdout`/`stderr` y **dos** endpoints: `GET /health` (liveness, sin dependencias) y `GET /ready` (readiness, con *ping* a la base).
6. **Configuración validada al arranque:** Un esquema Zod valida `process.env` antes de iniciar; si falta o es inválido, el proceso falla rápido y no arranca a medias.
7. **Proveedor de almacenamiento *fail-closed*:** En producción, `STORAGE_PROVIDER=local` es un error fatal; no se permite persistir en disco del contenedor.
8. **Migraciones desacopladas del arranque:** Las migraciones se ejecutan como paso previo (Cloud Run Job / servicio en compose), nunca en el *startup* de la app.

---

## 3. Flujo de Evolución: De Local a Google Cloud

### Fase 1: Desarrollo en Entorno Local
* Se orquesta el stack con `docker-compose.yml`: **app (target `development` + hot reload)** + **PostgreSQL** + **servicio `migrate`** que aplica migraciones antes de levantar la app.
* Los datos de PostgreSQL y los archivos subidos persisten en volúmenes nombrados (`postgres_data`, `local_uploads`).
* Configuración en `.env.local` (excluido de Git) derivado de `.env.example`.

### Fase 2: Preparación para la Nube (Checklist Pre-Despliegue)
* **Puerto dinámico y binding:** el servidor escucha en `0.0.0.0:${PORT}` (por defecto `8080`). *No* en `localhost`.
* **Plataforma de imagen:** Cloud Run solo acepta `linux/amd64`. Si se construye en Apple Silicon, usar `--platform linux/amd64` o construir en Cloud Build.
* **`.dockerignore` presente** (evita filtrar `.env.local` y `node_modules` al *build context*).
* **Seguridad del contenedor:** la imagen de producción compila TS a JS, instala solo dependencias de producción (`npm ci --omit=dev`) y corre con usuario `non-root`.
* **Cierre controlado (*Graceful Shutdown*):** `SIGTERM`/`SIGINT` → dejar de aceptar conexiones, drenar, cerrar el *pool* de PostgreSQL y salir dentro de la ventana de gracia de Cloud Run.
* **Healthchecks:** `/health` (liveness) y `/ready` (DB). Cloud Run usa una *startup probe* apuntando a `/health`.
* **Pool de conexiones acotado:** `DB_POOL_MAX` bajo (5–10) por instancia; Cloud Run escala horizontalmente y satura `max_connections` de Cloud SQL si cada instancia abre un pool grande.

### Fase 3: Despliegue en Google Cloud
1. **Base de datos:** aprovisionar **Cloud SQL for PostgreSQL** (backups automáticos + PITR), correr migraciones vía **Cloud Run Job**.
2. **Almacenamiento:** crear un bucket **privado** en GCS.
3. **Secretos:** registrar `DATABASE_URL` y claves API en **Secret Manager**.
4. **Despliegue:** construir/publicar en **Artifact Registry** y desplegar en **Cloud Run** con `STORAGE_PROVIDER=gcs`, nombre del bucket, enlace a Cloud SQL y **permisos IAM** de la cuenta de servicio.

---

## 4. Estructura de la Solución y Capas (Arquitectura Hexagonal)

### 4.1 Organización de Directorios

```text
TiendaAlcidez/
├── .dockerignore                # Contexto de build limpio (obligatorio)
├── .env.example                 # Plantilla documentada de variables de entorno
├── .gitignore                   # Ignora node_modules, dist, .env.local y datos locales
├── Dockerfile                   # Multi-etapa: deps → builder → prod-deps → runner (+ migrator)
├── Dockerfile.dev               # Target de desarrollo con hot reload
├── docker-compose.yml           # Orquestación local (App + PostgreSQL + migrate)
├── package.json
├── tsconfig.json
├── drizzle.config.ts            # Configuración de drizzle-kit
├── drizzle/                     # Migraciones SQL generadas por drizzle-kit
└── src/
    ├── main.ts                  # Composition Root + bootstrap + graceful shutdown
    ├── domain/                  # CAPA DE DOMINIO (núcleo puro)
    │   ├── entities/
    │   └── value-objects/
    ├── application/             # CAPA DE APLICACIÓN (casos de uso y contratos)
    │   ├── ports/               # FileStoragePort, UserRepository, ...
    │   └── use-cases/
    ├── infrastructure/          # CAPA DE INFRAESTRUCTURA (adaptadores)
    │   ├── persistence/         # schema Drizzle + implementación de repositorios
    │   ├── storage/             # LocalFileStorage y GcsFileStorage
    │   └── config/              # env (Zod) + factory de adaptadores
    ├── interfaces/              # CAPA DE INTERFAZ / ENTRADA
    │   └── http/                # Rutas Fastify, /health, /ready, /files
    └── tests/
        ├── unit/                # Dominio y casos de uso
        ├── integration/         # Adaptadores contra PostgreSQL real
        └── contract/            # FileStoragePort contra Local y GCS
```

### 4.2 Responsabilidades por Capa y Adaptación por Entorno

| Capa | Responsabilidad | En Entorno Local | En Google Cloud |
| :--- | :--- | :--- | :--- |
| **Dominio** (`domain/`) | Entidades, reglas y lógica pura. Cero dependencias de frameworks o SDKs cloud. | Sin cambios. | Sin cambios. |
| **Aplicación** (`application/`) | Casos de uso y definición de puertos (repositorio y almacenamiento). | Sin cambios. | Sin cambios. |
| **Infraestructura** (`infrastructure/`) | Implementación técnica de puertos: queries Drizzle, clientes de storage, config. | PostgreSQL en contenedor; escribe en `/data/uploads`. | Cloud SQL; escribe en GCS. |
| **Interfaces** (`interfaces/`) | Rutas HTTP Fastify, validación de entrada, auth y respuestas. | `http://localhost:8080`. | Servicio Cloud Run con HTTPS automático. |

> **Composition Root:** vive en `src/main.ts` (bootstrap). Lee la config validada, instancia los adaptadores según entorno y los inyecta en los casos de uso. Es el único lugar que conoce implementaciones concretas.

---

## 5. Detalle de Componentes Críticos

### 5.1 Base de Datos: PostgreSQL y Cloud SQL

* **Local:** imagen oficial `postgres:16-alpine` en `docker-compose.yml`, con `healthcheck` (`pg_isready`). La app espera a que la DB esté saludable y a que `migrate` termine.
* **Nube:** **Cloud SQL for PostgreSQL**. **La conexión NO es transparente por sí sola:** el host `db` de compose no existe en Cloud Run. Opciones:

  ```env
  # Opción A — socket Unix de Cloud SQL (recomendada con `pg`/postgres.js)
  DATABASE_URL=postgresql://app_user:PASS@localhost/tienda_alcidez?host=/cloudsql/PROJECT:REGION:INSTANCE&connection_limit=5

  # Opción B — Cloud SQL Node.js Connector (IAM / Auth Proxy programático)
  # configura el connector en infrastructure/persistence en lugar de un host
  ```

* **Pooling:** serverless escala horizontalmente. Fijar `DB_POOL_MAX` (≈5) por instancia, acotar `max-instances` en Cloud Run, o interponer PgBouncer (requiere VPC). Sin esto, `max_connections` de Cloud SQL se agota.
* **Migraciones:** ver §7. **Nunca** `migrate` en el arranque de la app con N réplicas.
* **Operación:** backups automáticos + recuperación a punto en el tiempo (PITR) habilitados desde el día uno.

### 5.2 Almacenamiento de Archivos (`FileStoragePort`)

El puerto se define en `src/application/ports/FileStoragePort.ts` y **no debe filtrar GCS al contrato**:

```ts
export interface FileStoragePort {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  getDownloadUrl(key: string, ttlSeconds: number): Promise<string>;
  delete(key: string): Promise<void>;
}
```

* **`LocalFileStorage`:** guarda en `STORAGE_LOCAL_PATH` (`/data/uploads`). `getDownloadUrl` devuelve una ruta de la propia app (p. ej. `/files/:key`) servida con autenticación, **no** una URL firmada.
* **`GcsFileStorage`:** usa `@google-cloud/storage`; `getDownloadUrl` genera una *Signed URL* temporal. Requiere que la cuenta de servicio tenga `iam.serviceAccounts.signBlob` (`roles/iam.serviceAccountTokenCreator`), no solo permisos sobre el bucket.
* **Selección dinámica:** en el Composition Root según `STORAGE_PROVIDER` (`local` | `gcs`).
* **Garantía de paridad:** una suite de **contract tests** corre los mismos casos contra ambos adaptadores (ver §8). Es lo que hace real la abstracción.

### 5.3 Configuración y Secretos

* **Contrato `.env.example`** (ver archivo en la raíz del proyecto).
* **Validación al arranque** con Zod: `DATABASE_URL`, `PORT`, `STORAGE_PROVIDER`, `DB_POOL_MAX`, etc. Si `NODE_ENV=production` y `STORAGE_PROVIDER=local` → error fatal. Si `STORAGE_PROVIDER=gcs` y falta `GCS_BUCKET_NAME` → error fatal.
* **Local:** copiar `.env.example` a `.env.local`.
* **Google Cloud:** variables no sensibles en la revisión de Cloud Run; `DATABASE_URL` y llaves privadas desde **Secret Manager**. En Cloud Run se usa la *service account* del servicio (ADC): **no** setear `GOOGLE_APPLICATION_CREDENTIALS` ni empaquetar claves.

### 5.4 Health y Graceful Shutdown

* `GET /health`: responde `200` sin tocar la base. Es la *startup probe* de Cloud Run.
* `GET /ready`: hace `SELECT 1`; `503` si la DB no responde. Para monitoreo/readiness externa; **no** reiniciar la instancia por un *blip* de DB.
* `SIGTERM`/`SIGINT`: dejar de aceptar conexiones → drenar requests en curso → `pool.end()` → `process.exit(0)`. Cloud Run otorga ~10 s por defecto (configurable).

---

## 6. Plantillas Base de Contenedores

> Los archivos reales están en la raíz del proyecto: `.dockerignore`, `Dockerfile`, `Dockerfile.dev`, `docker-compose.yml`, `.env.example`. Requieren que `package.json` defina los scripts `dev` (`tsx watch src/main.ts`), `build` (`tsc`), `start` (`node dist/main.js`) y `db:migrate` (`drizzle-kit migrate`).

### 6.1 `.dockerignore`

```dockerignore
node_modules
dist
.git
.gitignore
.env
.env.*
!.env.example
*.log
coverage
.local
Docs
```

### 6.2 `Dockerfile` (multi-etapa: prod + migrator)

Separar `deps` (todas las dependencias), `builder` (compila TS), `prod-deps` (solo producción) y `runner` (imagen final). El target `migrator` conserva `drizzle-kit` + migraciones para el Cloud Run Job.

### 6.3 `Dockerfile.dev` (desarrollo con hot reload)

Target `development` con todas las dependencias y `npm run dev`; compose monta `./src` para recarga en caliente.

### 6.4 `docker-compose.yml` (Entorno Local)

* **Sin** bloque `environment` que pise `.env.local` (toda la config viene del `env_file`).
* Servicio `migrate` que corre antes del `app` (`depends_on: service_completed_successfully`).
* `healthcheck` del app contra `/health`.
* Target `development` + bind mount de `src` para DX.

---

## 7. Migraciones y Despliegue

* **Local:** servicio `migrate` en compose ejecuta `npm run db:migrate` antes de la app.
* **Nube:** **Cloud Run Job** con la imagen del target `migrator` (`npm run db:migrate`). Se ejecuta en el pipeline/CD antes de desplegar la nueva revisión. Nunca dentro del contenedor de la app.
* **Idempotencia:** las migraciones de `drizzle-kit` son ordenadas y rastreables; aplicarlas una sola vez por release evita *races* y *locks*.

---

## 8. Estrategia de Testing

| Nivel | Qué cubre | Herramienta |
| :--- | :--- | :--- |
| **Unit** | Reglas de dominio y casos de uso con puertos mockeados. | Vitest |
| **Integration** | Repositorios Drizzle contra PostgreSQL real (contenedor efímero). | Vitest + Testcontainers |
| **Contract** | `FileStoragePort` ejecutado contra `LocalFileStorage` **y** `GcsFileStorage`. | Vitest |
| **HTTP** | Rutas Fastify, validación Zod, `/health` y `/ready`. | Vitest + `fastify.inject` |

El *contract test* del storage es el que garantiza que la abstracción no se rompe al cambiar de entorno.

---

## 9. Permisos IAM (cuenta de servicio de Cloud Run)

| Recurso | Rol mínimo |
| :--- | :--- |
| Cloud SQL | `roles/cloudsql.client` |
| GCS (bucket privado) | `roles/storage.objectAdmin` |
| Signed URLs | `roles/iam.serviceAccountTokenCreator` |
| Secret Manager | `roles/secretmanager.secretAccessor` |

---

## 10. Riesgos Residuales y Próximos Pasos

* **Frontend separado:** definir hosting (servicio Cloud Run o CDN) y estrategia de auth/CORS.
* **Scaffold pendiente:** crear `package.json`, `tsconfig.json`, `drizzle.config.ts` y `src/` para que los contenedores construyan.
* **Observabilidad avanzada:** evaluar OpenTelemetry para trazas distribuidas (opcional, no bloqueante).
