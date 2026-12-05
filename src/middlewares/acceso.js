/**
 * Filtros de acceso (middlewares de Express).
 * Equivalen a requiereLogin(), requiereAdmin(), soloInvitados() y verificarCsrf() del controlador base PHP.
 */
const sesion = require('../core/sesion');
const { url } = require('../core/helpers');

function requiereLogin(req, res, next) {
  if (!sesion.usuario(req)) {
    sesion.flash(req, 'warning', 'Inicia sesión para continuar.');
    return res.redirect(url('login'));
  }
  next();
}

function requiereAdmin(req, res, next) {
  if (!sesion.usuario(req)) return requiereLogin(req, res, next);
  if (!sesion.esAdmin(req)) {
    sesion.flash(req, 'danger', 'No tienes permisos para acceder a esa sección.');
    return res.redirect(url('catalogo'));
  }
  next();
}

function soloInvitados(req, res, next) {
  if (sesion.usuario(req)) {
    return res.redirect(url(sesion.esAdmin(req) ? 'admin' : 'catalogo'));
  }
  next();
}

/** Corta la petición POST si el token CSRF no es válido y vuelve a `rutaRetorno`. */
function verificarCsrf(rutaRetorno) {
  return (req, res, next) => {
    if (!sesion.csrfValido(req, req.body?._csrf)) {
      sesion.flash(req, 'danger', 'Tu sesión expiró. Vuelve a intentarlo.');
      return res.redirect(url(rutaRetorno));
    }
    next();
  };
}

module.exports = { requiereLogin, requiereAdmin, soloInvitados, verificarCsrf };
