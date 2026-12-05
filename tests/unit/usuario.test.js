const Usuario = require('../../src/models/usuario');

// Datos de un registro correcto; cada prueba cambia solo lo que necesita
const valido = (cambios = {}) => Usuario.limpiar({
  nombre: 'María',
  apellidos: 'Gómez Ruiz',
  ciudad: 'cali',
  pais: '',
  numero_documento: '1.234.567',
  correo: '  Maria@Ejemplo.COM ',
  password: 'Clave1234',
  confirm_password: 'Clave1234',
  terminos: '1',
  ...cambios,
});

// Reemplazo de la base de datos: nada existe todavía
const nadaExiste = async () => false;

describe('Usuario.limpiar', () => {
  test('normaliza documento, correo y espacios', () => {
    const d = valido({ nombre: '  María   José ' });
    expect(d.nombre).toBe('María José');
    expect(d.numero_documento).toBe('1234567');
    expect(d.correo).toBe('maria@ejemplo.com');
    expect(d.terminos).toBe(true);
  });
});

describe('Usuario.validarRegistro', () => {
  test('un registro correcto no tiene errores y completa el país desde la ciudad', async () => {
    const [datos, errores] = await Usuario.validarRegistro(valido(), nadaExiste);
    expect(errores).toEqual({});
    expect(datos.ciudad).toBe('Cali');
    expect(datos.pais).toBe('Colombia');
  });

  test('rechaza nombres con números', async () => {
    const [, errores] = await Usuario.validarRegistro(valido({ nombre: 'Mar1a' }), nadaExiste);
    expect(errores.nombre).toBe('Usa solo letras (mínimo 2).');
  });

  test('ciudad en dos países exige elegir el país', async () => {
    const [, errores] = await Usuario.validarRegistro(valido({ ciudad: 'Cartagena' }), nadaExiste);
    expect(errores.pais).toMatch(/Colombia y España/);
  });

  test('valida el DNI cuando el país es España', async () => {
    const [, conError] = await Usuario.validarRegistro(
      valido({ ciudad: 'Madrid', numero_documento: '1234567' }), nadaExiste,
    );
    expect(conError.numero_documento).toMatch(/^DNI \/ NIE no válido/);

    const [, sinError] = await Usuario.validarRegistro(
      valido({ ciudad: 'Madrid', numero_documento: '12345678Z' }), nadaExiste,
    );
    expect(sinError.numero_documento).toBeUndefined();
  });

  test('detecta correo y documento ya registrados', async () => {
    const todoExiste = async () => true;
    const [, errores] = await Usuario.validarRegistro(valido(), todoExiste);
    expect(errores.correo).toBe('Ya existe una cuenta con este correo.');
    expect(errores.numero_documento).toBe('Este documento ya está registrado.');
  });

  test('exige contraseña segura, que coincida y aceptar términos', async () => {
    const [, errores] = await Usuario.validarRegistro(
      valido({ password: 'corta', confirm_password: 'otra', terminos: '' }), nadaExiste,
    );
    expect(Object.keys(errores)).toEqual(expect.arrayContaining(['password', 'confirm_password', 'terminos']));
  });
});
