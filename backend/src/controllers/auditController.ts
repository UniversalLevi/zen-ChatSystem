import { Request, Response, NextFunction } from 'express';
import { AuditService } from '../services';
import { AuthenticatedRequest, AuditAction } from '../types';

export const getLogs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const adminId = req.query.adminId as string | undefined;
    const targetUserId = req.query.targetUserId as string | undefined;
    const action = req.query.action as AuditAction | undefined;
    const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined;
    const dateTo = req.query.dateTo ? new Date(req.query.dateTo as string) : undefined;

    const { logs, total } = await AuditService.getLogs(
      {
        adminId,
        targetUserId,
        action,
        dateFrom,
        dateTo,
      },
      page,
      limit
    );

    res.json({
      success: true,
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const exportLogs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const format = (req.query.format as 'json' | 'csv') || 'json';
    const adminId = req.query.adminId as string | undefined;
    const targetUserId = req.query.targetUserId as string | undefined;
    const action = req.query.action as AuditAction | undefined;
    const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined;
    const dateTo = req.query.dateTo ? new Date(req.query.dateTo as string) : undefined;

    const data = await AuditService.exportLogs(
      {
        adminId,
        targetUserId,
        action,
        dateFrom,
        dateTo,
      },
      format
    );

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=audit-logs.csv');
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename=audit-logs.json');
    }

    res.send(data);
  } catch (error) {
    next(error);
  }
};

