import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { CompraOrdenRepositoryPort } from '../../ports/CompraOrdenRepositoryPort';

export class ObtenerCompraOrden {
  constructor(private readonly repo: CompraOrdenRepositoryPort) {}
  async ejecutar(id: string) {
    const o = await this.repo.buscarPorId(id);
    if (!o) throw new NotFoundError(`Orden de compra no encontrada: ${id}`);
    return o;
  }
}
