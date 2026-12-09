import { query, withTransaction } from '../../config/database';
import type { CreateSalidaInput, UpdateSalidaInput } from './salidas.schemas';

/* ─────────── Interfaces ─────────── */

export interface SalidaRow {
  id_salida: number;
  id_paquete: number;
  fecha_salida: string;
  fecha_retorno: string | null;
  hora_salida: string | null;
  hora_retorno: string | null;
  capacidad_maxima: number;
  precio: number;
  estado: string;
}

export interface SalidaConDisponibilidad extends SalidaRow {
  cupos_ocupados: number;
  cupos_disponibles: number;
}

/* ─────────── Consultas ─────────── */

const BASE_SELECT = `
  SELECT st.id_salida, st.id_paquete,
         st.fecha_salida::text,
         st.fecha_retorno::text,
         st.hora_salida::text,
         st.hora_retorno::text,
         st.capacidad_maxima,
         st.precio,
         st.estado,
         COALESCE((
           SELECT SUM(r.cantidad_personas)::int
           FROM reservas r
           WHERE r.id_salida = st.id_salida
             AND r.estado NOT IN ('cancelada','anulada','rechazada')
         ), 0) AS cupos_ocupados
  FROM salidas_turisticas st
`;

const mapDisponibilidad = (s: any): SalidaConDisponibilidad => ({
  ...s,
  cupos_disponibles: s.capacidad_maxima - s.cupos_ocupados,
});

export const findById = async (id: number): Promise<SalidaConDisponibilidad | null> => {
  const { rows } = await query(
    `${BASE_SELECT} WHERE st.id_salida = $1`,
    [id]
  );
  return rows[0] ? mapDisponibilidad(rows[0]) : null;
};

/**
 * Bloquea la fila de la salida dentro de una transacción.
 * Usado por reservas para evitar sobreventa.
 */
export const lockSalida = async (id: number, client: any): Promise<SalidaRow | null> => {
  const { rows } = await client.query(
    `SELECT * FROM salidas_turisticas WHERE id_salida = $1 FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
};

export const findByPaquete = async (
  idPaquete: number,
  filtros: { desde?: string; hasta?: string; estado?: string; soloDisponibles?: boolean }
): Promise<SalidaConDisponibilidad[]> => {
  const cond: string[] = [
    `st.id_paquete = $1`,
    `st.fecha_salida >= CURRENT_DATE`,
    `st.estado = 'programada'`,
    `EXISTS (
        SELECT 1
        FROM paquetes_turisticos pk
        WHERE pk.id_paquete = st.id_paquete
        AND pk.estado = 'activo'
        AND pk.estado_aprobacion = 'aprobado'
    )`,
    ];
  const vals: any[] = [idPaquete];
  let i = 2;

  if (filtros.desde) {
    cond.push(`st.fecha_salida >= $${i++}`);
    vals.push(filtros.desde);
  }
  if (filtros.hasta) {
    cond.push(`st.fecha_salida <= $${i++}`);
    vals.push(filtros.hasta);
  }
  if (filtros.estado) {
    cond.push(`st.estado = $${i++}`);
    vals.push(filtros.estado);
  }

  const { rows } = await query(
    `${BASE_SELECT} WHERE ${cond.join(' AND ')}
     ORDER BY st.fecha_salida, st.hora_salida NULLS LAST`,
    vals
  );

  const mapped = rows.map(mapDisponibilidad);
  return filtros.soloDisponibles
    ? mapped.filter((s) => s.cupos_disponibles > 0 && s.estado === 'programada')
    : mapped;
};

export const countReservasActivas = async (idSalida: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM reservas
     WHERE id_salida = $1
       AND estado NOT IN ('cancelada','anulada','rechazada')`,
    [idSalida]
  );
  return rows[0].total;
};

