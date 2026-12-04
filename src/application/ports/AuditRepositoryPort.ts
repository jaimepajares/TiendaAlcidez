/**
 * Registro de auditoría transversal (T4 de `Docs/plan_implementacion.md`).
 *
 * La bitácora es append-only: este puerto solo permite insertar y leer. La
 * base refuerza la inmutabilidad con un trigger (ver migración).
 */
export interface AuditEntryInput {
  /** `usuario.id` del actor; nulo para acciones de sistema o seed. */
  actorId?: string | null;
  /** Tabla o agregado afectado (por ejemplo `banco`, `cliente`). */
  entidad: string;
  /** PK UUID del registro afectado. */
  entidadId: string;
  /** Acción de negocio (`crear`, `actualizar`, `aprobar`, `anular`...). */
  accion: string;
  /** Diff serializable de los campos modificados. */
  cambios?: Record<string, unknown> | null;
  /** IP de origen cuando esté disponible. */
  ip?: string | null;
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  entidad: string;
  entidadId: string;
  accion: string;
  cambios: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
}

export interface AuditFilter {
  entidad?: string;
  entidadId?: string;
  /** Máximo de filas a devolver (por defecto 100, tope 1000). */
  limit?: number;
}

export interface AuditRepositoryPort {
  record(entry: AuditEntryInput): Promise<AuditEntry>;
  list(filter?: AuditFilter): Promise<AuditEntry[]>;
}
