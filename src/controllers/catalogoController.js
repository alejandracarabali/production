/**
 * Catálogo de productos en promoción (usuarios autenticados).
 */
const { render } = require('../core/vista');
const Producto = require('../models/producto');

async function index(req, res) {
  const productos = await Producto.vigentes();
  const categorias = [...new Set(productos.map((p) => p.categoria).filter(Boolean))].sort();

  await render(req, res, 'catalogo/index', {
    titulo: 'Catálogo',
    productos,
    categorias,
  });
}

module.exports = { index };
