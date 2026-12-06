import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type {
  CompraFacturaRepositoryPort,
  CxpDocumentoSnapshot,
  RegistrarCompraFacturaResultado,
} from '../../../application/ports/CompraFacturaRepositoryPort';
import { CompraFactura } from '../../../domain/entities/CompraFactura';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import { ValidationError } from '../../../domain/errors/ValidationError';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

type Row = typeof schema.compraFactura.$inferSelect;
type DetRow = typeof schema.compraFacturaDetalle.$inferSelect;

function toDomain(row: Row, detalles: DetRow[]): CompraFactura {
  return CompraFactura.rehidratar({
    id: row.id,
    proveedorId: row.proveedorId,
    numeroFacturaProveedor: row.numeroFacturaProveedor,
    fechaEmision: row.fechaEmision,
    fechaVencimiento: row.fechaVencimiento,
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
      facturaId: d.facturaId,
      ordenDetalleId: d.ordenDetalleId,
      itemId: d.itemId,
      cantidad: d.cantidad,
      precioUnitario: d.precioUnitario,
      descuento: d.descuento,
      impuestoId: d.impuestoId,
      subtotal: d.subtotal,
    })),
  });
}

function sumarDias(fechaIso: string, dias: number): string {
  const d = new Date(`${fechaIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function porcentajeDiferencia(factura: number, oc: number): number {
  if (oc === 0) return factura === 0 ? 0 : 100;
  return Math.abs(factura - oc) / Math.abs(oc) * 100;
}

export class DrizzleCompraFacturaRepository implements CompraFacturaRepositoryPort {
  constructor(private readonly db: Database) {}

  async registrar(factura: CompraFactura, ordenIds: string[]): Promise<RegistrarCompraFacturaResultado> {
    let cxp: CxpDocumentoSnapshot | null = null;

    await this.db.transaction(async (tx) => {
      const [proveedor] = await tx
        .select()
        .from(schema.proveedor)
        .where(eq(schema.proveedor.id, factura.proveedorId))
        .limit(1);
      if (!proveedor) throw new NotFoundError(`Proveedor no encontrado: ${factura.proveedorId}`);

      const [param] = await tx
        .select()
        .from(schema.parametroSistema)
        .where(eq(schema.parametroSistema.clave, 'tolerancia_matching_pct'))
        .limit(1);
      const toleranciaPct = param ? Number(param.valor) : 2;

      // Cargar líneas de OC referenciadas.
      const ordenDetalleIds = [...new Set(factura.detalles.map((d) => d.ordenDetalleId))];
      const ocDetalles = await tx
        .select({
          id: schema.compraOrdenDetalle.id,
          ordenId: schema.compraOrdenDetalle.ordenId,
          itemId: schema.compraOrdenDetalle.itemId,
          cantidad: schema.compraOrdenDetalle.cantidad,
          precioUnitario: schema.compraOrdenDetalle.precioUnitario,
          proveedorId: schema.compraOrden.proveedorId,
        })
        .from(schema.compraOrdenDetalle)
        .innerJoin(schema.compraOrden, eq(schema.compraOrden.id, schema.compraOrdenDetalle.ordenId))
        .where(inArray(schema.compraOrdenDetalle.id, ordenDetalleIds));

      const ocPorId = new Map(ocDetalles.map((d) => [d.id, d]));
      const ordenesVinculadas = new Set<string>();

      let discrepancia = false;
      for (const det of factura.detalles) {
        const oc = ocPorId.get(det.ordenDetalleId);
        if (!oc) throw new ValidationError(`La línea de OC ${det.ordenDetalleId} no existe`);
        if (oc.proveedorId !== factura.proveedorId) {
          throw new ValidationError('La línea de OC no pertenece al proveedor de la factura');
        }
        ordenesVinculadas.add(oc.ordenId);
        if (ordenIds.length > 0 && !ordenIds.includes(oc.ordenId)) {
          throw new ValidationError(`La orden ${oc.ordenId} no está incluida en el puente de la factura`);
        }
        if (Number(det.cantidad) > Number(oc.cantidad) + 1e-9) {
          discrepancia = true;
        }
        const diff = porcentajeDiferencia(Number(det.precioUnitario), Number(oc.precioUnitario));
        if (diff > toleranciaPct) {
          discrepancia = true;
        }
      }

      // Toda orden declarada debe estar representada (y no faltantes).
      for (const id of ordenIds) {
        if (!ordenesVinculadas.has(id)) {
          throw new ValidationError(`La orden ${id} no tiene líneas en la factura`);
        }
      }
      if (ordenIds.length === 0 && ordenesVinculadas.size === 0) {
        throw new ValidationError('La factura debe vincularse a al menos una orden');
      }

      const estado = discrepancia ? 'revision_discrepancia' : 'aprobado';
      const fechaVencimiento =
        proveedor.tipoPagoPreferido === 'credito'
          ? sumarDias(factura.fechaEmision, proveedor.diasPlazo)
          : factura.fechaVencimiento;

      await tx.insert(schema.compraFactura).values({
        id: factura.id,
        proveedorId: factura.proveedorId,
        numeroFacturaProveedor: factura.numeroFacturaProveedor,
        fechaEmision: factura.fechaEmision,
        fechaVencimiento,
        monedaCodigo: factura.monedaCodigo,
        estado,
        observaciones: factura.observaciones,
        subtotal: factura.subtotal.toDecimalString(),
        impuestoTotal: factura.impuestoTotal.toDecimalString(),
        total: factura.total.toDecimalString(),
        createdAt: factura.createdAt,
        updatedAt: factura.updatedAt,
        createdBy: factura.createdBy,
        updatedBy: factura.updatedBy,
      });

      await tx.insert(schema.compraFacturaDetalle).values(
        factura.detalles.map((d) => ({
          id: d.id,
          facturaId: factura.id,
          ordenDetalleId: d.ordenDetalleId,
          itemId: d.itemId,
          cantidad: d.cantidad,
          precioUnitario: d.precioUnitario,
          descuento: d.descuento,
          impuestoId: d.impuestoId,
          subtotal: d.subtotal,
        })),
      );

      const ordenes = [...ordenesVinculadas];
      if (ordenes.length > 0) {
        await tx.insert(schema.compraFacturaOrden).values(
          ordenes.map((ordenId) => ({ facturaId: factura.id, ordenId })),
        );
      }

      if (estado === 'aprobado' && proveedor.tipoPagoPreferido === 'credito') {
        const cxpId = randomUUID();
        const row = {
          id: cxpId,
          proveedorId: factura.proveedorId,
          facturaId: factura.id,
          fechaEmision: factura.fechaEmision,
          fechaVencimiento: fechaVencimiento!,
          monedaCodigo: factura.monedaCodigo,
          montoTotal: factura.total.toDecimalString(),
          saldoPendiente: factura.total.toDecimalString(),
          estado: 'pendiente',
          createdAt: factura.createdAt,
          updatedAt: factura.updatedAt,
          createdBy: factura.createdBy,
          updatedBy: factura.updatedBy,
        };
        await tx.insert(schema.cxpDocumento).values(row);
        cxp = {
          id: row.id,
          proveedorId: row.proveedorId,
          facturaId: row.facturaId,
          fechaEmision: row.fechaEmision,
          fechaVencimiento: row.fechaVencimiento,
          monedaCodigo: row.monedaCodigo,
          montoTotal: row.montoTotal,
          saldoPendiente: row.saldoPendiente,
          estado: row.estado,
        };
      }
    });

    const guardada = await this.buscarPorId(factura.id);
    if (!guardada) throw new Error(`Factura no encontrada tras registrar: ${factura.id}`);
    // Leer CxP si se generó (por si no lo capturamos en variable por camino raro)
    if (!cxp) {
      const [row] = await this.db
        .select()
        .from(schema.cxpDocumento)
        .where(eq(schema.cxpDocumento.facturaId, factura.id))
        .limit(1);
      if (row) {
        cxp = {
          id: row.id,
          proveedorId: row.proveedorId,
          facturaId: row.facturaId,
          fechaEmision: row.fechaEmision,
          fechaVencimiento: row.fechaVencimiento,
          monedaCodigo: row.monedaCodigo,
          montoTotal: row.montoTotal,
          saldoPendiente: row.saldoPendiente,
          estado: row.estado,
        };
      }
    }
    return { factura: guardada, cxp };
  }

  async buscarPorId(id: string): Promise<CompraFactura | null> {
    const [row] = await this.db.select().from(schema.compraFactura).where(eq(schema.compraFactura.id, id)).limit(1);
    if (!row) return null;
    const detalles = await this.db
      .select()
      .from(schema.compraFacturaDetalle)
      .where(eq(schema.compraFacturaDetalle.facturaId, id));
    return toDomain(row, detalles);
  }

  async listar(): Promise<CompraFactura[]> {
    const rows = await this.db.select().from(schema.compraFactura);
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const detalles = await this.db
      .select()
      .from(schema.compraFacturaDetalle)
      .where(inArray(schema.compraFacturaDetalle.facturaId, ids));
    const por = new Map<string, DetRow[]>();
    for (const d of detalles) {
      const l = por.get(d.facturaId);
      if (l) l.push(d);
      else por.set(d.facturaId, [d]);
    }
    return rows.map((r) => toDomain(r, por.get(r.id) ?? []));
  }
}
