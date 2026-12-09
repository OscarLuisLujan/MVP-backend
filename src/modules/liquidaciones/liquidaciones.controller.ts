import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../utils/app-error';
function validarId(valor: string): number {
  const id = Number(valor);
  if (!/^\d+$/.test(valor) || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError('Identificador de liquidación inválido', 400);
  }
  return id;
}
import * as service from './liquidaciones.service';
import {
  generarLiquidacionSchema,
  listLiquidacionesQuerySchema,
} from './liquidaciones.schemas';

/* ─────────── Generar ─────────── */

export const generar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = generarLiquidacionSchema.parse(req.body);
    res.status(201).json(await service.generar(data));
  } catch (e) { next(e); }
};

/* ─────────── Consultas ─────────── */

export const listar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listLiquidacionesQuerySchema.parse(req.query);
    res.json(await service.listar(filtros));
  } catch (e) { next(e); }
};

export const detalle = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtener(validarId(req.params.id))); }
  catch (e) { next(e); }
};

/* ─────────── Transferencia ─────────── */

export const transferir = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const comprobante = req.file ? '/uploads/comprobantes/' + req.file.filename : null;
    res.json(await service.transferir(validarId(req.params.id), comprobante));
  } catch (e) { next(e); }
};