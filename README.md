# PromoCatálogo · Taller de métricas DORA

Catálogo de productos en promoción hecho con **Node.js + Express + MySQL** (arquitectura MVC).
Es la migración del proyecto `catalogo_mvc` (PHP) y sirve de base para el taller:

| Tarea | Qué se entrega | Dónde está |
|---|---|---|
| 1 | Sistema de catálogo en Node.js + MySQL | `src/`, `public/`, `sql/` |
| 2 | Informe automático de las 4 métricas DORA con GitHub Actions | `.github/workflows/`, `scripts/dora/` |
| 3 | Investigación de Jest/Mocha, ESLint y Docker + implementación de **Jest** | `tests/`, `jest.config.js` |

---

## Tarea 1 · Sistema de catálogo (Node.js + MySQL)

### Tecnologías

| Tecnología | Para qué se usa |
|---|---|
| **Node.js 20+** | Entorno de ejecución de JavaScript en el servidor |
| **Express 5** | Servidor web y rutas (equivale al `Router` + `index.php?r=` del PHP) |
| **EJS** | Plantillas HTML (vistas) |
| **mysql2** | Conexión a MySQL con consultas preparadas (`?`) |
| **express-session** | Sesión del usuario (login) |
| **bcryptjs** | Cifrado de contraseñas |
| **dotenv** | Configuración desde el archivo `.env` |
| Bootstrap 5 (CDN) | Estilos y componentes del front-end |

### Cómo ejecutarlo

Requisitos: Node.js 20 o superior y MySQL (el de XAMPP sirve).

```bash
# 1. Instalar dependencias (crea package-lock.json: súbelo al repositorio)
npm install

# 2. Crear el archivo de configuración y ajustar usuario/contraseña de MySQL si hace falta
cp .env.example .env          # en Windows: copy .env.example .env

# 3. Crear la base de datos con datos de prueba (⚠️ recrea las tablas)
npm run db:init               # o importar sql/database.sql en phpMyAdmin

# 4. Arrancar la aplicación
npm run dev                   # se reinicia sola al guardar cambios
#   o: npm start
```

Abrir <http://localhost:3000>

**Credenciales de prueba** (aparecen en el login mientras `MODO_DEMO=true`):

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@catalogo.com` | `Admin123*` |
| Usuario | `usuario@catalogo.com` | `Usuario123*` |

### Estructura del proyecto

```
catalogo-node/
├── src/
│   ├── server.js                 ← Punto de entrada: arranca el servidor
│   ├── app.js                    ← Configura Express (sesión, estáticos, rutas, errores)
│   ├── config/
│   │   ├── config.js             ← Configuración (.env) y cuentas demo
│   │   └── db.js                 ← Pool de conexiones MySQL
│   ├── core/
│   │   ├── helpers.js            ← url(), asset(), precio(), fecha(), iconoProducto()...
│   │   ├── sesion.js             ← Login, mensajes flash, datos "old", token CSRF
│   │   └── vista.js              ← render(): vista + layout
│   ├── middlewares/acceso.js     ← requiereLogin, requiereAdmin, soloInvitados, verificarCsrf
│   ├── models/                   ← usuario.js, producto.js, ubicacion.js (Modelo)
│   ├── controllers/              ← home, auth, catalogo, admin (Controlador)
│   ├── routes/index.js           ← Tabla de rutas
│   └── views/                    ← Plantillas EJS (Vista): layouts, partials, auth, catalogo, admin, errors
├── public/                       ← css/app.css y js/ del navegador (los mismos del proyecto PHP)
├── sql/database.sql              ← Esquema y datos de prueba
├── scripts/
│   ├── init-db.js                ← npm run db:init
│   └── dora/                     ← Cálculo e informe de métricas DORA (Tarea 2)
├── tests/                        ← Pruebas con Jest (Tarea 3)
│   ├── unit/
│   └── integration/
├── .github/workflows/            ← ci.yml, cd.yml, dora.yml (Tareas 2 y 3)
├── jest.config.js
├── .env.example
└── package.json
```

### Esquema de la base de datos (`catalogo_db`)

```mermaid
erDiagram
    usuarios {
        INT id PK
        VARCHAR numero_documento UK
        VARCHAR nombre
        VARCHAR apellidos
        VARCHAR correo UK
        VARCHAR ciudad
        ENUM pais "Colombia | España"
        VARCHAR password "hash bcrypt"
        ENUM rol "admin | usuario"
        TIMESTAMP fecha_registro
    }
    productos {
        INT id PK
        VARCHAR nombre
        TEXT descripcion
        DECIMAL precio_original
        DECIMAL precio_promocion
        VARCHAR imagen
        VARCHAR categoria
        DATE fecha_inicio
        DATE fecha_fin
        TINYINT activo "1 visible, 0 oculto"
    }
