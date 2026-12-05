/**
 * Cálculo de las cuatro métricas DORA.
 * Son funciones puras (sin llamadas a la red), por eso se prueban con Jest en tests/unit/dora.test.js.
 *
 * Formato de los datos de entrada:
 *   despliegue = { id, sha, creado, finalizado, estado: 'success' | 'failure' | 'pending', commits: [{ sha, fecha }] }
 *   incidente  = { numero, titulo, creado, cerrado | null }
 * Todas las fechas son textos ISO 8601 (como los devuelve la API de GitHub).
 */

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

const ms = (fecha) => new Date(fecha).getTime();

/* ---------- Estadística básica ---------- */

function promedio(valores) {
  if (valores.length === 0) return null;
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

function mediana(valores) {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(v.length / 2);
  return v.length % 2 ? v[medio] : (v[medio - 1] + v[medio]) / 2;
}

/** 93784000 => "1 d 2 h 3 min" */
function formatearDuracion(milisegundos) {
  if (milisegundos === null || milisegundos === undefined) return 'Sin datos';
  const totalMin = Math.round(milisegundos / 60000);
  if (totalMin < 1) return 'menos de 1 min';
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  return [d && `${d} d`, h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
}

/* ---------- Estado de un despliegue ---------- */

/**
 * Traduce la lista de estados de un deployment de GitHub a un resultado final.
 * GitHub marca como 'inactive' un despliegue exitoso cuando llega otro más nuevo,
 * por eso se busca si en algún momento llegó a 'success'.
 * @param {Array<{state: string, created_at: string}>} estados  (en cualquier orden)
 */
function resultadoDespliegue(estados) {
  const ordenados = [...estados].sort((a, b) => ms(a.created_at) - ms(b.created_at));
  const exito = ordenados.find((s) => s.state === 'success');
  if (exito) return { estado: 'success', finalizado: exito.created_at };
  const fallo = ordenados.find((s) => s.state === 'failure' || s.state === 'error');
  if (fallo) return { estado: 'failure', finalizado: fallo.created_at };
  return { estado: 'pending', finalizado: null };
}

/* ---------- 1. Frecuencia de despliegue ---------- */

/**
 * Cantidad de despliegues EXITOSOS a producción dividida entre los días del periodo.
 */
function frecuenciaDespliegue(despliegues, dias) {
  const exitosos = despliegues.filter((d) => d.estado === 'success').length;
  const porDia = dias > 0 ? exitosos / dias : 0;
  return { total: exitosos, porDia, porSemana: porDia * 7, nivel: nivelFrecuencia(porDia) };
}

function nivelFrecuencia(porDia) {
  if (porDia >= 1) return 'Élite';
  if (porDia >= 1 / 7) return 'Alto';
  if (porDia >= 1 / 30) return 'Medio';
  return 'Bajo';
}

/* ---------- 2. Tiempo de entrega de cambios (Lead Time) ---------- */

/**
 * Para cada commit que llegó a producción: momento del despliegue exitoso − fecha del commit.
 * Se usa la MEDIANA (como recomienda DORA) para que un commit muy antiguo no distorsione el resultado.
 */
function leadTime(despliegues) {
  const tiempos = [];
  for (const d of despliegues) {
    if (d.estado !== 'success' || !d.finalizado) continue;
    for (const c of d.commits || []) {
      const t = ms(d.finalizado) - ms(c.fecha);
      if (t >= 0) tiempos.push(t);
    }
  }
  const med = mediana(tiempos);
  return { commits: tiempos.length, medianaMs: med, promedioMs: promedio(tiempos), nivel: nivelLeadTime(med) };
}

function nivelLeadTime(medianaMs) {
  if (medianaMs === null) return 'Sin datos';
  if (medianaMs < DIA) return 'Élite';
  if (medianaMs < 7 * DIA) return 'Alto';
  if (medianaMs < 30 * DIA) return 'Medio';
  return 'Bajo';
}

/* ---------- Atribución de incidentes ---------- */

/** Asigna cada incidente al último despliegue exitoso anterior a su creación. */
function atribuirIncidentes(despliegues, incidentes) {
  const exitosos = despliegues
    .filter((d) => d.estado === 'success' && d.finalizado)
    .sort((a, b) => ms(a.finalizado) - ms(b.finalizado));
  const causantes = new Set();
  for (const inc of incidentes) {
    let culpable = null;
    for (const d of exitosos) {
      if (ms(d.finalizado) <= ms(inc.creado)) culpable = d;
    }
    if (culpable) causantes.add(culpable.id);
  }
  return causantes;
}

/* ---------- 3. Tasa de fallos en cambios ---------- */

/**
 * (despliegues fallidos + despliegues exitosos que causaron un incidente) / despliegues terminados.
 */
function tasaFallos(despliegues, incidentes = []) {
  const terminados = despliegues.filter((d) => d.estado !== 'pending');
  const fallidos = terminados.filter((d) => d.estado === 'failure').length;
  const conIncidente = atribuirIncidentes(terminados, incidentes).size;
  const fallos = fallidos + conIncidente;
  const tasa = terminados.length > 0 ? fallos / terminados.length : null;
  return {
    total: terminados.length, fallidos, conIncidente, fallos, tasa, nivel: nivelTasaFallos(tasa),
  };
}

function nivelTasaFallos(tasa) {
  if (tasa === null) return 'Sin datos';
  if (tasa <= 0.05) return 'Élite';
  if (tasa <= 0.10) return 'Alto';
  if (tasa <= 0.15) return 'Medio';
  return 'Bajo';
}

/* ---------- 4. Tiempo medio de restauración (MTTR) ---------- */

/**
 * Promedio de los tiempos de recuperación de dos tipos de falla:
 *   a) Despliegue fallido  -> hasta el siguiente despliegue exitoso.
 *   b) Incidente (issue)   -> desde que se abre hasta que se cierra.
 * Las fallas que aún no se resuelven se cuentan aparte (no tienen tiempo de recuperación todavía).
 */
function mttr(despliegues, incidentes = []) {
  const tiempos = [];
  let sinResolver = 0;

  const ordenados = despliegues
    .filter((d) => d.finalizado)
    .sort((a, b) => ms(a.finalizado) - ms(b.finalizado));

  ordenados.forEach((d, i) => {
    if (d.estado !== 'failure') return;
    const recuperacion = ordenados.slice(i + 1).find((x) => x.estado === 'success');
    if (recuperacion) tiempos.push(ms(recuperacion.finalizado) - ms(d.finalizado));
    else sinResolver += 1;
  });

  for (const inc of incidentes) {
    if (inc.cerrado) tiempos.push(ms(inc.cerrado) - ms(inc.creado));
    else sinResolver += 1;
  }

  const prom = promedio(tiempos);
  return {
    restauraciones: tiempos.length, sinResolver, promedioMs: prom, medianaMs: mediana(tiempos), nivel: nivelMttr(prom),
  };
}

function nivelMttr(promedioMs) {
  if (promedioMs === null) return 'Sin datos';
  if (promedioMs < HORA) return 'Élite';
  if (promedioMs < DIA) return 'Alto';
  if (promedioMs < 7 * DIA) return 'Medio';
  return 'Bajo';
}

/* ---------- Todo junto ---------- */

function calcularMetricas({ despliegues, incidentes = [], dias }) {
  return {
    frecuencia: frecuenciaDespliegue(despliegues, dias),
    leadTime: leadTime(despliegues),
    tasaFallos: tasaFallos(despliegues, incidentes),
    mttr: mttr(despliegues, incidentes),
  };
}

module.exports = {
  promedio, mediana, formatearDuracion, resultadoDespliegue,
  frecuenciaDespliegue, leadTime, tasaFallos, mttr, atribuirIncidentes, calcularMetricas,
  nivelFrecuencia, nivelLeadTime, nivelTasaFallos, nivelMttr,
};
