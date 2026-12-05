const { url, precio, fecha, iconoProducto, jsonSeguro } = require('../../src/core/helpers');

describe('helpers', () => {
  test('url arma rutas limpias con parámetros', () => {
    expect(url()).toBe('/');
    expect(url('login')).toBe('/login');
    expect(url('admin', { tab: 'productos' })).toBe('/admin?tab=productos');
  });

  test('precio usa punto de miles y coma decimal', () => {
    expect(precio(1200)).toBe('$1.200,00');
    expect(precio(899.99)).toBe('$899,99');
    expect(precio(1234567.5)).toBe('$1.234.567,50');
    expect(precio(0)).toBe('$0,00');
  });

  test('fecha convierte YYYY-MM-DD a dd/mm/yyyy', () => {
    expect(fecha('2026-10-31')).toBe('31/10/2026');
    expect(fecha('2026-12-05 08:30:00')).toBe('05/12/2026');
    expect(fecha(null)).toBe('');
  });

  test('iconoProducto elige el icono por el nombre', () => {
    expect(iconoProducto({ nombre: 'Laptop Gaming Pro' })).toBe('laptop');
    expect(iconoProducto({ nombre: 'Cámara Digital 4K' })).toBe('camera');
    expect(iconoProducto({ nombre: 'Silla ergonómica' })).toBe('bag');
  });

  test('jsonSeguro no permite cerrar la etiqueta <script>', () => {
    const json = jsonSeguro({ texto: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('</script>');
    expect(JSON.parse(json).texto).toBe('</script><script>alert(1)</script>');
  });
});
