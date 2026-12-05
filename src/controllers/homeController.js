/**
 * Página de bienvenida y páginas de error.
 */
const { render } = require('../core/vista');

/** GET / */
function index(req, res) {
  return render(req, res, 'home/index', { titulo: 'Bienvenido' }, 'auth');
}

/** Cualquier ruta que no exista */
function noEncontrado(req, res) {
  return render(req, res, 'errors/error', {
    titulo: 'Página no encontrada',
    codigo: 404,
    mensaje: 'La página que buscas no existe o fue movida.',
  }, 'auth', 404);
}

const ERRORES_BD = [
  'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ER_NO_SUCH_TABLE',
];

/** Manejador de errores de Express (4 parámetros). */
// eslint-disable-next-line no-unused-vars
async function error(err, req, res, next) {
  console.error(err);
  const esBd = ERRORES_BD.includes(err.code);
  try {
    await render(req, res, 'errors/error', {
      titulo: esBd ? 'Error de conexión' : 'Error inesperado',
      codigo: 500,
      mensaje: esBd
        ? 'No pudimos conectar con la base de datos. Verifica que MySQL esté encendido y que hayas importado sql/database.sql.'
        : 'Ocurrió un error inesperado. Inténtalo de nuevo en unos minutos.',
    }, 'auth', 500);
  } catch {
    res.status(500).send('Error interno del servidor');
  }
}

module.exports = { index, noEncontrado, error };
