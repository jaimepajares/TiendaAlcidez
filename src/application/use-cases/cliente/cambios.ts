import type { ClienteSnapshot } from '../../../domain/entities/Cliente';

/**
 * Campos auditables de un cliente. Se excluyen las fechas y los actores porque
 * la bitácora ya registra `actor_id` y `created_at`.
 */
const CAMPOS = [
  'tipoPersona',
  'razonSocial',
  'nombres',
  'apellidos',
  'nombreComercial',
  'nit',
  'nrc',
  'dui',
  'pasaporte',
  'esContribuyenteIva',
  'esAgenteRetencion',
  'esAgentePercepcion',
  'categoriaClienteId',
  'zonaId',
  'listaPrecioId',
  'limiteCredito',
  'diasPlazo',
  'estado',
  'activo',
] as const satisfies readonly (keyof ClienteSnapshot)[];

type Cambios = Record<string, { antes: unknown; despues: unknown }>;

/**
 * Calcula el diff serializable entre dos snapshots. Devuelve `null` cuando no
 * hay cambios, para no escribir entradas vacías en `audit_log`.
 */
export function calcularCambios(antes: ClienteSnapshot, despues: ClienteSnapshot): Cambios | null {
  const cambios: Cambios = {};

  for (const campo of CAMPOS) {
    if (antes[campo] !== despues[campo]) {
      cambios[campo] = { antes: antes[campo], despues: despues[campo] };
    }
  }

  return Object.keys(cambios).length > 0 ? cambios : null;
}
