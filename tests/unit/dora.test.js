const dora = require('../../scripts/dora/calculos');
const { generarReporte } = require('../../scripts/dora/reporte');

const H = 60 * 60 * 1000;
// Construye una fecha ISO a partir de "horas desde el 1 de diciembre de 2026"
const t = (horas) => new Date(Date.UTC(2026, 11, 1) + horas * H).toISOString();

// Escenario: 4 despliegues en 7 días, uno de ellos fallido, y un incidente
const despliegues = [
  { id: 1, sha: 'aaa1111', creado: t(0), finalizado: t(1), estado: 'success', commits: [{ sha: 'c1', fecha: t(-5) }] },
  { id: 2, sha: 'bbb2222', creado: t(24), finalizado: t(25), estado: 'failure', commits: [] },
  { id: 3, sha: 'ccc3333', creado: t(26), finalizado: t(27), estado: 'success', commits: [{ sha: 'c2', fecha: t(20) }, { sha: 'c3', fecha: t(24) }] },
  { id: 4, sha: 'ddd4444', creado: t(48), finalizado: t(49), estado: 'success', commits: [{ sha: 'c4', fecha: t(47) }] },
  { id: 5, sha: 'eee5555', creado: t(60), finalizado: null, estado: 'pending', commits: [] },
];
const incidentes = [
  { numero: 7, titulo: 'Catálogo no carga', creado: t(30), cerrado: t(34) }, // lo causó el despliegue 3
];

describe('estadística básica', () => {
  test('mediana y promedio', () => {
    expect(dora.mediana([5, 1, 3])).toBe(3);
    expect(dora.mediana([4, 1, 3, 2])).toBe(2.5);
    expect(dora.mediana([])).toBeNull();
    expect(dora.promedio([2, 4])).toBe(3);
  });

  test('formatearDuracion', () => {
    expect(dora.formatearDuracion(26 * H + 3 * 60000)).toBe('1 d 2 h 3 min');
    expect(dora.formatearDuracion(null)).toBe('Sin datos');
    expect(dora.formatearDuracion(10_000)).toBe('menos de 1 min');
  });
});

describe('resultadoDespliegue', () => {
  test('un despliegue exitoso que luego quedó "inactive" cuenta como exitoso', () => {
    const r = dora.resultadoDespliegue([
      { state: 'inactive', created_at: t(5) },
      { state: 'success', created_at: t(1) },
      { state: 'in_progress', created_at: t(0) },
    ]);
    expect(r).toEqual({ estado: 'success', finalizado: t(1) });
  });

  test('failure y error cuentan como fallo; sin estado final queda pendiente', () => {
    expect(dora.resultadoDespliegue([{ state: 'error', created_at: t(2) }]).estado).toBe('failure');
    expect(dora.resultadoDespliegue([{ state: 'queued', created_at: t(0) }]).estado).toBe('pending');
  });
});

describe('las 4 métricas DORA', () => {
  test('1. frecuencia de despliegue: solo cuenta los exitosos', () => {
    const f = dora.frecuenciaDespliegue(despliegues, 7);
    expect(f.total).toBe(3);
    expect(f.porSemana).toBeCloseTo(3, 5);
    expect(f.nivel).toBe('Alto');
  });

  test('2. lead time: mediana de (despliegue − commit)', () => {
    const lt = dora.leadTime(despliegues);
    // tiempos: c1 = 6 h, c2 = 7 h, c3 = 3 h, c4 = 2 h  -> mediana = 4.5 h
    expect(lt.commits).toBe(4);
    expect(lt.medianaMs).toBe(4.5 * H);
    expect(lt.nivel).toBe('Élite');
  });

  test('3. tasa de fallos: (fallidos + con incidente) / terminados', () => {
    const cfr = dora.tasaFallos(despliegues, incidentes);
    expect(cfr.total).toBe(4); // el pendiente no cuenta
    expect(cfr.fallidos).toBe(1);
    expect(cfr.conIncidente).toBe(1);
    expect(cfr.tasa).toBe(0.5);
    expect(cfr.nivel).toBe('Bajo');
  });

  test('4. MTTR: promedio de recuperación de despliegues fallidos e incidentes', () => {
    const m = dora.mttr(despliegues, incidentes);
    // despliegue 2 falla en t(25) y se recupera con el 3 en t(27) = 2 h ; incidente = 4 h
    expect(m.restauraciones).toBe(2);
    expect(m.promedioMs).toBe(3 * H);
    expect(m.nivel).toBe('Alto');
  });

  test('las fallas sin resolver se cuentan aparte', () => {
    const m = dora.mttr(
      [{ id: 9, estado: 'failure', finalizado: t(1), commits: [] }],
      [{ numero: 1, creado: t(0), cerrado: null }],
    );
    expect(m.sinResolver).toBe(2);
    expect(m.promedioMs).toBeNull();
    expect(m.nivel).toBe('Sin datos');
  });

  test('sin despliegues no hay división entre cero', () => {
    const r = dora.calcularMetricas({ despliegues: [], incidentes: [], dias: 30 });
    expect(r.frecuencia.total).toBe(0);
    expect(r.frecuencia.nivel).toBe('Bajo');
    expect(r.tasaFallos.tasa).toBeNull();
  });
});

describe('niveles DORA', () => {
  test('umbrales de cada métrica', () => {
    expect(dora.nivelFrecuencia(2)).toBe('Élite');
    expect(dora.nivelFrecuencia(1 / 20)).toBe('Medio');
    expect(dora.nivelLeadTime(3 * 24 * H)).toBe('Alto');
    expect(dora.nivelTasaFallos(0.05)).toBe('Élite');
    expect(dora.nivelTasaFallos(0.12)).toBe('Medio');
    expect(dora.nivelMttr(30 * 60000)).toBe('Élite');
    expect(dora.nivelMttr(10 * 24 * H)).toBe('Bajo');
  });
});

describe('informe Markdown', () => {
  test('incluye las 4 métricas, los despliegues y los incidentes', () => {
    const metricas = dora.calcularMetricas({ despliegues, incidentes, dias: 7 });
    const md = generarReporte({
      repo: 'usuaria/catalogo-node', entorno: 'production', etiqueta: 'incidente', dias: 7,
      desde: new Date(t(0)), hasta: new Date(t(168)), metricas, despliegues, incidentes,
    });
    expect(md).toContain('# Informe técnico de métricas DORA');
    expect(md).toContain('Frecuencia de despliegue');
    expect(md).toContain('Tiempo de entrega (Lead Time)');
    expect(md).toContain('Tasa de fallos en cambios');
    expect(md).toContain('MTTR');
    expect(md).toContain('50.0 %');
    expect(md).toContain('`ccc3333`');
    expect(md).toContain('#7');
  });
});
