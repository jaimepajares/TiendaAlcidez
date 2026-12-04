import { and, desc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type {
  AuditEntry,
  AuditEntryInput,
  AuditFilter,
  AuditRepositoryPort,
} from '../../../application/ports/AuditRepositoryPort';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

/**
 * Proyecta una fila Drizzle al contrato del puerto. El timestamp se expone
 * como ISO 8601 porque el dominio no conoce `Date` de la base.
 */
function toEntry(row: typeof schema.auditLog.$inferSelect): AuditEntry {
  return {
    id: row.id,
    actorId: row.actorId,
    entidad: row.entidad,
    entidadId: row.entidadId,
    accion: row.accion,
    cambios: row.cambios ?? null,
    ip: row.ip,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Implementación Drizzle de `AuditRepositoryPort`.
 *
 * `audit_log` es append-only a nivel de base: este repositorio no expone
 * actualización ni borrado. Para lecturas, filtra por entidad y ordena por
 * `created_at` descendente.
 */
export class DrizzleAuditRepository implements AuditRepositoryPort {
  constructor(private readonly db: Database) {}

  async record(entry: AuditEntryInput): Promise<AuditEntry> {
    const [row] = await this.db
      .insert(schema.auditLog)
      .values({
        actorId: entry.actorId ?? null,
        entidad: entry.entidad,
        entidadId: entry.entidadId,
        accion: entry.accion,
        cambios: entry.cambios ?? null,
        ip: entry.ip ?? null,
      })
      .returning();

    if (!row) {
      throw new Error('No se pudo registrar la entrada de auditoría');
    }

    return toEntry(row);
  }

  async list(filter: AuditFilter = {}): Promise<AuditEntry[]> {
    const conditions = [];
    if (filter.entidad) conditions.push(eq(schema.auditLog.entidad, filter.entidad));
    if (filter.entidadId) conditions.push(eq(schema.auditLog.entidadId, filter.entidadId));

    const limit = Math.min(Math.max(filter.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);

    const rows = await this.db
      .select()
      .from(schema.auditLog)
      .where(and(...conditions))
      .orderBy(desc(schema.auditLog.createdAt))
      .limit(limit);

    return rows.map(toEntry);
  }
}
