import { describe, expect, it } from 'vitest';
import { CompraOrden } from '../../domain/entities/CompraOrden';

const base = {
  proveedorId: '11111111-1111-4111-8111-111111111111',
  fecha: '2026-12-06',
  monedaCodigo: 'USD',
  detalles: [
    { itemId: '22222222-2222-4222-8222-222222222222', cantidad: '2', precioUnitario: '10.0000', descuento: '1.00' },
  ],
};

describe('CompraOrden', () => {
  it('calcula subtotal y total con Money', () => {
    const orden = CompraOrden.crear(base);
    expect(orden.subtotal.toDecimalString()).toBe('19.00');
    expect(orden.total.toDecimalString()).toBe('19.00');
    expect(orden.detalles[0]?.subtotal).toBe('19.00');
  });

  it('no permite editar si no está en borrador', () => {
    const orden = CompraOrden.crear(base).transicionar('pendiente_aprobacion');
    expect(() => orden.actualizarBorrador({ observaciones: 'x' })).toThrow();
  });

  it('rechaza descuento mayor al bruto de la línea', () => {
    expect(() =>
      CompraOrden.crear({
        ...base,
        detalles: [{ ...base.detalles[0]!, descuento: '100.00' }],
      }),
    ).toThrow();
  });
});
