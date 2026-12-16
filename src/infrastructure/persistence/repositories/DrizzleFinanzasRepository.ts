import { and, asc, eq, gt, ne, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { Money } from '../../../domain/value-objects/Money';
import type { CxcDocumentoResumen, FinanzasRepositoryPort } from '../../../application/ports/FinanzasRepositoryPort';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

export class DrizzleFinanzasRepository implements FinanzasRepositoryPort {
  constructor(private readonly db: Database) {}

  async listarCxcPendientes(): Promise<CxcDocumentoResumen[]> {
    const rows = await this.db
      .select()
      .from(schema.cxcDocumento)
      .where(and(ne(schema.cxcDocumento.estado, 'anulado'), gt(schema.cxcDocumento.saldoPendiente, '0')))
      .orderBy(asc(schema.cxcDocumento.fechaVencimiento));
    return rows.map((r) => ({
      id: r.id,
      clienteId: r.clienteId,
      facturaId: r.facturaId,
      fechaEmision: r.fechaEmision,
      fechaVencimiento: r.fechaVencimiento,
      monedaCodigo: r.monedaCodigo,
      montoTotal: r.montoTotal,
      saldoPendiente: r.saldoPendiente,
      estado: r.estado,
    }));
  }

  async listarCxpPendientes(): Promise<{ id: string; proveedorId: string; facturaId: string; fechaVencimiento: string; montoTotal: string; saldoPendiente: string; estado: string }[]> {
    const rows = await this.db
      .select()
      .from(schema.cxpDocumento)
      .where(and(ne(schema.cxpDocumento.estado, 'anulado'), gt(schema.cxpDocumento.saldoPendiente, '0')))
      .orderBy(asc(schema.cxpDocumento.fechaVencimiento));
    return rows.map((r) => ({
      id: r.id,
      proveedorId: r.proveedorId,
      facturaId: r.facturaId,
      fechaVencimiento: r.fechaVencimiento,
      montoTotal: r.montoTotal,
      saldoPendiente: r.saldoPendiente,
      estado: r.estado,
    }));
  }

  async aplicarCobroCxc(input: { cxcDocumentoId: string; monto: string; fecha: string; referencia?: string | null; actorId?: string | null }): Promise<CxcDocumentoResumen> {
    return this.db.transaction(async (tx) => {
      const [doc] = await tx.select().from(schema.cxcDocumento).where(eq(schema.cxcDocumento.id, input.cxcDocumentoId)).limit(1);
      if (!doc) throw new Error(`CxC no encontrada: ${input.cxcDocumentoId}`);
      if (doc.estado === 'anulado') throw new Error('No se puede cobrar un documento anulado');
      const monto = Money.fromDecimalString(input.monto);
      if (monto.cents <= 0) throw new Error('El monto del cobro debe ser mayor a cero');
      const saldo = Money.fromDecimalString(doc.saldoPendiente);
      if (monto.cents > saldo.cents) throw new Error('El cobro excede el saldo pendiente');

      const nuevoSaldo = saldo.subtract(monto);
      const nuevoEstado = nuevoSaldo.cents === 0 ? 'pagado' : 'parcial';

      await tx.insert(schema.cxcCobro).values({
        clienteId: doc.clienteId,
        fecha: input.fecha,
        monedaCodigo: doc.monedaCodigo,
        monto: monto.toDecimalString(),
        referencia: input.referencia ?? null,
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      }).returning().then(async ([cobro]) => {
        await tx.insert(schema.cxcCobroAplicacion).values({ cobroId: cobro!.id, cxcDocumentoId: doc.id, monto: monto.toDecimalString() });
      });

      const [actualizado] = await tx.update(schema.cxcDocumento)
        .set({ saldoPendiente: nuevoSaldo.toDecimalString(), estado: nuevoEstado, updatedAt: new Date(), updatedBy: input.actorId ?? null })
        .where(eq(schema.cxcDocumento.id, doc.id))
        .returning();

      return { id: actualizado!.id, clienteId: actualizado!.clienteId, facturaId: actualizado!.facturaId, fechaEmision: actualizado!.fechaEmision, fechaVencimiento: actualizado!.fechaVencimiento, monedaCodigo: actualizado!.monedaCodigo, montoTotal: actualizado!.montoTotal, saldoPendiente: actualizado!.saldoPendiente, estado: actualizado!.estado };
    });
  }

  async aplicarPagoCxp(input: { cxpDocumentoId: string; monto: string; fecha: string; referencia?: string | null; medioPago?: string; cuentaBancariaId?: string | null; actorId?: string | null }): Promise<{ id: string; saldoPendiente: string; estado: string }> {
    return this.db.transaction(async (tx) => {
      const [doc] = await tx.select().from(schema.cxpDocumento).where(eq(schema.cxpDocumento.id, input.cxpDocumentoId)).limit(1);
      if (!doc) throw new Error(`CxP no encontrada: ${input.cxpDocumentoId}`);
      if (doc.estado === 'anulado') throw new Error('No se puede pagar un documento anulado');

      const medioPago = (input.medioPago ?? 'efectivo').trim();
      const cuentaBancariaId = input.cuentaBancariaId ?? null;

      // RN-PROV-02: transferencias solo a cuenta homologada del proveedor.
      if (medioPago === 'transferencia') {
        if (!cuentaBancariaId) throw new Error('La transferencia requiere una cuenta bancaria homologada');
        const [cuenta] = await tx.select().from(schema.proveedorCuentaBanco).where(eq(schema.proveedorCuentaBanco.id, cuentaBancariaId)).limit(1);
        if (!cuenta || cuenta.proveedorId !== doc.proveedorId) throw new Error('La cuenta bancaria no pertenece al proveedor');
        if (!cuenta.homologada) throw new Error('RN-PROV-02: solo se permiten transferencias a cuentas homologadas');
      }

      const monto = Money.fromDecimalString(input.monto);
      if (monto.cents <= 0) throw new Error('El monto del pago debe ser mayor a cero');
      const saldo = Money.fromDecimalString(doc.saldoPendiente);
      if (monto.cents > saldo.cents) throw new Error('El pago excede el saldo pendiente');

      const nuevoSaldo = saldo.subtract(monto);
      const nuevoEstado = nuevoSaldo.cents === 0 ? 'pagado' : 'parcial';

      const [pago] = await tx.insert(schema.cxpPago).values({
        proveedorId: doc.proveedorId,
        fecha: input.fecha,
        monedaCodigo: doc.monedaCodigo,
        monto: monto.toDecimalString(),
        medioPago,
        cuentaBancariaId,
        referencia: input.referencia ?? null,
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      }).returning();
      await tx.insert(schema.cxpPagoAplicacion).values({ pagoId: pago!.id, cxpDocumentoId: doc.id, monto: monto.toDecimalString() });

      const [actualizado] = await tx.update(schema.cxpDocumento)
        .set({ saldoPendiente: nuevoSaldo.toDecimalString(), estado: nuevoEstado, updatedAt: new Date(), updatedBy: input.actorId ?? null })
        .where(eq(schema.cxpDocumento.id, doc.id))
        .returning();

      return { id: actualizado!.id, saldoPendiente: actualizado!.saldoPendiente, estado: actualizado!.estado };
    });
  }

  async listarCuentasBancariasHomologadas(proveedorId: string): Promise<{ id: string; homologada: boolean }[]> {
    const rows = await this.db
      .select({ id: schema.proveedorCuentaBanco.id, homologada: schema.proveedorCuentaBanco.homologada })
      .from(schema.proveedorCuentaBanco)
      .where(eq(schema.proveedorCuentaBanco.proveedorId, proveedorId));
    return rows;
  }
}
