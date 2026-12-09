import { query } from '../../config/database';
import { Router } from 'express';
import * as ctrl from './ubicaciones.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ═══════════════ DEPARTAMENTOS ═══════════════ */

// Público: consulta de catálogo y formularios
router.get('/departamentos', ctrl.listarDepartamentos);
router.get('/departamentos/:id', ctrl.obtenerDepartamento);

// Superadmin: mantenimiento
router.post(
  '/departamentos',
  authenticate,
  requireRole('superadmin'),
  ctrl.crearDepartamento
);
router.patch(
  '/departamentos/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.actualizarDepartamento
);
router.delete(
  '/departamentos/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.eliminarDepartamento
);

/* ═══════════════ MUNICIPIOS ═══════════════ */

// Público: consulta con filtro opcional por departamento
router.get('/municipios', ctrl.listarMunicipios);
router.get('/municipios/:id', ctrl.obtenerMunicipio);

// Superadmin: mantenimiento
router.post(
  '/municipios',
  authenticate,
  requireRole('superadmin'),
  ctrl.crearMunicipio
);
router.patch(
  '/municipios/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.actualizarMunicipio
);
router.delete(
  '/municipios/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.eliminarMunicipio
);

router.get('/estadisticas',authenticate,requireRole('superadmin'),async (_req,res,next)=>{try{
const municipios=await query(`SELECT m.id_municipio,m.nombre,d.nombre AS departamento,SUM(r.cantidad_personas)::int AS viajeros,COUNT(DISTINCT s.id_salida)::int AS viajes FROM reservas r JOIN salidas_turisticas s ON s.id_salida=r.id_salida JOIN paquetes_turisticos p ON p.id_paquete=s.id_paquete JOIN municipios m ON m.id_municipio=p.id_municipio_destino JOIN departamentos d ON d.id_departamento=m.id_departamento WHERE r.estado='confirmada' AND s.estado='finalizada' GROUP BY m.id_municipio,m.nombre,d.nombre ORDER BY viajeros DESC`);
const actividades=await query(`SELECT a.id_actividad,a.nombre,SUM(r.cantidad_personas)::int AS viajeros,COUNT(DISTINCT s.id_salida)::int AS viajes FROM reservas r JOIN salidas_turisticas s ON s.id_salida=r.id_salida JOIN horarios_actividades h ON h.id_salida=s.id_salida JOIN paquete_actividades pa ON pa.id_paquete_actividad=h.id_paquete_actividad JOIN actividades a ON a.id_actividad=pa.id_actividad WHERE r.estado='confirmada' AND s.estado='finalizada' GROUP BY a.id_actividad,a.nombre ORDER BY viajeros DESC`);
res.json({municipios:municipios.rows,actividades:actividades.rows});}catch(e){next(e);}});
export default router;