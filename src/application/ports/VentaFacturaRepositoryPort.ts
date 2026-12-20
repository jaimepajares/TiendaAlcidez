import type { TipoDteVenta, TipoFacturaVenta, VentaFactura } from '../../domain/entities/VentaFactura';

export interface VentaSerieRecord {
  id: string; tipoDte: TipoDteVenta; serie: string; correlativoActual: number; correlativoDesde: number; correlativoHasta: number; activa: boolean;
}

export interface CrearVentaSerieInput {
  tipoDte: TipoDteVenta; serie: string; correlativoDesde?: number; correlativoHasta: number; activa?: boolean; actorId?: string | null;
}

export interface EmitirVentaFacturaInput {
  clienteId: string; ordenId?: string | null; serieId: string; tipoDte: TipoFacturaVenta; fechaEmision: string; monedaCodigo?: string;
  tipoPago?: 'contado' | 'credito'; observaciones?: string | null;
  detalles: { itemId: string; cantidad: string; precioUnitario: string; descuento?: string; impuestoId?: string | null }[];
  /** Requerido cuando tipoPago=credito (RN-VEN-02). */
  fechaVencimientoCredito?: string | null;
  actorId?: string | null;
}

export interface VentaFacturaRepositoryPort {
  crearSerie(input: CrearVentaSerieInput): Promise<VentaSerieRecord>;
  listarSeries(): Promise<VentaSerieRecord[]>;
  /** Emite factura asignando correlativo de forma atómica (sin huecos por concurrencia). */
  emitir(input: EmitirVentaFacturaInput): Promise<VentaFactura>;
  buscarPorId(id: string): Promise<VentaFactura | null>;
  listar(): Promise<VentaFactura[]>;
  anular(id: string, actorId?: string | null): Promise<VentaFactura>;
}
