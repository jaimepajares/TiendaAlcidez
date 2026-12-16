import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { ExposicionCreditoCliente, VentaOrdenRepositoryPort } from '../../../application/ports/VentaOrdenRepositoryPort';
import { VentaOrden } from '../../../domain/entities/VentaOrden';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = typeof schema.ventaOrden.$inferSelect;
type Det = typeof schema.ventaOrdenDetalle.$inferSelect;

function toDomain(row: Row, detalles: Det[]): VentaOrden {
  return VentaOrden.rehidratar({
    id: row.id,
    clienteId: row.clienteId,
    cotizacionId: row.cotizacionId,
    fecha: row.fecha,
    monedaCodigo: row.monedaCodigo,
    tipoPago: row.tipoPago as 'contado' | 'credito',
    estado: row.estado as any,
    observaciones: row.observaciones,
    subtotal: row.subtotal,
    impuestoTotal: row.impuestoTotal,
    total: row.total,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    detalles: detalles.map((d) => ({
      id: d.id,
      ordenId: d.ordenId,
      itemId: d.itemId,
      cantidad: d.cantidad,
      precioUnitario: d.precioUnitario,
      descuento: d.descuento,
      impuestoId: d.impuestoId,
      subtotal: d.subtotal,
    })),
  });
}

export class DrizzleVentaOrdenRepository implements VentaOrdenRepositoryPort {
  constructor(private readonly db: Database) {}

  async crear(orden: VentaOrden): Promise<VentaOrden> {
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.ventaOrden).values(this.header(orden));
      await this.detalles(tx, orden);
    });
    return this.obtener(orden.id);
  }

  async actualizar(orden: VentaOrden): Promise<VentaOrden> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.ventaOrden)
        .set({
          clienteId: orden.clienteId,
          cotizacionId: orden.cotizacionId,
          fecha: orden.fecha,
          monedaCodigo: orden.monedaCodigo,
          tipoPago: orden.tipoPago,
          estado: orden.estado,
          observaciones: orden.observaciones,
          subtotal: orden.subtotal.toDecimalString(),
          impuestoTotal: orden.impuestoTotal.toDecimalString(),
          total: orden.total.toDecimalString(),
          updatedAt: orden.updatedAt,
          updatedBy: orden.updatedBy,
        })
        .where(eq(schema.ventaOrden.id, orden.id))
        .returning({ id: schema.ventaOrden.id });
      if (!row) throw new Error(`Orden de venta no encontrada: ${orden.id}`);
      await this.detalles(tx, orden);
    });
    return this.obtener(orden.id);
  }

  async buscarPorId(id: string): Promise<VentaOrden | null> {
    const [row] = await this.db.select().from(schema.ventaOrden).where(eq(schema.ventaOrden.id, id)).limit(1);
    if (!row) return null;
    const det = await this.db
      .select()
      .from(schema.ventaOrdenDetalle)
      .where(eq(schema.ventaOrdenDetalle.ordenId, id))
      .orderBy(asc(schema.ventaOrdenDetalle.id));
    return toDomain(row, det);
  }

  async listar(): Promise<VentaOrden[]> {
    const rows = await this.db.select().from(schema.ventaOrden).orderBy(asc(schema.ventaOrden.createdAt));
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const det = await this.db
      .select()
      .from(schema.ventaOrdenDetalle)
      .where(inArray(schema.ventaOrdenDetalle.ordenId, ids))
      .orderBy(asc(schema.ventaOrdenDetalle.id));
    const map = new Map<string, Det[]>();
    for (const d of det) {
      const list = map.get(d.ordenId);
      if (list) list.push(d);
      else map.set(d.ordenId, [d]);
    }
    return rows.map((r) => toDomain(r, map.get(r.id) ?? []));
  }

  async obtenerExposicionCredito(clienteId: string, excluirOrdenId?: string): Promise<ExposicionCreditoCliente> {
    const [cxc] = await this.db
      .select({ total: sql<string>`coalesce(sum(${schema.cxcDocumento.saldoPendiente}), 0)` })
      .from(schema.cxcDocumento)
      .where(and(eq(schema.cxcDocumento.clienteId, clienteId), ne(schema.cxcDocumento.estado, 'anulado')));

    const condiciones = [
      eq(schema.ventaOrden.clienteId, clienteId),
      eq(schema.ventaOrden.estado, 'confirmada'),
      eq(schema.ventaOrden.tipoPago, 'credito'),
    ];
    if (excluirOrdenId) condiciones.push(ne(schema.ventaOrden.id, excluirOrdenId));

    const [ordenes] = await this.db
      .select({ total: sql<string>`coalesce(sum(${schema.ventaOrden.total}), 0)` })
      .from(schema.ventaOrden)
      .where(and(...condiciones));

    return {
      saldoCxcPendiente: String(cxc?.total ?? '0'),
      totalOrdenesConfirmadasNoFacturadas: String(ordenes?.total ?? '0'),
    };
  }

  private async obtener(id: string): Promise<VentaOrden> {
    const o = await this.buscarPorId(id);
    if (!o) throw new Error(`Orden de venta no encontrada: ${id}`);
    return o;
  }

  private header(orden: VentaOrden) {
    return {
      id: orden.id,
      clienteId: orden.clienteId,
      cotizacionId: orden.cotizacionId,
      fecha: orden.fecha,
      monedaCodigo: orden.monedaCodigo,
      tipoPago: orden.tipoPago,
      estado: orden.estado,
      observaciones: orden.observaciones,
      subtotal: orden.subtotal.toDecimalString(),
      impuestoTotal: orden.impuestoTotal.toDecimalString(),
      total: orden.total.toDecimalString(),
      createdAt: orden.createdAt,
      updatedAt: orden.updatedAt,
      createdBy: orden.createdBy,
      updatedBy: orden.updatedBy,
    };
  }

  private async detalles(tx: Tx, orden: VentaOrden): Promise<void> {
    await tx.delete(schema.ventaOrdenDetalle).where(eq(schema.ventaOrdenDetalle.ordenId, orden.id));
    if (orden.detalles.length > 0) {
      await tx.insert(schema.ventaOrdenDetalle).values(
        orden.detalles.map((d) => ({
          id: d.id,
          ordenId: orden.id,
          itemId: d.itemId,
          cantidad: d.cantidad,
          precioUnitario: d.precioUnitario,
          descuento: d.descuento,
          impuestoId: d.impuestoId,
          subtotal: d.subtotal,
        })),
      );
    }
  }
}
