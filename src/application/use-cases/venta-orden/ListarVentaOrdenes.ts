import type { VentaOrden } from '../../../domain/entities/VentaOrden';
import type { VentaOrdenRepositoryPort } from '../../ports/VentaOrdenRepositoryPort';

export class ListarVentaOrdenes {
  constructor(private readonly ordenes: VentaOrdenRepositoryPort) {}
  async ejecutar(): Promise<VentaOrden[]> { return this.ordenes.listar(); }
}
