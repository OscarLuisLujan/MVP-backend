import { z } from 'zod';

/**
 * En el formulario de paquete se puede seleccionar un registro existente
 * mediante id o solicitar su creación/reutilización mediante nombre.
 * La capa de repositorio resuelve ambos casos dentro de una transacción.
 */
const actividadInputSchema = z.object({
  id_actividad: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2).max(150).optional(),
  descripcion: z.string().trim().max(500).optional(),
  orden: z.number().int().min(1).max(100).optional(),
}).refine(
  (d) => (d.id_actividad !== undefined) !== (d.nombre !== undefined),
  { message: 'Indique id_actividad o nombre, pero no ambos' }
);

const servicioInputSchema = z.object({
  id_servicio: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2).max(150).optional(),
  descripcion: z.string().trim().max(1000).optional(),
  incluido: z.boolean(),
  detalle: z.string().trim().max(500).optional(),
}).refine(
  (d) => (d.id_servicio !== undefined) !== (d.nombre !== undefined),
  { message: 'Indique id_servicio o nombre, pero no ambos' }
);

/* ─────────── Crear paquete ─────────── */

export const createPaqueteSchema = z.object({
  id_departamento_destino: z.number().int().positive(),
  id_municipio_destino: z.number().int().positive().nullable().optional(),
  id_departamento_origen: z.number().int().positive(),
  id_municipio_origen: z.number().int().positive().nullable().optional(),
  direccion_origen: z.string().trim().min(3).max(255),
  nombre: z.string().trim().min(3).max(200),
  descripcion: z.string().trim().max(4000).optional(),
  duracion: z.string().trim().max(100).optional(),
  actividades: z.array(actividadInputSchema).max(50).refine(
    (items) => new Set(items.map((a) => a.id_actividad ?? a.nombre!.toLocaleLowerCase())).size === items.length,
    'No repita una misma actividad en el paquete'
  ).optional(),
  servicios: z.array(servicioInputSchema).max(50).refine(
    (items) => new Set(items.map((s) => s.id_servicio ?? s.nombre!.toLocaleLowerCase())).size === items.length,
    'No repita un mismo servicio en el paquete'
  ).optional(),
});

/* ─────────── Editar paquete ─────────── */

export const updatePaqueteSchema = createPaqueteSchema.partial();

/* ─────────── Aprobación ─────────── */

export const aprobarPaqueteSchema = z.object({
  aprobado: z.boolean(),
  motivo: z.string().trim().max(500).optional(),
});

/* ─────────── Filtros del catálogo ─────────── */

export const listPaquetesQuerySchema = z.object({
  q: z.string().trim().max(150).optional(),
  id_departamento: z.coerce.number().int().positive().optional(),
  id_municipio: z.coerce.number().int().positive().optional(),
  id_empresa: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  orden: z.enum(['recientes', 'precio_asc', 'precio_desc']).default('recientes').optional(),
});

/* ─────────── Filtros del panel de empresa ─────────── */

export const listMisPaquetesQuerySchema = z.object({
  estado: z.enum(['activo', 'archivado']).optional(),
  estado_aprobacion: z.enum(['pendiente', 'aprobado', 'rechazado']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/* ─────────── Tipos inferidos ─────────── */

export type CreatePaqueteInput = z.infer<typeof createPaqueteSchema>;
export type UpdatePaqueteInput = z.infer<typeof updatePaqueteSchema>;
export type AprobarPaqueteInput = z.infer<typeof aprobarPaqueteSchema>;
export type ListPaquetesQuery = z.infer<typeof listPaquetesQuerySchema>;
export type ListMisPaquetesQuery = z.infer<typeof listMisPaquetesQuerySchema>;
