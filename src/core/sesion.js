/**
 * Manejo de sesión: usuario autenticado, mensajes flash, datos "old" de formularios y token CSRF.
 * Es el equivalente a la clase Session del proyecto PHP, pero trabaja sobre req.session.
 */
const crypto = require('crypto');

/* ---------- Usuario autenticado ---------- */

/** Inicia sesión regenerando el id de sesión (evita fijación de sesión). */
function login(req, usuario) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.usuario = {
        id: Number(usuario.id),
        nombre: `${usuario.nombre} ${usuario.apellidos}`,
        correo: usuario.correo,
        rol: usuario.rol,
      };
      resolve();
    });
  });
}

/** Cierra sesión y deja una sesión nueva y vacía (para poder mostrar un mensaje flash). */
function logout(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

const usuario = (req) => req.session.usuario || null;
const esAdmin = (req) => usuario(req)?.rol === 'admin';

/* ---------- Mensajes flash ---------- */

function flash(req, tipo, mensaje) {
  req.session._flash = { tipo, mensaje };
}

function obtenerFlash(req) {
  const f = req.session._flash || null;
  delete req.session._flash;
  return f;
}

/* ---------- Datos de formulario tras un error (patrón PRG) ---------- */

function guardarFormulario(req, old, errores) {
  req.session._old = old;
  req.session._errores = errores;
}

function obtenerFormulario(req) {
  const datos = [req.session._old || {}, req.session._errores || {}];
  delete req.session._old;
  delete req.session._errores;
  return datos;
}

/* ---------- CSRF ---------- */

function csrfToken(req) {
  if (!req.session._csrf) {
    req.session._csrf = crypto.randomBytes(32).toString('hex');
  }
  return req.session._csrf;
}

function csrfValido(req, token) {
  if (typeof token !== 'string') return false;
  const esperado = Buffer.from(csrfToken(req));
  const recibido = Buffer.from(token);
  return esperado.length === recibido.length && crypto.timingSafeEqual(esperado, recibido);
}

module.exports = {
  login, logout, usuario, esAdmin,
  flash, obtenerFlash, guardarFormulario, obtenerFormulario,
  csrfToken, csrfValido,
};
