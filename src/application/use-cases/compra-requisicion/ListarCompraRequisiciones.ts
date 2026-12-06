import type { CompraRequisicionRepositoryPort } from '../../ports/CompraRequisicionRepositoryPort';

export class ListarCompraRequisiciones {
  constructor(private readonly repo: CompraRequisicionRepositoryPort) {}

  async ejecutar() {
    return this.repo.listar();
  }
}
