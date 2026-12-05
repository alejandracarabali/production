/**
 * Autenticación: inicio de sesión, registro y cierre de sesión.
 */
const config = require('../config/config');
const sesion = require('../core/sesion');
const { render } = require('../core/vista');
const { url } = require('../core/helpers');
const Usuario = require('../models/usuario');
const Ubicacion = require('../models/ubicacion');

/** GET /login */
async function mostrarLogin(req, res) {
  if (config.app.modoDemo) {
    await Usuario.asegurarCuentasDemo(config.cuentasDemo);
  }
  const [old, errores] = sesion.obtenerFormulario(req);

  await render(req, res, 'auth/login', {
    titulo: 'Iniciar sesión',
    old,
    errores,
    cuentasDemo: config.app.modoDemo ? config.cuentasDemo : [],
  }, 'auth');
}

/** POST /login */
async function login(req, res) {
  const correo = String(req.body.correo ?? '').trim();
  const password = String(req.body.password ?? '');

  if (correo === '' || password === '') {
    sesion.guardarFormulario(req, { correo }, { general: 'Escribe tu correo y tu contraseña.' });
    return res.redirect(url('login'));
  }

  const usuario = await Usuario.buscarPorCorreo(correo);

  // Mensaje genérico: no revela si el correo existe o no
  if (!usuario || !(await Usuario.verificarPassword(password, usuario.password))) {
    sesion.guardarFormulario(req, { correo }, { general: 'Correo o contraseña incorrectos.' });
    return res.redirect(url('login'));
  }

  await sesion.login(req, usuario);
  sesion.flash(req, 'success', `¡Hola de nuevo, ${usuario.nombre}!`);
  res.redirect(url(usuario.rol === 'admin' ? 'admin' : 'catalogo'));
}

/** GET /registro */
async function mostrarRegistro(req, res) {
  const [old, errores] = sesion.obtenerFormulario(req);

  await render(req, res, 'auth/registro', {
    titulo: 'Crear cuenta',
    old,
    errores,
    paises: Ubicacion.PAISES,
    ciudades: Ubicacion.ciudades(),
  }, 'auth');
}

/** POST /registro */
async function registro(req, res) {
  const [datos, errores] = await Usuario.validarRegistro(Usuario.limpiar(req.body));

  if (Object.keys(errores).length > 0) {
    const { password, confirm_password: confirmar, ...sinPasswords } = datos; // nunca se devuelven contraseñas
    sesion.guardarFormulario(req, sinPasswords, errores);
    return res.redirect(url('registro'));
  }

  await Usuario.crear(datos);
  sesion.guardarFormulario(req, { correo: datos.correo }, {});
  sesion.flash(req, 'success', `¡Cuenta creada, ${datos.nombre}! Ya puedes iniciar sesión.`);
  res.redirect(url('login'));
}

/** POST /logout */
async function logout(req, res) {
  if (sesion.csrfValido(req, req.body?._csrf)) {
    await sesion.logout(req);
    sesion.flash(req, 'info', 'Cerraste sesión correctamente.');
  }
  res.redirect(url('login'));
}

module.exports = { mostrarLogin, login, mostrarRegistro, registro, logout };
