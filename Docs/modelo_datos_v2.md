# Modelo de Datos v2 — Módulos Core ERP

> **Estado:** Propuesta para revisión. Corrige y completa el ER de `especificaci_n_t_cnica_de_m_dulos_erp.md`.
> **Alcance MVP:** una sola empresa y una sola sucursal (ver supuesto A1). Fase 1 = catálogos + maestros (Clientes/Proveedores).
> **Fecha:** Diciembre 2026

---

## 1. Decisiones de modelado

| ID | Decisión | Razón |
| :--- | :--- | :--- |
| **D1** | Dinero en DB como `numeric(14,2)`. En dominio, `Money` en **centavos enteros**; nunca `float`. | Drizzle mapea `numeric` a `string`, no a `number`. Evita errores de redondeo binario. |
| **D2** | Identificadores fiscales **separados**: `nit`, `nrc`, `dui`, `pasaporte`, cada uno `nullable` con índice único parcial. | En El Salvador NIT ≠ NRC y la persona natural usa DUI. Un único índice `nit_nrc` es incorrecto. |
| **D3** | Persona natural/jurídica con `CHECK`: jurídica exige `razon_social`; natural exige `nombres`/`apellidos`. | Evita registros incoherentes sin duplicar tablas. |
| **D4** | PK `uuid` (`gen_random_uuid()`). Los correlativos fiscales **no** son PK: viven en tablas de series/rangos. | Escalabilidad y control consecutivo independiente. |
| **D5** | `enum` nativo de PostgreSQL para conjuntos estables (estados, tipos). Tabla catálogo para valores extensibles (impuestos, bancos, zonas). | Integridad sin sobre-modelar. |
| **D6** | Auditoría transversal: `created_at`, `created_by`, `updated_at`, `updated_by` en tablas mutables + `audit_log` append-only. | Requisito fiscal/ERP; la especificación solo la exigía en Clientes. |
| **D7** | Documentos fiscales **nunca** se eliminan; se anulan o ajustan con nota. Maestros usan borrado lógico (`activo`). | Inmutabilidad fiscal (RN del documento, §5.2). |
| **D8** | `timestamptz` para eventos; `date` para fechas de negocio; emisión fiscal con hora (`America/El_Salvador`). | Trazabilidad fiscal. |
| **D9** | Cada documento guarda `moneda_codigo` y `tipo_cambio` a USD. | Diferencia proveedor en moneda base (§3.1) sin romper CxP/CxC. |
| **D10** | OC↔Factura y Orden↔Factura son **1:N** (una orden admite varias facturas/recepciones parciales). | Contradice la cardinalidad 1:0..1 actual del ER. |
| **D11** | `usuario` mínimo para RBAC y auditoría; autenticación (password/SSO) queda fuera de esta fase. | RN-CLI-02 exige rol de aprobación; no hay diseño de auth en la spec. |

### Supuestos

- **A1:** Una empresa y una sucursal en MVP. El modelo deja espacio para agregar `empresa_id`/`sucursal_id` sin rediseñar.
- **A2:** Moneda funcional USD; BTC/otras monedas fuera de alcance.
- **A3:** Inventario, CxC, CxP y DTE **no** se implementan en Fase 1, pero el modelo los contempla.
- **A4:** Los roles/permisos se siembran por seed; no hay UI de administración de RBAC en Fase 1.

---

## 2. Convenciones

- Tablas y columnas en `snake_case` singular (`cliente`, `cliente_contacto`).
- Toda tabla mutable: `created_at timestamptz not null default now()`, `updated_at`, `created_by uuid`, `updated_by uuid`.
- Estados con `enum`; nunca `string` libre.
- Índices únicos parciales: `create unique index ... where nit is not null`.
- Fechas de vencimiento derivadas (no se confían al cliente): se calculan desde `dias_plazo` + `tipo_pago`.

---

## 3. Enums

| Enum | Valores |
| :--- | :--- |
| `tipo_persona` | `natural`, `juridica` |
| `estado_cliente` | `activo`, `suspendido`, `bloqueado_mora`, `bloqueado_exceso_credito` |
| `estado_proveedor` | `activo`, `inactivo`, `bloqueado` |
| `tipo_direccion` | `fiscal`, `envio`, `sucursal`, `recoleccion` |
| `tipo_contacto` | `compras`, `pagos`, `logistica`, `ventas`, `facturacion`, `soporte`, `general` |
| `tipo_cuenta_banco` | `ahorro`, `corriente` |
| `tipo_impuesto` | `iva`, `retencion_renta`, `retencion_iva`, `percepcion`, `otro` |
| `tipo_pago` | `contado`, `credito` |
| `estado_documento` | `borrador`, `pendiente_aprobacion`, `aprobado`, `enviado`, `parcial`, `completado`, `anulado`, `revision_discrepancia` |
| `estado_transmision_dte` | `pendiente`, `enviado`, `aceptado`, `rechazado`, `contingencia` |

---

## 4. Fase 1 — Catálogos y maestros

