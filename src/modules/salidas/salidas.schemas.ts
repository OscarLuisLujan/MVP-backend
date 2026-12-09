import { z } from 'zod';

/* ─────────── Fechas/horas (formato estricto) ─────────── */

const fechaISO = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado: YYYY-MM-DD');

const horaEnSegundos = (hora: string): number => {
  const [h, m, s = '0'] = hora.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
};

const horaHHMM = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Formato esperado: HH:MM o HH:MM:SS');

/* ─────────── Crear salida ─────────── */

const horarioSalidaSchema = z.object({
  id_paquete_actividad: z.number().int().positive(),
  hora_inicio: horaHHMM,
  hora_fin: horaHHMM.optional(),
  observaciones: z.string().trim().max(500).optional(),
}).refine(
  (d) => !d.hora_fin || horaEnSegundos(d.hora_fin) > horaEnSegundos(d.hora_inicio),
  { message: 'hora_fin debe ser posterior a hora_inicio', path: ['hora_fin'] }
);

export const createSalidaSchema = z
  .object({
    id_paquete: z.number().int().positive(),
    fecha_salida: fechaISO,
    fecha_retorno: fechaISO.optional(),
    hora_salida: horaHHMM.optional(),
    hora_retorno: horaHHMM.optional(),
    capacidad_maxima: z.number().int().positive().max(1000),
    precio: z.number().positive().max(1_000_000),
    horarios: z.array(horarioSalidaSchema).max(50).optional(),
  })
  .refine(
    (d) =>
      !d.fecha_retorno || d.fecha_retorno >= d.fecha_salida,
    { message: 'fecha_retorno no puede ser anterior a fecha_salida', path: ['fecha_retorno'] }
  );

/* ─────────── Actualizar salida ─────────── */

export const updateSalidaSchema = z
  .object({
    fecha_salida: fechaISO.optional(),
    fecha_retorno: fechaISO.optional(),
    hora_salida: horaHHMM.optional(),
    hora_retorno: horaHHMM.optional(),
    capacidad_maxima: z.number().int().positive().max(1000).optional(),
    precio: z.number().positive().max(1_000_000).optional(),
    estado: z.enum(['programada', 'cancelada', 'finalizada']).optional(),
  })
  .refine(
    (d) =>
      !d.fecha_salida ||
      !d.fecha_retorno ||
      d.fecha_retorno >= d.fecha_salida,
    { message: 'fecha_retorno no puede ser anterior a fecha_salida', path: ['fecha_retorno'] }
  );

/* ─────────── Cambio de estado ─────────── */

export const cambiarEstadoSalidaSchema = z.object({
  estado: z.enum(['programada', 'cancelada', 'finalizada']),
});

/* ─────────── Filtros ─────────── */

export const listSalidasQuerySchema = z.object({
  desde: fechaISO.optional(),
  hasta: fechaISO.optional(),
  estado: z.enum(['programada', 'cancelada', 'finalizada']).optional(),
  solo_disponibles: z.enum(['true', 'false']).optional(),
});

/* ─────────── Tipos inferidos ─────────── */

export type CreateSalidaInput      = z.infer<typeof createSalidaSchema>;
export type UpdateSalidaInput      = z.infer<typeof updateSalidaSchema>;
export type CambiarEstadoSalidaInput = z.infer<typeof cambiarEstadoSalidaSchema>;
export type ListSalidasQuery       = z.infer<typeof listSalidasQuerySchema>;