/**
 * Panel del administrador: usuarios registrados y gestión de promociones.
 */
const sesion = require('../core/sesion');
const { render } = require('../core/vista');
const { url } = require('../core/helpers');
const Usuario = require('../models/usuario');
const Producto = require('../models/producto');

/** GET /admin */
async function index(req, res) {
  const [usuarios, productos, porPais] = await Promise.all([
    Usuario.todos(),
    Producto.todos(),
    Usuario.totalesPorPais(),
  ]);

  await render(req, res, 'admin/index', {
    titulo: 'Panel de administración',
    usuarios,
    productos,
    stats: {
      usuarios: usuarios.length,
      colombia: porPais.Colombia || 0,
      espana: porPais['España'] || 0,
      vigentes: productos.filter((p) => p.vigente).length,
      productos: productos.length,
    },
    tab: req.query.tab === 'productos' ? 'productos' : 'usuarios',
  });
}

/** POST /admin/producto */
async function cambiarEstadoProducto(req, res) {
  const id = Number.parseInt(req.body.id, 10) || 0;

  if (await Producto.cambiarEstado(id)) {
    const p = await Producto.buscarPorId(id);
    sesion.flash(req, 'success', `"${p.nombre}" ahora está ${p.activo ? 'activo' : 'oculto'} en el catálogo.`);
  } else {
    sesion.flash(req, 'danger', 'No se encontró el producto.');
  }
  res.redirect(url('admin', { tab: 'productos' }));
}

module.exports = { index, cambiarEstadoProducto };
