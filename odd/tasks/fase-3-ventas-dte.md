# Fase 3 - Ventas y DTE

Objetivo: cotizaciones, órdenes de venta con validación de crédito, facturación con correlativos fiscales atómicos e inmutables, notas de crédito/débito, integración DTE por puerto y generación de CxC.
Rama: `main` (trabajo local; sin push). Estrategia de entrega: `single-pr` (commits atómicos locales). Runner: `npm run typecheck && npm test && npm run build`.

## Specs

- S1 (T18): `lista_precio_detalle` (lista, item, precio, moneda implícita por lista) con migración + repo + integración.
- S2 (T19): Cotización de venta (dominio+persistencia) con vigencia y conversión a orden (marca convertida). Migración + integración.
- S3 (T20): Orden de venta (dominio+persistencia) con validación de crédito RN-VEN-01 (saldo CxC + confirmadas no facturadas + nueva orden <= límite, si crédito; excede requiere aprobación de gerente de créditos). Migración + integración.
- S4 (T21): Serie/correlativo fiscal atómico + factura de venta (Consumidor Final/CCF) inmutable; no se elimina. Generación atómica sin huecos bajo concurrencia. Migración + integración.
- S5 (T22): Emisión de factura a crédito genera CxC (RN-VEN-02). Notas de crédito/débito referencian factura. Migración + integración.
- S6 (T23): `DtePort` + adaptador noop + registro `dte_transmision` (pendiente/enviado/aceptado/rechazado/contingencia).
- S7 (T24): Cierre Fase 3 (permisos venta.*, README/plan, verificación local).

## Tasks

| ID | S# | Ruta | Estado | Commit | Notas |
|---|---|---|---|---|---|
| T18 | S1 | inline | hecho | f4060ff | lista_precio_detalle |
| T19 | S2 | inline | hecho | 6bcd298 | cotización |
| T20 | S3 | inline | hecho | a31abcd | orden venta + RN-VEN-01 |
| T21 | S4 | inline | hecho | d7268ab | correlativo atómico + factura |
| T22 | S5 | inline | hecho | 68b6ee6 | CxC + notas |
| T23 | S6 | inline | hecho | 2b3ad72 | DTE port/noop |
| T24 | S7 | inline | hecho | - | cierre fase 3 |

## Log

- L1 (2026-12-06, usuario): "continua hasta terminar todas las fases"
- L2 (2026-12-06): Se define Fase 3 en tareas T18-T24 a partir del plan. Supuestos: DTE se implementa como puerto + adaptador noop local (pregunta abierta del modelo); inventario fuera de alcance (solo estructura comercial); autenticación sigue por `x-usuario-id`.

- L3 (2026-12-06, T18): lista_precio_detalle (schema+repo+upsert) con migración 0010 e integración. Verificación: typecheck OK, tests 116 passed/28 skipped, build OK.

- L4 (2026-12-06, T19): Cotización de venta (dominio+persistencia) con vigencia y transición a convertida. Migración 0011 e integración. Verificación: typecheck OK, tests 116 passed/29 skipped, build OK.

- L5 (2026-12-06, T20): Orden de venta + CxC mínima + validación RN-VEN-01 (exposición = saldo CxC pendiente + órdenes confirmadas no facturadas; excedente exige permiso venta.credito.aprobar). Migración 0012 e integración. Verificación: typecheck OK, tests 116 passed/31 skipped, build OK.

- L6 (2026-12-06, T21): Serie/correlativo fiscal atómico (UPDATE...RETURNING) + factura venta CF/CCF inmutable (emitida/anulada, sin borrado). Migración 0013 e integración (concurrencia/agotamiento/anulación). Verificación: typecheck OK, tests 116 passed/34 skipped, build OK.

- L7 (2026-12-06, T22): Factura a crédito genera CxC (RN-VEN-02) en la misma transacción; notas crédito/débito referencian factura con correlativo atómico. Migración 0014 e integración. Verificación: typecheck OK, tests 116 passed/36 skipped, build OK.

- L8 (2026-12-06, T23): DtePort + adaptador noop + tabla dte_transmision (pendiente/enviado/aceptado/rechazado/contingencia). Migración 0015 y test unitario. Verificación: typecheck OK, tests 117 passed/36 skipped, build OK.

- L9 (2026-12-06, T24): Cierre Fase 3: permisos venta.*, README/plan actualizados. Verificación final: typecheck OK, tests 117 passed/36 skipped, build OK.
