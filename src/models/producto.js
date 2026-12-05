/**
 * Modelo de productos en promoción.
 */
const db = require('../config/db');
const config = require('../config/config');
const { hoy } = require('../core/helpers');

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Días entre dos fechas 'YYYY-MM-DD' (positivo si `hasta` es posterior). */
function diasEntre(desde, hasta) {
  const utc = (f) => {
    const [a, m, d] = String(f).slice(0, 10).split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((utc(hasta) - utc(desde)) / MS_POR_DIA);
}

/**
 * Agrega los campos calculados que necesitan las vistas.
 * Es una función pura (recibe la fecha de hoy) para poder probarla con Jest.
 */
function enriquecer(p, fechaHoy = hoy(config.app.zonaHoraria)) {
  const original = Number(p.precio_original);
  const promo = Number(p.precio_promocion);
  const activo = Boolean(Number(p.activo));
  const dias = diasEntre(fechaHoy, p.fecha_fin);
  const diasRestantes = dias >= 0 ? dias : -1;

  return {
    ...p,
    activo,
    descuento: original > 0 ? Math.round(((original - promo) / original) * 100) : 0,
    ahorro: Math.round((original - promo) * 100) / 100,
    dias_restantes: diasRestantes,
    vigente: activo && diasRestantes >= 0,
  };
}

/** Productos activos cuya promoción sigue vigente. */
async function vigentes() {
  const fechaHoy = hoy(config.app.zonaHoraria);
  const filas = await db.query(
    'SELECT * FROM productos WHERE activo = 1 AND fecha_fin >= ? ORDER BY fecha_fin ASC',
    [fechaHoy],
  );
  return filas.map((p) => enriquecer(p, fechaHoy));
}

async function todos() {
  const filas = await db.query('SELECT * FROM productos ORDER BY id ASC');
  return filas.map((p) => enriquecer(p));
}

async function cambiarEstado(id) {
  const resultado = await db.query('UPDATE productos SET activo = 1 - activo WHERE id = ?', [id]);
  return resultado.affectedRows > 0;
}

async function buscarPorId(id) {
  const filas = await db.query('SELECT * FROM productos WHERE id = ?', [id]);
  return filas[0] ? enriquecer(filas[0]) : null;
}

module.exports = { enriquecer, diasEntre, vigentes, todos, cambiarEstado, buscarPorId };
