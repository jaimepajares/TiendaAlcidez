import type { ProveedorSnapshot } from '../../../domain/entities/Proveedor';

/**
 * Campos auditables del maestro de proveedor. Se excluyen contactos,
 * direcciones y cuentas bancarias (se auditan aparte, sin exponer números de
 * cuenta) junto con fechas y actores.
 */
const CAMPOS = [
  'tipoPersona',
  'razonSocial',
  'nombres',
  'apellidos',
  'nit',
  'nrc',
  'esAgenteRetencion',
  'esAgentePercepcion',
  'categoriaProveedorId',
  'tipoPagoPreferido',
  'diasPlazo',
  'monedaCodigo',
  'estado',
  'activo',
] as const satisfies readonly (keyof ProveedorSnapshot)[];

type Cambios = Record<string, { antes: unknown; despues: unknown }>;

/**
 * Calcula el diff serializable entre dos snapshots. Devuelve `null` cuando no
 * hay cambios, para no escribir entradas vacías en `audit_log`.
 */
export function calcularCambios(antes: ProveedorSnapshot, despues: ProveedorSnapshot): Cambios | null {
  const cambios: Cambios = {};

  for (const campo of CAMPOS) {
    if (antes[campo] !== despues[campo]) {
      cambios[campo] = { antes: antes[campo], despues: despues[campo] };
    }
  }

  return Object.keys(cambios).length > 0 ? cambios : null;
}

/** Resumen auditable de cuentas sin exponer el número completo. */
export function resumirCuentas(proveedor: ProveedorSnapshot): Record<string, unknown>[] {
  return proveedor.cuentasBancarias.map((cuenta) => ({
    id: cuenta.id,
    bancoId: cuenta.bancoId,
    homologada: cuenta.homologada,
    esPrincipal: cuenta.esPrincipal,
  }));
}

/**
 * Proyección segura para auditar el alta de un proveedor.
 *
 * Contactos y direcciones no son sensibles y se guardan completos; las cuentas
 * bancarias se resumen para no persistir números de cuenta en `audit_log`.
 */
export function auditoriaCreacion(proveedor: ProveedorSnapshot): Record<string, unknown> {
  return {
    tipoPersona: proveedor.tipoPersona,
    razonSocial: proveedor.razonSocial,
    nombres: proveedor.nombres,
    apellidos: proveedor.apellidos,
    nit: proveedor.nit,
    nrc: proveedor.nrc,
    esAgenteRetencion: proveedor.esAgenteRetencion,
    esAgentePercepcion: proveedor.esAgentePercepcion,
    categoriaProveedorId: proveedor.categoriaProveedorId,
    tipoPagoPreferido: proveedor.tipoPagoPreferido,
    diasPlazo: proveedor.diasPlazo,
    monedaCodigo: proveedor.monedaCodigo,
    estado: proveedor.estado,
    activo: proveedor.activo,
    contactos: proveedor.contactos,
    direcciones: proveedor.direcciones,
    cuentasBancarias: resumirCuentas(proveedor),
  };
}
