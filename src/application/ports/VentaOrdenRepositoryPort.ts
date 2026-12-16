import type { VentaOrden } from '../../domain/entities/VentaOrden';

export interface ExposicionCreditoCliente {
  saldoCxcPendiente: string; // decimal string
  totalOrdenesConfirmadasNoFacturadas: string; // decimal string
}

export interface VentaOrdenRepositoryPort {
  crear(orden: VentaOrden): Promise<VentaOrden>;
  actualizar(orden: VentaOrden): Promise<VentaOrden>;
  buscarPorId(id: string): Promise<VentaOrden | null>;
  listar(): Promise<VentaOrden[]>;
  /** RN-VEN-01: exposición actual de crédito del cliente. */
  obtenerExposicionCredito(clienteId: string, excluirOrdenId?: string): Promise<ExposicionCreditoCliente>;
}
