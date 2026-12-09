import { query } from '../../config/database';
import { Router } from 'express';
import * as ctrl from './liquidaciones.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { uploadComprobante, runMulter } from '../../middlewares/upload.middleware';

const router = Router();
router.use(authenticate, requireRole('superadmin'));

router.post('/generar', ctrl.generar);
router.get('/', ctrl.listar);
router.get('/candidatas',async (_req,res,next)=>{try{const {rows}=await query(`SELECT s.id_salida,s.fecha_salida::text,p.nombre AS paquete_nombre,e.nombre_comercial AS empresa_nombre,SUM(pg.monto) AS monto_recaudado FROM salidas_turisticas s JOIN paquetes_turisticos p ON p.id_paquete=s.id_paquete JOIN empresas e ON e.id_empresa=p.id_empresa JOIN reservas r ON r.id_salida=s.id_salida JOIN pagos_reserva pg ON pg.id_reserva=r.id_reserva WHERE s.estado='finalizada' AND r.estado='confirmada' AND pg.tipo_pago='anticipo' AND pg.estado='verificado' AND NOT EXISTS(SELECT 1 FROM liquidaciones_empresas l WHERE l.id_salida=s.id_salida) GROUP BY s.id_salida,p.nombre,e.nombre_comercial ORDER BY s.fecha_salida DESC`);res.json(rows);}catch(e){next(e);}});
router.get('/:id', ctrl.detalle);
router.patch(
  '/:id/transferir',
  runMulter(uploadComprobante.single('comprobante')),
  ctrl.transferir
);

export default router;