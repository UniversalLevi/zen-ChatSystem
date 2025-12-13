import { Types } from 'mongoose';
import { AuditLog, IAuditLog } from '../models';
import { AuditAction } from '../types';

export interface CreateAuditLogPayload {
  adminId: string | Types.ObjectId;
  targetUserId?: string | Types.ObjectId;
  action: AuditAction;
  details?: Record<string, unknown>;
  reason: string;
  chatRoomId?: string | Types.ObjectId;
  messageId?: string | Types.ObjectId;
  ipAddress?: string;
}

export interface AuditLogFilters {
  adminId?: string;
  targetUserId?: string;
  action?: AuditAction;
  dateFrom?: Date;
  dateTo?: Date;
}

export class AuditService {
  static async log(payload: CreateAuditLogPayload): Promise<IAuditLog> {
    const auditLog = await AuditLog.create({
      adminId: new Types.ObjectId(payload.adminId.toString()),
      targetUserId: payload.targetUserId
        ? new Types.ObjectId(payload.targetUserId.toString())
        : undefined,
      action: payload.action,
      details: payload.details || {},
      reason: payload.reason,
      chatRoomId: payload.chatRoomId
        ? new Types.ObjectId(payload.chatRoomId.toString())
        : undefined,
      messageId: payload.messageId
        ? new Types.ObjectId(payload.messageId.toString())
        : undefined,
      timestamp: new Date(),
      ipAddress: payload.ipAddress,
    });

    return auditLog;
  }

  static async getLogs(
    filters: AuditLogFilters,
    page: number = 1,
    limit: number = 50
  ): Promise<{ logs: IAuditLog[]; total: number }> {
    const query: Record<string, unknown> = {};

    if (filters.adminId) {
      query.adminId = new Types.ObjectId(filters.adminId);
    }
    if (filters.targetUserId) {
      query.targetUserId = new Types.ObjectId(filters.targetUserId);
    }
    if (filters.action) {
      query.action = filters.action;
    }
    if (filters.dateFrom || filters.dateTo) {
      query.timestamp = {};
      if (filters.dateFrom) {
        (query.timestamp as Record<string, Date>).$gte = filters.dateFrom;
      }
      if (filters.dateTo) {
        (query.timestamp as Record<string, Date>).$lte = filters.dateTo;
      }
    }

    const total = await AuditLog.countDocuments(query);
    const logs = await AuditLog.find(query)
      .populate('adminId', 'displayName email')
      .populate('targetUserId', 'displayName email')
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ timestamp: -1 });

    return { logs, total };
  }

  static async exportLogs(
    filters: AuditLogFilters,
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const { logs } = await this.getLogs(filters, 1, 10000);

    if (format === 'csv') {
      const headers = [
        'Timestamp',
        'Admin ID',
        'Target User ID',
        'Action',
        'Reason',
        'Details',
      ];
      const rows = logs.map((log) => [
        log.timestamp.toISOString(),
        log.adminId.toString(),
        log.targetUserId?.toString() || '',
        log.action,
        log.reason,
        JSON.stringify(log.details),
      ]);

      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    return JSON.stringify(logs, null, 2);
  }
}

