import { uploadImagen, runMulter } from '../../middlewares/upload.middleware';
import { Router } from 'express';
import * as ctrl from './empresas.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ─────────── Consulta pública ─────────── */
// Solo empresas verificadas y activas deberían ser visibles en el catálogo.
// El frontend filtra por `verificadas=true&estado=activa`.
router.get('/', ctrl.listar);
router.get('/:id', ctrl.obtener);

/* ─────────── Creación (superadmin) ─────────── */
router.post('/imagen', authenticate, requireRole('superadmin','empresa'), runMulter(uploadImagen.single('imagen')), (req,res)=>{if(!req.file){res.status(400).json({error:'Selecciona una imagen'});return;}res.status(201).json({valor:'/uploads/paquetes/'+req.file.filename});});
router.post('/', authenticate, requireRole('superadmin'), ctrl.crear);

/* ─────────── Edición (superadmin o empresa dueña) ─────────── */
router.patch(
  '/:id',
  authenticate,
  requireRole('superadmin', 'empresa'),
  ctrl.actualizar
);

/* ─────────── Verificación (superadmin) ─────────── */
router.patch(
  '/:id/verificar',
  authenticate,
  requireRole('superadmin'),
  ctrl.verificar
);

/* ─────────── Suspensión / reactivación (superadmin) ─────────── */
router.patch(
  '/:id/estado',
  authenticate,
  requireRole('superadmin'),
  ctrl.cambiarEstado
);

export default router;