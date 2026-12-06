import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { CompraRequisicionRepositoryPort } from '../../ports/CompraRequisicionRepositoryPort';

export class ObtenerCompraRequisicion {
  constructor(private readonly repo: CompraRequisicionRepositoryPort) {}

  async ejecutar(id: string) {
    const req = await this.repo.buscarPorId(id);
    if (!req) throw new NotFoundError(`Requisición no encontrada: ${id}`);
    return req;
  }
}
