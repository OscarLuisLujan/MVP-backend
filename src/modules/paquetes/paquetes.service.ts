import { tieneSalidaProgramada } from '../salidas/salidas.repository';
import { AppError } from '../../utils/app-error';
import { isCheckViolation, isForeignKeyViolation } from '../../utils/db-errors';
import * as empresasRepo from '../empresas/empresas.repository';
import * as horariosRepo from '../horarios/horarios.repository';

import * as repo from './paquetes.repository';
import type {
  CreatePaqueteInput,
  UpdatePaqueteInput,
  AprobarPaqueteInput,
  ListPaquetesQuery,
  ListMisPaquetesQuery,
} from './paquetes.schemas';

/* ─────────── Catálogo público ─────────── */

export const listarCatalogo = (filtros: ListPaquetesQuery) => {
  return repo.findCatalogo({
    q: filtros.q,
    id_departamento: filtros.id_departamento,
    id_municipio: filtros.id_municipio,
    id_empresa: filtros.id_empresa,
    page: filtros.page,
    limit: filtros.limit,
    orden: filtros.orden,
  });
};

export const detallePublico = async (id: number) => {
  const p = await repo.getDetalleCompleto(id);   // ← público, filtrado
  if (!p) throw new AppError('Paquete no encontrado', 404);
  if (p.estado_aprobacion !== 'aprobado' || p.estado !== 'activo') {
    throw new AppError('Paquete no disponible', 404);
  }
  return p;
};

export const detallePorCodigo = async (codigo: string) => {
  const p = await repo.findByCodigoPublico(codigo);
  if (!p) throw new AppError('Paquete no encontrado', 404);
  if (p.estado_aprobacion !== 'aprobado' || p.estado !== 'activo') {
    throw new AppError('Paquete no disponible', 404);
  }
  return repo.getDetalleCompleto(p.id_paquete);   // ← público, filtrado
};

/* ─────────── Panel de empresa ─────────── */

export const listarMisPaquetes = async (
  idEmpresa: number,
  filtros: ListMisPaquetesQuery
) => {
  return repo.findMisPaquetes(idEmpresa, {
    estado: filtros.estado,
    estado_aprobacion: filtros.estado_aprobacion,
    page: filtros.page,
    limit: filtros.limit,
  });
};

export const detallePrivado = async (
  id: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const p = await repo.getDetalleCompletoAdmin(id);   // ← cambia
  if (!p) throw new AppError('Paquete no encontrado', 404);
  if (actor.rol !== 'superadmin' && p.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado sobre este paquete', 403);
  }
  return p;
};

/* ─────────── Crear ─────────── */

export const crear = async (
  data: CreatePaqueteInput,
  idEmpresa: number | null
) => {
  if (idEmpresa === null) {
    throw new AppError('Usuario sin empresa asignada', 403);
  }

  const empresa = await empresasRepo.findById(idEmpresa);
  if (!empresa) throw new AppError('Empresa no encontrada', 404);
  if (!empresa.verificada || empresa.estado !== 'activa') {
    throw new AppError(
      'La empresa debe estar verificada y activa para crear paquetes',
      409
    );
  }

  if (
    data.id_municipio_destino &&
    !(await repo.municipioPerteneceDepartamento(data.id_municipio_destino, data.id_departamento_destino))
  ) {
    throw new AppError('El municipio de destino no pertenece al departamento seleccionado', 400);
  }
  if (
    data.id_municipio_origen &&
    !(await repo.municipioPerteneceDepartamento(data.id_municipio_origen, data.id_departamento_origen))
  ) {
    throw new AppError('El municipio de origen no pertenece al departamento seleccionado', 400);
  }


  try {
    const creado = await repo.create(data, idEmpresa);
    const detalle = await repo.getDetalleCompletoAdmin(creado.id_paquete);
    if (!detalle) throw new AppError('No se pudo recuperar el paquete recién creado', 500);
    return detalle;
  } catch (err) {
    if ((err as any)?.code === 'DUPLICATE_PACKAGE_ITEM') {
      throw new AppError((err as any).message, 400);
    }
    if (isForeignKeyViolation(err)) {
      throw new AppError('Departamento o municipio no válido', 400);
    }
    if (isCheckViolation(err)) {
      throw new AppError('Datos del paquete no cumplen las restricciones', 400);
    }
    throw err;
  }
};

/* ─────────── Editar ─────────── */

