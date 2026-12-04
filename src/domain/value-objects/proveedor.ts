/**
 * Enums de proveedor (D5 de `Docs/modelo_datos_v2.md`).
 *
 * El orden y los valores son estables: forman parte del contrato de la base de
 * datos y de la API. Cualquier valor nuevo requiere migración.
 */
export const TIPOS_PAGO = ['contado', 'credito'] as const;

export type TipoPago = (typeof TIPOS_PAGO)[number];

export const ESTADOS_PROVEEDOR = ['activo', 'inactivo', 'bloqueado'] as const;

export type EstadoProveedor = (typeof ESTADOS_PROVEEDOR)[number];

/** Tipos de dirección de proveedor (recolección y fiscal, entre otras). */
export const TIPOS_DIRECCION = ['fiscal', 'envio', 'sucursal', 'recoleccion'] as const;

export type TipoDireccion = (typeof TIPOS_DIRECCION)[number];

/** Tipos de contacto directo del proveedor (ventas, facturación, soporte...). */
export const TIPOS_CONTACTO = [
  'compras',
  'pagos',
  'logistica',
  'ventas',
  'facturacion',
  'soporte',
  'general',
] as const;

export type TipoContacto = (typeof TIPOS_CONTACTO)[number];

export const TIPOS_CUENTA_BANCO = ['ahorro', 'corriente'] as const;

export type TipoCuentaBanco = (typeof TIPOS_CUENTA_BANCO)[number];
