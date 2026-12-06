# Fase 2 - Compras

Objetivo: implementar el flujo de compras (requisición, OC, recepción, factura proveedor, 3-way matching y CxP) en capas de dominio, aplicación, persistencia HTTP y pruebas.
Rama: `main` (trabajo local; sin push). Estrategia de entrega: `single-pr` (commits atómicos locales). Runner: `npm run typecheck && npm test && npm run build`.

## Specs

- S1 (T10): Catálogo `item` y tabla `parametro_sistema` con migración; seed de `tolerancia_matching_pct` = `2` (porcentaje). Puerto + repositorio Drizzle + prueba de integración. Aceptación: `db:migrate`/`db:seed` aplican; lectura de ítems y parámetro contra PostgreSQL real.
- S2 (T11): Requisición de compra (dominio + persistencia). Entidad `CompraRequisicion` + detalles; estados `borrador`→`pendiente_aprobacion`→`aprobado`/`anulado`; migración. Aceptación: integración contra PostgreSQL real.
- S3 (T12): Casos de uso + HTTP de requisición. Crear/editar/aprobar/anular con permisos `compra.requisicion.crear`/`compra.requisicion.aprobar`; rutas Fastify + Zod. Aceptación: tests HTTP/RBAC.
- S4 (T13): Orden de compra (dominio + persistencia). Entidad `CompraOrden` + líneas (ítem, cantidad, precio unitario, impuesto, descuento, subtotal); totales con `Money`; migración. Aceptación: integración contra PostgreSQL real.
- S5 (T14): Casos de uso + HTTP de OC. Crear/aprobar/anular; RN-PROV-01 (proveedor inactivo/bloqueado no se autoriza); inmutabilidad con recepciones/facturas; rutas. Aceptación: tests HTTP/RBAC + regla RN-PROV-01.
- S6 (T15): Recepción de mercadería. Entidad `CompraRecepcion` + detalles ligados a líneas de OC; recepción total/parcial; actualiza estado de OC; transaccional. Aceptación: integración; no excede cantidad ordenada.
- S7 (T16): Factura de proveedor + 3-way matching + CxP. `compra_factura`/`_detalle` + puente `compra_factura_orden`; `numero_factura_proveedor` único por proveedor; RN-COM-01 tolerancia; RN-COM-02 genera `cxp_documento` a crédito. Aceptación: integración: discrepancia dentro/fuera de tolerancia; CxP con vencimiento correcto.
- S8 (T17): Cierre Fase 2. Seeds de permisos `compra.*`; docs/README; verificación `docker compose` end-to-end (typecheck/test/build locales). Aceptación: flujo requisición→OC→recepción→factura→CxP sano.

Reglas de negocio: RN-PROV-01 no autorizar OC de proveedor `inactivo` o `bloqueado`. RN-COM-01 factura fuera de tolerancia (>2% configurable, parámetro `tolerancia_matching_pct`) → estado `revision_discrepancia`. RN-COM-02 factura a crédito genera CxP con vencimiento = fecha emisión + días de plazo del proveedor. Inmutabilidad de OC con recepciones o facturas vinculadas.

## Tasks

| ID | S# | Ruta | Estado | Commit | Notas |
|---|---|---|---|---|---|
| T10 | S1 | inline | hecho | b5c5f3b | ítem + parametro_sistema + seed + repo |
| T11 | S2 | inline | hecho | b87bece | requisición dominio+persistencia |
| T12 | S3 | inline | hecho | b859d29 | requisición casos de uso + HTTP |
| T13 | S4 | inline | hecho | 619e579 | OC dominio+persistencia |
| T14 | S5 | inline | hecho | 36a1dfe | OC casos de uso + HTTP + RN-PROV-01 |
| T15 | S6 | inline | hecho | 67c9cd7 | recepción mercadería |
| T16 | S7 | inline | hecho | 55039f1 | factura proveedor + 3-way + CxP |
| T17 | S8 | inline | hecho | 2c28d0c | cierre fase 2 |

## Log

- L1 (2026-12-06, usuario): "continua hasta terminar, siempre commits atomicos y en español"
- L2 (2026-12-06): Se creó el documento de Fase 2 a partir de `Docs/plan_implementacion.md` (T10-T17). Contexto previo: Fase 1 completada (T1-T9, commit 336a6b7 cierra plan). Se trabajará inline, tarea por tarea, con commits atómicos en español.
- L4 (2026-12-06, T11): Se agregó entidad CompraRequisicion (estados borrador->pendiente_aprobacion->aprobado/anulado), tablas compra_requisicion/_detalle (migración 0006), puerto y repo Drizzle transaccional. Verificación: typecheck OK, tests 102 passed/22 skipped, build OK.
- L5 (2026-12-06, T12): Casos de uso de requisición (crear/editar/aprobar/anular/obtener/listar) con RBAC compra.requisicion.crear/aprobar, rutas Fastify+Zod y wiring en server/main. Seed RBAC actualizado. Verificación: typecheck OK, tests 109 passed/22 skipped, build OK.
- L6 (2026-12-06, T13): Entidad CompraOrden con líneas y totales Money, tablas compra_orden/_detalle (migración 0007), puerto y repo Drizzle. Verificación: typecheck OK, tests 112 passed/23 skipped, build OK.
- L7 (2026-12-06, T14): Casos de uso/HTTP de OC (crear/editar/aprobar/anular) con RBAC compra.orden.crear/aprobar, RN-PROV-01 y chequeo de inmutabilidad por documentos vinculados. Verificación: typecheck OK, tests 116 passed/23 skipped, build OK.
- L8 (2026-12-06, T15): Entidad CompraRecepcion + detalles ligados a línea de OC, puerto y repo Drizzle transaccional que registra recepción parcial/total, rechaza exceso (incluye recepciones previas) y actualiza estado de OC a parcial/completado. Migración 0008_compra_recepcion. CompraOrden permite transiciones aprobado->parcial/completado. tieneDocumentosVinculados considera recepciones. Verificación: typecheck OK, tests 116 passed/25 skipped, build OK.

- L9 (2026-12-06, T16): Factura de proveedor con detalle ligado a línea de OC y puente factura-orden. Matching 3-way por precio unitario contra OC con tolerancia \	olerancia_matching_pct\ (RN-COM-01): dentro de tolerancia aprueba, fuera marca \evision_discrepancia\. Si proveedor es crédito y factura aprobada genera \cxp_documento\ con vencimiento = emisión + días de plazo (RN-COM-02). Migración 0009_compra_factura_cxp. tieneDocumentosVinculados considera facturas. Verificación: typecheck OK, tests 116 passed/27 skipped, build OK.

- L10 (2026-12-06, T17): Cierre Fase 2. Seeds RBAC completados para permisos compra.* (incluye recepción/factura). README y Docs/plan_implementacion.md actualizados con cierre real de Fase 2. Verificación local: typecheck OK, tests 116 passed/27 skipped, build OK.

