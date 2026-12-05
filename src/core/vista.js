/**
 * Renderiza una vista EJS dentro de un layout (equivalente a Controller::render del PHP).
 *   1. Renderiza la vista (ej: 'auth/login') y guarda el HTML en `contenido`.
 *   2. Renderiza el layout ('main' o 'auth') pasándole `contenido`.
 * La vista puede declarar scripts propios con: <% scripts.push('js/login.js') %>
 */
const sesion = require('./sesion');

function renderizar(app, vista, datos) {
  return new Promise((resolve, reject) => {
    app.render(vista, datos, (err, html) => (err ? reject(err) : resolve(html)));
  });
}

async function render(req, res, vista, datos = {}, layout = 'main', estado = 200) {
  const locals = {
    ...res.locals,
    ...datos,
    flash: sesion.obtenerFlash(req),
    usuario: sesion.usuario(req),
    esAdmin: sesion.esAdmin(req),
    csrfToken: sesion.csrfToken(req),
    rutaActual: req.path.replace(/^\//, ''),
    scripts: [],
  };

  locals.contenido = await renderizar(req.app, vista, locals);
  const html = await renderizar(req.app, `layouts/${layout}`, locals);
  res.status(estado).send(html);
}

module.exports = { render };
