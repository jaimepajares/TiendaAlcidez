export interface CxcDocumentoResumen {
  id: string; clienteId: string; facturaId: string | null; fechaEmision: string; fechaVencimiento: string;
  monedaCodigo: string; montoTotal: string; saldoPendiente: string; estado: string;
}

export interface AgingCxcItem extends CxcDocumentoResumen {
  diasMora: number;
}

export interface FinanzasRepositoryPort {
  listarCxcPendientes(): Promise<CxcDocumentoResumen[]>;
  listarCxpPendientes(): Promise<{ id: string; proveedorId: string; facturaId: string; fechaVencimiento: string; montoTotal: string; saldoPendiente: string; estado: string }[]>;
  aplicarCobroCxc(input: { cxcDocumentoId: string; monto: string; fecha: string; referencia?: string | null; actorId?: string | null }): Promise<CxcDocumentoResumen>;
  aplicarPagoCxp(input: { cxpDocumentoId: string; monto: string; fecha: string; referencia?: string | null; medioPago?: string; cuentaBancariaId?: string | null; actorId?: string | null }): Promise<{ id: string; saldoPendiente: string; estado: string }>;
  listarCuentasBancariasHomologadas(proveedorId: string): Promise<{ id: string; homologada: boolean }[]>;
}
