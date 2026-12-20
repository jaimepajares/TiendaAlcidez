import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { CrearVentaSerieInput, EmitirVentaFacturaInput, VentaFacturaRepositoryPort, VentaSerieRecord } from '../../../application/ports/VentaFacturaRepositoryPort';
import { VentaFactura, type TipoDteVenta, type TipoFacturaVenta } from '../../../domain/entities/VentaFactura';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = typeof schema.ventaFactura.$inferSelect;
type Det = typeof schema.ventaFacturaDetalle.$inferSelect;

function toDomain(row: Row, detalles: Det[]): VentaFactura {
  return VentaFactura.rehidratar({
    id: row.id,
    clienteId: row.clienteId,
    ordenId: row.ordenId,
    serieId: row.serieId,
    tipoDte: row.tipoDte as TipoFacturaVenta,
    numeroCorrelativo: row.numeroCorrelativo,
    numeroControl: row.numeroControl,
    fechaEmision: row.fechaEmision,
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
    detalles: detalles.map((d) => ({ id: d.id, facturaId: d.facturaId, itemId: d.itemId, cantidad: d.cantidad, precioUnitario: d.precioUnitario, descuento: d.descuento, impuestoId: d.impuestoId, subtotal: d.subtotal })),
  });
}

export class DrizzleVentaFacturaRepository implements VentaFacturaRepositoryPort {
  constructor(private readonly db: Database) {}

  async crearSerie(input: CrearVentaSerieInput): Promise<VentaSerieRecord> {
    const [row] = await this.db
      .insert(schema.ventaSerie)
      .values({
        tipoDte: input.tipoDte,
        serie: input.serie.trim(),
        correlativoActual: (input.correlativoDesde ?? 1) - 1,
        correlativoDesde: input.correlativoDesde ?? 1,
        correlativoHasta: input.correlativoHasta,
        activa: input.activa ?? true,
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      })
      .returning();
    return this.mapSerie(row!);
  }

  async listarSeries(): Promise<VentaSerieRecord[]> {
    const rows = await this.db.select().from(schema.ventaSerie).orderBy(asc(schema.ventaSerie.serie));
    return rows.map((r) => this.mapSerie(r));
  }

