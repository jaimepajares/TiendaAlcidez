import { and, eq, inArray, sum } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { CompraRecepcionRepositoryPort } from '../../../application/ports/CompraRecepcionRepositoryPort';
import { CompraRecepcion } from '../../../domain/entities/CompraRecepcion';
import { ValidationError } from '../../../domain/errors/ValidationError';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

type Row = typeof schema.compraRecepcion.$inferSelect;
type DetRow = typeof schema.compraRecepcionDetalle.$inferSelect;

function toDomain(row: Row, detalles: DetRow[]): CompraRecepcion {
  return CompraRecepcion.rehidratar({
    id: row.id,
    ordenId: row.ordenId,
    fecha: row.fecha,
    observaciones: row.observaciones,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    detalles: detalles.map((d) => ({
      id: d.id,
      recepcionId: d.recepcionId,
      ordenDetalleId: d.ordenDetalleId,
      cantidadRecibida: d.cantidadRecibida,
    })),
  });
}

function agrupar(rows: DetRow[]): Map<string, DetRow[]> {
  const mapa = new Map<string, DetRow[]>();
  for (const row of rows) {
    const lista = mapa.get(row.recepcionId);
    if (lista) lista.push(row);
    else mapa.set(row.recepcionId, [row]);
  }
  return mapa;
}

const ESTADOS_RECEPCIONABLES = new Set(['aprobado', 'enviado', 'parcial']);

/** Repositorio Drizzle de recepciones de mercadería (T15). */
export class DrizzleCompraRecepcionRepository implements CompraRecepcionRepositoryPort {
  constructor(private readonly db: Database) {}

  async registrar(recepcion: CompraRecepcion): Promise<CompraRecepcion> {
    await this.db.transaction(async (tx) => {
      const [orden] = await tx
        .select()
        .from(schema.compraOrden)
        .where(eq(schema.compraOrden.id, recepcion.ordenId))
        .limit(1);
      if (!orden) throw new NotFoundError(`Orden de compra no encontrada: ${recepcion.ordenId}`);
      if (!ESTADOS_RECEPCIONABLES.has(orden.estado)) {
        throw new ValidationError(
          `No se puede recibir mercadería de una orden en estado ${orden.estado}`,
        );
      }

      const lineasOrden = await tx
        .select()
        .from(schema.compraOrdenDetalle)
        .where(eq(schema.compraOrdenDetalle.ordenId, orden.id));
      const lineasPorId = new Map(lineasOrden.map((l) => [l.id, l]));

      // Cantidad ya recibida por línea de OC (todas las recepciones previas).
      const previas = await tx
        .select({
          ordenDetalleId: schema.compraRecepcionDetalle.ordenDetalleId,
          total: sum(schema.compraRecepcionDetalle.cantidadRecibida).mapWith(String),
        })
        .from(schema.compraRecepcionDetalle)
        .innerJoin(
          schema.compraRecepcion,
          eq(schema.compraRecepcion.id, schema.compraRecepcionDetalle.recepcionId),
        )
        .where(eq(schema.compraRecepcion.ordenId, orden.id))
        .groupBy(schema.compraRecepcionDetalle.ordenDetalleId);
      const recibidoPorLinea = new Map(previas.map((r) => [r.ordenDetalleId, Number(r.total ?? '0')]));

      // Acumular lo que trae esta recepción (puede traer varias líneas de la misma OC).
      const nuevoPorLinea = new Map<string, number>();
      for (const det of recepcion.detalles) {
        const linea = lineasPorId.get(det.ordenDetalleId);
        if (!linea) {
          throw new ValidationError(
            `La línea ${det.ordenDetalleId} no pertenece a la orden ${orden.id}`,
          );
        }
        const actual = nuevoPorLinea.get(det.ordenDetalleId) ?? 0;
        nuevoPorLinea.set(det.ordenDetalleId, actual + Number(det.cantidadRecibida));
      }

      for (const [ordenDetalleId, nuevo] of nuevoPorLinea) {
        const linea = lineasPorId.get(ordenDetalleId)!;
        const yaRecibido = recibidoPorLinea.get(ordenDetalleId) ?? 0;
        const ordenado = Number(linea.cantidad);
        if (yaRecibido + nuevo > ordenado + 1e-9) {
          throw new ValidationError(
            `La cantidad recibida (${yaRecibido + nuevo}) excede la ordenada (${ordenado}) para la línea ${ordenDetalleId}`,
          );
        }
      }

      await tx.insert(schema.compraRecepcion).values({
        id: recepcion.id,
        ordenId: recepcion.ordenId,
        fecha: recepcion.fecha,
        observaciones: recepcion.observaciones,
        createdAt: recepcion.createdAt,
        updatedAt: recepcion.updatedAt,
        createdBy: recepcion.createdBy,
        updatedBy: recepcion.updatedBy,
      });
      await tx.insert(schema.compraRecepcionDetalle).values(
        recepcion.detalles.map((d) => ({
          id: d.id,
          recepcionId: recepcion.id,
          ordenDetalleId: d.ordenDetalleId,
          cantidadRecibida: d.cantidadRecibida,
        })),
      );

      // Determinar estado resultante de la OC: completado si todas las líneas están completas.
      let completa = true;
      for (const linea of lineasOrden) {
        const yaRecibido = recibidoPorLinea.get(linea.id) ?? 0;
        const nuevo = nuevoPorLinea.get(linea.id) ?? 0;
        if (yaRecibido + nuevo < Number(linea.cantidad) - 1e-9) {
          completa = false;
          break;
        }
      }
      const nuevoEstado = completa ? 'completado' : 'parcial';
      await tx
        .update(schema.compraOrden)
        .set({ estado: nuevoEstado, updatedAt: recepcion.updatedAt, updatedBy: recepcion.updatedBy })
        .where(eq(schema.compraOrden.id, orden.id));
    });

    return this.obtener(recepcion.id);
  }

  async buscarPorId(id: string): Promise<CompraRecepcion | null> {
    const [row] = await this.db
      .select()
      .from(schema.compraRecepcion)
      .where(eq(schema.compraRecepcion.id, id))
      .limit(1);
    if (!row) return null;
    const detalles = await this.db
      .select()
      .from(schema.compraRecepcionDetalle)
      .where(eq(schema.compraRecepcionDetalle.recepcionId, id));
    return toDomain(row, detalles);
  }

  async listarPorOrden(ordenId: string): Promise<CompraRecepcion[]> {
    const rows = await this.db
      .select()
      .from(schema.compraRecepcion)
      .where(eq(schema.compraRecepcion.ordenId, ordenId));
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const detalles = await this.db
      .select()
      .from(schema.compraRecepcionDetalle)
      .where(inArray(schema.compraRecepcionDetalle.recepcionId, ids));
    const por = agrupar(detalles);
    return rows.map((row) => toDomain(row, por.get(row.id) ?? []));
  }

  private async obtener(id: string): Promise<CompraRecepcion> {
    const r = await this.buscarPorId(id);
    if (!r) throw new Error(`Recepción no encontrada: ${id}`);
    return r;
  }
}
