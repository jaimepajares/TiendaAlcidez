import type { ListaPrecioDetalleRecord, ListaPrecioDetalleRepositoryPort } from '../../ports/ListaPrecioDetalleRepositoryPort';

export class ListarListaPrecioDetalles {
  constructor(private readonly detalles: ListaPrecioDetalleRepositoryPort) {}

  async ejecutar(listaPrecioId: string): Promise<ListaPrecioDetalleRecord[]> {
    return this.detalles.listarPorLista(listaPrecioId);
  }
}
