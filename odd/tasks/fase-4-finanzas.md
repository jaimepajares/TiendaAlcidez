# Fase 4 - Finanzas (CxC/CxP)

Objetivo: aging/mora con suspensión automática (RN-CLI-03), cobros/pagos con aplicación a documentos, transferencias restringidas a cuentas homologadas (RN-PROV-02), conciliación/reportes.
Rama: `main` (local; sin push). Entrega: `single-pr` (commits atómicos locales). Runner: `npm run typecheck && npm test && npm run build`.

## Specs

- S1 (T25): Aging de CxC por días de mora y suspensión automática de crédito (RN-CLI-03) con umbral configurable (`dias_mora_suspension_credito`, default 30). Servicio aplica evaluación y marca cliente en suspensión de crédito cuando tiene facturas vencidas.
- S2 (T26): Cobro de CxC con aplicación a documentos pendientes (saldo disminuye; documento pasa a pagado/parcial).
- S3 (T27): Pago de CxP con aplicación a documentos; transferencia electrónica solo a cuenta bancaria homologada del proveedor (RN-PROV-02).
- S4 (T28): Reportes/consultas básicas (aging CxC, CxP pendientes) + cierre de fase (permisos finanzas, README/plan, verificación).

## Tasks

| ID | S# | Ruta | Estado | Commit | Notas |
|---|---|---|---|---|---|
| T25 | S1 | inline | hecho | 9631952 | aging + RN-CLI-03 |
| T26 | S2 | inline | hecho | abbd930 | cobros CxC |
| T27 | S3 | inline | hecho | 91c6ec6 | pagos CxP + RN-PROV-02 |
| T28 | S4 | inline | hecho | 4c683cd | reportes + cierre |

## Log

- L1 (2026-12-06, usuario): "continua hasta terminar todas las fases"
- L2 (2026-12-06): Se define Fase 4 en tareas T25-T28 desde el plan. Supuesto: suspensión RN-CLI-03 se materializa como `cliente.estado = suspendido` y se registra auditoría; umbral configurable por `parametro_sistema`.

- L3 (2026-12-16, T25): Aging CxC y suspensión automática de crédito (RN-CLI-03) con umbral configurable dias_mora_suspension_credito. Repo finanzas (CxC/CxP/cobros/pagos base) + migración 0016 + test integración. Verificación: typecheck OK, tests 117 passed/38 skipped, build OK.




- L4 (2026-12-16, T26): Cobro CxC con aplicación a documento (saldo parcial/pagado). Use case + integración. Verificación: typecheck OK, tests 117 passed/40 skipped, build OK.

- L5 (2026-12-16, T27): Pago CxP con aplicación y validación RN-PROV-02 (transferencia solo a cuenta homologada del proveedor). Use case + integración. Verificación: typecheck OK, tests 117 passed/42 skipped, build OK.

- L6 (2026-12-16, T28): Consultas aging CxC/CxP pendientes, permisos finanzas, README/plan actualizados (Fase 4 completada). Verificación final: typecheck OK, tests 117 passed/43 skipped, build OK.

