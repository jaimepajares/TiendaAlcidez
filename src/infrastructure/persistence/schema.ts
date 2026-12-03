import { pgEnum } from 'drizzle-orm/pg-core';

/**
 * Enums nativos de PostgreSQL (decisión D5 de `Docs/modelo_datos_v2.md`).
 *
 * Los valores son estables y forman parte del contrato de la base de datos.
 * Las tablas que los consumen se agregan en tareas posteriores (T2+); estos
 * tipos se declaran aquí para que Drizzle los reconozca al crear el esquema.
 */
export const tipoPersonaEnum = pgEnum('tipo_persona', ['natural', 'juridica']);

export const estadoClienteEnum = pgEnum('estado_cliente', [
  'activo',
  'suspendido',
  'bloqueado_mora',
  'bloqueado_exceso_credito',
]);

export const estadoProveedorEnum = pgEnum('estado_proveedor', ['activo', 'inactivo', 'bloqueado']);

export const tipoDireccionEnum = pgEnum('tipo_direccion', [
  'fiscal',
  'envio',
  'sucursal',
  'recoleccion',
]);

export const tipoContactoEnum = pgEnum('tipo_contacto', [
  'compras',
  'pagos',
  'logistica',
  'ventas',
  'facturacion',
  'soporte',
  'general',
]);

export const tipoCuentaBancoEnum = pgEnum('tipo_cuenta_banco', ['ahorro', 'corriente']);

export const tipoImpuestoEnum = pgEnum('tipo_impuesto', [
  'iva',
  'retencion_renta',
  'retencion_iva',
  'percepcion',
  'otro',
]);

export const tipoPagoEnum = pgEnum('tipo_pago', ['contado', 'credito']);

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
