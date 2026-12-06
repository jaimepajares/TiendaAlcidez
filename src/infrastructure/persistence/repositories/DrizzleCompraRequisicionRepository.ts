import { asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { CompraRequisicionRepositoryPort } from '../../../application/ports/CompraRequisicionRepositoryPort';
import { CompraRequisicion } from '../../../domain/entities/CompraRequisicion';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

type ReqRow = typeof schema.compraRequisicion.$inferSelect;
type DetRow = typeof schema.compraRequisicionDetalle.$inferSelect;

function toDomain(row: ReqRow, detalles: DetRow[]): CompraRequisicion {
  return CompraRequisicion.rehidratar({
    id: row.id,
    fecha: row.fecha,
    estado: row.estado as 'borrador' | 'pendiente_aprobacion' | 'aprobado' | 'anulado',
    observaciones: row.observaciones,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    detalles: detalles.map((d) => ({
      id: d.id,
      requisicionId: d.requisicionId,
      itemId: d.itemId,
      cantidad: d.cantidad,
      observaciones: d.observaciones,
    })),
  });
}

function agruparDetalles(rows: DetRow[]): Map<string, DetRow[]> {
  const mapa = new Map<string, DetRow[]>();
  for (const row of rows) {
    const lista = mapa.get(row.requisicionId);
    if (lista) lista.push(row);
    else mapa.set(row.requisicionId, [row]);
  }
  return mapa;
}

/** Repositorio Drizzle del agregado requisición (T11). */
export class DrizzleCompraRequisicionRepository implements CompraRequisicionRepositoryPort {
  constructor(private readonly db: Database) {}

  async crear(requisicion: CompraRequisicion): Promise<CompraRequisicion> {
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.compraRequisicion).values({
        id: requisicion.id,
        fecha: requisicion.fecha,
        estado: requisicion.estado,
        observaciones: requisicion.observaciones,
        createdAt: requisicion.createdAt,
        updatedAt: requisicion.updatedAt,
        createdBy: requisicion.createdBy,
        updatedBy: requisicion.updatedBy,
      });
      await this.escribirDetalles(tx, requisicion);
    });
    return this.obtener(requisicion.id);
  }

  async actualizar(requisicion: CompraRequisicion): Promise<CompraRequisicion> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.compraRequisicion)
        .set({
          fecha: requisicion.fecha,
          estado: requisicion.estado,
          observaciones: requisicion.observaciones,
          updatedAt: requisicion.updatedAt,
          updatedBy: requisicion.updatedBy,
        })
        .where(eq(schema.compraRequisicion.id, requisicion.id))
        .returning({ id: schema.compraRequisicion.id });

      if (!row) throw new Error(`Requisición no encontrada: ${requisicion.id}`);
      await this.escribirDetalles(tx, requisicion);
    });
    return this.obtener(requisicion.id);
  }

  async buscarPorId(id: string): Promise<CompraRequisicion | null> {
    const [row] = await this.db
      .select()
      .from(schema.compraRequisicion)
      .where(eq(schema.compraRequisicion.id, id))
      .limit(1);
    if (!row) return null;

    const detalles = await this.db
      .select()
      .from(schema.compraRequisicionDetalle)
      .where(eq(schema.compraRequisicionDetalle.requisicionId, id))
      .orderBy(asc(schema.compraRequisicionDetalle.id));

    return toDomain(row, detalles);
  }

  async listar(): Promise<CompraRequisicion[]> {
    const rows = await this.db
      .select()
      .from(schema.compraRequisicion)
      .orderBy(asc(schema.compraRequisicion.createdAt));
    if (rows.length === 0) return [];

    const ids = rows.map((r) => r.id);
    const detalles = await this.db
      .select()
      .from(schema.compraRequisicionDetalle)
      .where(inArray(schema.compraRequisicionDetalle.requisicionId, ids))
      .orderBy(asc(schema.compraRequisicionDetalle.id));
    const porReq = agruparDetalles(detalles);
    return rows.map((row) => toDomain(row, porReq.get(row.id) ?? []));
  }

  private async obtener(id: string): Promise<CompraRequisicion> {
    const req = await this.buscarPorId(id);
    if (!req) throw new Error(`Requisición no encontrada: ${id}`);
    return req;
  }

  private async escribirDetalles(tx: Transaction, requisicion: CompraRequisicion): Promise<void> {
    await tx
      .delete(schema.compraRequisicionDetalle)
      .where(eq(schema.compraRequisicionDetalle.requisicionId, requisicion.id));

    if (requisicion.detalles.length > 0) {
      await tx.insert(schema.compraRequisicionDetalle).values(
        requisicion.detalles.map((d) => ({
          id: d.id,
          requisicionId: requisicion.id,
          itemId: d.itemId,
          cantidad: d.cantidad,
          observaciones: d.observaciones,
        })),
      );
    }
  }
}