export const actualizar = async (
  id: number,
  data: UpdatePaqueteInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const paquete = await repo.findById(id);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);

  if (actor.rol !== 'superadmin' && paquete.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado sobre este paquete', 403);
  }
  if (paquete.estado === 'archivado') {
    throw new AppError('No se puede editar un paquete archivado', 409);
  }

  const departamentoDestino = data.id_departamento_destino ?? paquete.id_departamento_destino;
  const municipioDestino = data.id_municipio_destino !== undefined
    ? data.id_municipio_destino
    : paquete.id_municipio_destino;
  const departamentoOrigen = data.id_departamento_origen ?? paquete.id_departamento_origen;
  const municipioOrigen = data.id_municipio_origen !== undefined
    ? data.id_municipio_origen
    : paquete.id_municipio_origen;

  if (municipioDestino && !(await repo.municipioPerteneceDepartamento(municipioDestino, departamentoDestino))) {
    throw new AppError('El municipio de destino no pertenece al departamento seleccionado', 400);
  }
  if (municipioOrigen && !(await repo.municipioPerteneceDepartamento(municipioOrigen, departamentoOrigen))) {
    throw new AppError('El municipio de origen no pertenece al departamento seleccionado', 400);
  }

  /**
   * Validación crítica: si el payload de actividades elimina alguna
   * actividad que tiene horarios en salidas futuras, bloqueamos la edición.
   * Evita perder itinerarios ya organizados.
   */
  if (data.actividades !== undefined) {
    const detalleActual = await repo.getDetalleCompleto(id);
    if (!detalleActual) throw new AppError('Paquete no encontrado', 404);

    const idsActuales = new Set(detalleActual.actividades.map((a) => a.id_actividad));
    const idsNuevos = new Set(data.actividades.map((a) => a.id_actividad));
    const idsEliminados = [...idsActuales].filter((x) => !idsNuevos.has(x));

    if (idsEliminados.length > 0) {
      // Buscar cuáles de esos eliminados tienen horarios futuros
      const conHorarios = await horariosRepo.findActividadesConHorariosFuturos(id);
      const conflictos = conHorarios.filter((h) => idsEliminados.includes(h.id_actividad));

      if (conflictos.length > 0) {
        const detalleMsg = conflictos
          .map((c) => `"${c.nombre}" (${c.horarios} horario${c.horarios > 1 ? 's' : ''})`)
          .join(', ');
        throw new AppError(
          `No se pueden eliminar actividades con horarios programados en salidas futuras: ${detalleMsg}. ` +
          `Primero elimine o reprograme esos horarios desde el módulo de Salidas.`,
          409
        );
      }
    }
  }

  try {
    // Si el paquete estaba aprobado, cualquier edición lo regresa a pendiente.
    const actualizado = await repo.update(id, data);

    if (paquete.estado_aprobacion === 'aprobado') {
      await repo.enviarAprobacion(id);
    }

    return repo.getDetalleCompleto(id);
  } catch (err) {
    if ((err as any)?.code === 'DUPLICATE_PACKAGE_ITEM') {
      throw new AppError((err as any).message, 400);
    }
    if (isForeignKeyViolation(err)) {
      // Protección extra: si la DB impidió el borrado por RESTRICT
      throw new AppError(
        'No se puede eliminar una actividad con horarios asociados. ' +
        'Elimine primero los horarios desde el módulo de Salidas.',
        409
      );
    }
    if (isCheckViolation(err)) {
      throw new AppError('Datos del paquete no cumplen las restricciones', 400);
    }
    throw err;
  }
};
/* ─────────── Enviar a aprobación ─────────── */

export const enviarAprobacion = async (
  id: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const paquete = await repo.findById(id);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);
  if (actor.rol !== 'superadmin' && paquete.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado', 403);
  }
  if (paquete.estado === 'archivado') {
    throw new AppError('No se puede enviar a aprobación un paquete archivado', 409);
  }
  if (paquete.estado_aprobacion === 'aprobado') {
    throw new AppError('El paquete ya está aprobado', 409);
  }

  if (!(await tieneSalidaProgramada(id))) throw new AppError('Registra al menos una salida futura antes de enviar a aprobación',409);
  return repo.enviarAprobacion(id);
};

/* ─────────── Aprobar/rechazar (superadmin) ─────────── */

export const resolverAprobacion = async (
  id: number,
  data: AprobarPaqueteInput,
  idAdmin: number
) => {
  const paquete = await repo.findById(id);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);
  if (paquete.estado_aprobacion !== 'pendiente') {
    throw new AppError(
      `Solo se puede revisar un paquete en estado 'pendiente' (actual: '${paquete.estado_aprobacion}')`,
      409
    );
  }
  if (!data.aprobado && !data.motivo) {
    throw new AppError('Se requiere un motivo cuando se rechaza un paquete', 400);
  }
  if (data.aprobado && !(await tieneSalidaProgramada(id))) throw new AppError('El paquete necesita al menos una salida futura programada',409);
  return repo.resolverAprobacion(id, data.aprobado, idAdmin);
};

/* ─────────── Pendientes de aprobación ─────────── */

export const listarPendientesAprobacion = () => repo.findPendientesAprobacion();

/* ─────────── Archivar ─────────── */

export const archivar = async (
  id: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const paquete = await repo.findById(id);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);
  if (actor.rol !== 'superadmin' && paquete.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado', 403);
  }
  if (paquete.estado === 'archivado') {
    throw new AppError('El paquete ya está archivado', 409);
  }
  return repo.archivar(id);
};

export const listarActividadesConHorarios = async (
  idPaquete: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const paquete = await repo.findById(idPaquete);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);
  if (actor.rol !== 'superadmin' && paquete.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado sobre este paquete', 403);
  }
  return horariosRepo.findActividadesConHorariosFuturos(idPaquete);
};