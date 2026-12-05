/**
 * Configura la aplicación Express (sin arrancar el servidor).
 * Se exporta por separado para que las pruebas de Jest/Supertest la usen sin abrir un puerto.
 */
const path = require('path');
const express = require('express');
const session = require('express-session');
const config = require('./config/config');
const helpers = require('./core/helpers');
const rutas = require('./routes');
const home = require('./controllers/homeController');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');
if (config.app.produccion) app.set('trust proxy', 1);

// Archivos estáticos: /css/app.css, /js/login.js ...
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.urlencoded({ extended: false }));

app.use(session({
  name: 'catalogo.sid',
  secret: config.app.secretoSesion,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.app.produccion,
  },
}));

// Funciones de ayuda y nombre de la app disponibles en todas las vistas
app.locals.app = config.app;
Object.assign(app.locals, helpers);

app.use(rutas);
app.use(home.noEncontrado);
app.use(home.error);

module.exports = app;