### 4.1 Diagrama

```mermaid
erDiagram
    PAIS ||--o{ DEPARTAMENTO : contiene
    DEPARTAMENTO ||--o{ MUNICIPIO : contiene
    MONEDA ||--o{ CLIENTE : usa
    MONEDA ||--o{ PROVEEDOR : usa
    MONEDA ||--o{ LISTA_PRECIO : denomina
    MONEDA ||--o{ PROVEEDOR_CUENTA_BANCO : denomina
    CATEGORIA_CLIENTE ||--o{ CLIENTE : clasifica
    LISTA_PRECIO ||--o{ CATEGORIA_CLIENTE : asigna
    ZONA ||--o{ CLIENTE : agrupa
    BANCO ||--o{ PROVEEDOR_CUENTA_BANCO : emite

    CLIENTE ||--o{ CLIENTE_DIRECCION : posee
    CLIENTE ||--o{ CLIENTE_CONTACTO : posee
    CLIENTE ||--o{ CLIENTE_CREDITO_HISTORIAL : audita
    CLIENTE }o--o{ LISTA_PRECIO : usa

    PROVEEDOR ||--o{ PROVEEDOR_DIRECCION : posee
    PROVEEDOR ||--o{ PROVEEDOR_CONTACTO : posee
    PROVEEDOR ||--o{ PROVEEDOR_CUENTA_BANCO : posee

    USUARIO }o--o{ ROL : tiene
    ROL }o--o{ PERMISO : concede

    CLIENTE {
        uuid id PK
        tipo_persona tipo_persona
        string razon_social
        string nombres
        string apellidos
        string nombre_comercial
        string nit
        string nrc
        string dui
        string pasaporte
        boolean es_contribuyente_iva
        boolean es_agente_retencion
        boolean es_agente_percepcion
        uuid categoria_cliente_id FK
        uuid zona_id FK
        uuid lista_precio_id FK
        numeric limite_credito
        int dias_plazo
        estado_cliente estado
        boolean activo
    }

    PROVEEDOR {
        uuid id PK
        tipo_persona tipo_persona
        string razon_social
        string nombres
        string apellidos
        string nit
        string nrc
        boolean es_agente_retencion
        boolean es_agente_percepcion
        uuid categoria_proveedor_id FK
        tipo_pago tipo_pago_preferido
        int dias_plazo
        string moneda_codigo FK
        estado_proveedor estado
        boolean activo
    }

    CLIENTE_DIRECCION {
        uuid id PK
        uuid cliente_id FK
        tipo_direccion tipo
        string linea1
        string linea2
        uuid municipio_id FK
        string codigo_postal
        string referencia
        boolean es_principal
    }

    CLIENTE_CONTACTO {
        uuid id PK
        uuid cliente_id FK
        tipo_contacto tipo
        string nombre
        string cargo
        string telefono
        string email
        boolean es_principal
    }

    PROVEEDOR_CUENTA_BANCO {
        uuid id PK
        uuid proveedor_id FK
        uuid banco_id FK
        tipo_cuenta_banco tipo_cuenta
        string numero_cuenta
        string titular
        string swift_iban
        string moneda_codigo FK
        boolean homologada
        boolean es_principal
    }
```

### 4.2 Catálogos

| Tabla | Campos clave | Notas |
| :--- | :--- | :--- |
| `pais` | `codigo` (PK ISO-2), `nombre` | Seed SV. |
| `departamento` | `id`, `pais_codigo` FK, `codigo`, `nombre` | 14 departamentos de SV. |
| `municipio` | `id`, `departamento_id` FK, `codigo`, `nombre` | 262 municipios. |
| `moneda` | `codigo` (PK ISO-3), `nombre`, `simbolo`, `decimales` | Seed USD. |
| `banco` | `id`, `nombre`, `codigo`, `activo` | Catálogo de bancos SV. |
| `zona` | `id`, `nombre`, `descripcion`, `activo` | Rutas de entrega. |
| `categoria_cliente` | `id`, `nombre`, `lista_precio_id` FK, `descuento_max_pct`, `activo` | Vincula lista de precios (§2.1). |
| `categoria_proveedor` | `id`, `nombre`, `activo` | Materia prima, insumos, servicios, activos fijos. |
| `lista_precio` | `id`, `nombre`, `moneda_codigo` FK, `es_default`, `activo` | Detalle de precios por ítem en Fase 3. |
| `impuesto` | `id`, `codigo`, `nombre`, `tipo` enum, `tasa numeric(7,5)`, `incluido_en_precio`, `vigente_desde`, `vigente_hasta` | IVA y retenciones. |

### 4.3 RBAC mínimo

| Tabla | Campos |
| :--- | :--- |
| `usuario` | `id`, `email` unique, `nombre`, `activo`, auditoría |
| `rol` | `id`, `nombre` unique, `descripcion` |
| `permiso` | `id`, `codigo` unique, `descripcion` |
| `usuario_rol` | `usuario_id`, `rol_id` (PK compuesta) |
| `rol_permiso` | `rol_id`, `permiso_id` (PK compuesta) |

