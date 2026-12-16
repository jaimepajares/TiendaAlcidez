export type TipoNotaVenta = 'nota_credito' | 'nota_debito';

export interface EmitirVentaNotaInput {
  tipo: TipoNotaVenta;
  clienteId: string;
  facturaId: string;
  serieId: string;
  fechaEmision: string;
  monedaCodigo?: string;
  motivo?: string | null;
  detalles: { itemId: string; cantidad: string; precioUnitario: string; descuento?: string }[];
  actorId?: string | null;
}

export interface VentaNotaRecord {
  id: string; tipo: TipoNotaVenta; clienteId: string; facturaId: string; serieId: string; numeroCorrelativo: number; numeroControl: string;
  fechaEmision: string; monedaCodigo: string; estado: string; motivo: string | null; subtotal: string; impuestoTotal: string; total: string;
}

export interface VentaNotaRepositoryPort {
  emitir(input: EmitirVentaNotaInput): Promise<VentaNotaRecord>;
  listarPorFactura(facturaId: string): Promise<VentaNotaRecord[]>;
}
