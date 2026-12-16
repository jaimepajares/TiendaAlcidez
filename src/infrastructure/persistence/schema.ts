import { sql } from 'drizzle-orm';
import { ESTADOS_CLIENTE, TIPOS_PERSONA } from '../../domain/value-objects/cliente';
import {
  ESTADOS_PROVEEDOR,
  TIPOS_CONTACTO,
  TIPOS_CUENTA_BANCO,
  TIPOS_DIRECCION,
  TIPOS_PAGO,
} from '../../domain/value-objects/proveedor';
import { TIPOS_IMPUESTO } from '../../domain/value-objects/tax';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

/**
 * Enums nativos de PostgreSQL (decisión D5 de `Docs/modelo_datos_v2.md`).
 *
 * Los valores son estables y forman parte del contrato de la base de datos.
 */
export const tipoPersonaEnum = pgEnum('tipo_persona', TIPOS_PERSONA);

export const estadoClienteEnum = pgEnum('estado_cliente', ESTADOS_CLIENTE);

export const estadoProveedorEnum = pgEnum('estado_proveedor', ESTADOS_PROVEEDOR);

export const tipoDireccionEnum = pgEnum('tipo_direccion', TIPOS_DIRECCION);

export const tipoContactoEnum = pgEnum('tipo_contacto', TIPOS_CONTACTO);

export const tipoCuentaBancoEnum = pgEnum('tipo_cuenta_banco', TIPOS_CUENTA_BANCO);

export const tipoImpuestoEnum = pgEnum('tipo_impuesto', TIPOS_IMPUESTO);

export const tipoPagoEnum = pgEnum('tipo_pago', TIPOS_PAGO);

export const estadoDocumentoEnum = pgEnum('estado_documento', [
  'borrador',
  'pendiente_aprobacion',
  'aprobado',
  'enviado',
  'parcial',
  'completado',
  'anulado',
  'revision_discrepancia',
]);

export const estadoTransmisionDteEnum = pgEnum('estado_transmision_dte', [
  'pendiente',
  'enviado',
  'aceptado',
  'rechazado',
  'contingencia',
]);

export const tipoDteVentaEnum = pgEnum('tipo_dte_venta', [
  'consumidor_final',
  'ccf',
  'nota_credito',
  'nota_debito',
]);

/**
 * Columnas de auditoría transversal (D6 de `Docs/modelo_datos_v2.md`, T4).
 *
 * `updated_at` lo mantiene la aplicación en cada escritura; la base solo
 * garantiza el valor inicial. `created_by`/`updated_by` guardan el
 * `usuario.id` como UUID sin FK, para que la baja de un usuario no altere
 * registros históricos.
 *
 * Las columnas se aplican a las tablas mutables por usuarios (catálogos
 * extensibles y `usuario`). Las tablas de referencia fija (país, división
 * política, moneda) y las definiciones de RBAC sembradas por seed no las
 * llevan en Fase 1.
 */
const auditColumns = () => ({
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by'),
});