```

Son dos tablas independientes. El SQL completo está en `sql/database.sql`. El único cambio frente a la versión PHP
es el prefijo de los hash de contraseña (`$2y$` → `$2b$`): es el mismo algoritmo bcrypt, con el prefijo que usa Node.

### Rutas

| Método | Ruta | Controlador | Acceso |
|---|---|---|---|
| GET | `/` | `homeController.index` | Invitados |
| GET / POST | `/login` | `authController.mostrarLogin` / `login` | Invitados |
| GET / POST | `/registro` | `authController.mostrarRegistro` / `registro` | Invitados |
| POST | `/logout` | `authController.logout` | Autenticados |
| GET | `/catalogo` | `catalogoController.index` | Autenticados |
| GET | `/admin` | `adminController.index` | Solo admin |
| POST | `/admin/producto` | `adminController.cambiarEstadoProducto` | Solo admin |
| GET | `/health` | Responde `{"estado":"ok"}` | Público (lo usa el despliegue) |

### Componentes principales

- **Modelo** (`src/models/`): todas las consultas a MySQL y las reglas de negocio.
  `producto.enriquecer()` calcula descuento, ahorro y días restantes; `usuario.validarRegistro()` valida el
  formulario (ciudad → país automático, Cédula para Colombia, DNI/NIE para España, correo y documento únicos).
- **Controlador** (`src/controllers/`): recibe la petición, llama al modelo y elige la vista.
  Usa el patrón **PRG** (Post → Redirect → Get): tras un POST siempre redirige y los errores viajan en la sesión.
- **Vista** (`src/views/`): plantillas EJS. `<%= %>` escapa el HTML (evita XSS), `<%- %>` inserta HTML ya seguro.
- **Middlewares** (`src/middlewares/acceso.js`): filtros que se ejecutan antes del controlador (login, rol admin, CSRF).

**Seguridad incluida:** contraseñas con bcrypt, consultas preparadas, token CSRF en todos los formularios,
regeneración del id de sesión al iniciar sesión, cookie `httpOnly` + `sameSite`, escape de salida en EJS y
mensajes de login genéricos.

---

## Tarea 2 · Reporte de métricas DORA con GitHub Actions

> Nota: la guía actual de DORA ya habla de cinco métricas (pasó de las "cuatro claves" originales a cinco).
> Este taller implementa las cuatro que pide el enunciado.

### Los tres workflows

```mermaid
flowchart LR
    PR[Pull request / push a rama] --> CI[ci.yml<br/>Pruebas Jest]
    PUSH[Push a main] --> CD[cd.yml<br/>Pruebas → Deploy a production]
    CD -->|crea un Deployment<br/>success o failure| GH[(Datos del repositorio<br/>en GitHub)]
    ISSUE[Issue con etiqueta<br/>incidente] --> GH
    CD -->|workflow_run| DORA[dora.yml<br/>Informe DORA]
    ISSUE -->|issues: closed| DORA
    CRON[Cada lunes] --> DORA
    GH -->|API REST| DORA
    DORA --> OUT[Resumen del job +<br/>artefacto informe-dora]
