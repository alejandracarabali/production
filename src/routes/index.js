/**
 * Tabla de rutas (equivale al Router + index.php?r=... del proyecto PHP).
 */
const { Router } = require('express');
const { requiereLogin, requiereAdmin, soloInvitados, verificarCsrf } = require('../middlewares/acceso');
const home = require('../controllers/homeController');
const auth = require('../controllers/authController');
const catalogo = require('../controllers/catalogoController');
const admin = require('../controllers/adminController');

const router = Router();

// Ruta de salud: la usa el workflow de despliegue (smoke test) y sirve para monitoreo
router.get('/health', (req, res) => res.json({ estado: 'ok' }));

router.get('/', soloInvitados, home.index);

router.get('/login', soloInvitados, auth.mostrarLogin);
router.post('/login', soloInvitados, verificarCsrf('login'), auth.login);

router.get('/registro', soloInvitados, auth.mostrarRegistro);
router.post('/registro', soloInvitados, verificarCsrf('registro'), auth.registro);

router.post('/logout', auth.logout);

router.get('/catalogo', requiereLogin, catalogo.index);

router.get('/admin', requiereAdmin, admin.index);
router.post('/admin/producto', requiereAdmin, verificarCsrf('admin'), admin.cambiarEstadoProducto);

module.exports = router;
