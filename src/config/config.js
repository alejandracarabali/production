/**
 * Configuración general de la aplicación.
 * Los valores se leen de variables de entorno (archivo .env) con valores por defecto para XAMPP.
 */
require('dotenv').config();

const config = {
  app: {
    nombre: 'PromoCatálogo',
    puerto: Number(process.env.PORT) || 3000,
    // Muestra las credenciales de prueba en el login. ⚠️ Poner en false en producción.
    modoDemo: (process.env.MODO_DEMO ?? 'true') === 'true',
    zonaHoraria: process.env.ZONA_HORARIA || 'America/Bogota',
    secretoSesion: process.env.SESSION_SECRET || 'secreto-solo-para-desarrollo',
    produccion: process.env.NODE_ENV === 'production',
  },

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'catalogo_db',
  },

  // Cuentas de acceso de prueba (se muestran en el login mientras modoDemo = true)
  cuentasDemo: [
    {
      rol: 'admin',
      etiqueta: 'Administrador',
      correo: 'admin@catalogo.com',
      password: 'Admin123*',
      documento: '1000000001',
      nombre: 'Ana',
      apellidos: 'Administradora',
      ciudad: 'Cali',
      pais: 'Colombia',
    },
    {
      rol: 'usuario',
      etiqueta: 'Usuario',
      correo: 'usuario@catalogo.com',
      password: 'Usuario123*',
      documento: '12345678Z',
      nombre: 'Lucas',
      apellidos: 'Martínez',
      ciudad: 'Madrid',
      pais: 'España',
    },
  ],
};

module.exports = config;
