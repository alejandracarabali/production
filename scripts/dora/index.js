/**
 * Genera el informe DORA del repositorio.
 *
 * Variables de entorno (en GitHub Actions las primeras dos ya existen):
 *   GITHUB_TOKEN        Token con permisos de lectura (deployments, issues, contents)
 *   GITHUB_REPOSITORY   "usuario/repositorio"
 *   DORA_DIAS           Días hacia atrás a analizar (por defecto 30)
 *   DORA_ENTORNO        Entorno de despliegue (por defecto "production")
 *   DORA_ETIQUETA       Etiqueta de las issues de incidente (por defecto "incidente")
 *   GITHUB_STEP_SUMMARY (lo pone Actions) Archivo donde se publica el resumen del job
 *
 * Uso local:  GITHUB_TOKEN=ghp_xxx GITHUB_REPOSITORY=usuario/repo npm run dora
 */
const fs = require('fs');
const path = require('path');
const { crearCliente, obtenerDespliegues, obtenerIncidentes } = require('./github');
const { calcularMetricas } = require('./calculos');
const { generarReporte } = require('./reporte');

async function main() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!token || !repo) {
    throw new Error('Faltan GITHUB_TOKEN y/o GITHUB_REPOSITORY.');
  }

  const dias = Number(process.env.DORA_DIAS) || 30;
  const entorno = process.env.DORA_ENTORNO || 'production';
  const etiqueta = process.env.DORA_ETIQUETA || 'incidente';
  const hasta = new Date();
  const desde = new Date(hasta.getTime() - dias * 24 * 60 * 60 * 1000);

  const cliente = crearCliente(token);
  console.log(`Leyendo despliegues de "${entorno}" e incidentes "${etiqueta}" en ${repo} (últimos ${dias} días)…`);

  const [despliegues, incidentes] = await Promise.all([
    obtenerDespliegues(cliente, repo, entorno, desde),
    obtenerIncidentes(cliente, repo, etiqueta, desde),
  ]);

  const metricas = calcularMetricas({ despliegues, incidentes, dias });
  const markdown = generarReporte({ repo, entorno, etiqueta, dias, desde, hasta, metricas, despliegues, incidentes });

  const carpeta = path.join(process.cwd(), 'reports');
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'dora-report.md'), markdown);
  fs.writeFileSync(
    path.join(carpeta, 'dora-metrics.json'),
    JSON.stringify({ repo, entorno, dias, desde, hasta, metricas, despliegues, incidentes }, null, 2),
  );

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  }
  console.log(markdown);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
