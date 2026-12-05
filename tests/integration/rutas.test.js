/**
 * Pruebas de integración: levantan la app de Express en memoria (sin abrir puerto)
 * con Supertest y reemplazan MySQL por una base de datos falsa (jest.mock).
 */
process.env.MODO_DEMO = 'true';
process.env.SESSION_SECRET = 'secreto-de-pruebas';

const bcrypt = require('bcryptjs');
const request = require('supertest');

// ---------- Base de datos falsa ----------
const HASH = bcrypt.hashSync('Usuario123*', 4);
const mockUsuarios = [
  { id: 1, nombre: 'Ana', apellidos: 'Administradora', correo: 'admin@catalogo.com', rol: 'admin', password: bcrypt.hashSync('Admin123*', 4), pais: 'Colombia', ciudad: 'Cali', numero_documento: '1000000001', fecha_registro: '2026-12-01 10:00:00' },
  { id: 2, nombre: 'Lucas', apellidos: 'Martínez', correo: 'usuario@catalogo.com', rol: 'usuario', password: HASH, pais: 'España', ciudad: 'Madrid', numero_documento: '12345678Z', fecha_registro: '2026-12-02 10:00:00' },
];
const mockProductos = [
  { id: 1, nombre: 'Smartphone Ultra', descripcion: 'Cámara de 108MP', precio_original: 899, precio_promocion: 699.99, categoria: 'Electrónica', fecha_inicio: '2026-09-15', fecha_fin: '2099-12-15', activo: 1 },
];

jest.mock('../../src/config/db', () => ({
  query: jest.fn(async (sql, params = []) => {
    if (sql.includes('FROM usuarios WHERE correo')) return mockUsuarios.filter((u) => u.correo === params[0]);
    if (sql.includes('FROM usuarios WHERE numero_documento')) return mockUsuarios.filter((u) => u.numero_documento === params[0]);
    if (sql.includes('GROUP BY pais')) return [{ pais: 'Colombia', total: 1 }, { pais: 'España', total: 1 }];
    if (sql.includes('FROM usuarios')) return mockUsuarios;
    if (sql.includes('FROM productos')) return mockProductos;
    return [];
  }),
}));

const app = require('../../src/app');

/** Extrae el token CSRF del HTML de un formulario */
const csrfDe = (html) => html.match(/name="_csrf" value="([a-f0-9]+)"/)[1];

/** Inicia sesión con un agente (guarda cookies) y lo devuelve */
async function iniciarSesion(correo, password) {
  const agente = request.agent(app);
  const pagina = await agente.get('/login');
  const respuesta = await agente.post('/login').type('form').send({ _csrf: csrfDe(pagina.text), correo, password });
  return { agente, respuesta };
}

describe('Rutas públicas', () => {
  test('GET /health responde ok (lo usa el smoke test del despliegue)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ estado: 'ok' });
  });

  test('GET / muestra la página de bienvenida', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('PromoCatálogo');
  });

  test('GET /login muestra el formulario y las credenciales demo', async () => {
    const res = await request(app).get('/login');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Inicia sesión');
    expect(res.text).toContain('admin@catalogo.com');
  });

  test('GET /registro incluye los datos de ciudades para el autocompletado', async () => {
    const res = await request(app).get('/registro');
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="datos-ubicacion"');
    expect(res.text).toContain('Medell');
  });

  test('una ruta inexistente devuelve 404', async () => {
    const res = await request(app).get('/no-existe');
    expect(res.status).toBe(404);
    expect(res.text).toContain('Página no encontrada');
  });
});

describe('Seguridad y control de acceso', () => {
  test('el catálogo exige iniciar sesión', async () => {
    const res = await request(app).get('/catalogo');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });

  test('un POST sin token CSRF se rechaza', async () => {
    const res = await request(app).post('/login').type('form').send({ correo: 'x@x.com', password: 'x' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });

  test('una contraseña incorrecta no inicia sesión', async () => {
    const { respuesta } = await iniciarSesion('usuario@catalogo.com', 'otra-clave');
    expect(respuesta.headers.location).toBe('/login');
  });
});

describe('Flujo de usuario', () => {
  test('el usuario inicia sesión y ve el catálogo, pero no el panel admin', async () => {
    const { agente, respuesta } = await iniciarSesion('usuario@catalogo.com', 'Usuario123*');
    expect(respuesta.headers.location).toBe('/catalogo');

    const catalogo = await agente.get('/catalogo');
    expect(catalogo.status).toBe(200);
    expect(catalogo.text).toContain('Smartphone Ultra');
    expect(catalogo.text).toContain('$699,99');

    const admin = await agente.get('/admin');
    expect(admin.headers.location).toBe('/catalogo');
  });

  test('el administrador entra al panel', async () => {
    const { agente, respuesta } = await iniciarSesion('admin@catalogo.com', 'Admin123*');
    expect(respuesta.headers.location).toBe('/admin');

    const panel = await agente.get('/admin');
    expect(panel.status).toBe(200);
    expect(panel.text).toContain('Panel de control');
    expect(panel.text).toContain('usuario@catalogo.com');
  });
});
