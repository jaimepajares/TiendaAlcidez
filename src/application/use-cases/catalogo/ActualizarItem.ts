import type { ActualizarItemInput, CatalogRepositoryPort, ItemRecord } from '../../ports/CatalogRepositoryPort';
import { NotFoundError } from '../../../domain/errors/NotFoundError';

export class ActualizarItem {
  constructor(private readonly catalogo: CatalogRepositoryPort) {}

  async ejecutar(id: string, input: ActualizarItemInput): Promise<ItemRecord> {
    if (input.codigo !== undefined && !input.codigo.trim()) throw new Error('El código del ítem es obligatorio');
    if (input.nombre !== undefined && !input.nombre.trim()) throw new Error('El nombre del ítem es obligatorio');
    const item = await this.catalogo.actualizarItem(id, input);
    if (!item) throw new NotFoundError(`Ítem no encontrado: ${id}`);
    return item;
  }
}
