import { describe, expect, it } from 'vitest';
import { CompraRequisicion } from '../../domain/entities/CompraRequisicion';

const base = {
  fecha: '2026-12-06',
  detalles: [{ itemId: '11111111-1111-1111-1111-111111111111', cantidad: '3' }],
};

describe('CompraRequisicion', () => {
  it('crea en borrador con detalle válido', () => {
    const req = CompraRequisicion.crear(base);
    expect(req.estado).toBe('borrador');
    expect(req.detalles).toHaveLength(1);
  });

  it('rechaza creación sin detalles', () => {
    expect(() => CompraRequisicion.crear({ ...base, detalles: [] })).toThrow();
  });

  it('rechaza cantidad inválida', () => {
    expect(() =>
      CompraRequisicion.crear({
        ...base,
        detalles: [{ itemId: base.detalles[0]!.itemId, cantidad: '0' }],
      }),
    ).toThrow();
  });

  it('permite editar solo en borrador', () => {
    const req = CompraRequisicion.crear(base).transicionar('pendiente_aprobacion');
    expect(() => req.actualizarBorrador({ observaciones: 'x' })).toThrow();
  });

  it('aplica transiciones válidas y rechaza inválidas', () => {
    const borrador = CompraRequisicion.crear(base);
    const pendiente = borrador.transicionar('pendiente_aprobacion');
    const aprobado = pendiente.transicionar('aprobado');
    expect(aprobado.estado).toBe('aprobado');
    expect(() => borrador.transicionar('aprobado')).toThrow();
    expect(() => aprobado.transicionar('anulado')).toThrow();
  });
});
