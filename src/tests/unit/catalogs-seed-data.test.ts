import { describe, expect, it } from 'vitest';
import {
  bancos,
  categoriasCliente,
  categoriasProveedor,
  departamentos,
  impuestos,
  listasPrecio,
  monedas,
  municipios,
  paises,
  zonas,
} from '../../infrastructure/persistence/seeds/catalogs.data';

const MUNICIPIOS_POR_DEPARTAMENTO: Record<string, number> = {
  '01': 12,
  '02': 13,
  '03': 16,
  '04': 33,
  '05': 22,
  '06': 19,
  '07': 16,
  '08': 22,
  '09': 9,
  '10': 13,
  '11': 23,
  '12': 20,
  '13': 26,
  '14': 18,
};

describe('datos semilla de catálogos', () => {
  it('siembra El Salvador y los 14 departamentos con códigos únicos', () => {
    expect(paises).toEqual([{ codigo: 'SV', nombre: 'El Salvador' }]);
    expect(departamentos).toHaveLength(14);
    expect(new Set(departamentos.map((d) => d.codigo)).size).toBe(14);
    expect(new Set(departamentos.map((d) => d.codigo))).toEqual(
      new Set(Object.keys(MUNICIPIOS_POR_DEPARTAMENTO)),
    );
  });

  it('siembra los 262 municipios con código CNR de 4 dígitos', () => {
    expect(municipios).toHaveLength(262);
    expect(new Set(municipios.map((m) => m.codigo)).size).toBe(262);

    for (const municipio of municipios) {
      expect(municipio.codigo).toMatch(/^\d{4}$/);
      expect(municipio.codigo.startsWith(municipio.departamentoCodigo)).toBe(true);
      expect(municipio.nombre.trim().length).toBeGreaterThan(0);
    }
  });

  it('mantiene el conteo oficial de municipios por departamento', () => {
    const departamentosSemilla = new Set(departamentos.map((d) => d.codigo));

    for (const municipio of municipios) {
      expect(departamentosSemilla.has(municipio.departamentoCodigo)).toBe(true);
    }

    for (const [codigo, esperado] of Object.entries(MUNICIPIOS_POR_DEPARTAMENTO)) {
      const real = municipios.filter((m) => m.departamentoCodigo === codigo).length;
      expect(real, `departamento ${codigo}`).toBe(esperado);
    }
  });

  it('define USD como única moneda y una sola lista de precios por defecto', () => {
    expect(monedas).toEqual([
      { codigo: 'USD', nombre: 'Dólar estadounidense', simbolo: '$', decimales: 2 },
    ]);
    expect(listasPrecio).toHaveLength(2);
    expect(listasPrecio.filter((lista) => lista.esDefault)).toHaveLength(1);
    expect(listasPrecio.find((lista) => lista.esDefault)?.nombre).toBe('Lista General');
  });

  it('referencia categorías de cliente a listas de precios existentes', () => {
    const nombresLista = new Set(listasPrecio.map((lista) => lista.nombre));
    for (const categoria of categoriasCliente) {
      expect(nombresLista.has(categoria.listaPrecioNombre)).toBe(true);
    }
    expect(categoriasCliente).toHaveLength(3);
    expect(categoriasProveedor).toHaveLength(4);
  });

  it('siembra bancos, zonas e IVA 13%', () => {
    expect(bancos.length).toBeGreaterThan(0);
    expect(new Set(bancos.map((banco) => banco.nombre)).size).toBe(bancos.length);
    expect(zonas).toHaveLength(4);

    expect(impuestos).toHaveLength(1);
    expect(impuestos[0]).toMatchObject({
      codigo: 'IVA-13',
      tipo: 'iva',
      tasa: '0.13000',
      incluidoEnPrecio: false,
      vigenteHasta: null,
    });
  });
});
