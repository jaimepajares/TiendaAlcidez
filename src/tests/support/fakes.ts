import type {
  AuditEntry,
  AuditEntryInput,
  AuditFilter,
  AuditRepositoryPort,
} from '../../application/ports/AuditRepositoryPort';
import type { ClienteRepositoryPort } from '../../application/ports/ClienteRepositoryPort';
import type { PermissionRepositoryPort } from '../../application/ports/PermissionRepositoryPort';
import type { Cliente } from '../../domain/entities/Cliente';

/**
 * Dobles de prueba compartidos por los tests de casos de uso y HTTP (T6).
 * Viven fuera de `*.test.ts` para no ejecutarse como suites.
 */
export class FakeClienteRepository implements ClienteRepositoryPort {
  readonly items = new Map<string, Cliente>();

  /** Cuando se define, `crear` lo lanza para simular fallas de PostgreSQL. */
  errorCrear?: unknown;

  async crear(cliente: Cliente): Promise<Cliente> {
    if (this.errorCrear) throw this.errorCrear;
    this.items.set(cliente.id, cliente);
    return cliente;
  }

  async actualizar(cliente: Cliente): Promise<Cliente> {
    this.items.set(cliente.id, cliente);
    return cliente;
  }

  async buscarPorId(id: string): Promise<Cliente | null> {
    return this.items.get(id) ?? null;
  }

  async listar(): Promise<Cliente[]> {
    return [...this.items.values()];
  }
}

export class FakeAuditRepository implements AuditRepositoryPort {
  readonly entries: AuditEntryInput[] = [];

  async record(entry: AuditEntryInput): Promise<AuditEntry> {
    this.entries.push(entry);
    return {
      id: crypto.randomUUID(),
      actorId: entry.actorId ?? null,
      entidad: entry.entidad,
      entidadId: entry.entidadId,
      accion: entry.accion,
      cambios: entry.cambios ?? null,
      ip: entry.ip ?? null,
      createdAt: new Date().toISOString(),
    };
  }

  async list(_filter?: AuditFilter): Promise<AuditEntry[]> {
    return [];
  }
}

export class FakePermissionRepository implements PermissionRepositoryPort {
  constructor(private readonly granted: readonly string[]) {}

  async userHasPermission(_usuarioId: string, codigo: string): Promise<boolean> {
    return this.granted.includes(codigo);
  }

  async listPermissionCodesForUser(): Promise<string[]> {
    return [...this.granted];
  }
}
