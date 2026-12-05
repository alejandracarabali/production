/**
 * Conexión a MySQL con un pool de conexiones (mysql2/promise).
 * Todas las consultas usan parámetros (?) para evitar inyección SQL.
 */
const mysql = require('mysql2/promise');
const config = require('./config');

let pool = null;

function obtenerPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...config.db,
      charset: 'utf8mb4',
      waitForConnections: true,
      connectionLimit: 10,
      // Las fechas llegan como texto 'YYYY-MM-DD' (igual que en PHP) y no como objetos Date
      dateStrings: true,
      // Los DECIMAL llegan como número
      decimalNumbers: true,
    });
  }
  return pool;
}

/** Ejecuta una consulta preparada y devuelve las filas (o el resultado de INSERT/UPDATE). */
async function query(sql, params = []) {
  const [resultado] = await obtenerPool().execute(sql, params);
  return resultado;
}

async function cerrar() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { query, cerrar };
