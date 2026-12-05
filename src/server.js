/**
 * Punto de entrada: arranca el servidor HTTP.
 */
const app = require('./app');
const config = require('./config/config');

app.listen(config.app.puerto, () => {
  console.log(`${config.app.nombre} escuchando en http://localhost:${config.app.puerto}`);
});
