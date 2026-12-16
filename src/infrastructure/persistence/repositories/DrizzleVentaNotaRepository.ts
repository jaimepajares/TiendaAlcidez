import { and, asc, eq, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { Money } from '../../../domain/value-objects/Money';
import type { EmitirVentaNotaInput, VentaNotaRecord, VentaNotaRepositoryPort } from '../../../application/ports/VentaNotaRepositoryPort';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

function calcularSubtotal(cantidad: string, precio: string, descuento: string): Money {
  const bruto = Money.fromCents(Math.round(Number(cantidad) * Number(precio) * 100));
  const desc = Money.fromDecimalString(descuento);
  if (desc.cents > bruto.cents) throw new Error('El descuento no puede exceder el subtotal de la línea');
  return bruto.subtract(desc);
}

export class DrizzleVentaNotaRepository implements VentaNotaRepositoryPort {
  constructor(private readonly db: Database) {}

  async emitir(input: EmitirVentaNotaInput): Promise<VentaNotaRecord> {
    if (input.detalles.length === 0) throw new Error('La nota debe tener al menos una línea');
    if (!input.facturaId?.trim()) throw new Error('La nota debe referenciar una factura');

    return this.db.transaction(async (tx) => {
      const [factura] = await tx.select({ id: schema.ventaFactura.id, clienteId: schema.ventaFactura.clienteId, monedaCodigo: schema.ventaFactura.monedaCodigo })
        .from(schema.ventaFactura).where(eq(schema.ventaFactura.id, input.facturaId)).limit(1);
      if (!factura) throw new Error(`Factura de venta no encontrada: ${input.facturaId}`);
      if (factura.clienteId !== input.clienteId) throw new Error('La nota debe pertenecer al mismo cliente de la factura');

      const [serie] = await tx.update(schema.ventaSerie)
        .set({ correlativoActual: sql`${schema.ventaSerie.correlativoActual} + 1`, updatedAt: new Date(), updatedBy: input.actorId ?? null })
        .where(and(eq(schema.ventaSerie.id, input.serieId), eq(schema.ventaSerie.activa, true), eq(schema.ventaSerie.tipoDte, input.tipo), sql`${schema.ventaSerie.correlativoActual} < ${schema.ventaSerie.correlativoHasta}`))
        .returning();
      if (!serie) throw new Error('Serie fiscal no disponible, inactiva o agotada para la nota');

      const numeroCorrelativo = serie.correlativoActual;
      const numeroControl = `${serie.serie}-${String(numeroCorrelativo).padStart(8, '0')}`;
      const moneda = (input.monedaCodigo ?? factura.monedaCodigo).trim().toUpperCase();

      let subtotal = Money.zero();
      const detalles = input.detalles.map((d) => {
        const itemId = d.itemId?.trim();
        if (!itemId) throw new Error('Cada línea debe indicar un ítem');
        const cantidad = d.cantidad.trim();
        const precio = d.precioUnitario.trim();
        const descuento = (d.descuento ?? '0').trim() || '0';
        const sub = calcularSubtotal(cantidad, precio, descuento);
        subtotal = subtotal.add(sub);
        return { itemId, cantidad, precioUnitario: precio, descuento: Money.fromDecimalString(descuento).toDecimalString(), subtotal: sub.toDecimalString() };
      });
      const total = subtotal; // impuestos no modelados en nota mínima

      const base = {
        clienteId: input.clienteId,
        facturaId: input.facturaId,
        serieId: input.serieId,
        numeroCorrelativo,
        numeroControl,
        fechaEmision: input.fechaEmision,
        monedaCodigo: moneda,
        estado: 'emitida' as const,
        motivo: input.motivo?.trim() || null,
        subtotal: subtotal.toDecimalString(),
        impuestoTotal: '0.00',
        total: total.toDecimalString(),
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      };

      if (input.tipo === 'nota_credito') {
        const [row] = await tx.insert(schema.ventaNotaCredito).values(base).returning();
        if (detalles.length > 0) {
          await tx.insert(schema.ventaNotaCreditoDetalle).values(detalles.map((d) => ({ notaId: row!.id, ...d })));
        }
        return this.map(input.tipo, row!);
      }

      const [row] = await tx.insert(schema.ventaNotaDebito).values(base).returning();
      if (detalles.length > 0) {
        await tx.insert(schema.ventaNotaDebitoDetalle).values(detalles.map((d) => ({ notaId: row!.id, ...d })));
      }
      return this.map(input.tipo, row!);
    });
  }

  async listarPorFactura(facturaId: string): Promise<VentaNotaRecord[]> {
    const [ncs, nds] = await Promise.all([
      this.db.select().from(schema.ventaNotaCredito).where(eq(schema.ventaNotaCredito.facturaId, facturaId)).orderBy(asc(schema.ventaNotaCredito.createdAt)),
      this.db.select().from(schema.ventaNotaDebito).where(eq(schema.ventaNotaDebito.facturaId, facturaId)).orderBy(asc(schema.ventaNotaDebito.createdAt)),
    ]);
    return [
      ...ncs.map((r) => this.map('nota_credito', r)),
      ...nds.map((r) => this.map('nota_debito', r)),
    ];
  }

  private map(tipo: 'nota_credito' | 'nota_debito', row: any): VentaNotaRecord {
    return {
      id: row.id,
      tipo,
      clienteId: row.clienteId,
      facturaId: row.facturaId,
      serieId: row.serieId,
      numeroCorrelativo: row.numeroCorrelativo,
      numeroControl: row.numeroControl,
      fechaEmision: row.fechaEmision,
      monedaCodigo: row.monedaCodigo,
      estado: row.estado,
      motivo: row.motivo,
      subtotal: row.subtotal,
      impuestoTotal: row.impuestoTotal,
      total: row.total,
    };
  }
}