  async emitir(input: EmitirVentaFacturaInput): Promise<VentaFactura> {
    const factura = await this.db.transaction(async (tx) => {
      const [serie] = await tx
        .update(schema.ventaSerie)
        .set({
          correlativoActual: sql`${schema.ventaSerie.correlativoActual} + 1`,
          updatedAt: new Date(),
          updatedBy: input.actorId ?? null,
        })
        .where(
          and(
            eq(schema.ventaSerie.id, input.serieId),
            eq(schema.ventaSerie.activa, true),
            sql`${schema.ventaSerie.correlativoActual} < ${schema.ventaSerie.correlativoHasta}`,
          ),
        )
        .returning();

      if (!serie) {
        throw new Error('Serie fiscal no disponible, inactiva o agotada');
      }
      if (serie.tipoDte !== input.tipoDte) {
        throw new Error('El tipo de DTE no coincide con la serie fiscal');
      }

      const numeroCorrelativo = serie.correlativoActual;
      const numeroControl = `${serie.serie}-${String(numeroCorrelativo).padStart(8, '0')}`;

      const entidad = VentaFactura.emitir({
        clienteId: input.clienteId,
        ordenId: input.ordenId ?? null,
        serieId: input.serieId,
        tipoDte: input.tipoDte,
        numeroCorrelativo,
        numeroControl,
        fechaEmision: input.fechaEmision,
        monedaCodigo: input.monedaCodigo,
        tipoPago: input.tipoPago,
        observaciones: input.observaciones,
        detalles: input.detalles,
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      });

      await tx.insert(schema.ventaFactura).values({
        id: entidad.id,
        clienteId: entidad.clienteId,
        ordenId: entidad.ordenId,
        serieId: entidad.serieId,
        tipoDte: entidad.tipoDte,
        numeroCorrelativo: entidad.numeroCorrelativo,
        numeroControl: entidad.numeroControl,
        fechaEmision: entidad.fechaEmision,
        monedaCodigo: entidad.monedaCodigo,
        tipoPago: entidad.tipoPago,
        estado: entidad.estado,
        observaciones: entidad.observaciones,
        subtotal: entidad.subtotal.toDecimalString(),
        impuestoTotal: entidad.impuestoTotal.toDecimalString(),
        total: entidad.total.toDecimalString(),
        createdAt: entidad.createdAt,
        updatedAt: entidad.updatedAt,
        createdBy: entidad.createdBy,
        updatedBy: entidad.updatedBy,
      });
      if (entidad.detalles.length > 0) {
        await tx.insert(schema.ventaFacturaDetalle).values(entidad.detalles.map((d) => ({
          id: d.id,
          facturaId: entidad.id,
          itemId: d.itemId,
          cantidad: d.cantidad,
          precioUnitario: d.precioUnitario,
          descuento: d.descuento,
          impuestoId: d.impuestoId,
          subtotal: d.subtotal,
        })));
      }

      // RN-VEN-02: factura a crédito genera CxC automáticamente.
      if (entidad.tipoPago === 'credito') {
        const fechaVencimiento = input.fechaVencimientoCredito?.trim();
        if (!fechaVencimiento) throw new Error('La factura a crédito requiere fecha de vencimiento para CxC');
        await tx.insert(schema.cxcDocumento).values({
          clienteId: entidad.clienteId,
          facturaId: entidad.id,
          fechaEmision: entidad.fechaEmision,
          fechaVencimiento,
          monedaCodigo: entidad.monedaCodigo,
          montoTotal: entidad.total.toDecimalString(),
          saldoPendiente: entidad.total.toDecimalString(),
          estado: 'pendiente',
          createdBy: input.actorId ?? null,
          updatedBy: input.actorId ?? null,
        });
      }
      return entidad;
    });

    return this.obtener(factura.id);
  }

  async buscarPorId(id: string): Promise<VentaFactura | null> {
    const [row] = await this.db.select().from(schema.ventaFactura).where(eq(schema.ventaFactura.id, id)).limit(1);
    if (!row) return null;
    const det = await this.db.select().from(schema.ventaFacturaDetalle).where(eq(schema.ventaFacturaDetalle.facturaId, id)).orderBy(asc(schema.ventaFacturaDetalle.id));
    return toDomain(row, det);
  }

  async listar(): Promise<VentaFactura[]> {
    const rows = await this.db.select().from(schema.ventaFactura).orderBy(asc(schema.ventaFactura.createdAt));
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const det = await this.db.select().from(schema.ventaFacturaDetalle).where(inArray(schema.ventaFacturaDetalle.facturaId, ids)).orderBy(asc(schema.ventaFacturaDetalle.id));
    const map = new Map<string, Det[]>();
    for (const d of det) { const l = map.get(d.facturaId); if (l) l.push(d); else map.set(d.facturaId, [d]); }
    return rows.map((r) => toDomain(r, map.get(r.id) ?? []));
  }

  async anular(id: string, actorId?: string | null): Promise<VentaFactura> {
    const actual = await this.obtener(id);
    const anulada = actual.anular(actorId);
    await this.db.update(schema.ventaFactura).set({ estado: anulada.estado, updatedAt: anulada.updatedAt, updatedBy: anulada.updatedBy }).where(eq(schema.ventaFactura.id, id));
    return this.obtener(id);
  }

  private async obtener(id: string): Promise<VentaFactura> {
    const f = await this.buscarPorId(id);
    if (!f) throw new Error(`Factura de venta no encontrada: ${id}`);
    return f;
  }

  private mapSerie(row: typeof schema.ventaSerie.$inferSelect): VentaSerieRecord {
    return { id: row.id, tipoDte: row.tipoDte as TipoDteVenta, serie: row.serie, correlativoActual: row.correlativoActual, correlativoDesde: row.correlativoDesde, correlativoHasta: row.correlativoHasta, activa: row.activa };
  }
}
