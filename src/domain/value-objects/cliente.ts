/**
 * Enums de cliente (D5 de `Docs/modelo_datos_v2.md`).
 *
 * El orden y los valores son estables: forman parte del contrato de la base de
 * datos y de la API. Cualquier valor nuevo requiere migración.
 */
export const TIPOS_PERSONA = ['natural', 'juridica'] as const;

export type TipoPersona = (typeof TIPOS_PERSONA)[number];

export const ESTADOS_CLIENTE = [
  'activo',
  'suspendido',
  'bloqueado_mora',
  'bloqueado_exceso_credito',
] as const;

export type EstadoCliente = (typeof ESTADOS_CLIENTE)[number];
