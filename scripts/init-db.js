/**
 * Crea la base de datos y los datos de prueba ejecutando sql/database.sql.
 * Uso: npm run db:init   (⚠️ recrea las tablas: borra los datos anteriores)
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config/config');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'sql', 'database.sql'), 'utf8');
  const { database, ...sinBase } = config.db; // la base todavía puede no existir
  const conexion = await mysql.createConnection({ ...sinBase, multipleStatements: true });
  try {
    await conexion.query(sql);
    console.log(`Base de datos "${database}" creada con datos de prueba.`);
  } finally {
    await conexion.end();
  }
}

main().catch((err) => {
  console.error('No se pudo inicializar la base de datos:', err.message);
  process.exit(1);
});