```

| Workflow | Eventos de GitHub que lo disparan | Qué hace |
|---|---|---|
| `ci.yml` (CI) | `pull_request` a main/master, `push` a otras ramas | Instala dependencias y corre Jest con cobertura |
| `cd.yml` (CD - Despliegue) | `push` a main/master, `workflow_dispatch` | Corre Jest; si pasa, el job `deploy` (con `environment: production`) despliega y hace un *smoke test* a `/health` |
| `dora.yml` (Reporte DORA) | `workflow_run` (al terminar el CD), `issues: closed`, `schedule` (lunes 8:00 Colombia), `workflow_dispatch` | Lee los datos del repositorio con la API REST, calcula las 4 métricas y publica el informe |

**¿Por qué `environment: production`?** Cuando un job usa un *environment*, GitHub crea automáticamente un registro de
**Deployment** con sus estados (`in_progress` → `success` o `failure`). Así cada despliegue queda guardado en el propio
repositorio con su commit (`sha`) y su hora, que es justo lo que DORA necesita medir.

### De dónde salen los datos

| Dato | Endpoint de la API de GitHub |
|---|---|
| Despliegues a producción | `GET /repos/{repo}/deployments?environment=production` |
| Resultado y hora de cada despliegue | `GET /repos/{repo}/deployments/{id}/statuses` |
| Commits incluidos en cada despliegue | `GET /repos/{repo}/compare/{sha_anterior}...{sha_actual}` |
| Incidentes en producción | `GET /repos/{repo}/issues?labels=incidente&state=all` |

El script `scripts/dora/index.js` usa el `GITHUB_TOKEN` que Actions crea en cada ejecución (con permisos solo de lectura)
y solo módulos de Node (no necesita `npm install`).

### Cómo se calcula cada métrica

| Métrica | Fórmula | Archivo / función |
|---|---|---|
| **Frecuencia de despliegue** | despliegues exitosos a `production` ÷ días del periodo (por defecto 30) | `calculos.frecuenciaDespliegue` |
| **Tiempo de entrega (Lead Time)** | para cada commit desplegado: hora del despliegue exitoso − fecha del commit. Se informa la **mediana** | `calculos.leadTime` |
| **Tasa de fallos en cambios** | (despliegues fallidos + despliegues exitosos que causaron un incidente) ÷ despliegues terminados | `calculos.tasaFallos` |
| **Tiempo medio de restauración (MTTR)** | promedio de: (a) despliegue fallido → siguiente despliegue exitoso, y (b) apertura → cierre de cada issue `incidente` | `calculos.mttr` |

Detalles importantes:

- Un despliegue **fallido** es el que termina en `failure`/`error` (por ejemplo, el smoke test no responde).
  Si fallan las pruebas, el job `deploy` no se ejecuta: el cambio nunca llegó a producción y no cuenta como despliegue.
- GitHub marca como `inactive` un despliegue exitoso cuando llega otro más nuevo; el script lo sigue contando como exitoso.
- Un incidente se atribuye al **último despliegue exitoso anterior** a la apertura de la issue.
- Los despliegues en curso (`pending`) y las fallas sin resolver no entran en los promedios; el informe los cuenta aparte.
- Cada métrica se clasifica en Élite / Alto / Medio / Bajo con umbrales simplificados de los informes *Accelerate State of DevOps*
  (tabla al final del informe).

### Ponerlo en marcha

1. Sube el proyecto a tu repositorio de GitHub (rama `main`), incluido `package-lock.json`.
   Este proyecto reemplaza al `ci.yml` del proyecto PHP.
2. En **Issues → Labels** crea la etiqueta `incidente`.
3. Haz algunos cambios y `push` a `main` para tener despliegues. En **Settings → Environments** aparecerá `production`
   y en la portada del repositorio la sección *Deployments*.
4. Para tener datos de fallo y restauración (evidencia de CFR y MTTR):
   - Rompe a propósito `/health` (por ejemplo, cambia la ruta en `src/routes/index.js`), haz push → el despliegue falla.
     Corrígelo y haz push → el despliegue vuelve a ser exitoso (esa diferencia de tiempo es un MTTR).
   - Abre una issue con la etiqueta `incidente` (ej.: "El catálogo no muestra precios") y ciérrala cuando lo arregles.
5. Ve a **Actions → Reporte DORA → Run workflow** (o espera a que se ejecute solo tras cada despliegue).
6. Resultado: el informe aparece en el **resumen del job** y se descarga como artefacto **`informe-dora`**
   (`dora-report.md` y `dora-metrics.json`).

> `workflow_run` y `schedule` solo funcionan cuando `dora.yml` ya está en la rama principal.

Para probarlo en tu computador (necesitas un token personal de GitHub con permiso de lectura):

```bash
GITHUB_TOKEN=ghp_xxx GITHUB_REPOSITORY=tu-usuario/tu-repo npm run dora
```

---

## Tarea 3 · Investigación e implementación de herramientas

### Jest / Mocha (pruebas automatizadas)

**Para qué sirven:** ejecutar pruebas automáticas que comprueban que el código hace lo esperado, para detectar errores
antes de que lleguen a producción. Son la base de la integración continua y bajan la *tasa de fallos en cambios*.

| | **Jest** | **Mocha** |
|---|---|---|
| Qué es | *Framework* de pruebas "todo en uno" creado por Meta | Ejecutor de pruebas flexible y minimalista |
| Aserciones | Incluidas (`expect(x).toBe(y)`) | Se agrega una librería aparte (Chai, `assert` de Node) |
| *Mocks* | Incluidos (`jest.fn()`, `jest.mock()`) | Se agrega una librería aparte (Sinon) |
| Cobertura | Incluida (`--coverage`) | Se agrega una herramienta aparte (nyc / c8) |
| Uso típico | `npx jest` | `npx mocha` |

### ESLint (calidad de código)

**Para qué sirve:** analiza el código **sin ejecutarlo** (análisis estático) y avisa de errores probables y malas
prácticas: variables sin usar, variables no definidas, `==` en lugar de `===`, estilo inconsistente…
**Cómo se usa:** `npm init @eslint/config@latest` crea `eslint.config.js` con las reglas; luego `npx eslint .` revisa el
proyecto y `npx eslint . --fix` corrige lo que se puede corregir solo. En CI se agrega como un paso antes de las pruebas.

### Docker (contenedores)

**Para qué sirve:** empaqueta la aplicación con todo lo que necesita (Node, dependencias, configuración) en una
**imagen**, que se ejecuta igual en cualquier máquina como **contenedor**. Evita el "en mi PC sí funciona".
**Cómo se usa:** un `Dockerfile` describe cómo construir la imagen (`docker build -t catalogo .`) y `docker run` la
ejecuta. Con `docker compose` se levantan varios servicios juntos (por ejemplo, la app + MySQL) con `docker compose up`.

### Implementación elegida: Jest

Se eligió **Jest** porque, además de verificar el catálogo, se conecta con la Tarea 2: si una prueba falla, el workflow
de CD no despliega, lo que protege la tasa de fallos en cambios.

**Configuración**

- `package.json`: dependencias de desarrollo `jest`, `supertest` (peticiones HTTP a la app sin abrir un puerto) y
  `jest-junit` (reporte XML para CI), y los scripts:

  | Comando | Qué hace |
  |---|---|
  | `npm test` | Ejecuta todas las pruebas |
  | `npm run test:coverage` | Pruebas + reporte de cobertura (`coverage/index.html`) |
  | `npm run test:ci` | Lo que usa GitHub Actions: cobertura + `junit.xml` |

- `jest.config.js`: entorno `node`, busca `tests/**/*.test.js` y define qué archivos cuentan para la cobertura.
- `src/app.js` exporta la app sin llamar a `listen()`, para que Supertest la pruebe en memoria.
- En las pruebas de integración MySQL se reemplaza por una base de datos falsa con `jest.mock()`, así las pruebas
  no necesitan un servidor MySQL ni en tu PC ni en GitHub Actions.

**Pruebas incluidas** (6 archivos, 45 pruebas)

| Archivo | Tipo | Qué comprueba |
|---|---|---|
| `tests/unit/helpers.test.js` | Unitaria | URLs, formato de precio y fecha, iconos, JSON seguro |
| `tests/unit/ubicacion.test.js` | Unitaria | Búsqueda de ciudades sin tildes, Cartagena en dos países |
| `tests/unit/usuario.test.js` | Unitaria | Limpieza y validación del registro (Cédula, DNI, duplicados, contraseña) |
| `tests/unit/producto.test.js` | Unitaria | Descuento, ahorro, días restantes y vigencia |
| `tests/unit/dora.test.js` | Unitaria | Las 4 métricas DORA y el informe Markdown con datos de ejemplo |
| `tests/integration/rutas.test.js` | Integración | Rutas públicas, 404, CSRF, login, permisos de usuario y admin |

Ejemplo de prueba (de `tests/unit/producto.test.js`):

```js
test('calcula descuento, ahorro y días restantes', () => {
  const p = Producto.enriquecer(base, '2026-12-05');
  expect(p.descuento).toBe(25);
  expect(p.ahorro).toBeCloseTo(300.01, 2);
  expect(p.dias_restantes).toBe(10);
  expect(p.vigente).toBe(true);
});
```

**Resultado esperado** de `npm test`:

```
PASS  tests/unit/dora.test.js
PASS  tests/unit/helpers.test.js
PASS  tests/unit/producto.test.js
PASS  tests/unit/ubicacion.test.js
PASS  tests/unit/usuario.test.js
PASS  tests/integration/rutas.test.js

