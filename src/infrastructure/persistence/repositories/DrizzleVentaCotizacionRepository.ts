import { asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { VentaCotizacionRepositoryPort } from '../../../application/ports/VentaCotizacionRepositoryPort';
import { VentaCotizacion } from '../../../domain/entities/VentaCotizacion';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = typeof schema.ventaCotizacion.$inferSelect;
type Det = typeof schema.ventaCotizacionDetalle.$inferSelect;

function toDomain(row: Row, detalles: Det[]): VentaCotizacion {
  return VentaCotizacion.rehidratar({
    id: row.id, clienteId: row.clienteId, fechaEmision: row.fechaEmision, fechaVencimiento: row.fechaVencimiento,
    monedaCodigo: row.monedaCodigo, estado: row.estado as any, observaciones: row.observaciones,
    subtotal: row.subtotal, impuestoTotal: row.impuestoTotal, total: row.total,
    createdAt: row.createdAt, updatedAt: row.updatedAt, createdBy: row.createdBy, updatedBy: row.updatedBy,
    detalles: detalles.map((d) => ({ id: d.id, cotizacionId: d.cotizacionId, itemId: d.itemId, cantidad: d.cantidad, precioUnitario: d.precioUnitario, descuento: d.descuento, impuestoId: d.impuestoId, subtotal: d.subtotal })),
  });
}

export class DrizzleVentaCotizacionRepository implements VentaCotizacionRepositoryPort {
  constructor(private readonly db: Database) {}
  async crear(c: VentaCotizacion): Promise<VentaCotizacion> {
    await this.db.transaction(async (tx) => { await tx.insert(schema.ventaCotizacion).values(this.h(c)); await this.det(tx, c); });
    return this.obtener(c.id);
  }
  async actualizar(c: VentaCotizacion): Promise<VentaCotizacion> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx.update(schema.ventaCotizacion).set({ clienteId:c.clienteId, fechaEmision:c.fechaEmision, fechaVencimiento:c.fechaVencimiento, monedaCodigo:c.monedaCodigo, estado:c.estado, observaciones:c.observaciones, subtotal:c.subtotal.toDecimalString(), impuestoTotal:c.impuestoTotal.toDecimalString(), total:c.total.toDecimalString(), updatedAt:c.updatedAt, updatedBy:c.updatedBy }).where(eq(schema.ventaCotizacion.id,c.id)).returning({id:schema.ventaCotizacion.id});
      if(!row) throw new Error(`Cotización no encontrada: ${c.id}`);
      await this.det(tx, c);
    });
    return this.obtener(c.id);
  }
  async buscarPorId(id: string): Promise<VentaCotizacion | null> {
    const [row] = await this.db.select().from(schema.ventaCotizacion).where(eq(schema.ventaCotizacion.id,id)).limit(1);
    if(!row) return null;
    const det = await this.db.select().from(schema.ventaCotizacionDetalle).where(eq(schema.ventaCotizacionDetalle.cotizacionId,id)).orderBy(asc(schema.ventaCotizacionDetalle.id));
    return toDomain(row, det);
  }
  async listar(): Promise<VentaCotizacion[]> {
    const rows = await this.db.select().from(schema.ventaCotizacion).orderBy(asc(schema.ventaCotizacion.createdAt));
    if(rows.length===0) return [];
    const ids = rows.map((r)=>r.id);
    const det = await this.db.select().from(schema.ventaCotizacionDetalle).where(inArray(schema.ventaCotizacionDetalle.cotizacionId,ids)).orderBy(asc(schema.ventaCotizacionDetalle.id));
    const map = new Map<string, Det[]>(); for(const d of det){ const l=map.get(d.cotizacionId); if(l) l.push(d); else map.set(d.cotizacionId,[d]); }
    return rows.map((r)=>toDomain(r, map.get(r.id) ?? []));
  }
  private async obtener(id: string): Promise<VentaCotizacion> { const c = await this.buscarPorId(id); if(!c) throw new Error(`Cotización no encontrada: ${id}`); return c; }
  private h(c: VentaCotizacion) { return { id:c.id, clienteId:c.clienteId, fechaEmision:c.fechaEmision, fechaVencimiento:c.fechaVencimiento, monedaCodigo:c.monedaCodigo, estado:c.estado, observaciones:c.observaciones, subtotal:c.subtotal.toDecimalString(), impuestoTotal:c.impuestoTotal.toDecimalString(), total:c.total.toDecimalString(), createdAt:c.createdAt, updatedAt:c.updatedAt, createdBy:c.createdBy, updatedBy:c.updatedBy }; }
  private async det(tx: Tx, c: VentaCotizacion): Promise<void> { await tx.delete(schema.ventaCotizacionDetalle).where(eq(schema.ventaCotizacionDetalle.cotizacionId,c.id)); if(c.detalles.length>0) await tx.insert(schema.ventaCotizacionDetalle).values(c.detalles.map((d)=>({ id:d.id, cotizacionId:c.id, itemId:d.itemId, cantidad:d.cantidad, precioUnitario:d.precioUnitario, descuento:d.descuento, impuestoId:d.impuestoId, subtotal:d.subtotal }))); }
}
