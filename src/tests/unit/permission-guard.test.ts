import { describe, expect, it } from 'vitest';
import type { PermissionRepositoryPort } from '../../application/ports/PermissionRepositoryPort';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ForbiddenError } from '../../domain/errors/ForbiddenError';

const USUARIO = '11111111-1111-4111-8111-111111111111';

class FakePermissionRepository implements PermissionRepositoryPort {
  constructor(private readonly granted: readonly string[]) {}

  async userHasPermission(_usuarioId: string, codigo: string): Promise<boolean> {
    return this.granted.includes(codigo);
  }

  async listPermissionCodesForUser(): Promise<string[]> {
    return [...this.granted];
  }
}

describe('PermissionGuard', () => {
  it('deja pasar cuando el usuario tiene el permiso', async () => {
    const guard = new PermissionGuard(new FakePermissionRepository(['cliente.crear']));

    await expect(guard.has(USUARIO, 'cliente.crear')).resolves.toBe(true);
    await expect(guard.assert(USUARIO, 'cliente.crear')).resolves.toBeUndefined();
  });

  it('niega con ForbiddenError cuando falta el permiso', async () => {
    const guard = new PermissionGuard(new FakePermissionRepository([]));

    await expect(guard.has(USUARIO, 'cliente.credito.aprobar')).resolves.toBe(false);

    const error = await guard.assert(USUARIO, 'cliente.credito.aprobar').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenError);
    expect(error).toMatchObject({
      name: 'ForbiddenError',
      codigo: 'cliente.credito.aprobar',
      usuarioId: USUARIO,
    });
  });

  it('assertAll exige todos los permisos y falla con el primero faltante', async () => {
    const guard = new PermissionGuard(
      new FakePermissionRepository(['cliente.crear', 'proveedor.crear']),
    );

    await expect(
      guard.assertAll(USUARIO, ['cliente.crear', 'proveedor.crear']),
    ).resolves.toBeUndefined();

    await expect(
      guard.assertAll(USUARIO, ['cliente.crear', 'proveedor.cuenta.aprobar']),
    ).rejects.toMatchObject({ codigo: 'proveedor.cuenta.aprobar' });
  });
});
