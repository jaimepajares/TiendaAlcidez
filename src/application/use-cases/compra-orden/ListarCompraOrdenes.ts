import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';

export class ListarCompraOrdenes {
  constructor(private readonly repo: CompraOrdenRepositoryPort) {}
  async ejecutar() {
    return this.repo.listar();
  }
}
