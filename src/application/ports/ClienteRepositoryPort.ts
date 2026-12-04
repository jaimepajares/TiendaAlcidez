import type { Cliente } from '../../domain/entities/Cliente';

/**
 * Persistencia de clientes (T5 de `Docs/plan_implementacion.md`).
 *
 * La entidad ya validó y normalizó sus invariantes; el repositorio solo
 * traduce entre el dominio y PostgreSQL. `crear` y `actualizar` devuelven la
 * entidad rehidratada con los valores efectivos de la base.
 */
export interface ClienteRepositoryPort {
  crear(cliente: Cliente): Promise<Cliente>;
  actualizar(cliente: Cliente): Promise<Cliente>;
  buscarPorId(id: string): Promise<Cliente | null>;
  listar(): Promise<Cliente[]>;
}
