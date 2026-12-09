import { query } from '../../config/database';
import { Router } from 'express';
import * as ctrl from './liquidaciones.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { uploadComprobante, uploadImagen, runMulter } from '../../middlewares/upload.middleware';

import { AppError } from '../../utils/app-error';
const router = Router();
router.get('/empresa/salida/:id',authenticate,requireRole('empresa','superadmin'),async(req,res,next)=>{try{
const {rows}=await query(`SELECT s.id_salida,s.estado,s.fecha_salida,p.nombre AS paquete_nombre,s.qr_liquidacion,
(SELECT COUNT(*)::int FROM reservas r WHERE r.id_salida=s.id_salida AND r.estado='confirmada') AS reservas_confirmadas,
(SELECT COALESCE(SUM(pg.monto),0) FROM pagos_reserva pg JOIN reservas r ON r.id_reserva=pg.id_reserva WHERE r.id_salida=s.id_salida AND r.estado='confirmada' AND pg.tipo_pago='anticipo' AND pg.estado='verificado') AS recaudado,
l.id_liquidacion,l.estado AS estado_liquidacion,l.monto_empresa,l.monto_comision,l.monto_recaudado,l.comprobante_transferencia,l.fecha_transferencia
FROM salidas_turisticas s JOIN paquetes_turisticos p ON p.id_paquete=s.id_paquete LEFT JOIN liquidaciones_empresas l ON l.id_salida=s.id_salida
WHERE s.id_salida=$1 AND ($2::boolean OR p.id_empresa=$3)`,[Number(req.params.id),req.user!.rol==='superadmin',req.user!.id_empresa]);
if(!rows[0])throw new AppError('Salida no encontrada',404);res.json(rows[0]);}catch(e){next(e)}});
router.patch('/empresa/salida/:id/qr',authenticate,requireRole('empresa'),runMulter(uploadImagen.single('imagen')),async(req,res,next)=>{try{
if(!req.file)throw new AppError('Adjunta tu QR bancario',400);
const {rows}=await query(`UPDATE salidas_turisticas s SET qr_liquidacion=$3 FROM paquetes_turisticos p WHERE s.id_paquete=p.id_paquete AND s.id_salida=$1 AND p.id_empresa=$2 AND s.estado='finalizada' AND NOT EXISTS(SELECT 1 FROM liquidaciones_empresas l WHERE l.id_salida=s.id_salida) RETURNING s.id_salida,s.qr_liquidacion`,[Number(req.params.id),req.user!.id_empresa,'/uploads/paquetes/'+req.file.filename]);
if(!rows[0])throw new AppError('No se puede modificar el QR de esta salida',409);res.json(rows[0]);}catch(e){next(e)}});

router.get('/empresa/resumen',authenticate,requireRole('empresa'),async(req,res,next)=>{try{
const {rows}=await query(`SELECT s.id_salida,s.id_paquete,s.fecha_salida::text,s.estado,p.nombre AS paquete_nombre,s.qr_liquidacion,
(SELECT COUNT(*)::int FROM reservas r WHERE r.id_salida=s.id_salida AND r.estado='confirmada') AS reservas_confirmadas,
(SELECT COALESCE(SUM(pg.monto),0) FROM pagos_reserva pg JOIN reservas r ON r.id_reserva=pg.id_reserva WHERE r.id_salida=s.id_salida AND r.estado='confirmada' AND pg.tipo_pago='anticipo' AND pg.estado='verificado') AS recaudado,
l.estado AS estado_liquidacion,l.monto_empresa,l.fecha_transferencia,l.comprobante_transferencia
FROM salidas_turisticas s JOIN paquetes_turisticos p ON p.id_paquete=s.id_paquete LEFT JOIN liquidaciones_empresas l ON l.id_salida=s.id_salida WHERE p.id_empresa=$1 ORDER BY s.fecha_salida DESC`,[req.user!.id_empresa]);res.json(rows);}catch(e){next(e)}});
router.use(authenticate, requireRole('superadmin'));
router.get('/pendientes',async(_req,res,next)=>{try{const {rows}=await query(`SELECT COUNT(*)::int AS total FROM salidas_turisticas s WHERE s.estado='finalizada' AND (EXISTS(SELECT 1 FROM liquidaciones_empresas l WHERE l.id_salida=s.id_salida AND l.estado='programada') OR (NOT EXISTS(SELECT 1 FROM liquidaciones_empresas l WHERE l.id_salida=s.id_salida) AND EXISTS(SELECT 1 FROM reservas r JOIN pagos_reserva pg ON pg.id_reserva=r.id_reserva WHERE r.id_salida=s.id_salida AND r.estado='confirmada' AND pg.tipo_pago='anticipo' AND pg.estado='verificado' AND pg.monto>0)))`);res.json(rows[0]);}catch(e){next(e)}});


router.post('/generar', ctrl.generar);
router.get('/', ctrl.listar);
router.get('/candidatas',async (_req,res,next)=>{try{const {rows}=await query(`SELECT s.id_salida,s.fecha_salida::text,s.qr_liquidacion,p.nombre AS paquete_nombre,e.nombre_comercial AS empresa_nombre,SUM(pg.monto) AS monto_recaudado FROM salidas_turisticas s JOIN paquetes_turisticos p ON p.id_paquete=s.id_paquete JOIN empresas e ON e.id_empresa=p.id_empresa JOIN reservas r ON r.id_salida=s.id_salida JOIN pagos_reserva pg ON pg.id_reserva=r.id_reserva WHERE s.estado='finalizada' AND r.estado='confirmada' AND pg.tipo_pago='anticipo' AND pg.estado='verificado' AND NOT EXISTS(SELECT 1 FROM liquidaciones_empresas l WHERE l.id_salida=s.id_salida) GROUP BY s.id_salida,p.nombre,e.nombre_comercial ORDER BY s.fecha_salida DESC`);res.json(rows);}catch(e){next(e);}});
router.get('/:id', ctrl.detalle);
router.patch(
  '/:id/transferir',
  runMulter(uploadComprobante.single('comprobante')),
  ctrl.transferir
);

export default router;