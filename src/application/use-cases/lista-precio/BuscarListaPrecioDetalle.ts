import type { ListaPrecioDetalleRecord, ListaPrecioDetalleRepositoryPort } from '../../ports/ListaPrecioDetalleRepositoryPort';
import { NotFoundError } from '../../../domain/errors/NotFoundError';

export interface BuscarListaPrecioDetalleInput {
  listaPrecioId: string;
  itemId: string;
}

export class BuscarListaPrecioDetalle {
  constructor(private readonly detalles: ListaPrecioDetalleRepositoryPort) {}

  async ejecutar(input: BuscarListaPrecioDetalleInput): Promise<ListaPrecioDetalleRecord> {
    const detalle = await this.detalles.buscarPrecio(input.listaPrecioId, input.itemId);
    if (!detalle) throw new NotFoundError(`Precio no configurado para el ítem ${input.itemId} en la lista ${input.listaPrecioId}`);
    return detalle;
  }
}
