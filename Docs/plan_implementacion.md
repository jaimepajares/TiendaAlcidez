# Plan de Implementación por Fases - Módulos Core ERP

> **Base:** `Docs/modelo_datos_v2.md` y la arquitectura hexagonal de `Docs/arquitectura_local_a_google_cloud.md`.
> **Estrategia:** entregas verticales por fase, cada una con código + tests + migración en commits atómicos (español, Conventional Commits).
> **Estado:** Fase 1 completa (T1-T9). Fase 2 completa (T10-T17). Fase 3 completa (T18-T24). Fase 4 completa (T25-T28).

---

## Fase 1 - Catálogos y maestros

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

### Reglas cubiertas en Fase 1

- **RN-CLI-01:** base para bloquear venta a crédito (se aplica en Fase 3, aquí se expone `estado`).
- **RN-CLI-02:** cambio de límite/plazo exige permiso RBAC y deja historial.
- **RN-PROV-02:** cuentas bancarias deben estar homologadas antes de usarse en pagos (Fase 4).
- Unicidad e integridad de identificadores fiscales.

---

## Fase 2 - Compras (completada)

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
| **T17** | Cierre Fase 2 | Seeds de permisos `compra.*`; docs/README; verificación local (`typecheck`/`test`/`build`) | Flujo requisición→OC→recepción→factura→CxP cubierto por pruebas de integración |

### Reglas cubiertas en Fase 2

- **RN-PROV-01:** no se autoriza OC de proveedor `inactivo` o `bloqueado`.
- **RN-COM-01:** factura fuera de tolerancia (>2% configurable, `tolerancia_matching_pct`) → estado `revision_discrepancia`.
- **RN-COM-02:** factura a crédito genera CxP con vencimiento = emisión + días de plazo del proveedor.
- Inmutabilidad de OC con recepciones o facturas vinculadas.

**Gate de salida:** 3-way matching probado con discrepancias dentro/fuera de tolerancia; CxP con vencimiento correcto. Verificado con `npm run typecheck && npm test && npm run build` (integración real se ejecuta con `TEST_DATABASE_URL`).

---

## Fase 3 - Ventas y DTE (completada)

Objetivo: cotizaciones, órdenes de venta con validación de crédito, facturación fiscal con correlativos atómicos e inmutables, notas y CxC, e integración DTE por puerto.

### Tareas

| ID | Tarea | Entregables | Aceptación |
| :--- | :--- | :--- | :--- |
| **T18** | Lista de precios por ítem | `lista_precio_detalle` + migración + repo + integración + API HTTP + pestaña en catálogo | Upsert/listado/búsqueda por lista/ítem |
| **T19** | Cotización de venta | Entidad `VentaCotizacion` + detalles; vigencia y transición a convertida; migración | Integración contra PostgreSQL real |
| **T20** | Orden de venta + RN-VEN-01 | Entidad `VentaOrden` + CxC documento mínimo; validación de crédito (saldo CxC + confirmadas no facturadas + nueva orden) con aprobación `venta.credito.aprobar`; migración | Integración: excede límite exige aprobación; dentro de límite permite |
| **T21** | Serie/correlativo + factura | `venta_serie` + `venta_factura`/detalle; correlativo atómico (`UPDATE...RETURNING`); factura CF/CCF inmutable (emitida/anulada) | Integración: correlativos únicos bajo concurrencia; serie agotada rechazada; factura no se elimina |
| **T22** | CxC + notas | Factura a crédito genera `cxc_documento` en la misma transacción (RN-VEN-02); notas crédito/débito referencian factura; migración | Integración: CxC correcto; notas vinculadas a factura |
| **T23** | DTE puerto/noop | `DtePort` + `NoopDteAdapter` + `dte_transmision` (pendiente/enviado/aceptado/rechazado/contingencia) + API HTTP + pestaña en facturación | Test unitario del adaptador noop |
| **T24** | Cierre Fase 3 | Permisos `venta.*` sembrados, README con las APIs de Fase 3, verificación local | `typecheck`/`test`/`build` en verde |

### Reglas cubiertas en Fase 3

- **RN-VEN-01:** orden a crédito bloqueada si excede límite; exceso requiere permiso `venta.credito.aprobar`.
- **RN-VEN-02:** factura a crédito genera CxC automáticamente.
- Correlativos fiscales atómicos sin duplicados; factura emitida no se elimina (solo anula).

**Gate de salida:** correlativos sin duplicados bajo concurrencia; factura emitida no se elimina; CxC correcto. Verificado con `npm run typecheck && npm test && npm run build` (integración real con `TEST_DATABASE_URL`).

---

## Fase 4 - Finanzas (CxC/CxP) (completada)

Objetivo: control de mora/suspensión de crédito, cobros/pagos aplicados a documentos y consultas de pendientes.

### Tareas

| ID | Tarea | Entregables | Aceptación |
| :--- | :--- | :--- | :--- |
| **T25** | Aging + RN-CLI-03 | `EvaluarMoraCxc` + repositorio finanzas + tablas cobro/pago (migración 0016) + parámetro `dias_mora_suspension_credito` | Integración: CxC vencida suspende cliente y registra auditoría; umbral configurable |
| **T26** | Cobros CxC | `RegistrarCobroCxc` + aplicación a documento | Integración: saldo parcial/pagado y rechazo por exceso |
| **T27** | Pagos CxP + RN-PROV-02 | `RegistrarPagoCxp` + validación de cuenta homologada | Integración: transferencia solo a cuenta homologada del proveedor; rechazos |
| **T28** | Reportes + cierre | `ConsultarAgingCxc`/`ConsultarCxpPendientes` + permisos finanzas + README/plan | `typecheck`/`test`/`build` en verde |

### Reglas cubiertas en Fase 4

- **RN-CLI-03:** CxC vencida dispara evaluación y suspensión automática de crédito (umbral configurable).
- **RN-PROV-02:** transferencia solo a cuenta bancaria homologada del proveedor.

**Gate de salida:** aging y suspensión aplicados; cobros/pagos actualizan saldos; transferencia no homologada rechazada. Verificado con `npm run typecheck && npm test && npm run build`.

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