Permisos semilla relevantes: `cliente.credito.aprobar`, `proveedor.cuenta.aprobar`, `cliente.crear`, `proveedor.crear`.

### 4.4 Constraints

- `cliente`: checks de persona natural/jurídica (D3); `limite_credito >= 0`; `dias_plazo >= 0`.
- Índices únicos parciales en `nit`, `nrc`, `dui`, `pasaporte` (por tabla).
- `proveedor_cuenta_banco(numero_cuenta)` cifrado en reposo; unicidad por `(proveedor_id, numero_cuenta, banco_id)`.
- `cliente_credito_historial`: registra `campo`, `valor_anterior`, `valor_nuevo`, `aprobado_por`, `created_at` (RN-CLI-02).
- `audit_log`: `id`, `actor_id`, `entidad`, `entidad_id`, `accion`, `cambios jsonb`, `ip`, `created_at` (append-only, sin update/delete).

### 4.5 Trazabilidad requisito → entidad

| Requisito (spec) | Entidad/columna |
| :--- | :--- |
| Tipificación natural/jurídica (§2.1) | `cliente.tipo_persona` + checks |
| NIT / NRC / DUI / Pasaporte (§2.1) | columnas separadas + únicos parciales |
| Multicontacto y multidirección (§2.1) | `cliente_contacto`, `cliente_direccion` |
| Categoría + lista de precios (§2.1) | `categoria_cliente` → `lista_precio` |
| Zonas/rutas (§2.1) | `cliente.zona_id` |
| Límite de crédito y plazo (§2.1) | `cliente.limite_credito`, `dias_plazo` |
| Estados de crédito (§2.1) | `estado_cliente` |
| Unicidad tributaria (§2.2) | índices únicos parciales |
| Auditoría (§2.2) | columnas + `audit_log` |
| RN-CLI-02 aprobación de crédito | `cliente_credito_historial` + permiso RBAC |
| Proveedor contactos/direcciones/cuentas (§3.1) | `proveedor_contacto/_direccion/_cuenta_banco` |
| Moneda base proveedor (§3.1) | `proveedor.moneda_codigo` |
| Categorización proveedor (§3.1) | `categoria_proveedor` |
| Cuenta bancaria sensible + 2FA (§3.2) | cifrado + permiso `proveedor.cuenta.aprobar` |

---

## 5. Fase 2 — Compras (resumen, no implementado aún)

- `compra_requisicion` / `_detalle`: solicitud interna + aprobación departamental.
- `compra_orden` / `_detalle`: proveedor, líneas (`item_id`, `cantidad`, `precio_unitario`, `impuesto_id`, `descuento`, `subtotal`), estado (`estado_documento`).
- `compra_recepcion` / `_detalle`: recepción total/parcial ligada a líneas de OC (`cantidad_recibida`).
- `compra_factura` / `_detalle`: `numero_factura_proveedor` único por proveedor, moneda/TC, impuestos desglosados, `estado`.
- Puente `compra_factura_orden` (N:M) para facturación parcial.
- 3-way matching: factura ↔ recepciones ↔ OC con tolerancia configurable (`parametro_sistema.tolerancia_matching_pct`).
- CxP: `cxp_documento` generado al registrar la **factura** de crédito (no la OC), con `fecha_vencimiento = fecha_emision + dias_plazo`.

## 6. Fase 3 — Ventas + DTE (resumen)

- `item` y `lista_precio_detalle` (precio por ítem/lista/moneda).
- `venta_cotizacion` / `_detalle` con vigencia.
- `venta_orden` / `_detalle` con reserva de inventario (inventario fuera de alcance MVP).
- `venta_serie` + `venta_rango_correlativo`: control atómico de correlativos autorizados.
- `venta_factura` / `_detalle`: `correlativo_fiscal`, moneda/TC, subtotal/impuestos/descuento/total, `tipo_pago`, `estado`.
- `venta_nota_credito` / `_debito` con referencia a factura.
- `dte_transmision`: estado, sello, código de generación, respuesta Hacienda, intentos (idempotencia).
- CxC: `cxc_documento` generado al facturar a crédito; aging y mora.

## 7. Fase 4 — Finanzas (resumen)

- `cxc_documento`, `cxc_cobro`/aplicación, `cxp_documento`, `cxp_pago`/aplicación.
- `parametro_sistema` (tolerancias, días de mora, etc.).
- Conciliación, aging, mora, suspensión automática (RN-CLI-03).

---

## 8. Preguntas abiertas

1. ¿La facturación DTE se integra a Hacienda en este proyecto o se emite local y se integra después?
2. ¿El control de inventario existe o el ERP es solo comercial/financiero?
3. ¿Se requiere multi-empresa/multi-sucursal a corto plazo? (A1 lo asume fuera de MVP).
4. ¿La aprobación de crédito (RN-CLI-02) y las cuentas bancarias usan 2FA real o solo permiso RBAC en MVP?
