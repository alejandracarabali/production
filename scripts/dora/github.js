/**
 * Cliente mínimo de la API REST de GitHub (usa fetch, incluido en Node 18+; no necesita dependencias).
 * Extrae del repositorio los datos que necesitan las métricas DORA.
 */
const { resultadoDespliegue } = require('./calculos');

const API = process.env.GITHUB_API_URL || 'https://api.github.com';

function crearCliente(token) {
  async function pedir(ruta) {
    const url = ruta.startsWith('http') ? ruta : `${API}${ruta}`;
    const respuesta = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'dora-metrics-catalogo',
      },
    });
    if (!respuesta.ok) {
      throw new Error(`GitHub API ${respuesta.status} en ${url}: ${await respuesta.text()}`);
    }
    return { datos: await respuesta.json(), enlaces: respuesta.headers.get('link') || '' };
  }

  /** Recorre todas las páginas (cabecera Link: rel="next"). Se detiene si `parar(elemento)` devuelve true. */
  async function paginar(ruta, parar = () => false) {
    const todos = [];
    let siguiente = ruta;
    while (siguiente) {
      const { datos, enlaces } = await pedir(siguiente);
      const lista = Array.isArray(datos) ? datos : [];
      for (const item of lista) {
        if (parar(item)) return todos;
        todos.push(item);
      }
      const coincidencia = enlaces.match(/<([^>]+)>;\s*rel="next"/);
      siguiente = coincidencia ? coincidencia[1] : null;
    }
    return todos;
  }

  return { pedir, paginar };
}

/**
 * Despliegues del entorno (por defecto "production") creados desde `desde`,
 * con su resultado final y los commits que llevó cada uno.
 */
async function obtenerDespliegues(cliente, repo, entorno, desde) {
  // La API devuelve los despliegues del más nuevo al más antiguo
  const crudos = await cliente.paginar(
    `/repos/${repo}/deployments?environment=${encodeURIComponent(entorno)}&per_page=100`,
    (d) => new Date(d.created_at) < desde,
  );

  const despliegues = [];
  for (const d of crudos) {
    const estados = await cliente.paginar(`/repos/${repo}/deployments/${d.id}/statuses?per_page=100`);
    const { estado, finalizado } = resultadoDespliegue(estados);
    despliegues.push({ id: d.id, sha: d.sha, creado: d.created_at, finalizado, estado, commits: [] });
  }

  // Commits de cada despliegue exitoso = commits entre el exitoso anterior y este
  const exitosos = despliegues
    .filter((d) => d.estado === 'success')
    .sort((a, b) => new Date(a.finalizado) - new Date(b.finalizado));

  for (let i = 0; i < exitosos.length; i += 1) {
    const actual = exitosos[i];
    const anterior = exitosos[i - 1];
    if (anterior && anterior.sha !== actual.sha) {
      const { datos } = await cliente.pedir(`/repos/${repo}/compare/${anterior.sha}...${actual.sha}`);
      actual.commits = (datos.commits || []).map((c) => ({ sha: c.sha, fecha: c.commit.author.date }));
    } else if (!anterior) {
      // Primer despliegue del periodo: solo se conoce con certeza el commit desplegado
      const { datos } = await cliente.pedir(`/repos/${repo}/commits/${actual.sha}`);
      actual.commits = [{ sha: datos.sha, fecha: datos.commit.author.date }];
    }
  }

  return despliegues;
}

/** Issues con la etiqueta de incidente abiertas desde `desde` (se excluyen los pull requests). */
async function obtenerIncidentes(cliente, repo, etiqueta, desde) {
  const issues = await cliente.paginar(
    `/repos/${repo}/issues?labels=${encodeURIComponent(etiqueta)}&state=all&since=${desde.toISOString()}&per_page=100`,
  );
  return issues
    .filter((i) => !i.pull_request && new Date(i.created_at) >= desde)
    .map((i) => ({ numero: i.number, titulo: i.title, url: i.html_url, creado: i.created_at, cerrado: i.closed_at }));
}

module.exports = { crearCliente, obtenerDespliegues, obtenerIncidentes };
