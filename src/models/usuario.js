/**
 * Modelo de usuarios: consultas, reglas de validación del registro y cuentas demo.
 */
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const Ubicacion = require('./ubicacion');

const CAMPOS_UNICOS = ['correo', 'numero_documento'];

/* ================= Consultas ================= */

async function buscarPorCorreo(correo) {
  const filas = await db.query('SELECT * FROM usuarios WHERE correo = ? LIMIT 1', [
    String(correo).trim().toLowerCase(),
  ]);
  return filas[0] || null;
}

async function existe(campo, valor) {
  if (!CAMPOS_UNICOS.includes(campo)) {
    throw new Error('Campo no permitido');
  }
  // El nombre de la columna viene de la lista blanca anterior, nunca del usuario
  const filas = await db.query(`SELECT 1 FROM usuarios WHERE ${campo} = ? LIMIT 1`, [valor]);
  return filas.length > 0;
}

async function crear(d) {
  const hash = await bcrypt.hash(d.password, 10);
  const resultado = await db.query(
    `INSERT INTO usuarios (numero_documento, nombre, apellidos, correo, ciudad, pais, password, rol)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.numero_documento, d.nombre, d.apellidos, d.correo, d.ciudad, d.pais, hash, d.rol || 'usuario'],
  );
  return resultado.insertId;
}

function todos() {
  return db.query(
    `SELECT id, numero_documento, nombre, apellidos, correo, ciudad, pais, rol, fecha_registro
     FROM usuarios ORDER BY fecha_registro DESC, id DESC`,
  );
}

async function totalesPorPais() {
  const filas = await db.query('SELECT pais, COUNT(*) AS total FROM usuarios GROUP BY pais');
  return Object.fromEntries(filas.map((f) => [f.pais, Number(f.total)]));
}

/** Compara la contraseña escrita con el hash guardado. */
function verificarPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Garantiza que existan las cuentas de prueba definidas en config.js.
 * Así las credenciales que se muestran en el login siempre funcionan.
 */
async function asegurarCuentasDemo(cuentas) {
  for (const c of cuentas) {
    const yaExiste = (await buscarPorCorreo(c.correo)) || (await existe('numero_documento', c.documento));
    if (!yaExiste) {
      await crear({
        numero_documento: c.documento,
        nombre: c.nombre,
        apellidos: c.apellidos,
        correo: c.correo,
        ciudad: c.ciudad,
        pais: c.pais,
        password: c.password,
        rol: c.rol,
      });
    }
  }
}

/* ================= Reglas de negocio ================= */

/** Limpia y normaliza los datos que llegan del formulario de registro. */
function limpiar(entrada = {}) {
  const txt = (k) => String(entrada[k] ?? '').trim().replace(/\s+/g, ' ');
  return {
    nombre: txt('nombre'),
    apellidos: txt('apellidos'),
    ciudad: txt('ciudad'),
    pais: txt('pais'),
    numero_documento: String(entrada.numero_documento ?? '').replace(/[\s.-]/g, '').toUpperCase(),
    correo: String(entrada.correo ?? '').trim().toLowerCase(),
    password: String(entrada.password ?? ''),
    confirm_password: String(entrada.confirm_password ?? ''),
    terminos: Boolean(entrada.terminos),
  };
}

const SOLO_LETRAS = /^[\p{L}' -]{2,60}$/u;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Valida el registro. Devuelve [datosCorregidos, errores por campo].
 * Si la ciudad es conocida y pertenece a un solo país, el país se fija automáticamente.
 * @param {object} entrada  Datos ya limpios (ver limpiar)
 * @param {Function} existeEnBd  Función (campo, valor) => Promise<boolean>. Se puede reemplazar en las pruebas.
 */
async function validarRegistro(entrada, existeEnBd = existe) {
  const d = { ...entrada };
  const errores = {};

  if (d.nombre === '') errores.nombre = 'Escribe tu nombre.';
  else if (!SOLO_LETRAS.test(d.nombre)) errores.nombre = 'Usa solo letras (mínimo 2).';

  if (d.apellidos === '') errores.apellidos = 'Escribe tus apellidos.';
  else if (!SOLO_LETRAS.test(d.apellidos)) errores.apellidos = 'Usa solo letras (mínimo 2).';

  // ---- Ciudad y país ----
  const coincidencias = d.ciudad !== '' ? Ubicacion.buscar(d.ciudad) : [];
  const paisesCiudad = coincidencias.map((c) => c.pais);

  if (d.ciudad === '') {
    errores.ciudad = 'Escribe tu ciudad.';
  } else if (coincidencias.length === 1) {
    // Ciudad conocida en un solo país: se autocompleta y bloquea
    d.ciudad = coincidencias[0].ciudad;
    d.pais = coincidencias[0].pais;
  } else if (coincidencias.length > 1) {
    d.ciudad = coincidencias[0].ciudad;
    if (!paisesCiudad.includes(d.pais)) {
      errores.pais = `Esta ciudad existe en ${paisesCiudad.join(' y ')}. Elige el país.`;
    }
  } else if (d.ciudad.length < 2) {
    errores.ciudad = 'El nombre de la ciudad es muy corto.';
  }

  if (!errores.pais && !Ubicacion.esPaisValido(d.pais)) {
    errores.pais = 'Selecciona Colombia o España.';
  }

  // ---- Documento (depende del país) ----
  if (d.numero_documento === '') {
    errores.numero_documento = 'Escribe tu número de documento.';
  } else if (Ubicacion.esPaisValido(d.pais)) {
    const info = Ubicacion.PAISES[d.pais];
    if (!new RegExp(info.documento_patron).test(d.numero_documento)) {
      errores.numero_documento = `${info.documento} no válido. ${info.documento_ayuda}`;
    }
  }
  if (!errores.numero_documento && d.numero_documento !== ''
      && (await existeEnBd('numero_documento', d.numero_documento))) {
    errores.numero_documento = 'Este documento ya está registrado.';
  }

  // ---- Correo ----
  if (d.correo === '') {
    errores.correo = 'Escribe tu correo electrónico.';
  } else if (!CORREO.test(d.correo)) {
    errores.correo = 'El correo no tiene un formato válido.';
  } else if (await existeEnBd('correo', d.correo)) {
    errores.correo = 'Ya existe una cuenta con este correo.';
  }

  // ---- Contraseña ----
  if (d.password.length < 8 || !/[A-Za-z]/.test(d.password) || !/\d/.test(d.password)) {
    errores.password = 'Mínimo 8 caracteres, con al menos una letra y un número.';
  }
  if (d.confirm_password === '' || d.password !== d.confirm_password) {
    errores.confirm_password = 'Las contraseñas no coinciden.';
  }

  if (!d.terminos) {
    errores.terminos = 'Debes aceptar el tratamiento de datos.';
  }

  return [d, errores];
}

module.exports = {
  buscarPorCorreo, existe, crear, todos, totalesPorPais, verificarPassword,
  asegurarCuentasDemo, limpiar, validarRegistro,
};
