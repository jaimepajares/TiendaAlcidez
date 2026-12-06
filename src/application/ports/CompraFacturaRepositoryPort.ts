import type { CompraFactura } from '../../domain/entities/CompraFactura';

export interface CxpDocumentoSnapshot {
  id: string;
  proveedorId: string;
  facturaId: string;
  fechaEmision: string;
  fechaVencimiento: string;
  monedaCodigo: string;
  montoTotal: string;
  saldoPendiente: string;
  estado: string;
}

export interface RegistrarCompraFacturaResultado {
  factura: CompraFactura;
  cxp: CxpDocumentoSnapshot | null;
}

export interface CompraFacturaRepositoryPort {
  /**
   * Registra factura con 3-way matching y genera CxP a crédito (RN-COM-01/02).
   * La transacción valida tolerancia, estado de OC y unicidad por proveedor.
   */
  registrar(factura: CompraFactura, ordenIds: string[]): Promise<RegistrarCompraFacturaResultado>;
  buscarPorId(id: string): Promise<CompraFactura | null>;
  listar(): Promise<CompraFactura[]>;
}