export const countParticipantesActivos = async (idSalida: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COALESCE(SUM(cantidad_personas), 0)::int AS total
     FROM reservas
     WHERE id_salida = $1
       AND estado NOT IN ('cancelada','anulada','rechazada')`,
    [idSalida]
  );
  return rows[0].total;
};

/* ─────────── Crear ─────────── */

export const actividadPertenecePaquete = async (
  idPaqueteActividad: number,
  idPaquete: number
): Promise<boolean> => {
  const { rows } = await query(
    `SELECT 1 FROM paquete_actividades
     WHERE id_paquete_actividad = $1 AND id_paquete = $2`,
    [idPaqueteActividad, idPaquete]
  );
  return rows.length > 0;
};

/**
 * Crea la salida y su itinerario inicial en una sola transacción.
 * Si falla cualquier horario, tampoco queda creada la salida.
 */
export const create = async (data: CreateSalidaInput): Promise<SalidaRow & { horarios: any[] }> => {
  return withTransaction(async (client) => {
    const { rows } = await client.query<SalidaRow>(
      `INSERT INTO salidas_turisticas
        (id_paquete, fecha_salida, fecha_retorno, hora_salida, hora_retorno,
         capacidad_maxima, precio, estado)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'programada')
       RETURNING id_salida, id_paquete,
                 fecha_salida::text, fecha_retorno::text,
                 hora_salida::text, hora_retorno::text,
                 capacidad_maxima, precio, estado`,
      [
        data.id_paquete,
        data.fecha_salida,
        data.fecha_retorno ?? null,
        data.hora_salida ?? null,
        data.hora_retorno ?? null,
        data.capacidad_maxima,
        data.precio,
      ]
    );
    const salida = rows[0];
    const horarios = [];

    for (const h of data.horarios ?? []) {
      const pertenece = await client.query(
        `SELECT 1 FROM paquete_actividades
         WHERE id_paquete_actividad = $1 AND id_paquete = $2`,
        [h.id_paquete_actividad, data.id_paquete]
      );
      if (pertenece.rowCount === 0) {
        throw Object.assign(new Error('La actividad seleccionada no pertenece al paquete de esta salida'), { code: 'INVALID_ACTIVITY_LINK' });
      }

      const insertado = await client.query(
        `INSERT INTO horarios_actividades
          (id_salida, id_paquete_actividad, hora_inicio, hora_fin, observaciones)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING id_horario, id_salida, id_paquete_actividad,
                   hora_inicio::text, hora_fin::text, observaciones`,
        [salida.id_salida, h.id_paquete_actividad, h.hora_inicio, h.hora_fin ?? null, h.observaciones ?? null]
      );
      horarios.push(insertado.rows[0]);
    }

    return { ...salida, horarios };
  });
};

/* ─────────── Actualizar ─────────── */

export const update = async (
  id: number,
  data: UpdateSalidaInput
): Promise<SalidaRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateSalidaInput)[] = [
    'fecha_salida', 'fecha_retorno', 'hora_salida', 'hora_retorno',
    'capacidad_maxima', 'precio', 'estado',
  ];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<SalidaRow>(
    `UPDATE salidas_turisticas SET ${campos.join(', ')} WHERE id_salida = $${i}
     RETURNING id_salida, id_paquete,
               fecha_salida::text, fecha_retorno::text,
               hora_salida::text, hora_retorno::text,
               capacidad_maxima, precio, estado`,
    [...vals, id]
  );
  return rows[0] || null;
};

/* ─────────── Cambio de estado ─────────── */

export const setEstado = async (
  id: number,
  estado: string
): Promise<SalidaRow | null> => {
  const { rows } = await query<SalidaRow>(
    `UPDATE salidas_turisticas SET estado = $1 WHERE id_salida = $2
     RETURNING id_salida, id_paquete,
               fecha_salida::text, fecha_retorno::text,
               hora_salida::text, hora_retorno::text,
               capacidad_maxima, precio, estado`,
    [estado, id]
  );
  return rows[0] || null;
};

/* ─────────── Eliminar (solo si no tiene reservas activas) ─────────── */

export const remove = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(
    `DELETE FROM salidas_turisticas WHERE id_salida = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
};
export const findPrivadas = async (idPaquete: number) => {
 const {rows}=await query(`SELECT s.*, COALESCE((SELECT SUM(r.cantidad_personas) FROM reservas r WHERE r.id_salida=s.id_salida AND r.estado='confirmada'),0)::int AS inscritos_confirmados,
 COALESCE((SELECT SUM(r.precio_total) FROM reservas r WHERE r.id_salida=s.id_salida AND r.estado='confirmada'),0) AS total_confirmado,
 COALESCE((SELECT SUM(p.monto) FROM pagos_reserva p JOIN reservas r ON r.id_reserva=p.id_reserva WHERE r.id_salida=s.id_salida AND r.estado='confirmada' AND p.tipo_pago='anticipo' AND p.estado='verificado'),0) AS anticipo_verificado
 FROM (${BASE_SELECT}) s WHERE s.id_paquete=$1 ORDER BY s.fecha_salida DESC`,[idPaquete]);
 return rows.map(s=>{const a=Number(s.anticipo_verificado), c=+(a*.10).toFixed(2);return {...mapDisponibilidad(s), inscritos_confirmados:s.inscritos_confirmados,total_confirmado:s.total_confirmado,anticipo_verificado:a,comision:c,neto_anticipo:+(a-c).toFixed(2),saldo_directo:+(Number(s.total_confirmado)-a).toFixed(2)}});
};
export const tieneSalidaProgramada = async (id:number) => {
 const {rows}=await query("SELECT 1 FROM salidas_turisticas WHERE id_paquete=$1 AND estado='programada' AND fecha_salida>=CURRENT_DATE LIMIT 1",[id]);return rows.length>0;
};