// ---------------------------------------------------------------------------
// Fase 2 - ?rdenes de compra (T13 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/** Encabezado de orden de compra. */
export const compraOrden = pgTable(
  'compra_orden',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id')
      .notNull()
      .references(() => proveedor.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fecha: date('fecha', { mode: 'string' }).notNull(),
    fechaEntregaEsperada: date('fecha_entrega_esperada', { mode: 'string' }),
    monedaCodigo: varchar('moneda_codigo', { length: 3 })
      .notNull()
      .references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    estado: estadoDocumentoEnum('estado').notNull().default('borrador'),
    observaciones: text('observaciones'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [
    index('compra_orden_proveedor_idx').on(t.proveedorId),
    index('compra_orden_estado_idx').on(t.estado),
    index('compra_orden_fecha_idx').on(t.fecha),
  ],
);

/** L?nea de orden de compra. */
export const compraOrdenDetalle = pgTable(
  'compra_orden_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ordenId: uuid('orden_id')
      .notNull()
      .references(() => compraOrden.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoId: uuid('impuesto_id').references(() => impuesto.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [
    index('compra_orden_detalle_orden_idx').on(t.ordenId),
    check('compra_orden_detalle_cantidad_chk', sql`${t.cantidad} > 0`),
    check('compra_orden_detalle_precio_chk', sql`${t.precioUnitario} >= 0`),
    check('compra_orden_detalle_descuento_chk', sql`${t.descuento} >= 0`),
  ],
);

// ---------------------------------------------------------------------------
// Fase 2 - Recepciones de mercader?a (T15 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

export const compraRecepcion = pgTable(
  'compra_recepcion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ordenId: uuid('orden_id')
      .notNull()
      .references(() => compraOrden.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fecha: date('fecha', { mode: 'string' }).notNull(),
    observaciones: text('observaciones'),
    ...auditColumns(),
  },
  (t) => [
    index('compra_recepcion_orden_idx').on(t.ordenId),
    index('compra_recepcion_fecha_idx').on(t.fecha),
  ],
);

export const compraRecepcionDetalle = pgTable(
  'compra_recepcion_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    recepcionId: uuid('recepcion_id')
      .notNull()
      .references(() => compraRecepcion.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    ordenDetalleId: uuid('orden_detalle_id')
      .notNull()
      .references(() => compraOrdenDetalle.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidadRecibida: numeric('cantidad_recibida', { precision: 14, scale: 4 }).notNull(),
  },
  (t) => [
    index('compra_recepcion_detalle_recepcion_idx').on(t.recepcionId),
    index('compra_recepcion_detalle_orden_detalle_idx').on(t.ordenDetalleId),
    check('compra_recepcion_detalle_cantidad_chk', sql`${t.cantidadRecibida} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Fase 1 — Catálogos (T2 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/** País. PK natural ISO-2. Seed: `SV`. */
export const pais = pgTable('pais', {
  codigo: varchar('codigo', { length: 2 }).primaryKey(),
  nombre: varchar('nombre', { length: 100 }).notNull(),
});

/** Departamento. Único por `(pais_codigo, codigo)`. */
export const departamento = pgTable(
  'departamento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    paisCodigo: varchar('pais_codigo', { length: 2 })
      .notNull()
      .references(() => pais.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    codigo: varchar('codigo', { length: 10 }).notNull(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
  },
  (t) => [unique('departamento_pais_codigo_uq').on(t.paisCodigo, t.codigo)],
);

/** Municipio. Único por `(departamento_id, codigo)`. */
export const municipio = pgTable(
  'municipio',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    departamentoId: uuid('departamento_id')
      .notNull()
      .references(() => departamento.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    codigo: varchar('codigo', { length: 10 }).notNull(),
    nombre: varchar('nombre', { length: 150 }).notNull(),
  },
  (t) => [unique('municipio_departamento_codigo_uq').on(t.departamentoId, t.codigo)],
);

/** Moneda. PK natural ISO-3. Seed: `USD`. */
export const moneda = pgTable('moneda', {
  codigo: varchar('codigo', { length: 3 }).primaryKey(),
  nombre: varchar('nombre', { length: 50 }).notNull(),
  simbolo: varchar('simbolo', { length: 10 }).notNull(),
  decimales: integer('decimales').notNull(),
});

/** Banco (catálogo editable por administración). */
export const banco = pgTable(
  'banco',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 150 }).notNull(),
    codigo: varchar('codigo', { length: 20 }),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    unique('banco_nombre_uq').on(t.nombre),
    uniqueIndex('banco_codigo_uq')
      .on(t.codigo)
      .where(sql`${t.codigo} is not null`),
  ],
);

/** Zona o ruta de entrega. */
export const zona = pgTable(
  'zona',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    descripcion: text('descripcion'),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [unique('zona_nombre_uq').on(t.nombre)],
);

/** Lista de precios. Solo una puede ser default (índice único parcial). */
export const listaPrecio = pgTable(
  'lista_precio',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 })
      .notNull()
      .references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    esDefault: boolean('es_default').notNull().default(false),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    unique('lista_precio_nombre_uq').on(t.nombre),
    uniqueIndex('lista_precio_es_default_uq')
      .on(t.esDefault)
      .where(sql`${t.esDefault} = true`),
  ],
);

/** Detalle de lista de precios: precio por ítem (Fase 3). */
export const listaPrecioDetalle = pgTable(
  'lista_precio_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listaPrecioId: uuid('lista_precio_id')
      .notNull()
      .references(() => listaPrecio.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    ...auditColumns(),
  },
  (t) => [
    unique('lista_precio_detalle_lista_item_uq').on(t.listaPrecioId, t.itemId),
    index('lista_precio_detalle_lista_idx').on(t.listaPrecioId),
    check('lista_precio_detalle_precio_chk', sql`${t.precioUnitario} >= 0`),
  ],
);

/** Categoría de cliente; determina la lista de precios por defecto. */
export const categoriaCliente = pgTable(
  'categoria_cliente',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    listaPrecioId: uuid('lista_precio_id')
      .notNull()
      .references(() => listaPrecio.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    descuentoMaxPct: numeric('descuento_max_pct', { precision: 5, scale: 2 })
      .notNull()
      .default('0'),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    unique('categoria_cliente_nombre_uq').on(t.nombre),
    check(
      'categoria_cliente_descuento_pct_chk',
      sql`${t.descuentoMaxPct} >= 0 and ${t.descuentoMaxPct} <= 100`,
    ),
  ],
);

/** Categoría de proveedor (materia prima, insumos, servicios, activos). */
export const categoriaProveedor = pgTable(
  'categoria_proveedor',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [unique('categoria_proveedor_nombre_uq').on(t.nombre)],
);

/** Impuesto (IVA, retenciones, percepciones). `tasa` es fracción (0.13 = 13%). */
export const impuesto = pgTable(
  'impuesto',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    codigo: varchar('codigo', { length: 20 }).notNull(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    tipo: tipoImpuestoEnum('tipo').notNull(),
    tasa: numeric('tasa', { precision: 7, scale: 5 }).notNull(),
    incluidoEnPrecio: boolean('incluido_en_precio').notNull().default(false),
    vigenteDesde: date('vigente_desde', { mode: 'string' }).notNull(),
    vigenteHasta: date('vigente_hasta', { mode: 'string' }),
    ...auditColumns(),
  },
  (t) => [
    unique('impuesto_codigo_uq').on(t.codigo),
    check('impuesto_tasa_chk', sql`${t.tasa} >= 0`),
    check(
      'impuesto_vigencia_chk',
      sql`${t.vigenteHasta} is null or ${t.vigenteHasta} >= ${t.vigenteDesde}`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Fase 2 - Catalogos de compras (T10 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/**
 * Item maestro (producto/servicio) usado en lineas de compra.
 *
 * Catalogo editable con auditoria; se referencia desde `compra_orden_detalle`.
 */
export const item = pgTable(
  'item',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    codigo: varchar('codigo', { length: 50 }).notNull(),
    nombre: varchar('nombre', { length: 200 }).notNull(),
    descripcion: text('descripcion'),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    unique('item_codigo_uq').on(t.codigo),
    check('item_nombre_chk', sql`btrim(${t.nombre}) <> ''`),
  ],
);

/**
 * Parametro de sistema clave/valor.
 *
 * `clave` es la PK natural. El valor se guarda como texto para soportar
 * distintos tipos (numerico, booleano, texto) con conversion en el borde.
 */
export const parametroSistema = pgTable('parametro_sistema', {
  clave: varchar('clave', { length: 100 }).primaryKey(),
  valor: text('valor').notNull(),
  descripcion: text('descripcion'),
  ...auditColumns(),
});

// ---------------------------------------------------------------------------
// Fase 2 �?" Requisiciones de compra (T11 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/** Encabezado de requisici��n de compra. */
export const compraRequisicion = pgTable(
  'compra_requisicion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    fecha: date('fecha', { mode: 'string' }).notNull(),
    estado: estadoDocumentoEnum('estado').notNull().default('borrador'),
    observaciones: text('observaciones'),
    ...auditColumns(),
  },
  (t) => [
    index('compra_requisicion_estado_idx').on(t.estado),
    index('compra_requisicion_fecha_idx').on(t.fecha),
  ],
);

/** Detalle/l��nea de requisici��n de compra. */
export const compraRequisicionDetalle = pgTable(
  'compra_requisicion_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requisicionId: uuid('requisicion_id')
      .notNull()
      .references(() => compraRequisicion.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    observaciones: text('observaciones'),
  },
  (t) => [
    index('compra_requisicion_detalle_req_idx').on(t.requisicionId),
    check('compra_requisicion_detalle_cantidad_chk', sql`${t.cantidad} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// Fase 2 - Facturas de proveedor y CxP (T16 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/** Factura de proveedor (cabecera). `numero_factura_proveedor` es único por proveedor. */
export const compraFactura = pgTable(
  'compra_factura',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id')
      .notNull()
      .references(() => proveedor.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    numeroFacturaProveedor: varchar('numero_factura_proveedor', { length: 50 }).notNull(),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    fechaVencimiento: date('fecha_vencimiento', { mode: 'string' }),
    monedaCodigo: varchar('moneda_codigo', { length: 3 })
      .notNull()
      .references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    estado: estadoDocumentoEnum('estado').notNull().default('borrador'),
    observaciones: text('observaciones'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [
    unique('compra_factura_proveedor_numero_uq').on(t.proveedorId, t.numeroFacturaProveedor),
    index('compra_factura_proveedor_idx').on(t.proveedorId),
    index('compra_factura_estado_idx').on(t.estado),
  ],
);

/** Detalle de factura de proveedor, ligado a una línea de OC para 3-way matching. */
export const compraFacturaDetalle = pgTable(
  'compra_factura_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    facturaId: uuid('factura_id')
      .notNull()
      .references(() => compraFactura.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    ordenDetalleId: uuid('orden_detalle_id')
      .notNull()
      .references(() => compraOrdenDetalle.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoId: uuid('impuesto_id').references(() => impuesto.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [
    index('compra_factura_detalle_factura_idx').on(t.facturaId),
    index('compra_factura_detalle_orden_detalle_idx').on(t.ordenDetalleId),
    check('compra_factura_detalle_cantidad_chk', sql`${t.cantidad} > 0`),
    check('compra_factura_detalle_precio_chk', sql`${t.precioUnitario} >= 0`),
    check('compra_factura_detalle_descuento_chk', sql`${t.descuento} >= 0`),
  ],
);

/** Puente factura de proveedor ↔ orden de compra (3-way matching). */
export const compraFacturaOrden = pgTable(
  'compra_factura_orden',
  {
    facturaId: uuid('factura_id')
      .notNull()
      .references(() => compraFactura.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    ordenId: uuid('orden_id')
      .notNull()
      .references(() => compraOrden.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.facturaId, t.ordenId] }),
    index('compra_factura_orden_orden_idx').on(t.ordenId),
  ],
);

/** Documento de cuenta por pagar generado desde factura a crédito (RN-COM-02). */
export const cxpDocumento = pgTable(
  'cxp_documento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id')
      .notNull()
      .references(() => proveedor.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    facturaId: uuid('factura_id')
      .notNull()
      .references(() => compraFactura.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    fechaVencimiento: date('fecha_vencimiento', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 })
      .notNull()
      .references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    montoTotal: numeric('monto_total', { precision: 14, scale: 2 }).notNull(),
    saldoPendiente: numeric('saldo_pendiente', { precision: 14, scale: 2 }).notNull(),
    estado: varchar('estado', { length: 20 }).notNull().default('pendiente'),
    ...auditColumns(),
  },
  (t) => [
    unique('cxp_documento_factura_uq').on(t.facturaId),
    index('cxp_documento_proveedor_idx').on(t.proveedorId),
    index('cxp_documento_estado_idx').on(t.estado),
  ],
);

// ---------------------------------------------------------------------------
// Fase 3 - Ventas (T19+ de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

export const ventaCotizacion = pgTable(
  'venta_cotizacion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    fechaVencimiento: date('fecha_vencimiento', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    estado: varchar('estado', { length: 30 }).notNull().default('borrador'),
    observaciones: text('observaciones'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [index('venta_cotizacion_cliente_idx').on(t.clienteId), index('venta_cotizacion_estado_idx').on(t.estado)],
);

export const ventaCotizacionDetalle = pgTable(
  'venta_cotizacion_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cotizacionId: uuid('cotizacion_id').notNull().references(() => ventaCotizacion.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id').notNull().references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoId: uuid('impuesto_id').references(() => impuesto.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('venta_cotizacion_detalle_cotizacion_idx').on(t.cotizacionId), check('venta_cotizacion_detalle_cantidad_chk', sql`${t.cantidad} > 0`)],
);

export const ventaOrden = pgTable(
  'venta_orden',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cotizacionId: uuid('cotizacion_id').references(() => ventaCotizacion.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    fecha: date('fecha', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    tipoPago: tipoPagoEnum('tipo_pago').notNull().default('contado'),
    estado: varchar('estado', { length: 30 }).notNull().default('borrador'),
    observaciones: text('observaciones'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [index('venta_orden_cliente_idx').on(t.clienteId), index('venta_orden_estado_idx').on(t.estado)],
);

export const ventaOrdenDetalle = pgTable(
  'venta_orden_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ordenId: uuid('orden_id').notNull().references(() => ventaOrden.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id').notNull().references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoId: uuid('impuesto_id').references(() => impuesto.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('venta_orden_detalle_orden_idx').on(t.ordenId), check('venta_orden_detalle_cantidad_chk', sql`${t.cantidad} > 0`)],
);

/** Serie fiscal de venta para generación atómica de correlativos (T21). */
export const ventaSerie = pgTable(
  'venta_serie',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tipoDte: tipoDteVentaEnum('tipo_dte').notNull(),
    serie: varchar('serie', { length: 20 }).notNull(),
    correlativoActual: integer('correlativo_actual').notNull().default(0),
    correlativoDesde: integer('correlativo_desde').notNull().default(1),
    correlativoHasta: integer('correlativo_hasta').notNull(),
    activa: boolean('activa').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    unique('venta_serie_tipo_serie_uq').on(t.tipoDte, t.serie),
    check('venta_serie_rango_chk', sql`${t.correlativoDesde} > 0 AND ${t.correlativoHasta} >= ${t.correlativoDesde}`),
    check('venta_serie_actual_chk', sql`${t.correlativoActual} >= 0 AND ${t.correlativoActual} <= ${t.correlativoHasta}`),
  ],
);

/** Factura de venta (Consumidor Final/CCF). Inmutable: no se elimina, solo anula. */
export const ventaFactura = pgTable(
  'venta_factura',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    ordenId: uuid('orden_id').references(() => ventaOrden.id, { onDelete: 'set null', onUpdate: 'cascade' }),
    serieId: uuid('serie_id').notNull().references(() => ventaSerie.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    tipoDte: tipoDteVentaEnum('tipo_dte').notNull(),
    numeroCorrelativo: integer('numero_correlativo').notNull(),
    numeroControl: varchar('numero_control', { length: 50 }).notNull(),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    tipoPago: tipoPagoEnum('tipo_pago').notNull().default('contado'),
    estado: varchar('estado', { length: 20 }).notNull().default('emitida'),
    observaciones: text('observaciones'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [
    unique('venta_factura_serie_correlativo_uq').on(t.serieId, t.numeroCorrelativo),
    index('venta_factura_cliente_idx').on(t.clienteId),
    index('venta_factura_estado_idx').on(t.estado),
  ],
);

export const ventaFacturaDetalle = pgTable(
  'venta_factura_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    facturaId: uuid('factura_id').notNull().references(() => ventaFactura.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    itemId: uuid('item_id').notNull().references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoId: uuid('impuesto_id').references(() => impuesto.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [
    index('venta_factura_detalle_factura_idx').on(t.facturaId),
    check('venta_factura_detalle_cantidad_chk', sql`${t.cantidad} > 0`),
  ],
);

/** Nota de crédito de venta: referencia obligatoria a factura (T22). */
export const ventaNotaCredito = pgTable(
  'venta_nota_credito',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    facturaId: uuid('factura_id').notNull().references(() => ventaFactura.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    serieId: uuid('serie_id').notNull().references(() => ventaSerie.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    numeroCorrelativo: integer('numero_correlativo').notNull(),
    numeroControl: varchar('numero_control', { length: 50 }).notNull(),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    estado: varchar('estado', { length: 20 }).notNull().default('emitida'),
    motivo: text('motivo'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [
    unique('venta_nota_credito_serie_correlativo_uq').on(t.serieId, t.numeroCorrelativo),
    index('venta_nota_credito_factura_idx').on(t.facturaId),
  ],
);

export const ventaNotaCreditoDetalle = pgTable(
  'venta_nota_credito_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    notaId: uuid('nota_id').notNull().references(() => ventaNotaCredito.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id').notNull().references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('venta_nota_credito_detalle_nota_idx').on(t.notaId)],
);

/** Nota de débito de venta: referencia obligatoria a factura (T22). */
export const ventaNotaDebito = pgTable(
  'venta_nota_debito',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    facturaId: uuid('factura_id').notNull().references(() => ventaFactura.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    serieId: uuid('serie_id').notNull().references(() => ventaSerie.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    numeroCorrelativo: integer('numero_correlativo').notNull(),
    numeroControl: varchar('numero_control', { length: 50 }).notNull(),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    estado: varchar('estado', { length: 20 }).notNull().default('emitida'),
    motivo: text('motivo'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0'),
    impuestoTotal: numeric('impuesto_total', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    ...auditColumns(),
  },
  (t) => [
    unique('venta_nota_debito_serie_correlativo_uq').on(t.serieId, t.numeroCorrelativo),
    index('venta_nota_debito_factura_idx').on(t.facturaId),
  ],
);

export const ventaNotaDebitoDetalle = pgTable(
  'venta_nota_debito_detalle',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    notaId: uuid('nota_id').notNull().references(() => ventaNotaDebito.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    itemId: uuid('item_id').notNull().references(() => item.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    cantidad: numeric('cantidad', { precision: 14, scale: 4 }).notNull(),
    precioUnitario: numeric('precio_unitario', { precision: 14, scale: 4 }).notNull(),
    descuento: numeric('descuento', { precision: 14, scale: 2 }).notNull().default('0'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('venta_nota_debito_detalle_nota_idx').on(t.notaId)],
);

/** Cobro a cliente con aplicación a CxC (T26). */
export const cxcCobro = pgTable(
  'cxc_cobro',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fecha: date('fecha', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    monto: numeric('monto', { precision: 14, scale: 2 }).notNull(),
    referencia: varchar('referencia', { length: 100 }),
    observaciones: text('observaciones'),
    ...auditColumns(),
  },
  (t) => [index('cxc_cobro_cliente_idx').on(t.clienteId)],
);

export const cxcCobroAplicacion = pgTable(
  'cxc_cobro_aplicacion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cobroId: uuid('cobro_id').notNull().references(() => cxcCobro.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    cxcDocumentoId: uuid('cxc_documento_id').notNull().references(() => cxcDocumento.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    monto: numeric('monto', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('cxc_cobro_aplicacion_cobro_idx').on(t.cobroId), index('cxc_cobro_aplicacion_doc_idx').on(t.cxcDocumentoId)],
);

/** Pago a proveedor con aplicación a CxP (T27, RN-PROV-02). */
export const cxpPago = pgTable(
  'cxp_pago',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id').notNull().references(() => proveedor.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fecha: date('fecha', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    monto: numeric('monto', { precision: 14, scale: 2 }).notNull(),
    medioPago: varchar('medio_pago', { length: 30 }).notNull().default('efectivo'),
    cuentaBancariaId: uuid('cuenta_bancaria_id').references(() => proveedorCuentaBanco.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    referencia: varchar('referencia', { length: 100 }),
    observaciones: text('observaciones'),
    ...auditColumns(),
  },
  (t) => [index('cxp_pago_proveedor_idx').on(t.proveedorId)],
);

export const cxpPagoAplicacion = pgTable(
  'cxp_pago_aplicacion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pagoId: uuid('pago_id').notNull().references(() => cxpPago.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    cxpDocumentoId: uuid('cxp_documento_id').notNull().references(() => cxpDocumento.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    monto: numeric('monto', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('cxp_pago_aplicacion_pago_idx').on(t.pagoId), index('cxp_pago_aplicacion_doc_idx').on(t.cxpDocumentoId)],
);

/** Registro de transmisión DTE (T23). */
export const dteTransmision = pgTable(
  'dte_transmision',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentoTipo: varchar('documento_tipo', { length: 30 }).notNull(),
    documentoId: uuid('documento_id').notNull(),
    estado: estadoTransmisionDteEnum('estado').notNull().default('pendiente'),
    intentos: integer('intentos').notNull().default(0),
    ultimoError: text('ultimo_error'),
    codigoGeneracion: varchar('codigo_generacion', { length: 100 }),
    selloRecibido: varchar('sello_recibido', { length: 100 }),
    respuesta: jsonb('respuesta'),
    ...auditColumns(),
  },
  (t) => [
    index('dte_transmision_documento_idx').on(t.documentoTipo, t.documentoId),
    index('dte_transmision_estado_idx').on(t.estado),
  ],
);

/** CxC documento mínimo (se genera al facturar a crédito, RN-VEN-02). */
export const cxcDocumento = pgTable(
  'cxc_documento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clienteId: uuid('cliente_id').notNull().references(() => cliente.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    facturaId: uuid('factura_id').references(() => ventaFactura.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    fechaEmision: date('fecha_emision', { mode: 'string' }).notNull(),
    fechaVencimiento: date('fecha_vencimiento', { mode: 'string' }).notNull(),
    monedaCodigo: varchar('moneda_codigo', { length: 3 }).notNull().references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    montoTotal: numeric('monto_total', { precision: 14, scale: 2 }).notNull(),
    saldoPendiente: numeric('saldo_pendiente', { precision: 14, scale: 2 }).notNull(),
    estado: varchar('estado', { length: 20 }).notNull().default('pendiente'),
    ...auditColumns(),
  },
  (t) => [index('cxc_documento_cliente_idx').on(t.clienteId), index('cxc_documento_estado_idx').on(t.estado)],
);

// ---------------------------------------------------------------------------
// Fase 1 — RBAC mínimo (T3 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/** Usuario mínimo para RBAC y auditoría; la autenticación queda fuera (D11). */
export const usuario = pgTable(
  'usuario',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 320 }).notNull(),
    nombre: varchar('nombre', { length: 150 }).notNull(),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [unique('usuario_email_uq').on(t.email)],
);

/** Rol de negocio (administrador, ventas, compras, finanzas...). */
export const rol = pgTable(
  'rol',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    descripcion: text('descripcion'),
  },
  (t) => [unique('rol_nombre_uq').on(t.nombre)],
);

/** Permiso atómico con formato `dominio.accion` (por ejemplo `cliente.crear`). */
export const permiso = pgTable(
  'permiso',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    codigo: varchar('codigo', { length: 100 }).notNull(),
    descripcion: text('descripcion'),
  },
  (t) => [unique('permiso_codigo_uq').on(t.codigo)],
);

/** Asignación usuario ↔ rol (PK compuesta). */
export const usuarioRol = pgTable(
  'usuario_rol',
  {
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    rolId: uuid('rol_id')
      .notNull()
      .references(() => rol.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.usuarioId, t.rolId] })],
);

/** Asignación rol ↔ permiso (PK compuesta). */
export const rolPermiso = pgTable(
  'rol_permiso',
  {
    rolId: uuid('rol_id')
      .notNull()
      .references(() => rol.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    permisoId: uuid('permiso_id')
      .notNull()
      .references(() => permiso.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.rolId, t.permisoId] })],
);

// ---------------------------------------------------------------------------
// Fase 1 — Auditoría transversal (T4 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/**
 * Bitácora append-only de cambios (D6 de `Docs/modelo_datos_v2.md`).
 *
 * La inmutabilidad se refuerza en la migración con un trigger que rechaza
 * `UPDATE` y `DELETE`; la aplicación solo inserta y lee.
 *
 * `entidad_id` es UUID porque todas las entidades auditadas de Fase 1 usan
 * esa PK. `cambios` guarda el diff serializable (`{ campo: { anterior, nuevo } }`).
 */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id'),
    entidad: varchar('entidad', { length: 80 }).notNull(),
    entidadId: uuid('entidad_id').notNull(),
    accion: varchar('accion', { length: 50 }).notNull(),
    cambios: jsonb('cambios').$type<Record<string, unknown>>(),
    ip: varchar('ip', { length: 45 }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('audit_log_entidad_idx').on(t.entidad, t.entidadId),
    index('audit_log_created_at_idx').on(t.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// Fase 1 — Clientes (T5 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/**
 * Cliente (maestro de Fase 1).
 *
 * Aplica D2 (identificadores fiscales separados con únicos parciales), D3
 * (checks de persona natural/jurídica) y D6 (auditoría transversal). Las
 * condiciones comerciales referencian catálogos ya existentes.
 */
export const cliente = pgTable(
  'cliente',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tipoPersona: tipoPersonaEnum('tipo_persona').notNull(),
    razonSocial: varchar('razon_social', { length: 200 }),
    nombres: varchar('nombres', { length: 150 }),
    apellidos: varchar('apellidos', { length: 150 }),
    nombreComercial: varchar('nombre_comercial', { length: 200 }),
    nit: varchar('nit', { length: 20 }),
    nrc: varchar('nrc', { length: 20 }),
    dui: varchar('dui', { length: 20 }),
    pasaporte: varchar('pasaporte', { length: 20 }),
    esContribuyenteIva: boolean('es_contribuyente_iva').notNull().default(false),
    esAgenteRetencion: boolean('es_agente_retencion').notNull().default(false),
    esAgentePercepcion: boolean('es_agente_percepcion').notNull().default(false),
    categoriaClienteId: uuid('categoria_cliente_id').references(() => categoriaCliente.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    zonaId: uuid('zona_id').references(() => zona.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    listaPrecioId: uuid('lista_precio_id').references(() => listaPrecio.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    limiteCredito: numeric('limite_credito', { precision: 14, scale: 2 })
      .notNull()
      .default('0'),
    diasPlazo: integer('dias_plazo').notNull().default(0),
    estado: estadoClienteEnum('estado').notNull().default('activo'),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    uniqueIndex('cliente_nit_uq')
      .on(t.nit)
      .where(sql`${t.nit} is not null`),
    uniqueIndex('cliente_nrc_uq')
      .on(t.nrc)
      .where(sql`${t.nrc} is not null`),
    uniqueIndex('cliente_dui_uq')
      .on(t.dui)
      .where(sql`${t.dui} is not null`),
    uniqueIndex('cliente_pasaporte_uq')
      .on(t.pasaporte)
      .where(sql`${t.pasaporte} is not null`),
    check(
      'cliente_persona_chk',
      sql`(${t.tipoPersona} = 'juridica' and ${t.razonSocial} is not null and btrim(${t.razonSocial}) <> '')
        or (${t.tipoPersona} = 'natural' and ${t.nombres} is not null and btrim(${t.nombres}) <> '' and ${t.apellidos} is not null and btrim(${t.apellidos}) <> '')`,
    ),
    check('cliente_limite_credito_chk', sql`${t.limiteCredito} >= 0`),
    check('cliente_dias_plazo_chk', sql`${t.diasPlazo} >= 0`),
  ],
);

// ---------------------------------------------------------------------------
// Fase 1 — Proveedores (T7 de `Docs/plan_implementacion.md`)
// ---------------------------------------------------------------------------

/**
 * Proveedor (maestro de Fase 1).
 *
 * Reutiliza D2 (identificadores fiscales separados con únicos parciales), D3
 * (checks de persona natural/jurídica) y D6 (auditoría transversal). La
 * moneda base y la categoría referencian catálogos ya existentes.
 */
export const proveedor = pgTable(
  'proveedor',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tipoPersona: tipoPersonaEnum('tipo_persona').notNull(),
    razonSocial: varchar('razon_social', { length: 200 }),
    nombres: varchar('nombres', { length: 150 }),
    apellidos: varchar('apellidos', { length: 150 }),
    nit: varchar('nit', { length: 20 }),
    nrc: varchar('nrc', { length: 20 }),
    esAgenteRetencion: boolean('es_agente_retencion').notNull().default(false),
    esAgentePercepcion: boolean('es_agente_percepcion').notNull().default(false),
    categoriaProveedorId: uuid('categoria_proveedor_id').references(() => categoriaProveedor.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    tipoPagoPreferido: tipoPagoEnum('tipo_pago_preferido').notNull().default('contado'),
    diasPlazo: integer('dias_plazo').notNull().default(0),
    monedaCodigo: varchar('moneda_codigo', { length: 3 })
      .notNull()
      .references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    estado: estadoProveedorEnum('estado').notNull().default('activo'),
    activo: boolean('activo').notNull().default(true),
    ...auditColumns(),
  },
  (t) => [
    uniqueIndex('proveedor_nit_uq')
      .on(t.nit)
      .where(sql`${t.nit} is not null`),
    uniqueIndex('proveedor_nrc_uq')
      .on(t.nrc)
      .where(sql`${t.nrc} is not null`),
    check(
      'proveedor_persona_chk',
      sql`(${t.tipoPersona} = 'juridica' and ${t.razonSocial} is not null and btrim(${t.razonSocial}) <> '')
        or (${t.tipoPersona} = 'natural' and ${t.nombres} is not null and btrim(${t.nombres}) <> '' and ${t.apellidos} is not null and btrim(${t.apellidos}) <> '')`,
    ),
    check('proveedor_dias_plazo_chk', sql`${t.diasPlazo} >= 0`),
  ],
);

/** Contacto directo del proveedor (compras, pagos, facturación...). */
export const proveedorContacto = pgTable(
  'proveedor_contacto',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id')
      .notNull()
      .references(() => proveedor.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    tipoContacto: tipoContactoEnum('tipo_contacto').notNull(),
    nombre: varchar('nombre', { length: 150 }).notNull(),
    cargo: varchar('cargo', { length: 100 }),
    telefono: varchar('telefono', { length: 30 }),
    email: varchar('email', { length: 320 }),
    esPrincipal: boolean('es_principal').notNull().default(false),
    ...auditColumns(),
  },
  (t) => [
    index('proveedor_contacto_proveedor_idx').on(t.proveedorId),
    uniqueIndex('proveedor_contacto_principal_uq')
      .on(t.proveedorId)
      .where(sql`${t.esPrincipal} = true`),
    check('proveedor_contacto_nombre_chk', sql`btrim(${t.nombre}) <> ''`),
  ],
);

/** Dirección fiscal, de envío, sucursal o recolección del proveedor. */
export const proveedorDireccion = pgTable(
  'proveedor_direccion',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id')
      .notNull()
      .references(() => proveedor.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    tipoDireccion: tipoDireccionEnum('tipo_direccion').notNull(),
    linea1: varchar('linea1', { length: 200 }).notNull(),
    linea2: varchar('linea2', { length: 200 }),
    municipioId: uuid('municipio_id').references(() => municipio.id, {
      onDelete: 'restrict',
      onUpdate: 'cascade',
    }),
    codigoPostal: varchar('codigo_postal', { length: 20 }),
    referencia: text('referencia'),
    esPrincipal: boolean('es_principal').notNull().default(false),
    ...auditColumns(),
  },
  (t) => [
    index('proveedor_direccion_proveedor_idx').on(t.proveedorId),
    uniqueIndex('proveedor_direccion_principal_uq')
      .on(t.proveedorId)
      .where(sql`${t.esPrincipal} = true`),
    check('proveedor_direccion_linea1_chk', sql`btrim(${t.linea1}) <> ''`),
  ],
);

/**
 * Cuenta bancaria del proveedor.
 *
 * `numero_cuenta` se cifra en reposo en T8; la columna tiene longitud holgada
 * para el texto cifrado. La unicidad por `(proveedor_id, numero_cuenta,
 * banco_id)` se mantiene sobre el valor almacenado. `homologada` solo pasa a
 * `true` mediante `proveedor.cuenta.aprobar` (RN-PROV-02).
 */
export const proveedorCuentaBanco = pgTable(
  'proveedor_cuenta_banco',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    proveedorId: uuid('proveedor_id')
      .notNull()
      .references(() => proveedor.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    bancoId: uuid('banco_id')
      .notNull()
      .references(() => banco.id, { onDelete: 'restrict', onUpdate: 'cascade' }),
    tipoCuenta: tipoCuentaBancoEnum('tipo_cuenta').notNull(),
    numeroCuenta: varchar('numero_cuenta', { length: 255 }).notNull(),
    titular: varchar('titular', { length: 200 }).notNull(),
    swiftIban: varchar('swift_iban', { length: 34 }),
    monedaCodigo: varchar('moneda_codigo', { length: 3 })
      .notNull()
      .references(() => moneda.codigo, { onDelete: 'restrict', onUpdate: 'cascade' }),
    homologada: boolean('homologada').notNull().default(false),
    esPrincipal: boolean('es_principal').notNull().default(false),
    ...auditColumns(),
  },
  (t) => [
    index('proveedor_cuenta_banco_proveedor_idx').on(t.proveedorId),
    unique('proveedor_cuenta_banco_uq').on(t.proveedorId, t.numeroCuenta, t.bancoId),
    uniqueIndex('proveedor_cuenta_banco_principal_uq')
      .on(t.proveedorId)
      .where(sql`${t.esPrincipal} = true`),
    check('proveedor_cuenta_banco_numero_chk', sql`btrim(${t.numeroCuenta}) <> ''`),
    check('proveedor_cuenta_banco_titular_chk', sql`btrim(${t.titular}) <> ''`),
  ],
);
