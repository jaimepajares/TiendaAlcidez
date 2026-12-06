import type {
  AuditEntry,
  AuditEntryInput,
  AuditFilter,
  AuditRepositoryPort,
} from '../../application/ports/AuditRepositoryPort';
import type { ClienteRepositoryPort } from '../../application/ports/ClienteRepositoryPort';
import type { PermissionRepositoryPort } from '../../application/ports/PermissionRepositoryPort';
import type { ProveedorRepositoryPort } from '../../application/ports/ProveedorRepositoryPort';
import type { CompraRequisicionRepositoryPort } from '../../application/ports/CompraRequisicionRepositoryPort';
import type { Cliente } from '../../domain/entities/Cliente';
import type { Proveedor } from '../../domain/entities/Proveedor';
import type { CompraRequisicion } from '../../domain/entities/CompraRequisicion';
import type { CompraOrdenRepositoryPort } from '../../application/ports/CompraOrdenRepositoryPort';
import type { CompraOrden } from '../../domain/entities/CompraOrden';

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

export class FakeProveedorRepository implements ProveedorRepositoryPort {
  readonly items = new Map<string, Proveedor>();

  /** Cuando se define, `crear` lo lanza para simular fallas de PostgreSQL. */
  errorCrear?: unknown;

  async crear(proveedor: Proveedor): Promise<Proveedor> {
    if (this.errorCrear) throw this.errorCrear;
    this.items.set(proveedor.id, proveedor);
    return proveedor;
  }

  async actualizar(proveedor: Proveedor): Promise<Proveedor> {
    this.items.set(proveedor.id, proveedor);
    return proveedor;
  }

  async buscarPorId(id: string): Promise<Proveedor | null> {
    return this.items.get(id) ?? null;
  }

  async listar(): Promise<Proveedor[]> {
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


export class FakeCompraRequisicionRepository implements CompraRequisicionRepositoryPort {
  readonly items = new Map<string, CompraRequisicion>();
  errorCrear?: unknown;

  async crear(req: CompraRequisicion): Promise<CompraRequisicion> {
    if (this.errorCrear) throw this.errorCrear;
    this.items.set(req.id, req);
    return req;
  }

  async actualizar(req: CompraRequisicion): Promise<CompraRequisicion> {
    this.items.set(req.id, req);
    return req;
  }

  async buscarPorId(id: string): Promise<CompraRequisicion | null> {
    return this.items.get(id) ?? null;
  }

  async listar(): Promise<CompraRequisicion[]> {
    return [...this.items.values()];
  }
}


export class FakeCompraOrdenRepository implements CompraOrdenRepositoryPort {
  readonly items = new Map<string, CompraOrden>();
  vinculados = new Set<string>();
  errorCrear?: unknown;
  async crear(o: CompraOrden): Promise<CompraOrden> { if (this.errorCrear) throw this.errorCrear; this.items.set(o.id, o); return o; }
  async actualizar(o: CompraOrden): Promise<CompraOrden> { this.items.set(o.id, o); return o; }
  async buscarPorId(id: string): Promise<CompraOrden | null> { return this.items.get(id) ?? null; }
  async listar(): Promise<CompraOrden[]> { return [...this.items.values()]; }
  async tieneDocumentosVinculados(id: string): Promise<boolean> { return this.vinculados.has(id); }
}
