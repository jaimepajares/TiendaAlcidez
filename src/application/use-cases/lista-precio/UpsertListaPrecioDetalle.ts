import type { ListaPrecioDetalleRecord, ListaPrecioDetalleRepositoryPort } from '../../ports/ListaPrecioDetalleRepositoryPort';
import { ValidationError } from '../../../domain/errors/ValidationError';

export interface UpsertListaPrecioDetalleInput {
  listaPrecioId: string;
  itemId: string;
  precioUnitario: string;
  actorId?: string | null;
}

export class UpsertListaPrecioDetalle {
  constructor(private readonly detalles: ListaPrecioDetalleRepositoryPort) {}

  async ejecutar(input: UpsertListaPrecioDetalleInput): Promise<ListaPrecioDetalleRecord> {
    if (!input.listaPrecioId?.trim()) throw new ValidationError('La lista de precio es obligatoria');
    if (!input.itemId?.trim()) throw new ValidationError('El ítem es obligatorio');
    const precio = input.precioUnitario?.trim();
    if (!precio || !/^\d+(\.\d{1,4})?$/.test(precio)) {
      throw new ValidationError('El precio unitario debe ser un decimal no negativo con hasta 4 decimales');
    }
    return this.detalles.upsert({ ...input, precioUnitario: precio });
  }
}
