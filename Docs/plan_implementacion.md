# Plan de Implementación por Fases — Módulos Core ERP

> **Base:** `Docs/modelo_datos_v2.md` y la arquitectura hexagonal de `Docs/arquitectura_local_a_google_cloud.md`.
> **Estrategia:** entregas verticales por fase, cada una con código + tests + migración en commits atómicos (español, Conventional Commits).
> **Estado:** Fase 1 completa (T1-T9); Fases 2-4 con desglose detallado de Fase 2.

---

## Fase 1 — Catálogos y maestros (siguiente)

Objetivo: poder dar de alta catálogos, clientes y proveedores con validación fiscal, RBAC de aprobación de crédito y auditoría.

### Tareas

| ID | Tarea | Entregables | Aceptación |
| :--- | :--- | :--- | :--- |
| **T1** | Enums y utilidades base | Enums Postgres; `Money` (centavos); validadores NIT/NRC/DUI/pasaporte; helper de fechas | Tests unitarios de validadores y `Money`; `npm test` verde |
| **T2** | Catálogos | `pais`, `departamento`, `municipio`, `moneda`, `banco`, `zona`, `categoria_cliente`, `categoria_proveedor`, `impuesto`, `lista_precio` + migración + seeds | `db:migrate` aplica; seeds idempotentes; lectura por repositorio |
| **T3** | RBAC mínimo | `usuario`, `rol`, `permiso`, `usuario_rol`, `rol_permiso` + seeds de roles/permisos | Guard de permiso reutilizable con tests |
| **T4** | Auditoría transversal | Columnas de auditoría + `audit_log` append-only + repositorio de auditoría | Cambios sobre maestros dejan registro en `audit_log` |
| **T5** | Cliente (dominio + persistencia) | Entidad `Cliente`, value objects, repositorio Drizzle, migración con checks y únicos parciales | Alta/edición/consulta contra PostgreSQL real (integración) |
| **T6** | Cliente (casos de uso + HTTP) | Crear/editar/consultar; cambio de crédito con `cliente.credito.aprobar`; transición de estado; rutas Fastify + Zod | Tests HTTP con `fastify.inject`; RBAC deniega sin permiso |
| **T7** | Proveedor (dominio + persistencia) | Entidad `Proveedor`, contactos, direcciones, cuentas bancarias; migración | Integración contra PostgreSQL real |
| **T8** | Proveedor (casos de uso + HTTP) | CRUD; homologación de cuenta con `proveedor.cuenta.aprobar`; cifrado de `numero_cuenta` | Tests HTTP/RBAC; cuenta no homologada rechazada en flujo posterior |
| **T9** | Cierre Fase 1 | Seeds completos, README de arranque, verificación `docker compose` end-to-end | `docker compose up --build` sano; `/health` y `/ready` en verde |

### Reglas a cubrir en Fase 1

- **RN-CLI-01:** base para bloquear venta a crédito (se aplica en Fase 3, aquí se expone `estado`).
- **RN-CLI-02:** cambio de límite/plazo exige permiso RBAC y deja historial.
- **RN-PROV-02:** cuentas bancarias deben estar homologadas antes de usarse en pagos (Fase 4).
- Unicidad e integridad de identificadores fiscales.

### Fuera de alcance Fase 1

Compras, Ventas, DTE, CxC, CxP, inventario, autenticación completa (login/SSO), UI de administración RBAC.

---

## Fase 2 — Compras

Objetivo: requisiciones, órdenes de compra, recepciones y facturas de proveedor con 3-way matching y generación de CxP.

### Tareas

