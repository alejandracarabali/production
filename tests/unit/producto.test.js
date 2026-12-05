const Producto = require('../../src/models/producto');

const base = {
  id: 1,
  nombre: 'Laptop Gaming Pro',
  precio_original: 1200,
  precio_promocion: 899.99,
  activo: 1,
  fecha_inicio: '2026-09-01',
  fecha_fin: '2026-12-15',
};

describe('Producto.enriquecer', () => {
  test('calcula descuento, ahorro y días restantes', () => {
    const p = Producto.enriquecer(base, '2026-12-05');
    expect(p.descuento).toBe(25);
    expect(p.ahorro).toBeCloseTo(300.01, 2);
    expect(p.dias_restantes).toBe(10);
    expect(p.vigente).toBe(true);
  });

  test('el último día de la promoción quedan 0 días y sigue vigente', () => {
    const p = Producto.enriquecer(base, '2026-12-15');
    expect(p.dias_restantes).toBe(0);
    expect(p.vigente).toBe(true);
  });

  test('una promoción vencida no está vigente', () => {
    const p = Producto.enriquecer(base, '2026-12-16');
    expect(p.dias_restantes).toBe(-1);
    expect(p.vigente).toBe(false);
  });

  test('un producto oculto no está vigente aunque la fecha lo permita', () => {
    const p = Producto.enriquecer({ ...base, activo: 0 }, '2026-12-05');
    expect(p.activo).toBe(false);
    expect(p.vigente).toBe(false);
  });

  test('diasEntre cruza cambios de mes y de año', () => {
    expect(Producto.diasEntre('2026-12-31', '2027-01-01')).toBe(1);
    expect(Producto.diasEntre('2026-02-28', '2026-03-01')).toBe(1);
  });
});
