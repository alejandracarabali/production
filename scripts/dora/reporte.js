/**
 * Genera el informe técnico de métricas DORA en Markdown.
 */
const { formatearDuracion } = require('./calculos');

const ICONO = { 'Élite': '🟢', Alto: '🔵', Medio: '🟡', Bajo: '🔴', 'Sin datos': '⚪' };
const nivel = (n) => `${ICONO[n] || ''} ${n}`;
const pct = (v) => (v === null ? 'Sin datos' : `${(v * 100).toFixed(1)} %`);
const fechaCorta = (iso) => (iso ? iso.replace('T', ' ').slice(0, 16) + ' UTC' : '—');

function generarReporte({ repo, entorno, etiqueta, dias, desde, hasta, metricas, despliegues, incidentes }) {
  const { frecuencia: f, leadTime: lt, tasaFallos: cfr, mttr } = metricas;

  const filasDespliegues = [...despliegues]
    .sort((a, b) => new Date(b.creado) - new Date(a.creado))
    .slice(0, 20)
    .map((d) => `| \`${d.sha.slice(0, 7)}\` | ${fechaCorta(d.creado)} | ${fechaCorta(d.finalizado)} | ${d.estado === 'success' ? '✅ Exitoso' : d.estado === 'failure' ? '❌ Fallido' : '⏳ Pendiente'} | ${d.commits.length} |`);

  const filasIncidentes = incidentes.map((i) =>
    `| [#${i.numero}](${i.url || '#'}) ${i.titulo} | ${fechaCorta(i.creado)} | ${i.cerrado ? fechaCorta(i.cerrado) : 'Abierto'} | ${i.cerrado ? formatearDuracion(new Date(i.cerrado) - new Date(i.creado)) : '—'} |`);

  return `# Informe técnico de métricas DORA

**Repositorio:** \`${repo}\`
**Entorno analizado:** \`${entorno}\`
**Periodo:** últimos ${dias} días (${desde.toISOString().slice(0, 10)} → ${hasta.toISOString().slice(0, 10)})
**Generado:** ${fechaCorta(hasta.toISOString())} por GitHub Actions

## Resumen

| Métrica | Valor | Nivel DORA |
|---|---|---|
| Frecuencia de despliegue | ${f.total} despliegues exitosos (${f.porSemana.toFixed(2)} por semana) | ${nivel(f.nivel)} |
| Tiempo de entrega (Lead Time) | Mediana: ${formatearDuracion(lt.medianaMs)} | ${nivel(lt.nivel)} |
| Tasa de fallos en cambios | ${pct(cfr.tasa)} (${cfr.fallos} de ${cfr.total}) | ${nivel(cfr.nivel)} |
| Tiempo medio de restauración (MTTR) | ${formatearDuracion(mttr.promedioMs)} | ${nivel(mttr.nivel)} |

## Detalle por métrica

### 1. Frecuencia de despliegue
- Despliegues exitosos a \`${entorno}\`: **${f.total}** en ${dias} días.
- Promedio: **${f.porDia.toFixed(2)} por día** · **${f.porSemana.toFixed(2)} por semana**.
- Fuente: API de *Deployments* de GitHub (los crea el job \`deploy\` del workflow *CD - Despliegue* al usar \`environment: ${entorno}\`).

### 2. Tiempo de entrega de cambios (Lead Time)
- Commits que llegaron a producción: **${lt.commits}**.
- Mediana: **${formatearDuracion(lt.medianaMs)}** · Promedio: ${formatearDuracion(lt.promedioMs)}.
- Cálculo: hora del despliegue exitoso − fecha del commit, para cada commit incluido (API *compare* entre despliegues).

### 3. Tasa de fallos en cambios
- Despliegues terminados: **${cfr.total}**.
- Despliegues fallidos: **${cfr.fallidos}** · Despliegues exitosos que causaron un incidente: **${cfr.conIncidente}**.
- Tasa: **${pct(cfr.tasa)}** = (fallidos + con incidente) / terminados.

### 4. Tiempo medio de restauración (MTTR)
- Fallas resueltas: **${mttr.restauraciones}** · Sin resolver todavía: **${mttr.sinResolver}**.
- Promedio: **${formatearDuracion(mttr.promedioMs)}** · Mediana: ${formatearDuracion(mttr.medianaMs)}.
- Cálculo: despliegue fallido → siguiente despliegue exitoso, e issue con etiqueta \`${etiqueta}\` → cierre de la issue.

## Últimos despliegues

| Commit | Creado | Finalizado | Resultado | Commits incluidos |
|---|---|---|---|---|
${filasDespliegues.join('\n') || '| — | — | — | Sin despliegues en el periodo | — |'}

## Incidentes (issues con etiqueta \`${etiqueta}\`)

| Incidente | Abierto | Cerrado | Tiempo de restauración |
|---|---|---|---|
${filasIncidentes.join('\n') || '| Sin incidentes en el periodo | — | — | — |'}

## Niveles de referencia

| Nivel | Frecuencia | Lead Time | Tasa de fallos | MTTR |
|---|---|---|---|---|
| 🟢 Élite | 1 o más por día | menos de 1 día | hasta 5 % | menos de 1 hora |
| 🔵 Alto | 1 o más por semana | menos de 1 semana | hasta 10 % | menos de 1 día |
| 🟡 Medio | 1 o más por mes | menos de 1 mes | hasta 15 % | menos de 1 semana |
| 🔴 Bajo | menos de 1 por mes | 1 mes o más | más de 15 % | 1 semana o más |

> Umbrales simplificados a partir de los informes *Accelerate State of DevOps* de DORA.
`;
}

module.exports = { generarReporte };
