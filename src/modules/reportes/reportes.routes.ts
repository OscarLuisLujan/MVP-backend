import { Router } from 'express';
import { query } from '../../config/database';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
const router=Router();
router.use(authenticate,requireRole('superadmin'));
router.get('/resumen',async (_req,res,next)=>{try{
const [indicadores,meses,calendario,historial]=await Promise.all([
query(`SELECT
(SELECT count(*)::int FROM empresas WHERE estado='activa') empresas,
(SELECT count(*)::int FROM reservas) reservas,
(SELECT count(*)::int FROM paquetes_turisticos WHERE estado_aprobacion='pendiente') aprobaciones,
(SELECT count(*)::int FROM pagos_reserva WHERE estado='pendiente' AND tipo_pago='anticipo') comprobantes,
(SELECT count(*)::int FROM empresas WHERE NOT verificada AND estado='activa') verificaciones,
(SELECT count(*)::int FROM reservas r WHERE r.estado='cancelada' AND EXISTS(SELECT 1 FROM pagos_reserva p WHERE p.id_reserva=r.id_reserva AND p.tipo_pago='anticipo' AND p.estado='verificado') AND NOT EXISTS(SELECT 1 FROM pagos_reserva p WHERE p.id_reserva=r.id_reserva AND p.tipo_pago='reembolso' AND p.estado='verificado')) devoluciones,
(SELECT coalesce(sum(monto_comision),0) FROM liquidaciones_empresas WHERE estado='transferida') comisiones`),
query(`SELECT to_char(date_trunc('month',fecha_reserva),'YYYY-MM') mes,count(*)::int cantidad FROM reservas WHERE fecha_reserva>=date_trunc('month',CURRENT_DATE)-interval '11 months' GROUP BY 1 ORDER BY 1`),
query(`SELECT s.id_salida,s.fecha_salida::text fecha,s.hora_salida,p.nombre paquete,e.nombre_comercial empresa FROM salidas_turisticas s JOIN paquetes_turisticos p USING(id_paquete) JOIN empresas e USING(id_empresa) WHERE s.estado='programada' AND s.fecha_salida BETWEEN CURRENT_DATE AND CURRENT_DATE+60 ORDER BY s.fecha_salida,s.hora_salida LIMIT 200`),
query(`SELECT p.fecha_revision fecha,'Revisión de paquete' accion,p.nombre referencia,concat(u.nombres,' ',u.apellidos) responsable,p.estado_aprobacion estado FROM paquetes_turisticos p LEFT JOIN usuarios u ON u.id_usuario=p.id_administrador_revisor WHERE p.fecha_revision IS NOT NULL ORDER BY p.fecha_revision DESC LIMIT 100`)
]);res.json({indicadores:indicadores.rows[0],meses:meses.rows,calendario:calendario.rows,historial:historial.rows});
}catch(e){next(e)}});
export default router;
