import { asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { CompraOrdenRepositoryPort } from '../../../application/ports/CompraOrdenRepositoryPort';
import { CompraOrden } from '../../../domain/entities/CompraOrden';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

type Row = typeof schema.compraOrden.$inferSelect;
type DetRow = typeof schema.compraOrdenDetalle.$inferSelect;

function toDomain(row: Row, detalles: DetRow[]): CompraOrden {
  return CompraOrden.rehidratar({
    id: row.id,
    proveedorId: row.proveedorId,
    fecha: row.fecha,
    fechaEntregaEsperada: row.fechaEntregaEsperada,
    monedaCodigo: row.monedaCodigo,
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

function agrupar(rows: DetRow[]): Map<string, DetRow[]> {
  const mapa = new Map<string, DetRow[]>();
  for (const row of rows) {
    const lista = mapa.get(row.ordenId);
    if (lista) lista.push(row);
    else mapa.set(row.ordenId, [row]);
  }
  return mapa;
}

export class DrizzleCompraOrdenRepository implements CompraOrdenRepositoryPort {
  constructor(private readonly db: Database) {}

  async crear(orden: CompraOrden): Promise<CompraOrden> {
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.compraOrden).values(this.header(orden));
      await this.escribirDetalles(tx, orden);
    });
    return this.obtener(orden.id);
  }

  async actualizar(orden: CompraOrden): Promise<CompraOrden> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.compraOrden)
        .set({
          proveedorId: orden.proveedorId,
          fecha: orden.fecha,
          fechaEntregaEsperada: orden.fechaEntregaEsperada,
          monedaCodigo: orden.monedaCodigo,
          estado: orden.estado,
          observaciones: orden.observaciones,
          subtotal: orden.subtotal.toDecimalString(),
          impuestoTotal: orden.impuestoTotal.toDecimalString(),
          total: orden.total.toDecimalString(),
          updatedAt: orden.updatedAt,
          updatedBy: orden.updatedBy,
        })
        .where(eq(schema.compraOrden.id, orden.id))
        .returning({ id: schema.compraOrden.id });
      if (!row) throw new Error(`Orden de compra no encontrada: ${orden.id}`);
      await this.escribirDetalles(tx, orden);
    });
    return this.obtener(orden.id);
  }

  async buscarPorId(id: string): Promise<CompraOrden | null> {
    const [row] = await this.db.select().from(schema.compraOrden).where(eq(schema.compraOrden.id, id)).limit(1);
    if (!row) return null;
    const detalles = await this.db
      .select()
      .from(schema.compraOrdenDetalle)
      .where(eq(schema.compraOrdenDetalle.ordenId, id))
      .orderBy(asc(schema.compraOrdenDetalle.id));
    return toDomain(row, detalles);
  }

  async listar(): Promise<CompraOrden[]> {
    const rows = await this.db.select().from(schema.compraOrden).orderBy(asc(schema.compraOrden.createdAt));
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const detalles = await this.db
      .select()
      .from(schema.compraOrdenDetalle)
      .where(inArray(schema.compraOrdenDetalle.ordenId, ids))
      .orderBy(asc(schema.compraOrdenDetalle.id));
    const por = agrupar(detalles);
    return rows.map((row) => toDomain(row, por.get(row.id) ?? []));
  }

  async tieneDocumentosVinculados(id: string): Promise<boolean> {
    const [recepcion] = await this.db
      .select({ id: schema.compraRecepcion.id })
      .from(schema.compraRecepcion)
      .where(eq(schema.compraRecepcion.ordenId, id))
      .limit(1);
    if (recepcion) return true;
    const [factura] = await this.db
      .select({ facturaId: schema.compraFacturaOrden.facturaId })
      .from(schema.compraFacturaOrden)
      .where(eq(schema.compraFacturaOrden.ordenId, id))
      .limit(1);
    return Boolean(factura);
  }

  private async obtener(id: string): Promise<CompraOrden> {
    const o = await this.buscarPorId(id);
    if (!o) throw new Error(`Orden de compra no encontrada: ${id}`);
    return o;
  }

  private header(orden: CompraOrden) {
    return {
      id: orden.id,
      proveedorId: orden.proveedorId,
      fecha: orden.fecha,
      fechaEntregaEsperada: orden.fechaEntregaEsperada,
      monedaCodigo: orden.monedaCodigo,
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

  private async escribirDetalles(tx: Transaction, orden: CompraOrden): Promise<void> {
    await tx.delete(schema.compraOrdenDetalle).where(eq(schema.compraOrdenDetalle.ordenId, orden.id));
    if (orden.detalles.length > 0) {
      await tx.insert(schema.compraOrdenDetalle).values(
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