| ID | Tarea | Entregables | Aceptación |
| :--- | :--- | :--- | :--- |
| **T10** | Ítem maestro + parámetros | Tablas `item` y `parametro_sistema`; migración; seed `tolerancia_matching_pct` (2%); puerto + repositorio Drizzle + integración | `db:migrate`/`db:seed` aplican; lectura de ítems y parámetro contra PostgreSQL real |
| **T11** | Requisición (dominio + persistencia) | Entidad `CompraRequisicion` + detalles; estados `borrador`→`pendiente_aprobacion`→`aprobado`/`anulado`; migración | Integración contra PostgreSQL real |
| **T12** | Requisición (casos de uso + HTTP) | Crear/editar/aprobar/anular con `compra.requisicion.crear`/`compra.requisicion.aprobar`; rutas Fastify + Zod | Tests HTTP/RBAC |
| **T13** | Orden de compra (dominio + persistencia) | Entidad `CompraOrden` + líneas (ítem, cantidad, precio unitario, impuesto, descuento, subtotal); totales con `Money`; migración | Integración contra PostgreSQL real |
| **T14** | Orden de compra (casos de uso + HTTP) | Crear/aprobar/anular; RN-PROV-01 (proveedor inactivo/bloqueado no se autoriza); inmutabilidad con recepciones/facturas; rutas | Tests HTTP/RBAC + regla RN-PROV-01 |
| **T15** | Recepción de mercadería | Entidad `CompraRecepcion` + detalles ligados a líneas de OC; recepción total/parcial; actualiza estado de OC; transaccional | Integración; no excede cantidad ordenada |
| **T16** | Factura de proveedor + 3-way matching + CxP | `compra_factura`/`_detalle` + puente `compra_factura_orden`; `numero_factura_proveedor` único por proveedor; RN-COM-01 tolerancia; RN-COM-02 genera `cxp_documento` a crédito | Integración: discrepancia dentro/fuera de tolerancia; CxP con vencimiento correcto |
| **T17** | Cierre Fase 2 | Seeds de permisos `compra.*`; docs/README; verificación `docker compose` end-to-end | Flujo requisición→OC→recepción→factura→CxP sano |

### Reglas a cubrir en Fase 2

- **RN-PROV-01:** no se autoriza OC de proveedor `inactivo` o `bloqueado`.
- **RN-COM-01:** factura fuera de tolerancia (>2% configurable) → estado `revision_discrepancia`.
- **RN-COM-02:** factura a crédito genera CxP con vencimiento = emisión + días de plazo del proveedor.
- Inmutabilidad de OC con recepciones o facturas vinculadas.

**Gate de salida:** 3-way matching probado con discrepancias dentro/fuera de tolerancia; CxP con vencimiento correcto.

---

## Fase 3 — Ventas y DTE

1. Ítems y listas de precio por cliente/categoría.
2. Cotizaciones con vigencia y conversión a orden.
3. Órdenes con validación de crédito (RN-VEN-01, incluyendo órdenes confirmadas no facturadas).
4. Series y correlativos fiscales con generación atómica sin huecos.
5. Facturación (Consumidor Final, CCF) con inmutabilidad.
6. Notas de crédito/débito.
7. Integración DTE (firma, transmisión, estados, contingencia) vía `DtePort`.
8. Generación de CxC al facturar a crédito.

**Gate de salida:** correlativos sin duplicados bajo concurrencia; factura emitida no se elimina; CxC correcto.

---

## Fase 4 — Finanzas (CxC/CxP)

1. Aging y mora; suspensión automática (RN-CLI-03) con umbral configurable.
2. Cobros y pagos con aplicación a documentos.
3. Transferencias restringidas a cuentas homologadas (RN-PROV-02).
4. Conciliación y reportes.

---

## Estrategia de pruebas

| Nivel | Qué cubre |
| :--- | :--- |
| **Unit** | Value objects (NIT/DUI/Money), reglas de dominio, máquinas de estado. |
| **Integration** | Repositorios Drizzle contra PostgreSQL efímero. |
| **HTTP** | Rutas Fastify + validación Zod + RBAC (`fastify.inject`). |
| **Contract** | Adaptadores de storage (ya existe) y `DtePort` (Fase 3). |

## Riesgos y mitigaciones

| Riesgo | Mitigación |
| :--- | :--- |
| Concurrencia en límite de crédito | Transacción + lock; validar contra saldo comprometido. |
| Correlativos fiscales duplicados | Secuencia atómica por serie + unique constraint. |
| `numeric` de Drizzle llega como `string` | `Money` en centavos; conversión explícita en el borde. |
| Cambios de esquema frecuentes | Migraciones versionadas; nunca editar migración aplicada. |
| Datos sensibles (cuentas bancarias) | Cifrado en reposo + permiso RBAC + auditoría. |

## Regla de commits

Un commit por unidad de trabajo revisable, en español y Conventional Commits (`feat`, `fix`, `chore`, `test`, `docs`). Cada migración y su(s) test(s) viven en el mismo commit que el comportamiento. No se hace `push` sin verificación local (`typecheck`, `test`, `build`).
