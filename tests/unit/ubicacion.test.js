const Ubicacion = require('../../src/models/ubicacion');

describe('Modelo Ubicacion', () => {
  test('normalizar quita tildes, mayúsculas y espacios de más (conserva la ñ)', () => {
    expect(Ubicacion.normalizar('  BOGOTÁ ')).toBe('bogota');
    expect(Ubicacion.normalizar('Santa   Marta')).toBe('santa marta');
    expect(Ubicacion.normalizar('Logroño')).toBe('logroño');
  });

  test('buscar encuentra una ciudad sin importar tildes', () => {
    const r = Ubicacion.buscar('medellin');
    expect(r).toHaveLength(1);
    expect(r[0]).toEqual({ ciudad: 'Medellín', region: 'Antioquia', pais: 'Colombia' });
  });

  test('Cartagena existe en los dos países', () => {
    const paises = Ubicacion.buscar('Cartagena').map((c) => c.pais);
    expect(paises).toEqual(['Colombia', 'España']);
  });

  test('una ciudad desconocida no devuelve resultados', () => {
    expect(Ubicacion.buscar('Gotham')).toEqual([]);
  });

  test('solo Colombia y España son países válidos', () => {
    expect(Ubicacion.esPaisValido('Colombia')).toBe(true);
    expect(Ubicacion.esPaisValido('España')).toBe(true);
    expect(Ubicacion.esPaisValido('Perú')).toBe(false);
  });

  test('la lista de ciudades está ordenada alfabéticamente', () => {
    const nombres = Ubicacion.ciudades().map((c) => Ubicacion.normalizar(c.ciudad));
    expect(nombres).toEqual([...nombres].sort());
  });
});