Test Suites: 6 passed, 6 total
Tests:       45 passed, 45 total
```

(El orden de los archivos puede variar.) Para ver una prueba fallar, cambia por ejemplo `toBe(25)` por `toBe(30)` y
vuelve a ejecutar `npm test`: Jest muestra el valor esperado y el recibido.

---

## Evidencias para el informe del taller

1. **Tarea 1:** capturas del login, el catálogo y el panel admin en `http://localhost:3000`, y de las tablas en phpMyAdmin.
2. **Tarea 2:** captura de la pestaña **Actions** con los tres workflows, de la sección **Deployments** del repositorio,
   del **resumen del job "Reporte DORA"** y del archivo `dora-report.md` del artefacto `informe-dora`.
3. **Tarea 3:** captura de `npm test` y `npm run test:coverage` en la terminal, de `coverage/index.html` en el navegador
   y del artefacto `evidencias-jest` en Actions. Opcional: una ejecución con una prueba rota (CI en rojo) y luego corregida.

## Referencias

- DORA, métricas de entrega de software: <https://dora.dev/guides/dora-metrics-four-keys/>
- GitHub REST API, Deployments: <https://docs.github.com/rest/deployments/deployments>
- GitHub Actions, eventos que disparan workflows: <https://docs.github.com/actions/using-workflows/events-that-trigger-workflows>
- Jest: <https://jestjs.io/> · Mocha: <https://mochajs.org/> · ESLint: <https://eslint.org/> · Docker: <https://docs.docker.com/>
