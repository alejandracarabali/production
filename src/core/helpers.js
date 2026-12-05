/**
 * Funciones de ayuda disponibles en controladores y vistas (res.locals).
 * Son funciones puras, por eso se prueban fácilmente con Jest.
 */
const fs = require('fs');
const path = require('path');

const PUBLIC_PATH = path.join(__dirname, '..', '..', 'public');

/** Genera la URL de una ruta: url('login') => /login ; url('admin', {tab: 'productos'}) => /admin?tab=productos */
function url(ruta = '', params = {}) {
  const query = new URLSearchParams(params).toString();
  return '/' + ruta + (query ? '?' + query : '');
}

/** Ruta pública de un recurso estático con versión para evitar caché antigua. */
function asset(ruta) {
  let version = 1;
  try {
    version = Math.floor(fs.statSync(path.join(PUBLIC_PATH, ruta)).mtimeMs);
  } catch {
    /* el archivo no existe: se usa la versión 1 */
  }
  return '/' + ruta + '?v=' + version;
}

/** Icono de Bootstrap Icons según el tipo de producto (no hay imágenes reales). */
function iconoProducto(p) {
  const mapa = {
    laptop: 'laptop', smartphone: 'phone', 'teléfono': 'phone', auricular: 'headphones',
    smartwatch: 'smartwatch', reloj: 'smartwatch', 'cámara': 'camera', tablet: 'tablet',
  };
  const nombre = String(p.nombre || '').toLowerCase();
  for (const [clave, icono] of Object.entries(mapa)) {
    if (nombre.includes(clave)) return icono;
  }
  return 'bag';
}

/** Formatea un precio: 1200 => "$1.200,00" */
function precio(valor) {
  const [entero, decimales] = Number(valor || 0).toFixed(2).split('.');
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return '$' + conMiles + ',' + decimales;
}

/** "2026-10-31" o "2026-10-31 08:00:00" => "31/10/2026" */
function fecha(texto) {
  if (!texto) return '';
  const [a, m, d] = String(texto).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** JSON seguro para incrustarlo dentro de <script type="application/json"> */
function jsonSeguro(datos) {
  return JSON.stringify(datos)
    .replace(/</g, '\\u003C')
    .replace(/>/g, '\\u003E')
    .replace(/&/g, '\\u0026')
    .replace(/'/g, '\\u0027');
}

/** Fecha de hoy (YYYY-MM-DD) en la zona horaria indicada. */
function hoy(zonaHoraria = 'America/Bogota') {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zonaHoraria }).format(new Date());
}

module.exports = { url, asset, iconoProducto, precio, fecha, jsonSeguro, hoy };
