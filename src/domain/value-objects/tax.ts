/**
 * Tipos de impuesto soportados (enum `tipo_impuesto` de PostgreSQL).
 *
 * El orden y los valores son estables: forman parte del contrato de la base
 * de datos y de la API. Cualquier valor nuevo requiere migración.
 */
export const TIPOS_IMPUESTO = [
  'iva',
  'retencion_renta',
  'retencion_iva',
  'percepcion',
  'otro',
] as const;

export type TipoImpuesto = (typeof TIPOS_IMPUESTO)[number];
