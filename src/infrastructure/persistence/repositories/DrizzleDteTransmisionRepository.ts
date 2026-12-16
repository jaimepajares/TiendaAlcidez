import { and, asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { DteTransmisionRepositoryPort, DteTransmisionRecord, RegistrarDteTransmisionInput } from '../../../application/ports/DteTransmisionRepositoryPort';
import type { EstadoTransmisionDte } from '../../../application/ports/DtePort';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

export class DrizzleDteTransmisionRepository implements DteTransmisionRepositoryPort {
  constructor(private readonly db: Database) {}

  async registrar(input: RegistrarDteTransmisionInput): Promise<DteTransmisionRecord> {
    const [row] = await this.db
      .insert(schema.dteTransmision)
      .values({
        documentoTipo: input.documentoTipo,
        documentoId: input.documentoId,
        estado: input.estado,
        intentos: 1,
        ultimoError: input.mensaje ?? null,
        codigoGeneracion: input.codigoGeneracion ?? null,
        selloRecibido: input.selloRecibido ?? null,
        respuesta: (input.respuesta as any) ?? null,
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      })
      .returning();
    return this.map(row!);
  }

  async listarPorDocumento(documentoTipo: string, documentoId: string): Promise<DteTransmisionRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.dteTransmision)
      .where(and(eq(schema.dteTransmision.documentoTipo, documentoTipo), eq(schema.dteTransmision.documentoId, documentoId)))
      .orderBy(asc(schema.dteTransmision.createdAt));
    return rows.map((r) => this.map(r));
  }

  private map(row: typeof schema.dteTransmision.$inferSelect): DteTransmisionRecord {
    return {
      id: row.id,
      documentoTipo: row.documentoTipo,
      documentoId: row.documentoId,
      estado: row.estado as EstadoTransmisionDte,
      intentos: row.intentos,
      ultimoError: row.ultimoError,
      codigoGeneracion: row.codigoGeneracion,
      selloRecibido: row.selloRecibido,
      respuesta: row.respuesta,
    };
  }
}
